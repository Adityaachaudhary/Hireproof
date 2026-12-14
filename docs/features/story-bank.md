# Feature design: Story bank (STAR stories)

Status: **v1 built (2026-12-14). Needs migration 0003 applied** · Roadmap: Tier 1 #3 (`docs/ROADMAP.md`)

## Problem

Behavioural rounds ask the same handful of things in different words: a
conflict, a failure, leading without authority, a tight deadline. Candidates
re-invent answers for every application, or walk in with none. A story
bank lets them write 6–10 good stories **once** and shows, for every kit,
which story answers which question and which themes have no story yet.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Scope | Per user, shared by all kits | Write once, reuse everywhere, so users come back |
| Structure | STAR fields (situation, task, action, result) + title | The format interviewers expect; forces a result |
| Tags | Fixed list of 12 competencies (`types/story.ts`) | Matching needs a shared vocabulary; free tags drift |
| Matching | **Rules only, no LLM** | Instant, free, explainable ("shared themes: conflict, influence"), runs in the browser |
| AI | One optional call: draft stories from a saved resume | Solves the blank page; reuses resumes from the gap analysis |
| AI trust | Each draft must quote a line from the resume verbatim, or it is dropped; model told never to invent numbers | Same verification idea as gap-analysis evidence |
| Drafts | Returned to the browser, saved only when the user accepts | The user owns what goes into the bank |
| Limits | 30 stories per user, 2,000 chars per STAR field | Keeps matching fast and rows small |

## Matching (`lib/story/match.ts`)

For each kit question in the `behavioural` or `company-fit` category:

1. **Question themes**: `detectCompetencies` (keyword dictionary in
   `lib/story/competencies.ts`) over the prompt plus the text of its linked
   requirements.
2. **Story themes**: the user's tags (weight 3) plus themes detected from the
   story text (weight 2).
3. **Score** = sum of weights of shared themes + 0.5 per shared content word
   (max 2). Suggest a story when it shares at least one theme, or at least 4
   content words. Top 2 per question, with reasons.
4. **Gaps**: themes the kit needs (from those questions and its behavioural
   requirements) that no story covers. Shown as "write a story about …".

No AI here on purpose: the match is a hint, the user decides, and a wrong
hint costs nothing.

## Draft from resume (`lib/story/draftFromResume.ts`)

`POST /api/stories/drafts { resume_id }` makes one `callGroqJSON` call that
returns up to 5 drafts `{ title, situation, task, action, result,
competencies, source_quote }`. Code then:

- drops drafts whose `source_quote` isn't in the resume (`verifyEvidence`),
- drops unknown competencies and caps every field,
- leaves `result` empty when the resume has no outcome. The UI then asks the
  user to add one.

## Data

`supabase/migrations/0003_story_bank.sql`: table `stories` (id, user_id,
title, situation, task, action, result, competencies text[], source
`manual|resume_draft`, created_at, updated_at) with own-row RLS.

## API

| Route | Does |
|---|---|
| `GET /api/stories` | List the user's stories |
| `POST /api/stories` | Create (validated by `StoryInputSchema`) |
| `PATCH /api/stories/[id]` | Update |
| `DELETE /api/stories/[id]` | Delete |
| `POST /api/stories/drafts` | AI drafts from a resume (not saved) |

## UI

- **Story bank** page (`/stories`, sidebar): list, STAR editor with theme
  toggles, delete, "Draft from my resume".
- **Stories** tab in each kit: theme gaps, then each behavioural or
  company-fit question with up to 2 suggested stories and why.

## Tests

`tests/story.test.ts`: competency detection, scoring and ranking, gaps,
draft validation (unverified quote dropped, unknown tags removed).

## v1.1 ideas

- Remember the user's chosen story per question (store in a kit column)
- "Tighten this story" AI pass (shorter, stronger result line)
- Practise a story aloud against a question (ties into mock interviews)
- Warn when one story is suggested for too many questions
