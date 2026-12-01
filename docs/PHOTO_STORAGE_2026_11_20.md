# Photo storage and compression — 20 November 2026

Release 0.28.0 raises the portfolio photo payload allowance to exactly 1 GB (1,000,000,000 bytes). Both unpublished and interrupted uploads count. Up to 5,000 photos/creations are accepted; a stored image is at most 1 MB and 2560 pixels on either side.

The browser keeps suitable small JPEGs without recompression, renders orientation/profile metadata into pixels when required, and uses JPEG quality 0.90–0.82 before reducing dimensions further. It targets 600 KB and accepts up to 1 MB rather than forcing every image below the old 300 KiB ceiling. There is no upscaling. Originals on the device remain unchanged. Re-encoding/resizing is not mathematically lossless. Metadata removal, draft privacy, explicit publication and server validation remain enforced.

New cloud photo payloads use individually named SQLite Durable Objects behind the workspace's authorisation checks. Existing inline photos remain unchanged. Metadata reservations and a ready/deleting state make retries and partial failures recoverable without ignoring quota. No R2, Images, subscription, payment method or paid service is enabled. The provider's shared free quotas still apply; the app allowance does not reserve provider space.

Backups snapshot records and immutable photo references atomically, then generate small encrypted photo packs on demand. Each pack has at most eight photos, authenticated ordering and contents, and fits below 16 MiB. The core archive does not duplicate all photo bytes. Snapshot photos are pinned against deletion for the backup's lifetime (24 hours, or explicit finish/discard). The restored isolated SQLite database contains the photo bytes. Missing, reordered, wrong-key and mixed archives fail closed.

Validation performed with fictional, disposable data:

- Exact 1 GB logical quota boundary and rejected overflow; duplicate handling; old inline image reads.
- Interrupted external writes, retry completion, session revocation, pending-photo and deletion protections.
- Nine-image, two-part encrypted backup roundtrip, corrupt/missing/reordered-part rejection and rollback.
- 1,000 one-megabyte metadata reservations (1 GB total) snapshot in less than 1 MiB, without allocating or staging 1 GB of image payload. This is a quota/snapshot test, not a production 1 GB upload.
- Real browser compression: 652-byte JPEG preserved exactly; a synthetic 3000 × 2000 detailed gradient becomes 2560 × 1707 at 66,587 bytes; EXIF orientation 6 produces the correct 30 × 40 output. The gradient result is not a compression ratio guarantee for photographs.
- 52 publishing layouts/journeys and 28 workspace-care layouts/journeys across 320–1440px; real browser archive, key and photo-part downloads restored through the offline CLI.
- 251 workerd application checks including external binary storage, private reads, backup authentication, protected deletion and persistence across runtime restart; 24 legacy inline-backup compatibility checks.
- Existing Node suite and migration assertions updated for SQL migration 018; syntax/type checks and deployment packaging.

The narrow-screen owner header now wraps if necessary, and the photo allowance stays together on its own line. Guides describe the new limits, compression and all recovery files. No production accounts, photos or publication content are created by testing.

Cloudflare documentation checked: https://developers.cloudflare.com/durable-objects/platform/limits/ and https://developers.cloudflare.com/durable-objects/platform/pricing/ . The limits page's free per-object language is inconsistent with its table; keeping each new photo in its own small object avoids depending on a larger per-object allowance.
