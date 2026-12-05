-- Availability is independent of Portfolio/Business so reopening restores the site.
CREATE TABLE site_pause (
 id INTEGER PRIMARY KEY CHECK(id=1),
 mode TEXT NOT NULL DEFAULT 'open' CHECK(mode IN ('open','maintenance','break')),
 message TEXT NOT NULL DEFAULT '',
 return_on TEXT NOT NULL DEFAULT '',
 version INTEGER NOT NULL DEFAULT 1,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO site_pause(id) VALUES(1);
