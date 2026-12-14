# Feature design: Resume-to-job gap analysis

Status: **v1 built (2026-12-14). Needs migration 0002 applied** · Roadmap: Tier 1 #1 (`docs/ROADMAP.md`)

## Goal
The user uploads a resume once. Inside any kit they click **Analyse my fit**,
and every JD requirement is marked **strong / partial / missing** (or
**not assessed**) with evidence quoted from their resume, plus a fit score,
must-have gaps and talking points.

## Decisions
| Question | Decision |
|---|---|
| Where resumes live | User-level profile (`resumes` table), reusable across kits |
| What is stored | Extracted **text only**; the original file is not kept |
| Formats | PDF (`unpdf`), DOCX (`mammoth`), pasted text |
| Matching approach | **Hybrid**: deterministic rules first, one LLM call for the rest |
| Where results live | `kits.gap_analysis` jsonb column, **not** inside `kit_data` |
| UI | New **"Your fit"** tab in the kit builder + a "fit" meter in the header |
| v1 scope | Analyse + display only. v1.1: gap-focused questions, schedule weighting |

`gap_analysis` is kept out of `kit_data` so Appendix A (`types/kit.ts`) is
unchanged and the builder's debounced whole-document autosave can never
overwrite a fresh analysis.

## Hybrid matching pipeline (`lib/gap/`)

```
requirements + resume text
        │
        ▼
 1. Rules (ruleMatcher.ts)          technical requirements only
    - skills.ts: skill dictionary + aliases + categories
      ("cloud" → AWS/GCP/Azure, "relational DB" → Postgres/MySQL/…)
    - "any of" vs "all of" (or, /, e.g., such as, parentheses, categories)
    - narrative line vs skills-list line → strong vs partial
    - experience.ts: "5+ years" vs estimated total years from date ranges
    Rules only DECIDE positive matches (strong/partial). "Not found" is
    never decided by rules alone (paraphrase risk) → goes to the LLM.
        │ undecided (behavioural, domain, unknown skills, no keyword hit)
        ▼
 2. One LLM call (aiMatcher.ts via callGroqJSON)
    returns { id, match, evidence (verbatim quote), tip } + talking points
        │
        ▼
 3. Validation in code (merge.ts / evidence.ts)
    - unknown ids dropped; skipped ids → fallback
    - evidence must appear verbatim in the resume (whitespace/quote-
      normalised); strong without verified evidence → partial
        │
        ▼
 4. score.ts: fit score = weighted (must ×2, nice ×1; strong 1,
    partial 0.5, missing 0; not-assessed excluded)
```

**If the LLM call fails** (Groq down / rate limited), the analysis still
completes: technical requirements with no keyword hit → `missing`
(source `rules`), everything else → `unassessed`, and `ai_error` is set so the
UI can offer a re-run.

**Staleness:** `requirements_fingerprint` (FNV-1a hash of requirement
ids + text) is stored with the analysis; the UI shows "out of date" if the
kit's requirements change afterwards.

## Data
Migration `supabase/migrations/0002_resumes_gap_analysis.sql`:
- `resumes (id, user_id, label, file_name, text, created_at)` + RLS (own rows only)
- `kits.gap_analysis jsonb` (nullable)

Schema for the stored JSON: `types/gap.ts` (zod).

## API
| Route | Purpose |
|---|---|
| `GET /api/resumes` | List the user's resumes (no text) |
| `POST /api/resumes` | Upload (multipart `file` + `label`) or paste (JSON `{ text, label }`) |
| `DELETE /api/resumes/[id]` | Delete a resume |
| `POST /api/kits/[id]/gap-analysis` | `{ resume_id }` → run, store, return the analysis |
| `DELETE /api/kits/[id]/gap-analysis` | Clear a kit's analysis |

Analysis runs synchronously (one LLM call, ~5–15 s); no background job.

## Limits & privacy
- Upload ≤ 5 MB; extracted text capped at 20,000 chars; ≤ 10 saved resumes per user.
- Scanned/image-only PDFs yield no text → user is asked to paste instead.
- Resume text is PII: RLS-protected, never logged, deletable; the UI states it
  is sent to Groq for analysis. The prompt injection guard covers resume text.

## Tests (`tests/gap.test.ts`)
Skill/alias matching (incl. `Go`, `C++`, `Java` vs `JavaScript`), any/all
mode, list vs narrative lines, years parsing and estimation, evidence
verification, LLM-output merging (invented ids, skipped ids, unverified
evidence), fit score, fingerprint stability.

## v1.1 ideas (not built yet)
- "Generate questions for my gaps" (missing/partial must-haves)
- Weight the study schedule toward weak must-haves
- Inline fit badges on the Role & requirements tab
- Feed resume evidence into the Story bank (Tier 1 #3)
