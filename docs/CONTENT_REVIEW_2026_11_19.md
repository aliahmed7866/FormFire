# Food and training content review — 19 November 2026

This pass retains the Node/SQLite and Cloudflare Worker/Durable Object architecture. It adds versioned content guidance without a database migration, external runtime API, paid service or automatic changes to client records.

## Food data and recipe calculations

Downloaded the official CoFID 2021 workbook again and ran `scripts/validate-cofid.py`. The source SHA-256 remains `436e9445ef2adb2a75f3d7edd51302de3adad25385f9795fc94ba58bd030e97d`. All 2,767 food identities and 13,835 nutrient values match; zero mismatches. The 278 source trace values still map to zero and 1,292 missing fibre values remain unknown. This validates source agreement, not laboratory accuracy of a prepared meal.

The independent nutrition audit passed for 132 calculated recipes, 792 supported substitutions and 6,468 portion cases. Nutrients were not changed merely to make a 4/4/9 energy formula balance. Equal-weight substitutions remain explicitly different in nutrition.

All 46 foods used across those recipes and substitutions now have exact-food-ID notes covering preparation state, edible weight and relevant product checks. Recipe pages, cooking mode and the recipe editor show:

- whole-recipe quantities versus per-serving nutrition;
- raw/cooked/drained weight instructions, including canned beans, pasta, grains, fruit waste and measured oils;
- named ingredient allergens and unresolved product-label checks, including curry blends;
- which ingredients have missing nutrient data;
- suggested equipment, storage and reheating notes, with a shorter rice rule;
- source links, a dated check and the limits of that check.

Preparation filters and cards now say **prep / assembly**, rather than promising a meal is ready in that time. Overnight refrigeration and preparation of already-cooked ingredients are explicitly excluded. There is no invented raw-to-cooked conversion or tested final serving weight.

Unknown food IDs, catalogue foods outside the 46-note set and free-text recipes receive **needs ingredient review**. An empty allergen list does not establish safety. The three original free-text starter recipes remain labelled examples without invented macros. All 2,767 source foods remain available for nutrition calculations; the narrower 46-food review concerns preparation and allergen notes only.

Guidance is recalculated from the actual ingredients in substitution previews. New diary, meal-planner and assigned-plan snapshots retain their guidance. Historical snapshots are not rewritten and cannot gain a false review date. A saved recipe without notes is identified as such.

## Training

All 40 illustrated movements now include setup, a movement pattern, common technique errors, an easier option, counting guidance and breathing guidance. These are original coaching references; the general sources support technique principles, not certification of every drawing or personalised suitability. Alex must still review instruction and illustration alignment, load, range and the client's needs.

The 13 movements used in the two strength companions carry these details into all 24 strength sessions. Strength programme definitions advance to version 2; saved attempts keep their original snapshots. Sets, reps, recovery and effort prescriptions are unchanged. The 27 run/walk sessions were rechecked against the NHS schedule, including weeks 5 and 6. Thirty minutes running still does not claim a measured 5 km.

## Sources and scope

- [CoFID publication, workbook and user guide](https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid): food identities, state and nutrient values.
- [FSA cooking](https://www.food.gov.uk/safety-hygiene/cooking-your-food), [chilling](https://www.gov.uk/government/publications/how-to-chill-freeze-and-defrost-food-safely/how-to-chill-freeze-and-defrost-food-safely) and [rice](https://www.gov.uk/government/publications/home-food-fact-checker/home-food-fact-checker): general food handling, subject to stricter product instructions.
- [Allergen labelling](https://www.gov.uk/understanding-food-labelling/allergen-labelling): named allergens, label checks and distinction from free-from assurance.
- [NHS Couch to 5K](https://www.nhs.uk/better-health/get-active/get-running-with-couch-to-5k/couch-to-5k-running-plan/): interval schedule.
- [NHS strength exercises](https://www.nhs.uk/live-well/exercise/strength-exercises/) and [Mayo Clinic technique collection](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/strength-training/art-20046031): stable setup, controlled movement, breathing and gradual practice.
- [ACSM 2026 position stand](https://pubmed.ncbi.nlm.nih.gov/41843416/): general resistance-training principles; not validation of our exact templates.

## Verification

- Official workbook comparison: zero mismatches.
- Independent nutrition audit: zero issues.
- Full serial suite: 382 passed, 2 existing Termux/service-environment skips.
- Cloudflare local runtime suite: 237 checks passed, including access controls and restart persistence.
- Five additional content tests cover every supported recipe variant, ingredient coverage, allergy uncertainty, escaping, all 40 movements and snapshot preservation; included in the full count.
- Cloud bundle builds successfully. No schema or existing-data migration is required.
- The managed preview relay was unavailable (`No such file or directory`), so visual browser layout review was not completed. Automated DOM and HTTP checks are recorded separately below.

No recipe taste test, professional movement review, product-label certification or audit of private live recipes is claimed. No automatic calorie or macro target is introduced.

DOM/HTTP verification passed for recipe discovery, revised prep-time labels, rendered content notes, favourites, recipe-to-kitchen/substitution/group-planning routes, diary saves and lost-response retries, plus private client recipe access. Cloudflare type checking and all syntax checks passed. Browser visual verification remains outstanding because of the preview infrastructure failure.

## Live deployment

Deployed the tested build to the existing `form-fire` Cloudflare Worker on 19 November 2026. Version `6d49a591-695e-4e90-999d-baec8587b058` serves 100% of traffic at https://formfire.uk. Build SHA-256: `06676728198d7b75d1630752c3f37962584018ff5f4a41fcbef0df332b5e0af5`. The previous version was `3994c6ee-1101-478f-8b75-2b0db46cc43c`.

Live HTTP verification: all five changed frontend assets returned 200 and matched local hashes; `/api/session` returned 200; unauthenticated recipe and admin endpoints returned 401. The existing workspace namespace and secret binding were retained. No database migration, new resource, paid integration or plan upgrade was introduced. Authenticated production client content and visual layouts were not inspected.

Source implementation was initially committed locally as `3c7a5cc` on `feat/content-validation-enrichment`. The user explicitly authorised publication to the public `aliahmed7866/Form-Fire` repository after the initial automatic approval block. Remote publication includes the tested implementation and this deployment record. The deployed code checksum above is the reference for checking source and runtime parity.
