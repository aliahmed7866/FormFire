-- Preserve every existing enquiry as awaiting review. Closing is reversible.
ALTER TABLE guest_dining ADD COLUMN status TEXT NOT NULL DEFAULT 'new'
 CHECK(status IN ('new','contacted','closed'));
ALTER TABLE guest_dining ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE guest_dining ADD COLUMN updated_at TEXT;
CREATE INDEX guest_dining_status ON guest_dining(status,created_at,id);
