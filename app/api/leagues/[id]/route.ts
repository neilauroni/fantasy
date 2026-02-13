import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { USE_MOCK_DB } from '@/lib/db-config';
import { fileDb } from '@/lib/file-db';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (USE_MOCK_DB) {
    try {
      const league = await fileDb.getLeague(parseInt(id));
      if (!league) {
        return NextResponse.json({ error: 'League not found' }, { status: 404 });
      }
      return NextResponse.json(league);
    } catch (error) {
      console.error('Error fetching league:', error);
      return NextResponse.json({ error: 'Failed to fetch league' }, { status: 500 });
    }
  }

  try {
    const leagueResult = await sql`
      SELECT id, name, invite_code, created_at
      FROM leagues
      WHERE id = ${id}
    `;

    if (leagueResult.rows.length === 0) {
      return NextResponse.json({ error: 'League not found' }, { status: 404 });
    }

    const league = leagueResult.rows[0];

    const teamsResult = await sql`
      SELECT
        t.id,
        t.name,
        t.league_id,
        t.created_at,
        CAST(COALESCE(SUM(d.points), 0) AS INTEGER) as total_points,
        COUNT(DISTINCT p.id) as player_count
      FROM teams t
      LEFT JOIN players p ON t.id = p.team_id
      LEFT JOIN drinks d ON p.id = d.player_id
      WHERE t.league_id = ${id}
      GROUP BY t.id, t.name, t.league_id, t.created_at
      ORDER BY total_points DESC
    `;

    return NextResponse.json({
      ...league,
      teams: teamsResult.rows.map(t => ({
        ...t,
        total_points: Number(t.total_points) || 0,
        player_count: Number(t.player_count) || 0,
      })),
    });
  } catch (error) {
    console.error('Error fetching league:', error);
    return NextResponse.json({ error: 'Failed to fetch league' }, { status: 500 });
  }
}
