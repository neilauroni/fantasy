import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { USE_MOCK_DB } from '@/lib/db-config';
import { fileDb } from '@/lib/file-db';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const leagueId = searchParams.get('leagueId');

  if (USE_MOCK_DB) {
    try {
      const players = await fileDb.getPlayers(leagueId ? parseInt(leagueId) : undefined);
      return NextResponse.json(players);
    } catch (error) {
      console.error('Error fetching players:', error);
      return NextResponse.json({ error: 'Failed to fetch players' }, { status: 500 });
    }
  }

  try {
    let result;
    if (leagueId) {
      result = await sql`
        SELECT
          p.id,
          p.name,
          p.team_id,
          t.name as team_name,
          t.league_id,
          l.name as league_name,
          COALESCE(SUM(d.points), 0) as total_points,
          COUNT(d.id) as drink_count
        FROM players p
        JOIN teams t ON p.team_id = t.id
        JOIN leagues l ON t.league_id = l.id
        LEFT JOIN drinks d ON p.id = d.player_id
        WHERE t.league_id = ${leagueId}
        GROUP BY p.id, p.name, p.team_id, t.name, t.league_id, l.name
        ORDER BY total_points DESC
      `;
    } else {
      result = await sql`
        SELECT
          p.id,
          p.name,
          p.team_id,
          t.name as team_name,
          t.league_id,
          l.name as league_name,
          COALESCE(SUM(d.points), 0) as total_points,
          COUNT(d.id) as drink_count
        FROM players p
        JOIN teams t ON p.team_id = t.id
        JOIN leagues l ON t.league_id = l.id
        LEFT JOIN drinks d ON p.id = d.player_id
        GROUP BY p.id, p.name, p.team_id, t.name, t.league_id, l.name
        ORDER BY total_points DESC
      `;
    }

    return NextResponse.json(result.rows);
  } catch (error) {
    console.error('Error fetching players:', error);
    return NextResponse.json({ error: 'Failed to fetch players' }, { status: 500 });
  }
}
