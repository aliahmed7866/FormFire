# Signature UI refinement — 3 December 2026

Version 0.36.0 introduces softer Fraunces display headings and Manrope interface text, served locally with SIL Open Font License files. The brand wordmark keeps its existing face. Controls, figures and working labels retain a readable sans serif. No remote font requests are needed.

The portfolio section now says “What’s cooking?” with an editable small label and introduction. Its shared renderer produces the same character and wording in server HTML, the running app and the private owner preview. Phone subject cards use small illustrations beside their text instead of several large image panels. Existing public section order, visibility controls and custom wording remain editable.

Migration 022 replaces only the exact former default “What I’m working on”, independently in the draft and published document. It increments the document version to reject stale editor saves, preserves unrelated fields and leaves saved history unchanged. Custom headings are retained. Missing headings use the new normal defaults.

The chef appears beside this introduction and in the owner overview, and is available as an optional hero/about illustration in the website editor. It is a fictional decorative character, not a portrait of Alex or evidence of exercise technique.

## Asset provenance

- `public/art-chef-mascot.webp`: newly generated illustration, rendered with the built-in image generator on 3 December 2026. Source PNG 1024×1536, web asset 640×960 with transparency, approximately 83 KB. Packaging resized and encoded the image as WebP; no stock art was used.
- Art brief: “A charming, clearly fictional adult male chef mascot, full body, holding an unmistakable balloon whisk upright in one hand and a single compact dumbbell in the other. Relaxed, welcoming pose, small friendly smile, white chef toque and off-white short-sleeve chef jacket, forest-green apron, charcoal trousers, simple trainers. Sophisticated editorial sketch art: expressive hand-drawn dark green ink contours, gently imperfect pencil details, sparse cross-hatching, restrained gouache washes, subtle paper-grain marks within the character. Warm contemporary independent cookbook aesthetic. Forest green, cream, sage, terracotta and a tiny citrus accent. Transparent background, no lettering, no real-person likeness.”
- Fraunces: https://github.com/google/fonts/tree/main/ofl/fraunces — upstream variable TrueType font losslessly packaged as WOFF2; copyright and licence in `public/fonts/fraunces-OFL.txt`.
- Manrope: https://github.com/google/fonts/tree/main/ofl/manrope — upstream variable TrueType font losslessly packaged as WOFF2; copyright and licence in `public/fonts/manrope-OFL.txt`.

The art is still and decorative; no added autoplay, animation or hover-only task controls. Navigation, persistence, access control and the 0.35.1 loading improvements remain connected.
