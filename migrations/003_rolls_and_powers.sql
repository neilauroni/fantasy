-- Adds rolls, powers, and water. Purely additive: no existing table, column,
-- constraint, or row is changed, so the previous app version keeps working.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM schema_migrations
    WHERE version = '002_registered_memberships_and_sessions'
  ) THEN
    RAISE EXCEPTION 'Cannot migrate: 002_registered_memberships_and_sessions must be applied first';
  END IF;
END $$;

-- version is the optimistic lock for every roll and power write in a league.
CREATE TABLE IF NOT EXISTS league_powers (
  league_id INTEGER PRIMARY KEY REFERENCES leagues(id) ON DELETE CASCADE,
  version   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS team_powers (
  team_id    INTEGER PRIMARY KEY REFERENCES teams(id) ON DELETE CASCADE,
  rolls      INTEGER NOT NULL DEFAULT 1 CHECK (rolls >= 0),
  accrual_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  coaster    BOOLEAN NOT NULL DEFAULT FALSE,
  safe_until TIMESTAMPTZ NOT NULL DEFAULT 'epoch'
);

CREATE TABLE IF NOT EXISTS power_actions (
  id              SERIAL PRIMARY KEY,
  league_id       INTEGER NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  actor_team_id   INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  actor_player_id INTEGER REFERENCES players(id) ON DELETE SET NULL,
  target_team_id  INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  actor_name      TEXT NOT NULL,
  target_name     TEXT,
  power           TEXT NOT NULL CHECK (power IN ('point', 'attack', 'coaster', 'wheel', 'heist', 'comeback')),
  detail          JSONB NOT NULL,
  request_id      UUID NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS power_actions_player_request_unique
  ON power_actions (actor_player_id, request_id);
CREATE INDEX IF NOT EXISTS power_actions_league_idx ON power_actions (league_id, id DESC);

-- Points won or lost through powers. Team score = drink points + these.
CREATE TABLE IF NOT EXISTS point_adjustments (
  id        SERIAL PRIMARY KEY,
  action_id INTEGER NOT NULL REFERENCES power_actions(id) ON DELETE CASCADE,
  team_id   INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  points    INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS point_adjustments_team_idx ON point_adjustments (team_id);

CREATE TABLE IF NOT EXISTS water_logs (
  id         SERIAL PRIMARY KEY,
  player_id  INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  request_id UUID,
  timestamp  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS water_logs_player_request_unique
  ON water_logs (player_id, request_id) WHERE request_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS water_logs_player_time_idx ON water_logs (player_id, timestamp DESC, id DESC);

INSERT INTO schema_migrations (version) VALUES ('003_rolls_and_powers')
ON CONFLICT (version) DO NOTHING;

COMMIT;
