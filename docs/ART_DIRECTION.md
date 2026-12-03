# FORM & FIRE illustration direction

The illustration family uses warm paper, sage, terracotta and small citrus accents. It should make food, movement and everyday life feel welcoming without competing with the next useful action.

- **Native and light:** the hero, service and lifestyle scenes are original vector artwork kept in `public/hero.svg` and `public/art-*.svg`. There are no remote image dependencies, raster texture filters or autoplay loops. Existing photographs and exercise demonstrations remain separate from this decorative family.
- **A shared hand:** soft painted-paper shapes, a few loose contour marks, irregular sparse print texture and clear recognisable objects. Food has warm colour; training keeps a calmer sage surface; dining and rest use more open paper. Keep text in HTML, not baked into the art.
- **Quiet layouts:** restrained rounded frames, shorter phone crops and 44-pixel illustration controls. Do not introduce artwork between a form label and its input or delay the primary action behind a large picture. Decorations must never carry the only version of information.
- **Accessibility:** meaningful image alternatives stay with each HTML image or scene wrapper. Inline decorative SVGs are hidden from assistive technology and cannot take focus. Lifestyle drawings remain still until Play drawing is chosen; reduced-motion settings keep them still. Enquiry illustrations support labelled choices and do not replace the labels.
- **Safe reuse:** run `npm run art` after editing the four lifestyle SVG files. The generated `lifestyleScene(key)` renderer gives each instance its own paint IDs, so repeated drawings do not accidentally use another scene's colours. Keep definitions and `url(#…)` references in the same SVG.
- **Honest subjects:** illustrations are not photographs of Alex or clients, evidence of results, or exercise technique instructions. Keep the existing brand mark; never modify a third-party sign-in logo to match this palette.

The November 2026 refinement retains the existing subject geometry and exercise guidance. The refreshed shapes, palette, texture, accents and frames are made directly in the project; no external stock licence or image-generation service is needed for these vector edits.

## Illustrated table refresh — 19 November 2026

The homepage now has a new still-life scene bringing a meal, herbs, spice bowl, star anise, weights and study notes together. `art-spices.svg`, `art-strength.svg` and `art-business.svg` share the same restrained palette and original SVG objects. Business studies has its own notebook and chart illustration. The arched hero, paper quote panel and individual coaching steps use the existing editable content. New drawings remain static, local and free of remote fonts or images. They are editorial illustrations, not depictions of Alex’s actual work or results.

At phone widths the hero stacks and its illustration has an explicit height. Cards stack, text wraps and controls retain accessible focus treatment. The owner’s copy sections and selected website mode also have clearer visual states.

## Signature character and typography — 3 December 2026

The fictional chef mascot extends the art family with expressive ink, subtle pencil marks and restrained gouache. It holds a whisk and a dumbbell to connect food, movement and ideas. Use the transparent WebP as a small editorial companion; keep it outside task forms and avoid claiming it depicts Alex. Fraunces headings and Manrope interface text are self-hosted, with licences retained. See `SIGNATURE_REFINEMENT_2026_12.md` for provenance and the generation brief.
