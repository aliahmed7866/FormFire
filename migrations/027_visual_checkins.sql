-- Existing written check-ins stay unchanged. New visual choices keep a snapshot
-- of their focus, question wording and selected answers for future conversations.
ALTER TABLE checkins ADD COLUMN reflection TEXT;
