import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { USE_MOCK_DB } from '@/lib/db-config';
import { fileDb } from '@/lib/file-db';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (USE_MOCK_DB) {
      const player = await fileDb.getPlayer(parseInt(id));
      if (!player) {
        return NextResponse.json({ error: 'Player not found' }, { status: 404 });
      }
      return NextResponse.json(player);
    }

    const playerResult = await sql`
      SELECT
        p.id,
        p.name,
        p.team_id,
        t.name as team_name,
        t.league_id,
        COALESCE(SUM(d.points), 0) as total_points,
        COUNT(d.id) as drink_count
      FROM players p
      JOIN teams t ON p.team_id = t.id
      LEFT JOIN drinks d ON p.id = d.player_id
      WHERE p.id = ${id}
      GROUP BY p.id, p.name, p.team_id, t.name, t.league_id
    `;

    if (playerResult.rows.length === 0) {
      return NextResponse.json({ error: 'Player not found' }, { status: 404 });
    }

    return NextResponse.json(playerResult.rows[0]);
  } catch (error) {
    console.error('Error fetching player:', error);
    return NextResponse.json({ error: 'Failed to fetch player' }, { status: 500 });
  }
}
