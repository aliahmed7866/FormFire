-- A lost response can be retried without creating another client plan version.
CREATE TABLE plan_publication_submissions (
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 submission_key TEXT NOT NULL,
 request_digest TEXT NOT NULL,
 assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(actor_id,submission_key)
);
