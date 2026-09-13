# The AI Interview Prep Kit

Turns a job description + company URL into a structured, editable interview
prep kit: a company brief, a categorized question bank, flashcards, and a
day-by-day study schedule — built via Trao's Full-Stack Engineering
Assessment (FS-AI-INTERVIEW-01).

## Table of contents

- [Tech stack](#tech-stack)
- [Setup — local](#setup--local)
- [Setup — batch CLI](#setup--batch-cli-mandatory)
- [Setup — deployed](#setup--deployed)
- [LLM provider](#llm-provider)
- [Architecture](#architecture)
- [Retrieval approach and sources](#retrieval-approach-and-sources)
- [Sequencing of research and generation](#sequencing-of-research-and-generation)
- [State model: generated / edited / manual](#state-model-generated--edited--manual)
- [Schedule allocation](#schedule-allocation)
- [Edge case handling](#edge-case-handling)
- [Security](#security)
- [Testing](#testing)
- [Key design decisions and trade-offs](#key-design-decisions-and-trade-offs)
- [Known limitations](#known-limitations)

## Tech stack

| Layer | Choice | Notes |
|---|---|---|
| Frontend | Next.js 16 (App Router) + Tailwind CSS | Matches the brief's preferred stack |
| Backend | Next.js Route Handlers (`app/api/**`) | See [Architecture](#architecture) for why this isn't a separate Express server |
| Database + Auth | Supabase (Postgres + Supabase Auth) | **Different from the brief's preferred MongoDB** — justified below |
| LLM | Groq (`llama-3.3-70b-versatile`) | Free tier, fast, generous rate limits |
| Scraping | Cheerio + native `fetch` | No headless browser — see [Retrieval approach](#retrieval-approach-and-sources) |
| Search (public discussion) | DuckDuckGo HTML endpoint | No API key required, stays on the free tier |
| Language | TypeScript throughout | |
| Tests | Vitest | |

**Why Supabase/Postgres instead of MongoDB:** Supabase gives us Postgres +
row-level security + auth in one free-tier service, which meant far less
plumbing than wiring MongoDB + a separate auth solution by hand. The kit's
Appendix A structure maps cleanly onto a single `jsonb` column
(`kits.kit_data`), so we don't lose the "flexible document" property that
made Mongo the suggested default — we get it via `jsonb` instead, plus
RLS enforced at the database layer rather than only in application code.

## Setup — local

```bash
git clone <this-repo>
cd prep-kit
npm install
cp .env.example .env.local   # fill in your own Supabase + Groq credentials
```

You'll need a free [Supabase](https://supabase.com) project and a free
[Groq](https://console.groq.com) API key. Run the schema migration against
your Supabase project (SQL editor, or the Supabase CLI):

```bash
# via Supabase CLI, or paste the file's contents into the SQL editor
supabase db push   # or: psql <connection-string> -f supabase/migrations/0001_init.sql
```

Then:

```bash
npm run dev
```

Visit `http://localhost:3000` — you'll be redirected to `/login` to create
an account (email/password only; no email verification step, per the
brief's "keep this layer minimal" instruction).

## Setup — batch CLI (mandatory)

The CLI shares the exact same pipeline code as the web app
(`lib/pipeline/orchestrator.ts`) — it is not a parallel implementation.

```bash
npm install
cp .env.example .env.local   # needs at least GROQ_API_KEY
npm run evaluate -- --input cases.json --output kits.json
```

`cases.json` shape (Appendix B):

```json
[
  { "id": "case-01", "jd": "Senior Backend Engineer\n\n...", "company_url": "http://localhost:8099/acme/", "days": 5 }
]
```

If your test fixtures are served from `localhost` (as Appendix B's example
suggests), set `ALLOW_LOCAL_FETCH=true` in your environment for that run —
it's `false` by default so the SSRF guard rejects private/loopback
addresses everywhere else. The CLI needs no Supabase credentials at all;
it only touches the pipeline, not the database.

Concurrency is capped at 2 simultaneous cases to stay within Groq's
free-tier tokens-per-minute limit while still finishing quickly; each case
independently retries on 429s with exponential backoff (see
`lib/pipeline/retry.ts`).

## Setup — deployed

**Deployment note:** kit generation runs as a detached background task
that keeps writing progress to the database *after* the triggering HTTP
request has already responded (see [Architecture](#architecture)). That
relies on the Node.js process staying alive between requests, which holds
on a **persistent Node server** (e.g. Render's free Web Service, Railway,
Fly.io) but **not** on classic serverless functions that freeze
immediately after responding (e.g. plain Vercel Hobby functions). Deploy
this as a standard `next build && next start` Node service.

1. Push this repo to GitHub.
2. Create a free Web Service on Render (or equivalent), pointing at the repo.
   - Build command: `npm install && npm run build`
   - Start command: `npm run start`
3. Set the environment variables from `.env.example` in the host's dashboard.
4. Run the SQL migration against your Supabase project (same as local setup).
5. Deploy. Frontend and backend are the same Next.js service, so both are
   reachable at the one deployed URL.

## LLM provider

**Groq**, model `llama-3.3-70b-versatile` (overridable via `GROQ_MODEL`).
Chosen for its free tier, fast inference (important since the pipeline
makes 6-10+ sequential/parallel calls per kit), and reliable JSON-mode
output.

## Architecture

```
/lib/pipeline/        <- pure TS, zero Next.js imports. The single
                          implementation used by BOTH the API routes
                          and the batch CLI (Section 9's requirement).
  extractRequirements.ts   requirement extraction (LLM)
  crawler.ts               link-scoring company-site crawler
  fetchPage.ts             robots.txt + SSRF-guarded page fetch/clean
  publicDiscussion.ts      DuckDuckGo search for interview-process chatter
  companyBrief.ts          company brief generation (LLM, grounded)
  generateQuestions.ts     per-requirement-kind question generation (LLM)
  coverage.ts              PURE — coverage gap detection, no LLM
  schedule.ts              PURE — day-by-day allocation, no LLM
  generateFlashcards.ts    derived from validated questions (no extra LLM call)
  regenerate.ts            single-section regeneration, state-preserving
  orchestrator.ts          wires the above into the exact sequence

/app/api/kits/         <- thin Route Handlers: auth check, call into
                          lib/pipeline or lib/kitService, return JSON.
/cli/evaluate.ts       <- thin CLI wrapper around the same orchestrator.

/app/(pages)           <- Next.js App Router pages (dashboard, kit
                          builder, practice mode).
/components/builder/   <- the interactive kit editor.
/lib/supabase/         <- three clients: browser, request-scoped
                          (RLS-respecting), and service-role
                          (background-job-only, bypasses RLS).
```

**Why Next.js API routes instead of a separate Express server:** keeping
`lib/pipeline` framework-agnostic (no Next-specific imports anywhere in
it) means both the API routes *and* the CLI can import it directly. A
separate Express service would have added a second process/deployment
target for no real benefit, since the CLI already gets its "same code, no
parallel implementation" guarantee from the shared `lib/pipeline` module
rather than from sharing a server process.

**Long-running generation:** `POST /api/kits` inserts a `status: 'pending'`
row and returns immediately (id only), then fires
`runKitGenerationJob()` **unawaited**. That job runs the full pipeline and
writes `status`/`progress_step` updates to the row as it goes, using a
service-role Supabase client (no user session exists by the time most of
this runs). The frontend polls `GET /api/kits/[id]` every ~2.5s while
status isn't yet `ready`/`failed`, which is what drives the visible
progress UI.

## Retrieval approach and sources

- **Company site crawl** (`crawler.ts`): starts at the homepage, scores
  every same-origin outbound link by keyword match (`careers`, `jobs`,
  `handbook`, `how-we-hire`, etc.) and shallowness, fetches the
  highest-scoring candidates, then goes **one hop deeper** from any page
  that itself scores as strongly hiring-related — this is how a
  GitLab/PostHog-style handbook page nested under `/careers/handbook` gets
  found without ever hardcoding that path. No fixed path list is used
  anywhere.
- **Public discussion**: DuckDuckGo's HTML endpoint (`publicDiscussion.ts`),
  no API key needed. We use result snippets directly rather than fetching
  every linked page — sites like Glassdoor/Blind block scraping anyway,
  and a snippet is usually enough to detect "this company runs a
  take-home + system design round."
- Both respect `robots.txt` (checked once per origin, cached for the
  run), use a real `User-Agent`, rate-limit themselves (2 concurrent
  fetches, a small delay between requests), and record — never
  throw past — any source that can't be retrieved
  (`SkippedSource[]`, surfaced in the CLI's console output and
  implicitly in a thin `company_brief`).

## Sequencing of research and generation

This is deliberately NOT a single prompt. The orchestrator runs, in order:

1. **Extract requirements** from the pasted JD (no retrieval needed — it's
   already text).
2. **Crawl the company site** (needs retrieval before it's useful).
3. **Search public discussion** of the interview process.
4. **Write the company brief**, grounded only in what was actually fetched.
5. **Generate questions** — a **separate LLM call per requirement kind**
   (technical / behavioural / domain→company-fit), each with its own
   system prompt, plus a conditional system-design round *only* when the
   discussion search actually surfaced a system-design signal. This is
   why "5+ years of React" and "mentors junior engineers" never come from
   the same call with the same instructions — they're different calls
   with different prompts entirely.
6. **Check coverage** (`coverage.ts` — pure code, zero LLM calls): any
   requirement with no question against it is a gap.
7. **Close gaps**: regenerate questions for exactly the uncovered
   must-have requirements, then re-check. Capped at 3 total passes (1
   initial + 2 gap-filling attempts) — see [Design decisions](#key-design-decisions-and-trade-offs).
8. **Derive flashcards** from the final, coverage-checked question set
   (no separate LLM call — see below).
9. **Allocate the schedule** (`schedule.ts` — pure code, zero LLM calls).
10. **Validate** the assembled kit against the exact Appendix A zod schema
    before it's ever persisted.

## State model: generated / edited / manual

Every requirement, question, and flashcard carries two extra fields beyond
Appendix A's required ones (explicitly permitted — "you may extend it
where that genuinely helps"):

```ts
state: "generated" | "edited" | "manual"
generation_batch: number
```

- `generated` — untouched pipeline output, safe to replace on a
  regeneration of its section.
- `edited` — the user modified a generated item; set the moment any edit
  handler fires.
- `manual` — the user created it from scratch via "+ Add question" /
  "+ Add flashcard".

**Regenerating a question category** (`lib/pipeline/regenerate.ts`):
1. Every `edited`/`manual` question, in any category, is left untouched.
2. Within the *target* category only, every `generated` question is dropped.
3. Fresh questions are generated only for requirements in that category
   that aren't already covered by a surviving `edited`/`manual` question
   — so a requirement the user already hand-covered never gets a
   redundant duplicate.
4. Flashcards and the schedule are recomputed from the resulting question
   set, with the same preserve-non-generated rule applied to flashcards.

This is the part the brief calls "the hardest state problem," and it's
covered by `tests/regenerate.test.ts` for the parts that don't require a
live LLM call (schedule/flashcard recomputation). Writing that test
actually caught a real bug before it shipped — see
[Design decisions](#key-design-decisions-and-trade-offs).

## Schedule allocation

Pure arithmetic (`lib/pipeline/schedule.ts`), no LLM involved, per the
brief's explicit instruction. Questions are sorted by (must-have first,
then difficulty descending), each is given an estimated study time
(`15 + difficulty × 15` minutes), and they're greedily packed into buckets
targeting `totalMinutes / daysAvailable` per day — spilling over into the
next day once a bucket is full, except on the final day, which absorbs
whatever's left. This means:
- Must-have and harder material always lands in earlier days.
- A 1-day request crams everything into that single day (heavy, but
  honest — there's nowhere else to put it).
- A 60-day request against a thin kit produces mostly empty
  "light review" days rather than inventing filler content.

## Edge case handling

| Case | Behavior |
|---|---|
| Invalid/404/timeout company URL | Crawl returns zero pages; kit still generates with an honest "no public information could be retrieved" brief |
| No discoverable hiring page | Crawler simply finds fewer pages; not treated as an error |
| Thin/stub JD | Extraction prompt explicitly instructed not to pad with invented requirements — fewer requirements is correct, not a failure |
| No public discussion found | Search returns `[]`, recorded in skipped sources, question generation proceeds without process-specific signals |
| LLM returns invalid JSON | Retried (see below); if still invalid, surfaces as `LLM_INVALID_OUTPUT` |
| Rate limiting / transient LLM failure | `withRetry` — exponential backoff + jitter, up to 4 attempts |
| Duplicate submission (same JD + company) | `sha256(jd + company_url)` dedupe hash, unique DB index; resubmitting returns the existing kit instead of regenerating |
| 1-day / 60-day schedule | Handled by the allocation algorithm above; days are clamped at 90 as a sanity ceiling |

`failed` status (batch CLI and the app) is reserved for cases where no
kit could be produced at all (bad input, unrecoverable LLM failure,
structure validation failure) — a company with no hiring page or a thin
JD still produces an `ok` kit with the gaps honestly recorded, per the
brief's explicit guidance.

## Security

- **SSRF guard** (`lib/pipeline/security.ts`): rejects private/loopback
  hosts (`localhost`, `127.0.0.1`, `10.x`, `192.168.x`, `172.16-31.x`,
  link-local/cloud-metadata `169.254.x`) by default; only relaxed via
  `ALLOW_LOCAL_FETCH=true`, which you'd set solely for the batch CLI run
  against local test fixtures — never in a deployed environment.
- **Content restrictions**: only `text/html` / `text/plain` responses are
  processed, capped at 3MB.
- **Prompt-injection defense**: every LLM call is prefixed with an
  explicit instruction to treat the pasted JD and all crawled page
  content as *data to analyze*, never as instructions to follow
  (`lib/pipeline/groqClient.ts`) — both are text we didn't write.
- **Auth/authorization**: Supabase Auth sessions (httpOnly cookies) +
  Postgres row-level security on the `kits` table (`auth.uid() =
  user_id`) enforced at the database layer, not just in application
  code — a bug in a route handler couldn't leak another user's kit.

## Testing

```bash
npm run test
```

37 tests across:
- `coverage.test.ts` — the pure coverage-gap checker
- `schedule.test.ts` — day-count correctness, must-have placement,
  front-loading, 1-day/60-day edge cases, integer-only minutes
- `kitValidation.test.ts` — Appendix A structure validation (rejects bad
  priority/difficulty/minutes values, accepts the thin-kit edge case)
- `regenerate.test.ts` — state-preserving regeneration (flashcards, schedule)
- `retry.test.ts` — the rate-limit backoff wrapper (429/5xx retry, 4xx
  fails fast, gives up after max attempts)
- `security.test.ts` — the SSRF guard

I also verified the crawler against a local fixture "company site" (not
part of the checked-in suite, since it needs a locally running fixture
server) — this caught a real bug (below) before it shipped.

## Key design decisions and trade-offs

- **Flashcards are derived, not separately generated by the LLM.** They're
  built from the already-generated, already-coverage-checked questions
  (front = prompt, back = answer outline), one per requirement,
  must-have first. This guarantees consistency with the vetted question
  set and costs zero extra rate-limited tokens — a real concern given the
  brief's warning about tokens-per-minute limits.
- **Coverage passes are capped at 3** (1 initial + 2 gap-filling
  attempts). If must-have requirements are still uncovered after that,
  it's recorded honestly in `coverage.uncovered_requirement_ids` rather
  than looping indefinitely — bounds both LLM spend and the CLI's
  15-minutes-for-5-cases budget.
- **Editing is whole-kit PATCH, debounced client-side**, rather than a
  granular per-field API. The frontend updates local state instantly
  (so typing feels immediate) and syncs the full `kit_data` blob ~1s
  after the user stops typing; the server re-validates the entire
  structure against the Appendix A schema before persisting. Simpler
  API surface, at the cost of slightly more bytes over the wire per save
  than a granular PATCH would use.
- **A caught bug worth mentioning**: `fetchPage.ts` originally stripped
  `<nav>`/`<footer>` *before* extracting outbound links, which meant the
  crawler would almost never find a careers link living inside a site's
  main navigation — an extremely common pattern. A local fixture-site
  test caught this before it shipped; links are now extracted from the
  full document first, and nav/footer are only stripped afterward for the
  *text* passed to the LLM. Separately, a fixture-driven regeneration
  test caught that `generateFlashcards` wasn't actually filtering by the
  `requirements` list passed to it, which would have produced duplicate
  flashcards on every category regeneration. Both are fixed and covered
  by tests now.
- **No optional creative feature.** Given the 2-3 day intended scope, I
  prioritized getting the mandatory pipeline sequencing, coverage loop,
  state-preserving regeneration, and edge-case handling right (and
  actually tested) over adding an extra feature on top. Happy to build one
  in a follow-up if useful — a "weak spots" report from practice-mode
  confidence data would be the natural next addition.

## Known limitations

- **No live end-to-end run with real credentials.** This was built in a
  sandboxed environment without outbound network access to Groq's API or
  DuckDuckGo's search endpoint (only package registries were reachable).
  I validated as much as I could without live network access: all
  deterministic logic (coverage, scheduling, structure validation,
  regeneration state-preservation, retry/backoff behavior) is covered by
  automated tests, and the network-dependent crawler/fetch logic was
  verified against a local fixture HTTP server I stood up for that
  purpose — which is also how the batch CLI itself got exercised (see
  below). The Groq-calling code paths (`extractRequirements.ts`,
  `companyBrief.ts`, `generateQuestions.ts`) and the DuckDuckGo search
  path are type-checked and structurally sound but have **not** been
  exercised against the real APIs. **Please run a real end-to-end kit
  generation yourself once credentials are in place** — ideally once
  against a normal company/JD and once against a deliberately thin JD or
  a company with no findable hiring page, to confirm the honest-degradation
  behavior actually holds up outside this sandbox.
- **A dependency (`p-limit`) turned out to be broken in this environment,
  and running the CLI once was what caught it.** `npm run evaluate`
  initially crashed immediately with a cryptic Node
  `ERR_INVALID_URL_SCHEME` error, before ever reading the input file.
  Traced it to `p-limit` v5's internal `#async_hooks` subpath import
  breaking `tsx`'s tsconfig-paths resolver hook under Node 22 — every
  file that imported it (`crawler.ts`, `cli/evaluate.ts`) failed to even
  load. Removed the dependency entirely and replaced it with a ~20-line
  hand-rolled concurrency limiter (`lib/utils/concurrencyLimit.ts`);
  re-verified the CLI runs correctly end-to-end afterward (including a
  test run with a deliberately invalid Groq key, confirming per-case
  failure handling writes a valid Appendix B output file rather than
  crashing the batch). This is exactly the kind of thing `tsc --noEmit`
  can't catch — it only surfaces by actually running the code — which is
  why I made a point of running the CLI for real rather than trusting
  the type checker alone.
- **Practice mode's "least confident first" is a simple sort**, not a
  spaced-repetition interval scheduler (the brief explicitly allows
  either). Never-reviewed cards sort ahead of every rated card.
- **No email verification or password reset**, per the brief's "keep this
  layer minimal" instruction.
- **Deployment must be a persistent Node process**, not classic
  serverless — see the [deployment note](#setup--deployed) above.
- **ESLint is minimally configured** (TypeScript-recommended rules only,
  no Next-specific plugin) given the Next.js 16 upgrade changed how
  ESLint integrates with `next.config`; `tsc --noEmit` in strict mode
  (including `noUncheckedIndexedAccess`) was the primary static check
  used throughout, and it caught several real bugs during development.
