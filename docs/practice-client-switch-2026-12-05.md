# Open the practice client directly

Release 0.43.0 adds Clients → Practice client → Open as practice client. Alex enters the saved fictional client account without copying credentials or opening another browser. Today, training, meals, check-ins and progress use the same endpoints and ownership checks as an ordinary client. Saved experiments stay in the practice account.

The practice banner has Back to admin on visits started from an authenticated owner session. Returning creates a fresh owner session and opens Clients. Both directions change the current browser's account; other tabs share its session cookie. Unsaved work is checked before switching. Get sign-in details remains available for someone who wants the client and owner views open simultaneously in separate browser contexts.

## Access boundary

- Only an authenticated administrator with the current CSRF token can start a visit. The endpoint accepts no account selector and resolves only the marked fictional practice account.
- The visit uses a real client session. Owner endpoints and other clients' records stay unavailable.
- Migration 26 adds a small ephemeral session-link table and a deletion trigger. The previous owner session is suspended; a stale owner cookie cannot keep using owner tools.
- Every practice request checks the linked owner session still exists, has not expired, and belongs to an administrator. No fallback grants owner permissions.
- Returning requires that specific linked visit. Signing in with a practice password does not provide a return path to admin.
- Switching rotates session and CSRF secrets without extending the original owner expiry. Ending or revoking a child session also revokes its suspended parent. Password and credential rotation use the same deletion behaviour.
- Switch records are excluded from portable backups, like sessions. Existing users, plans and records are retained.

## Validation and deployment

- Full application suite: 535 passed, two existing optional skips, zero failures. This includes 13 dedicated practice-session access and lifecycle tests.
- All eight usability suites passed.
- Both the existing credential flow and new switch browser suites passed. The new suite covers 320, 390 and 1280 CSS-pixel widths; five client destinations; saved check-ins; refresh; return; duplicate taps; stale tabs; interrupted responses; connection recovery; and draft cancellation/discard. Representative screenshots were inspected.
- Independent review passed 18 existing security/practice/backup tests and three additional race probes for streamed writes, duplicate entry, revocation and role changes.
- Final Cloudflare bundle passed 446 workerd checks. The upgrade from the live 0.42.1 module passed 450 checks, retaining accounts and records across schema 26.
- Worker types, syntax, clean-diff checks and the deployment dry run passed.

Authenticated feature tests used disposable fictional accounts in local/workerd environments. Production credentials and real client records were not used for testing.

Version 0.43.0 was deployed to https://formfire.uk/ on 5 December 2026 at 03:07 UTC with 100% of traffic.

- Source commit: `41edd03046a15da4bd4b5e2a1d40f016e0b97771`.
- Worker version: `eafd742e-9c3e-4015-b3ab-c9914fbfaffa`.
- Deployment: `e6e28b43-3d4c-46c8-830e-3530a7dce8b0`.
- Verified production module: 2,801,467 bytes, SHA-256 `35553c6616bc2501569eadcbe03d3e6d64dc221981138efa6760fc296208bf2e`, matching the tested local build.
- Live browser verification at https://formfire.uk/#/app showed Version 0.43.0. Check connection returned: “Connected. Version 0.43.0. Your page and edits have stayed in place.”
- Existing bindings, secret reference and both storage namespaces were retained. No paid service or new Cloudflare resource was added. The public site remains open.
