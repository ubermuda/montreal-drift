-- No payloads, IPs or player identifiers in the publisher heartbeat.
CREATE TABLE IF NOT EXISTS feedback_health (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  completed_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS outbox_pending ON feedback_outbox(created_at)
  WHERE issue IS NULL AND rejected=0;
