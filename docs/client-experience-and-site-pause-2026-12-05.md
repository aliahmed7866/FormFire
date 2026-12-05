# Client experience, practice account and site availability

Release 0.42.0, 5 December 2026.

## Client experience

Today now derives its training action from saved activity: unfinished sessions, flexible sessions and the next scheduled session have distinct actions. Assigned meal plans take priority over general recipe discovery. The three main actions remain compact, previous coaching feedback stays within reach, and a partial planner or activity read failure offers recovery without discarding the working parts of Today. My plans starts with Alex's assignments; optional programme discovery is collapsed below them.

Daily calendar controls announce full dates and saved-record counts. Completion toggles, note saves and removal of measurements, food entries, planned meals and programme records protect existing drafts, newer typing, navigation and account changes. A late progress read cannot refill another account's comparison data. Successful delayed changes offer an explicit refresh where a refresh would discard a draft; uncertain responses do not pretend a change failed or succeeded.

## Alex's practice account

Clients → Practice client provides private sign-in details for `practice-client@form-fire.example`. The cloud workspace prepares the fictional account once when an owner exists. Local workspaces can prepare it from the same panel. No default password is committed or displayed publicly. Get sign-in details opens an explanation, then Create new practice password generates a fresh private password. Use a private/incognito window or a second browser to retain the owner session in the original window.

The account has two sample plan snapshots based on the existing exercise/recipe library, a fictional approved coaching request, a prior-week check-in and energy entries. It uses normal client authentication and permissions. It cannot view another client's records or any owner endpoint. Sample content is labelled fictional, including after editing the display name, and the account is excluded from the active-client headline count. There are no sample invoices or real payments.

Passwords appear only in the credentials dialog and are cleared when it closes or the account/view changes. Password rotation revokes the practice account's sessions, recovery codes and reset tokens without changing real accounts. Concurrent/stale credential requests fail for review. A non-personal provisioning marker prevents recreation after guarded deletion; Alex may explicitly prepare a replacement. The practice account is not a separate database: its fictional records persist in the same workspace under its own client ID and follow normal backup/deletion controls. Use fictional information only.

## Website availability

Website mode → Website availability offers Open, Maintenance and Career break. Open is the default; this release does not pause the live website. Alex can enter a message of up to 600 characters and an optional planned return date, inspect the preview, then save. The date is informational; reopening requires choosing Open and saving. Portfolio/Business options and published content remain saved independently.

Signed-out visitors see the illustrated holding page with existing-client sign-in and privacy/account-deletion links. The server blocks public document/deep-link routes, public APIs, portfolio media, new accounts and guest enquiries. Existing signed-in clients and administrators retain normal access. Password sign-in, existing Google identities, saved-code recovery and policy/account-rights routes remain available. Google cannot create a new account if a pause starts while the provider callback is pending. The pause is rechecked after streamed submissions and awaited media. A pause that starts during browser bootstrap resolves to the holding page.

The feature does not cancel active coaching, bookings or invoices, send messages, or erase copies previously downloaded or indexed elsewhere. It is an application availability control, not a shutdown of the hosting service. Keeping existing-client access requires the application and its existing database to remain running.

## Persistence and validation

Migration 025 adds the independent site_pause singleton with versioned saves. It is included in encrypted workspace backups. Practice provisioning uses the existing users, plans and content-pack tables. No new Cloudflare resource, paid plan, namespace, scheduler or messaging provider is introduced.

- Full application suite: 516 passed, two existing optional skips, no failures.
- All eight existing usability scripts passed, including the extended real-server draft/removal checks.
- New real-browser client, practice and pause suites passed at 320, 390 and 1280 CSS pixels. Checked persistence, completion/undo, previous and newer unsaved work, navigation during writes, partial loading failure, real client sign-in, check-in submission, practice-password rotation, pause preview, client access, reopening and live pause races. Screenshots were reviewed; no sideways overflow or page errors were found.
- Fresh Cloudflare/workerd suite: 415 checks passed. Upgrade from the live 0.41.0 module: 419 checks passed with saved users, sessions, requests and private notes retained.
- The pause boundary checks include Google callbacks, streamed submissions, awaited photos, expired sessions, saved-code recovery, HEAD and direct HTML/API routes.
- Encrypted backup/restore includes pause settings and client follow-ups. Practice deletion and recovery-code revocation run through the real guarded APIs.
- Syntax, TypeScript/Worker types, build and Wrangler dry run passed.

The checks use disposable fictional test workspaces, not live client data. Browser coverage uses Chromium at representative viewport sizes, not physical-device certification.

## Deployment

Source publication and live verification pending.
