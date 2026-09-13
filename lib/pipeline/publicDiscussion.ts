import * as cheerio from "cheerio";
import { SkippedSource } from "./errors";
import { withRetry } from "./retry";

const SEARCH_TIMEOUT_MS = 8_000;
const USER_AGENT = "AIInterviewPrepKit/1.0 (+educational assessment bot)";
const MAX_RESULTS = 5;

export interface DiscussionSnippet {
  title: string;
  url: string;
  snippet: string;
}

/**
 * Searches DuckDuckGo's HTML frontend (no API key required — keeps this
 * feature on the free tier alongside the LLM). We use result snippets
 * directly rather than fetching every linked page: sites like Glassdoor
 * and Blind block automated scraping anyway, and the snippet is usually
 * enough to signal "this company does a take-home + system design round".
 * If the search itself fails or returns nothing, we report that honestly
 * rather than fabricating discussion (Section 10).
 */
export async function searchPublicDiscussion(
  companyName: string,
  skipped: SkippedSource[]
): Promise<DiscussionSnippet[]> {
  const query = `"${companyName}" interview process questions`;
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;

  try {
    const res = await withRetry(
      async () => {
        const r = await fetch(url, {
          signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
          headers: { "User-Agent": USER_AGENT },
        });
        if (!r.ok) {
          const err = new Error(`HTTP ${r.status}`);
          (err as { status?: number }).status = r.status;
          throw err;
        }
        return r;
      },
      { maxAttempts: 2 }
    );

    const html = await res.text();
    const $ = cheerio.load(html);
    const results: DiscussionSnippet[] = [];

    $(".result").each((_, el) => {
      if (results.length >= MAX_RESULTS) return;
      const title = $(el).find(".result__a").first().text().trim();
      const href = $(el).find(".result__a").first().attr("href");
      const snippet = $(el).find(".result__snippet").first().text().trim();
      if (title && href && snippet) {
        results.push({ title, url: href, snippet });
      }
    });

    if (results.length === 0) {
      skipped.push({ url, reason: "Search returned no usable results" });
    }
    return results;
  } catch (err) {
    skipped.push({
      url,
      reason: `Public discussion search failed: ${err instanceof Error ? err.message : String(err)}`,
    });
    return [];
  }
}
