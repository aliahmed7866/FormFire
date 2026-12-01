# Alex’s website and publishing studio

Version 0.27.1 • Guided website editor, appearance and homepage layout

For the full interactive manual, sign in through **Your space**, then open **How-to guide**. Search by task, open the numbered instructions and use the links to the relevant tools. Reading the guide never creates sample records or changes settings.

## Everyday use

Open **https://formfire.uk**. The www address and old workers.dev address redirect to this canonical site. Accounts, passwords, authenticator settings and database records are preserved, but browsers require a new sign-in because cookies are host-specific. Browser-only drafts and old home-screen installations do not migrate between origins: save drafts before moving and install the shortcut from formfire.uk.

Sign in through **Your space** with Alex’s owner account. On Cloudflare, enter the current authenticator code when prompted. The same **Your space** link and `#/portal` address serve both clients and Alex. The server-verified account role reveals the relevant tools after sign-in; there is no separate advertised admin entrance. Older owner bookmarks still open the matching authorised page and adopt the shared address. Public registration never creates an administrator.

On phones, **Sections** is the single workspace menu. The header’s **View website** opens the public pages, while **Help with this page** and **Sign out** remain in the compact utility row.

**Creations → Add a creation** is the home for Alex’s actual dishes, projects and behind-the-scenes work. Choose a photo, describe it for accessibility, add a title and story, choose a collection, and save a draft. The preview follows the editor. No invented work, client results or testimonials are seeded.

Save draft keeps the public version unchanged. Publish explicitly replaces the public snapshot and requires confirmation of permission to publish the photo, story and anyone featured. **View collection** opens the public gallery. If it is hidden in Website mode, the studio instead shows **Gallery settings**; your drafts and published snapshots are retained. The gallery supports category filters, featured work, display order, individual stories and shareable links. Unpublish removes the public entry and its photo access unless the same photo is used by another published creation. Archive also removes public access. Permanently removing an archived creation deletes its ten retained versions; remove its now-unused photo separately to free space.

### Choose what visitors see

In **Your website → Website mode**, choose Portfolio or Business. Set the gallery, dining and account creation switches, then choose **Apply to website**. Each mode remembers its own choices. Portfolio starts with its gallery enabled, coaching offers hidden, and dining and registration off. Business starts with all three switches enabled. Services must be published individually.

With registration closed, old sign-up links take visitors to sign-in. Existing accounts retain access and recovery. To collect guest dining enquiries, publish a dining service and enable dining in the active mode. On the cloud site, publish Business & policies first. Signed-out visitors can send a guest request in Portfolio or in Business with its registration switch off. Read **Requests → Guest dining enquiries** and use the reply link to open your email app. Remove finished enquiries as appropriate. Guest messages have no client account or confirmed booking.

### Make the website your own

Open **Your website → Website editor**. The welcome shows the current live mode and whether the saved draft differs from the published website. **Jump to a section** and **Find a setting** help you reach the right controls; try “headline”, “artwork”, “footer” or “button”. **Show everything** clears both filters. Hidden fields keep your edits.

1. Open **Colours, artwork and frames**. Choose Herb garden, Warm kitchen or Quiet studio, then choose the homepage and Meet Alex illustrations and their frame. The included art covers the table, spices, strength, business studies and dining. **Restore the original look** resets these appearance choices in the draft, keeping your words and section order.
2. Open **Homepage sections and order**. Tick the sections to show and use the arrows to change their order. Portfolio and Business have separate layouts. The hero always stays at the top. Unticking a section removes only its homepage appearance; its separate page remains available unless Website mode disables it. Gallery/dining sections still require their mode switches and published content.
3. Open a wording section. The headings correspond to the visitor pages below. Add only confirmed details about Alex’s life, work and qualifications.

| Editor section | Public wording |
| --- | --- |
| Navigation and buttons | Menu labels and main homepage buttons |
| Homepage details and footer | Eyebrows, service/about headings, mode-specific footer text and tagline |
| Business homepage and Business biography | Coaching welcome and Meet Alex story |
| Portfolio homepage and Portfolio biography | Portfolio welcome, food, training and business studies cards, separate Meet Alex story |
| Business homepage and coaching | Personal note, three coaching steps, Work with Alex introduction |
| Private dining | Mode-specific invitations, guest and account enquiry introductions |
| Contact and gallery | Both contact introductions and the homepage gallery heading |
| Your collection and Frequently asked questions | Gallery page headline, description, availability note and Business FAQs |

Choose **Preview homepage** to see your unsaved words, artwork, colours and layout. Switch between Portfolio and Business, then Phone and Wider screen. The preview uses published services/creations and the saved options for each mode. Its links and controls are disabled; previewing does not change the live mode or publish anything. Use **Review all wording** to read the complete text draft, including other pages.

**Save draft** keeps changes private. **Publish website** publishes the full draft for both modes, including appearance and section order. Check the active mode in a signed-out window. **Saved versions → Load into editor** lets you review any of the last ten saves before publishing again. Fields added since an older version keep their current saved draft when you load that version.

