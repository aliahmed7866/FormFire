import type { DatabaseSync } from 'node:sqlite';
import { digest } from './auth.ts';

// Revisions cover the words being edited; unrelated profile edits need not block a note.
export const notesRevision = (client: any) => digest(JSON.stringify([client.id, client.admin_notes || '']));
export const feedbackRevision = (checkin: any) => digest(JSON.stringify([
  checkin.id, checkin.week, checkin.progress, checkin.energy,
  checkin.notes, checkin.measurements, checkin.feedback || '',
  typeof checkin.reflection === 'string' ? JSON.parse(checkin.reflection) : checkin.reflection || null,
]));

export function workbenchSummary(db: DatabaseSync) {
  const website = db.prepare('SELECT draft,published FROM site_content WHERE id=1').get() as any;
  const policies = db.prepare('SELECT draft,published FROM workspace_settings WHERE id=1').get() as any;
  const pending = db.prepare('SELECT COUNT(*) count FROM portfolio_entries WHERE archived=0 AND (published IS NULL OR draft<>published)').get() as any;
  const creations = db.prepare('SELECT id,draft,updated_at FROM portfolio_entries WHERE archived=0 AND (published IS NULL OR draft<>published) ORDER BY updated_at,id LIMIT 8').all() as any[];
  const guests = db.prepare("SELECT COUNT(*) count FROM guest_dining WHERE status='new'").get() as any;
  const contacted = db.prepare("SELECT COUNT(*) count FROM guest_dining WHERE status='contacted'").get() as any;
  return {
    generated_at: new Date().toISOString(),
    guest_count: guests.count,
    guests: db.prepare("SELECT id,name,guests,created_at FROM guest_dining WHERE status='new' ORDER BY created_at,id LIMIT 8").all(),
    guest_contacted_count: contacted.count,
    website_draft: Boolean(website && website.draft !== website.published),
    policies_draft: Boolean(policies && policies.draft !== policies.published),
    creation_count: pending.count,
    creations: creations.map(entry => ({id: entry.id, title: JSON.parse(entry.draft).title || 'Untitled creation', updated_at: entry.updated_at})),
  };
}
