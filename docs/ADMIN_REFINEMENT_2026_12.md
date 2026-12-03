# Admin refinement and Apple home-screen support — 3 December 2026

Release 0.32.0 keeps the existing Cloudflare Worker, workspace and photo storage. No paid services or external messaging are added.

## Owner workflow

- Plan library search plus available/archived and training/meal filters, remembered only within the current owner tab.
- Copied meal presets and training programmes link directly to the new editable draft. Editing a saved plan retains its selected editor after saving.
- Unsaved plan fields and builder changes show a status message and trigger a warning before link/editor navigation or page unload. This is a warning, not an autosave; browser history navigation and device shutdown can still lose unsaved changes.
- Publishing first previews the exact saved client snapshot, recipient email, profile needs, template and client version. The owner opens the complete plan and confirms review before the final publish action.
- Warnings identify starter content, missing numeric nutrition estimates, missing written shopping lists and guidance without scheduled sessions.
- Changes to the template, included recipes/exercises, recipient profile, service or next client version invalidate the review. Uncertain writes can be retried using the same owner-scoped key without creating another assignment.
- A late response cannot replace another route, render or account. Existing immutable assignments remain unchanged. Older API clients can still use the original publication contract; the new browser flow always supplies review and retry identifiers.

Migration 020 adds `plan_publication_submissions`, with foreign-key cleanup, atomic assignment/audit/submission writes and encrypted workspace backup coverage. It does not rewrite existing assignments.

## Apple decision

Keep Add to Home Screen. Apple supports adding websites through Safari's Share menu. On versions that show **Open as Web App**, leave it on before tapping Add. The app already supplies a standalone web-app manifest and an Apple touch icon. A page-triggered native install prompt is not required for Safari.

The help page now has dedicated iPhone/iPad steps, a direct Apple help link, missing-action guidance and a first-open sign-in note. Installed apps hide the installation instructions. Android and desktop instructions remain available. Loading account records and saving changes require a connection; the service worker caches only generic connection help.

Primary references checked on 3 December 2026:

- https://support.apple.com/guide/iphone/bookmark-a-website-iph42ab2f3a7/ios
- https://webkit.org/blog/17333/webkit-features-in-safari-26-0/
- https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/

Configuration and simulated iPhone/iPad/standalone branches were checked. No physical iPhone installation or Safari-device acceptance test was performed.

## Validation

Server tests cover read-only preview, immutable snapshots, stale-review rejection, owner/client access, Origin/CSRF, private recipe ownership, retry deduplication and transaction rollback. The real HTTP/DOM journey copies and edits a 28-meal week, cancels unsaved navigation, previews without publishing, invalidates changed input, loses the response after a committed publication, retries exactly once and reads the saved client plan.

Cloudflare checks exercise the preview and publication endpoints in workerd, including a retry after process restart. Backup checks use workerd → Node and workerd → workerd restoration. Responsive static fixtures use actual rendered DOM and styles at 320, 390 and 768 CSS-pixel frame widths; they are fictional records, not live client data. Browser rendering found no page-level horizontal overflow in the plan editor, publication review or installation-help fixtures.