Use **Services** for package text and prices, **Creations** for individual projects and **Contact options** for contact addresses, visibility and reply notes. Use **Workspace care** for approved policy wording.

Edits use version checks. A stale tab receives a conflict and keeps its form; copy those changes before reloading. A failed request preserves entered text. New creation forms reuse a stable reference on retry, so a lost response does not silently create a duplicate. Navigating through a link or closing the tab warns about unsaved edits. Browser Back and a crashed tab are not a draft backup: save drafts deliberately. The app stores no studio drafts or recovery codes in local storage.

## Photos and the free budget

New cloud photos are stored in separate SQLite-backed Durable Objects, one small object per photo; the existing workspace keeps their metadata and enforces access. Existing inline photos remain readable without being moved. Local/Termux photos remain in SQLite. There is no R2, Images, third-party storage or paid upload integration. The browser accepts JPG/PNG/WebP up to 20 MiB, uses at most 2560 pixels on the longest edge without upscaling, and targets 600 KB with a hard 1 MB upload limit. JPEG encoding tries qualities 0.90, 0.86 and 0.82, retaining the highest-quality copy that fits before resizing further. Suitable small JPEGs without orientation/colour-profile metadata are preserved without re-encoding. Originals on the device are unchanged. Compression/resizing is not lossless, and exact output size depends on image detail. EXIF-oriented/profiled sources are rendered into pixels before metadata removal.

The API accepts bounded JPEG bytes only, checks structure and dimensions (at most 2560 pixels each side), removes APP metadata including EXIF/GPS/XMP and comments, and drops bytes after the image end. This is structural validation, not a full server-side pixel decoder. Files are served as `image/jpeg` with `nosniff`, same-origin resource policy and the existing CSP. Filenames are never used as paths. SVG, videos and arbitrary files are not upload formats.

Limits: **5,000 creations, 5,000 stored photos and 1 GB (1,000,000,000 bytes) of photos**. Duplicate photo bytes share storage. The usage meter includes unpublished photos and interrupted upload reservations. Retry the same photo to finish an interrupted upload, or remove its unused entry. The storage meter reads its limit from the API. Reaching an app or provider quota stops affected operations; it never upgrades the account. The account must remain on Workers Free. Existing account-wide free limits still apply.

Anonymous visitors and clients can fetch only photos referenced by published, unarchived work. Draft photos, owner APIs and history require an admin session. All photo responses are `no-store` so an unpublish takes effect on subsequent requests. Once someone has viewed or downloaded a public photo, unpublishing cannot erase their copy.

## Passwords and recovery

**Account security** is available to both clients and Alex. Changing a password and generating recovery codes require the current password. Admin security changes always also require the current TOTP code, including on the local test edition. Signing out other devices keeps the current session. A password change signs out every session.

Generate eight recovery codes and store them privately when first setting up an account. Codes are displayed once, are individually single-use, and have 128 random bits. Only SHA-256 hashes are stored. Regenerating codes invalidates the previous set. Recovery needs the account email, an unused code and a new password. Admin recovery additionally requires TOTP and does not bypass or replace the authenticator. Resetting the password revokes all sessions and pending email-reset tokens.

There is no connected email reset service. Codes must be saved in advance. An owner who loses both the password/codes or access to their authenticator needs a separately verified operator recovery; the app does not silently create an account or weaken MFA. Store the authenticator’s own recovery material securely too.

## Workspace care

**Workspace care → Business & policies** keeps the owner’s business/controller name, operating country, public support/privacy contacts, privacy notice, retention/deletion rules and service terms in the database. Save a private draft or preview it. Publishing requires all fields, an explicit owner-review confirmation, the current password and authenticator code. It updates the public notices. Cloud registration also requires Allow visitors to create accounts in the active Website mode. Existing users can still sign in while registration is closed. A new private draft does not replace published policies. Concurrent edits are rejected without discarding the form.

The owner supplies and reviews these facts and commitments. The app does not infer a jurisdiction from the domain, invent retention periods or certify legal compliance. Include health information, financial records, downloaded backups, external messaging and the service’s booking/cancellation terms where applicable.

**Workspace care → Deletion requests** shows requests clients submitted from Account. Review a live record preview, confirm the exact account identifier, acknowledge downloaded-backup handling and enter the current admin password/authenticator code. The server checks that a request exists and that the preview is still current before deleting eligible records in a transaction. It revokes access and stores a receipt without names, email addresses or record contents. Clients with invoices or payments are blocked pending a reviewed financial-retention process; a blocker is never marked complete. Completing deletion also clears temporary server backup downloads, so an in-progress download must be restarted. Downloaded backups and external WhatsApp conversations are separate; follow the published retention policy and keep a deletion log for future restores.

