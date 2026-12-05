import { Buffer } from 'node:buffer';
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from 'node:crypto';
import { photoBytes, type PhotoStore } from './photo-storage.ts';
import { transaction } from './transactions.ts';

// Portable encrypted snapshots use only the shared synchronous SQLite interface.
// A snapshot is constructed atomically, one bounded plaintext page at a time.
// No SQL, key, filesystem path, or executable code is accepted from an archive.
export class BackupError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
export const backupLimits = Object.freeze({
  plaintext: 64 * 1024 * 1024,
  archive: 92 * 1024 * 1024,
  frame: 750 * 1024,
  page: 512 * 1024,
  chunks: 512,
  rows: 50000,
  ttl: 60 * 60 * 1000,
});
const FORMAT = 'FORMFIRE-WORKSPACE-V1';
const TABLES = [
  'account_requests',
  'assignments',
  'plan_publication_submissions',
  'audit',
  'catering_batches',
  'checkins',
  'client_followups',
  'contact_settings',
  'content_packs',
  'content_versions',
  'deletion_receipts',
  'exercises',
  'fitness_goal_history',
  'fitness_metrics',
  'food_diary',
  'google_identities',
  'habit_logs',
  'invoices',
  'movement_entries',
  'nutrition_targets',
  'payments',
  'plan_activity',
  'planned_meals',
  'planner_shopping',
  'portfolio_entries',
  'portfolio_media',
  'programme_sessions',
  'programme_template_copies',
  'recipe_adaptations',
  'recipe_favourites',
  'recipes',
  'replies',
  'request_events',
  'requests',
  'guest_dining',
  'site_modes',
  'site_pause',
  'services',
  'shopping_progress',
  'site_content',
  'templates',
  'users',
  'workspace_settings',
] as const;
export const backupExcludedTables = Object.freeze([
  'practice_sessions',
  'sessions',
  'tokens',
  'outbox',
  'google_transactions',
  'recovery_codes',
  'cloud_rates',
  'cloud_setup',
  'workspace_backups',
  'workspace_backup_chunks',
  'workspace_backup_media',
]);
type Db = {
  prepare: (query: string) => {
    get: (...args: any[]) => any;
    all: (...args: any[]) => any[];
    run: (...args: any[]) => any;
  };
  exec: (query: string) => void;
  transactionSync?: (fn: () => any) => any;
};
type SchemaTable = {
  name: string;
  columns: { name: string; type: string; notnull: number; pk: number }[];
};
type Schema = { version: number; tables: SchemaTable[]; fingerprint: string };
export type BackupFrame = {
  format: string;
  id: string;
  index: number;
  iv: string;
  data: string;
  tag: string;
};
function ensure(ok: any, message: string, status = 400): asserts ok {
  if (!ok) throw new BackupError(message, status);
}
function quote(value: string) {
  ensure(/^[a-z_][a-z0-9_]*$/i.test(value), 'Unsupported database schema.', 409);
  return '"' + value + '"';
}
function strictBase64(value: any, length?: number) {
  ensure(
    typeof value === 'string' &&
      value.length > 0 &&
      value.length <= backupLimits.frame &&
      /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value),
    'Invalid encrypted backup encoding.',
  );
  const bytes = Buffer.from(value, 'base64');
  ensure(
    bytes.toString('base64') === value && (length === undefined || bytes.length === length),
    'Invalid encrypted backup encoding.',
  );
  return bytes;
}
function keyBytes(key: any) {
  try {
    return strictBase64(key, 32);
  } catch {
    throw new BackupError('Use the original 32-byte backup recovery key.');
  }
}
function schema(db: Db): Schema {
  const actual = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all()
    .map((x) => x.name);
  const known = new Set<string>([...TABLES, ...backupExcludedTables, 'migrations']);
  ensure(
    actual.every((name) => known.has(name)),
    'This database contains a table the backup format does not support. Update the app before backing up.',
    409,
  );
  const tables = TABLES.filter((name) => actual.includes(name)).map((name) => ({
    name,
    columns: db
      .prepare('PRAGMA table_info(' + quote(name) + ')')
      .all()
      .map((c) => ({
        name: c.name,
        type: String(c.type).toUpperCase(),
        notnull: Number(c.notnull),
        pk: Number(c.pk),
      })),
  }));
  ensure(
    tables.some((t) => t.name === 'users'),
    'Workspace schema is missing.',
    409,
  );
  const versions = db
    .prepare('SELECT version FROM migrations ORDER BY version')
    .all()
    .map((x) => x.version);
  ensure(
    versions.length > 0 && versions.every((v, i) => v === i + 1),
    'Workspace migrations are incomplete.',
    409,
  );
  const version = versions.at(-1);
  return {
    version,
    tables,
    fingerprint: createHash('sha256').update(JSON.stringify({ version, tables })).digest('hex'),
  };
}
function serialValue(value: any): any {
  if (value instanceof Uint8Array || value instanceof ArrayBuffer) {
    const bytes = value instanceof ArrayBuffer ? Buffer.from(value) : Buffer.from(value);
    return { blob: bytes.toString('base64') };
  }
  ensure(
    value === null ||
      typeof value === 'string' ||
      (typeof value === 'number' &&
        Number.isFinite(value) &&
        (!Number.isInteger(value) || Number.isSafeInteger(value))),
    'Unsupported database value.',
    409,
  );
  return value;
}
function restoreValue(value: any, column: SchemaTable['columns'][number]) {
  if (value && typeof value === 'object') {
    ensure(
      column.type === 'BLOB' &&
        !Array.isArray(value) &&
        Object.keys(value).length === 1 &&
        Object.hasOwn(value, 'blob'),
      'Invalid backup binary value.',
    );
    if (value.blob === '') return Buffer.alloc(0);
    return strictBase64(value.blob);
  }
  ensure(
    value === null ||
      typeof value === 'string' ||
      (typeof value === 'number' &&
        Number.isFinite(value) &&
        (!Number.isInteger(value) || Number.isSafeInteger(value))),
    'Invalid backup value.',
  );
  ensure(column.type !== 'BLOB' || value === null, 'Invalid backup binary value.');
  return value;
}
function aad(id: string, index: number) {
  // Authenticate the archive and position too, so valid encrypted pages cannot
  // be swapped around or spliced into a different backup.
  return Buffer.from(FORMAT + '\n' + id + '\n' + index);
}
function encryptFrame(key: Buffer, id: string, index: number, plain: Buffer): BackupFrame {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(aad(id, index));
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  return {
    format: FORMAT,
    id,
    index,
    iv: iv.toString('base64'),
    data: encrypted.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
  };
}
function decryptFrame(frame: any, key: Buffer, id: string, index: number) {
  ensure(
    frame &&
      typeof frame === 'object' &&
      !Array.isArray(frame) &&
      Object.keys(frame).sort().join(',') === 'data,format,id,index,iv,tag',
    'Invalid encrypted backup frame.',
  );
  ensure(
    frame.format === FORMAT && frame.id === id && frame.index === index,
    'Backup frames are missing, reordered or from different archives.',
  );
  const iv = strictBase64(frame.iv, 12),
    tag = strictBase64(frame.tag, 16),
    ciphertext = strictBase64(frame.data);
  ensure(ciphertext.length <= backupLimits.page, 'Backup frame exceeds the size limit.');
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAAD(aad(id, index));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw new BackupError(
      'Backup authentication failed. Check the recovery key and archive integrity.',
    );
  }
}
function metadata(row: any) {
  return row
    ? {
        id: row.id,
        created_at: row.created_at,
        expires_at: row.expires_at,
        chunk_count: row.chunk_count,
        total_bytes: row.total_bytes,
        schema_version: row.schema_version,
        photo_parts: row.photo_parts || 0,
        filename: `form-fire-${new Date(row.created_at).toISOString().slice(0, 10)}-${row.id.slice(0, 8)}.ffworkspace`,
      }
    : null;
}
export function cleanupExpiredBackups(db: Db, now = Date.now()) {
  // Explicit child cleanup also works with interfaces whose FK setting differs.
  db.prepare(
    'DELETE FROM workspace_backup_media WHERE backup_id IN (SELECT id FROM workspace_backups WHERE expires_at<=?)',
  ).run(now);
  db.prepare(
    'DELETE FROM workspace_backup_chunks WHERE backup_id IN (SELECT id FROM workspace_backups WHERE expires_at<=?)',
  ).run(now);
  db.prepare('DELETE FROM workspace_backups WHERE expires_at<=?').run(now);
}
export function backupStatus(db: Db, id: string | undefined, ownerId: string) {
  cleanupExpiredBackups(db);
  const row = id
    ? db.prepare('SELECT * FROM workspace_backups WHERE id=? AND owner_id=?').get(id, ownerId)
    : db
        .prepare(
          'SELECT * FROM workspace_backups WHERE owner_id=? ORDER BY created_at DESC LIMIT 1',
        )
        .get(ownerId);
  if (id) ensure(row, 'This temporary backup is unavailable or expired.', 404);
  return metadata(row);
}
export function createWorkspaceBackup(
  db: Db,
  ownerId: string,
  recoveryKey: string,
  separateMedia = false,
) {
  const key = keyBytes(recoveryKey);
  try {
    return transaction(db as any, () => {
      cleanupExpiredBackups(db);
      ensure(
        db.prepare("SELECT id FROM users WHERE id=? AND role='admin'").get(ownerId),
        'Administrator access required.',
        403,
      );
      ensure(
        !db.prepare('SELECT id FROM workspace_backups LIMIT 1').get(),
        'A temporary backup already exists. Download or discard it before starting another, or wait for its displayed expiry.',
        409,
      );
      if (!separateMedia)
        ensure(
          !db.prepare("SELECT id FROM portfolio_media WHERE storage='external' LIMIT 1").get(),
          'Use a multipart photo backup for this workspace.',
          409,
        );
      if (separateMedia)
        ensure(
          !db.prepare("SELECT id FROM portfolio_media WHERE state<>'ready' LIMIT 1").get(),
          'Finish or remove unfinished photo uploads before backing up.',
          409,
        );
      const shape = schema(db),
        id = randomUUID(),
        created = Date.now(),
        counts: Record<string, number> = {};
      let rows = 0;
      for (const table of shape.tables) {
        counts[table.name] = Number(
          db.prepare('SELECT count(*) count FROM ' + quote(table.name)).get().count,
        );
        rows += counts[table.name];
      }
      ensure(
        rows <= backupLimits.rows,
        'This workspace exceeds the portable backup row limit. Ask the operator for a reviewed export.',
        413,
      );
      db.prepare(
        'INSERT INTO workspace_backups(id,owner_id,created_at,expires_at,chunk_count,total_bytes,schema_version) VALUES(?,?,?,?,0,0,?)',
      ).run(
        id,
        ownerId,
        created,
        created + (separateMedia ? 24 * backupLimits.ttl : backupLimits.ttl),
        shape.version,
      );
      if (separateMedia) {
        const photos = db
          .prepare('SELECT id,sha256,size FROM portfolio_media ORDER BY rowid')
          .all();
        photos.forEach((p, i) =>
          db
            .prepare(
              'INSERT INTO workspace_backup_media(backup_id,ordinal,media_id,sha256,size) VALUES(?,?,?,?,?)',
            )
            .run(id, i, p.id, p.sha256, p.size),
        );
        db.prepare('UPDATE workspace_backups SET photo_parts=? WHERE id=?').run(
          Math.ceil(photos.length / 8),
          id,
        );
      }
      const digest = createHash('sha256');
      let index = 0,
        plainBytes = 0,
        archiveBytes = 0;
      function storeFrame(payload: any, hash = true) {
        const plain = Buffer.from(JSON.stringify(payload));
        ensure(
          plain.length <= backupLimits.page,
          'A workspace record exceeds the backup page limit.',
          413,
        );
        plainBytes += plain.length;
        ensure(
          plainBytes <= backupLimits.plaintext && index < backupLimits.chunks,
          'This workspace exceeds the portable backup size limit.',
          413,
        );
        if (hash) digest.update(plain).update('\n');
        const frame = JSON.stringify(encryptFrame(key, id, index, plain));
        archiveBytes += Buffer.byteLength(frame) + 1;
        ensure(
          Buffer.byteLength(frame) <= backupLimits.frame && archiveBytes <= backupLimits.archive,
          'This workspace exceeds the encrypted backup size limit.',
          413,
        );
        db.prepare(
          'INSERT INTO workspace_backup_chunks(backup_id,chunk_index,frame) VALUES(?,?,?)',
        ).run(id, index++, frame);
      }
      storeFrame({
        kind: 'manifest',
        format: FORMAT,
        created_at: created,
        schema: shape,
        counts,
        excluded: backupExcludedTables,
        ...(separateMedia ? { separate_media: true } : {}),
      });
      for (const table of shape.tables) {
        let after = -1,
          page: any[][] = [],
          pageBytes = 0,
          seen = 0;
        const statement = db.prepare(
          'SELECT rowid AS __backup_rowid,' +
            (separateMedia && table.name === 'portfolio_media'
              ? table.columns
                  .map((c) => (c.name === 'bytes' ? "X'' AS bytes" : quote(c.name)))
                  .join(',')
              : '*') +
            ' FROM ' +
            quote(table.name) +
            ' WHERE rowid>? ORDER BY rowid LIMIT 1',
        );
        while (true) {
          const row = statement.get(after);
          if (!row) break;
          after = Number(row.__backup_rowid);
          const values = table.columns.map((c) => serialValue(row[c.name]));
          const size = Buffer.byteLength(JSON.stringify(values)) + 1;
          ensure(
            size + 128 <= backupLimits.page,
            'A workspace record exceeds the backup page limit.',
            413,
          );
          if (page.length && pageBytes + size + 128 > backupLimits.page) {
            storeFrame({ kind: 'rows', table: table.name, rows: page });
            page = [];
            pageBytes = 0;
          }
          page.push(values);
          pageBytes += size;
          seen++;
        }
        if (page.length) storeFrame({ kind: 'rows', table: table.name, rows: page });
        ensure(
          seen === counts[table.name],
          'The snapshot changed during export. Retry the backup.',
          409,
        );
      }
      storeFrame(
        { kind: 'end', frames: index + 1, rows, counts, digest: digest.digest('hex') },
        false,
      );
      db.prepare('UPDATE workspace_backups SET chunk_count=?,total_bytes=? WHERE id=?').run(
        index,
        archiveBytes,
        id,
      );
      return metadata(db.prepare('SELECT * FROM workspace_backups WHERE id=?').get(id));
    });
  } finally {
    key.fill(0);
  }
}
export function backupChunk(db: Db, id: string, index: number, ownerId: string): BackupFrame {
  const info = backupStatus(db, id, ownerId);
  ensure(
    info && Number.isSafeInteger(index) && index >= 0 && index < info.chunk_count,
    'Backup chunk not found.',
    404,
  );
  const row = db
    .prepare('SELECT frame FROM workspace_backup_chunks WHERE backup_id=? AND chunk_index=?')
    .get(id, index);
  ensure(row, 'Backup chunk not found.', 404);
  return JSON.parse(row.frame);
}
export function finishWorkspaceBackup(db: Db, id: string, ownerId: string) {
  return transaction(db as any, () => {
    backupStatus(db, id, ownerId);
    db.prepare('DELETE FROM workspace_backup_media WHERE backup_id=?').run(id);
    db.prepare('DELETE FROM workspace_backup_chunks WHERE backup_id=?').run(id);
    db.prepare('DELETE FROM workspace_backups WHERE id=? AND owner_id=?').run(id, ownerId);
    return {
      id,
      removed: true,
      message:
        'Temporary encrypted backup removed. Keep your downloaded archive and recovery key separately.',
    };
  });
}

