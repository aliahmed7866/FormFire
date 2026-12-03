# Cloudflare deployment

The v0.28.0 source serves public assets on a Worker and published public HTML plus the API/database through the existing SQLite-backed Durable Object. Public pages are rendered from published content on each request and remain uncached so visibility changes take effect immediately. The public app uses the existing free deployment. Alex publishes policies in **Workspace care** and controls registration and public sections in **Website mode**. Existing accounts remain usable. A public deployment is not Google Play certification.

## Data and access

- The coordination boundary is Alex's single coaching workspace: requests, plans, clients and manual financial records need shared transactions. Public assets stay outside the object. This design suits one small coaching business; independent businesses would need separate workspace objects and membership routing before wider scaling.
- `alex-workspace` is a stable object name. Do not rename it or remove the binding: doing so can make the existing data appear missing.
- The 18 database migrations and seed catalogues are applied once; requests and account records are never reseeded. SQL transactions use `transactionSync` with rollback on failure.
- The cloud database is new. Termux accounts and records are not uploaded by deployment. A reviewed migration is a separate operation.
- Client ownership, administrator role checks, CSRF, exact origin checks, HttpOnly/Secure cookies and bounded request bodies share the Node app's implementation.
- Cloud administrators always need a six-digit authenticator code. Public registration only creates clients. Authentication rate limits persist across restarts.
- One-time owner setup requires a random 256-bit key, its SHA-256 digest in the `SETUP_TOKEN_HASH` secret binding, a new password and a working TOTP code. Successful setup permanently closes the endpoint. There are no default passwords. The setup URL uses a fragment, which the setup page removes before submission; never put it in source, logs or GitHub.
- Cloud deletion processing is connected for requested client accounts without financial records, with administrator password/TOTP, a fresh preview, exact confirmation and transactional removal. Financial-record cases stay blocked for retention review. Downloaded backups and external chats need separate retention handling.
- Business/privacy/retention/terms text is entered and published by Alex. Publishing requires explicit review and reauthentication; drafts are private. New cloud registration requires both published policies and registration enabled in the active mode. Existing sign-in is preserved. Email delivery and hosted payments are not connected.
- Encrypted workspace backups are downloaded from Workspace care using a separately saved recovery key. Temporary encrypted record chunks use the existing database; photo parts are encrypted on demand without duplicating the photo collection; no external paid storage is provisioned. Restore validation targets a new isolated database, never a live overwrite. See the owner guide for limits and recovery steps.
- One-use recovery codes, password changes and session revocation are connected; admin changes and recovery retain TOTP. Codes must be saved in advance. Email resets are not connected.
- Public portfolio metadata and website editing use the same workspace; new photo bytes use separate small objects, with private drafts, explicit publication, revision checks and bounded image storage. The same publication workflow covers both homepages, biographies, dining/contact text, built-in colour palettes, artwork choices and homepage section order. See [the owner guide](../docs/PUBLISHING.md).
- WhatsApp numbers are configured in the owner account's Contact settings. Chats open externally and are not copied into app records.
- Optional stored Cloudflare logs and traces, Logpush and tail consumers are disabled to minimise metered services. The app’s administrator audit records remain in its database.

## Build and validation

Use Node 24 or later. The Node/Termux runtime remains dependency-free; the npm development dependencies build and test the cloud adapter.

```sh
npm ci
npm run check
npm test
npm run audit:nutrition
npm run cloud:check
npm run cloud:build
npm run test:cloud
npx wrangler deploy --dry-run
```

`test:cloud` runs the bundled app in workerd via Miniflare, including a complete process restart against persistent SQLite storage. It checks first-owner setup, MFA, client/admin access, CSRF, origin/body limits, duplicate enquiry saves, nutrition data, static assets, persistence of records and throttles, staged domain migration with safe redirects, policy-gated onboarding and guarded deletion. The pinned Miniflare version exposes its documented V4 conversion helper; the suite explicitly configures its new `resourcePersistencePath` because the compatibility helper does not transfer the old persistence option.

For local cloud emulation:

```sh
npm run cloud:dev -- --var APP_ORIGIN:http://localhost:8787
```

Local emulator storage is separate from live Cloudflare storage. Use `--local` (already in this script); do not enable remote bindings for destructive tests.

## Deploy and update

The target is Worker `form-fire`, configured in `wrangler.jsonc`. The canonical `APP_ORIGIN` is `https://formfire.uk`. Custom Domains for `formfire.uk` and `www.formfire.uk` target the existing Worker. `REDIRECT_ORIGINS` explicitly lists the www and old workers.dev HTTPS origins; only their GET/HEAD navigation and asset requests redirect, preserving paths and query strings. Alias API requests and mutations fail closed with a moved-origin message. Unknown hostnames fail closed. Canonical HTTP navigation upgrades to HTTPS.

