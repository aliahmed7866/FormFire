import { DurableObject } from 'cloudflare:workers';
import { cleanJpeg } from '../src/publishing.ts';
// One small object per immutable photo keeps photos out of the client database.
// Only authenticated workspace code holds this binding; there is no public route.
export class Photo extends DurableObject {
  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    ctx.storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS photo(id INTEGER PRIMARY KEY CHECK(id=1),bytes BLOB NOT NULL)',
    );
  }
  async put(bytes: Uint8Array) {
    const photo = cleanJpeg(bytes);
    this.ctx.storage.sql.exec('INSERT OR REPLACE INTO photo(id,bytes) VALUES(1,?)', photo.bytes);
  }
  async get() {
    const row = this.ctx.storage.sql
      .exec<{ bytes: ArrayBuffer }>('SELECT bytes FROM photo WHERE id=1')
      .toArray()[0];
    return row ? new Uint8Array(row.bytes) : null;
  }
  async remove() {
    await this.ctx.storage.deleteAll();
    this.ctx.storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS photo(id INTEGER PRIMARY KEY CHECK(id=1),bytes BLOB NOT NULL)',
    );
  }
}
