import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { USE_MOCK_DB } from '@/lib/db-config';
import { fileDb } from '@/lib/file-db';

export async function GET() {
  if (USE_MOCK_DB) {
    try {
      const players = await fileDb.getPlayers();
      return NextResponse.json(players);
    } catch (error) {
      console.error('Error fetching players:', error);
      return NextResponse.json({ error: 'Failed to fetch players' }, { status: 500 });
    }
  }

  try {
    const result = await sql`
      SELECT
        p.id,
        p.name,
        p.team_id,
        t.name as team_name,
        COALESCE(SUM(d.points), 0) as total_points,
        COUNT(d.id) as drink_count
      FROM players p
      JOIN teams t ON p.team_id = t.id
      LEFT JOIN drinks d ON p.id = d.player_id
      GROUP BY p.id, p.name, p.team_id, t.name
      ORDER BY total_points DESC
    `;

    return NextResponse.json(result.rows);
  } catch (error) {
    console.error('Error fetching players:', error);
    return NextResponse.json({ error: 'Failed to fetch players' }, { status: 500 });
  }
}