// The caller must create a brand-new, isolated database using trusted migrations,
// then remove migration-created default rows before calling this. Every table
// except migrations must be empty. This function is never an HTTP/live restore.
// Iterable frames let a CLI restore large files without keeping the archive in RAM.
export function restoreWorkspaceBackup(
  db: Db,
  frames: Iterable<unknown>,
  recoveryKey: string,
  photos: Iterable<unknown> = [],
) {
  const key = keyBytes(recoveryKey);
  try {
    return transaction(db as any, () => {
      const target = schema(db),
        allTables = db
          .prepare(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name<>'migrations'",
          )
          .all();
      for (const table of allTables)
        ensure(
          Number(db.prepare('SELECT count(*) count FROM ' + quote(table.name)).get().count) === 0,
          'Restore requires a new empty isolated database. Existing records will not be overwritten.',
          409,
        );
      db.exec('PRAGMA defer_foreign_keys=ON');
      let expectedId = '',
        index = 0,
        bytes = 0,
        plainBytes = 0,
        manifest: any = null,
        ended = false,
        totalRows = 0;
      const counts: Record<string, number> = {},
        digest = createHash('sha256'),
        tables = new Map(target.tables.map((t) => [t.name, t]));
      for (const incoming of frames) {
        ensure(!ended && index < backupLimits.chunks, 'Backup has unexpected trailing frames.');
        const raw = typeof incoming === 'string' ? incoming : JSON.stringify(incoming);
        ensure(
          typeof raw === 'string' && Buffer.byteLength(raw) <= backupLimits.frame,
          'Backup frame exceeds the size limit.',
        );
        bytes += Buffer.byteLength(raw) + 1;
        ensure(bytes <= backupLimits.archive, 'Backup archive exceeds the size limit.');
        let frame: any;
        try {
          frame = JSON.parse(raw);
        } catch {
          throw new BackupError('Backup frame is not valid JSON.');
        }
        if (index === 0) {
          ensure(
            typeof frame.id === 'string' && /^[a-f0-9-]{36}$/.test(frame.id),
            'Invalid backup identifier.',
          );
          expectedId = frame.id;
        }
        const plain = decryptFrame(frame, key, expectedId, index);
        plainBytes += plain.length;
        ensure(plainBytes <= backupLimits.plaintext, 'Backup plaintext exceeds the size limit.');
        let data: any;
        try {
          data = JSON.parse(plain.toString('utf8'));
        } catch {
          throw new BackupError('Backup contents are not valid JSON.');
        }
        ensure(
          data && typeof data === 'object' && !Array.isArray(data),
          'Invalid backup contents.',
        );
        if (index === 0) {
          ensure(
            data.kind === 'manifest' &&
              data.format === FORMAT &&
              JSON.stringify(data.schema) === JSON.stringify(target),
            'Backup schema does not match this app version. Use the matching trusted source release.',
            409,
          );
          ensure(
            data.counts &&
              typeof data.counts === 'object' &&
              Object.keys(data.counts).sort().join(',') ===
                target.tables
                  .map((t) => t.name)
                  .sort()
                  .join(','),
            'Invalid backup table manifest.',
          );
          let expectedRows = 0;
          for (const table of target.tables) {
            const count = data.counts[table.name];
            ensure(Number.isSafeInteger(count) && count >= 0, 'Invalid backup row count.');
            expectedRows += count;
            counts[table.name] = 0;
          }
          ensure(expectedRows <= backupLimits.rows, 'Backup row limit exceeded.');
          manifest = data;
        } else if (data.kind === 'rows') {
          const table = tables.get(data.table);
          ensure(
            table && Array.isArray(data.rows) && data.rows.length > 0,
            'Invalid backup table.',
          );
          const statement = db.prepare(
            'INSERT INTO ' +
              quote(table.name) +
              ' (' +
              table.columns.map((c) => quote(c.name)).join(',') +
              ') VALUES (' +
              table.columns.map(() => '?').join(',') +
              ')',
          );
          for (const row of data.rows) {
            ensure(
              Array.isArray(row) && row.length === table.columns.length,
              'Invalid backup row.',
            );
            ensure(
              ++counts[table.name] <= manifest.counts[table.name] &&
                ++totalRows <= backupLimits.rows,
              'Backup row count exceeded.',
            );
            statement.run(...row.map((v, i) => restoreValue(v, table.columns[i])));
          }
        } else if (data.kind === 'end') {
          ensure(
            data.frames === index + 1 &&
              data.rows === totalRows &&
              JSON.stringify(data.counts) === JSON.stringify(manifest.counts) &&
              Object.keys(counts).every((name) => counts[name] === manifest.counts[name]),
            'Backup is incomplete.',
          );
          ensure(data.digest === digest.digest('hex'), 'Backup content digest does not match.');
          ended = true;
        } else throw new BackupError('Invalid backup record sequence.');
        if (!ended) digest.update(plain).update('\n');
        index++;
      }
      ensure(manifest && ended, 'Backup is incomplete; the authenticated end record is missing.');
      if (manifest.separate_media) restorePhotoParts(db, photos, key, expectedId);
      else ensure(photos[Symbol.iterator]().next().done, 'Unexpected photo archive.');
      ensure(
        !db.prepare('PRAGMA foreign_key_check').get(),
        'Backup contains invalid record references.',
      );
      ensure(
        db.prepare("SELECT id FROM users WHERE role='admin' LIMIT 1").get(),
        'Backup does not contain an administrator account.',
      );
      return {
        id: expectedId,
        schema_version: target.version,
        restored_rows: totalRows,
        tables: target.tables.length,
        excluded: [...backupExcludedTables],
        message:
          'Restored into an isolated database. Existing sessions, reset tokens and recovery codes were not restored. Generate new recovery codes before any reviewed deployment.',
      };
    });
  } finally {
    key.fill(0);
  }
}

