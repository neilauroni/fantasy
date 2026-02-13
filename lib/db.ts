import { sql } from '@vercel/postgres';

export interface League {
  id: number;
  name: string;
  invite_code: string;
  created_at: Date;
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
  team_id: number;
}

export interface Drink {
  id: number;
  player_id: number;
  drink_type: 'beer' | 'wine' | 'shot';
  points: number;
  timestamp: Date;
}

export interface TeamWithPlayers extends Team {
  players: Player[];
  total_points: number;
}

export interface PlayerWithStats extends Player {
  total_points: number;
  drink_count: number;
}

export async function initDatabase() {
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS leagues (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        invite_code VARCHAR(10) UNIQUE NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS teams (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        league_id INTEGER REFERENCES leagues(id) ON DELETE CASCADE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS players (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        team_id INTEGER REFERENCES teams(id) ON DELETE CASCADE
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS drinks (
        id SERIAL PRIMARY KEY,
        player_id INTEGER REFERENCES players(id) ON DELETE CASCADE,
        drink_type VARCHAR(50) NOT NULL,
        points INTEGER NOT NULL,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS events (
        id SERIAL PRIMARY KEY,
        league_id INTEGER REFERENCES leagues(id) ON DELETE CASCADE,
        started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        duration_ms INTEGER NOT NULL DEFAULT 600000,
        multiplier INTEGER NOT NULL DEFAULT 2
      )
    `;

    // Migration: add league_id to teams if missing
    try {
      await sql`ALTER TABLE teams ADD COLUMN IF NOT EXISTS league_id INTEGER REFERENCES leagues(id) ON DELETE CASCADE`;
    } catch (e) {
      // Column may already exist
    }

    return { success: true };
  } catch (error) {
    console.error('Database initialization error:', error);
    return { success: false, error };
  }
}
