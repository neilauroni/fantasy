// Mock in-memory database for local development without Postgres
// This will be replaced with real Vercel Postgres in production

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

// In-memory storage
let teams: Team[] = [];
let players: Player[] = [];
let drinks: Drink[] = [];
let teamIdCounter = 1;
let playerIdCounter = 1;
let drinkIdCounter = 1;

export const mockDb = {
  // Teams
  async getTeams() {
    const teamsWithPoints = teams.map(team => {
      const teamPlayers = players.filter(p => p.team_id === team.id);
      const teamPlayerIds = teamPlayers.map(p => p.id);
      const teamDrinks = drinks.filter(d => teamPlayerIds.includes(d.player_id));
      const total_points = teamDrinks.reduce((sum, d) => sum + d.points, 0);

      return {
        ...team,
        total_points,
      };
    }).sort((a, b) => b.total_points - a.total_points);

    return teamsWithPoints;
  },

  async createTeam(name: string, playerNames: string[]) {
    const team: Team = {
      id: teamIdCounter++,
      name,
      created_at: new Date(),
    };
    teams.push(team);

    for (const playerName of playerNames) {
      players.push({
        id: playerIdCounter++,
        name: playerName,
        team_id: team.id,
      });
    }

    return team;
  },

  async getTeam(id: number) {
    const team = teams.find(t => t.id === id);
    if (!team) return null;

    const teamPlayers = players.filter(p => p.team_id === id);
    const playersWithStats = teamPlayers.map(player => {
      const playerDrinks = drinks.filter(d => d.player_id === player.id);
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
    return players.map(player => {
      const team = teams.find(t => t.id === player.team_id);
      const playerDrinks = drinks.filter(d => d.player_id === player.id);

      return {
        ...player,
        team_name: team?.name || 'Unknown',
        total_points: playerDrinks.reduce((sum, d) => sum + d.points, 0),
        drink_count: playerDrinks.length,
      };
    }).sort((a, b) => b.total_points - a.total_points);
  },

  async getPlayer(id: number) {
    const player = players.find(p => p.id === id);
    if (!player) return null;

    const team = teams.find(t => t.id === player.team_id);
    const playerDrinks = drinks.filter(d => d.player_id === player.id);

    return {
      ...player,
      team_name: team?.name || 'Unknown',
      total_points: playerDrinks.reduce((sum, d) => sum + d.points, 0),
      drink_count: playerDrinks.length,
    };
  },

  // Drinks
  async addDrink(player_id: number, drink_type: 'beer' | 'wine' | 'shot', points: number) {
    const drink: Drink = {
      id: drinkIdCounter++,
      player_id,
      drink_type,
      points,
      timestamp: new Date(),
    };
    drinks.push(drink);
    return drink;
  },

  async getDrinkHistory(playerId: number) {
    return drinks
      .filter(d => d.player_id === playerId)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 50);
  },

  // Initialize (no-op for mock)
  async init() {
    return { success: true };
  },
};
