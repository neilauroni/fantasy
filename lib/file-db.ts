// File-based database for local development
// Persists data to JSON file, similar to how Postgres works in production

import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';

const DB_FILE = path.join(process.cwd(), 'data', 'db.json');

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

interface DBData {
  leagues: League[];
  teams: Team[];
  players: Player[];
  drinks: Drink[];
  events: Event[];
  accounts: Account[];
  sessions: { [token: string]: Session };
  counters: {
    leagueId: number;
    teamId: number;
    playerId: number;
    drinkId: number;
    eventId: number;
    accountId: number;
  };
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Initialize DB file if it doesn't exist
function initDBFile() {
  const dataDir = path.join(process.cwd(), 'data');

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  if (!fs.existsSync(DB_FILE)) {
    const initialData: DBData = {
      leagues: [],
      teams: [],
      players: [],
      drinks: [],
      events: [],
      accounts: [],
      sessions: {},
      counters: {
        leagueId: 1,
        teamId: 1,
        playerId: 1,
        drinkId: 1,
        eventId: 1,
        accountId: 1,
      },
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2));
  }
}

// Read data from file
function readDB(): DBData {
  initDBFile();
  const data = fs.readFileSync(DB_FILE, 'utf-8');
  const parsed = JSON.parse(data);

  // Migrate old data: add leagues array and counter if missing
  if (!parsed.leagues) {
    parsed.leagues = [];
    parsed.counters.leagueId = 1;

    // If there are existing teams without league_id, create a default league
    if (parsed.teams.length > 0) {
      const defaultLeague: League = {
        id: parsed.counters.leagueId++,
        name: 'Default League',
        invite_code: generateInviteCode(),
        created_at: new Date(),
        next_happy_hour: null,
      };
      parsed.leagues.push(defaultLeague);

      // Assign all existing teams to the default league
      parsed.teams = parsed.teams.map((t: any) => ({
        ...t,
        league_id: t.league_id || defaultLeague.id,
      }));
    }

    // Save migration
    fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2));
  }

  // Migrate: add events array if missing
  if (!parsed.events) {
    parsed.events = [];
    parsed.counters.eventId = 1;
  }

  // Migrate: add next_happy_hour to leagues if missing
  parsed.leagues = (parsed.leagues || []).map((l: any) => ({
    ...l,
    next_happy_hour: l.next_happy_hour || null,
  }));

  // Migrate: add phone_number, account_id, league_id to players if missing
  parsed.players = parsed.players.map((p: any) => {
    const team = p.team_id ? parsed.teams.find((t: any) => t.id === p.team_id) : null;
    return {
      ...p,
      phone_number: p.phone_number || '',
      account_id: p.account_id ?? null,
      league_id: p.league_id ?? (team?.league_id ?? null),
    };
  });

  // Migrate: add accounts and sessions if missing
  if (!parsed.accounts) {
    parsed.accounts = [];
    parsed.counters.accountId = 1;
  }
  if (!parsed.sessions) {
    parsed.sessions = {};
  }

  // Clean up expired sessions (older than 30 days)
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  for (const token in parsed.sessions) {
    if (parsed.sessions[token].createdAt < thirtyDaysAgo) {
      delete parsed.sessions[token];
    }
  }

  // Convert date strings back to Date objects
  parsed.leagues = parsed.leagues.map((l: any) => ({
    ...l,
    created_at: new Date(l.created_at),
    next_happy_hour: l.next_happy_hour ? new Date(l.next_happy_hour) : null,
  }));

  parsed.teams = parsed.teams.map((t: any) => ({
    ...t,
    created_at: new Date(t.created_at),
  }));

  parsed.drinks = parsed.drinks.map((d: any) => ({
    ...d,
    timestamp: new Date(d.timestamp),
  }));

  parsed.events = (parsed.events || []).map((e: any) => ({
    ...e,
    started_at: new Date(e.started_at),
  }));

  return parsed;
}

// Write data to file
function writeDB(data: DBData) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

