import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import { randomInt, randomUUID } from 'crypto';
import type { DrinkType } from './constants';
import {
  DRINK_POINTS,
  MANAGE_ACCESS_MAX_AGE_SECONDS,
  SESSION_MAX_AGE_SECONDS,
  SESSION_REFRESH_INTERVAL_SECONDS,
} from './constants';

let client: NeonQueryFunction<false, false> | null = null;

function db() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is required');
  client ??= neon(connectionString);
  return client;
}

export interface Account {
  id: number;
  username: string;
  password_hash: string;
  is_admin: boolean;
  created_at: Date;
}

export interface Session {
  accountId: number;
  playerId: number | null;
  pendingLeagueId: number | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  manageUnlockedUntil: string | null;
  refreshCookie: boolean;
}

export interface League {
  id: number;
  name: string;
  invite_code: string;
  owner_account_id: number;
  created_at: Date;
  next_happy_hour?: Date | null;
}

export interface LeagueMembershipResult extends League {
  player_id: number;
  player_name: string;
}

export interface Team {
  id: number;
  name: string;
  league_id: number;
  created_at: Date;
}

export interface Player {
  id: number;
  name: string;
  team_id: number | null;
  league_id: number;
  phone_number?: string;
  account_id: number;
  team_name?: string;
  league_name?: string;
  total_points?: number;
  drink_count?: number;
}

export interface RegisteredUser {
  id: number;
  username: string;
  is_admin: boolean;
  created_at: Date;
  memberships: Array<{
    player_id: number;
    player_name: string;
    league_id: number;
    league_name: string;
    team_id: number | null;
    team_name: string | null;
  }>;
}

export interface LeagueChoice {
  /** Legacy picker key. New clients should use leagueId. */
  id: number;
  playerId: number;
  player_id: number;
  leagueId: number;
  league_id: number;
  league_name: string;
  team_name: string;
  player_name: string;
  total_points: number;
  drink_count: number;
}

export interface Event {
  id: number;
  league_id: number;
  started_at: Date;
  duration_ms: number;
  multiplier: number;
  remaining_ms?: number;
}

export interface Drink {
  id: number;
  player_id: number;
  drink_type: DrinkType;
  base_points: number;
  multiplier: number;
  points: number;
  event_id: number | null;
  request_id: string | null;
  timestamp: Date;
}

function inviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
}

function asNumber(value: unknown): number {
  return Number(value);
}

function asIsoString(value: unknown): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

