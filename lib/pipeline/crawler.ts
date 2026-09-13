import { createLimiter } from "../utils/concurrencyLimit";
import { CleanedPage, tryFetchPage } from "./fetchPage";
import { SkippedSource } from "./errors";

const HIRING_KEYWORDS = [
  "career", "careers", "job", "jobs", "hiring", "join-us", "joinus",
  "work-with-us", "open-position", "open-roles", "positions",
  "opportunities", "life-at", "recruit", "how-we-hire", "interview-process",
];
const ABOUT_KEYWORDS = ["about", "company", "who-we-are", "mission", "our-story", "team"];
const HANDBOOK_KEYWORDS = ["handbook", "engineering-blog", "eng-blog", "blog/engineering", "culture"];

const MAX_HOMEPAGE_CANDIDATES = 6;
const MAX_SECOND_HOP = 3;
const CONCURRENCY = 2;
const POLITE_DELAY_MS = 300;

function scoreLink(href: string, anchorText: string): number {
  const haystack = `${href} ${anchorText}`.toLowerCase();
  let score = 0;
  for (const kw of HIRING_KEYWORDS) if (haystack.includes(kw)) score += 4;
  for (const kw of HANDBOOK_KEYWORDS) if (haystack.includes(kw)) score += 3;
  for (const kw of ABOUT_KEYWORDS) if (haystack.includes(kw)) score += 2;

  try {
    const path = new URL(href).pathname;
    const depth = path.split("/").filter(Boolean).length;
    score -= depth * 0.5; // prefer shallower, more likely top-nav pages
  } catch {
    // ignore
  }
  return score;
}

function sameOrigin(a: string, b: string): boolean {
  try {
    return new URL(a).origin === new URL(b).origin;
  } catch {
    return false;
  }
}

async function politeDelay() {
  await new Promise((r) => setTimeout(r, POLITE_DELAY_MS));
}

export interface CrawlResult {
  pages: CleanedPage[];
  skipped: SkippedSource[];
}

/**
 * Crawls a company site starting from its homepage to find "what they do"
 * and "how they hire" content. No hardcoded paths: every candidate link is
 * scored by keyword + shallowness, top candidates are fetched, and any
 * strongly hiring-flavoured page is crawled one hop deeper (this is how we
 * catch handbook-style pages that a fixed /careers guess would miss).
 */
export async function crawlCompanySite(companyUrl: string): Promise<CrawlResult> {
  const skipped: SkippedSource[] = [];
  const pages: CleanedPage[] = [];
  const visited = new Set<string>();

  const homepage = await tryFetchPage(companyUrl, skipped);
  if (!homepage) return { pages, skipped };
  pages.push(homepage);
  visited.add(homepage.url);

  const scoredHomepageLinks = homepage.links
    .filter((l) => sameOrigin(l.href, homepage.url) && !visited.has(l.href))
    .map((l) => ({ ...l, score: scoreLink(l.href, l.text) }))
    .filter((l) => l.score > 0)
    .sort((a, b) => b.score - a.score);

  // de-dupe by URL, keep highest score
  const seen = new Set<string>();
  const candidates = scoredHomepageLinks.filter((l) => {
    if (seen.has(l.href)) return false;
    seen.add(l.href);
    return true;
  }).slice(0, MAX_HOMEPAGE_CANDIDATES);

  const limit = createLimiter(CONCURRENCY);
  const firstHopResults = await Promise.all(
    candidates.map((c) =>
      limit(async () => {
        await politeDelay();
        return tryFetchPage(c.href, skipped);
      })
    )
  );

  const fetchedFirstHop: CleanedPage[] = [];
  for (const p of firstHopResults) {
    if (p && !visited.has(p.url)) {
      visited.add(p.url);
      pages.push(p);
      fetchedFirstHop.push(p);
    }
  }

  // Second hop: only from pages that look strongly hiring-related, to find
  // deeper handbook/process pages without guessing paths ourselves.
  const hiringPages = fetchedFirstHop.filter(
    (p) => scoreLink(p.url, p.title) >= 4
  );

  const secondHopCandidates = hiringPages
    .flatMap((p) =>
      p.links
        .filter((l) => sameOrigin(l.href, p.url) && !visited.has(l.href))
        .map((l) => ({ ...l, score: scoreLink(l.href, l.text) }))
    )
    .filter((l) => l.score > 0)
    .sort((a, b) => b.score - a.score)
    .filter((l, idx, arr) => arr.findIndex((x) => x.href === l.href) === idx)
    .slice(0, MAX_SECOND_HOP);

  const secondHopResults = await Promise.all(
    secondHopCandidates.map((c) =>
      limit(async () => {
        await politeDelay();
        return tryFetchPage(c.href, skipped);
      })
    )
  );

  for (const p of secondHopResults) {
    if (p && !visited.has(p.url)) {
      visited.add(p.url);
      pages.push(p);
    }
  }

  return { pages, skipped };
}
