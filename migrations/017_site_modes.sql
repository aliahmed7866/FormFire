CREATE TABLE site_modes (
 id INTEGER PRIMARY KEY CHECK(id=1),
 active TEXT NOT NULL CHECK(active IN ('business','portfolio')),
 business TEXT NOT NULL,
 portfolio TEXT NOT NULL,
 version INTEGER NOT NULL DEFAULT 0
);
INSERT INTO site_modes(id,active,business,portfolio) VALUES
 (1,'business','{"gallery":true,"dining":true,"registration":true}','{"gallery":true,"dining":false,"registration":false}');

CREATE TABLE guest_dining (
 id TEXT PRIMARY KEY,
 name TEXT NOT NULL,
 email TEXT NOT NULL,
 occasion TEXT NOT NULL,
 guests INTEGER NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
