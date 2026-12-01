# Android and Google Play release preparation

Reviewed 16 November 2026. Version 0.19.0 is **a tested local web app with Android release preparation, not a Play-submittable release**. No signed AAB has been built, no listing has been submitted, and no public service is deployed. Never distribute the Termux loopback URL as a client-facing Android app.

## Architecture

Keep the existing Node 24/SQLite app and its tested role/ownership boundaries. The web app now has an install manifest, original-brand PNG/maskable icons, optional home-screen installation, connection diagnostics and generic offline help. The service worker never caches APIs, authenticated pages or mutations and never retries a save. Termux must still be running on the phone. Installation is not public hosting.

The `android/` project is a minimal Trusted Web Activity using Android Browser Helper 2.7.3, Android Gradle Plugin 8.13.2 and Gradle 8.13. It targets API 36, supports API 23+, uses the system browser for the web experience and uses Custom Tabs if domain verification fails. It requests Internet access only: no location, contacts, camera, microphone, Health Connect, notification delegation or embedded analytics SDK. Website cookies/records remain managed by the browser and server; uninstalling the wrapper is not account deletion. Validate the **merged** manifest and final dependency inventory after building.

Do not introduce a JavaScript bridge or a WebView that weakens Google sign-in or the existing browser security model. Public service deployment, authentication/recovery and approved business policies need a separate implementation/review; changing the URL does not enable production in this server.

## Current release blockers

| Area | Current status | Needed before submission |
| --- | --- | --- |
| Public backend | Server deliberately permits local-test/loopback only | Implement and review public HTTPS deployment, persistent storage, mail, backups, monitoring and incident recovery |
| Ownership | Working brand; no confirmed domain, package or Play account | Confirm owned domain, permanent package ID and responsible developer/business |
| Recovery/admin security | Local outbox and password-only testing | Connected recovery, ownership checks and production admin access policy |
| Privacy and deletion | Public-readable local draft pages, in-app export/deletion request, operator deletion command | Real support contact, retention including backups, approved policy and tested public request handling |
| Health content | Evidence-informed companion plans; technique review outstanding | Alex’s technique/content review and Health apps declaration; avoid guarantees or medical claims |
| Billing | Manual records; no checkout or Play Billing | Confirm exact products and appropriate billing treatment before enabling sales |
| Native build | Source/configuration prepared; not compiled or device-tested here | Signed AAB, merged-manifest review, Android device tests, domain verification and Play pre-launch report |
| Store/quality | Listing draft below; web layout checks documented separately | Real screenshots, final brand assets, Data safety, content rating, audience, reviewer login and testing |

`npm run release:check` deliberately exits nonzero while these blockers remain. It validates configuration and records explicit review acknowledgements; acknowledgements do not replace evidence or legal/Google review. The current source also reports public hosting and email disconnected, so checking boxes cannot make this local edition pass.

## Prepare and build

Use a desktop/CI Android build environment. Termux is for running/testing the web app, not the supported release-build environment.

1. Copy `android/release.example.json` to ignored `android/release.local.json`. Set the real owned HTTPS **origin** (no path/port/trailing slash), confirmed permanent package ID, increasing version code and Play **app-signing** SHA-256 certificate fingerprint(s). Never paste a private signing key. Review flags start false. Record evidence for each before changing it.
2. Run `npm run android:prepare`. This validates inputs and generates ignored Android resources/configuration plus `android/generated/assetlinks.json`. It does not create a signing key, build a bundle or publish anything.
3. After production hosting is implemented, serve that JSON as `application/json` at `https://YOUR-OWNED-HOST/.well-known/assetlinks.json`, without redirects or sign-in. The local server intentionally returns 404 there. Use the Play app-signing certificate, not just your upload certificate; add a debug certificate only to an isolated staging origin for device testing. Verify the delivered app/domain association on an actual device.
4. Install a supported JDK (17 or 21), Android SDK Platform 36 and required build tools. Review/accept tool licences yourself. From `android`, run `./gradlew :app:assembleDebug` for device development. Debug still needs a reachable staging service; a generated package alone is not usable coaching.
5. Run all web tests, nutrition audit, release checks and device checks. Release builds require the checklist and private signing configuration. Supply `FF_ANDROID_KEYSTORE` (absolute path), `FF_ANDROID_STORE_PASSWORD`, `FF_ANDROID_KEY_ALIAS`, `FF_ANDROID_KEY_PASSWORD` via a secure local environment/CI secret store. Never commit them or put passwords in shell arguments. Then `./gradlew :app:bundleRelease`. Do not bypass `verifyFormFireRelease` to ship an unready app.
6. Inspect `app/build/outputs/bundle/release/app-release.aab` and the merged manifest. Upload through Play Console, enrol in Play App Signing, preserve the upload key securely, and verify the certificate association using the Play-delivered build. Increase `versionCode` on every later upload and rerun preparation.

The Gradle wrapper is sourced from the Apache-licensed Bubblewrap 1.27.0 package; its distribution is pinned to Gradle 8.13 with the official SHA-256 checksum. The accompanying licence is in `android/GRADLE_WRAPPER_LICENSE.txt`. The project itself uses Android Browser Helper directly. Check dependency updates before shipping.

## Play policy research and implementation decisions

These are release-planning findings, not a claim of Google approval. Recheck them at submission time.

