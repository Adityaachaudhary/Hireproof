import { callGroqJSON } from "./groqClient";
import type { CleanedPage } from "./fetchPage";

const SYSTEM_PROMPT = `You write a short, factual company brief for someone preparing for an interview there.

Rules:
- Base the brief ONLY on the page content provided. Do not add facts you were not given, even if you recognize the company from general knowledge — the user needs to know what THIS crawl found, not what you happen to know.
- If the provided content is thin or missing, say so plainly in the summary (e.g. "Limited public information was found about this company") rather than inventing a polished-sounding brief.
- Respond ONLY with JSON: { "summary": string, "what_they_do": string }`;

export interface CompanyBriefResult {
  summary: string;
  what_they_do: string;
  sources: string[];
}

export async function generateCompanyBrief(
  companyName: string,
  pages: CleanedPage[]
): Promise<CompanyBriefResult> {
  if (pages.length === 0) {
    return {
      summary: `No public information could be retrieved about ${companyName || "this company"}. The company website may be unreachable, or it may not publish content our crawler could access. Proceed with the job description alone for this part of your prep.`,
      what_they_do: "Unknown — no pages could be retrieved.",
      sources: [],
    };
  }

  const context = pages
    .map((p) => `URL: ${p.url}\nTITLE: ${p.title}\nCONTENT:\n${p.text.slice(0, 3000)}`)
    .join("\n\n---\n\n");

  const result = await callGroqJSON<{ summary: string; what_they_do: string }>({
    systemPrompt: SYSTEM_PROMPT,
    userPrompt: `Company: ${companyName || "(name unknown)"}\n\nCrawled page content:\n${context}`,
  });

  return {
    summary: result.summary,
    what_they_do: result.what_they_do,
    sources: pages.map((p) => p.url),
  };
}