export const fileDb = {
  async getAccountById(id: number): Promise<Account | null> {
    const rows = await db()`
      SELECT id, username, password_hash, is_admin, created_at
      FROM accounts WHERE id = ${id}
    `;
    return (rows[0] as Account) || null;
  },

  async findAccountByUsername(username: string): Promise<Account | null> {
    const rows = await db()`
      SELECT id, username, password_hash, is_admin, created_at
      FROM accounts
      WHERE LOWER(BTRIM(username)) = LOWER(BTRIM(${username}))
      LIMIT 1
    `;
    return (rows[0] as Account) || null;
  },

  async getRegisteredUsers(): Promise<RegisteredUser[]> {
    const rows = await db()`
      SELECT a.id, a.username, a.is_admin, a.created_at,
        p.id AS player_id, p.name AS player_name, l.id AS league_id, l.name AS league_name,
        t.id AS team_id, t.name AS team_name
      FROM accounts a
      LEFT JOIN players p ON p.account_id = a.id
      LEFT JOIN leagues l ON l.id = p.league_id
      LEFT JOIN teams t ON t.id = p.team_id AND t.league_id = p.league_id
      ORDER BY LOWER(BTRIM(a.username)), a.id, LOWER(BTRIM(l.name)), l.id
    `;

    const users = new Map<number, RegisteredUser>();
    for (const row of rows) {
      const id = asNumber(row.id);
      let user = users.get(id);
      if (!user) {
        user = {
          id,
          username: String(row.username),
          is_admin: Boolean(row.is_admin),
          created_at: row.created_at as Date,
          memberships: [],
        };
        users.set(id, user);
      }
      if (row.player_id != null) {
        user.memberships.push({
          player_id: asNumber(row.player_id),
          player_name: String(row.player_name),
          league_id: asNumber(row.league_id),
          league_name: String(row.league_name),
          team_id: row.team_id == null ? null : asNumber(row.team_id),
          team_name: row.team_name == null ? null : String(row.team_name),
        });
      }
    }
    return [...users.values()];
  },

  async createAccountWithSession(username: string, passwordHash: string): Promise<{ account: Account; token: string }> {
    const token = randomUUID();
    const rows = await db().query(
      `WITH new_account AS (
         INSERT INTO accounts (username, password_hash)
         VALUES ($1, $2)
         RETURNING id, username, password_hash, is_admin, created_at
       ), new_session AS (
         INSERT INTO sessions (token, account_id, player_id, pending_league_id)
         SELECT $3::uuid, id, NULL, NULL FROM new_account
       )
       SELECT * FROM new_account`,
      [username, passwordHash, token],
    );
    return { account: rows[0] as Account, token };
  },

  async replaceSession(accountId: number, playerId: number | null, oldToken?: string): Promise<string> {
    const token = randomUUID();
    const sql = db();
    const queries = oldToken
      ? [
          sql`DELETE FROM sessions WHERE token::text = ${oldToken} AND account_id = ${accountId}`,
          sql`INSERT INTO sessions (token, account_id, player_id) VALUES (${token}::uuid, ${accountId}, ${playerId})`,
        ]
      : [sql`INSERT INTO sessions (token, account_id, player_id) VALUES (${token}::uuid, ${accountId}, ${playerId})`];
    await sql.transaction(queries);
    return token;
  },

  async getSession(token: string): Promise<Session | null> {
    let rows = await db()`
      SELECT account_id, player_id, pending_league_id, created_at, last_seen_at,
        expires_at, manage_unlocked_until,
        (last_seen_at <= NOW() - (${SESSION_REFRESH_INTERVAL_SECONDS} * INTERVAL '1 second')) AS refresh_due
      FROM sessions
      WHERE token = ${token}::uuid
        AND expires_at > NOW()
    `;
    if (!rows.length) return null;

    const refreshCookie = Boolean(rows[0].refresh_due);
    if (refreshCookie) {
      rows = await db()`
        UPDATE sessions
        SET last_seen_at = NOW(),
            expires_at = NOW() + (${SESSION_MAX_AGE_SECONDS} * INTERVAL '1 second')
        WHERE token = ${token}::uuid AND expires_at > NOW()
        RETURNING account_id, player_id, pending_league_id, created_at, last_seen_at,
          expires_at, manage_unlocked_until
      `;
      if (!rows.length) return null;
    }

    const row = rows[0];
    return {
      accountId: asNumber(row.account_id),
      playerId: row.player_id == null ? null : asNumber(row.player_id),
      pendingLeagueId: row.pending_league_id == null ? null : asNumber(row.pending_league_id),
      createdAt: asIsoString(row.created_at),
      lastSeenAt: asIsoString(row.last_seen_at),
      expiresAt: asIsoString(row.expires_at),
      manageUnlockedUntil: row.manage_unlocked_until == null ? null : asIsoString(row.manage_unlocked_until),
      refreshCookie,
    };
  },

  async unlockManageSession(token: string, accountId: number): Promise<string | null> {
    const rows = await db()`
      UPDATE sessions
      SET manage_unlocked_until = NOW() + (${MANAGE_ACCESS_MAX_AGE_SECONDS} * INTERVAL '1 second')
      WHERE token = ${token}::uuid AND account_id = ${accountId} AND expires_at > NOW()
      RETURNING manage_unlocked_until
    `;
    return rows.length ? asIsoString(rows[0].manage_unlocked_until) : null;
  },

  async lockManageSession(token: string, accountId: number): Promise<void> {
    await db()`
      UPDATE sessions SET manage_unlocked_until = NULL
      WHERE token = ${token}::uuid AND account_id = ${accountId}
    `;
  },

  async deleteSession(token: string): Promise<void> {
    await db()`DELETE FROM sessions WHERE token::text = ${token}`;
  },

  async getLeagueChoicesByAccountId(accountId: number): Promise<LeagueChoice[]> {
    const rows = await db()`
      SELECT DISTINCT ON (p.league_id)
        p.id, p.id AS player_id, p.league_id, l.name AS league_name,
        COALESCE(t.name, 'No team') AS team_name, p.name AS player_name,
        (SELECT COALESCE(SUM(d.points), 0)::int FROM drinks d WHERE d.player_id = p.id) AS total_points,
        (SELECT COUNT(*)::int FROM drinks d WHERE d.player_id = p.id) AS drink_count
      FROM players p
      JOIN leagues l ON l.id = p.league_id
      LEFT JOIN teams t ON t.id = p.team_id AND t.league_id = p.league_id
      WHERE p.account_id = ${accountId}
      ORDER BY p.league_id, p.id
    `;
    return rows.map(row => ({
      id: asNumber(row.id),
      playerId: asNumber(row.player_id),
      player_id: asNumber(row.player_id),
      leagueId: asNumber(row.league_id),
      league_id: asNumber(row.league_id),
      league_name: String(row.league_name),
      team_name: String(row.team_name),
      player_name: String(row.player_name),
      total_points: asNumber(row.total_points),
      drink_count: asNumber(row.drink_count),
    }));
  },

  async selectAccountLeague(token: string, accountId: number, leagueId: number): Promise<number | null> {
    const rows = await db()`
      UPDATE sessions s
      SET player_id = p.id, pending_league_id = NULL
      FROM players p
      WHERE s.token = ${token}::uuid AND s.account_id = ${accountId}
        AND p.account_id = ${accountId} AND p.league_id = ${leagueId}
      RETURNING p.id
    `;
    return rows.length ? asNumber(rows[0].id) : null;
  },

  async selectAccountPlayer(token: string, accountId: number, playerId: number): Promise<number | null> {
    const rows = await db()`
      UPDATE sessions s
      SET player_id = p.id, pending_league_id = NULL
      FROM players p
      WHERE s.token = ${token}::uuid AND s.account_id = ${accountId}
        AND p.account_id = ${accountId} AND p.id = ${playerId}
      RETURNING p.id
    `;
    return rows.length ? asNumber(rows[0].id) : null;
  },

  async getPlayer(id: number): Promise<Player | null> {
    const rows = await db()`
      SELECT p.id, p.name, p.team_id, p.league_id, p.account_id,
        COALESCE(t.name, 'No team') AS team_name, l.name AS league_name,
        (SELECT COALESCE(SUM(d.points), 0)::int FROM drinks d WHERE d.player_id = p.id) AS total_points,
        (SELECT COUNT(*)::int FROM drinks d WHERE d.player_id = p.id) AS drink_count
      FROM players p
      JOIN leagues l ON l.id = p.league_id
      LEFT JOIN teams t ON t.id = p.team_id AND t.league_id = p.league_id
      WHERE p.id = ${id}
    `;
    return (rows[0] as unknown as Player) || null;
  },

  async getOwnedPlayer(accountId: number, playerId: number): Promise<Player | null> {
    const rows = await db()`
      SELECT id, name, team_id, league_id, account_id
      FROM players WHERE id = ${playerId} AND account_id = ${accountId}
    `;
    return (rows[0] as unknown as Player) || null;
  },

  async accountCanManageLeague(accountId: number, leagueId: number, isAdmin: boolean): Promise<boolean> {
    if (isAdmin) return true;
    const rows = await db()`SELECT 1 FROM leagues WHERE id = ${leagueId} AND owner_account_id = ${accountId}`;
    return rows.length > 0;
  },

  async getLeagues(accountId: number, isAdmin: boolean) {
    return isAdmin ? db()`
      SELECT l.id, l.name, l.invite_code,
        (l.owner_account_id = ${accountId}) AS is_owner, l.created_at,
        (SELECT COUNT(*)::int FROM teams t WHERE t.league_id = l.id) AS team_count,
        (SELECT COUNT(*)::int FROM players p WHERE p.league_id = l.id) AS player_count
      FROM leagues l ORDER BY l.created_at DESC, l.id DESC
    ` : db()`
      SELECT l.id, l.name, l.invite_code,
        (l.owner_account_id = ${accountId}) AS is_owner, l.created_at,
        (SELECT COUNT(*)::int FROM teams t WHERE t.league_id = l.id) AS team_count,
        (SELECT COUNT(*)::int FROM players p2 WHERE p2.league_id = l.id) AS player_count
      FROM leagues l
      WHERE l.owner_account_id = ${accountId}
         OR EXISTS (SELECT 1 FROM players p WHERE p.account_id = ${accountId} AND p.league_id = l.id)
      ORDER BY l.created_at DESC, l.id DESC
    `;
  },

  async getLeague(id: number): Promise<(League & { teams: Record<string, unknown>[] }) | null> {
    const leagues = await db()`SELECT id, name, invite_code, owner_account_id, created_at FROM leagues WHERE id = ${id}`;
    if (!leagues.length) return null;
    const teams = await this.getTeams(id);
    return { ...(leagues[0] as unknown as League), teams: teams as Record<string, unknown>[] };
  },

  async createLeague(name: string, accountId: number, token: string): Promise<LeagueMembershipResult> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const rows = await db().query(
          `WITH valid_session AS (
             SELECT a.username
             FROM sessions s JOIN accounts a ON a.id = s.account_id
             WHERE s.token = $1::uuid AND s.account_id = $2 AND s.expires_at > NOW()
           ), new_league AS (
             INSERT INTO leagues (name, invite_code, owner_account_id)
             SELECT $3, $4, $2 FROM valid_session
             RETURNING id, name, invite_code, owner_account_id, created_at
           ), new_player AS (
             INSERT INTO players (name, team_id, league_id, phone_number, account_id)
             SELECT vs.username, NULL, nl.id, '', $2
             FROM valid_session vs CROSS JOIN new_league nl
             RETURNING id, name
           ), selected AS (
             UPDATE sessions s SET player_id = np.id, pending_league_id = NULL
             FROM new_player np WHERE s.token = $1::uuid AND s.account_id = $2
           )
           SELECT nl.*, np.id AS player_id, np.name AS player_name
           FROM new_league nl CROSS JOIN new_player np`,
          [token, accountId, name, inviteCode()],
        );
        if (rows.length) {
          return { ...(rows[0] as unknown as LeagueMembershipResult), player_id: asNumber(rows[0].player_id) };
        }
        throw new Error('Session disappeared while creating league');
      } catch (error) {
        if ((error as { code?: string }).code !== '23505' || attempt === 4) throw error;
      }
    }
    throw new Error('Unable to generate a unique invite code');
  },

  async joinLeagueAsFreeAgent(
    invite: string,
    accountId: number,
    token: string,
  ): Promise<LeagueMembershipResult | null | 'already-member' | 'name-conflict'> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const fallbackSuffix = `${accountId}-${randomUUID().slice(0, 8)}`;
      const rows = await db().query(
        `WITH target AS (
           SELECT l.id, l.name, l.invite_code, l.owner_account_id, l.created_at,
             CASE WHEN EXISTS (
               SELECT 1 FROM players existing
               WHERE existing.league_id = l.id
                 AND LOWER(BTRIM(existing.name)) = LOWER(BTRIM(a.username))
             ) THEN a.username || ' #' || $4 ELSE a.username END AS player_name
           FROM leagues l
           JOIN sessions s ON s.token = $1::uuid AND s.account_id = $2 AND s.expires_at > NOW()
           JOIN accounts a ON a.id = s.account_id
           WHERE l.invite_code = $3
             AND NOT EXISTS (
               SELECT 1 FROM players member WHERE member.league_id = l.id AND member.account_id = $2
             )
         ), new_player AS (
           INSERT INTO players (name, team_id, league_id, phone_number, account_id)
           SELECT player_name, NULL, id, '', $2 FROM target
           ON CONFLICT DO NOTHING
           RETURNING id, name, league_id
         ), selected AS (
           UPDATE sessions s SET player_id = np.id, pending_league_id = NULL
           FROM new_player np WHERE s.token = $1::uuid AND s.account_id = $2
         )
         SELECT t.id, t.name, t.invite_code, t.owner_account_id, t.created_at,
           np.id AS player_id, np.name AS player_name
         FROM target t JOIN new_player np ON np.league_id = t.id`,
        [token, accountId, invite, fallbackSuffix],
      );
      if (rows.length) {
        return { ...(rows[0] as unknown as LeagueMembershipResult), player_id: asNumber(rows[0].player_id) };
      }

      const status = await db()`
        SELECT EXISTS (
          SELECT 1 FROM players p WHERE p.league_id = l.id AND p.account_id = ${accountId}
        ) AS already_member
        FROM leagues l WHERE l.invite_code = ${invite}
      `;
      if (!status.length) return null;
      if (status[0].already_member) return 'already-member';
    }
    return 'name-conflict';
  },

  async deleteLeague(leagueId: number): Promise<boolean> {
    const rows = await db()`DELETE FROM leagues WHERE id = ${leagueId} RETURNING id`;
    return rows.length > 0;
  },

  async getTeams(leagueId: number) {
    return db()`
      SELECT t.id, t.name, t.league_id, t.created_at,
        COALESCE(SUM(d.points), 0)::int AS total_points,
        COUNT(DISTINCT p.id)::int AS player_count
      FROM teams t
      LEFT JOIN players p ON p.team_id = t.id AND p.league_id = t.league_id
      LEFT JOIN drinks d ON d.player_id = p.id
      WHERE t.league_id = ${leagueId}
      GROUP BY t.id ORDER BY total_points DESC, t.name ASC, t.id ASC
    `;
  },

  async getAllTeams() {
    return db()`
      SELECT t.id, t.name, t.league_id, t.created_at,
        COALESCE(SUM(d.points), 0)::int AS total_points,
        COUNT(DISTINCT p.id)::int AS player_count
      FROM teams t
      LEFT JOIN players p ON p.team_id = t.id AND p.league_id = t.league_id
      LEFT JOIN drinks d ON d.player_id = p.id
      GROUP BY t.id ORDER BY total_points DESC, t.name ASC, t.id ASC
    `;
  },

  async getTeam(id: number): Promise<(Team & { players: Record<string, unknown>[] }) | null> {
    const teams = await db()`SELECT id, name, league_id, created_at FROM teams WHERE id = ${id}`;
    if (!teams.length) return null;
    const players = await db()`
      SELECT p.id, p.name, p.team_id, p.league_id,
        COALESCE(SUM(d.points), 0)::int AS total_points, COUNT(d.id)::int AS drink_count
      FROM players p LEFT JOIN drinks d ON d.player_id = p.id
      WHERE p.team_id = ${id}
      GROUP BY p.id ORDER BY total_points DESC, p.name ASC, p.id ASC
    `;
    return { ...(teams[0] as unknown as Team), players: players as Record<string, unknown>[] };
  },

  async createTeam(name: string, leagueId: number): Promise<Team | null> {
    const rows = await db()`
      INSERT INTO teams (name, league_id)
      SELECT ${name}, id FROM leagues WHERE id = ${leagueId}
      RETURNING id, name, league_id, created_at
    `;
    return (rows[0] as unknown as Team) || null;
  },

  async getPlayerByAccountAndLeague(accountId: number, leagueId: number): Promise<Player | null> {
    const rows = await db()`
      SELECT id, name, team_id, league_id, account_id
      FROM players WHERE account_id = ${accountId} AND league_id = ${leagueId}
    `;
    return (rows[0] as unknown as Player) || null;
  },

  async joinLeagueWithoutTeam(
    leagueId: number, playerName: string, accountId: number, token: string,
  ): Promise<Player | null> {
    const rows = await db().query(
      `WITH target AS (
         SELECT l.id AS league_id FROM leagues l
         WHERE l.id = $1
           AND (l.owner_account_id = $2 OR EXISTS (
             SELECT 1 FROM sessions s
             WHERE s.token = $3::uuid AND s.account_id = $2 AND s.pending_league_id = l.id
               AND s.expires_at > NOW()
           ))
           AND NOT EXISTS (
             SELECT 1 FROM players p WHERE p.account_id = $2 AND p.league_id = l.id
           )
       ), created AS (
         INSERT INTO players (name, team_id, league_id, phone_number, account_id)
         SELECT BTRIM($4), NULL, t.league_id, '', $2 FROM target t
         WHERE NOT EXISTS (
           SELECT 1 FROM players p
           WHERE p.league_id = t.league_id AND LOWER(BTRIM(p.name)) = LOWER(BTRIM($4))
         )
         RETURNING id, name, team_id, league_id, account_id
       ), selected AS (
         UPDATE sessions s SET player_id = c.id, pending_league_id = NULL
         FROM created c WHERE s.token = $3::uuid AND s.account_id = $2
       ) SELECT * FROM created`,
      [leagueId, accountId, token, playerName],
    );
    return (rows[0] as unknown as Player) || null;
  },

  async updateTeamName(teamId: number, newName: string): Promise<boolean> {
    const rows = await db()`UPDATE teams SET name = ${newName} WHERE id = ${teamId} RETURNING id`;
    return rows.length > 0;
  },

  async deleteTeam(teamId: number): Promise<boolean> {
    const rows = await db()`
      WITH target AS (SELECT id, league_id FROM teams WHERE id = ${teamId}),
      unassigned AS (
        UPDATE players p SET team_id = NULL FROM target t
        WHERE p.team_id = t.id AND p.league_id = t.league_id
      ), deleted AS (
        DELETE FROM teams t USING target x WHERE t.id = x.id RETURNING t.id
      ) SELECT id FROM deleted
    `;
    return rows.length > 0;
  },

  async getPlayers(leagueId: number) {
    return db()`
      SELECT p.id, p.name, p.team_id, p.league_id,
        COALESCE(t.name, 'No team') AS team_name, l.name AS league_name,
        COALESCE(SUM(d.points), 0)::int AS total_points, COUNT(d.id)::int AS drink_count
      FROM players p
      JOIN leagues l ON l.id = p.league_id
      LEFT JOIN teams t ON t.id = p.team_id AND t.league_id = p.league_id
      LEFT JOIN drinks d ON d.player_id = p.id
      WHERE p.league_id = ${leagueId}
      GROUP BY p.id, t.name, l.name
      ORDER BY total_points DESC, p.name ASC, p.id ASC
    `;
  },

  async getAllPlayers() {
    return db()`
      SELECT p.id, p.name, p.team_id, p.league_id,
        COALESCE(t.name, 'No team') AS team_name, l.name AS league_name,
        COALESCE(SUM(d.points), 0)::int AS total_points, COUNT(d.id)::int AS drink_count
      FROM players p
      JOIN leagues l ON l.id = p.league_id
      LEFT JOIN teams t ON t.id = p.team_id AND t.league_id = p.league_id
      LEFT JOIN drinks d ON d.player_id = p.id
      GROUP BY p.id, t.name, l.name
      ORDER BY total_points DESC, p.name ASC, p.id ASC
    `;
  },

  async movePlayerToTeam(playerId: number, newTeamId: number): Promise<boolean> {
    const rows = await db()`
      UPDATE players p SET team_id = t.id FROM teams t
      WHERE p.id = ${playerId} AND p.account_id IS NOT NULL
        AND t.id = ${newTeamId} AND t.league_id = p.league_id
      RETURNING p.id
    `;
    return rows.length > 0;
  },

  async assignRegisteredFreeAgentToTeam(playerId: number, teamId: number): Promise<boolean> {
    const rows = await db()`
      UPDATE players p SET team_id = t.id FROM teams t
      WHERE p.id = ${playerId} AND p.account_id IS NOT NULL
        AND t.id = ${teamId} AND t.league_id = p.league_id
        AND (p.team_id IS NULL OR p.team_id = t.id)
      RETURNING p.id
    `;
    return rows.length > 0;
  },

  async removePlayerFromTeam(playerId: number): Promise<boolean> {
    const rows = await db()`UPDATE players SET team_id = NULL WHERE id = ${playerId} RETURNING id`;
    return rows.length > 0;
  },

  async getDrinkHistory(playerId: number): Promise<Drink[]> {
    const rows = await db()`
      SELECT id, player_id, drink_type, base_points, multiplier::float, points,
        event_id, request_id, timestamp
      FROM drinks WHERE player_id = ${playerId}
      ORDER BY timestamp DESC, id DESC LIMIT 50
    `;
    return rows as unknown as Drink[];
  },

  async addDrinkForAccount(
    accountId: number, playerId: number, drinkType: DrinkType, requestId: string | null,
  ): Promise<Drink | null> {
    const basePoints = DRINK_POINTS[drinkType];
    const rows = await db()`
      WITH selected AS (
        SELECT p.id, p.league_id FROM players p
        WHERE p.id = ${playerId} AND p.account_id = ${accountId}
      ), active AS (
        SELECT e.id, e.multiplier::float AS multiplier
        FROM events e JOIN selected p ON p.league_id = e.league_id
        WHERE e.started_at <= NOW()
          AND e.started_at + (e.duration_ms * INTERVAL '1 millisecond') > NOW()
        ORDER BY e.started_at DESC, e.id DESC LIMIT 1
      )
      INSERT INTO drinks (player_id, drink_type, base_points, multiplier, points, event_id, request_id)
      SELECT p.id, ${drinkType}, ${basePoints}, COALESCE(a.multiplier, 1),
        (${basePoints} * COALESCE(a.multiplier, 1))::int, a.id, ${requestId}::uuid
      FROM selected p LEFT JOIN active a ON TRUE
      ON CONFLICT (player_id, request_id) WHERE request_id IS NOT NULL
      DO UPDATE SET request_id = EXCLUDED.request_id
      RETURNING id, player_id, drink_type, base_points, multiplier::float,
        points, event_id, request_id, timestamp
    `;
    return (rows[0] as unknown as Drink) || null;
  },

  async deleteDrinkForPlayer(drinkId: number, playerId: number): Promise<boolean> {
    const rows = await db()`DELETE FROM drinks WHERE id = ${drinkId} AND player_id = ${playerId} RETURNING id`;
    return rows.length > 0;
  },

  async getRecentDrinks(leagueId: number) {
    return db()`
      SELECT d.id, p.name AS player_name, COALESCE(t.name, 'No team') AS team_name,
        d.drink_type, d.points, d.timestamp,
        (SELECT COALESCE(SUM(d2.points), 0)::int FROM drinks d2 WHERE d2.player_id = p.id) AS player_total,
        CASE WHEN t.id IS NULL THEN 0 ELSE (
          SELECT COALESCE(SUM(d3.points), 0)::int
          FROM drinks d3 JOIN players p3 ON p3.id = d3.player_id
          WHERE p3.team_id = t.id AND p3.league_id = ${leagueId}
        ) END AS team_total
      FROM drinks d
      JOIN players p ON p.id = d.player_id
      LEFT JOIN teams t ON t.id = p.team_id AND t.league_id = p.league_id
      WHERE p.league_id = ${leagueId}
      ORDER BY d.timestamp DESC, d.id DESC LIMIT 20
    `;
  },

  async getActiveEvent(leagueId: number): Promise<Event | null> {
    const rows = await db()`
      SELECT id, league_id, started_at, duration_ms, multiplier::float AS multiplier,
        GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (
          started_at + (duration_ms * INTERVAL '1 millisecond') - NOW()
        )) * 1000))::int AS remaining_ms
      FROM events
      WHERE league_id = ${leagueId} AND started_at <= NOW()
        AND started_at + (duration_ms * INTERVAL '1 millisecond') > NOW()
      ORDER BY started_at DESC, id DESC LIMIT 1
    `;
    return (rows[0] as unknown as Event) || null;
  },

  async createEvent(leagueId: number): Promise<{ event: Event; alreadyActive: boolean } | null> {
    const sql = db();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const [created] = await sql.transaction([
          sql`
            INSERT INTO events (league_id, duration_ms, multiplier)
            SELECT ${leagueId}, 600000, 2
            WHERE EXISTS (SELECT 1 FROM leagues WHERE id = ${leagueId})
              AND NOT EXISTS (
                SELECT 1 FROM events WHERE league_id = ${leagueId} AND started_at <= NOW()
                  AND started_at + (duration_ms * INTERVAL '1 millisecond') > NOW()
              )
            RETURNING id, league_id, started_at, duration_ms, multiplier::float AS multiplier
          `,
        ], { isolationLevel: 'Serializable' });
        if (created.length) {
          const event = created[0] as unknown as Event;
          event.remaining_ms = event.duration_ms;
          return { event, alreadyActive: false };
        }
        const active = await this.getActiveEvent(leagueId);
        return active ? { event: active, alreadyActive: true } : null;
      } catch (error) {
        if ((error as { code?: string }).code !== '40001' || attempt === 2) throw error;
      }
    }
    return null;
  },
};
