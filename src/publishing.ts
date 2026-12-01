import { designDefaults, designChoices, designInput } from './website-design.ts';
import { copySections, copyFields, sectionDefaults } from './website-copy.ts';
import type { DatabaseSync } from 'node:sqlite';
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { id, transaction } from './transactions.ts';

export class PublishingError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
function requireValue(value: unknown, message: string, status = 400): asserts value {
  if (!value) throw new PublishingError(message, status);
}
function text(value: unknown, label: string, max: number, required = true) {
  requireValue(typeof value === 'string', `${label} must be text.`);
  const s = value.trim();
  requireValue(
    s.length <= max && (!required || s.length > 0),
    `${label} ${required ? 'is required and ' : ''}must be at most ${max} characters.`,
  );
  return s;
}
function version(value: unknown) {
  requireValue(Number.isSafeInteger(value) && Number(value) >= 0, 'Reload before saving.');
  return value as number;
}
export const mediaLimits = Object.freeze({
  per_image: 1000000,
  total: 1000000000,
  count: 5000,
  dimension: 2560,
});
export const siteDefaults = Object.freeze({
  ...sectionDefaults,
  presentation: designDefaults,
  hero_first: 'Build strength.',
  hero_second: 'Eat brilliantly.',
  hero_description:
    'Training that fits your life. Food you’ll look forward to. Support from Alex, who knows what it’s like to start.',
  about_title: 'Your coach. Your chef. In your corner.',
  about_body:
    'I’m Alex, a chef and personal trainer. Bringing training and food together feels natural to me — there’s room for strength and a really good dinner in the same life.\n\nI’ve been on my own transformation journey. That’s why I want to start by listening to yours: where you are now, what you enjoy, and what you’d like to work towards.\n\nWe don’t need to have everything figured out on day one. Let’s find your next step.',
  portfolio_title: 'Made with a little fire.',
  portfolio_intro:
    'A place for the plates, projects and small details that make Alex’s work his own.',
  availability: 'Let’s talk about what you have in mind.',
  faqs: [
    {
      question: 'Do I need to be fit already?',
      answer: 'Come as you are. Tell Alex about your experience and what you’re working towards.',
    },
    {
      question: 'Can I get help with training and food?',
      answer:
        'Yes. Explore the combined coaching option, or choose support with training or meal planning.',
    },
    {
      question: 'How much does it cost?',
      answer:
        'Published prices appear on the service page. Otherwise, send an enquiry to agree the package, price and start date.',
    },
    {
      question: 'Does an enquiry confirm a booking?',
      answer:
        'An enquiry starts the conversation. Availability, a proposal and any payment requirements must be agreed before Alex confirms a booking.',
    },
    {
      question: 'How do we stay in touch?',
      answer:
        'Use WhatsApp when Alex has enabled it. Save requests and agreed next steps here; WhatsApp messages do not sync into this app.',
    },
  ],
});
export function siteContent(db: DatabaseSync, owner = false) {
  const row = db.prepare('SELECT * FROM site_content WHERE id=1').get() as any;
  return owner
    ? {
        sections: copySections,
        design_choices: designChoices,
        version: row.version,
        draft: { ...siteDefaults, ...JSON.parse(row.draft) },
        published: { ...siteDefaults, ...JSON.parse(row.published) },
        updated_at: row.updated_at,
      }
    : { ...siteDefaults, ...JSON.parse(row.published) };
}
function siteInput(b: any, previous: any) {
  requireValue(b && typeof b === 'object' && !Array.isArray(b), 'Enter the website copy.');
  const out: any = {};
  try {
    out.presentation = designInput(b.presentation, previous.presentation);
  } catch (error) {
    throw new PublishingError(error.message);
  }
  for (const { key, label, max } of copyFields) {
    // Clients opened before an update do not know the new fields.
    out[key] = Object.hasOwn(b, key) ? text(b[key], label, max) : previous[key];
  }
  for (const [key, max] of Object.entries({
    hero_first: 70,
    hero_second: 70,
    hero_description: 400,
    about_title: 150,
    about_body: 5000,
    portfolio_title: 100,
    portfolio_intro: 600,
    availability: 200,
  }))
    out[key] = text(b[key], key.replaceAll('_', ' '), max);
  requireValue(
    Array.isArray(b.faqs) && b.faqs.length > 0 && b.faqs.length <= 12,
    'Add between one and twelve questions.',
  );
  out.faqs = b.faqs.map((f: any) => ({
    question: text(f?.question, 'Question', 160),
    answer: text(f?.answer, 'Answer', 1200),
  }));
  return out;
}
function recordVersion(
  db: DatabaseSync,
  entity: string,
  v: number,
  document: unknown,
  actor: string,
  action: string,
) {
  db.prepare('INSERT INTO content_versions(id,entity_id,version,document) VALUES(?,?,?,?)').run(
    id(),
    entity,
    v,
    JSON.stringify(document),
  );
  db.prepare(
    'DELETE FROM content_versions WHERE entity_id=? AND version NOT IN (SELECT version FROM content_versions WHERE entity_id=? ORDER BY version DESC LIMIT 10)',
  ).run(entity, entity);
  db.prepare('INSERT INTO audit(id,actor_id,action,entity_id) VALUES(?,?,?,?)').run(
    id(),
    actor,
    action,
    entity,
  );
}
export function saveSite(db: DatabaseSync, b: any, actor: string) {
  const v = version(b.version);
  requireValue(['save', 'publish'].includes(b.action), 'Choose save or publish.');
  return transaction(db, () => {
    const old = siteContent(db, true) as any;
    requireValue(
      old.version === v,
      'The website changed in another tab. Your edits are still here; copy them before reloading.',
      409,
    );
    const doc = siteInput(b.document, old.draft),
      publish = b.action === 'publish';
    if (
      publish &&
      (copyFields.some(
        ({ key }) => !Object.hasOwn(b.document, key) && old.draft[key] !== old.published[key],
      ) ||
        (!Object.hasOwn(b.document, 'presentation') &&
          JSON.stringify(old.draft.presentation) !== JSON.stringify(old.published.presentation)))
    ) {
      throw new PublishingError('Reload the editor to review all sections before publishing.', 409);
    }
    const json = JSON.stringify(doc);
    db.prepare(
      'UPDATE site_content SET draft=?,published=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=1',
    ).run(json, publish ? json : JSON.stringify(old.published));
    recordVersion(db, 'website', v + 1, doc, actor, 'website.' + b.action);
    return siteContent(db, true);
  });
}
export function contentHistory(db: DatabaseSync, entity: string) {
  return db
    .prepare(
      'SELECT version,document,created_at FROM content_versions WHERE entity_id=? ORDER BY version DESC',
    )
    .all(entity)
    .map((r: any) => ({ ...r, document: JSON.parse(r.document) }));
}

