-- Run this once in your Neon database to create all tables

CREATE TABLE IF NOT EXISTS accounts (
  id          SERIAL PRIMARY KEY,
  username    TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leagues (
  id               SERIAL PRIMARY KEY,
  name             TEXT NOT NULL,
  invite_code      TEXT UNIQUE NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  next_happy_hour  TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS teams (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  league_id  INTEGER NOT NULL REFERENCES leagues(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS players (
  id           SERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  team_id      INTEGER REFERENCES teams(id),
  league_id    INTEGER REFERENCES leagues(id),
  phone_number TEXT NOT NULL DEFAULT '',
  account_id   INTEGER REFERENCES accounts(id)
);

CREATE TABLE IF NOT EXISTS drinks (
  id         SERIAL PRIMARY KEY,
  player_id  INTEGER NOT NULL REFERENCES players(id),
  drink_type TEXT NOT NULL,
  points     INTEGER NOT NULL,
  timestamp  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS events (
  id          SERIAL PRIMARY KEY,
  league_id   INTEGER NOT NULL REFERENCES leagues(id),
  started_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  duration_ms INTEGER NOT NULL,
  multiplier  NUMERIC NOT NULL DEFAULT 2
);

CREATE TABLE IF NOT EXISTS sessions (
  token      UUID PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id),
  player_id  INTEGER REFERENCES players(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
