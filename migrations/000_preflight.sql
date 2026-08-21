-- Read-only preflight for migrations/001_backend_integrity.sql.
-- Every query below must return zero rows before applying the migration.

-- Players whose league cannot be determined.
SELECT p.id, p.name, p.team_id, p.league_id
FROM players p
LEFT JOIN teams t ON t.id = p.team_id
WHERE COALESCE(t.league_id, p.league_id) IS NULL;

-- Duplicate personas owned by one account in one effective league.
SELECT p.account_id, COALESCE(t.league_id, p.league_id) AS league_id,
       ARRAY_AGG(p.id ORDER BY p.id) AS player_ids
FROM players p
LEFT JOIN teams t ON t.id = p.team_id
WHERE p.account_id IS NOT NULL
GROUP BY p.account_id, COALESCE(t.league_id, p.league_id)
HAVING COUNT(*) > 1;

-- Case-insensitive username collisions.
SELECT LOWER(BTRIM(username)) AS normalized_username, ARRAY_AGG(id ORDER BY id) AS account_ids
FROM accounts
GROUP BY LOWER(BTRIM(username))
HAVING COUNT(*) > 1;

-- Case-insensitive player-name collisions within an effective league.
SELECT COALESCE(t.league_id, p.league_id) AS league_id,
       LOWER(BTRIM(p.name)) AS normalized_name,
       ARRAY_AGG(p.id ORDER BY p.id) AS player_ids
FROM players p
LEFT JOIN teams t ON t.id = p.team_id
GROUP BY COALESCE(t.league_id, p.league_id), LOWER(BTRIM(p.name))
HAVING COUNT(*) > 1;

-- Sessions selecting a player owned by another account or by no account.
SELECT s.token, s.account_id, s.player_id, p.account_id AS player_account_id
FROM sessions s
JOIN players p ON p.id = s.player_id
WHERE p.account_id IS DISTINCT FROM s.account_id;

-- Leagues with no account-linked player from which an owner can be backfilled.
SELECT l.id, l.name
FROM leagues l
WHERE NOT EXISTS (
  SELECT 1 FROM players p
  LEFT JOIN teams t ON t.id = p.team_id
  WHERE p.account_id IS NOT NULL AND COALESCE(t.league_id, p.league_id) = l.id
);

-- Values that would violate the new checks.
SELECT 'account' AS resource, id, username AS value
FROM accounts WHERE char_length(BTRIM(username)) NOT BETWEEN 3 AND 32
UNION ALL
SELECT 'league', id, name FROM leagues WHERE char_length(BTRIM(name)) NOT BETWEEN 1 AND 80
UNION ALL
SELECT 'team', id, name FROM teams WHERE char_length(BTRIM(name)) NOT BETWEEN 1 AND 80
UNION ALL
SELECT 'player', id, name FROM players WHERE char_length(BTRIM(name)) NOT BETWEEN 1 AND 80;

SELECT id, drink_type, points
FROM drinks
WHERE drink_type NOT IN ('beer', 'wine', 'shot') OR points <= 0;

SELECT id, league_id, duration_ms, multiplier
FROM events
WHERE duration_ms <= 0 OR multiplier <= 0;
