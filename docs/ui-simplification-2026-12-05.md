# Simpler workspace — 5 December 2026

Release 0.39.0 reduces the controls shown at once without changing exercise geometry, saved plans or client records.

- Exercise cards keep Play/Pause, Next pose and Larger view visible. More controls contains speed, pose selection, seeking and optional overlays. The duplicate progress bar is removed, and overlays start off.
- The exercise library starts with names and equipment. Movement & coaching cues opens one preview at a time; closing a preview pauses its animation. Written instructions, source guidance and demonstration links remain available.
- Published plans use one compact day selector with previous/next buttons. All days and remembered links still work. The redundant jump button is removed.
- Daily schedule places its calendar inside Change day, keeping the selected day's actions near the top. Exact dates and time zones remain available.
- Owner navigation opens the current group and folds the others. Task search still searches every destination, including folded groups.

## Verification

The complete application suite passed 477 tests, with two existing optional skips. After the final library and guide-copy changes, 83 relevant exercise, navigation, owner-guide and plan tests passed. All 60 motion players passed DOM checks, and all eight existing usability scripts passed. Syntax checks, Cloudflare type checking, Worker build and Wrangler deployment dry run passed. The final bundle passed 353 Cloudflare/workerd checks.

The new browser check runs against disposable local accounts at 320, 390 and 1280 CSS pixels. It exercises the library accordion, playback while optional controls are closed, overlays, slow playback, reduced motion, native dialog Escape/focus return, folded navigation search, day selection and calendar links. It checks for horizontal overflow, page errors and unintended record writes. Screenshots of the library, smaller and larger guides, plan picker, daily schedule and owner navigation were reviewed. This is browser coverage, not physical-device testing.

Run `npm run test:simplicity` with Playwright/Chromium installed as described in DEVELOPMENT.md. The script also accepts FF_PLAYWRIGHT_MODULE, FF_CHROMIUM_MODULE, FF_BROWSER_EXECUTABLE and optional FF_UI_SCREENSHOTS. These remain development tools; no runtime dependency was added.

This release needs no database migration, content reseeding, new service, plan upgrade or storage change. Preserve the existing Worker bindings and use immediate Durable Object code updates when deploying.
