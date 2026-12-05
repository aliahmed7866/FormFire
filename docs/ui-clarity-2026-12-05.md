# Clearer client and owner screens

Release 0.46.0 simplifies choices and puts the next useful action before background information. The existing Node/SQLite and Cloudflare architecture, endpoints, access checks and database schema are retained.

## Changes

- **Navigation:** the existing phone menu says Browse/Close; folded groups preview their contents. Task search ignores common question words, recognises punctuation and marks the current destination. Escape clears search and returns focus before closing the menu. All 18 client and 21 owner navigation destinations remain available, with the five primary client destinations unchanged.
- **Requests:** questions and proposals awaiting a client decision appear first. Every card explains its actual state; approved coaching is not labelled active unless activated, and accepted dining proposals are not labelled confirmed. Closed requests remain in a labelled history section. Original answers stay visible for Alex and are expandable for clients, after the current conversation. Proposals, acceptance, withdrawal and status history are retained. Enquiry shortcuts lead to Contact Alex when public enquiries are unavailable.
- **Shared updates and contact:** the latest three updates appear first; Earlier updates retains the entire older record. The update editor precedes old history. Signed-in Contact Alex keeps its coaching context across public Portfolio/Business and open/maintenance/break modes. It shows only configured, validated external channels and does not send or sync messages.
- **Progress entries:** energy uses one required graphical radio group instead of duplicate buttons, numeric input and unit selector. Single-unit measurements show their unit in the label; alternative units remain selectable. All 13 metrics, charts, goal history, dated edits, removal and explicit saves remain available.
- **Alex’s overview:** Up next opens the highest-priority saved task. Six task rows appear first, with the full count and a Show remaining control. Search and category filters cover every task. Expansion and filters stay within the current account’s tab and reset on an account change. Browsing never sends messages, charges, publishes or completes a task.

The owner guide, release notes and README describe these changes. No new service, infrastructure, paid resource or data migration was introduced.

## Validation

- Full application suite: 556 passed, 2 existing optional skips, no failures (558 tests). A subsequent focused request suite also passed, including the added six-mode enquiry-link regression; relevant owner-guide checks passed.
- Syntax checks, Worker TypeScript checks, final asset build and Wrangler deployment dry run passed.
- Cloud runtime: 480 fresh-workspace checks passed; 484 checks passed while upgrading from the exact live 0.45.0 bundle, including persistence and client/admin access controls.
- Navigation browser coverage: all client/owner destinations, natural question search, current-page marking, keyboard Browse/Close and Escape, no record writes, and 320/390/768/1280px layouts.
- Progress browser coverage: all 13 metrics, native required validation and arrow-key selection, metric/imperial units, failed-save retry, historical edits and four responsive layouts.
- Owner browser coverage: six-task preview, remaining tasks, searching beyond the preview, category filters, correct empty states, focus movement, retained view state and account separation at four widths.
- Request browser coverage: every record remains reachable, original answers and status history have keyboard access, explicit replies persist and return an awaiting request to review, proposal cancellation/acceptance keeps booking confirmation separate, admin review controls remain available, and 12 responsive layouts pass.
- Existing request/contact browser suite: latest/older updates, reply save/reload, admin visibility, ownership rejection, six public-mode/availability combinations, hidden-channel fallback and 24 responsive layouts pass.
- Existing combined client journey and practice-switch browser suites pass, including exact workout/meal links, resumed check-ins, protected drafts, failed/lost responses and switching safeguards.
- All eight existing DOM usability scripts pass, including saved-draft protection, nutrition, progress, enquiry and mobile loading checks. All 112 bundled public assets match the final source files byte for byte.
- Independent review found no remaining access, data-loss or keyboard-access blockers. Representative mobile screenshots were reviewed.

Browser write tests use fictional records in disposable local databases. They do not use production client records. Publication and live verification are recorded after deployment.

## Published release

- Source commit: `0fa374da8c1af92cef427c37e7c98432e126c4a5` on GitHub `main`.
- Published to the existing `form-fire` Worker at 10:00:36 UTC on 5 December 2026. Worker version `a673f66c-a3b1-4744-8cd7-197912edcd29`, deployment `d008fbd0-0770-4fc9-8f38-2ecbc8b6bcd8`, 100% traffic.
- Downloaded production module matches the tested final build: 2,917,328 bytes; SHA-256 `9398b99ba2b822da6311b6602c78ca2f6ea584d58af96af0ca6d4eeedce60c6c`.
- Existing origins, bindings, secrets, Durable Object namespaces, migration tag, schema and public-site mode were retained.
- Live browser at <https://formfire.uk/#/app> displayed Version 0.46.0. Check connection returned: “Connected. Version 0.46.0. Your page and edits have stayed in place.”