// Photo packs are encrypted on demand. The snapshot pins immutable media IDs;
// deletion is blocked until finish/expiry, so no second 1 GB server copy is needed.
export async function backupPhotoPart(
  db: Db,
  id: string,
  part: number,
  ownerId: string,
  recoveryKey: string,
  store?: PhotoStore,
) {
  const info = backupStatus(db, id, ownerId);
  ensure(
    info && Number.isInteger(part) && part >= 1 && part <= info.photo_parts,
    'Photo backup part not found.',
    404,
  );
  const key = keyBytes(recoveryKey);
  try {
    decryptFrame(backupChunk(db, id, 0, ownerId), key, id, 0); // validate the original key
    const rows = db
      .prepare(
        'SELECT * FROM workspace_backup_media WHERE backup_id=? AND ordinal>=? AND ordinal<? ORDER BY ordinal',
      )
      .all(id, (part - 1) * 8, part * 8);
    const packId = id + '-photos-' + part,
      frames: BackupFrame[] = [],
      hash = createHash('sha256');
    function add(data: any, hashed = true) {
      const plain = Buffer.from(JSON.stringify(data));
      ensure(plain.length <= backupLimits.page, 'Photo backup page too large.', 413);
      if (hashed) hash.update(plain).update('\n');
      frames.push(encryptFrame(key, packId, frames.length, plain));
    }
    add({ kind: 'photos-start', part, parts: info.photo_parts, count: rows.length });
    for (const row of rows) {
      const bytes = await photoBytes(db, row.media_id, store);
      ensure(
        bytes.length === row.size &&
          createHash('sha256').update(bytes).digest('hex') === row.sha256,
        'A snapshot photo is unavailable. Please retry.',
        409,
      );
      for (let offset = 0; offset < bytes.length; offset += 256 * 1024)
        add({
          kind: 'photo',
          id: row.media_id,
          offset,
          bytes: bytes.subarray(offset, offset + 256 * 1024).toString('base64'),
        });
    }
    // A finish or expiry during RPC must not return a supposedly valid new pack.
    backupStatus(db, id, ownerId);
    add({ kind: 'photos-end', digest: hash.digest('hex') }, false);
    return {
      filename:
        info.filename.replace(/\.ffworkspace$/, '') +
        '-photos-' +
        String(part).padStart(4, '0') +
        '.ffphotos',
      frames,
    };
  } finally {
    key.fill(0);
  }
}
function restorePhotoParts(db: Db, frames: Iterable<unknown>, key: Buffer, workspaceId: string) {
  const expected = Number(db.prepare('SELECT count(*) n FROM portfolio_media').get().n),
    parts = Math.ceil(expected / 8),
    seen = new Set<string>();
  let part = 1,
    index = 0,
    packOpen = false,
    packCount = 0,
    declaredCount = 0,
    current = '',
    chunks: Buffer[] = [],
    size = 0,
    hash = createHash('sha256');
  function finishPhoto() {
    if (!current) return;
    const row = db.prepare('SELECT size,sha256 FROM portfolio_media WHERE id=?').get(current),
      bytes = Buffer.concat(chunks);
    ensure(
      row &&
        bytes.length === row.size &&
        createHash('sha256').update(bytes).digest('hex') === row.sha256,
      'Photo backup is missing bytes or has an invalid digest.',
    );
    db.prepare("UPDATE portfolio_media SET bytes=?,storage='inline',state='ready' WHERE id=?").run(
      bytes,
      current,
    );
    seen.add(current);
    packCount++;
    current = '';
    chunks = [];
    size = 0;
  }
  for (const incoming of frames) {
    const raw = typeof incoming === 'string' ? incoming : JSON.stringify(incoming);
    ensure(Buffer.byteLength(raw) <= backupLimits.frame, 'Photo frame is too large.');
    let frame: any;
    try {
      frame = JSON.parse(raw);
    } catch {
      throw new BackupError('Invalid photo frame.');
    }
    const plain = decryptFrame(frame, key, workspaceId + '-photos-' + part, index),
      data = JSON.parse(plain.toString());
    if (index === 0) {
      ensure(
        part <= parts &&
          data.kind === 'photos-start' &&
          data.part === part &&
          data.parts === parts &&
          data.count === Math.min(8, expected - seen.size),
        'Photo backup parts are missing or reordered.',
      );
      packOpen = true;
      declaredCount = data.count;
      packCount = 0;
      hash = createHash('sha256');
    } else if (data.kind === 'photo') {
      ensure(
        packOpen && typeof data.id === 'string' && Number.isInteger(data.offset),
        'Invalid photo record.',
      );
      if (data.id !== current) {
        finishPhoto();
        ensure(data.offset === 0 && !seen.has(data.id), 'Duplicate or incomplete photo.');
        current = data.id;
      }
      const bytes = strictBase64(data.bytes);
      ensure(
        bytes.length <= 256 * 1024 && data.offset === size,
        'Photo chunks are missing or reordered.',
      );
      size += bytes.length;
      ensure(size <= 1000000, 'Photo exceeds the supported size.');
      chunks.push(bytes);
    } else if (data.kind === 'photos-end') {
      finishPhoto();
      ensure(
        packOpen && packCount === declaredCount && data.digest === hash.digest('hex'),
        'Photo archive is incomplete.',
      );
      packOpen = false;
      part++;
      index = 0;
      continue;
    } else throw new BackupError('Unexpected photo archive record.');
    hash.update(plain).update('\n');
    index++;
  }
  ensure(
    !packOpen && part === parts + 1 && seen.size === expected,
    'Photo backup is incomplete. Supply every matching .ffphotos file in order.',
  );
}
