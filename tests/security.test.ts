import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { assertFetchableUrl, isPrivateOrLoopbackHost, assertAllowedResponse } from "@/lib/pipeline/security";
import { PipelineError } from "@/lib/pipeline/errors";

describe("isPrivateOrLoopbackHost", () => {
  it("flags common private/loopback hosts", () => {
    for (const host of ["localhost", "127.0.0.1", "10.0.0.5", "192.168.1.1", "172.16.0.1", "169.254.169.254"]) {
      expect(isPrivateOrLoopbackHost(host)).toBe(true);
    }
  });

  it("does not flag ordinary public hostnames", () => {
    for (const host of ["example.com", "acme.io", "careers.google.com", "8.8.8.8"]) {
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
