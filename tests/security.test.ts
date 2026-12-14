import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { assertFetchableUrl, isPrivateOrLoopbackHost, assertAllowedResponse } from "@/lib/pipeline/security";
import { PipelineError } from "@/lib/pipeline/errors";

describe("isPrivateOrLoopbackHost", () => {
  it("flags common private/loopback hosts", () => {
    for (const host of [
      "localhost",
      "sub.localhost",
      "127.0.0.1",
      "10.0.0.5",
      "192.168.1.1",
      "172.16.0.1",
      "169.254.169.254",
      "::1",
      "[::1]",
      "fe80::1",
      "fd00::1",
      "::ffff:127.0.0.1",
    ]) {
      expect(isPrivateOrLoopbackHost(host)).toBe(true);
    }
  });

  it("does not flag ordinary public hostnames", () => {
    for (const host of ["example.com", "acme.io", "careers.google.com", "8.8.8.8", "2001:4860:4860::8888"]) {
      expect(isPrivateOrLoopbackHost(host)).toBe(false);
    }
  });
});

describe("assertFetchableUrl", () => {
  const original = process.env.ALLOW_LOCAL_FETCH;
  beforeEach(() => {
    delete process.env.ALLOW_LOCAL_FETCH;
  });
  afterEach(() => {
    process.env.ALLOW_LOCAL_FETCH = original;
  });

  it("rejects an invalid URL", () => {
    expect(() => assertFetchableUrl("not a url")).toThrow(PipelineError);
  });

  it("rejects non-http(s) protocols", () => {
    expect(() => assertFetchableUrl("ftp://example.com")).toThrow(PipelineError);
    expect(() => assertFetchableUrl("file:///etc/passwd")).toThrow(PipelineError);
  });

  it("rejects private/loopback hosts by default (production posture)", () => {
    expect(() => assertFetchableUrl("http://localhost:8099/acme")).toThrow(PipelineError);
    expect(() => assertFetchableUrl("http://169.254.169.254/latest/meta-data")).toThrow(PipelineError);
  });

  it("allows private/loopback hosts only when ALLOW_LOCAL_FETCH=true (the CLI's local-fixture mode)", () => {
    process.env.ALLOW_LOCAL_FETCH = "true";
    expect(() => assertFetchableUrl("http://localhost:8099/acme")).not.toThrow();
  });

  it("accepts an ordinary https URL", () => {
    expect(() => assertFetchableUrl("https://acme.example.com/careers")).not.toThrow();
  });
});

describe("assertAllowedResponse", () => {
  it("accepts text/html within size limits", () => {
    expect(() => assertAllowedResponse("text/html; charset=utf-8", "1000")).not.toThrow();
  });

  it("rejects disallowed content types", () => {
    expect(() => assertAllowedResponse("application/octet-stream", "100")).toThrow(PipelineError);
  });

  it("rejects responses over the size cap", () => {
    expect(() => assertAllowedResponse("text/html", String(10 * 1024 * 1024))).toThrow(PipelineError);
  });
});

describe("fetchPage redirect SSRF guards", () => {
  const originalAllowLocal = process.env.ALLOW_LOCAL_FETCH;

  beforeEach(() => {
    delete process.env.ALLOW_LOCAL_FETCH;
    // fetchPage caches robots.txt per origin at module level; a fresh module per
    // test keeps each test's mocked fetch sequence starting with its robots.txt.
    vi.resetModules();
  });

  afterEach(() => {
    if (originalAllowLocal === undefined) delete process.env.ALLOW_LOCAL_FETCH;
    else process.env.ALLOW_LOCAL_FETCH = originalAllowLocal;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function mockFetchSequence(responses: Response[]) {
    const fetchMock = vi.fn();
    for (const response of responses) fetchMock.mockResolvedValueOnce(response);
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("rejects redirects to private/loopback targets", async () => {
    const { fetchPage } = await import("@/lib/pipeline/fetchPage");

    mockFetchSequence([
      new Response("", { status: 404 }), // robots.txt
      new Response(null, { status: 302, headers: { location: "http://127.0.0.1:8080/internal" } }),
    ]);

    await expect(fetchPage("https://example.com/page")).rejects.toMatchObject({
      code: "COMPANY_UNREACHABLE",
    });
  });

  it("rejects redirect chains that eventually hit private targets", async () => {
    const { fetchPage } = await import("@/lib/pipeline/fetchPage");

    mockFetchSequence([
      new Response("", { status: 404 }), // robots.txt
      new Response(null, { status: 302, headers: { location: "/jump" } }),
      new Response(null, { status: 302, headers: { location: "http://169.254.169.254/latest/meta-data" } }),
    ]);

    await expect(fetchPage("https://example.com/page")).rejects.toMatchObject({
      code: "COMPANY_UNREACHABLE",
    });
  });

  it("follows safe redirects and returns final URL/content", async () => {
    const { fetchPage } = await import("@/lib/pipeline/fetchPage");

    const html = "<html><head><title>OK</title></head><body><a href='/next'>Next</a></body></html>";
    mockFetchSequence([
      new Response("", { status: 404 }), // robots.txt
      new Response(null, { status: 302, headers: { location: "https://safe.example.com/final" } }),
      new Response("", { status: 404 }), // robots.txt for the new origin
      new Response(html, { status: 200, headers: { "content-type": "text/html" } }),
    ]);

    const page = await fetchPage("https://example.com/start");
    expect(page.url).toBe("https://safe.example.com/final");
    expect(page.title).toBe("OK");
    expect(page.links[0]?.href).toBe("https://safe.example.com/next");
  });

  it("rejects excessive redirects", async () => {
    const { fetchPage } = await import("@/lib/pipeline/fetchPage");

    const responses: Response[] = [new Response("", { status: 404 })];
    for (let i = 0; i < 6; i++) {
      responses.push(new Response(null, { status: 302, headers: { location: `https://example.com/r${i}` } }));
    }
    mockFetchSequence(responses);

    await expect(fetchPage("https://example.com/start")).rejects.toThrow(/Too many redirects/);
  });
});
