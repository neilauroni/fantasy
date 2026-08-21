BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM schema_migrations
    WHERE version = '001_backend_integrity'
  ) THEN
    RAISE EXCEPTION 'Cannot migrate: 001_backend_integrity must be applied first';
  END IF;

  IF EXISTS (
    SELECT 1 FROM schema_migrations
    WHERE version = '002_registered_memberships_and_sessions'
  ) THEN
    RAISE EXCEPTION 'Migration 002_registered_memberships_and_sessions has already been applied';
  END IF;

  IF EXISTS (SELECT 1 FROM players WHERE account_id IS NULL) THEN
    RAISE EXCEPTION 'Cannot migrate: players without registered accounts remain; run 002_preflight.sql';
  END IF;
END $$;

ALTER TABLE players DROP CONSTRAINT IF EXISTS players_account_id_fkey;
ALTER TABLE players ALTER COLUMN account_id SET NOT NULL;
ALTER TABLE players ADD CONSTRAINT players_account_id_fkey
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT;

-- Add these as nullable first so legacy rows can be backfilled deliberately.
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS manage_unlocked_until TIMESTAMPTZ;

-- created_at is the only trustworthy activity timestamp for legacy sessions.
-- Keep the backfill at least one day old so the first authenticated request
-- refreshes the browser cookie to the new 180-day lifetime as well.
UPDATE sessions
SET last_seen_at = LEAST(created_at, NOW() - INTERVAL '1 day')
WHERE last_seen_at IS NULL;

-- Preserve the previous fixed 30-day expiration for sessions that are already
-- expired. Sessions still valid under the old rule receive a fresh 180 days.
UPDATE sessions
SET expires_at = CASE
  WHEN created_at > NOW() - INTERVAL '30 days'
    THEN NOW() + INTERVAL '180 days'
  ELSE created_at + INTERVAL '30 days'
END
WHERE expires_at IS NULL;

ALTER TABLE sessions ALTER COLUMN last_seen_at SET DEFAULT NOW();
ALTER TABLE sessions ALTER COLUMN last_seen_at SET NOT NULL;
ALTER TABLE sessions ALTER COLUMN expires_at SET DEFAULT (NOW() + INTERVAL '180 days');
ALTER TABLE sessions ALTER COLUMN expires_at SET NOT NULL;

CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions (expires_at);

INSERT INTO schema_migrations (version)
VALUES ('002_registered_memberships_and_sessions');

COMMIT;
