# Comfortable everyday use — 0.33.0

3 December 2026. Retains the existing Cloudflare Worker, SQLite Durable Object, account boundaries and saved records. No migration or new integration is required.

## What changed

- Published client plans retain the five familiar navigation destinations, with Train selected. Compact illustrated headings leave more space for the task.
- Plans with multiple day labels open one day at a time. Previous/Next, All days, Go to selected day and Choose another day provide clear ways to move around. The current selection is retained in the page URL through refresh. It does not mark work complete, change the saved plan or infer a programme start date.
- Daily nutrition estimates follow the selected day. General guidance and individual adjustments stay available. Legacy written plans and single-day plans do not show unnecessary day controls.
- The owner plan editor shows one meal day or workout at a time. All days/sessions remain in the DOM and are included in the saved plan. View changes are not treated as content edits. Reordering or adding content reveals the complete list, and browser validation reveals invalid fields on hidden days.
- Navigation shows a short, non-animated loading message when needed and prevents accidental use of the previous page during a route change. Only the current completed navigation may move keyboard focus. Background saves and explicit editor focus retain their place.
- Removed repeated recipe-change and unavailable-recipe warnings from preset cards. Updated the owner guide for the new controls.

## Validation

- Full Node suite: 417 passed, zero failed, two existing environment-specific skips.
- Cloudflare: 306 checks passed against workerd, including restart persistence and admin/client access controls.
- All seven real HTTP/JSDOM usability scripts passed: enquiries, coaching drafts and feedback, notes, guest follow-up, nutrition, fitness, saving/retry and plan publication.
- Focused checks after the final reader accessibility labels and return-to-picker control passed.
- The plan journey edits Monday and Tuesday, verifies that an invalid hidden field becomes visible, saves all 28 meals, publishes with an intentionally lost response and safe retry, then reads days as the client. Reading changes make no API writes. Refresh retains the day, estimates stay aligned, and a slow older route cannot replace the newer page or steal focus.
- Chrome rendering of fictional client-plan and admin-editor fixtures at 320, 390 and 768 CSS-pixel frame widths found no page-level horizontal overflow. Native select controls, visible focus and the client navigation were reviewed.
- Syntax, Cloudflare TypeScript, production build and whitespace checks passed.

These are automated and browser-fixture checks, not measured usability studies or a complete accessibility certification. Physical-device acceptance testing remains separate. Production verification is read-only; fictional testing records were not added to the live workspace.