// Only bounded JPEGs are accepted. Strip APP (including EXIF/GPS/XMP) and COM
// segments, validate frame/scan structure, and discard bytes after EOI.
// This does not claim to be a full JPEG pixel decoder; the browser re-encodes uploads.
export function cleanJpeg(input: Uint8Array) {
  const bytes = Buffer.from(input);
  requireValue(
    bytes.length <= mediaLimits.per_image,
    'This image is too large. Choose a smaller photo.',
    413,
  );
  requireValue(bytes.length > 20 && bytes[0] === 255 && bytes[1] === 216, 'Upload a JPEG photo.');
  let pos = 2,
    width = 0,
    height = 0,
    scans = 0,
    quant = false,
    huffman = false,
    ended = false;
  const parts = [bytes.subarray(0, 2)];
  while (pos < bytes.length) {
    const start = pos;
    requireValue(bytes[pos++] === 255, 'This JPEG is damaged.');
    while (bytes[pos] === 255) pos++;
    const marker = bytes[pos++];
    requireValue(
      marker !== undefined && marker !== 0 && marker !== 216 && !(marker >= 208 && marker <= 215),
      'This JPEG is damaged.',
    );
    if (marker === 217) {
      requireValue(scans > 0 && width > 0 && quant && huffman, 'This JPEG has no usable photo.');
      parts.push(Buffer.from([255, 217]));
      ended = true;
      break;
    }
    requireValue(pos + 2 <= bytes.length, 'This JPEG is incomplete.');
    const length = bytes.readUInt16BE(pos);
    requireValue(length >= 2 && pos + length <= bytes.length, 'This JPEG is incomplete.');
    const end = pos + length;
    if ([192, 194].includes(marker)) {
      requireValue(!width && length >= 11 && bytes[pos + 2] === 8, 'Unsupported JPEG frame.');
      height = bytes.readUInt16BE(pos + 3);
      width = bytes.readUInt16BE(pos + 5);
      const components = bytes[pos + 7];
      requireValue(
        [1, 3].includes(components) && length === 8 + 3 * components,
        'Use a standard RGB or greyscale JPEG.',
      );
      requireValue(
        width > 0 &&
          height > 0 &&
          width <= mediaLimits.dimension &&
          height <= mediaLimits.dimension,
        'Use a photo no larger than 2560 pixels on either side.',
      );
    } else if (marker >= 192 && marker <= 207 && ![196].includes(marker))
      throw new PublishingError('Use a standard or progressive JPEG.');
    if (marker === 219) quant = true;
    if (marker === 196) huffman = true;
    const metadata = (marker >= 224 && marker <= 239) || marker === 254;
    if (!metadata) parts.push(bytes.subarray(start, end));
    pos = end;
    if (marker === 218) {
      requireValue(width && quant && huffman, 'This JPEG scan is invalid.');
      scans++;
      const scanStart = pos;
      while (pos < bytes.length) {
        if (bytes[pos] !== 255) {
          pos++;
          continue;
        }
        let next = pos + 1;
        while (bytes[next] === 255) next++;
        const code = bytes[next];
        if (code === 0 || (code >= 208 && code <= 215)) {
          pos = next + 1;
          continue;
        }
        break;
      }
      requireValue(pos > scanStart, 'This JPEG scan is empty.');
      parts.push(bytes.subarray(scanStart, pos));
    }
  }
  requireValue(ended, 'This JPEG is incomplete.');
  return { bytes: Buffer.concat(parts), width, height };
}
export function mediaUsage(db: DatabaseSync) {
  const row = db
    .prepare('SELECT COUNT(*) count,COALESCE(SUM(size),0) bytes FROM portfolio_media')
    .get() as any;
  return { ...row, limits: mediaLimits };
}
export function saveMedia(db: DatabaseSync, input: Uint8Array, actor: string) {
  const photo = cleanJpeg(input),
    sha = createHash('sha256').update(photo.bytes).digest('hex');
  return transaction(db, () => {
    const previous = db
      .prepare('SELECT id,size,width,height FROM portfolio_media WHERE sha256=?')
      .get(sha);
    if (previous) return previous;
    const usage = mediaUsage(db);
    requireValue(
      usage.count < mediaLimits.count && usage.bytes + photo.bytes.length <= mediaLimits.total,
      'Your photo space is full. Remove unused photos in the studio before uploading.',
      409,
    );
    const mid = id();
    db.prepare(
      'INSERT INTO portfolio_media(id,sha256,bytes,size,width,height) VALUES(?,?,?,?,?,?)',
    ).run(mid, sha, photo.bytes, photo.bytes.length, photo.width, photo.height);
    db.prepare('INSERT INTO audit(id,actor_id,action,entity_id) VALUES(?,?,?,?)').run(
      id(),
      actor,
      'portfolio.upload',
      mid,
    );
    return { id: mid, size: photo.bytes.length, width: photo.width, height: photo.height };
  });
}
function entryInput(db: DatabaseSync, b: any) {
  requireValue(b && typeof b === 'object', 'Add your creation details.');
  const doc = {
    title: text(b.title, 'Title', 100),
    category: text(b.category, 'Category', 30),
    summary: text(b.summary, 'Short introduction', 280),
    story: text(b.story, 'Story', 5000, false),
    alt: text(b.alt, 'Image description', 300),
    media_id: text(b.media_id, 'Photo', 80),
    credit: text(b.credit, 'Photo credit', 200, false),
    featured: b.featured,
    position: b.position,
  };
  requireValue(
    ['Food', 'Private dining', 'Training', 'Business studies', 'Behind the scenes'].includes(
      doc.category,
    ),
    'Choose a category.',
  );
  requireValue(
    typeof doc.featured === 'boolean' &&
      Number.isInteger(doc.position) &&
      doc.position >= 0 &&
      doc.position <= 999,
    'Choose a valid feature setting and order.',
  );
  requireValue(
    db.prepare("SELECT id FROM portfolio_media WHERE id=? AND state='ready'").get(doc.media_id),
    'Choose an uploaded photo.',
  );
  return doc;
}
function entryRow(r: any) {
  return {
    ...r,
    draft: JSON.parse(r.draft),
    published: r.published ? JSON.parse(r.published) : null,
  };
}
export function portfolio(db: DatabaseSync, owner = false) {
  const rows = db
    .prepare('SELECT * FROM portfolio_entries ORDER BY updated_at DESC,id')
    .all() as any[];
  if (owner)
    return {
      entries: rows.map(entryRow),
      usage: mediaUsage(db),
      media: db
        .prepare(
          'SELECT id,size,width,height,created_at,state FROM portfolio_media ORDER BY created_at DESC,id',
        )
        .all(),
    };
  return rows
    .filter((r) => r.published && !r.archived)
    .map((r) => ({ id: r.id, ...JSON.parse(r.published) }))
    .sort(
      (a, b) =>
        Number(b.featured) - Number(a.featured) ||
        a.position - b.position ||
        a.title.localeCompare(b.title),
    );
}
export function saveCreation(db: DatabaseSync, b: any, actor: string, eid?: string) {
  const v = version(b.version);
  requireValue(
    ['save', 'publish', 'unpublish', 'archive'].includes(b.action),
    'Choose a valid publishing action.',
  );
  if (!eid && b.request_key !== undefined)
    requireValue(
      typeof b.request_key === 'string' &&
        /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(b.request_key),
      'Use a valid creation reference.',
    );
  return transaction(db, () => {
    const old = eid
      ? (db.prepare('SELECT * FROM portfolio_entries WHERE id=?').get(eid) as any)
      : null;
    requireValue(!eid || old, 'Creation not found.', 404);
    requireValue(
      v === (old?.version || 0),
      'This creation changed in another tab. Your edits are still here; copy them before reloading.',
      409,
    );
    requireValue(old || ['save', 'publish'].includes(b.action), 'Save a draft first.');
    const doc = ['unpublish', 'archive'].includes(b.action)
      ? JSON.parse(old.draft)
      : entryInput(db, b.document);
    if (b.action === 'publish')
      requireValue(
        b.rights_confirmed === true,
        'Confirm you can publish this photo, its story and anyone featured.',
      );
    const json = JSON.stringify(doc),
      published =
        b.action === 'publish'
          ? json
          : ['unpublish', 'archive'].includes(b.action)
            ? null
            : old?.published || null;
    const key = eid || b.request_key || id();
    if (!eid) {
      const duplicate = db.prepare('SELECT * FROM portfolio_entries WHERE id=?').get(key) as any;
      if (duplicate) {
        requireValue(
          duplicate.version === 1 && duplicate.draft === json && duplicate.published === published,
          'This creation reference already has a different saved record. Open your studio to review it.',
          409,
        );
        return entryRow(duplicate);
      }
    }
    if (old)
      db.prepare(
        'UPDATE portfolio_entries SET draft=?,published=?,archived=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?',
      ).run(json, published, b.action === 'archive' ? 1 : 0, key);
    else {
      requireValue(
        (db.prepare('SELECT COUNT(*) n FROM portfolio_entries').get() as any).n < 5000,
        'The studio holds 5,000 creations. Remove archived work before adding more.',
        409,
      );
      db.prepare('INSERT INTO portfolio_entries(id,draft,published) VALUES(?,?,?)').run(
        key,
        json,
        published,
      );
    }
    recordVersion(db, key, v + 1, doc, actor, 'portfolio.' + b.action);
    return entryRow(db.prepare('SELECT * FROM portfolio_entries WHERE id=?').get(key));
  });
}
export function readMedia(db: DatabaseSync, mid: string, owner = false) {
  const visible =
    owner ||
    db
      .prepare(
        "SELECT id FROM portfolio_entries WHERE archived=0 AND published IS NOT NULL AND json_extract(published,'$.media_id')=? LIMIT 1",
      )
      .get(mid);
  requireValue(visible, 'Photo not found.', 404);
  const row = db
    .prepare('SELECT bytes,width,height,storage,state FROM portfolio_media WHERE id=?')
    .get(mid) as any;
  requireValue(row && row.state === 'ready', 'Photo not found.', 404);
  return row;
}
export function deleteMedia(db: DatabaseSync, mid: string, actor: string) {
  return transaction(db, () => {
    const used = db
      .prepare(
        "SELECT id FROM portfolio_entries WHERE json_extract(draft,'$.media_id')=? OR json_extract(published,'$.media_id')=? UNION ALL SELECT id FROM content_versions WHERE json_extract(document,'$.media_id')=? LIMIT 1",
      )
      .get(mid, mid, mid);
    requireValue(
      !used,
      'This photo is used by a creation or one of its saved versions. Remove that archived creation first.',
      409,
    );
    const result = db.prepare('DELETE FROM portfolio_media WHERE id=?').run(mid);
    requireValue(result.changes, 'Photo not found.', 404);
    db.prepare('INSERT INTO audit(id,actor_id,action,entity_id) VALUES(?,?,?,?)').run(
      id(),
      actor,
      'portfolio.media-delete',
      mid,
    );
    return { ok: true };
  });
}
export function deleteCreation(db: DatabaseSync, eid: string, b: any, actor: string) {
  return transaction(db, () => {
    const old = db.prepare('SELECT * FROM portfolio_entries WHERE id=?').get(eid) as any;
    requireValue(old, 'Creation not found.', 404);
    requireValue(old.archived && !old.published, 'Archive the creation before removing it.', 409);
    requireValue(old.version === version(b.version), 'Reload before removing this creation.', 409);
    db.prepare('DELETE FROM content_versions WHERE entity_id=?').run(eid);
    db.prepare('DELETE FROM portfolio_entries WHERE id=?').run(eid);
    db.prepare('INSERT INTO audit(id,actor_id,action,entity_id) VALUES(?,?,?,?)').run(
      id(),
      actor,
      'portfolio.delete',
      eid,
    );
    return { ok: true };
  });
}
