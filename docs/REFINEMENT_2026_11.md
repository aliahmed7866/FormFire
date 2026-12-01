# Everyday refinement — 16 November 2026

Release 0.22.0 builds on the deployed `feature/formfire-domain` version. The existing Node/SQLite and Cloudflare Worker/SQLite Durable Object architecture is retained. There are no new database migrations, reseeded clients, deleted records or paid integrations.

## What changed

- The cloud website starts with the FORM & FIRE header. The `CLOUD TEST · SAMPLE DATA ONLY` strip is removed, including the initial-render flash. Explicit fictional-demo and local-test instances retain their labels. Account and the owner checklist still explain unfinished connections and launch decisions.
- Phone task search lives inside Shortcuts/Sections; the five client destinations remain available. Desktop search stays visible. Keyboard menu opening moves focus into the menu, Escape returns it, and leaving the header closes the expanded menu. Controls have visible boundaries, validation styling and comfortable targets.
- Profile, coach notes, request updates and admin forms lock their submitted fields while saving. Repeated submissions cannot send the same pending form twice. Late responses cannot pull the user back to a previous route or erase another form's edits. If an unrelated edit prevents a refresh, the saved form becomes a confirmation with an explicit Load saved details action.
- The publishing studio explains unsaved, saving, private-draft and public states, shows text limits and counters, and uses labelled preview dialogs. Saves and uploads protect pending fields. Loading history cannot overwrite a pending save. Archive/unpublish actions ask for their concrete consequence. Collection filters survive opening a creation and returning.
- Account security updates counts in place, preserving edits in adjacent forms. Recovery-code responses are bound to the account that requested them; codes are cleared from the dialog on close.
- An enquiry retry with different answers returns a conflict and a link to the already saved request; it cannot silently pretend the new answers were stored. Exact retries still return the saved request if Alex has since paused the service.
- Client and coach diary defaults use the client's timezone. Registration confirmation is neutral for new and existing addresses.

## Verification

All write checks use disposable fictional records. No test clients, photos or enquiries are inserted into the live workspace.

- Full Node suite: 301 cases, 299 passed, two existing environment-specific skips, zero failures. Final navigation and publishing regressions were also run after those files settled.
- Browser refinement regression: persisted profile save, duplicate pending submit suppression, retained inputs and focus after failure, retry, late-response navigation, enquiry conflict and simultaneous coach notes all passed.
- Six DOM suites cover navigation, request/check-in drafts, recipe journeys and favourites, diary/planner/progress saves, units, enquiries and interrupted work. Two outdated harness assumptions were corrected: programme navigation is now included, and recipe return checks select the content back link rather than the separate Today shortcut.
- Nutrition audit: 2,767 foods, 13,835 source values, 132 recipes, 792 variants and 6,468 portions; no issues. No nutrition source data or historical snapshots changed.
- Responsive browser checks cover narrow phones, tablet and desktop with reduced motion, plus real upload/publish, client/admin access, saved updates, training, connection failure and private-cache behaviour. Exact final counts and deployment details are recorded in `cloudflare/VERIFICATION.md`.

## Readiness boundaries

The public portfolio and existing connected features work on the cloud workspace. Removing the top banner does not establish completion of business privacy/retention decisions, the cloud account-deletion processing workflow, or a verified cloud backup/restore procedure. Those remain visible in the owner's launch checklist. Email delivery and online checkout remain disconnected; recovery codes and manual payment records remain accurately labelled. No Android/Play approval gates were marked complete.

The stable namespace, `alex-workspace` object, existing credentials, origins and free-only configuration must be preserved on release. Termux installations update separately using the documented branch-aware command in `docs/OPERATIONS.md`.
