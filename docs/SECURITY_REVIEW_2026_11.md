# Workspace access and security review

Release 0.23.0 • 16 November 2026

## One sign-in, permission-based tools

Clients and Alex use **Your space**, normal sign-in and the same `#/portal` browser address. The account role returned by the authenticated server session selects the available tools. Alex's account still needs its authenticator on Cloudflare. There is no public admin chooser or advertised separate entrance. Authorised legacy owner bookmarks adopt the common workspace address; clients cannot gain tools by changing the URL.

The internal `/api/admin/…` endpoints remain explicit and protected. Concealing or renaming an API is not an access-control boundary: a visitor can inspect downloaded JavaScript. Every owner endpoint checks the authenticated role on the server, and client record access is scoped to the signed-in owner. Public registration cannot choose an administrator role. This follows [OWASP's recommendation to deny access by default and validate permissions on every request](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

## Controls inspected and strengthened

| Area | Current protection and verification scope |
| --- | --- |
| Pending writes | JSON bodies and photo uploads re-read the session, expiry, CSRF token and current user/role after streaming and before the synchronous mutation. A request started before logout or revocation cannot retain old permissions. |
| Guessing resistance | Existing per-IP limits are supplemented by temporary per-account login and recovery budgets, using hashed address keys. Existing and nonexistent addresses have the same budgeting rules. Cloud counters persist across runtime restarts. |
| Passwords | Randomly salted scrypt hashes; supported work factors are explicitly constrained. Constant-time hash comparison; older supported hashes upgrade on successful sign-in. Passwords are not stored in plaintext. |
| Sessions and ownership | High-entropy tokens, hashed session identifiers in the database, eight-hour expiry, Secure/HttpOnly/SameSite cookies on HTTPS, per-session CSRF and exact origin checks. Client reads and writes enforce record ownership. |
| Database queries | Prepared statements bind user-provided values. Tests exercise SQL injection strings, supplied administrator roles and another client's identifiers. No browser-accessible SQL endpoint or database file is published. |
| Workspace care | Policy publication, deletion previews and encrypted backup creation require owner access. Sensitive actions recheck the current password and authenticator. Deletion previews expire and detect changed records; financial records block automatic deletion for retention review. |
| Publishing and media | Owner-only drafts/history/uploads; public media requires a published creation. Bounded JPEG validation removes EXIF/GPS and other metadata. Unpublished media, authenticated records and all API responses remain `no-store`. |
| Browser isolation | Same-origin content policy, denied framing, `nosniff`, restricted resource policy and no private service-worker cache. The security dialog does not persist recovery codes. Supported in-progress enquiry/check-in drafts use scoped tab-session storage; they are not a durable backup and remain subject to device/browser access. |
| Static asset reuse | Only bundled public JS/CSS/SVG/PNG files receive content ETags; normal HTTP reuse must revalidate. HTML, owner setup, the service worker and API/media responses remain `no-store`. The existing generic connection-help files retain their explicit offline fallback. This reduces repeat download bytes without caching account pages or records. |
| Availability on file errors | Local static files are read before response headers are sent; an unavailable asset produces the normal generic error instead of attempting to write headers twice. |

Temporary account budgets expire after 15 minutes. Someone who knows an address could exhaust its budget and temporarily delay sign-in; this is a limited denial-of-service tradeoff, not a permanent account lock. Limits do not replace a unique password and Alex's authenticator.

## Database and transport encryption

The deployed database is the existing SQLite-backed Cloudflare Durable Object, with its namespace and stable workspace name preserved. [Cloudflare documents automatic encryption at rest](https://developers.cloudflare.com/durable-objects/reference/data-security/) for Durable Object data and metadata, using Cloudflare-managed keys, and TLS for transport. This is provider-managed encryption; it is not end-to-end encryption or application-managed field encryption. Authorised Cloudflare operators with the relevant account permissions can access storage through the provider's tools.

The `formfire.uk` zone now requires **TLS 1.2 or newer**, verified through the settings API at 18:40:15 UTC on 16 November 2026. TLS 1.3 remains enabled. Existing Worker HTTP/alias handling remains unchanged so submitted API writes are not replayed by redirects. The change did not add a paid service or change the hosting plan.

Local Termux SQLite is **not encrypted by the app**: it uses an owner-only data directory and file permissions. Existing exported `.ffbackup` archives use authenticated AES-256-GCM encryption. The connected cloud workspace also supports manually downloaded `.ffworkspace` archives with a separate owner-held recovery key. Their bounded AES-256-GCM format is tested by restoring into fresh isolated Node and workerd databases; it does not expose a live overwrite endpoint. The owner must still retain both files safely and verify their chosen real archive before relying on it. See [workspace backup and recovery](WORKSPACE_BACKUPS.md).

## Limits of this review

This is a code, configuration and automated-test review, not a guarantee that no vulnerability exists or an independent penetration test. It does not prove ownership of every real account, a live owner sign-in, recovery of lost authenticator material or recovery of a particular live archive. The connected Cloudflare account's own MFA/recovery permissions remain an operational responsibility.

New cloud registrations remain closed until Alex publishes accurate business and policy details through Workspace care. The connected deletion and backup tools still need an owner-managed retention process, review of financial-record cases, secure backup/key storage and a real-archive restore drill. Email delivery and hosted checkout remain disconnected. Existing setup credentials, client data and the already-deployed operations migration are preserved; no test clients or art are inserted into the live database. See [deployment verification](../cloudflare/VERIFICATION.md) for the final release checks and observed live results.