When moving an existing live hostname, first deploy the new `APP_ORIGIN` with `TRANSITION_ORIGIN` temporarily set to the old HTTPS origin. Both exact origins then serve the same workspace while retaining separate Host/Origin checks. Verify the old app still works, attach the new Custom Domains, and verify HTTPS, public pages and API access on the new origin. Remove `TRANSITION_ORIGIN` only after the new domain is working. The old address then becomes redirect-only. This temporary value is deliberately absent from the final checked-in configuration. Existing browser drafts and installed home-screen apps stay on their original origin; save drafts before moving and install the app again from the new address.

Use an authenticated Cloudflare connection or `npm run cloud:deploy`. Secrets belong in Cloudflare secret bindings, not config. After the first owner's setup succeeds, remove the setup hash secret through Cloudflare; the database marker still prevents setup reopening. Never replace an existing owner's credentials during redeploy.

A deployment updates code without replacing the workspace storage. Code rollback does not roll back schema or records. Review migration compatibility before rollback. Before a data migration or deletion, arrange a recoverable backup and verify the restore process. Do not assume the Termux backup commands operate on cloud data.

Cloudflare product documentation:
- https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/
- https://developers.cloudflare.com/workers/runtime-apis/nodejs/crypto/
- https://developers.cloudflare.com/workers/configuration/multipart-upload-metadata/
- https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/

## Free-only hosting policy

The owner requires zero paid resource consumption. Do not upgrade a Cloudflare plan, enable a paid service or add a payment-backed integration without new explicit authorization. Use the owner’s existing `formfire.uk` domain with free Worker Custom Domains and automatic TLS; the old workers.dev address remains an allowlisted redirect. No domain purchase is required.

This app uses only a Worker and SQLite-backed Durable Objects (the workspace and individual photos). Both support the Workers Free plan. Do not confuse `usage_model: standard` with proof of an active Free or Paid subscription: the account subscription must be verified separately. The owner supplied a Cloudflare Subscriptions screenshot on 16 November 2026 showing **Workers Free — Active**. This confirms the current Workers plan for the deployed app. No paid subscription was created or changed. Cloudflare's OAuth connection cannot read the billing-subscriptions endpoint; the screenshot supplies the missing billing evidence.

On the Workers Free plan, Cloudflare enforces its free quotas and rejects affected operations when a quota is exhausted. Daily quotas reset at 00:00 UTC; storage limits require space to be freed. Shared account usage from other apps counts too. Preserve this stop-at-quota behaviour instead of upgrading to keep serving traffic. Do not promise unlimited hosting.

Optional stored logs/traces, Logpush and tail consumers are disabled in the live settings and checked-in configuration. Database records and internal administrator audit entries are preserved. There are no AI, R2, email, image-processing, queue, container or paid monitoring bindings in this app.

Cloudflare's spending policies cannot substitute for a Free plan: their minimum threshold is positive, Workers caps exclude the subscription fee, and Durable Object caps exclude stored-data charges. Do not describe a spending alert or a CPU limit as a zero-cost guarantee. If the account is later upgraded for another project, re-evaluate this app before further deployment because the account's billing rules may change.

Sources checked 16 November 2026:
- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/durable-objects/platform/pricing/
- https://developers.cloudflare.com/durable-objects/platform/spend-management/

## Release 0.26.0 — verified 19 November 2026

App commit `93dfeda40b4f439228cae02055daca4ad1007fc1`, Worker version `2a79fd65-244e-45ff-9f10-8e0726669c84`, deployment `a8d58cfe-ea95-4ef2-ace9-68b42dad1333`, 100% traffic. Bundle SHA-256 `af17ea75d648f889f6baae6b1252cb0523fa4ef67b4dab467ac9a968dd058f17`. Bindings, namespace, secrets, origin and compatibility settings were preserved.

Use an immediate Durable Object code update for coordinated releases, as configured in `wrangler.jsonc`. REST deployment calls must include `code_update_strategy: { mode: "immediate" }`. The default deferred update briefly left the previous database handler running while the new edge code requested public HTML. An immediate deployment resolved that mismatch. This does not erase durable storage. An interrupted in-flight request may need the app’s normal retry. Always verify `/health` reports the intended version and the public homepage returns useful HTML after deployment.

Post-deployment checks verified published public pages, mode-aware 404s, matching sitemap, seven exact asset digests and unauthenticated owner API rejection. The live portfolio, subject cards and direct biography page were visually reviewed at desktop width without overflow or missing artwork. Phone layouts were refined and navigation exercised in the DOM tests; a physical phone/browser rendering check remains useful. Production owner mutations were not attempted.

