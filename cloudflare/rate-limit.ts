import { digest } from '../src/auth.ts';
import { transaction } from '../src/transactions.ts';

// Keep the existing table and hashed keys so redeploys retain active throttles.
export function createPersistentLimiter(db: any, clock = Date.now) {
  db.exec('CREATE TABLE IF NOT EXISTS cloud_rates(key TEXT PRIMARY KEY,count INTEGER NOT NULL,until INTEGER NOT NULL)');
  db.exec('CREATE INDEX IF NOT EXISTS cloud_rates_expiry ON cloud_rates(until)');
  let nextCleanup = 0;
  return (key: string, max: number) => transaction(db, () => {
    const now = clock(), hash = digest(key);
    if (now >= nextCleanup) {
      db.prepare('DELETE FROM cloud_rates WHERE until<=?').run(now);
      nextCleanup = now + 60000;
    }
    const row = db.prepare('SELECT count,until FROM cloud_rates WHERE key=?').get(hash);
    if (row && row.until > now) {
      // Rejected retries must not keep consuming the daily row-write allowance.
      if (row.count >= max) return false;
      db.prepare('UPDATE cloud_rates SET count=count+1 WHERE key=?').run(hash);
      return true;
    }
    if (!row && db.prepare('SELECT count(*) n FROM cloud_rates').get().n >= 10000) return false;
    db.prepare('INSERT OR REPLACE INTO cloud_rates(key,count,until) VALUES(?,?,?)').run(hash, 1, now + 900000);
    return true;
  });
}
