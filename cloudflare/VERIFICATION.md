# Production verification

## Website modes and editable sections, 19 November 2026

Cloudflare deployed version `f8862d8d-1d15-4f0a-b9e6-484fc1b4abd2` to 100% of traffic under deployment `8b6a2f16-f16b-419d-bd23-406bd9cbea58`. The uploaded Worker matched SHA-256 `17ed13c8a4174930d9edd3c4e375f57a08400d203c73959bce81a6efa5b1bd3b`. The source is GitHub commit `69b5b296464e2d5aaa5e5e7c772f3eefca4552f4`. Cloudflare reported the same workspace binding, origin and redirect settings, setup secret binding and runtime settings as the preceding version.

- The live app reported 0.25.0 and the browser rendered the Business homepage. Nine public asset bodies matched the release source. The www hostname redirected to formfire.uk.
- The anonymous session reported Business mode with the gallery and private dining enabled. Public registration was closed because business policies had not been published.
- Anonymous requests to the owner mode settings, website editor, guide and guest dining inbox returned 401. The public website API returned the new section fields. Owner editing and guest submissions were tested against isolated data before deployment.
- Pre-deployment verification recorded 374 passing Node tests, two skipped service tests, 204 Cloudflare runtime checks and 24 backup checks. The interface tests exercised all 33 new copy fields.

## Owner guide and everyday workflows, 16 November 2026

Release **0.24.0** was deployed at **https://formfire.uk**. The private **How-to guide** contains 38 articles in nine categories, six starting steps, searchable procedures, related topics and links to the real tools. Owner pages have contextual **Help with this page** links. Clients and visitors cannot retrieve the guide; both roles still use the ordinary Your space entrance.

This release also adds resettable client/request searches that preserve unsaved work, a useful next step after check-in feedback, weekly client check-in navigation, saved-version history loading/retry, publication protection during policy saves, and removal of preview/recovery-code dialogs when their page changes. Guide reading creates no sample data and changes no business settings.

- **204 checks passed against the final bundled workerd runtime**, covering the protected guide, MFA, client/owner boundaries, no-store responses, public-asset ETags, policy-gated onboarding, deletion, redirects and persistence. The final bundle was tested after the guide's compact mobile refinements.
- **127 focused Node regression tests passed**, covering affected navigation, coaching, publishing, guide, save, session-boundary and release behaviour. Final guide/content/access/contextual-link checks passed **32/32**; publishing/care checks passed **24/24**; coaching UI checks passed **24/24**; final navigation checks passed **15/15**. These sets overlap and are not added together. The complete repository Node suite was not rerun for this release. Tests use a writable temporary directory and fictional records.
- Browser suites passed **111 responsive layouts**: 52 studio/security/guide, 28 Workspace care, 15 coaching flow and 16 final guide layouts. Widths covered 320, 390, 768 and 1280 pixels. The final guide suite exercised real owner MFA sign-in, anonymous/client UI and API denial, search/category counts, keyboard controls, quick-start links, article Back/Forward, canonical tool links, loading/retry focus and delayed navigation/logout. Guide loading makes no unnecessary dashboard request. No JavaScript page errors were reported.
- Coaching browser checks exercised an actual persisted feedback save, the next pending check-in, searches without losing client notes and previous/next/current week links. Publishing checks exercised retry and dialog privacy; care checks exercised the pending-save publication lock. An initial studio photo-preparation wait exceeded its 30-second test bound; the rerun with a diagnostic 60-second bound passed. Its original cause was not established, and this is not reported as a production performance fix.
- Syntax checks, generated Cloudflare TypeScript checking, build, deployment dry run and whitespace checks passed. All **75 public asset bodies and ETags** matched source bytes. The release includes the same **16 migrations**; no new database migration or dependency was added.
- **16 live read checks passed**: homepage, health version 0.24.0, anonymous session, unpublished policy state, denied anonymous guide/dashboard access, exact source-byte equality for nine changed public assets, and conditional guide-script revalidation returning 304. Private/HTML responses remained `no-store`. The live browser was reloaded and confirmed the public homepage, ordinary Your space entry and absent test banner.
- Uploaded at **20:24:42 UTC** on 16 November 2026. Deployment: `7d4f6419-c09c-4d15-88ed-c88570107851`; version: `1e7f17e2-2ef5-486d-ae18-78aee3b9e353`, verified at 100% through the provider API.
- Uploaded Worker SHA-256: `9a48e98cb3b0cac448d1d400d87851bf334d0620ad713cfa201bedeacb73bb31` (**1,831,934 bytes**, gzip **567,856 bytes**).
- Existing namespace `ee4c3a137f8d47bbb7fe06cc73d8b942`, stable object `alex-workspace`, origin/redirect bindings and setup secret were preserved. No live owner sign-in, client mutation, policy publication, backup creation or deletion was performed for verification. No paid service or plan change was introduced; optional observability remains disabled, Logpush is false and tail consumers are empty.

