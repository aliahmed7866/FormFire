# Simpler client screens — 5 December 2026

Release 0.40.0 continues the simplification of the existing app. The shared Node/SQLite and Cloudflare Durable Object architecture is unchanged.

- Account preferences are grouped into Goals & progress, Food & training, and App preferences. Name and Save changes stay visible. Every existing field remains in the form, including fields in closed sections, so an unrelated edit cannot erase saved preferences. Native validation opens the relevant sections before focusing an invalid field. Alex's client profile editor uses the same grouping.
- Food diary totals and each meal's nutrition figures open on request. Meal names, portions, dates and the two logging routes stay visible. Recent meals are in one expandable section; editing and repeating meals retain the original saved nutrition snapshots.
- Progress removes the duplicate summary cards and uses a simpler heading. The chart keeps its metric and Show progress action visible, with time and activity refinements in a disclosure and a visible description of the applied view. Raw records, guidance and optional logging notes open when needed. Units, calculation methods, goal history and saved measurements are unchanged.
- Account security presents three clear choices with current recovery-code and session counts. Password fields appear only when the relevant choice is opened. Account export and deletion requests are grouped under Your data. The mobile shortcut heading correctly identifies Account security.

No animation or exercise guidance was removed. No database migration, content reseeding, new service, subscription, secret or storage change is needed. Email recovery remains explicitly disconnected; this release does not add an email provider or payment integration.

## Verification

- Complete application suite: 477 passed, two existing optional skips, no failures.
- All eight existing usability scripts passed, including real saves, stale-response protection, client/owner profile editing, nutrition and progress.
- Navigation regression suite after the final label correction: 17 passed.
- Syntax checks, Cloudflare type checking, Worker build and Wrangler deployment dry run passed. The final Worker bundle passed 353 Cloudflare/workerd checks.
- New `npm run test:client-simplicity` browser regression passed at 320, 390 and 1280 CSS pixels with no horizontal overflow or script errors. The browser uses disposable fictional accounts and real local HTTP/SQLite persistence.
- Keyboard disclosure, invalid fields inside closed profile sections, saving while unrelated fields remain closed, units and preference preservation, meal edits and repeated meals, chart filters, logging focus, progress saves and raw history were exercised.
- Recovery-code generation, another real session's revocation, password changes and subsequent sign-in passed through the reorganised controls. Opening pages and disclosures does not write records.

Screenshots of food, progress, account and security were reviewed at phone and desktop sizes. At 390 pixels the initial account view had two visible form controls (name and save), versus 17 before this change. This is automated Chromium/browser coverage, not physical iPhone or Android testing.

The new script accepts FF_PLAYWRIGHT_MODULE, FF_CHROMIUM_MODULE, FF_BROWSER_EXECUTABLE and optional FF_UI_SCREENSHOTS, following the existing browser scripts. No runtime dependency was added.

## Deployment

Pending final source publication and verification of the deployed module against the tested build.
