-- One row for each player, with the best run they sent.
CREATE TABLE players (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  plain TEXT NOT NULL UNIQUE,   -- the name as it is compared: no capitals, no spaces
  key TEXT NOT NULL UNIQUE,     -- the hash of the key that only their device has
  score INTEGER NOT NULL DEFAULT 0,
  marks TEXT NOT NULL DEFAULT '{}', -- what the end screen shows
  trace TEXT NOT NULL DEFAULT '[]', -- and the line of the run
  at INTEGER NOT NULL           -- when, in seconds
);
CREATE INDEX by_score ON players (score DESC, at);
