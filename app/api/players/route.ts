import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { USE_MOCK_DB } from '@/lib/db-config';
import { fileDb } from '@/lib/file-db';
import { getServerSession } from '@/lib/auth';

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
          COALESCE(l.name, 'Unknown') as league_name,
          CAST(COALESCE(SUM(d.points), 0) AS INTEGER) as total_points,
          CAST(COUNT(d.id) AS INTEGER) as drink_count
        FROM players p
        LEFT JOIN teams t ON p.team_id = t.id
        LEFT JOIN leagues l ON t.league_id = l.id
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
          COALESCE(l.name, 'Unknown') as league_name,
          CAST(COALESCE(SUM(d.points), 0) AS INTEGER) as total_points,
          CAST(COUNT(d.id) AS INTEGER) as drink_count
        FROM players p
        LEFT JOIN teams t ON p.team_id = t.id
        LEFT JOIN leagues l ON t.league_id = l.id
        LEFT JOIN drinks d ON p.id = d.player_id
        GROUP BY p.id, p.name, p.team_id, t.name, t.league_id, l.name
        ORDER BY total_points DESC
      `;
    }

    return NextResponse.json(result.rows);
  } catch (error) {
    console.error('Error fetching players:', error);
    return NextResponse.json([]);
  }
}

export async function POST(request: Request) {
  try {
    const { playerName, leagueId } = await request.json();

    if (!playerName?.trim() || !leagueId) {
      return NextResponse.json({ error: 'Player name and league ID required' }, { status: 400 });
    }

    if (USE_MOCK_DB) {
      const auth = await getServerSession();
      const accountId = auth?.session.accountId ?? null;
      const result = await fileDb.addUnassignedPlayer(parseInt(leagueId), playerName.trim(), accountId);
      if (!result.success) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      if (auth && result.player) {
        await fileDb.updateSessionPlayer(auth.token, result.player.id);
      }
      return NextResponse.json(result.player, { status: 201 });
    }

    return NextResponse.json({ error: 'Not supported in Postgres mode' }, { status: 501 });
  } catch (error) {
    console.error('Error creating unassigned player:', error);
    return NextResponse.json({ error: 'Failed to create player' }, { status: 500 });
  }
}
