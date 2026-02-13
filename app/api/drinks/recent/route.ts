import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { USE_MOCK_DB } from '@/lib/db-config';
import { fileDb } from '@/lib/file-db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const leagueId = searchParams.get('leagueId');

    if (USE_MOCK_DB) {
      const drinks = await fileDb.getRecentDrinks(
        leagueId ? parseInt(leagueId) : undefined
      );
      return NextResponse.json(drinks);
    }

    let result;
    if (leagueId) {
      result = await sql`
        SELECT
          d.id,
          p.name AS player_name,
          t.name AS team_name,
          d.drink_type,
          d.points,
          d.timestamp,
          (SELECT COALESCE(SUM(d2.points), 0) FROM drinks d2 WHERE d2.player_id = p.id) AS player_total,
          (SELECT COALESCE(SUM(d3.points), 0) FROM drinks d3 JOIN players tp ON d3.player_id = tp.id WHERE tp.team_id = t.id) AS team_total
        FROM drinks d
        JOIN players p ON d.player_id = p.id
        JOIN teams t ON p.team_id = t.id
        WHERE t.league_id = ${leagueId}
        ORDER BY d.timestamp DESC
        LIMIT 20
      `;
    } else {
      result = await sql`
        SELECT
          d.id,
          p.name AS player_name,
          t.name AS team_name,
          d.drink_type,
          d.points,
          d.timestamp,
          (SELECT COALESCE(SUM(d2.points), 0) FROM drinks d2 WHERE d2.player_id = p.id) AS player_total,
          (SELECT COALESCE(SUM(d3.points), 0) FROM drinks d3 JOIN players tp ON d3.player_id = tp.id WHERE tp.team_id = t.id) AS team_total
        FROM drinks d
        JOIN players p ON d.player_id = p.id
        JOIN teams t ON p.team_id = t.id
        ORDER BY d.timestamp DESC
        LIMIT 20
      `;
    }

    return NextResponse.json(result.rows);
  } catch (error) {
    console.error('Error fetching recent drinks:', error);
    return NextResponse.json(
      { error: 'Failed to fetch recent drinks' },
      { status: 500 }
    );
  }
}
