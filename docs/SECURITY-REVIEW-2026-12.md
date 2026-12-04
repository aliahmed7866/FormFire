# Security hardening — 4 December 2026

Release 0.37.0 keeps the existing Worker, SQLite Durable Objects and local Node/Termux runtime. It adds no production dependency, paid service, external monitoring, CAPTCHA or new sign-in step.

## Database review

The app already uses bound SQL parameters for request values. The Cloudflare adapter forwards SQL and values separately to `storage.sql.exec(query, ...args)`; the local runtime uses SQLite prepared statements. The review did not find a request-controlled value concatenated into a SQL statement.

The plan-library reference lookup now selects between two fixed statements instead of interpolating a table name. Other dynamic SQL is restricted to internal column lists, fixed deletion definitions, or quoted identifiers validated against the backup schema. SQL migrations are trusted repository files; no HTTP endpoint accepts SQL or restores a live database from an uploaded archive.

Regression tests send quotes, comments, tautologies, UNION and stacked-statement payloads through authentication, profile edits, enquiries, replies, search and resource IDs. They check that payloads remain literal data, never enter executed query text, do not change roles or another account, and do not reveal private notes or password hashes. Parameter binding remains the defence: text such as O'Connor is accepted, and there is no unreliable blacklist of SQL keywords in ordinary content.

## Changes

- Shared request checks run before database queries. Cloudflare also runs them at the edge before calling the workspace object. They validate methods, exact origin, media type, request encoding, declared size and URL length. Streamed limits still apply when Content-Length is missing or dishonest.
- Cross-site and sibling-site browser API requests are rejected using Fetch Metadata. The Google OAuth callback retains its required cross-site navigation path and existing state/PKCE checks. Browsers without those headers retain the existing Origin, CSRF and session protections.
- JSON bodies must be objects with bounded depth and complexity. Prototype-related property names are rejected recursively; normal strings containing those words are unchanged.
- All administrator endpoints check the role before reading mutation bodies. Existing checks after asynchronous reads remain, so logout, expiry or a role change during an upload cannot retain old privileges.
- Authentication throttles keep the same hashed keys, limits and expiry across deployments. Expiry cleanup uses an index and runs at most once a minute per object instance. Rejected retries do not increment the database counter. Both the persistent and local limiters cap their number of keys, and rate-limit responses include Retry-After.

Existing admin MFA, reauthentication for sensitive actions, server-side ownership checks, hashed session storage, secure HttpOnly cookies, CSRF checks, content security policy, protected media and generic server errors remain in place.

## Validation

The automated suites use fictional accounts and disposable databases, including an admin and two separate clients. No attack traffic or test records are sent to the live database.

- `npm test`: 471 passed, two Termux-specific skips; includes the new five security regression groups, existing ownership tests, authentication, async session revocation, content workflows and backup tests.
- `npm run check`: syntax validation.
- `npm run cloud:build` and `npm run cloud:check`: production build and Worker types.
- `npm run test:cloud`: 343 checks in workerd, including SQL payloads, malformed JSON, origin/CSRF, MFA, private media, ownership and persisted state across restart.
- `npm run test:cloud-backup`: 24 checks, including encrypted backup restoration from workerd into isolated Node and workerd databases.

The production runtime remains dependency-free. This is a code review with automated attack regression tests, not an independent penetration-test certification or a promise that every possible attack is prevented.

## Cost and operations

There are no new Cloudflare bindings, plan changes, schema migrations affecting client records, or external service calls. A small index is added to the existing throttle table. The workspace name, database namespace, photos, accounts and credentials are preserved. The free-tier quota policy remains: when a free limit is exhausted, affected operations fail instead of enabling paid capacity. Large or distributed attacks can still exhaust free request/read quotas; application limits are not unlimited DDoS capacity.

Optional stored Cloudflare logs, traces and Logpush remain disabled. Database audit records remain available. Do not turn on paid features or upgrade the account to work around a limit without the owner's explicit approval.

Cloudflare documentation checked 4 December 2026:

- https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/
- https://developers.cloudflare.com/durable-objects/platform/pricing/
- https://developers.cloudflare.com/workers/platform/pricing/

## Production verification

Deployed with the owner's approval on 4 December 2026 at 00:56 UTC, serving 100% of traffic with an immediate Durable Object code update.

- Source commit: `48d5d1e8573494e566d3597ba5cbf77a8bec43e4`.
- Worker version: `4bd7b087-2231-43a8-8ed6-2507eec5fa2b`.
- Deployment: `bc85fbed-0e4d-414a-bde6-6546da63d32a`.
- Deployed bundle SHA-256: `ef06a0643351a0b68eb68c9a53047fe7038c6a8f9bbe19cc003096c424c5dc4b`, independently downloaded and matched to the tested build.
- Live `/health` returned `ok: true`, version `0.37.0`, and the existing workspace identity. The homepage and client-side Contact navigation loaded successfully. An unauthenticated visit to the admin dashboard API returned “Please sign in.”
- Existing bindings were inherited without retrieving or replacing credentials. No new bindings or paid services were added; Logpush remains disabled and there are no tail consumers. No production account mutations or attack tests were performed.
