import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { USE_MOCK_DB } from '@/lib/db-config';
import { fileDb } from '@/lib/file-db';

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export async function GET() {
  if (USE_MOCK_DB) {
    try {
      const leagues = await fileDb.getLeagues();
      return NextResponse.json(leagues);
    } catch (error) {
      console.error('Error fetching leagues:', error);
      return NextResponse.json({ error: 'Failed to fetch leagues' }, { status: 500 });
    }
  }

  try {
    const result = await sql`
      SELECT
        l.id,
        l.name,
        l.invite_code,
        l.created_at,
        COUNT(DISTINCT t.id) as team_count,
        COUNT(DISTINCT p.id) as player_count
      FROM leagues l
      LEFT JOIN teams t ON l.id = t.league_id
      LEFT JOIN players p ON t.id = p.team_id
      GROUP BY l.id, l.name, l.invite_code, l.created_at
      ORDER BY l.created_at DESC
    `;
    return NextResponse.json(result.rows);
  } catch (error) {
    console.error('Error fetching leagues:', error);
    return NextResponse.json({ error: 'Failed to fetch leagues' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { name } = await request.json();

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'League name is required' }, { status: 400 });
    }

    if (USE_MOCK_DB) {
      const league = await fileDb.createLeague(name.trim());
      return NextResponse.json(league, { status: 201 });
    }

    const invite_code = generateInviteCode();
    const result = await sql`
      INSERT INTO leagues (name, invite_code)
      VALUES (${name.trim()}, ${invite_code})
      RETURNING id, name, invite_code, created_at
    `;

    return NextResponse.json(result.rows[0], { status: 201 });
  } catch (error) {
    console.error('Error creating league:', error);
    return NextResponse.json({ error: 'Failed to create league' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const leagueId = searchParams.get('id');

    if (!leagueId) {
      return NextResponse.json({ error: 'League ID required' }, { status: 400 });
    }

    if (USE_MOCK_DB) {
      const result = await fileDb.deleteLeague(parseInt(leagueId));
      if (!result.success) {
        return NextResponse.json({ error: result.error }, { status: 404 });
      }
      return NextResponse.json({ success: true });
    }

    // Delete all drinks for players in teams in this league
    await sql`
      DELETE FROM drinks
      WHERE player_id IN (
        SELECT p.id FROM players p
        JOIN teams t ON p.team_id = t.id
        WHERE t.league_id = ${leagueId}
      )
    `;

    // Delete all players in teams in this league
    await sql`
      DELETE FROM players
      WHERE team_id IN (
        SELECT id FROM teams WHERE league_id = ${leagueId}
      )
    `;

    // Delete all teams in this league
    await sql`DELETE FROM teams WHERE league_id = ${leagueId}`;

    // Delete the league
    await sql`DELETE FROM leagues WHERE id = ${leagueId}`;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting league:', error);
    return NextResponse.json({ error: 'Failed to delete league' }, { status: 500 });
  }
}
