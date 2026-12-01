# The owner’s in-app guide

Sign in normally through **Your space** with the owner account, then open **How-to guide** in the workspace menu. On a phone, **Sections** opens the single workspace menu. **Help with this page** and **Sign out** stay in a compact row above it. **View website** in the header returns to the public site. **Help with this page** opens the relevant article from an owner screen. The shared browser address is `#/portal/guide`; an article link such as `#/portal/guide?article=portfolio` opens a particular task.

The guide contains 39 articles across nine topics: getting started, clients and requests, plans and recipes, the client experience, dining and money, the public website, account access, privacy and recovery copies, and troubleshooting. Each article gives ordered steps, limits and common pitfalls, links to the actual tools, and related tasks.

For public changes, search **Website mode** to choose what visitors see or **Website editor** to edit words, choose colours and illustrations, reorder homepage sections and preview both modes. The dining guide covers guest messages and account-based proposals. [Publishing walkthrough](PUBLISHING.md).

## Using it

- Open **New here? Start with these steps** for a short starting sequence.
- Type a task into **What would you like to do?**. Search includes article steps and notes; a short word such as “photos”, “invoice” or “backup” is often useful.
- Choose a topic to narrow the results. **Clear** removes the search and category filter.
- Open an article, follow the steps in the linked screen, then check the saved result. Reading the guide does not perform the action.
- Use **Link to this guide** to bookmark an article. The link still requires owner access; sharing it does not grant that access.

Client journeys are explained from the owner’s perspective. Tool links open owner review screens or public pages, rather than sending an owner into a client-only route. Use an authorised separate client account and browser session when reviewing the client experience directly.

## Scope and access

The content is served by the read-only `GET /api/admin/guide` endpoint after a current server-side owner-role check. Anonymous and ordinary client accounts cannot retrieve it. Responses use `Cache-Control: no-store`. The static guide renderer contains no guide articles, account records or credentials. Guide content and search state are not persisted in browser storage.

Cloud and local copy differ where necessary. Registration follows the active Website mode. The cloud edition also requires published business policies before new registration, has no email-reset flow, and supports saved-code recovery. Local test accounts, the private outbox and the local service are separate. The guide explains these distinctions without changing any setting or creating example records.

The guide explicitly distinguishes recipe catalogue visibility from plan publication, manual payment records from payment processing, client acceptance from a confirmed booking, and a backup download from a verified restore. It documents the financial-record deletion block and the separate handling of downloaded backups and external messages.

## Maintaining it

The content source is [`src/owner-guide.ts`](../src/owner-guide.ts), exported as `ownerGuide(cloud)`. The schema version is `1`; both modes retain the same category and article IDs. Keep IDs stable because contextual help and bookmarks depend on them.

When a feature changes:

1. Read the current UI and backend behaviour, including authorisation and prerequisites. Older prose documents may describe an earlier release.
2. Update the relevant steps, exact screen labels, expected result and limitations. Check both cloud and local wording.
3. Keep content plain text. Add verified logical `/admin/...` or public paths; the renderer converts owner links to the shared workspace address. Do not add credentials, client examples or live account state.
4. Check related article IDs, categories and quick-start targets. Update contextual-help mapping in `public/navigation.js` when adding a new owner screen.
5. Run the focused tests and inspect the narrow mobile layout. A long introduction can push the search too far down the page.

```sh
node --test tests/owner-guide.test.ts tests/owner-guide-ui.test.ts tests/owner-guide-access.test.ts
npm run test:guide
```

The browser check uses a disposable fictional database and Chromium. If Playwright is installed outside the project, set `FF_PLAYWRIGHT_MODULE`; `FF_BROWSER_EXECUTABLE` or `FF_CHROMIUM_MODULE` can select an available browser. `FF_UI_SCREENSHOTS` optionally captures layout evidence. The tests cover content references and capability claims, authenticated access, role changes, navigation, search, keyboard use, narrow layouts and stale asynchronous responses. They do not certify legal wording, professional content or the security of every deployment.
