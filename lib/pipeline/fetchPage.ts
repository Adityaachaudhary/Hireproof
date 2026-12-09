import * as cheerio from "cheerio";
import robotsParser from "robots-parser";
import { PipelineError, SkippedSource } from "./errors";
import { assertFetchableUrl, assertAllowedResponse, MAX_CONTENT_BYTES } from "./security";
import { withRetry } from "./retry";

const FETCH_TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 5;
const USER_AGENT = "AIInterviewPrepKit/1.0 (+respects robots.txt; educational assessment bot)";

// One robots.txt fetch per origin per run, not per page.
const robotsCache = new Map<string, ReturnType<typeof robotsParser> | null>();

async function getRobots(origin: string) {
  if (robotsCache.has(origin)) return robotsCache.get(origin)!;
  try {
    const res = await fetch(`${origin}/robots.txt`, {
      signal: AbortSignal.timeout(5000),
      headers: { "User-Agent": USER_AGENT },
    });
    if (!res.ok) {
      robotsCache.set(origin, null);
      return null;
    }
    const body = await res.text();
    const parser = robotsParser(`${origin}/robots.txt`, body);
    robotsCache.set(origin, parser);
    return parser;
  } catch {
    robotsCache.set(origin, null);
    return null;
  }
}

export interface CleanedPage {
  url: string;
  title: string;
  text: string;
  links: { href: string; text: string }[];
}

/**
 * Fetches one URL, checks robots.txt + SSRF/content guards, strips
 * boilerplate (nav/footer/script/style), and returns clean text plus
 * outbound links for the crawler to score. Throws PipelineError on
 * any failure — callers are expected to catch and record it as a
 * SkippedSource rather than aborting the whole run (Section 2).
 */
export async function fetchPage(rawUrl: string): Promise<CleanedPage> {
  const url = assertFetchableUrl(rawUrl);

  const robots = await getRobots(url.origin);
  if (robots && robots.isDisallowed(url.toString(), USER_AGENT) === true) {
    throw new PipelineError("COMPANY_UNREACHABLE", `Disallowed by robots.txt: ${url.toString()}`);
  }

  const { response: res, finalUrl } = await fetchWithRedirectGuards(url);

  assertAllowedResponse(res.headers.get("content-type"), res.headers.get("content-length"));

  const buf = await res.arrayBuffer();
  if (buf.byteLength > MAX_CONTENT_BYTES) {
    throw new PipelineError("COMPANY_UNREACHABLE", `Response exceeded size cap: ${finalUrl.toString()}`);
  }
  const html = new TextDecoder("utf-8").decode(buf);

  const $ = cheerio.load(html);

  // Extract links from the FULL document before stripping anything — nav
  // and footer are exactly where a careers/hiring link most commonly
  // lives, so removing them first (as an earlier version of this file
  // did) would blind the crawler to the single most important link on
  // the page.
  const title = $("title").first().text().trim();
  const links: { href: string; text: string }[] = [];
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href");
    const linkText = $(el).text().trim();
    if (!href) return;
    try {
      const absolute = new URL(href, finalUrl.toString()).toString();
      links.push({ href: absolute, text: linkText });
    } catch {
      // relative link we can't resolve — skip silently
    }
  });

  // Only now strip boilerplate for the purpose of clean readable TEXT
  // (nav/footer text is noise for the LLM even though its links matter).
  $("script, style, nav, footer, noscript, svg, iframe").remove();
  const text = $("body").text().replace(/\s+/g, " ").trim().slice(0, 20_000);

  return { url: finalUrl.toString(), title, text, links };
}

function isRedirectStatus(status: number): boolean {
  return status === 301 || status === 302 || status === 303 || status === 307 || status === 308;
}

async function fetchWithRedirectGuards(initialUrl: URL): Promise<{ response: Response; finalUrl: URL }> {
  let currentUrl = initialUrl;

  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount++) {
    let response: Response;
    try {
      response = await withRetry(
        async () => {
          const r = await fetch(currentUrl.toString(), {
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
            headers: { "User-Agent": USER_AGENT },
            redirect: "manual",
          });

          if (isRedirectStatus(r.status)) return r;
          if (!r.ok) {
            const err = new Error(`HTTP ${r.status}`);
            (err as { status?: number }).status = r.status;
            throw err;
          }
          return r;
        },
        { maxAttempts: 3 }
      );
    } catch (err) {
      if (err instanceof PipelineError) throw err;
      throw new PipelineError(
        "COMPANY_UNREACHABLE",
        `Failed to fetch ${currentUrl.toString()}: ${(err as Error).message}`,
        err
      );
    }

    if (!isRedirectStatus(response.status)) {
      return { response, finalUrl: currentUrl };
    }

    if (redirectCount === MAX_REDIRECTS) {
      throw new PipelineError(
        "COMPANY_UNREACHABLE",
        `Too many redirects while fetching ${initialUrl.toString()}`
      );
    }

    const location = response.headers.get("location");
    if (!location) {
      throw new PipelineError(
        "COMPANY_UNREACHABLE",
        `Redirect missing Location header: ${currentUrl.toString()}`
      );
    }

    let nextUrl: URL;
    try {
      nextUrl = new URL(location, currentUrl.toString());
    } catch {
      throw new PipelineError(
        "COMPANY_UNREACHABLE",
        `Invalid redirect location from ${currentUrl.toString()}: ${location}`
      );
    }

    // Re-validate every hop so a public URL cannot bounce through a private/internal target.
    currentUrl = assertFetchableUrl(nextUrl.toString());

    const robots = await getRobots(currentUrl.origin);
    if (robots && robots.isDisallowed(currentUrl.toString(), USER_AGENT) === true) {
      throw new PipelineError("COMPANY_UNREACHABLE", `Disallowed by robots.txt: ${currentUrl.toString()}`);
    }
  }

  throw new PipelineError(
    "COMPANY_UNREACHABLE",
    `Too many redirects while fetching ${initialUrl.toString()}`
  );
}

/** Best-effort fetch that never throws — used by the crawler when scanning candidate links. */
export async function tryFetchPage(
  url: string,
  skipped: SkippedSource[]
): Promise<CleanedPage | null> {
  try {
    return await fetchPage(url);
  } catch (err) {
    skipped.push({ url, reason: err instanceof Error ? err.message : String(err) });
    return null;
  }
}
