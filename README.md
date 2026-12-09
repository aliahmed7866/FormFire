# FORM & FIRE by Alex

A coaching, food and private-dining app built around Alex’s work. Clients can find their plans, record a workout or meal, and keep in touch through check-ins. Alex manages the website and client workspace from the same sign-in.

[Live site](https://formfire.uk) · Source version 0.50.0

Clients can start from Today to open their next workout, planned meal or weekly check-in. Check-ins resume at the first unanswered step and let clients review their choices and written notes before sending. Choose any day under **Jump to a week** to open that week. Opening a saved week shows Alex’s feedback beside the original reflection.

Alex’s Check-ins inbox opens with the oldest unanswered week. All check-ins shows the newest weeks first. Filter by client or open a week to read the entry, send feedback or revisit an earlier reply.

Clients can tick off ingredients in Meal planner while keeping their place and any open meal edits. **Hide picked-up items** shows what they still need. In **Client weeks**, Alex can open the selected day’s diary or the matching weekly check-in.

In **Move your way**, a client can start from a recent activity, adjust the minutes and save a new journal entry. Recorded weeks in the eight-week view open their entries. Alex can follow the same weeks in **Client weeks**.

Alex can open **Clients → Practice client → Open as practice client** to try the real client journey. **Back to admin** returns to Clients. Experiments persist in the fictional account; other tabs in the same browser share the switch. A practice password by itself never grants admin access.

This repository starts from the source running on Cloudflare on 1 December 2026. The import includes the 1 GB portfolio photo allowance, image compression and multipart encrypted backups. [Source and deployment verification](docs/SOURCE_IMPORT.md).

## What’s here

- **A public website Alex can edit:** Portfolio and Business modes, page copy, colours, illustrations, FAQs and a photo collection. Drafts stay private until published.
- **A client workspace:** coaching enquiries, assigned training and meal plans, workout records, food diaries, shopping lists, optional progress metrics and check-ins.
- **Owner tools:** request reviews, plan and recipe editing, private client records, manual payment records, publishing, account security and backups.
- **Two ways to run it:** Cloudflare Workers for the live site; Node and SQLite for local development and Termux testing. They share the application logic.

## Run locally

You need Node 24 or later. The local server uses Node’s built-in HTTP, crypto and SQLite modules; npm dependencies are development tools for the Cloudflare build and checks.

```sh
git clone https://github.com/aliahmed7866/FormFire.git
cd FormFire
npm ci
npm run admin -- create-admin alex@example.test
npm start
```

Open [127.0.0.1:8085](http://127.0.0.1:8085), choose the normal sign-in, and use the password printed by the admin command. Save its authenticator details privately: sensitive owner actions still ask for a code. Local sign-in uses email and password by default; cloud owner sign-in also requires the authenticator.

Local mode is for fictional test data and binds to loopback. Its SQLite files live in `data/` unless `FF_DATA_DIR` is set. Restarting preserves them. It does not connect to the live workspace.

For another port or optional Google sign-in, copy `.env.example` to `.env`, edit it, then start with:

```sh
node --env-file=.env src/server.ts
```

To try the owner journey with labelled example clients, run `npm run admin -- setup-admin-test`. That command prints separate test-account credentials. Examples are opt-in and use the real authentication path.

For Android, see [Termux installation and updates](docs/OPERATIONS.md). When cloning this repo for Termux, keep the existing checkout directory name expected by the helper scripts:

```sh
git clone --branch main https://github.com/aliahmed7866/FormFire.git "$HOME/Form-Fire"
cd "$HOME/Form-Fire"
bash termux/install.sh
```

## Finding your way around

| Location | Purpose |
| --- | --- |
| `src/app.ts` | Shared request handler: sign-in, permissions and application routes |
| `src/` | Coaching, recipes, progress, publishing and backup logic |
| `public/` | Browser JavaScript, styles, HTML and bundled illustrations |
| `migrations/` | Ordered SQL changes for both runtimes |
| `cloudflare/` | Worker entry point, Durable Object adapters and build scripts |
| `tests/` | Node integration tests and fixtures |
| `scripts/` | Browser checks, nutrition audit, restore and release helpers |
| `termux/` | Device installation, service management and local demo helpers |
| `docs/` | Owner guides, operating notes and earlier release reports |

Start with the [code walkthrough](docs/DEVELOPMENT.md) for the request flow and the decisions that are easy to miss.

## Checks

```sh
npm run check
npm test
npm run audit:nutrition
npm run cloud:check
npm run cloud:build
npm run test:cloud
npm run test:cloud-backup
python3 tests/hub_registry_test.py
```

The Node tests cover the shared application and local persistence. The cloud suites run the Worker in a local workerd emulator, including access controls, photo storage, backup recovery and restart persistence. They do not exercise live client data. Browser checks and their optional Playwright setup are described in the [development notes](docs/DEVELOPMENT.md).

## Cloudflare

The live Worker is `form-fire`. It serves public files directly and forwards application requests to the SQLite-backed `Workspace` Durable Object. New photo payloads use separate `Photo` objects; access is checked through the workspace.

`wrangler.jsonc` contains the existing domain and binding configuration. Keep the `WORKSPACE` binding and `alex-workspace` object name stable when updating the live app. Secrets belong in Cloudflare, never in the repository. Uploading code to GitHub does not migrate accounts, photos or other live records.

See [Cloudflare setup and deployment](cloudflare/README.md) before deploying. This repository import does not change the live deployment or enable any paid services.

## Connected features and limits

Accounts, requests, plans, diaries, progress, published portfolio photos and encrypted workspace backups are connected to persistent storage. Google client sign-in is optional and only appears when configured.

Email delivery, hosted checkout, video hosting and private client file uploads are not connected. Payment entries are manual records. WhatsApp opens an external chat; conversations do not sync into the app. The Android directory contains release preparation, not a signed Play Store release.

Nutrition figures are estimates, and starter plans and movement illustrations need Alex’s review before use with clients. [Food-data sources and attribution](data-sources/README.md) are included. Public copy should describe only Alex’s confirmed experience and services.

## Guides

[Owner manual](docs/OWNER_GUIDE.md) · [Publishing](docs/PUBLISHING.md) · [Security](docs/SECURITY.md) · [Backups and operations](docs/OPERATIONS.md) · [Photo storage](docs/PHOTO_STORAGE_2026_11_20.md)

The dated reports in `docs/` describe checks at the time of each release. Use the current source and deployment record when comparing them with today’s app.
