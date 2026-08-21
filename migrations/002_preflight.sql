-- Read-only preflight for migrations/002_registered_memberships_and_sessions.sql.
-- This query must return zero rows before applying the migration.
--
-- Every player must be linked to a reviewed, registered account. Resolve these
-- rows manually; do not infer identity from a matching player/account name.
SELECT
  p.id AS player_id,
  p.name AS player_name,
  p.league_id,
  l.name AS league_name,
  p.team_id,
  t.name AS team_name,
  COUNT(d.id)::int AS drink_count,
  COALESCE(SUM(d.points), 0)::int AS total_points,
  MIN(d.timestamp) AS first_drink_at,
  MAX(d.timestamp) AS last_drink_at
FROM players p
JOIN leagues l ON l.id = p.league_id
LEFT JOIN teams t ON t.id = p.team_id AND t.league_id = p.league_id
LEFT JOIN drinks d ON d.player_id = p.id
WHERE p.account_id IS NULL
GROUP BY p.id, p.name, p.league_id, l.name, p.team_id, t.name
ORDER BY p.league_id, p.team_id NULLS LAST, p.id;
