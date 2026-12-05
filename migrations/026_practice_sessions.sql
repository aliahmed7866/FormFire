-- A practice visit uses an ordinary client session. Its previous owner session
-- stays suspended until the visit ends, and neither raw cookie is stored here.
CREATE TABLE practice_sessions (
 client_session_id TEXT PRIMARY KEY REFERENCES sessions(id) ON DELETE CASCADE,
 parent_session_id TEXT NOT NULL UNIQUE,
 CHECK(client_session_id <> parent_session_id)
);

-- Keep the parent identifier when that session is revoked: otherwise its child
-- could lose the marker and continue as an unrelated client session. In the
-- other direction, every way of deleting a child must also close its parent.
CREATE TRIGGER practice_session_close_parent BEFORE DELETE ON sessions
BEGIN
 DELETE FROM sessions WHERE id = (
  SELECT parent_session_id FROM practice_sessions WHERE client_session_id=OLD.id
 );
END;
