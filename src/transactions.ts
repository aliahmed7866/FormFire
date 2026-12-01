import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
export const id = () => randomUUID();
// Cloudflare requires transactionSync; Node SQLite uses explicit BEGIN/COMMIT.
// Keep callbacks synchronous: awaiting network work here would outlive the transaction.
export function transaction(
  db: DatabaseSync & { transactionSync?: (fn: () => any) => any },
  fn: () => any,
) {
  if (db.transactionSync) return db.transactionSync(fn);
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
