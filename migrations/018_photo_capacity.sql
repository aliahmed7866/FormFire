ALTER TABLE portfolio_media ADD COLUMN storage TEXT NOT NULL DEFAULT 'inline';
ALTER TABLE portfolio_media ADD COLUMN state TEXT NOT NULL DEFAULT 'ready';
ALTER TABLE workspace_backups ADD COLUMN photo_parts INTEGER NOT NULL DEFAULT 0;
CREATE TABLE workspace_backup_media (
 backup_id TEXT NOT NULL REFERENCES workspace_backups(id) ON DELETE CASCADE,
 ordinal INTEGER NOT NULL, media_id TEXT NOT NULL, sha256 TEXT NOT NULL, size INTEGER NOT NULL,
 PRIMARY KEY(backup_id,ordinal), UNIQUE(backup_id,media_id)
);
CREATE INDEX workspace_backup_media_photo ON workspace_backup_media(media_id);
