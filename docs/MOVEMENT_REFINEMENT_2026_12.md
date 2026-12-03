# Movement refinement 0.35.0 — 3 December 2026

The exercise library grows from 40 to 52 movement illustrations. The same guides are available in the administrator's exercise editor, workout builder and published client plans. This release uses the existing JavaScript application and Cloudflare Worker/SQLite Durable Object architecture.

## What changed

- Twelve distinct additions: kneeling press-up, seated cable row, seated dumbbell curl, seated knee extension, supported standing hip extension, side-lying leg raise, single-leg glute bridge, supine heel slide, seated march, supported mini squat, reverse clamshell and supported straight-leg raise.
- Every key pose can be selected directly. Next pose visits the complete sequence; position scrubbing, half/quarter speed, pause, keyboard access and reduced-motion stills remain available. Nothing plays automatically, and only one guide plays at a time.
- Dead bug, bird dog and slow mountain climber demonstrate both sides in a forward repeating sequence. They no longer reverse into a repeated-side boundary. Step-up separates lifting, placing and loading each foot; reverse lunge establishes rear-foot contact before lowering.
- Press-up variants retain their body line and fixed supports. Bridges finish without excess hip extension. Angular interpolation follows the intended short arc, and support contact and limb lengths are sampled through intermediate frames. Reverse fly includes an additional side setup illustration to make the hinge clear.
- Mobile controls use larger touch areas, readable cue text and wrapping pose labels. The new SVGs remain local, without video requests or animation dependencies.
- Each added exercise includes original setup, common mistakes, easier options, counting and source links. See [the source and movement review](exercise-motion-review-2026-12-03.md).

## Data and deployment

Migration 021 expands the allowed animation keys by copying every existing exercise field into a table with the wider constraint. It runs transactionally. The new `exercise-motion-expansion-v4` content pack inserts missing new IDs once; existing owner edits, deletions and ID collisions are preserved. Historical client snapshots are not rewritten. No new cloud resources or storage namespaces are created.

The public portfolio copy, homepage art, sections and Portfolio/Business settings are unchanged. The preceding 0.34.0 mobile release adjusted shared footer spacing and text size; its new illustrations were inside the signed-in client workspace.

## Verification

- Node tests cover fresh setup, v20 upgrade and restart, exact field preservation, deleted examples, immutable published snapshots, new-key publication, roles, ownership and CSRF.
- Geometry tests sample 101 positions for each original and added exercise, including fixed contacts, limb lengths, opposite-limb pairing, floor/step clearance and the explicitly documented projection used for hip rotation.
- `npm run test:motion` exercises all 52 guides in JSDOM: direct pose selection, full next-pose cycles, scrub, playback/pause, one active guide and reduced motion.
- The full client/admin DOM usability suite and Cloudflare workerd integration suite are included in the release checks.
- Browser review inspected rendered poses and controls at 320, 390 and 768 CSS pixels. All three widths had matching viewport/scroll widths. Long step labels, direct pose selection, quarter-speed playback and final step contact were inspected interactively.

These checks establish software behaviour and consistency with the cited movement references. They are not a qualified in-person technique assessment or a clinical validation of the artwork. Guides remain illustrative; Alex can attach a demonstration video and tailor the written instructions. Physical-device Safari testing was not performed in this environment.

## Repeatable checks

```sh
npm run check
npm test
npm run cloud:build
npm run test:cloud
npm run cloud:check
npm run test:usability
npm run test:motion
```

The DOM commands need jsdom, or `FF_JSDOM_MODULE` pointing to an external jsdom installation. The two Termux-specific supervisor/recording tests are skipped on this Linux environment.