The business-policy registration gate and existing operational limits are unchanged: new registrations remain closed until accurate notices are published; email delivery and hosted checkout are disconnected. Backup/key custody, retention decisions and a restore drill for the chosen real archive remain owner responsibilities. This release does not update a physical Termux installation or certify Play Store readiness.

Source and Termux update instructions target `improve/owner-guide-refinement`. See [the owner guide maintenance notes](../docs/OWNER_GUIDE.md) and [publishing guide](../docs/PUBLISHING.md). Earlier sections below are historical release records.

---

# Private workspace and artwork release — 16 November 2026

Release **0.23.0** is live at **https://formfire.uk**. Clients and Alex use the normal **Your space** sign-in and shared `#/portal` address. Owner tools are selected by the authenticated role and enforced by server permissions; a hidden URL is not the security boundary. The public cloud test/sample strip is absent, including during loading. Nine refreshed SVG scenes, calmer mobile crops and public-asset revalidation improve presentation and repeat visits.

This release reconciles the previous refinement source (`b384a96`) with the newer owner-readiness source (`6fc2478`). It preserves policy publication, guarded deletion, encrypted backups and the already-deployed migration 016.

- Final bundled Cloudflare runtime: **192 workerd checks passed**, including session revocation, client/owner boundaries, MFA, CSRF, account budgets, public-asset ETags, policy-gated registration, deletion, redirects and persistence across restart.
- **23 backup workerd checks passed**: cloud exports restored into isolated Node and fresh workerd databases; incorrect keys, tampering, truncation and ordering were rejected. The large fixture contained **30 MiB of photos** and produced a **55,982,576-byte archive with 109 frames**. No live archive or workspace was changed by these tests.
- The full Node run covered **342 cases: 339 passed, two existing environment-specific skips and one outdated test assertion** that rejected all SVG markup, including the new trusted arrow decoration. The assertion now checks that supplied executable markup stays escaped; **all six affected tests passed on rerun**. The complete Node suite was not repeated after this test-only correction. Separately, **51 focused navigation/session/save checks** and **22 publishing/security/operations UI checks** passed; overlapping checks are not added to the full-suite total.
- Browser verification covered **204 responsive layouts** at 320, 390, 768 and 1280 pixels: 52 public, 28 Workspace care, 24 request/WhatsApp, 52 client/owner/training and 48 studio/security. Additional shared-workspace checks passed password/MFA sign-in, canonical links, history, request returns, denied client access and logout data clearing. The refinement regression exercised real saves, retry/error states, late responses and simultaneous edits.
- Six DOM suites passed across navigation, drafts, nutrition, fitness, enquiries and save workflows. The first combined enquiry run stopped at a submit assertion; two isolated reruns passed all eight stages without an application change. The initial failure was not reproduced and its cause is not established.
- Syntax and generated Cloudflare TypeScript checks, the build and a Wrangler deployment dry run passed. All **73 bundled public assets** matched final source bytes and content ETags. The deployment contains **16 application migrations**; it adds no schema migration beyond the already-live owner-readiness release. All ten SVG files parsed with valid references. Dependency audit reported no known advisories at the time of review.
- **12 live read checks passed**: homepage, health/app-info, anonymous session, unpublished policy state, three unauthenticated owner endpoints, three public assets and conditional `app.js` revalidation. Health confirmed **0.23.0** in cloud mode; owner endpoints returned 401, APIs/HTML remained `no-store`, the three deployed assets exactly matched source bytes and conditional revalidation returned 304. The live browser was reloaded and confirmed the refreshed homepage, common Your space entry and absent cloud-test banner. Actual owner sign-in, policy publication, live backup creation and real-client deletion were not performed; authenticated writes used isolated fictional fixtures.
- Uploaded at **19:04:49 UTC** on 16 November 2026. Deployment: `898e84c6-16d2-42cb-9881-32dd57795f41`; version: `1e471acd-dbb4-40e3-9d17-52a44bb48f05`, verified at 100% through the deployment API.
- Uploaded Worker SHA-256: `d08b92e330bf165487bbaaa01ef62adb53c7f17c7e7885d82741d01b7becf56c` (**1,732,894 bytes**, gzip **535,790 bytes**).
- Namespace `ee4c3a137f8d47bbb7fe06cc73d8b942`, object `alex-workspace`, existing setup secret, accounts, records and origin bindings were preserved. Minimum TLS is now **1.2**, verified through the settings API; TLS 1.3 remains enabled. No new paid service, subscription, storage product or DNS change was introduced. Optional observability remains disabled, Logpush is false and tail consumers are empty.

