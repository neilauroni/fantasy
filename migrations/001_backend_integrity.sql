BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM schema_migrations WHERE version = '001_backend_integrity') THEN
    RAISE EXCEPTION 'Migration 001_backend_integrity has already been applied';
  END IF;
END $$;

ALTER TABLE accounts ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE leagues ADD COLUMN IF NOT EXISTS owner_account_id INTEGER;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS pending_league_id INTEGER;

-- Existing reads treated the team's league as authoritative.
UPDATE players p
SET league_id = t.league_id
FROM teams t
WHERE p.team_id = t.id AND p.league_id IS DISTINCT FROM t.league_id;

-- Use the lowest account id with a persona in each league as the legacy owner.
-- Review this mapping after the preflight and change it manually when appropriate.
UPDATE leagues l
SET owner_account_id = (
  SELECT p.account_id
  FROM players p
  WHERE p.league_id = l.id AND p.account_id IS NOT NULL
  ORDER BY p.id
  LIMIT 1
)
WHERE l.owner_account_id IS NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM players WHERE league_id IS NULL) THEN
    RAISE EXCEPTION 'Cannot migrate: players without a league remain';
  END IF;
  IF EXISTS (SELECT 1 FROM leagues WHERE owner_account_id IS NULL) THEN
    RAISE EXCEPTION 'Cannot migrate: leagues without an owner remain';
  END IF;
  IF EXISTS (
    SELECT 1 FROM players WHERE account_id IS NOT NULL
    GROUP BY account_id, league_id HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Cannot migrate: duplicate account/league personas remain';
  END IF;
  IF EXISTS (
    SELECT 1 FROM accounts GROUP BY LOWER(BTRIM(username)) HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Cannot migrate: normalized username collisions remain';
  END IF;
  IF EXISTS (
    SELECT 1 FROM players GROUP BY league_id, LOWER(BTRIM(name)) HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Cannot migrate: normalized player-name collisions remain';
  END IF;
END $$;

ALTER TABLE accounts DROP CONSTRAINT IF EXISTS accounts_username_key;
CREATE UNIQUE INDEX IF NOT EXISTS accounts_username_normalized_unique
  ON accounts (LOWER(BTRIM(username)));

ALTER TABLE leagues ALTER COLUMN owner_account_id SET NOT NULL;
ALTER TABLE leagues DROP CONSTRAINT IF EXISTS leagues_owner_account_id_fkey;
ALTER TABLE leagues ADD CONSTRAINT leagues_owner_account_id_fkey
  FOREIGN KEY (owner_account_id) REFERENCES accounts(id) ON DELETE RESTRICT;

ALTER TABLE players ALTER COLUMN league_id SET NOT NULL;
ALTER TABLE teams DROP CONSTRAINT IF EXISTS teams_league_id_fkey;
ALTER TABLE teams ADD CONSTRAINT teams_league_id_fkey
  FOREIGN KEY (league_id) REFERENCES leagues(id) ON DELETE CASCADE;
ALTER TABLE teams ADD CONSTRAINT teams_id_league_unique UNIQUE (id, league_id);

ALTER TABLE players DROP CONSTRAINT IF EXISTS players_team_id_fkey;
ALTER TABLE players DROP CONSTRAINT IF EXISTS players_league_id_fkey;
ALTER TABLE players DROP CONSTRAINT IF EXISTS players_account_id_fkey;
ALTER TABLE players ADD CONSTRAINT players_league_id_fkey
  FOREIGN KEY (league_id) REFERENCES leagues(id) ON DELETE CASCADE;
ALTER TABLE players ADD CONSTRAINT players_team_league_fk
  FOREIGN KEY (team_id, league_id) REFERENCES teams(id, league_id);
ALTER TABLE players ADD CONSTRAINT players_account_id_fkey
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX players_name_per_league_unique
  ON players (league_id, LOWER(BTRIM(name)));
CREATE UNIQUE INDEX players_account_per_league_unique
  ON players (account_id, league_id) WHERE account_id IS NOT NULL;

ALTER TABLE events DROP CONSTRAINT IF EXISTS events_league_id_fkey;
ALTER TABLE events ADD CONSTRAINT events_league_id_fkey
  FOREIGN KEY (league_id) REFERENCES leagues(id) ON DELETE CASCADE;
ALTER TABLE events ADD CONSTRAINT events_duration_positive CHECK (duration_ms > 0);
ALTER TABLE events ADD CONSTRAINT events_multiplier_positive CHECK (multiplier > 0);

ALTER TABLE drinks ADD COLUMN IF NOT EXISTS base_points INTEGER;
ALTER TABLE drinks ADD COLUMN IF NOT EXISTS multiplier NUMERIC;
ALTER TABLE drinks ADD COLUMN IF NOT EXISTS event_id INTEGER;
ALTER TABLE drinks ADD COLUMN IF NOT EXISTS request_id UUID;
UPDATE drinks
SET base_points = CASE drink_type WHEN 'beer' THEN 1 WHEN 'wine' THEN 2 WHEN 'shot' THEN 3 END,
    multiplier = points::numeric / NULLIF(CASE drink_type WHEN 'beer' THEN 1 WHEN 'wine' THEN 2 WHEN 'shot' THEN 3 END, 0)
WHERE base_points IS NULL OR multiplier IS NULL;
ALTER TABLE drinks ALTER COLUMN base_points SET NOT NULL;
ALTER TABLE drinks ALTER COLUMN multiplier SET NOT NULL;
ALTER TABLE drinks ALTER COLUMN multiplier SET DEFAULT 1;
ALTER TABLE drinks DROP CONSTRAINT IF EXISTS drinks_player_id_fkey;
ALTER TABLE drinks ADD CONSTRAINT drinks_player_id_fkey
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE;
ALTER TABLE drinks ADD CONSTRAINT drinks_event_id_fkey
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL;
ALTER TABLE drinks ADD CONSTRAINT drinks_type_valid CHECK (drink_type IN ('beer', 'wine', 'shot'));
ALTER TABLE drinks ADD CONSTRAINT drinks_base_points_valid CHECK (base_points IN (1, 2, 3));
ALTER TABLE drinks ADD CONSTRAINT drinks_multiplier_positive CHECK (multiplier > 0);
ALTER TABLE drinks ADD CONSTRAINT drinks_points_valid
  CHECK (points > 0 AND points = (base_points * multiplier)::integer);
CREATE UNIQUE INDEX drinks_player_request_unique
  ON drinks (player_id, request_id) WHERE request_id IS NOT NULL;

ALTER TABLE sessions DROP CONSTRAINT IF EXISTS sessions_account_id_fkey;
ALTER TABLE sessions DROP CONSTRAINT IF EXISTS sessions_player_id_fkey;
ALTER TABLE sessions ADD CONSTRAINT sessions_account_id_fkey
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE;
ALTER TABLE sessions ADD CONSTRAINT sessions_player_id_fkey
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL;
ALTER TABLE sessions ADD CONSTRAINT sessions_pending_league_id_fkey
  FOREIGN KEY (pending_league_id) REFERENCES leagues(id) ON DELETE SET NULL;

ALTER TABLE accounts ADD CONSTRAINT accounts_username_length
  CHECK (char_length(BTRIM(username)) BETWEEN 3 AND 32);
ALTER TABLE leagues ADD CONSTRAINT leagues_name_length
  CHECK (char_length(BTRIM(name)) BETWEEN 1 AND 80);
ALTER TABLE leagues ADD CONSTRAINT leagues_invite_code_format
  CHECK (invite_code ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$');
ALTER TABLE teams ADD CONSTRAINT teams_name_length
  CHECK (char_length(BTRIM(name)) BETWEEN 1 AND 80);
ALTER TABLE players ADD CONSTRAINT players_name_length
  CHECK (char_length(BTRIM(name)) BETWEEN 1 AND 80);

CREATE INDEX IF NOT EXISTS teams_league_idx ON teams (league_id);
CREATE INDEX IF NOT EXISTS players_league_idx ON players (league_id);
CREATE INDEX IF NOT EXISTS players_team_idx ON players (team_id);
CREATE INDEX IF NOT EXISTS players_account_idx ON players (account_id);
CREATE INDEX IF NOT EXISTS drinks_player_time_idx ON drinks (player_id, timestamp DESC, id DESC);
CREATE INDEX IF NOT EXISTS events_league_time_idx ON events (league_id, started_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS sessions_account_idx ON sessions (account_id);
CREATE INDEX IF NOT EXISTS sessions_player_idx ON sessions (player_id);
CREATE INDEX IF NOT EXISTS sessions_created_idx ON sessions (created_at);

INSERT INTO schema_migrations (version) VALUES ('001_backend_integrity');
COMMIT;
