# Research-informed training and meal presets · 0.31.0

Reviewed 3 December 2026. Original FORM & FIRE templates use established guidance; the exact workouts and menus are not clinically validated, kitchen-tested or personalised prescriptions. No credentials or transformation claims have been added for Alex.

## What is connected

- Plan studio → Preset weeks: three seven-day menus, each with 28 editable meal slots. Preview portions, daily nutrition estimates and suitability before creating a review draft. Publication to an active client remains explicit.
- Everyday mix uses dairy, eggs, chicken, fish and pulses; Vegetarian variety uses dairy, eggs, tofu and pulses; Plant-based rhythm uses plant foods and flags fortified products, reliable B12 and other micronutrient planning. Pack labels and cross-contact still need checking.
- Recipe servings are numeric, separate from serving notes. They scale the saved recipe estimates, round once and appear in the published plan, daily view and preparation view. Legacy text-only servings stay unknown. Missing fibre is never filled with zero.
- Six new original, measured-ingredient recipes bring the calculated catalogue to 138. The six have reviewed vegan/vegetarian substitution methods, bringing supported style/protein variations to 828. Three older free-text starter recipes still have no invented nutrition.
- Five training companions: NHS-timed walk/run, home foundation, gym foundation, Short & steady two-day strength and Full-body builder three-day strength. New strength options have fit, equipment, estimated duration, rest days, practice-first progression and repeat/reduce guidance. Copying the three-day plan includes all three sessions.
- Nutrition diary and preset previews include source-linked food guidance. No calorie deficit, supplement purchase, automatic nutrition target, automatic load increase or client assignment is created.

## Evidence and implementation decisions

| Source reviewed | How it informed the app | Limits |
| --- | --- | --- |
| [ACSM 2026 official summary](https://acsm.org/resistance-training-guidelines-update-2026/) | Regular resistance work, major muscle groups across the week, manageable programming and individual adjustment. No mandatory failure, maximal testing or complex progression. | The institution’s summary was reviewed; the publisher’s full paper was not accessible in this run. Exact exercise combinations and stage lengths are original choices. |
| [NHS Couch to 5K](https://www.nhs.uk/better-health/get-active/get-running-with-couch-to-5k/couch-to-5k-running-plan/) | Keep the existing nine-stage, three-run schedule, rest days and 30-minute endpoint. | Distance depends on pace. Completion and freedom from injury are not guaranteed. |
| [UK Eatwell Guide](https://www.gov.uk/government/publications/the-eatwell-guide) | Varied foods and a flexible daily/weekly balance; include starchy foods, produce, protein foods, dairy or alternatives and some unsaturated fats. | Not an endorsement or proof that any preset meets every individual nutrient requirement. |
| [NHS fibre guidance](https://www.nhs.uk/live-well/eat-well/digestive-health/how-to-get-more-fibre-into-your-diet/) | Explain the 30 g adult reference and food variety. Increase gradually when usual intake is low. | Preset fibre totals can remain unknown because the official food table has missing entries. |
| [ISSN protein position stand](https://link.springer.com/article/10.1186/s12970-017-0177-8) | Explain the 1.4–2.0 g/kg/day reference for healthy exercising adults, whole-food options and optional supplements. | Sports-nutrition context, not a universal target or advice for kidney disease or prescribed diets. The paper discloses industry relationships; the app promotes no product. |
| [NHS vegan diet guidance](https://www.nhs.uk/live-well/eat-well/how-to-eat-a-balanced-diet/the-vegan-diet/) | Fortified alternatives and deliberate B12, calcium, vitamin D, iodine, selenium and omega-3 planning. | The app calculates five energy/macronutrient fields, not micronutrient sufficiency. |
| [FSA chilling guidance](https://www.gov.uk/government/publications/how-to-chill-freeze-and-defrost-food-safely/how-to-chill-freeze-and-defrost-food-safely) and [rice facts](https://www.gov.uk/government/publications/home-food-fact-checker/home-food-fact-checker) | Refrigerate cooked leftovers within 1–2 hours at 0–5°C; use within 48 hours or freeze. Rice cools ideally within one hour, is refrigerated up to 24 hours, and reheated only once. | Follow shorter product instructions. Seven-day menus do not imply seven-day refrigerated storage. |
| [UK CoFID 2021](https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid) | Exact food IDs, edible weights, named raw/cooked states, recipe yields and unrounded calculation inputs. | Typical source values are estimates; brands, cooking and serving division vary. No invented raw-to-cooked conversion. |

## Data and access protections

A one-time content pack inserts the six new recipes without overwriting existing edits. New meal copies use the current shared, active recipes. Private or archived items block copying; edited recipes are highlighted for dietary re-review. A recipe revision digest rejects a copy after its preview becomes stale. Idempotency is scoped to the owner and preset and makes lost-response retries safe. No clients are assigned during copying.

Publishing resolves immutable recipe snapshots, portions and daily estimates. Later library changes cannot rewrite those snapshots, prior diary entries or prior programme-session records. Existing recipe IDs, Durable Object namespaces, secrets and user data remain in place; no database migration is required.

The written shopping list remains an explicit coach-reviewed field. Changing numeric meal portions does not silently rewrite a handwritten shopping list; the owner guide calls out the quantity check before publication.

## Verification

The official workbook was downloaded again and compared with the bundled catalogue: 2,767 food entries, 13,835 nutrient values, zero differences. The source workbook SHA-256 remains `436e9445ef2adb2a75f3d7edd51302de3adad25385f9795fc94ba58bd030e97d`. Existing trace handling, missing fibre and duplicate-source-code disambiguation are retained.

Independent arithmetic checks cover 138 recipes, 828 variants and 6,762 portion cases. Integration tests cover all menu days, dietary tags, ingredient identities, stale previews, numeric portions, unknown totals, private/archived sources, repeat submissions, access controls, CSRF, snapshot stability and two-/three-day workout copying. The real HTTP/DOM journey covers preview → copy → portion edit → publish → client view, plus diary guidance. Cloudflare runtime checks cover the new endpoints and persistence. Browser checks inspect the actual rendered preset and client-plan fixtures at 320, 390 and 768 CSS pixels without page overflow.

No private production recipes or existing client health data were modified or audited. Food calculations and software tests do not establish laboratory accuracy, allergen clearance or clinical suitability.
