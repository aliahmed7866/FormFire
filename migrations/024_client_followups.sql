CREATE TABLE client_followups (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 due_on TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','done','cancelled')),
 version INTEGER NOT NULL DEFAULT 1,
 submission_key TEXT NOT NULL UNIQUE,
 submission_hash TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 completed_at TEXT
);
-- Keep one clear next step per client; completed steps stay in their private history.
CREATE UNIQUE INDEX client_followups_one_open ON client_followups(user_id) WHERE status='open';
CREATE INDEX client_followups_due ON client_followups(status,due_on,id);
