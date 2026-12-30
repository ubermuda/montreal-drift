-- Separate from any private feedback table. Never import older submissions.
CREATE TABLE IF NOT EXISTS feedback_outbox (
  id TEXT PRIMARY KEY NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  consent_version INTEGER NOT NULL CHECK (consent_version = 1),
  fingerprint TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL CHECK (length(CAST(body AS BLOB)) <= 49152),
  screenshot BLOB CHECK (screenshot IS NULL OR (typeof(screenshot) = 'blob' AND length(screenshot) <= 98304)),
  image_digest TEXT,
  lease TEXT,
  lease_until INTEGER,
  issue INTEGER,
  rejected INTEGER NOT NULL DEFAULT 0,
  CHECK ((screenshot IS NULL) = (image_digest IS NULL))
);
CREATE INDEX IF NOT EXISTS outbox_time ON feedback_outbox(created_at);