**Readiness boundaries:** existing accounts remain usable. New registrations open only after Alex publishes accurate business and policy details through Workspace care. Connected deletion and encrypted backups still need owner-managed retention decisions, secure backup/key storage and a restore drill using the chosen real archive. Financial-record cases require review. Email delivery and hosted checkout remain disconnected. This release is not an independent penetration test, a guarantee of absolute security, a Play Store approval or an update to a physical Termux installation.

See the [security review](../docs/SECURITY_REVIEW_2026_11.md), [art direction](../docs/ART_DIRECTION.md), [publishing guide](../docs/PUBLISHING.md) and [backup guide](../docs/WORKSPACE_BACKUPS.md). Source and Termux update instructions target `improve/private-workspace-art`. The earlier sections below are historical records; this section supersedes their current-release status.

---

# Workspace readiness release — 16 November 2026

Release **0.22.0** is live at **https://formfire.uk**. The public cloud-test/sample banner is removed, including its initial loading flash. The banner remains available only for an actual fictional-data demo instance. This section supersedes the current-status statements in the historical release notes below.

- Node suite: **308 tests; 306 passed, 2 existing environment-specific skips, 0 failures**. After the final small navigation/icon polish, all **30 affected navigation/experience tests** and **3 release tests** passed. The full suite was not repeated after that polish.
- **174 Cloudflare/workerd checks passed**, including policy-gated registration, existing sign-in, admin MFA/CSRF, guarded client deletion, stale-preview rejection, session revocation, persistence and the existing domain-transition coverage.
- **23 backup workerd checks passed**, including export and restore into both isolated Node and fresh workerd databases, wrong keys, tampering, truncation and ordering checks. A workspace with **30 MiB of photos** exported successfully into a **55,982,576-byte archive with 109 frames**. Restore tests never overwrote the live workspace.
- Browser verification covered **204 responsive layouts**: 52 public, 28 Workspace care, 76 existing client/admin/request/WhatsApp and 48 publishing/studio layouts, at 320, 390, 768 and 1280 pixels. An additional **12 focused public checks** passed after the icon polish. Tests exercised actual draft/save/publish, edits during saving, keyboard access, escaped policy text, MFA, deletion previews, backup downloads, interrupted-backup recovery, portfolio photo uploads and recovery codes. No JavaScript page errors were reported.
- Syntax checks, Wrangler-generated TypeScript checking, build and deployment dry run passed. All **72 bundled public assets** matched the final source files byte for byte. The deployment includes **16 application SQL migrations**, with additive migration 016 for owner operations and temporary encrypted backups.
- **15 live checks passed**: homepage, health/app-info version 0.22.0, anonymous session, policies, portfolio/site-copy reads, privacy/deletion pages, unauthenticated owner/backups/security rejection, cross-origin write rejection and exact deployed `app.js` byte equality. The live browser confirmed the banner-free page after reload. New registration is correctly closed while the business/privacy policy is unpublished.
- Actual owner sign-in, policy publication, live backup creation and real-client deletion were not performed against the live workspace. Those complete authenticated journeys were tested with isolated fixtures. No real client records or owner credentials were altered by the checks.
- Final deployment: `408fcc03-1f05-4dd7-8718-5cec39fe50cd`, version `90f213c2-d878-4e4a-b260-1d87690d7620`, **18:39 UTC**.
- Uploaded Worker SHA-256: `07c19c5fcc72b69dd1ef005f8ee1ccc2bf5dfd5ddaf796d1ba231c8f0818595f` (**1,693,591 bytes**, gzip **519,342 bytes**).
- Namespace `ee4c3a137f8d47bbb7fe06cc73d8b942`, stable object `alex-workspace`, existing setup secret, origin and redirect bindings were preserved. No new paid service, subscription, storage product or DNS change was introduced. Optional observability remains disabled, Logpush is false and tail consumers are empty.

