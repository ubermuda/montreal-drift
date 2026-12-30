-- NULL login is the original anonymous queue. Signed reports reserve issue=0
-- before contacting GitHub. Old publishers can only claim issue IS NULL, even
-- during a rollback. Never store an access token or a session cookie here.
ALTER TABLE feedback_outbox ADD COLUMN github_login TEXT
  CHECK (github_login IS NULL OR (length(github_login) BETWEEN 1 AND 39 AND issue IS NOT NULL));
