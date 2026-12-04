# Exercise movement review — 4 December 2026

Release 0.38.0 expands the built-in catalogue from 52 to 60 movements and adds a focused teaching view to every illustrated exercise. The additions fill gaps in upper-body, balance and ankle/mobility choices. They are available examples for the coach to select, not automatic changes to any client's programme.

## Research and movement constraints

The [ACSM 2026 resistance-training update](https://acsm.org/resistance-training-guidelines-update-2026/) supports making regular resistance training accessible, including bands and bodyweight. It does not establish that this particular catalogue or any individual animation is validated. Exercise-specific references below inform the selected variants and original written cues.

| Addition | Source consulted | What the illustration must show |
| --- | --- | --- |
| Cable triceps pressdown | [ACE triceps pushdowns](https://www.acefitness.org/resources/everyone/exercise-library/185/triceps-pushdowns/) | High cable connected to the handle; elbows extend while upper arms, trunk and feet remain steady. |
| Resistance band pull-apart | [BHF resistance-band exercises](https://www.bhf.org.uk/informationsupport/heart-matters-magazine/activity/resistance-bands) | Long arms open at shoulder height in the horizontal plane. The band remains attached to both hands. |
| Supported one-leg balance | [NHS balance exercises](https://www.nhs.uk/live-well/exercise/balance-exercises/) | Fingers supported on a wall, one foot raised, level hips and a steady standing leg. One side is explicitly shown. |
| Sideways step and return | [NHS sideways walking](https://www.nhs.uk/live-well/exercise/balance-exercises/) | Lift, plant and transfer weight before the trailing foot joins. Repeat in the other direction without crossing feet. |
| Seated toe raise | [Kingston and Richmond NHS home exercise programme](https://www.kingstonandrichmond.nhs.uk/patients-and-families/patient-leaflets/home-exercise-programme-falls-prevention) | Both heels stay grounded while the forefeet lift at the ankles. This is distinct from a heel/calf raise. |
| Wall calf stretch | [NHS flexibility exercises](https://www.nhs.uk/live-well/exercise/flexibility-exercises/) | Supported hands, bent front knee, long rear leg and grounded rear heel; a steady hold without bouncing. |
| Kneeling hip-flexor stretch | [ACE kneeling hip-flexor stretch](https://www.acefitness.org/resources/everyone/exercise-library/142/kneeling-hip-flexor-stretch/) | Padded rear knee, front foot beneath its knee, upright trunk and a small controlled stretch. |
| Seated ankle point and flex | [NHS sitting exercises](https://www.nhs.uk/live-well/exercise/sitting-exercises/) | Raised leg stays still while the foot points and flexes around the ankle. |

Source descriptions and photographs are not embedded. The artwork and explanatory text are original. Doses, clinical rehabilitation schedules and suggested added weights have not been imported. Alex still selects suitable exercises and writes the client's prescription.

## Projection and teaching decisions

- All 60 entries use the same articulated drawing and playback system. Existing movement keys and saved-plan references remain stable.
- The pull-apart uses explicit horizontal-plane foreshortening. The label says “Front view · depth shortened”; changing apparent arm length represents rotation in depth, not elbow flexion. These drawings are explanatory projections, not measurements of joint angles.
- Toe raises rotate the shoe about the grounded heel. The knee solution follows that ankle movement; it must not become a seated leg raise.
- The sideways step has nine landmarks and a closed loop. Tests check the supporting foot across transitions, not just endpoints.
- Balance and stretches retain identical body geometry throughout the hold. Only a separate breathing ring changes; the body must not pulse. The hold guide can be hidden.
- Movement paths are sampled from the same solved geometry as the figure. Each exercise tracks a relevant hip, shoulder, knee, foot, toe or hand. The optional joint guide follows that geometry.
- The larger native dialog provides an enlarged drawing, pose thumbnails, phase cues, manual seeking, next pose and slow playback. Closing or pressing Escape stops playback and restores focus. Navigation closes the viewer.
- Reduced-motion settings keep the illustrations still and retain manual pose/slider access. Playback speed is clearly described as a learning aid, not the prescribed exercise tempo.
- Custom entries without a matching illustration use a written-cues fallback rather than an unrelated animation. They can still use the existing demonstration-video field.

## Data and verification

Migration 23 expands the exercise animation constraint and copies every existing exercise field. It does not rewrite published-plan snapshots. The separately tracked content pack installs the eight examples once, preserves colliding owner-created IDs, and does not restore previously deleted examples on restart. Node now also applies the existing migration 22 so local and hosted schema versions match.

Validation covers all 60 catalogue keys; 101 samples per new movement for finite geometry, frame bounds, stable contacts and appropriate limb lengths; heel pivots; fixed cable elbows; horizontal pull-apart motion; step clearances; genuine holds; and the v22→v23 upgrade with owner edits and deleted examples. Existing pose-accuracy and expansion suites remain in place. DOM checks exercise all 60 players, including seeking, pose selection, playback, guides and reduced motion. Browser inspection covers all start/end poses and the enlarged viewer at mobile width with the app's actual styles.

The full application and Cloudflare suites additionally cover authentication, role boundaries, CSRF protection, persistence and backup round trips. These software and visual checks establish functionality and catch drawing errors; they do not constitute a professional assessment of an individual's technique.

## Release and live verification

Deployed to **https://formfire.uk/** on **4 December 2026 at 02:16:59 UTC** (London time) as release **0.38.0**.

- Source commit: `413c75c74fdfe39c2bc3080bf65924a0df8a6fee`; its tree exactly matches the tested checkout.
- Worker version: `8137c163-5998-496d-a25d-69551bae926a`, serving 100% of traffic under deployment `b9bf1953-d264-4844-b39c-46d515cb0d2d`.
- Worker SHA-256: `146b38bb189472472b97ca7ca6b234eaa4e52f389775538fedb2174eccc2b429` (2,713,512 bytes). Downloading the deployed module through Cloudflare reproduced the tested build's checksum.
- Preserved both existing Durable Object namespaces, all five bindings, the compatibility date and runtime flag. The release adds no service or subscription.
- Final validation: 477 application tests passed, two optional checks skipped; 353 Cloudflare checks passed; all 60 motion players passed DOM checks. Syntax and Cloudflare type checks passed; the backup suite passed 24 round-trip checks.
- The live browser rendered version 0.38.0 and its connection check returned “Connected. Version 0.38.0.” Anonymous access to the admin dashboard API returned the sign-in-required message.
- Direct non-browser HTTP probes received edge 403 responses, so no live asset-by-asset HTTP equality claim is made. The complete deployed module checksum was verified instead. Authenticated client/admin write journeys used disposable test data, not the live workspace.

The eight additions remain labelled example exercises in the coach's library. The coach can edit and assign them through the connected plan tools; this release does not automatically assign them to clients or add third-party exercise videos.