**Connected owner controls:** Workspace care supports business/privacy/retention/terms drafts and authenticated publication; bounded client deletion with a fresh preview and MFA; and manually downloaded encrypted workspace backups with a separate recovery key. Existing accounts remain usable. The owner must publish accurate business and policy details before new client registrations open. Public portfolio and website copy remain editable through the existing publishing studio.

**Operational limits:** automatic deletion stops when financial records require retention review. Downloaded backups and external WhatsApp records remain subject to the owner's retention process. Temporary encrypted server downloads expire after one hour and are physically removed on the next backup operation; there is no background purge timer. Restore is an operator procedure into a new isolated destination, not a live overwrite endpoint. Email delivery and email-based recovery remain unavailable in cloud mode; saved recovery codes provide the supported recovery route. This release does not establish Play Store readiness, legal-policy approval or a physical Termux update.

The [publishing guide](../docs/PUBLISHING.md), [operations guide](../docs/OPERATIONS.md) and [backup guide](../docs/WORKSPACE_BACKUPS.md) describe these flows. Termux update instructions target `feature/owner-readiness` for this release.

---

# Everyday refinement release — 16 November 2026

Release **0.22.0** is live at **https://formfire.uk**. The cloud test/sample-data strip and initial-render flash have been removed. Local and demo labels remain scoped to their respective runtimes. Client navigation, form feedback, publishing and account-security interactions have been refined without changing the existing storage or access model.

- Full Node suite: **301 cases; 299 passed, two existing environment-specific skips, zero failures**. Final navigation regressions (**13/13**) and publishing/security regressions (**11/11**) passed separately after those files settled; these overlapping checks are not added to the full-suite count.
- Final bundled Cloudflare runtime: **156 workerd checks passed**, including client/admin access, persistent records and sessions, origin/CSRF boundaries, media publication, recovery, domain redirects, and enquiry retries with changed answers retaining the original request.
- Browser checks: **133 responsive layouts passed** (9 navigation, 24 request/WhatsApp, 52 client/admin/training and 48 studio/public/security). Checks cover 320–1280-pixel layouts, keyboard navigation, phone task search, actual upload/save/publish, collection filters, slow saves, late navigation, adjacent edits, recovery dialogs, offline safeguards and access restrictions.
- A separate refinement browser regression passed persisted profile saves, duplicate pending submission prevention, error-input preservation and focus, successful retry, late-response navigation, enquiry conflicts and simultaneous client-note edits. Six DOM suites passed across navigation, drafts, nutrition, fitness, enquiries and save workflows. No JavaScript page errors were observed in the studio run.
- Nutrition audit passed: 2,767 foods, 13,835 source values, 132 recipes, 792 variants and 6,468 portions; no issues. Nutrition source data and historical snapshots are unchanged.
- Syntax checks, generated Cloudflare TypeScript checks and a Wrangler deployment dry run passed. The final bundle was rebuilt and passed workerd again after the last publishing response guard.
- **Live browser inspection** confirmed the canonical homepage renders with the new header, no cloud test/sample strip, the brand footer and the accurate empty public-portfolio state. Cloudflare's deployment/settings API confirmed the new version at 100% and preserved bindings. A separate direct HTTP probe was rejected by Cloudflare with error 1010 before reaching the application, so no new live API or deployed-asset byte-equality result is claimed for this release. Actual owner sign-in was not performed against the live workspace; client/admin write journeys used disposable test records locally.
- Uploaded at **18:27:58 UTC**. Deployment: `88352b9c-516f-4b30-8eb3-30dfb580106b`; version: `bac0aaf1-da6f-4402-9c4b-f2e7cf9609d7`.
- Uploaded Worker SHA-256: `6264cd753dcef84040f5daf0c2a28549780aa03f2fdcb52f5911e5a76023fc87` (**1,639,653 bytes**, 69 bundled public assets, 15 existing migrations).
- Namespace `ee4c3a137f8d47bbb7fe06cc73d8b942`, object `alex-workspace`, existing credentials, secret binding and canonical/redirect origins were preserved. No migrations, seeded live records, resets, paid subscriptions or new metered products were introduced. Observability remains disabled, Logpush false and tail consumers empty.

