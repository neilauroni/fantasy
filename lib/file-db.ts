// File-based database for local development
// Persists data to JSON file, similar to how Postgres works in production

import fs from 'fs';
import path from 'path';

const DB_FILE = path.join(process.cwd(), 'data', 'db.json');

export interface Team {
  id: number;
  name: string;
  created_at: Date;
}

export interface Player {
  id: number;
  name: string;
  team_id: number;
}

export interface Drink {
  id: number;
  player_id: number;
  drink_type: 'beer' | 'wine' | 'shot';
  points: number;
  timestamp: Date;
}

interface DBData {
  teams: Team[];
  players: Player[];
  drinks: Drink[];
  counters: {
    teamId: number;
    playerId: number;
    drinkId: number;
  };
}

// Initialize DB file if it doesn't exist
function initDBFile() {
  const dataDir = path.join(process.cwd(), 'data');

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  if (!fs.existsSync(DB_FILE)) {
    const initialData: DBData = {
      teams: [],
      players: [],
      drinks: [],
      counters: {
        teamId: 1,
        playerId: 1,
        drinkId: 1,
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

  // Convert date strings back to Date objects
  parsed.teams = parsed.teams.map((t: any) => ({
    ...t,
    created_at: new Date(t.created_at),
  }));

  parsed.drinks = parsed.drinks.map((d: any) => ({
    ...d,
    timestamp: new Date(d.timestamp),
  }));

  return parsed;
}

// Write data to file
function writeDB(data: DBData) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

export const fileDb = {
  // Teams
  async getTeams() {
    const db = readDB();

    const teamsWithPoints = db.teams.map(team => {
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

  async createTeam(name: string, playerNames: string[]) {
    const db = readDB();

    const team: Team = {
      id: db.counters.teamId++,
      name,
      created_at: new Date(),
    };
    db.teams.push(team);

    for (const playerName of playerNames) {
      db.players.push({
        id: db.counters.playerId++,
        name: playerName,
        team_id: team.id,
      });
    }

    writeDB(db);
    return team;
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
  async getPlayers() {
    const db = readDB();

    return db.players.map(player => {
      const team = db.teams.find(t => t.id === player.team_id);
      const playerDrinks = db.drinks.filter(d => d.player_id === player.id);

      return {
        ...player,
        team_name: team?.name || 'Unknown',
        total_points: playerDrinks.reduce((sum, d) => sum + d.points, 0),
        drink_count: playerDrinks.length,
      };
    }).sort((a, b) => b.total_points - a.total_points);
  },

  async getPlayer(id: number) {
    const db = readDB();
    const player = db.players.find(p => p.id === id);
    if (!player) return null;

    const team = db.teams.find(t => t.id === player.team_id);
    const playerDrinks = db.drinks.filter(d => d.player_id === player.id);

    return {
      ...player,
      team_name: team?.name || 'Unknown',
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

  async addPlayerToTeam(teamId: number, playerName: string) {
    const db = readDB();
    const team = db.teams.find(t => t.id === teamId);

    if (!team) {
      return { success: false, error: 'Team not found' };
    }

    const player: Player = {
      id: db.counters.playerId++,
      name: playerName,
      team_id: teamId,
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

  // Initialize
  async init() {
    initDBFile();
    return { success: true };
  },
};
