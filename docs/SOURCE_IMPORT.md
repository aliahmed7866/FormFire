# Source import — 1 December 2026

`aliahmed7866/FormFire` was populated from the source of the active `form-fire` Cloudflare Worker. This is a source snapshot; the earlier commit history remains in [aliahmed7866/Form-Fire](https://github.com/aliahmed7866/Form-Fire).

## Deployment checked

| Item | Value |
| --- | --- |
| Live hostname | `formfire.uk` |
| Application release | `0.28.0` |
| Source commit | `d7a1d0ec6b9e66026f3de9e22981a1d646c10552` |
| Worker version | `0117d500-a058-4c71-a24d-85ab383fe6d6` |
| Deployment | `4bf57443-6fbd-4e20-9d78-2a1133fcf980` |
| Deployment time | 20 November 2026, 12:18:54 UTC |
| Traffic | 100% on that version when checked |
| Worker module size | 1,979,639 bytes |
| Worker module SHA-256 | `bbf415510d72b99997968b46448f38dddabc54f5cb2cb004bd4cbbf465fe549d` |

Cloudflare’s version annotation names the source commit above. All 316 source files were checked against the Git blob hashes at that commit. Building them with the pinned toolchain produced exactly the Worker module downloaded from Cloudflare, including its bundled public assets and 18 SQL migrations.

## Changes made for this repository

The application behaviour and release number are unchanged. Fourteen core modules were formatted for readability, with comments added around authentication, session rechecks, transaction boundaries, photo reservations, backup authentication and stable workspace identity. Each edited module still compiles to identical JavaScript, and the finished cloud build still has the SHA-256 above.

The README now describes the current release, this repository’s clone URL, local setup and connected features. A development walkthrough explains how requests move through the app. The ignore rules now also cover workspace archives, photo backup parts and downloaded recovery-key files.

The import includes application source, assets, migrations, tests, attribution and existing guides. It contains no live database export, owner credentials or uploaded client records. Existing loopback TLS test fixtures remain test fixtures. Production data and the Cloudflare deployment were not changed by this import.

## Verification on 1 December 2026

- Syntax checks passed.
- Node suite: 386 passed, 2 skipped, 0 failed.
- Cloudflare type generation and TypeScript checks passed.
- Cloud build: 83 public assets and 18 migrations; byte-for-byte match with the active Worker.
- Cloud application suite: 251 checks passed in local workerd, including access controls and persistence across restart.
- Cloud backup suite: 24 checks passed, including cross-runtime restore and legacy inline photos.
- Nutrition audit: 2,767 foods, 13,835 source nutrient values, 132 recipes, 792 variants and 6,468 portion checks; no audit issues.
- Termux registry tests: 4 passed; installer/update shell syntax checks passed.

The Node skips are the environment-dependent Termux service-supervision checks; no new visual review or physical Android test was performed for this source import. Earlier release reports describe their own test dates and limitations. These checks do not certify the whole application or establish a service-level guarantee.
