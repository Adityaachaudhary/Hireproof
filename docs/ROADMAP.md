# Product roadmap: AI Interview Prep Kit

What's done, what's next, and why. Update the status boxes as features ship,
and add a short design note (or link to one under `docs/`) before starting
each new feature.

**Status key:** `[x]` shipped · `[~]` in progress · `[ ]` planned

---

## Positioning (read this first)

The question every feature should help answer: **"Why not just paste the job
description into ChatGPT?"**

What we already have that ChatGPT doesn't:
- Real company research (crawls the company site + public interview discussion)
- **Coverage guarantee**: every requirement in the JD maps to at least one question
- A structured, editable, saved kit (brief, questions, flashcards, schedule)

What we're building toward: going from *generating prep material* to
**knowing your background, testing you, and telling you when you're ready.**

---

## Phase 1: UI polish ✅ (shipped)

UI-only pass; pipeline, API routes and data model unchanged.

- [x] Landing page for signed-out visitors (signed-in users still go to `/dashboard`)
- [x] Login page redesign: sign in / sign up switch, show-password, `?mode=signup` deep link
- [x] Client-side navigation with `next/link` everywhere (no full page reloads)
- [x] `loading.tsx` skeletons (dashboard, kit, practice), `error.tsx`, `not-found.tsx`
- [x] Toast notifications (regenerate success/failure, delete, practice save errors)
- [x] Failed kits: **Retry generation** + **Edit inputs**
- [x] Autosave: retry link on "Couldn't save", warn before leaving with unsaved edits
- [x] Generation progress: 8-step live checklist, progress bar, elapsed timer
- [x] Dashboard: stats strip, kit cards (company/role/coverage/practiced), search, status filter, delete with confirm, auto-refresh while generating
- [x] Practice: 3D card flip, keyboard shortcuts (Space / 1–5), progress bar, end-of-round summary
- [x] New kit form: example JD, word/char count, day presets, batch upload behind "Advanced"
- [x] Builder: readiness score, tab counts, auto-growing text areas, clickable sources, schedule "day done" ticks (localStorage)
- [x] Auth: clear messages for "email not confirmed" / rate limit; post-signup "check your inbox" notice

### Phase 1 follow-ups / known issues
- [x] Grayscale vs colour: decided 2026-12-14. Light/dark themes with one solid accent (deep teal) and muted status colours, no gradients. Theme switch in the navbar (`next-themes`); tokens in `app/globals.css`
- [ ] Project lives in OneDrive: `node_modules` / `.next` got offloaded to cloud-only and broke the dev server. Move the repo out of OneDrive, or exclude those folders from sync
- [ ] Delete `node_modules_old/` and `.next_old/` (backup folders, also break `tsc`)
- [ ] Run `npm run lint`, `npm test`, `npm run build` cleanly (blocked by OneDrive earlier)
- [ ] Commit the pending security changes (`fetchPage.ts`, `security.ts`) separately from UI work
- [ ] `next dev` auto-generates `AGENTS.md` / `CLAUDE.md`: commit them or set `agentRules: false`
- [ ] Supabase: either disable "Confirm email" (matches README) or set Site URL to the local dev port
- [ ] Server-side: duplicate detection (`kitService.createKit`) returns a *failed* kit for identical inputs. Currently worked around on the client; consider excluding `status = 'failed'` in the dedupe lookup

---

## Tier 1: differentiators (USP)

### 1. Resume-to-job gap analysis `[x]` v1 built
Upload a CV; each JD requirement is marked **strong / partial / missing** with
evidence quoted from the resume. Prep then focuses on gaps instead of treating
every requirement equally.
- Why: makes the kit about *you*, not a generic role.
- Builds on: `role.requirements` (stable ids `r1…`), `callGroqJSON`, readiness score.
- Design doc: `docs/features/resume-gap-analysis.md` (hybrid: rules + one AI call, verified evidence)

