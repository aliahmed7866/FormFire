import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { id, transaction } from './transactions.ts';
import {
  cleanJpeg,
  mediaLimits,
  mediaUsage,
  PublishingError,
  saveMedia,
  deleteMedia,
} from './publishing.ts';
import { cleanupExpiredBackups } from './workspace-backup.ts';

export type PhotoStore = {
  put: (id: string, bytes: Uint8Array) => Promise<unknown>;
  get: (id: string) => Promise<Uint8Array | null>;
  remove: (id: string) => Promise<unknown>;
};
// Serialise photo mutations across the workspace's origin handlers, without
// blocking unrelated client requests or holding a database transaction over RPC.
const queues = new WeakMap<object, Promise<unknown>>();
function serial<T>(db: any, task: () => Promise<T>): Promise<T> {
  const prior = queues.get(db) || Promise.resolve();
  // One failed upload must not prevent the next queued photo from being processed.
  const next = prior.catch(() => {}).then(task);
  queues.set(db, next);
  void next
    .finally(() => {
      if (queues.get(db) === next) queues.delete(db);
    })
    .catch(() => {});
  return next;
}
export async function storePhoto(
  db: any,
  input: Uint8Array,
  actor: string,
  store: PhotoStore | undefined,
  authorise: () => void,
) {
  return serial(db, async () => {
    authorise();
    if (!store) return saveMedia(db, input, actor);
    const photo = cleanJpeg(input),
      sha = createHash('sha256').update(photo.bytes).digest('hex');
    const row = transaction(db, () => {
      const previous = db.prepare('SELECT * FROM portfolio_media WHERE sha256=?').get(sha);
      if (previous) {
        if (previous.state === 'deleting')
          throw new PublishingError('Finish removing this photo before uploading it again.', 409);
        return previous;
      }
      const usage = mediaUsage(db);
      if (usage.count >= mediaLimits.count || usage.bytes + photo.bytes.length > mediaLimits.total)
        throw new PublishingError(
          'Your photo space is full. Remove unused photos before uploading.',
          409,
        );
      const mid = id();
      // Reserve space before sending the bytes. Interrupted uploads still count
      // towards the allowance and can be found again by their content hash.
      db.prepare(
        "INSERT INTO portfolio_media(id,sha256,bytes,size,width,height,storage,state) VALUES(?,?,?,?,?,?,'external','pending')",
      ).run(mid, sha, Buffer.alloc(0), photo.bytes.length, photo.width, photo.height);
      return {
        id: mid,
        size: photo.bytes.length,
        width: photo.width,
        height: photo.height,
        state: 'pending',
      };
    });
    if (row.state !== 'ready') {
      // A failed/interrupted write leaves a counted reservation. Retrying the same
      // image completes it; the owner can also remove it. No untracked orphan bytes.
      await store.put(row.id, photo.bytes);
      // The owner may have signed out while the storage request was in flight.
      authorise();
      transaction(db, () => {
        db.prepare("UPDATE portfolio_media SET state='ready' WHERE id=?").run(row.id);
        db.prepare('INSERT INTO audit(id,actor_id,action,entity_id) VALUES(?,?,?,?)').run(
          id(),
          actor,
          'portfolio.upload',
          row.id,
        );
      });
    }
    return { id: row.id, size: row.size, width: row.width, height: row.height };
  });
}
export async function photoBytes(db: any, mid: string, store?: PhotoStore) {
  const row = db.prepare('SELECT * FROM portfolio_media WHERE id=?').get(mid);
  if (!row || row.state !== 'ready')
    throw new PublishingError(
      'Photo unavailable. Retry the upload or remove its unfinished entry.',
      409,
    );
  const bytes = row.storage === 'external' ? await store?.get(mid) : row.bytes;
  if (
    !bytes ||
    bytes.length !== row.size ||
    createHash('sha256').update(bytes).digest('hex') !== row.sha256
  )
    throw new PublishingError('Photo could not be read. Please try again.', 503);
  return Buffer.from(bytes);
}
export async function removePhoto(
  db: any,
  mid: string,
  actor: string,
  store: PhotoStore | undefined,
  authorise: () => void,
) {
  return serial(db, async () => {
    authorise();
    cleanupExpiredBackups(db);
    if (db.prepare('SELECT 1 FROM workspace_backup_media WHERE media_id=? LIMIT 1').get(mid))
      throw new PublishingError(
        'This photo is included in an unfinished backup. Finish or discard that backup before removing it.',
        409,
      );
    const row = db.prepare('SELECT * FROM portfolio_media WHERE id=?').get(mid);
    if (!row || row.storage === 'inline') return deleteMedia(db, mid, actor);
    const used = db
      .prepare(
        "SELECT id FROM portfolio_entries WHERE json_extract(draft,'$.media_id')=? OR json_extract(published,'$.media_id')=? UNION ALL SELECT id FROM content_versions WHERE json_extract(document,'$.media_id')=? LIMIT 1",
      )
      .get(mid, mid, mid);
    if (used)
      throw new PublishingError(
        'This photo is used by a creation or saved version. Remove that archived creation first.',
        409,
      );
    db.prepare("UPDATE portfolio_media SET state='deleting' WHERE id=?").run(mid);
    if (!store) throw new PublishingError('Photo storage is unavailable. Please retry.', 503);
    await store.remove(mid);
    // Already authorised and marked deleting: complete the durable removal even
    // if sign-out happens while its bytes are being deleted.
    return deleteMedia(db, mid, actor);
  });
}
