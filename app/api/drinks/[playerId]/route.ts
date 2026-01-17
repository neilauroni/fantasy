import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { USE_MOCK_DB } from '@/lib/db-config';
import { fileDb } from '@/lib/file-db';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ playerId: string }> }
) {
  try {
    const { playerId } = await params;

    if (USE_MOCK_DB) {
      const drinks = await fileDb.getDrinkHistory(parseInt(playerId));
      return NextResponse.json(drinks);
    }

    const result = await sql`
      SELECT
        id,
        player_id,
        drink_type,
        points,
        timestamp
      FROM drinks
      WHERE player_id = ${playerId}
      ORDER BY timestamp DESC
      LIMIT 50
    `;

    return NextResponse.json(result.rows);
  } catch (error) {
    console.error('Error fetching drink history:', error);
    return NextResponse.json(
      { error: 'Failed to fetch drink history' },
      { status: 500 }
    );
  }
}
