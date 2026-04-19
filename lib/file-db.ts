import { neon } from '@neondatabase/serverless';
import { randomUUID } from 'crypto';

const sql = neon(process.env.DATABASE_URL!);

export interface League {
  id: number;
  name: string;
  invite_code: string;
  created_at: Date;
  next_happy_hour: Date | null;
}

export interface Team {
  id: number;
  name: string;
  league_id: number;
  created_at: Date;
}

export interface Account {
  id: number;
  username: string;
  password_hash: string;
  created_at: Date;
}

export interface Session {
  accountId: number;
  playerId: number | null;
  createdAt: string;
}

export interface Player {
  id: number;
  name: string;
  team_id: number | null;
  league_id: number | null;
  phone_number: string;
  account_id?: number | null;
}

export interface Event {
  id: number;
  league_id: number;
  started_at: Date;
  duration_ms: number;
  multiplier: number;
}

export interface Drink {
  id: number;
  player_id: number;
  drink_type: 'beer' | 'wine' | 'shot';
  points: number;
  timestamp: Date;
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export const fileDb = {
  // Leagues
  async getLeagues() {
    const rows = await sql`
      SELECT
        l.id, l.name, l.invite_code, l.created_at, l.next_happy_hour,
        (SELECT COUNT(*)::int FROM teams WHERE league_id = l.id) AS team_count,
        (SELECT COUNT(*)::int FROM players WHERE
          team_id IN (SELECT id FROM teams WHERE league_id = l.id)
          OR (team_id IS NULL AND league_id = l.id)
        ) AS player_count
      FROM leagues l
      ORDER BY l.created_at DESC
    `;
    return rows;
  },

  async createLeague(name: string) {
    const firstHappyHourDelay = (10 + Math.random() * 10) * 60 * 1000;
    const nextHappyHour = new Date(Date.now() + firstHappyHourDelay);

    let inviteCode = generateInviteCode();
    while (true) {
      const existing = await sql`SELECT id FROM leagues WHERE invite_code = ${inviteCode}`;
      if (existing.length === 0) break;
      inviteCode = generateInviteCode();
    }

    const rows = await sql`
      INSERT INTO leagues (name, invite_code, next_happy_hour)
      VALUES (${name}, ${inviteCode}, ${nextHappyHour.toISOString()})
      RETURNING *
    `;
    return rows[0] as League;
  },

  async getLeague(id: number) {
    const leagues = await sql`SELECT * FROM leagues WHERE id = ${id}`;
    if (leagues.length === 0) return null;
    const league = leagues[0];

    const teams = await sql`
      SELECT
        t.id, t.name, t.league_id, t.created_at,
        (SELECT COALESCE(SUM(d.points), 0)::int FROM drinks d JOIN players p ON p.id = d.player_id WHERE p.team_id = t.id) AS total_points,
        (SELECT COUNT(*)::int FROM players WHERE team_id = t.id) AS player_count
      FROM teams t
      WHERE t.league_id = ${id}
      ORDER BY total_points DESC
    `;

    return { ...league, teams };
  },

  async joinLeague(inviteCode: string) {
    const rows = await sql`SELECT * FROM leagues WHERE UPPER(invite_code) = ${inviteCode.toUpperCase()}`;
    return (rows[0] as League) || null;
  },

  // Teams
  async getTeams(leagueId?: number) {
    const rows = leagueId
      ? await sql`
          SELECT
            t.id, t.name, t.league_id, t.created_at,
            (SELECT COALESCE(SUM(d.points), 0)::int FROM drinks d JOIN players p ON p.id = d.player_id WHERE p.team_id = t.id) AS total_points,
            (SELECT COUNT(*)::int FROM players WHERE team_id = t.id) AS player_count
          FROM teams t
          WHERE t.league_id = ${leagueId}
          ORDER BY total_points DESC
        `
      : await sql`
          SELECT
            t.id, t.name, t.league_id, t.created_at,
            (SELECT COALESCE(SUM(d.points), 0)::int FROM drinks d JOIN players p ON p.id = d.player_id WHERE p.team_id = t.id) AS total_points,
            (SELECT COUNT(*)::int FROM players WHERE team_id = t.id) AS player_count
          FROM teams t
          ORDER BY total_points DESC
        `;
    return rows;
  },

  async createTeam(name: string, playerData: { name: string; phone_number: string; account_id?: number | null }[], leagueId: number) {
    for (const p of playerData) {
      const existing = await sql`
        SELECT id FROM players
        WHERE LOWER(name) = ${p.name.toLowerCase()}
        AND (
          team_id IN (SELECT id FROM teams WHERE league_id = ${leagueId})
          OR (team_id IS NULL AND league_id = ${leagueId})
        )
      `;
      if (existing.length > 0) {
        return { error: `Player name "${p.name}" is already taken in this league` };
      }
    }

    const teamRows = await sql`
      INSERT INTO teams (name, league_id) VALUES (${name}, ${leagueId}) RETURNING *
    `;
    const team = teamRows[0] as Team;

    let primaryPlayerId: number | null = null;
    for (let i = 0; i < playerData.length; i++) {
      const p = playerData[i];
      const playerRows = await sql`
        INSERT INTO players (name, team_id, league_id, phone_number, account_id)
        VALUES (${p.name}, ${team.id}, ${leagueId}, ${p.phone_number || ''}, ${p.account_id ?? null})
        RETURNING id
      `;
      if (i === 0) primaryPlayerId = Number(playerRows[0].id);
    }

    return { ...team, primaryPlayerId: primaryPlayerId! };
  },

  async getTeam(id: number) {
    const teams = await sql`SELECT * FROM teams WHERE id = ${id}`;
    if (teams.length === 0) return null;

    const players = await sql`
      SELECT
        p.id, p.name, p.team_id, p.league_id, p.phone_number, p.account_id,
        (SELECT COALESCE(SUM(points), 0)::int FROM drinks WHERE player_id = p.id) AS total_points,
        (SELECT COUNT(*)::int FROM drinks WHERE player_id = p.id) AS drink_count
      FROM players p
      WHERE p.team_id = ${id}
      ORDER BY total_points DESC
    `;

    return { ...teams[0], players };
  },

  // Players
  async getPlayers(leagueId?: number) {
    const rows = leagueId
      ? await sql`
          SELECT
            p.id, p.name, p.team_id, p.phone_number, p.account_id,
            COALESCE(t.league_id, p.league_id) AS league_id,
            t.name AS team_name,
            COALESCE(l.name, 'Unknown') AS league_name,
            (SELECT COALESCE(SUM(points), 0)::int FROM drinks WHERE player_id = p.id) AS total_points,
            (SELECT COUNT(*)::int FROM drinks WHERE player_id = p.id) AS drink_count
          FROM players p
          LEFT JOIN teams t ON t.id = p.team_id
          LEFT JOIN leagues l ON l.id = COALESCE(t.league_id, p.league_id)
          WHERE (
            p.team_id IN (SELECT id FROM teams WHERE league_id = ${leagueId})
            OR (p.team_id IS NULL AND p.league_id = ${leagueId})
          )
          ORDER BY total_points DESC
        `
      : await sql`
          SELECT
            p.id, p.name, p.team_id, p.phone_number, p.account_id,
            COALESCE(t.league_id, p.league_id) AS league_id,
            t.name AS team_name,
            COALESCE(l.name, 'Unknown') AS league_name,
            (SELECT COALESCE(SUM(points), 0)::int FROM drinks WHERE player_id = p.id) AS total_points,
            (SELECT COUNT(*)::int FROM drinks WHERE player_id = p.id) AS drink_count
          FROM players p
          LEFT JOIN teams t ON t.id = p.team_id
          LEFT JOIN leagues l ON l.id = COALESCE(t.league_id, p.league_id)
          ORDER BY total_points DESC
        `;
    return rows;
  },

  async getPlayer(id: number) {
    const rows = await sql`
      SELECT
        p.id, p.name, p.team_id, p.phone_number, p.account_id,
        COALESCE(t.league_id, p.league_id) AS league_id,
        t.name AS team_name,
        (SELECT COALESCE(SUM(points), 0)::int FROM drinks WHERE player_id = p.id) AS total_points,
        (SELECT COUNT(*)::int FROM drinks WHERE player_id = p.id) AS drink_count
      FROM players p
      LEFT JOIN teams t ON t.id = p.team_id
      WHERE p.id = ${id}
    `;
    return rows[0] || null;
  },

  // Drinks
  async addDrink(player_id: number, drink_type: 'beer' | 'wine' | 'shot', points: number) {
    const rows = await sql`
      INSERT INTO drinks (player_id, drink_type, points)
      VALUES (${player_id}, ${drink_type}, ${points})
      RETURNING *
    `;
    return rows[0] as Drink;
  },

  async getDrinkHistory(playerId: number) {
    const rows = await sql`
      SELECT * FROM drinks
      WHERE player_id = ${playerId}
      ORDER BY timestamp DESC
      LIMIT 50
    `;
    return rows as Drink[];
  },

  async getRecentDrinks(leagueId?: number) {
    const rows = leagueId
      ? await sql`
          SELECT
            d.id,
            p.name AS player_name,
            t.name AS team_name,
            d.drink_type,
            d.points,
            d.timestamp,
            (SELECT COALESCE(SUM(points), 0)::int FROM drinks WHERE player_id = p.id) AS player_total,
            CASE
              WHEN t.id IS NULL THEN 0
              ELSE (SELECT COALESCE(SUM(d2.points), 0)::int FROM drinks d2 JOIN players p2 ON p2.id = d2.player_id WHERE p2.team_id = t.id)
            END AS team_total
          FROM drinks d
          JOIN players p ON p.id = d.player_id
          LEFT JOIN teams t ON t.id = p.team_id
          WHERE (
            p.team_id IN (SELECT id FROM teams WHERE league_id = ${leagueId})
            OR (p.team_id IS NULL AND p.league_id = ${leagueId})
          )
          ORDER BY d.timestamp DESC
          LIMIT 20
        `
      : await sql`
          SELECT
            d.id,
            p.name AS player_name,
            t.name AS team_name,
            d.drink_type,
            d.points,
            d.timestamp,
            (SELECT COALESCE(SUM(points), 0)::int FROM drinks WHERE player_id = p.id) AS player_total,
            CASE
              WHEN t.id IS NULL THEN 0
              ELSE (SELECT COALESCE(SUM(d2.points), 0)::int FROM drinks d2 JOIN players p2 ON p2.id = d2.player_id WHERE p2.team_id = t.id)
            END AS team_total
          FROM drinks d
          JOIN players p ON p.id = d.player_id
          LEFT JOIN teams t ON t.id = p.team_id
          ORDER BY d.timestamp DESC
          LIMIT 20
        `;
    return rows;
  },

  async deleteDrink(drinkId: number) {
    const result = await sql`DELETE FROM drinks WHERE id = ${drinkId} RETURNING id`;
    if (result.length === 0) return { success: false, error: 'Drink not found' };
    return { success: true };
  },

  async deleteTeam(teamId: number) {
    const team = await sql`SELECT id FROM teams WHERE id = ${teamId}`;
    if (team.length === 0) return { success: false, error: 'Team not found' };
    await sql`DELETE FROM drinks WHERE player_id IN (SELECT id FROM players WHERE team_id = ${teamId})`;
    await sql`DELETE FROM players WHERE team_id = ${teamId}`;
    await sql`DELETE FROM teams WHERE id = ${teamId}`;
    return { success: true };
  },

  async addPlayerToTeam(teamId: number, playerName: string, phoneNumber: string = '', accountId?: number | null) {
    const team = await sql`SELECT * FROM teams WHERE id = ${teamId}`;
    if (team.length === 0) return { success: false, error: 'Team not found' };

    const leagueId = team[0].league_id;
    const existing = await sql`
      SELECT id FROM players
      WHERE LOWER(name) = ${playerName.toLowerCase()}
      AND (
        team_id IN (SELECT id FROM teams WHERE league_id = ${leagueId})
        OR (team_id IS NULL AND league_id = ${leagueId})
      )
    `;
    if (existing.length > 0) {
      return { success: false, error: `Player name "${playerName}" is already taken in this league` };
    }

    const playerRows = await sql`
      INSERT INTO players (name, team_id, league_id, phone_number, account_id)
      VALUES (${playerName}, ${teamId}, ${leagueId}, ${phoneNumber}, ${accountId ?? null})
      RETURNING *
    `;
    return { success: true, player: playerRows[0] as Player };
  },

  async removePlayerFromTeam(playerId: number) {
    const result = await sql`DELETE FROM players WHERE id = ${playerId} RETURNING id`;
    if (result.length === 0) return { success: false, error: 'Player not found' };
    return { success: true };
  },

  async movePlayerToTeam(playerId: number, newTeamId: number) {
    const player = await sql`SELECT id FROM players WHERE id = ${playerId}`;
    if (player.length === 0) return { success: false, error: 'Player not found' };
    const team = await sql`SELECT id FROM teams WHERE id = ${newTeamId}`;
    if (team.length === 0) return { success: false, error: 'Team not found' };
    await sql`UPDATE players SET team_id = ${newTeamId} WHERE id = ${playerId}`;
    return { success: true };
  },

  async deleteLeague(leagueId: number) {
    const league = await sql`SELECT id FROM leagues WHERE id = ${leagueId}`;
    if (league.length === 0) return { success: false, error: 'League not found' };
    await sql`
      DELETE FROM drinks WHERE player_id IN (
        SELECT p.id FROM players p
        WHERE p.team_id IN (SELECT id FROM teams WHERE league_id = ${leagueId})
        OR (p.team_id IS NULL AND p.league_id = ${leagueId})
      )
    `;
    await sql`
      DELETE FROM players
      WHERE team_id IN (SELECT id FROM teams WHERE league_id = ${leagueId})
      OR (team_id IS NULL AND league_id = ${leagueId})
    `;
    await sql`DELETE FROM teams WHERE league_id = ${leagueId}`;
    await sql`DELETE FROM events WHERE league_id = ${leagueId}`;
    await sql`DELETE FROM leagues WHERE id = ${leagueId}`;
    return { success: true };
  },

  async updateTeamName(teamId: number, newName: string) {
    const result = await sql`UPDATE teams SET name = ${newName} WHERE id = ${teamId} RETURNING id`;
    if (result.length === 0) return { success: false, error: 'Team not found' };
    return { success: true };
  },

  // Events
  async getActiveEvent(leagueId: number) {
    const rows = await sql`
      SELECT id, league_id, started_at, duration_ms, multiplier::float AS multiplier
      FROM events
      WHERE league_id = ${leagueId}
      AND EXTRACT(EPOCH FROM (NOW() - started_at)) * 1000 < duration_ms
      LIMIT 1
    `;
    return (rows[0] as Event) || null;
  },

  async createEvent(leagueId: number, durationMs: number = 600000, multiplier: number = 2) {
    const rows = await sql`
      INSERT INTO events (league_id, duration_ms, multiplier)
      VALUES (${leagueId}, ${durationMs}, ${multiplier})
      RETURNING id, league_id, started_at, duration_ms, multiplier::float AS multiplier
    `;
    const nextDelay = (45 + Math.random() * 15) * 60 * 1000;
    const nextHappyHour = new Date(Date.now() + durationMs + nextDelay);
    await sql`UPDATE leagues SET next_happy_hour = ${nextHappyHour.toISOString()} WHERE id = ${leagueId}`;
    return rows[0] as Event;
  },

  async getLeagueNextHappyHour(leagueId: number) {
    const rows = await sql`SELECT next_happy_hour FROM leagues WHERE id = ${leagueId}`;
    return rows[0]?.next_happy_hour || null;
  },

  async getPlayersInLeague(leagueId: number) {
    const rows = await sql`
      SELECT * FROM players
      WHERE team_id IN (SELECT id FROM teams WHERE league_id = ${leagueId})
      OR (team_id IS NULL AND league_id = ${leagueId})
    `;
    return rows as Player[];
  },

  async getPlayerLeagueId(playerId: number) {
    const rows = await sql`
      SELECT COALESCE(t.league_id, p.league_id) AS league_id
      FROM players p
      LEFT JOIN teams t ON t.id = p.team_id
      WHERE p.id = ${playerId}
    `;
    return rows[0]?.league_id || null;
  },

  async addUnassignedPlayer(leagueId: number, playerName: string, accountId?: number | null) {
    const league = await sql`SELECT id FROM leagues WHERE id = ${leagueId}`;
    if (league.length === 0) return { success: false, error: 'League not found' };

    const existing = await sql`
      SELECT id FROM players
      WHERE LOWER(name) = ${playerName.toLowerCase()}
      AND (
        team_id IN (SELECT id FROM teams WHERE league_id = ${leagueId})
        OR (team_id IS NULL AND league_id = ${leagueId})
      )
    `;
    if (existing.length > 0) {
      return { success: false, error: `Player name "${playerName}" is already taken in this league` };
    }

    const rows = await sql`
      INSERT INTO players (name, team_id, league_id, phone_number, account_id)
      VALUES (${playerName}, NULL, ${leagueId}, '', ${accountId ?? null})
      RETURNING *
    `;
    return { success: true, player: rows[0] as Player };
  },

  // Accounts & Sessions
  async checkUsernameAvailable(username: string): Promise<boolean> {
    const rows = await sql`SELECT id FROM accounts WHERE LOWER(username) = ${username.toLowerCase()}`;
    return rows.length === 0;
  },

  async createAccount(username: string, passwordHash: string): Promise<Account | { error: string }> {
    const existing = await sql`SELECT id FROM accounts WHERE LOWER(username) = ${username.toLowerCase()}`;
    if (existing.length > 0) return { error: `Username "${username}" is already taken` };
    const rows = await sql`
      INSERT INTO accounts (username, password_hash)
      VALUES (${username}, ${passwordHash})
      RETURNING *
    `;
    return rows[0] as Account;
  },

  async findAccountByUsername(username: string): Promise<Account | null> {
    const rows = await sql`SELECT * FROM accounts WHERE LOWER(username) = ${username.toLowerCase()}`;
    return (rows[0] as Account) || null;
  },

  async getAccountById(id: number): Promise<Account | null> {
    const rows = await sql`SELECT * FROM accounts WHERE id = ${id}`;
    return (rows[0] as Account) || null;
  },

  async getPlayersByAccountId(accountId: number) {
    const rows = await sql`
      SELECT
        p.id, p.name, p.team_id, p.phone_number, p.account_id,
        COALESCE(t.league_id, p.league_id) AS league_id,
        COALESCE(t.name, 'Unknown') AS team_name,
        COALESCE(l.name, 'Unknown') AS league_name,
        (SELECT COALESCE(SUM(points), 0)::int FROM drinks WHERE player_id = p.id) AS total_points,
        (SELECT COUNT(*)::int FROM drinks WHERE player_id = p.id) AS drink_count
      FROM players p
      LEFT JOIN teams t ON t.id = p.team_id
      LEFT JOIN leagues l ON l.id = COALESCE(t.league_id, p.league_id)
      WHERE p.account_id = ${accountId}
    `;
    return rows;
  },

  async createSession(accountId: number, playerId: number | null): Promise<string> {
    const token = randomUUID();
    await sql`
      INSERT INTO sessions (token, account_id, player_id)
      VALUES (${token}, ${accountId}, ${playerId})
    `;
    return token;
  },

  async getSession(token: string): Promise<Session | null> {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const rows = await sql`
      SELECT * FROM sessions
      WHERE token = ${token}
      AND created_at > ${thirtyDaysAgo}::timestamptz
    `;
    if (rows.length === 0) return null;
    const row = rows[0];
    return {
      accountId: Number(row.account_id),
      playerId: row.player_id != null ? Number(row.player_id) : null,
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    };
  },

  async deleteSession(token: string): Promise<void> {
    await sql`DELETE FROM sessions WHERE token = ${token}`;
  },

  async updateSessionPlayer(token: string, playerId: number): Promise<void> {
    await sql`UPDATE sessions SET player_id = ${playerId} WHERE token = ${token}`;
  },

  async init() {
    return { success: true };
  },
};