The public portfolio and existing connected features remain usable. **Real-client onboarding is not cleared**: business privacy/retention decisions, cloud deletion processing and a verified cloud backup/restore procedure remain open. Email delivery and hosted checkout are disconnected; recovery codes and manual payment records are available. The separate release checker still reports 12 blocked Android/Play gates, and no approvals were marked complete. These boundaries remain in account guidance and the owner's launch checklist.

Source and Termux update instructions target `improve/production-refinement`. A cloud deployment does not update a physical phone. See [the refinement notes](../docs/REFINEMENT_2026_11.md) and [Alex's publishing guide](../docs/PUBLISHING.md).

---

# Custom domain release — 16 November 2026

Release **0.21.1** is live at **https://formfire.uk**. Both `formfire.uk` and `www.formfire.uk` are Custom Domains on the existing `form-fire` Worker. The canonical origin is the apex; www and the old workers.dev origin redirect to it.

- **154 workerd checks passed**, including the staged dual-origin transition, persisted client/admin accounts and records, photo storage, setup protection, TOTP, per-origin CSRF, malicious redirect paths, HTTP upgrades, and rejecting alias API calls/writes without replay.
- Wrangler-generated TypeScript checking, syntax checks, build and deployment dry run passed. The three affected release tests passed. The earlier 0.21.0 full Node and responsive-browser results remain recorded below; they were not represented as a new full-suite run for this domain-only release.
- Live verification passed **12 canonical-site checks** after the final configuration change: home, health/app-info 0.21.1, anonymous session, portfolio/site-copy reads, privacy/deletion pages, unauthenticated admin/security rejection, cross-origin write rejection and exact deployed `app.js` byte equality.
- **Seven live redirect checks passed**: old/www navigation preserves paths and queries with 308; old/www API reads and writes return 409 `origin_moved`, without Location or Set-Cookie; canonical HTTP navigation upgrades to HTTPS. The live browser also followed the old `/#/creations` link to `https://formfire.uk/#/creations`, retaining the fragment and rendering the gallery correctly.
- Actual owner sign-in was not performed against the live workspace. Complete client/admin login and MFA journeys were tested with disposable records in workerd; live access checks did not create clients or change owner credentials.
- Deployment was staged: new origin plus temporary `TRANSITION_ORIGIN` was deployed first, old-origin 0.21.1 health was verified, apex/www were attached, and new-origin HTTPS/API checks passed before removing the transition. The final settings contain no transition origin.
- Final deployment: `bb04a2b4-7407-4ce6-be6b-f57cb45bf35d`, version `da9682ba-a1a1-4d67-b8d2-505bdcc32c1f`, **17:56 UTC**. Initial code upload version: `dafb097e-dcb4-48f8-bb31-2b1f7644010e`.
- Uploaded Worker SHA-256: `d6240fe35e46aaf09fdfe45524166db21b2718c366cf4940949a4fdd7a70dcef` (1,622,387 bytes, 69 bundled public assets, 15 existing migrations).
- Namespace `ee4c3a137f8d47bbb7fe06cc73d8b942`, stable object `alex-workspace`, existing secret binding and credentials were preserved. No data migration, reset, domain purchase, paid subscription or new metered product was introduced. Optional observability remains disabled; Logpush is false and tail consumers are empty.

Users sign in again on the new origin because cookies are host-only. Database records remain in the same workspace. Browser-only drafts and installed PWAs do not migrate automatically. The owner guide covers publishing and reinstalling the shortcut. Termux update instructions now target `feature/formfire-domain`; a remote deployment does not update a physical phone.

Public privacy/deletion guidance now accurately distinguishes saved recovery codes and public portfolio uploads from pending email recovery, cloud deletion and private progress uploads. **The client workspace remains a testing release.** Operating/business privacy and retention details, cloud deletion processing, a verified cloud backup/restore procedure and the separate Play Store gates remain unresolved. No production approval checkboxes were marked complete.

---

# Portfolio and publishing release — 16 November 2026

Release **0.21.0**, deployed to `https://form-fire.ammeemughal.workers.dev` at 17:35 UTC.

- Node suite: **296 tests; 294 passed, 2 existing environment-specific skips, 0 failures**. Migration-count and navigation harness expectations were updated for the additive schema and new destinations. The final complete run passed.
- Actual Cloudflare runtime: **52 checks passed**, including bounded binary JPEG storage, private/public media visibility, publishing and website copy persistence, recovery-code persistence and password reset, plus the existing client/admin access and restart coverage.
- Browser checks: **124 responsive layouts passed** (48 studio/public/account-security, 24 request/WhatsApp, 52 client/admin/training) at 320, 390, 768 and 1280 pixels. Actual photo preparation/upload, draft/save/publish, unchanged live snapshots during editing, history, copy previews, recovery codes and existing offline safeguards were exercised. No JavaScript page errors were observed in the studio run.
- Syntax checks, Wrangler-generated TypeScript checking and a Wrangler dry run passed. Final CSS-only accessibility cleanup was rebuilt and passed the complete browser suite.
- Live verification: health identifies 0.21.0; public site-copy and portfolio APIs return 200; owner APIs and account security return 401 without a session; unavailable media returns 404; cross-origin upload is rejected with 403. Deployed JS/CSS bytes match the workspace. The public gallery was inspected in the live browser; it correctly contains no invented creations.
- Deployment ID: `ae425ea8a60b4db3b89090d2b1ca0c9b`.
- Deployed Worker SHA-256: `c5afc750e9bb0f9c4bc8e210faed71fb941197e363ccb5bca61c19427f147298`.
- Existing namespace `ee4c3a137f8d47bbb7fe06cc73d8b942`, object name `alex-workspace`, secret binding and origin were preserved. Observability remains disabled, Logpush false, and tail consumers empty. No new paid service or subscription was introduced.

The **public portfolio is connected**. The client workspace deliberately remains a testing release: operating jurisdiction and business privacy/retention policies, cloud deletion processing and a proven cloud backup/restore procedure are unresolved launch gates. Recovery codes now provide a no-email password recovery route when generated in advance; admin recovery still requires TOTP. This release is not marked Play-ready.

[Alex’s publishing and maintenance guide](../docs/PUBLISHING.md).

---

# Deployment verification — 16 November 2026

Release: 0.20.0. Target: `https://form-fire.ammeemughal.workers.dev`.

- Shared Node suite: 294 cases; 290 passed and two intentional skips on the initial run. The two failures were outdated source-path/version/copy assertions following the adapter extraction; after updating those assertions, all 15 affected release, save-workflow and contact checks passed.
- Workerd/SQLite integration: 36 checks passed, including owner setup and MFA, client/admin access, CSRF, origin and body limits, duplicate enquiries, nutrition content, static resources, and record/session/rate-limit persistence across a full emulator process restart.
- TypeScript check of Worker, adapter and their shared imports passed using Wrangler-generated binding/runtime types.
- Chromium: 76 responsive layouts passed across client/admin journeys, shared request updates, WhatsApp destinations, training timer and save/reload, connection feedback and private-cache protections.
- Nutrition audit: 2,767 foods, 13,835 source values, 132 recipes, 792 variants and 6,468 portions; no audit issues.
- Wrangler dry run passed; compressed Worker bundle approximately 460 KiB.
- Live HTTPS verification: home, setup, privacy, manifest, health, session and app-info returned 200. Untrusted-origin registration returned 403. The live landing page rendered with connected service categories. No client records were imported from Termux and no default owner account was created.

Cloud test limitations are displayed in the product and documented in README.md. Public deployment does not establish Play Store readiness or approval to process real client health information.

## Free-only hosting confirmation

On 16 November 2026, the owner supplied a Cloudflare Subscriptions screenshot showing **Workers Free — Active**. Optional stored logs/traces, Logpush and tail consumers were disabled and verified through the API. The database namespace was unchanged, and the live health check returned HTTP 200 for version 0.20.0. This resolves the previously unverified Workers-plan status. Keep the account on Free: quota exhaustion must restrict service rather than trigger a paid upgrade.
