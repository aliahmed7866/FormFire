import { seedContent } from './seed.ts';
export { id, transaction } from './transactions.ts';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, chmodSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
export function openDb(dir: string) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  chmodSync(dir, 0o700);
  const path = resolve(dir, 'form-fire.sqlite');
  const db = new DatabaseSync(path);
  chmodSync(path, 0o600);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  for (const suffix of ['-wal', '-shm'])
    if (existsSync(path + suffix)) chmodSync(path + suffix, 0o600);
  db.exec('CREATE TABLE IF NOT EXISTS migrations (version INTEGER PRIMARY KEY)');
  // Record each migration in the same transaction as its schema change. A failed
  // startup can then retry safely without pretending a half-applied change finished.
  for (const [version, file] of [
    [1, '001_initial.sql'],
    [2, '002_plan_library.sql'],
    [3, '003_plan_activity.sql'],
    [4, '004_google_auth.sql'],
    [5, '005_exercise_motion.sql'],
    [6, '006_exercise_expansion.sql'],
    [7, '007_shopping_progress.sql'],
    [8, '008_nutrition.sql'],
    [9, '009_fitness_progress.sql'],
    [10, '010_everyday_rhythm.sql'],
    [11, '011_recipe_adaptations.sql'],
    [12, '012_movement_journal.sql'],
    [13, '013_contact_settings.sql'],
    [14, '014_training_programmes.sql'],
    [15, '015_publishing_studio.sql'],
    [16, '016_operations.sql'],
    [17, '017_site_modes.sql'],
    [18, '018_photo_capacity.sql'],
    [19, '019_guest_followup.sql'],
    [20, '020_plan_publications.sql'],
    [21, '021_exercise_motion_expansion.sql'],
    [22, '022_signature_copy.sql'],
    [23, '023_functional_exercise_motion.sql'],
    [24, '024_client_followups.sql'],
    [25, '025_site_pause.sql'],
    [26, '026_practice_sessions.sql'],
    [27, '027_visual_checkins.sql'],
  ] as const) {
    if (db.prepare('SELECT version FROM migrations WHERE version=?').get(version)) continue;
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(readFileSync(new URL('../migrations/' + file, import.meta.url), 'utf8'));
      db.prepare('INSERT INTO migrations VALUES(?)').run(version);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
  seedContent(db);
  return db;
}
