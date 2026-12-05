# Easier everyday client journeys

Release 0.45.0 keeps the existing Node/SQLite and Cloudflare Worker architecture. It adds no service, schema migration or integration. The changes remove repeated navigation and form work while keeping every client record an explicit choice.

## What changed

- **Today → actual workout.** The next scheduled session, a single flexible session or the next scheduled preview opens the matching current plan item with its exercise guidance expanded. The client can return to the whole day. A stale or foreign item identifier cannot select a record outside the active assignments already returned for that account. Future dates remain previews.
- **Today → actual meal.** A pending personal meal opens its selected date and highlights the matching meal. A seven-day strip replaces seven full day panels; the shopping list still combines remaining meals for the entire week. Nutrition estimates remain available in a disclosure.
- **Have it again.** Up to three recent foods or recipes appear near the diary date controls. The earlier quantity and meal are visible, with an optional editor. Log again deliberately records the displayed date using the original snapshot and existing repeat endpoint. The client can change portion/meal first. Preparing food never implies that it was eaten.
- **Resume a check-in.** An unfinished draft reopens at the first unanswered required step. Completed choices open Support and the review, with Send still explicit. Drafts retain their week/account separation, and uncertain sends remain labelled for review.
- **A clearer programme session.** Movements/timers and recording controls precede optional background guidance. Unsaved outcome, effort and notes stay in the current tab for the same account, programme, session and date. Saved-version changes require a comparison; sign-out and account switching clear private drafts. Timers remain foreground helpers and never save a completion.

The small-win collection, reduced-motion support, five primary destinations, historical records and Alex's existing feedback loop remain available. No personal targets, exercise progression, completed workouts or meals are inferred automatically. The owner guide describes the updated journeys.

## Validation

- Full automated suite: 551 passed, 2 skipped, 0 failed (553 tests).
- Syntax checks, Worker TypeScript checks and deployment dry run passed.
- Cloudflare SQLite runtime: 480 checks on a fresh workspace and 484 on an upgrade from the exact deployed 0.44.0 bundle. Restart, preserved records and role/ownership controls pass.
- All eight DOM usability scripts, the full graphical check-in journey, existing client journey and practice-switch browser suites passed.
- The new combined client journey checks Today-to-workout/meal links, saved-state changes, invalid focus links, selected dates, cooking, resumed check-ins, training drafts and 16 responsive layouts at 320/390/768/1280px.
- Food browser checks cover original snapshots, edited quantities/meal slots, failed and lost responses, changed retry conflicts, double taps, late date/account changes and eight responsive layouts. The 29 related model/save tests and existing client-simplicity browser suite passed.
- Training browser checks cover navigation/reload, date/account separation, failed/lost responses, stale saved revisions, explicit discard and four responsive layouts. Five focused tests passed. Independent review found and verified fixes for late-save/reopened-form revision handling and preservation of newer drafts.
- Practice switching retains an off-page training draft when cancelled, clears it after a confirmed switch, and waits for pending saves before switching accounts.
- Mobile/desktop screenshots were reviewed. All 112 public assets in the final Worker bundle match the final source files.

Authenticated browser writes use disposable fictional workspaces; production client records are not used for testing. Publication and live verification are recorded below after deployment.

## Published release

- Source commit: `04d1f38c6e6482c67ad86ba194762e83d2aaa7c7` on GitHub `main`.
- Published to the existing `form-fire` Worker at 08:35:26 UTC on 5 December 2026, with 100% traffic on version `c4c41480-f1b0-497f-82d2-8c18307e3c3d` (deployment `3afde728-32d4-4eb7-9ab2-b57721f84f78`).
- Downloaded production module verified against the final build: 2,898,298 bytes; SHA-256 `bbb850f538574296f2ecbb779e181caf1f438ad9b0cf259dc38ce9f50366a4b8`.
- Existing bindings, secrets, Durable Object namespaces, schema version 27 and public-site mode are unchanged. No infrastructure or paid resources were added.
- Live browser verification at <https://formfire.uk/#/app> displayed Version 0.45.0. Selecting Check connection returned: “Connected. Version 0.45.0. Your page and edits have stayed in place.”
