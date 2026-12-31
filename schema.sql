-- Canonical schema for a fresh Neon database.
-- Existing databases must apply the reviewed migrations in migrations/ through
-- 002_registered_memberships_and_sessions.sql instead of re-running this file.

CREATE TABLE IF NOT EXISTS accounts (
  id            SERIAL PRIMARY KEY,
  username      TEXT NOT NULL CHECK (char_length(BTRIM(username)) BETWEEN 3 AND 32),
  password_hash TEXT NOT NULL,
  is_admin      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS accounts_username_normalized_unique
  ON accounts (LOWER(BTRIM(username)));

CREATE TABLE IF NOT EXISTS leagues (
  id               SERIAL PRIMARY KEY,
  name             TEXT NOT NULL CHECK (char_length(BTRIM(name)) BETWEEN 1 AND 80),
  invite_code      TEXT UNIQUE NOT NULL CHECK (invite_code ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$'),
  owner_account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  next_happy_hour  TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS teams (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL CHECK (char_length(BTRIM(name)) BETWEEN 1 AND 80),
  league_id  INTEGER NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT teams_id_league_unique UNIQUE (id, league_id)
);

CREATE TABLE IF NOT EXISTS players (
  id           SERIAL PRIMARY KEY,
  name         TEXT NOT NULL CHECK (char_length(BTRIM(name)) BETWEEN 1 AND 80),
  team_id      INTEGER,
  league_id    INTEGER NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  phone_number TEXT NOT NULL DEFAULT '',
  account_id   INTEGER NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  CONSTRAINT players_team_league_fk
    FOREIGN KEY (team_id, league_id) REFERENCES teams(id, league_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS players_name_per_league_unique
  ON players (league_id, LOWER(BTRIM(name)));
CREATE UNIQUE INDEX IF NOT EXISTS players_account_per_league_unique
  ON players (account_id, league_id) WHERE account_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS events (
  id          SERIAL PRIMARY KEY,
  league_id   INTEGER NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  started_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  duration_ms INTEGER NOT NULL CHECK (duration_ms > 0),
  multiplier  NUMERIC NOT NULL DEFAULT 2 CHECK (multiplier > 0)
);

CREATE TABLE IF NOT EXISTS drinks (
  id          SERIAL PRIMARY KEY,
  player_id   INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  drink_type  TEXT NOT NULL CHECK (drink_type IN ('beer', 'wine', 'shot')),
  base_points INTEGER NOT NULL CHECK (base_points IN (1, 2, 3)),
  multiplier  NUMERIC NOT NULL DEFAULT 1 CHECK (multiplier > 0),
  points      INTEGER NOT NULL CHECK (points > 0 AND points = (base_points * multiplier)::integer),
  event_id    INTEGER REFERENCES events(id) ON DELETE SET NULL,
  request_id  UUID,
  timestamp   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS drinks_player_request_unique
  ON drinks (player_id, request_id) WHERE request_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS sessions (
  token                 UUID PRIMARY KEY,
  account_id            INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  player_id             INTEGER REFERENCES players(id) ON DELETE SET NULL,
  pending_league_id     INTEGER REFERENCES leagues(id) ON DELETE SET NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at            TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '180 days'),
  manage_unlocked_until TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS teams_league_idx ON teams (league_id);
CREATE INDEX IF NOT EXISTS players_league_idx ON players (league_id);
CREATE INDEX IF NOT EXISTS players_team_idx ON players (team_id);
CREATE INDEX IF NOT EXISTS players_account_idx ON players (account_id);
CREATE INDEX IF NOT EXISTS drinks_player_time_idx ON drinks (player_id, timestamp DESC, id DESC);
CREATE INDEX IF NOT EXISTS events_league_time_idx ON events (league_id, started_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS sessions_account_idx ON sessions (account_id);
CREATE INDEX IF NOT EXISTS sessions_player_idx ON sessions (player_id);
CREATE INDEX IF NOT EXISTS sessions_created_idx ON sessions (created_at);
CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions (expires_at);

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

CREATE TABLE IF NOT EXISTS cabo_tables (
  league_id  INTEGER PRIMARY KEY REFERENCES leagues(id) ON DELETE CASCADE,
  version    INTEGER NOT NULL DEFAULT 0,
  state      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS schema_migrations (
  version    TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
