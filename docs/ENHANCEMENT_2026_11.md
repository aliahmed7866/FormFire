# Mobile owner workspace correction — 19 November 2026

Version 0.27.1 responds to the supplied phone screenshot:

- Removed the repeated six-button publishing navigation. The existing Sections menu still contains every owner destination.
- Kept Help with this page and Sign out in a compact utility row, with comfortable touch targets.
- Replaced the redundant owner header links with View website while inside the workspace. Visitor/client navigation returns when leaving it.
- Shortened the Creations welcome, reduced heading scale and spacing, added a small included spice illustration, and kept one Add a creation action.
- Kept the three status cards in one balanced row. Hidden galleries offer Gallery settings instead of public links to unavailable pages.
- Updated the owner guide and walkthrough. No authentication rules, content records or mode preferences were changed.

See TESTING.md for verification and the remaining browser-layout limitation.

Live verification: `https://formfire.uk/` reports 0.27.1. App commit `dbc195fb661050ba98425f9377ab00f6eb4183c2` is deployed at 100% as Worker version `3994c6ee-1101-478f-8b75-2b0db46cc43c`, deployment `0be59dbe-cdb5-468a-b49e-8714b5fd4000`. All 54 index-referenced CSS/JavaScript files returned the correct MIME type and exact release bytes. Public routes, sitemap, 14 selected asset digests and signed-out owner-API rejection passed. Existing bindings/runtime matched, and the observed Business settings were retained; registration remained policy-gated. The signed-in mobile visual check remains unavailable.

Bundle SHA-256: `0ae7f4f4be244b803c9416cd54aac61e171a7a37e010d4bf157210aeedaa5780`.

---

# Guided website editor — 19 November 2026

Version 0.27 adds **Your website → Website editor**. It gives Alex searchable, collapsible settings, a visible live/draft status and three clear steps: change, preview, publish.

- Three complete colour palettes, five included illustration choices for homepage/biography, and two frame shapes.
- Separate Portfolio/Business homepage section visibility and order, with labelled up/down controls. Whole-page visibility and registration remain controlled by Website mode.
- Sixteen additional text fields for navigation, buttons, welcome labels, headings and footer content.
- Private homepage previews using unsaved choices, saved mode options and published services/creations. Phone and wider-screen choices do not alter live settings.
- Existing draft, publish, conflict checks and ten-version history cover appearance/layout too. Older editors cannot unknowingly publish unseen design changes.
- Shared public hero/layout helpers keep browser and initial HTML consistent. A hidden gallery no longer leaves a creation link on the Business biography page.
- Updated in-app help, publishing walkthrough, owner manual and deployment notes.

No new hosting, database, paid integration or migration was added. Built-in choices require no code; arbitrary templates, CSS and scripts remain developer work. See TESTING.md for results and the real-browser preview limitation.

Live release: `https://formfire.uk/`, app commit `88be769530349c7394728785463b4f50c33fe215`, Worker version `b3500ad4-2761-4520-8eab-8053943894a7`, deployment `af82f645-7de2-49db-80e3-020305baffd1` at 100%. Existing bindings and runtime settings matched before deployment; the Durable Object update was immediate. Bundle SHA-256: `8e292a86d6d53b282bbcffe96b0b6f8e89642f2ef6fc552017f3a64ca01d4965`.

Live health reports 0.27.0. Public pages, mode-aware sitemap, ten exact asset digests and signed-out rejection of owner APIs passed. Desktop homepage and biography artwork/navigation were checked visually; the biography had no horizontal overflow. The observed active mode was Business with gallery, dining and registration switches on, but registration remained closed because policies were not yet published. This release did not change those owner settings. No application console errors were observed; the browser extension emitted its own metadata errors.

---

# Visual and search enhancement — 19 November 2026

Version 0.26 keeps the existing client and owner journeys, SQLite data, free Cloudflare hosting and published copy controls.

## Visible changes

- Original SVG still-life hero with food, spices, herbs, weights and study notes.
- Separate spice, strength and business-study scenes with descriptive image alternatives.
- Warm paper and sage surfaces, arched hero, larger editorial typography, illustrated personal note and clearer coaching steps.
- Stacked phone layouts, reduced-motion support and clearer owner mode/editor states.

## Public content

The homepage, biography, services, creations, FAQs and contact pages return useful published HTML before JavaScript starts. Clean URLs and existing hash routes both work. Canonical links, descriptions, social metadata and structured data follow the visible page. The sitemap uses active mode settings. Hidden galleries, portfolio-only exclusions, private contact channels and drafts are tested. Static app shells and private views have noindex guidance. Noindex is search guidance, not access control; API authorisation remains enforced separately.

The same response is supplied to humans and crawlers. No bot detection, third-party trackers or remote fonts were added. Public documents use no-store and the existing Durable Object so a mode or publication change takes effect on the next request. This adds a database-backed read for those page loads. The architecture remains intended for the current small personal site.

## Validation and limits

See the latest entry in TESTING.md for exact results. Browser checks cover the public deployment. Real production owner actions require Alex’s sign-in; automated owner and client checks use isolated fictional accounts.

The requested Website Analyzer connector returned HTTP 403 and did not supply a completed report. No score or measured ranking uplift is claimed. Direct checks and Google’s public JavaScript SEO guidance informed the public-rendering work. Search engines decide indexing and may retain older content until recrawling.

Render is connected but no workspace has been selected. This release retains the existing Cloudflare deployment and does not create a second service, change DNS or add a paid plan. Business policies still require Alex’s reviewed publication before cloud onboarding or guest enquiries open. Email delivery and hosted payments remain unconnected.

## Live verification

Released to `https://formfire.uk` as 0.26.0. Public pages, initial HTML, sitemap, asset digests and private API rejection passed. The live site was in Portfolio mode with gallery enabled and dining/registration disabled at verification time; those are owner settings, not release defaults. Desktop homepage, subject illustrations and direct biography navigation were checked visually. The deployment runbook now explicitly synchronises the Durable Object code update with the edge release.