### 2. Mock interview with AI feedback `[x]` v1 built
Answer a question by typing or voice; get feedback against that question's
`answer_outline` and linked requirements: what you missed, a score, STAR
structure check (behavioural), and one realistic follow-up question.
- Why: today questions can only be *read*, not *practised*. Biggest single gap.
- Notes: voice via the browser's speech recognition (0 Groq calls; Whisper is a
  later opt-in). Store attempts per question so progress can be shown over time.
- Design doc: `docs/features/mock-interview.md` (1 Groq call per answer, +1 per follow-up; 40/day cap)

### 3. Story bank (STAR stories) `[x]` v1 built
Write 6–10 career stories once; the app links them to behavioural
requirements across **all** kits and suggests which story answers which question.
- Why: reusable across applications, so users come back.
- Notes: user-level data (not per-kit), pairs naturally with the resume profile from #1.
- Design doc: `docs/features/story-bank.md` (rules-only matching, AI drafts grounded in the resume)

### 4. Daily practice loop `[x]` v1 built
- Real **interview date** instead of "days until interview" (schedule shows "Today: Day 3")
- **Spaced repetition (SM-2)** replacing the least-confident-first sort (`last_reviewed_at` already stored)
- A single "today's review" queue across all kits, plus a streak
- Optional email reminder (not in v1: needs an email provider + scheduled job)
- Why: without it, users generate one kit and never return.
- Design doc: `docs/features/daily-practice-loop.md` (no LLM calls; ratings saved in batches)

---

## Tier 2: strong additions (dropped, not planned)

Decided 2026-12-14: none of these will be built for now.

| Feature | Why | Notes |
|---|---|---|
| Round-specific prep (recruiter screen / technical / system design / hiring manager / final round) | Real interviews come in stages | Could be a kit option or a per-kit filter |
| "Questions to ask them" | Quick to build, candidates always struggle | Generate from company brief + discussion |
| Post-interview debrief (questions asked, how it went) | Improves the next kit; later, anonymised "commonly asked at X" | New per-kit section |
| Thank-you email draft after each round | Small effort, users notice it | Uses debrief + brief |
| One-page cheat sheet / PDF export | Night-before revision, easy to share | Print stylesheet or server PDF |
| Calendar export (.ics) of the schedule | Plan lives in the user's real calendar | Needs interview date (#4) |
| Richer company research: recent news, funding, launches | "Why do you want to work here?" needs current facts | Extend `companyBrief` |

---

## Tier 3: growth and reach

- [x] **Application tracker**: v1 built. Board of all applications by stage on the dashboard, each linked to its kit, 0 AI calls. Design doc: `docs/features/application-tracker.md`
- [ ] **Browser extension**: "Create prep kit" button on LinkedIn/Indeed job pages (biggest growth lever, removes copy-paste). Maybe later
- [ ] **Share with a mentor**: read-only link with comments on answers
- [ ] **Technical practice mapping**: requirement → practice problem types / resources

---

## Recommended build order

1. **Resume gap analysis** (Tier 1 #1): shipped (migration 0002)
2. **Mock interview with feedback** (Tier 1 #2): shipped (migration 0005)
3. **Story bank** (Tier 1 #3): shipped (migration 0003)
4. **Daily loop** (Tier 1 #4): shipped (interview date, SRS, Today queue, streak; migration 0004)
5. ~~Tier 2~~: dropped
6. **Application tracker** (Tier 3): v1 built (migration 0007)
7. Later, maybe: browser extension, mentor sharing, technical practice mapping

## Conventions for new features

- Keep `types/kit.ts` (Appendix A) stable. New data goes in **optional** fields
  or separate columns/tables so existing kits still validate.
- Every LLM call goes through `callGroqJSON` (injection guard + retry + JSON parsing).
- IDs are assigned in code, never by the model.
- New tables get row-level security (`auth.uid() = user_id`) in a numbered migration under `supabase/migrations/`.
- Deterministic logic (validation, scoring, merging) gets unit tests in `tests/`.
