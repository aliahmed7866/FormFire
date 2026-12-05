# Visual check-ins and small wins

Release 0.44.0 makes a weekly check-in a four-step conversation: Feel, Notice, Next step and Support. Four short choices are required; recovery, a small win, a main barrier, confidence and written details remain optional. The focus starts from the client's profile but can be changed for this week without changing their profile or plan. Each of the eight existing goals has relevant reflection and next-step choices.

Clients can share an honest difficult week, choose rest or ask for help. There is no fitness score, clinical readiness assessment or automatic exercise/nutrition prescription. Alex sees the saved choices and notes beside his usual feedback form. Question and goal wording are stored as a snapshot so older conversations retain their meaning.

WhatsApp uses the existing contact settings and audience controls. A configured visible channel opens an editable generic greeting. Check-in answers, measurements and profile details are never added to the link; messages are not sent automatically or copied back into the app.

The optional small-wins collection recognises confirmed reflection, movement and preparation/wind-down records. Each category has a single stamp, so repeated taps do not multiply rewards. There are no leaderboards, streak penalties or rewards for weight change, eating less or exercise volume. Account → App preferences lets a client turn off small-win celebrations. Empty and unlogged days are not treated as failure.

## Evidence and design choices

Sources checked 5 December 2026. The wording, four-step structure and stamps are product choices informed by the following principles, not a clinically validated questionnaire or a proven engagement intervention.

| Source | Principle used | Limit |
| --- | --- | --- |
| [NICE NG183](https://www.nice.org.uk/guidance/ng183/chapter/Recommendations), recommendations 1.1.3–1.1.5 | Personal goals, planning, feedback, monitoring and social support; avoid harmful goals | Does not validate these particular questions or rewards |
| [NICE PH49](https://www.nice.org.uk/guidance/ph49/chapter/Recommendations), recommendations 7–8 | Review the person's experience, identify barriers and agree manageable actions/support | Choices are prompts for Alex's conversation, not automated coaching decisions |
| [NHS Every Mind Matters](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/be-active-for-your-mental-health/) | Enjoyable activity, achievable goals, noticing progress, rest and returning after a break | No guarantee of a health outcome or personalised target |
| [WHO physical-activity guidance](https://www.who.int/europe/publications/i/item/9789240014886) | Different forms of activity and small amounts of movement count | No generic volume target is added to a client's plan |
| [STEP UP randomised trial](https://pubmed.ncbi.nlm.nih.gov/31498375/) | Gamification can influence activity in a particular intervention | Results from that study cannot establish that these check-ins or stamps improve fitness; no such claim is made |

The canonical question catalogue and source notes live in src/checkin-guide.ts. Optional answers are not graded. Choosing a weekly focus does not rewrite the client's stored goal, published assignments or historical records.

## Persistence and access

Migration 27 adds nullable reflection data to existing check-ins, preserving old text entries. The server accepts known choice IDs, saves its own wording and rejects forged labels or unavailable goal-specific answers. One check-in remains allowed per Monday-based week. An unchanged visual submission can be retried after a dropped response without duplication; changed answers for a saved week require review. Existing client ownership, CSRF, active-coaching access, account deletion and encrypted backup controls continue to apply.

## Validation and deployment

- `npm test`: 550 passed, 2 skipped, 0 failed (552 tests). Includes canonical choices for all eight goals, ownership and active-coaching gates, exact retry/conflict behaviour, exports, deletion, backup, historical snapshots and quiet-preference persistence.
- `npm run check` and `npm run cloud:check`: JavaScript/TypeScript syntax and Worker types passed.
- Cloudflare SQLite runtime: 480 checks passed on a fresh workspace; 484 passed when upgrading the previous deployed 0.43.0 bundle and its saved data to schema 27. The final release bundle passed the 480-check runtime suite again after UI hardening.
- Real-browser suites: visual check-in, practice client, practice switch, client journey, coaching flow and small wins passed. Coverage includes eight goal variants, all four steps at 320/390/768/1280px, keyboard arrows/Enter, reduced motion, optional skips, goal changes, week/account draft isolation, double taps, failed-send recovery, lost-response exact retry, changed retry conflict, guide/contact outages, structured Alex feedback and old text history. WhatsApp was checked configured, hidden and unavailable; links never include answers.
- Independent review found and fixed a failed-send button lock and a stale radio selection when switching weeks/discarding a draft. All eight sequential DOM usability suites passed. Independent held-response browser probes confirm that delayed private content cannot replace the recovery screen after an account switch, and a dashboard belonging to a different account is refused. The final guard changes also passed 71 focused rendering/navigation tests and real admin navigation.
- Screenshots were reviewed for the mobile and desktop check-in and optional small-win collection. The release bundle and deployment dry run passed. Publication and live verification are recorded below.


## Published release

- Source commit: [686e7737b4b06b6b0024daec36d85c0f709e3b92](https://github.com/aliahmed7866/FormFire/commit/686e7737b4b06b6b0024daec36d85c0f709e3b92).
- Cloudflare Worker version: `0c38a3d8-08e0-4168-aa41-616ae9b2d536`.
- Deployment: `8396b3bd-e657-46ee-acfb-d276d20827d4`, 100% traffic, 5 December 2026 at 03:26:57 UTC (Europe/London).
- Uploaded and re-read production module: 2,864,090 bytes, SHA-256 `cb23dc32e29e4d6515f6237a88f63e227c4e23b2e2e96855df983396ac66769f`. This exactly matches the final locally tested bundle.
- Existing workspace/photo namespaces, origin settings and secret binding were inherited. No new service or paid resource was created.
- Live browser: [App & connection](https://formfire.uk/#/app) showed Version 0.44.0; pressing Check connection confirmed “Connected. Version 0.44.0.” Authenticated write and account-switch tests used isolated fictional workspaces, not production client records.

Alex can try the full journey from Clients → Practice client → Open as practice client, then Check-ins. A WhatsApp button appears only after an appropriate channel is configured and made visible through Contact settings. Saved coaching data is connected; WhatsApp remains an external chat handoff.