export const fileDb = {
  // Leagues
  async getLeagues() {
    const db = readDB();
    return db.leagues.map(league => {
      const leagueTeams = db.teams.filter(t => t.league_id === league.id);
      const teamCount = leagueTeams.length;
      const playerCount = db.players.filter(p =>
        leagueTeams.some(t => t.id === p.team_id)
      ).length;
      return { ...league, team_count: teamCount, player_count: playerCount };
    });
  },

  async createLeague(name: string) {
    const db = readDB();

    let invite_code = generateInviteCode();
    // Ensure uniqueness
    while (db.leagues.some(l => l.invite_code === invite_code)) {
      invite_code = generateInviteCode();
    }

    // First happy hour comes 10-20 minutes after league creation
    const firstHappyHourDelay = (10 + Math.random() * 10) * 60 * 1000;
    const league: League = {
      id: db.counters.leagueId++,
      name,
      invite_code,
      created_at: new Date(),
      next_happy_hour: new Date(Date.now() + firstHappyHourDelay),
    };
    db.leagues.push(league);
    writeDB(db);
    return league;
  },

  async getLeague(id: number) {
    const db = readDB();
    const league = db.leagues.find(l => l.id === id);
    if (!league) return null;

    const leagueTeams = db.teams.filter(t => t.league_id === id);
    const teamsWithPoints = leagueTeams.map(team => {
      const teamPlayers = db.players.filter(p => p.team_id === team.id);
      const teamPlayerIds = teamPlayers.map(p => p.id);
      const teamDrinks = db.drinks.filter(d => teamPlayerIds.includes(d.player_id));
      const total_points = teamDrinks.reduce((sum, d) => sum + d.points, 0);
      return { ...team, total_points, player_count: teamPlayers.length };
    }).sort((a, b) => b.total_points - a.total_points);

    return { ...league, teams: teamsWithPoints };
  },

  async joinLeague(inviteCode: string) {
    const db = readDB();
    const league = db.leagues.find(l => l.invite_code === inviteCode.toUpperCase());
    return league || null;
  },

  // Teams
  async getTeams(leagueId?: number) {
    const db = readDB();

    let filteredTeams = db.teams;
    if (leagueId) {
      filteredTeams = filteredTeams.filter(t => t.league_id === leagueId);
    }

    const teamsWithPoints = filteredTeams.map(team => {
      const teamPlayers = db.players.filter(p => p.team_id === team.id);
      const teamPlayerIds = teamPlayers.map(p => p.id);
      const teamDrinks = db.drinks.filter(d => teamPlayerIds.includes(d.player_id));
      const total_points = teamDrinks.reduce((sum, d) => sum + d.points, 0);

      return {
        ...team,
        total_points,
        player_count: teamPlayers.length,
      };
    }).sort((a, b) => b.total_points - a.total_points);

    return teamsWithPoints;
  },

  async createTeam(name: string, playerData: { name: string; phone_number: string; account_id?: number | null }[], leagueId: number) {
    const db = readDB();

    // Check for duplicate player names within this league (teams + unassigned)
    const leagueTeamIds = db.teams.filter(t => t.league_id === leagueId).map(t => t.id);
    const leaguePlayers = db.players.filter(p =>
      (p.team_id !== null && leagueTeamIds.includes(p.team_id)) ||
      (p.team_id === null && p.league_id === leagueId)
    );
    for (const p of playerData) {
      const existing = leaguePlayers.find(ep => ep.name.toLowerCase() === p.name.toLowerCase());
      if (existing) {
        return { error: `Player name "${p.name}" is already taken in this league` };
      }
    }

    const team: Team = {
      id: db.counters.teamId++,
      name,
      league_id: leagueId,
      created_at: new Date(),
    };
    db.teams.push(team);

    let primaryPlayerId: number | null = null;
    for (let i = 0; i < playerData.length; i++) {
      const p = playerData[i];
      const playerId = db.counters.playerId++;
      if (i === 0) primaryPlayerId = playerId;
      db.players.push({
        id: playerId,
        name: p.name,
        team_id: team.id,
        league_id: leagueId,
        phone_number: p.phone_number,
        account_id: p.account_id ?? null,
      });
    }

    writeDB(db);
    return { ...team, primaryPlayerId: primaryPlayerId! };
  },

  async getTeam(id: number) {
    const db = readDB();
    const team = db.teams.find(t => t.id === id);
    if (!team) return null;

    const teamPlayers = db.players.filter(p => p.team_id === id);
    const playersWithStats = teamPlayers.map(player => {
      const playerDrinks = db.drinks.filter(d => d.player_id === player.id);
      return {
        ...player,
        total_points: playerDrinks.reduce((sum, d) => sum + d.points, 0),
        drink_count: playerDrinks.length,
      };
    }).sort((a, b) => b.total_points - a.total_points);

    return {
      ...team,
      players: playersWithStats,
    };
  },

  // Players
  async getPlayers(leagueId?: number) {
    const db = readDB();

    let filteredPlayers = db.players;
    if (leagueId) {
      const leagueTeamIds = db.teams
        .filter(t => t.league_id === leagueId)
        .map(t => t.id);
      filteredPlayers = filteredPlayers.filter(p =>
        (p.team_id !== null && leagueTeamIds.includes(p.team_id)) ||
        (p.team_id === null && p.league_id === leagueId)
      );
    }

    return filteredPlayers.map(player => {
      const team = player.team_id ? db.teams.find(t => t.id === player.team_id) : null;
      const leagueId = team?.league_id ?? player.league_id;
      const league = leagueId ? db.leagues.find(l => l.id === leagueId) : undefined;
      const playerDrinks = db.drinks.filter(d => d.player_id === player.id);

      return {
        ...player,
        team_name: team?.name || null,
        league_id: leagueId,
        league_name: league?.name || 'Unknown',
        total_points: playerDrinks.reduce((sum, d) => sum + d.points, 0),
        drink_count: playerDrinks.length,
      };
    }).sort((a, b) => b.total_points - a.total_points);
  },

  async getPlayer(id: number) {
    const db = readDB();
    const player = db.players.find(p => p.id === id);
    if (!player) return null;

    const team = player.team_id ? db.teams.find(t => t.id === player.team_id) : null;
    const leagueId = team?.league_id ?? player.league_id;
    const playerDrinks = db.drinks.filter(d => d.player_id === player.id);

    return {
      ...player,
      team_name: team?.name || null,
      league_id: leagueId,
      total_points: playerDrinks.reduce((sum, d) => sum + d.points, 0),
      drink_count: playerDrinks.length,
    };
  },

  // Drinks
  async addDrink(player_id: number, drink_type: 'beer' | 'wine' | 'shot', points: number) {
    const db = readDB();

    const drink: Drink = {
      id: db.counters.drinkId++,
      player_id,
      drink_type,
      points,
      timestamp: new Date(),
    };
    db.drinks.push(drink);

    writeDB(db);
    return drink;
  },

  async getDrinkHistory(playerId: number) {
    const db = readDB();

    return db.drinks
      .filter(d => d.player_id === playerId)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 50);
  },

  async getRecentDrinks(leagueId?: number) {
    const db = readDB();

    let filteredDrinks = db.drinks;
    if (leagueId) {
      const leagueTeamIds = db.teams
        .filter(t => t.league_id === leagueId)
        .map(t => t.id);
      const leaguePlayerIds = db.players
        .filter(p =>
          (p.team_id !== null && leagueTeamIds.includes(p.team_id)) ||
          (p.team_id === null && p.league_id === leagueId)
        )
        .map(p => p.id);
      filteredDrinks = filteredDrinks.filter(d => leaguePlayerIds.includes(d.player_id));
    }

    return filteredDrinks
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 20)
      .map(drink => {
        const player = db.players.find(p => p.id === drink.player_id);
        const team = player?.team_id ? db.teams.find(t => t.id === player.team_id) : null;
        const playerDrinks = db.drinks.filter(d => d.player_id === drink.player_id);
        const playerTotal = playerDrinks.reduce((sum, d) => sum + d.points, 0);
        const teamPlayerIds = team
          ? db.players.filter(p => p.team_id === team.id).map(p => p.id)
          : [];
        const teamTotal = db.drinks
          .filter(d => teamPlayerIds.includes(d.player_id))
          .reduce((sum, d) => sum + d.points, 0);

        return {
          id: drink.id,
          player_name: player?.name || 'Unknown',
          team_name: team?.name || null,
          drink_type: drink.drink_type,
          points: drink.points,
          player_total: playerTotal,
          team_total: teamTotal,
          timestamp: drink.timestamp,
        };
      });
  },

  async deleteDrink(drinkId: number) {
    const db = readDB();
    const drinkIndex = db.drinks.findIndex(d => d.id === drinkId);

    if (drinkIndex === -1) {
      return { success: false, error: 'Drink not found' };
    }

    db.drinks.splice(drinkIndex, 1);
    writeDB(db);
    return { success: true };
  },

  async deleteTeam(teamId: number) {
    const db = readDB();
    const teamIndex = db.teams.findIndex(t => t.id === teamId);

    if (teamIndex === -1) {
      return { success: false, error: 'Team not found' };
    }

    // Get all players on this team
    const teamPlayerIds = db.players
      .filter(p => p.team_id === teamId)
      .map(p => p.id);

    // Delete all drinks for players on this team
    db.drinks = db.drinks.filter(d => !teamPlayerIds.includes(d.player_id));

    // Delete all players on this team
    db.players = db.players.filter(p => p.team_id !== teamId);

    // Delete the team
    db.teams.splice(teamIndex, 1);

    writeDB(db);
    return { success: true };
  },

  async addPlayerToTeam(teamId: number, playerName: string, phoneNumber: string = '', accountId?: number | null) {
    const db = readDB();
    const team = db.teams.find(t => t.id === teamId);

    if (!team) {
      return { success: false, error: 'Team not found' };
    }

    // Check for duplicate player name within this league (teams + unassigned)
    const leagueTeamIds = db.teams.filter(t => t.league_id === team.league_id).map(t => t.id);
    const existing = db.players.find(p =>
      p.name.toLowerCase() === playerName.toLowerCase() &&
      ((p.team_id !== null && leagueTeamIds.includes(p.team_id)) ||
       (p.team_id === null && p.league_id === team.league_id))
    );
    if (existing) {
      return { success: false, error: `Player name "${playerName}" is already taken in this league` };
    }

    const player: Player = {
      id: db.counters.playerId++,
      name: playerName,
      team_id: teamId,
      league_id: team.league_id,
      phone_number: phoneNumber,
      account_id: accountId ?? null,
    };

    db.players.push(player);
    writeDB(db);
    return { success: true, player };
  },

  async removePlayerFromTeam(playerId: number) {
    const db = readDB();
    const playerIndex = db.players.findIndex(p => p.id === playerId);

    if (playerIndex === -1) {
      return { success: false, error: 'Player not found' };
    }

    // Remove player (keep their drinks for history)
    db.players.splice(playerIndex, 1);
    writeDB(db);
    return { success: true };
  },

  async movePlayerToTeam(playerId: number, newTeamId: number) {
    const db = readDB();
    const player = db.players.find(p => p.id === playerId);
    const team = db.teams.find(t => t.id === newTeamId);

    if (!player) {
      return { success: false, error: 'Player not found' };
    }

    if (!team) {
      return { success: false, error: 'Team not found' };
    }

    // Move player to new team (drinks stay with the player)
    player.team_id = newTeamId;
    writeDB(db);
    return { success: true };
  },

  async deleteLeague(leagueId: number) {
    const db = readDB();
    const leagueIndex = db.leagues.findIndex(l => l.id === leagueId);

    if (leagueIndex === -1) {
      return { success: false, error: 'League not found' };
    }

    // Get all teams in this league
    const leagueTeamIds = db.teams
      .filter(t => t.league_id === leagueId)
      .map(t => t.id);

    // Get all players on those teams + unassigned players in this league
    const leaguePlayerIds = db.players
      .filter(p =>
        (p.team_id !== null && leagueTeamIds.includes(p.team_id)) ||
        (p.team_id === null && p.league_id === leagueId)
      )
      .map(p => p.id);

    // Delete all drinks for players in this league
    db.drinks = db.drinks.filter(d => !leaguePlayerIds.includes(d.player_id));

    // Delete all players in this league
    db.players = db.players.filter(p => !leaguePlayerIds.includes(p.id));

    // Delete all teams in this league
    db.teams = db.teams.filter(t => t.league_id !== leagueId);

    // Delete all events for this league
    db.events = db.events.filter(e => e.league_id !== leagueId);

    // Delete the league
    db.leagues.splice(leagueIndex, 1);

    writeDB(db);
    return { success: true };
  },

  async updateTeamName(teamId: number, newName: string) {
    const db = readDB();
    const team = db.teams.find(t => t.id === teamId);

    if (!team) {
      return { success: false, error: 'Team not found' };
    }

    team.name = newName;
    writeDB(db);
    return { success: true };
  },

  // Events
  async getActiveEvent(leagueId: number) {
    const db = readDB();
    const now = new Date();
    return db.events.find(e =>
      e.league_id === leagueId &&
      now.getTime() < new Date(e.started_at).getTime() + e.duration_ms
    ) || null;
  },

  async createEvent(leagueId: number, durationMs: number = 600000, multiplier: number = 2) {
    const db = readDB();
    const event: Event = {
      id: db.counters.eventId++,
      league_id: leagueId,
      started_at: new Date(),
      duration_ms: durationMs,
      multiplier,
    };
    db.events.push(event);

    // Set next happy hour to 45-60 minutes after this one ends
    const nextDelay = (45 + Math.random() * 15) * 60 * 1000;
    const league = db.leagues.find(l => l.id === leagueId);
    if (league) {
      league.next_happy_hour = new Date(Date.now() + durationMs + nextDelay);
    }

    writeDB(db);
    return event;
  },

  async getLeagueNextHappyHour(leagueId: number) {
    const db = readDB();
    const league = db.leagues.find(l => l.id === leagueId);
    return league?.next_happy_hour || null;
  },

  async getPlayersInLeague(leagueId: number) {
    const db = readDB();
    const leagueTeamIds = db.teams
      .filter(t => t.league_id === leagueId)
      .map(t => t.id);
    return db.players.filter(p =>
      (p.team_id !== null && leagueTeamIds.includes(p.team_id)) ||
      (p.team_id === null && p.league_id === leagueId)
    );
  },

  async getPlayerLeagueId(playerId: number) {
    const db = readDB();
    const player = db.players.find(p => p.id === playerId);
    if (!player) return null;
    if (player.league_id) return player.league_id;
    const team = player.team_id ? db.teams.find(t => t.id === player.team_id) : null;
    return team?.league_id || null;
  },

  async addUnassignedPlayer(leagueId: number, playerName: string, accountId?: number | null) {
    const db = readDB();

    // Check league exists
    const league = db.leagues.find(l => l.id === leagueId);
    if (!league) {
      return { success: false, error: 'League not found' };
    }

    // Check for duplicate name within league (teams + unassigned)
    const leagueTeamIds = db.teams.filter(t => t.league_id === leagueId).map(t => t.id);
    const existing = db.players.find(p =>
      p.name.toLowerCase() === playerName.toLowerCase() &&
      ((p.team_id !== null && leagueTeamIds.includes(p.team_id)) ||
       (p.team_id === null && p.league_id === leagueId))
    );
    if (existing) {
      return { success: false, error: `Player name "${playerName}" is already taken in this league` };
    }

    const player: Player = {
      id: db.counters.playerId++,
      name: playerName,
      team_id: null,
      league_id: leagueId,
      phone_number: '',
      account_id: accountId ?? null,
    };

    db.players.push(player);
    writeDB(db);
    return { success: true, player };
  },

  // Accounts & Sessions
  async checkUsernameAvailable(username: string): Promise<boolean> {
    const db = readDB();
    return !db.accounts.some(a => a.username.toLowerCase() === username.toLowerCase());
  },

  async createAccount(username: string, passwordHash: string): Promise<Account | { error: string }> {
    const db = readDB();
    if (db.accounts.some(a => a.username.toLowerCase() === username.toLowerCase())) {
      return { error: `Username "${username}" is already taken` };
    }
    const account: Account = {
      id: db.counters.accountId++,
      username,
      password_hash: passwordHash,
      created_at: new Date(),
    };
    db.accounts.push(account);
    writeDB(db);
    return account;
  },

  async findAccountByUsername(username: string): Promise<Account | null> {
    const db = readDB();
    return db.accounts.find(a => a.username.toLowerCase() === username.toLowerCase()) || null;
  },

  async getAccountById(id: number): Promise<Account | null> {
    const db = readDB();
    return db.accounts.find(a => a.id === id) || null;
  },

  async getPlayersByAccountId(accountId: number) {
    const db = readDB();
    const players = db.players.filter(p => p.account_id === accountId);
    return players.map(player => {
      const team = db.teams.find(t => t.id === player.team_id);
      const league = team ? db.leagues.find(l => l.id === team.league_id) : undefined;
      const playerDrinks = db.drinks.filter(d => d.player_id === player.id);
      return {
        ...player,
        team_name: team?.name || 'Unknown',
        league_id: team?.league_id,
        league_name: league?.name || 'Unknown',
        total_points: playerDrinks.reduce((sum, d) => sum + d.points, 0),
        drink_count: playerDrinks.length,
      };
    });
  },

  async createSession(accountId: number, playerId: number | null): Promise<string> {
    const token = randomUUID();
    const db = readDB();
    db.sessions[token] = { accountId, playerId, createdAt: new Date().toISOString() };
    writeDB(db);
    return token;
  },

  async getSession(token: string): Promise<Session | null> {
    const db = readDB();
    return db.sessions[token] || null;
  },

  async deleteSession(token: string): Promise<void> {
    const db = readDB();
    delete db.sessions[token];
    writeDB(db);
  },

  async updateSessionPlayer(token: string, playerId: number): Promise<void> {
    const db = readDB();
    if (db.sessions[token]) {
      db.sessions[token].playerId = playerId;
      writeDB(db);
    }
  },

  // Initialize
  async init() {
    initDBFile();
    return { success: true };
  },
};
