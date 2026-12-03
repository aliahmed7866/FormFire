# Mobile refinement — 3 December 2026

Release 0.34.0 builds on the existing vanilla-JS client, shared HTTP application and Cloudflare Durable Object storage. No schema change, new resource or account migration is required.

## Everyday use

- Owner phone navigation keeps Overview, Requests, Clients, Plans and More within reach. More reuses the full authorised Sections menu; it does not introduce a second set of routes.
- Contextual page shortcuts reach the current editor, library, client records and payment forms. They move focus without navigating, submitting or replacing entered values.
- The owner dock measures its height to reserve space for safe areas and larger text. Client and owner navigation step aside when an unzoomed visual viewport is compressed by a mobile text keyboard; pinch zoom retains navigation.
- Today has a shorter greeting, clearer action cards and two original lightweight illustrated scenes. Account controls stay available through My account and the Account navigation item.
- Food diary actions come before totals. Previous day, Next day and Today retain the selected diary date; changing days does not log food.
- Recipe cooking, portion logging and planning are available before the full method. In-page jumps reveal and focus the appropriate section while preserving drafts and recipe catalogue context.
- A daily schedule or activity-history link opens the corresponding published plan day, including flexible and escaped day labels.
- Shared phone typography, form spacing, buttons, nutrition estimates and plan headings are more readable.
- Read-only API requests have a 30-second deadline covering both the response and its JSON body. A slow request offers an explicit retry and releases the navigation focus lock. Writes are never automatically retried by this helper.

## Artwork

See [MOBILE_ART.md](MOBILE_ART.md). The food and training scenes are original code-drawn SVGs, inspired by the warm outlined illustration direction in the supplied Mahrukh project. They contain no people, exercise instruction, product claims or external requests. Combined source size is under 9 KB.

## Verification

- Node application tests, Cloudflare runtime checks, syntax and TypeScript checks.
- Eight real HTTP/SQLite and JSDOM journey scripts, including publication, save interruptions, enquiry drafts, client feedback, nutrition dates and mobile owner lifecycle.
- Focused tests for stalled fetch/body reads, cancellation, keyboard state, direct page jumps and role boundaries.
- Browser layout review at 320, 390 and 768 pixels using self-contained snapshots of real fictional-account DOM. Client home, diary, recipes, check-ins and owner overview, requests, clients and plans have no page-level horizontal overflow. Plan reader, editor and desktop layouts are also inspected.
- The preview uses isolated fictional data. Production verification is read-only; no test clients, meals, payments or plans are added to the live workspace.

The layout preview is Chromium-based, not a physical iPhone or Android device. The existing Apple manual home-screen instructions remain available; this release makes no new claim about native installation or offline data editing.
