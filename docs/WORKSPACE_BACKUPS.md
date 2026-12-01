# Workspace backups and isolated recovery

The cloud app can create an encrypted, portable snapshot without buying storage or connecting another provider. **Your space → Workspace care → Backups** requires the current administrator password and authenticator code. A backup download is not proof of recovery; the isolated restore procedure below verifies a particular archive.

## Create and keep both files

1. Create a backup from Workspace care. The browser generates a fresh random 256-bit recovery key. The server uses it only for this export and does not store it.
2. Download the encrypted `.ffworkspace` archive and the separate recovery-key text file. Keep them in separate private locations. Anyone with both can read the workspace, including password hashes, administrator authenticator secrets and client records.
3. Confirm both files are saved. The app then removes its temporary encrypted copy. If the key is lost, that snapshot cannot be decrypted; discard it and create another while account access still works.
4. Apply the business's chosen backup retention and deletion procedure to every downloaded copy. Removing a client or a server-side temporary snapshot cannot remove files already downloaded to a device.

The temporary download expires after one hour. Expired chunks become inaccessible and are removed on the next backup API action; there is no background timer promising physical erasure exactly one hour later. A successful client deletion invalidates temporary backups, so an in-progress download may fail and need to be started again. No scheduler, paid bucket, email integration or automatic plan upgrade is added.

## What is preserved

The snapshot contains persistent accounts and password hashes, administrator authenticator secrets, client records, requests, plans, financial records, content, website/policy settings and portfolio photos. The snapshot is taken in one database transaction, so it does not combine rows from different moments.

Sessions, password-reset tokens, the local outbox, pending Google sign-ins and recovery codes are deliberately excluded. Existing recovery codes must not become valid again after a restore. Generate fresh codes and review account security before bringing a restored workspace back into use. Google identity mappings are preserved; provider credentials and Cloudflare secret bindings are not in the database archive and need their separate secure recovery plan.

Cloudflare namespace identity, domain routing and infrastructure configuration are also separate from this data archive. The local Termux `.ffbackup` format is different; this procedure uses the portable `.ffworkspace` file.

## Verify recovery into a new private directory

Use the trusted source release matching the archive's schema and Node 24 or later. Keep the original archive unchanged. The recovery-key file starts with `FORMFIRE-WORKSPACE-KEY-V1` and contains the original base64 key on its next line.

```sh
chmod 600 /absolute/private/path/recovery-key.txt
node scripts/restore-workspace-backup.ts \
  /absolute/private/path/archive.ffworkspace \
  /absolute/private/path/recovery-key.txt \
  /absolute/private/path/new-isolated-restore
```

The destination must not exist. The tool creates a private directory (700) and SQLite file (600), builds the schema from trusted checked-out migrations, validates/decrypts each bounded frame and restores it in a transaction. It checks SQLite integrity and record references. It refuses a wrong key, reordered/missing/modified frames, unknown tables, mismatched schemas and an existing destination. Failed restores remove only the new directory created by that invocation, including any SQLite sidecars.

A successful report identifies the isolated database and restored row count; it does **not** switch the live app to that database. Keep the restored plaintext database private. Review expected accounts, settings, requests and photos, then record the drill date and archive identifier in the owner's maintenance records. Delete the disposable restore copy when it is no longer required under the chosen retention policy.

Before any later operational recovery, reconcile deletion requests and activity since the archive was made. An old backup can restore information that was subsequently deleted. Revoke access after a suspected credential incident, regenerate recovery codes and deliberately restore infrastructure/secrets from their separate secure records. There is no public or administrator HTTP endpoint that overwrites the live workspace from an upload.

## Bounds and verification

- One active temporary snapshot per workspace; 50,000 rows maximum.
- At most 64 MiB of serialized plaintext and 92 MiB of encrypted archive, across at most 512 frames.
- Each plaintext page is at most 512 KiB; each encoded encrypted frame is at most 750 KiB. The API sends one frame at a time, and the restore tool reads bounded chunks.
- AES-256-GCM authenticates every frame using its archive identifier and sequence number. An encrypted schema/count manifest and authenticated final digest reject truncation, reordered content and mixed archives.
- Existing Free-plan database/request quotas still apply. Hitting a limit stops the operation; it does not buy more capacity. Temporary ciphertext occupies space in the existing database until removed.

Run `node --test tests/workspace-backup.test.ts` and `node cloudflare/backup-test.mjs`. The latter uses isolated workerd Durable Objects and fictional fixtures only, verifies cloud-to-Node and cloud-to-isolated-cloud restoration, and exports the full 30 MiB portfolio media budget. This is a portable archive restore drill, not a test of Cloudflare's separate point-in-time-recovery service or a live disaster recovery operation.

Runtime references: [Cloudflare Node crypto](https://developers.cloudflare.com/workers/runtime-apis/nodejs/crypto/) and [SQLite Durable Object transactions](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/).
