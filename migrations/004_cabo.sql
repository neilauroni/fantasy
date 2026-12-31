-- Adds the Cabo side game: one live table per league. Purely additive: no
-- existing table, column, constraint, or row is changed.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version = '003_rolls_and_powers') THEN
    RAISE EXCEPTION 'Cannot migrate: 003_rolls_and_powers must be applied first';
  END IF;
END $$;

-- state holds the whole table, hidden cards included, so it must never be sent
-- to a browser. version is the optimistic lock for every move.
CREATE TABLE IF NOT EXISTS cabo_tables (
  league_id  INTEGER PRIMARY KEY REFERENCES leagues(id) ON DELETE CASCADE,
  version    INTEGER NOT NULL DEFAULT 0,
  state      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO schema_migrations (version) VALUES ('004_cabo')
ON CONFLICT (version) DO NOTHING;

COMMIT;
