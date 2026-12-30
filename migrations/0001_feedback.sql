CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  type TEXT NOT NULL CHECK (type IN ('bug', 'model')),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  details TEXT NOT NULL CHECK (length(details) BETWEEN 1 AND 2400),
  location TEXT CHECK (length(location) BETWEEN 1 AND 200),
  site_id TEXT CHECK (length(site_id) BETWEEN 1 AND 180),
  x REAL, z REAL, heading REAL,
  CHECK ((x IS NULL AND z IS NULL AND heading IS NULL) OR
         (x IS NOT NULL AND z IS NOT NULL AND heading IS NOT NULL)),
  CHECK (type = 'bug' OR location IS NOT NULL OR site_id IS NOT NULL OR x IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS feedback_time ON feedback(created_at);