**Workspace care → Backups** prepares an encrypted, bounded snapshot of accounts, records, website settings and portfolio photos. The browser creates a random recovery key. Download the `.ffworkspace` archive, every numbered `.ffphotos` part and the separate `.recovery-key.txt` file, check that all saved, and keep the key in a password manager or a different secure location. Confirming all downloads clears temporary server archive parts. Closing without a saved key leaves an unfinished copy; the next visit offers an explicit discard of that temporary download before preparing a new one. This does not erase live records. Access expires after 24 hours; expired server parts are removed on the next backup action. There is no paid storage integration or automated off-site backup. A lost key cannot be recovered from the server. Do not close the window until both files are safe.

An archive download is not a restore drill. Run `node scripts/restore-workspace-backup.ts /private/backup.ffworkspace /private/backup.recovery-key.txt /private/new-restore-directory` from the repository to authenticate and restore into a new isolated directory; it never overwrites the running website. The destination must not already exist. Restored data excludes sessions, temporary reset credentials and old recovery codes. Generate new recovery codes after a reviewed recovery. Verify expected records, photos and access before depending on a backup. Follow the operations guide for the exact command and procedures. The existing local SQLite backup command remains separate and does not download Cloudflare data.

## Maintenance

The public test strip is removed from the cloud website. Local and fictional-demo installations still identify their environment. Feature availability remains honest in the relevant flow: email delivery and online checkout are not connected, account recovery uses previously saved codes, and Google sign-in needs its own configuration. Play Store signing, declarations, review and physical-device checks remain separate.

Routine publishing, website wording, built-in colours and illustrations, homepage section order, business details and policies, services, contact options, account security, eligible deletion requests and encrypted backup downloads require no source edits. Arbitrary page templates, custom CSS/scripts, dependency/security updates, new features, infrastructure recovery and any financial-retention deletion design still need maintenance. The editor offers bounded choices rather than executing owner-entered code.

Deployments preserve the `WORKSPACE` namespace, `alex-workspace` object name, existing credentials and secret bindings. Migrations are additive. Do not roll back by deleting tables; code rollback and data rollback are different operations. Test new operational workflows with disposable fictional records before applying them to real clients.

## Verification

Run `npm test`, `npm run cloud:check`, `npm run cloud:build`, `npm run test:cloud`, and `npm run test:studio` with the documented Playwright/Chromium environment. The studio tests use disposable fictional records and a plain green test image; no fixture is inserted into the live gallery. Node tests cover role checks, ownership, CSRF, origin, upload validation, metadata removal, public/draft visibility, concurrent edits, history, archive/removal and recovery-code replay/rotation. Workerd tests verify binary persistence and publishing across a process restart. Browser tests cover 320, 390, 768 and 1280-pixel layouts plus actual upload, preview, draft/publish and account-security journeys.

## Search pages and sharing

Publishing updates the visible app and initial HTML at `/`, `/about`, `/work`, `/creations`, `/faq` and `/contact`. The server reads published snapshots only. Direct links open the matching page after JavaScript loads, and the existing hash links remain supported. Website mode controls the sitemap and server responses as well as the interactive app. Portfolio excludes coaching and FAQs. Disabling the gallery removes its sitemap entry and makes `/creations` return 404. Hidden contact channels and private drafts never enter these documents.

Titles, descriptions, canonical links and WebPage structured data derive from the visible page. Published FAQs also have question-and-answer structured data. No ratings, qualifications, location or unconfirmed business details are invented. These changes make published information available to crawlers; they do not guarantee rankings, rich results or AI recommendations. Search services may retain older content until they revisit it.

Public reading works without JavaScript. Sign-in, forms, filters and the workspace need JavaScript. Photos stay governed by the gallery and publication access rules. `/robots.txt` and `/sitemap.xml` are generated from the active settings. Account pages remain outside the sitemap and carry noindex guidance.


### Photo capacity and recovery (0.28.0)

Photo packs contain at most eight images (under 16 MiB encrypted). They are encrypted on demand with the original recovery key; no second 1 GB photo copy is staged on the server. Snapshot references prevent photo deletion until finish, discard or expiry. New uploads after the snapshot are excluded consistently. Records retain the existing 64 MiB plaintext / 92 MiB encrypted core limits; those limits now exclude photo payloads.

Restore every part with the matching trusted release into a new directory:

```sh
chmod 600 /private/backup.recovery-key.txt
node scripts/restore-workspace-backup.ts /private/backup.ffworkspace /private/backup.recovery-key.txt /private/new-restore /private/backup-photos-*.ffphotos
```

Use only the parts belonging to that archive, in numbered order. The tool rejects missing, reordered, mixed or corrupted photo parts and removes failed restore output. The isolated restored SQLite database includes photo bytes and metadata; a live recovery remains a separately reviewed operator action. Older archives require their matching source release.

Cloudflare's published limits list 5 GB account-wide free SQLite Durable Object storage, but also describe a 1 GB per-object free cap. The app therefore keeps new photos outside the records object. The 1 GB app allowance is photo payload capacity, not a reservation of provider space: database overhead and other apps also consume the account's quota. No billing settings are changed.
