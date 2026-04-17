import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { USE_MOCK_DB } from '@/lib/db-config';
import fs from 'fs';
import path from 'path';

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const secret = searchParams.get('secret');

    // Simple authentication - you should change this secret!
    const RESET_SECRET = process.env.RESET_SECRET || 'change-me-in-production';

    if (secret !== RESET_SECRET) {
      return NextResponse.json(
        { error: 'Unauthorized - Invalid secret' },
        { status: 401 }
      );
    }

    if (USE_MOCK_DB) {
      // Reset file-based database
      const DB_FILE = path.join(process.cwd(), 'data', 'db.json');
      const initialData = {
        leagues: [],
        teams: [],
        players: [],
        drinks: [],
        events: [],
        counters: {
          leagueId: 1,
          teamId: 1,
          playerId: 1,
          drinkId: 1,
          eventId: 1,
        },
      };
      fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2));

      return NextResponse.json({
        message: 'File database reset successfully',
        mode: 'file',
      });
    }

    // Reset Postgres database (order matters due to foreign keys)
    await sql`DELETE FROM events`;
    await sql`DELETE FROM drinks`;
    await sql`DELETE FROM players`;
    await sql`DELETE FROM teams`;
    await sql`DELETE FROM leagues`;

    // Reset sequences (auto-increment IDs)
    await sql`ALTER SEQUENCE events_id_seq RESTART WITH 1`;
    await sql`ALTER SEQUENCE drinks_id_seq RESTART WITH 1`;
    await sql`ALTER SEQUENCE players_id_seq RESTART WITH 1`;
    await sql`ALTER SEQUENCE teams_id_seq RESTART WITH 1`;
    await sql`ALTER SEQUENCE leagues_id_seq RESTART WITH 1`;

    return NextResponse.json({
      message: 'Postgres database reset successfully',
      mode: 'postgres',
    });
  } catch (error) {
    console.error('Error resetting database:', error);
    return NextResponse.json(
      { error: 'Failed to reset database' },
      { status: 500 }
    );
  }
}
