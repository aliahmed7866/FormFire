CREATE TABLE workspace_settings (
 id INTEGER PRIMARY KEY CHECK(id=1),
 version INTEGER NOT NULL DEFAULT 0,
 draft TEXT NOT NULL DEFAULT '{}',
 published TEXT,
 published_at TEXT,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO workspace_settings(id) VALUES(1);
CREATE TABLE deletion_receipts (
 id TEXT PRIMARY KEY,
 counts TEXT NOT NULL,
 completed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE workspace_backups (
 id TEXT PRIMARY KEY,
 owner_id TEXT NOT NULL,
 created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL,
 chunk_count INTEGER NOT NULL,
 total_bytes INTEGER NOT NULL,
 schema_version INTEGER NOT NULL
);
CREATE TABLE workspace_backup_chunks (
 backup_id TEXT NOT NULL REFERENCES workspace_backups(id) ON DELETE CASCADE,
 chunk_index INTEGER NOT NULL,
 frame TEXT NOT NULL,
 PRIMARY KEY(backup_id,chunk_index)
);
