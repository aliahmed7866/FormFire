# Exercise library: 60 movement guides

Open **Plan studio → Exercise library** from an administrator account. Search by name or equipment and combine it with a body-part filter. Cards show the exercise name and equipment first. Open **Movement & coaching cues** to inspect an exercise; opening another preview closes the previous one and pauses its animation.

Clients see the same guides alongside their assigned exercises in Plans and Today.

## Everyday controls

Use **Play movement / Pause movement**, **Next pose**, or **Larger view**. The written phase cue stays beside the illustration. There is no autoplay.

Open **More controls** for half- or quarter-speed playback, individual poses, the position slider, and optional movement-path and joint overlays. In Larger view, the pose buttons include thumbnails. Overlays start off so the body remains clear. Closing More controls keeps the visible movement playing. Closing its library preview, leaving the page, or opening another player stops playback.

Dragging the slider pauses the guide; starting playback continues from there. Close or Escape leaves the larger viewer and restores focus. Reduced-motion preferences keep manual pose controls available without animation. Playback speed is a viewing aid, not a prescribed tempo.

## Catalogue and coaching

The 60 built-in guides cover strength, balance, seated movement and mobility. The latest eight additions are cable triceps pressdown, band pull-apart, supported one-leg balance, sideways step, seated toe raise, wall calf stretch, kneeling hip-flexor stretch and seated ankle mobility. See the [movement review](exercise-motion-review-2026-12-04.md) for sources and drawing constraints.

Examples are labelled starter content. Alex can edit their cues, choose an illustration or add a demonstration-video link, then explicitly publish a client plan. Custom entries without a matching illustration retain written guidance and any attached video. These original SVG drawings are explanatory examples, not a personalised technique assessment.

## Plans and daily schedule

The plan reader uses one day selector with adjacent previous/next buttons. **All days** shows the complete plan; the selection is remembered in the page link. Shared guidance remains visible. Browsing days does not log activity or change the programme.

In the daily schedule, open **Change day** to see the week, or **Choose a date or time zone** for an exact date. Your workout and meal actions stay visible below the closed calendar.

## Source and updates

- `public/exercise-catalog.js`: original 24 definitions and catalogue assembly.
- `public/exercise-catalog-extra.js`: 16 additional movements.
- `public/exercise-catalog-expanded.js`: 12 seated, supported and floor variants.
- `public/exercise-catalog-functional.js`: 8 strength, balance and mobility variants.
- `public/exercise-motion.js` and `.css`: rendering, playback, viewer and controls.
- `src/exercise-catalog.ts`: stable validated keys and example exercise copy.

For an existing Termux installation on main, run `~/.local/bin/form-fire update`, then refresh the browser. Migrations preserve exercise rows and published plan snapshots. Release 0.39.0 changes presentation only; it adds no migration or content reseeding.
