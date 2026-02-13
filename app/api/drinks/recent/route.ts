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
          COALESCE(SUM(d2.points), 0) AS player_total,
          COALESCE(SUM(d3.points), 0) AS team_total
        FROM drinks d
        JOIN players p ON d.player_id = p.id
        JOIN teams t ON p.team_id = t.id
        LEFT JOIN drinks d2 ON d2.player_id = p.id
        LEFT JOIN players tp ON tp.team_id = t.id
        LEFT JOIN drinks d3 ON d3.player_id = tp.id
        WHERE t.league_id = ${leagueId}
        GROUP BY d.id, p.name, t.name, d.drink_type, d.points, d.timestamp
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
          COALESCE(SUM(d2.points), 0) AS player_total,
          COALESCE(SUM(d3.points), 0) AS team_total
        FROM drinks d
        JOIN players p ON d.player_id = p.id
        JOIN teams t ON p.team_id = t.id
        LEFT JOIN drinks d2 ON d2.player_id = p.id
        LEFT JOIN players tp ON tp.team_id = t.id
        LEFT JOIN drinks d3 ON d3.player_id = tp.id
        GROUP BY d.id, p.name, t.name, d.drink_type, d.points, d.timestamp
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
