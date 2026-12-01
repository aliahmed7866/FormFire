# Working on FORM & FIRE

There are two entry points and one application. `src/server.ts` starts the local Node server; `cloudflare/worker.ts` handles the live Worker. Both call `createHandler` in `src/app.ts`, so a change to request validation or a client workflow should be checked in both runtimes.

## Follow a request

On Cloudflare, the Worker checks the hostname first. Bundled assets are served there; application routes and published public pages go to `WORKSPACE.getByName('alex-workspace')`. The object finishes outstanding migrations before serving requests. `cloudflare/bridge.ts` adapts the Fetch request and response to the shared handler’s small Node-style interface.

The handler validates the origin and request format, looks up the session, checks CSRF for signed-in mutations, and applies the route’s role and ownership checks. Domain modules then read or write through a small synchronous SQLite interface. `cloudflare/sqlite.ts` supplies that interface over Durable Object storage; locally it comes from Node’s `DatabaseSync`.

This is one coaching business’s workspace. Making it a multi-business service would need explicit membership and workspace routing; changing the object name is not a migration strategy.

## Useful starting points

| Change | Read first | Check afterwards |
| --- | --- | --- |
| Sign-in or account access | `src/auth.ts`, `src/app.ts`, `src/google-auth.ts` | Node suite and cloud suite |
| Plan publishing | `src/plan-library.ts`, assignment routes in `src/app.ts` | Plan-library and activity tests |
| Recipe calculations | `src/nutrition.ts`, `src/recipe-adaptations.ts`, `data-sources/README.md` | Nutrition tests and `npm run audit:nutrition` |
| Website copy and portfolio | `src/publishing.ts`, `src/site-modes.ts`, `public/publishing.js` | Publishing tests and browser studio checks |
| Photo uploads | `src/photo-storage.ts`, `cloudflare/photo.ts`, `compressedPhoto` in `public/publishing.js` | Photo-capacity tests and cloud suite |
| Backup format | `src/workspace-backup.ts`, `scripts/restore-workspace-backup.ts` | Workspace-backup tests and cloud backup suite |
| Deployment packaging | `cloudflare/build.mjs`, `wrangler.jsonc` | Cloud types, build and cloud suite |

## Decisions worth preserving

**Published plans are snapshots.** A client’s assignment contains the instructions and recipe details they received. Editing a library item must not quietly rewrite that assignment or its historical logs.

**A photo upload has more than one step.** Reserve its metadata and quota first, send the bytes to storage, then mark it ready. Pending and deleting states let interrupted operations be retried. The queue is per workspace database, and a failed task must not block later tasks. Never hold a SQL transaction open across an asynchronous storage call.

**Session checks can go stale during a wait.** A user can sign out or revoke a session while an upload or read is in flight. Keep the existing checks after asynchronous operations; authorising once at the start is not sufficient for every route.

**Backup pages are authenticated in order.** The archive ID and page index are included in the authenticated data. A restore rejects missing, reordered or mixed pages. Photo parts are separate so a large collection does not have to be copied into the core archive. Restore targets a new isolated database, not the live workspace.

**Schema changes need both runtimes.** Add the next numbered SQL file and register it in `src/db.ts`. The cloud build collects numbered migrations from the directory. Record the applied version in the same transaction as the schema change, and check upgrades as well as fresh installs.

**The browser is not an access boundary.** Owner menus are shown only after sign-in, but the server must still enforce role, ownership, origin and CSRF checks. Return only the account fields the browser needs. Draft photos and unpublished content must stay private through direct API calls too.

## Running focused checks

Node’s test runner can run an existing file directly, for example:

```sh
node --test tests/photo-capacity.test.ts
node --test tests/workspace-backup.test.ts
```

Run the full Node and cloud suites before changing shared application behaviour. `npm run cloud:build` creates ignored files under `cloudflare/`; they are build output, not source files to edit.

The browser scripts use Playwright and a Chromium executable. They are optional development tools and are not runtime dependencies. With Playwright installed outside this checkout, set `FF_PLAYWRIGHT_MODULE` to its entry module and, if needed, `FF_BROWSER_EXECUTABLE` to Chromium’s executable path. Then run the relevant script, such as `npm run test:studio` or `npm run test:care`. Those scripts create fictional accounts in disposable local databases.

The original Termux helpers expect `~/Form-Fire` by default, although the GitHub repository is now named `FormFire`. Keep that directory name for the documented helper commands, or use each helper’s explicit path option.

## Comments and formatting

Explain the reason for an unusual check, a persistence constraint, or a retry rule. A comment that only repeats the next statement adds little. Keep comments close to the decision they describe, use ordinary language, and update them when the behaviour changes.

The runtime entry points and core storage modules use two-space indentation and expanded control flow. Avoid mixing a readability pass with a behaviour change: it makes security and persistence changes harder to review.