| Official source | Consequence for this app |
| --- | --- |
| [Target API requirements](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en) | New phone apps/updates must target Android 16/API 36 from 31 August 2026. This project targets 36. |
| [Trusted Web Activity guide](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start/) and [Android Browser Helper](https://github.com/GoogleChrome/android-browser-helper) | A verified owned HTTPS site can launch without browser chrome. Digital Asset Links failure falls back to Custom Tabs. |
| [AGP 8.13 compatibility](https://developer.android.com/build/releases/agp-8-13-0-release-notes) | AGP 8.13.2/Gradle 8.13 supports the chosen API level; JDK minimum is 17. |
| [User data](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en-GB) and [account deletion](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en) | Supply an accurate public privacy notice and in-app and browser-based account deletion paths. Retention exceptions must be disclosed. A pending request is not deletion. |
| [Health content and services](https://support.google.com/googleplay/android-developer/answer/16679511?hl=en-GB) | Complete Health apps declarations and disclose handling of health/fitness information. The app offers general coaching, not diagnosis or medical treatment. |
| [Payments policy explanation](https://support.google.com/googleplay/android-developer/answer/10281818?hl=en) | Digital fitness subscriptions normally fall under Play Billing rules; physical services have different treatment. Do not assume asynchronous plans qualify for a live one-to-one service exception. A WhatsApp button must not become a route around applicable billing rules. |
| [Personal developer testing](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en-CA-3) | Personal accounts created after 13 November 2023 generally need at least 12 testers continuously opted in for 14 days before applying for production access. Verify the actual account’s requirements. |
| [Store preview assets](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en) | Supply a 512×512 PNG icon (`public/icons/maskable-512.png` is the current square original-brand export), 1024×500 feature graphic and authentic phone screenshots. Short description limit is 80 characters. No invented results, ratings or endorsements. |

## Data safety working inventory

This is an engineering inventory to complete against the deployed service and final Android dependencies, not pre-filled Console answers. Optional data can still count as collected when clients submit it.

| Data | Current purpose/storage | Release review |
| --- | --- | --- |
| Name, email, account/provider identifiers | Authentication, client identity; server | Account management disclosure; optional Google provider/transfer review |
| Goals, dietary details, body/fitness measures, training and food records | Coaching and user records; server | Health/fitness and sensitive-data categories, lawful basis, retention |
| Request updates, check-ins, private notes | Enquiries and coaching; server | Relevant messages/user content categories and admin-only versus client visibility |
| Chef event details | Requested service; server | Address/location as user-entered content, not GPS access |
| Invoice amounts/payment references | Manual business records; server | Financial information classification; no card data is collected by this app |
| Session/authentication, security audit and operational logs | Essential security/operations | Hosting/provider logs and retention must be included |
| WhatsApp/Instagram | User-initiated external navigation | No app SDK/widget; messages are not synchronised. Confirm actual provider/business handling |
| Browser drafts and generic offline page | Convenience and connection help on the device | Explain browser persistence and shared-device handling |

## Store listing draft — verify against the final connected build

**Name:** FORM & FIRE by Alex

**Short description:** Training, food and your next good step. Plan and track with Alex.

**Description:** Build strength. Eat brilliantly. Make a little space for yourself with FORM & FIRE by Alex. Keep your training and meal plans together, record activity and food, and look back on what you have done. Explore a walk/run companion and strength foundations at your own pace. Send an enquiry, keep agreed next steps in your request record, and open WhatsApp when Alex has enabled it. Conversations in WhatsApp remain separate from app records. Coaching availability and plans are agreed with Alex. Nutrition values are estimates, and general training guidance is not medical advice. An active connection is needed to load and save records.

Do not publish this description until those connected journeys are available on the public service. Do not advertise email delivery, payment processing, GPS, offline record saving or background run audio as available. Prepare a reviewer account with fictional content, never real client health data.

## Device acceptance before upload

Verify sign-in/recovery/sign-out; cross-account isolation; request → review → plan publication; diary gram/portion totals; training completed/partial/skipped records; export/deletion request and actual processing; app links and WhatsApp return; network loss before/during a save; screen-reader names and focus; maximum text size; keyboard; small phones/tablets; landscape; Android Back and process restart; safe-area/edge-to-edge layout; installed updates; expired sessions; fresh install; and restoration from an encrypted backup. The foreground timer pauses when hidden and is not a background run coach.

## Verification for this enhancement

- Full Node regression suite: **290 passed, 2 environment-dependent skips**, no failures. After the final compact-heading and updater-recovery refinements, **35 relevant tests passed** again. All **5 branch-update tests** then passed, including additional missing-key and divergent-commit safeguards.
- Real Chromium: **76 rendered layout checks** at 320, 390, 768 and 1280 pixels, across client and admin routes. The narrowest layouts include expanded content panels. Checks cover visible control clipping, overlaps and page overflow. Screenshots of the 390-pixel training and installation-help screens were inspected.
- Browser journeys: request update → reload → admin visibility; client ownership denial; correct WhatsApp destination without private content; training timer and focus jump; partial-session persistence; connection failures preserving typed notes; offline navigation; cache inspection containing only generic help.
- Nutrition: 6,468 portion checks, 132 recipes, 792 variants; no reported issues. Existing source-validation record remains the provenance for the 13,835 official nutrient values.
- Shell syntax, hub registry tests and Git whitespace checks passed. Update fixtures use real local Git remotes and encrypted database backups; no physical Termux service or live client database was touched.
- Android configuration and asset-link generation are unit-tested. **The native project is not compiled, signed or device-tested in this environment.** Public hosting, a production mail provider, domain/package/certificate and owner policy decisions remain absent. `release:check` correctly reports blockers.

`npm run test:mobile` reruns the Chromium journeys on a desktop with Playwright installed outside the dependency-free app. Set `FF_PLAYWRIGHT_MODULE` to that installation’s module if needed, and optionally `FF_BROWSER_EXECUTABLE` to a local Chromium executable. `FF_CHROMIUM_MODULE` supports an externally installed packaged Chromium for container QA; its web-security-disabling flags are explicitly filtered out. `FF_UI_SCREENSHOTS` optionally selects a scratch screenshot directory. These helpers use disposable fictional databases.
