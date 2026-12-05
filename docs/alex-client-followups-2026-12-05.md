# Alex's client follow-ups — 5 December 2026

Release 0.41.0 adds a private next-step workflow to the existing coaching workspace. Alex can turn an agreed action into a dated reminder without maintaining a separate list or sending a message.

## How Alex uses it

1. Open Clients, choose a person, and open Next follow-up.
2. Write the next step, choose a date, and save. Each client has one open next step, keeping the list focused.
3. On the overview, due steps appear with the other saved tasks. Future steps stay under Upcoming client follow-ups. Both link directly to the correct client and open their follow-up.
4. Change the date or wording, mark the step done, or cancel it. Finished and cancelled steps remain in Previous follow-ups, with 20 entries per page.
5. After replying to a selected check-in, Set a follow-up opens that client's next-step editor.

Follow-ups are administrator-only. They do not send notifications or messages, activate a service, alter a client plan or appear in the client's data export. Dates are calendar dates; due status follows the owner's account time zone, falling back to Europe/London. The overview refreshes when opened or explicitly refreshed.

The owner guide and task-search keywords have been updated. The phone layout keeps the next action visible and puts editing, cancellation and history behind concise disclosures.

## Data and access

Migration 024 adds client_followups without rewriting existing client data. A partial unique index keeps one open step per client. Creation uses a submission key; updates use a version check. Repeating a confirmed completion or cancellation is safe, and an old create retry cannot reopen finished work. A stale edit fails with the user's text intact.

All endpoints are inside the existing server admin, Origin and CSRF boundaries. Private reminder text is not copied into audit events. The browser protects newer work from delayed saves and ignores late history responses after account or page changes.

The new table is included in encrypted owner backups, reviewed deletion counts and deletion revision checks. Deleting a client through the guarded account process also removes that client's follow-ups. Downloaded backups remain subject to the existing retention process. New backups use schema 24; older archives still require their matching trusted source release for restoration, as documented in WORKSPACE_BACKUPS.md.

## Validation

- Complete application suite: 485 passed, two existing optional skips, no failures.
- All eight existing usability scripts passed. The focused follow-up, owner queue and owner-guide tests passed 29 checks.
- Final build: 369 Cloudflare/workerd checks passed on a fresh workspace. A second run starting from the deployed 0.40.0 bundle passed 373 checks, including a persisted Durable Object upgrade with saved users, sessions, client requests and private notes.
- The encrypted backup/restore test includes follow-ups. The guarded deletion test verifies the count, invalidates an older preview after a new step, and checks the follow-up is removed with the client. Existing migration tests preserve prior client, exercise, plan and dining records.
- Browser tests passed at 320, 390 and 1280 CSS pixels: create, due queue, direct client links, reschedule into upcoming, completion, keyboard history, cancellation, lost-response retry, stale edits and late-save protection for another client's unsaved notes. Screenshots of the overview, client panel and editor were reviewed; no sideways overflow or page errors were found.
- Syntax checks, Cloudflare types, bundle generation and Wrangler deployment dry run passed.

These checks use disposable fictional accounts. No live client records are used for test writes. Browser coverage is automated Chromium, not a claim of physical-device testing.

Run `npm run test:followups` with the same Playwright/Chromium setup as the other browser scripts. `FF_UI_SCREENSHOTS` optionally captures screenshots. Set `FF_CLOUD_UPGRADE_FROM` to a prior built worker module when running `npm run test:cloud` to test a persisted Durable Object database upgrade before the follow-up checks.

No service, paid resource, subscription, background scheduler or additional storage namespace is added. The application continues to use its existing Worker and SQLite Durable Objects.

## Deployment

Published to GitHub main as source commit `56e5a38659396fc64757b623881c939657b4664b` and deployed to the existing Cloudflare Worker on 5 December 2026 at 02:18 UTC (Europe/London).

- Worker version: `468999a2-6cd7-4951-98ea-cbe1c6398f5b`.
- Deployment: `0eeed6a5-6300-4d20-81a4-2a593a8d813d`, serving 100% of traffic.
- Live module: 2,731,508 bytes; SHA-256 `79bff23614f89d754ad201c2a1b60ccfd1a0e348c0d150a24a3bf2196cb28edc`. The fetched production module exactly matches the tested build.
- The production health endpoint returned `ok: true`, cloud mode and release `0.41.0`.
- The public App & connection page displayed version 0.41.0; pressing Check connection returned “Connected. Version 0.41.0. Your page and edits have stayed in place.”

Existing bindings, secrets, Durable Object namespaces and compatibility settings were preserved. Live verification was read-only; authenticated follow-up flows were exercised with disposable local test accounts.