Runtime update guidance checked 19 November 2026: https://developers.cloudflare.com/durable-objects/deployments/durable-objects-code-updates/


## Photo storage release 0.28.0

`PHOTOS` binds the new SQLite `Photo` class using Durable Object migration `v2`; preserve the existing `WORKSPACE` namespace and `alex-workspace` name. SQL migration 018 only adds media storage/state columns and backup reference metadata. Existing photos default to inline/ready and stay readable. New writes reserve their counted metadata before RPC, are marked ready only after success, and retry idempotently. Unfinished entries can be retried or removed. The public Worker exposes no direct Photo RPC route: all reads first pass workspace publication/owner checks, rechecked after the asynchronous read.

Capacity is 1,000,000,000 photo bytes, 5,000 photos and 5,000 creations. New uploads are at most 1,000,000 bytes. Backups split photo payloads into bounded encrypted parts; see `docs/PUBLISHING.md`. This retains Workers Free and its account-wide quotas. No R2, Images or paid resource is enabled. A rollback to code predating external photo storage cannot read new photos: use a forward fix or a compatible release, not an old bundle.

## Admin workflow release 0.29.0

The owner overview derives a searchable work queue from saved coaching, guest dining,
invoice, publishing and account-care records. Queue actions open the relevant client,
request, creation or invoice. It updates on navigation or explicit refresh; it does
not schedule messages, charge clients or publish content automatically.

Client filters retain unsaved fields. Private notes now use the same account-scoped,
tab-local draft recovery as feedback and request replies. Both notes and feedback
require a server-issued content revision when saved; stale writes return 409 and the
UI keeps the draft for comparison. Feedback revisions also cover the client's check-in
text. Older open tabs should reload before editing. Signing out clears browser drafts.

Money provides separate currency totals, searchable invoice records, exact invoice
selection from the queue, and an explicit button to copy the remaining balance into
the amount field. Changing the invoice or payment/refund type clears the amount.
Manual entries retain the existing idempotency, authorisation and amount bounds.
Refunds do not automatically reopen invoices.

No database migration, storage binding, namespace, authentication setting, hosting
plan or paid service changes are required. Deploy the bundle with the existing
bindings and immediate Durable Object code update. The embedded owner guide covers
the new queue, draft-conflict recovery and payment steps.

Validation: full Node suite (391 passing, two existing skips), targeted workbench
regressions, all six DOM usability suites, Cloudflare/workerd suite (272 checks),
syntax checks, generated Worker types and TypeScript. Desktop browser review covered
sign-in, the overview, task filtering and Money. A phone-sized iframe preview was
blocked by the app's anti-framing headers; a physical-phone visual check remains useful.

## Admin follow-up refinement 0.30.0

Guest dining enquiries now move explicitly between To review, Contacted and Closed.
Closing preserves the message and contact details; reopening returns the record to
review. Email remains a handoff to the owner's mail app. These states neither send
messages nor create or confirm bookings. The owner queue counts only To review and
links contacted records separately. Direct guest links focus on that record without
the unrelated account-request list. Permanent removal sits inside its own disclosure.

SQL migration 019 adds status, version and updated_at plus an index. Existing enquiries
start as To review with their original details preserved. Status saves and removal
require the version read by the owner and commit with an audit event in one transaction.
An old tab receives a conflict; a failed/unconfirmed save requires a refresh before
retry. Preserve WORKSPACE/PHOTOS bindings and use immediate Durable Object code update.
Do not roll back to a release which ignores guest status: it would show closed records
as outstanding. Encrypted archives require their matching trusted source schema.

Task, client, invoice, request and guest filters now survive in-app navigation and
explicit refresh. Private search text stays in account-scoped memory, cleared on sign
out/account change and full browser reload. Filter changes preserve unsaved client
fields. Mobile guest actions have a 48px target without inherited oversized flex bases.
The embedded owner guide describes these workflows.

Validation: 394 Node tests passed, two existing skips; all six DOM usability suites;
284 Cloudflare/workerd checks; 24 encrypted backup roundtrip checks (workerd to Node
and isolated workerd); syntax, Worker type generation and TypeScript. Focused checks
cover upgrade from migration 018, existing records and restart, guest state/audit
restore, authentication/MFA, CSRF/Origin, stale edits/removal, close/reopen, delayed
save with a changed filter, failed save/retry, and account cleanup. Desktop browser
interaction verified a real save in isolated data. Rendered fixture layouts were
reviewed at 320/390/768px using the production styles; a mobile flex-spacing bug was
found and corrected. This is browser layout coverage, not physical-device coverage.
Live client records were not used for test mutations.
