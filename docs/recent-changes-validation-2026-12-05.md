# Recent-change validation and refinement

Release 0.42.1 reviews the client, practice-account and website-pause work introduced in 0.42.0. The architecture, database schema and existing Cloudflare resources are retained.

## Issues addressed

- A page first opened during a pause had lost its ordinary navigation/footer after sign-in or reopening. The paused response now retains those elements in inert templates and restores them only when appropriate. Availability changes invalidate the short-lived public-copy cache, so reopening shows newly published words without a manual refresh.
- Holding-page previews now treat whitespace-only messages and impossible calendar dates consistently with the saved page. A conflicting availability save retains the owner's draft for review.
- Completion/undo and note submission could write the same activity at once. Writes are coordinated by account, assignment, item and date; unrelated activities remain usable. A retained page cannot use an old toggle payload after a confirmed save.
- Clients without a saved timezone could see different dates on Today, the daily calendar and check-ins. Those defaults now agree on Europe/London; explicit account/calendar selections still apply. Flexible sessions already logged today lead to review instead of another completion prompt.
- Shared save refreshes now preserve drafts that were already present in other forms before the save began. Returning to a coaching form while its earlier request is still pending cannot submit it a second time.
- Practice credentials have clearer close/copy controls and a manual-copy fallback. An uncertain password response provides an explicit way to reload the latest practice-account state. Late responses cannot reopen a closed dialog or expose its credentials. Tests also cover missing-catalogue rollback without affecting the real workspace.

The practice account continues to use ordinary client authentication and the existing private credential action. Site availability remains Open on the live workspace; no pause was activated against production visitors for this review.

## Validation

- Full application suite: 522 passed, two existing optional skips, zero failures.
- All eight existing usability scripts passed, including the expanded save and coaching-draft scenarios.
- Client, pause and practice browser suites passed at 320, 390 and 1280 CSS pixels. Coverage includes long titles, keyboard dates, same-record write races, pre-existing drafts, navigation during sends, partial failures, password-response loss, clipboard denial, dialog closure, same-tab reopening and stale availability saves. Representative screenshots were inspected.
- Independent review passed 58 security, session, Google, pause-boundary and encrypted-backup checks without an additional access-control or persistence blocker.
- Upgrade from the deployed 0.42.0 module passed 419 Cloudflare checks. The final fresh build passed 415 Cloudflare checks and the deployment dry run.
- Syntax and Worker TypeScript checks passed. Schema remains 25; there is no new database migration.

All test writes used disposable fictional local/workerd accounts. The production pause was not activated and live client records were not used for testing. These are automated browser checks at representative sizes, not physical-device certification.

## Deployment

Version 0.42.1 was deployed to https://formfire.uk/ on 5 December 2026 at 02:54 UTC and receives 100% of production traffic.

- Source commit: `731442fb3ff49de2f42168db7d0116c5b14408f0`.
- Cloudflare Worker version: `55cc4569-6f7b-4b29-a75b-1e1bb44024b7`.
- Deployment: `655fac32-e736-4fcb-b1ad-8cda3d8d965d`.
- Production module: 2,790,744 bytes; SHA-256 `32c8fc0e00270717c12ef160ae70ff59ddf87c428c6eaba2d5decdd3178558f6`. The module fetched back from Cloudflare matches the locally verified release.
- Existing bindings, secret references and Durable Object namespaces were retained. No paid resource was added.
- Live browser verification at https://formfire.uk/#/app displayed Version 0.42.1. The Check connection action returned: “Connected. Version 0.42.1. Your page and edits have stayed in place.”

The live website remains Open. Authenticated client, admin, practice-account and pause transitions were tested using disposable fixtures rather than production accounts.
