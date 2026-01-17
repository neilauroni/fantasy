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
      const team = await fileDb.getTeam(parseInt(id));
      if (!team) {
        return NextResponse.json({ error: 'Team not found' }, { status: 404 });
      }
      return NextResponse.json(team);
    }

    const teamResult = await sql`
      SELECT * FROM teams WHERE id = ${id}
    `;

    if (teamResult.rows.length === 0) {
      return NextResponse.json({ error: 'Team not found' }, { status: 404 });
    }

    const playersResult = await sql`
      SELECT
        p.id,
        p.name,
        p.team_id,
        COALESCE(SUM(d.points), 0) as total_points,
        COUNT(d.id) as drink_count
      FROM players p
      LEFT JOIN drinks d ON p.id = d.player_id
      WHERE p.team_id = ${id}
      GROUP BY p.id, p.name, p.team_id
      ORDER BY total_points DESC
    `;

    const team = {
      ...teamResult.rows[0],
      players: playersResult.rows,
    };

    return NextResponse.json(team);
  } catch (error) {
    console.error('Error fetching team:', error);
    return NextResponse.json({ error: 'Failed to fetch team' }, { status: 500 });
  }
}
