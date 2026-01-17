import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { USE_MOCK_DB } from '@/lib/db-config';
import { fileDb } from '@/lib/file-db';

export async function GET() {
  if (USE_MOCK_DB) {
    try {
      const teams = await fileDb.getTeams();
      return NextResponse.json(teams);
    } catch (error) {
      console.error('Error fetching teams:', error);
      return NextResponse.json({ error: 'Failed to fetch teams' }, { status: 500 });
    }
  }

  try {
    const result = await sql`
      SELECT
        t.id,
        t.name,
        t.created_at,
        CAST(COALESCE(SUM(d.points), 0) AS INTEGER) as total_points,
        COUNT(DISTINCT p.id) as player_count
      FROM teams t
      LEFT JOIN players p ON t.id = p.team_id
      LEFT JOIN drinks d ON p.id = d.player_id
      GROUP BY t.id, t.name, t.created_at
      ORDER BY total_points DESC, t.name ASC
    `;

    // Ensure numeric types are properly converted (Postgres may return strings)
    const teams = result.rows.map(team => ({
      ...team,
      total_points: Number(team.total_points) || 0,
      player_count: Number(team.player_count) || 0,
    }));

    return NextResponse.json(teams);
  } catch (error) {
    console.error('Error fetching teams:', error);
    return NextResponse.json({ error: 'Failed to fetch teams' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { name, players } = await request.json();

    if (!name || !players || !Array.isArray(players) || players.length < 2) {
      return NextResponse.json(
        { error: 'Team name and at least 2 players required' },
        { status: 400 }
      );
    }

    if (USE_MOCK_DB) {
      const team = await fileDb.createTeam(name, players);
      return NextResponse.json(team, { status: 201 });
    }

    const teamResult = await sql`
      INSERT INTO teams (name)
      VALUES (${name})
      RETURNING id, name, created_at
    `;

    const team = teamResult.rows[0];

    for (const playerName of players) {
      await sql`
        INSERT INTO players (name, team_id)
        VALUES (${playerName}, ${team.id})
      `;
    }

    return NextResponse.json(team, { status: 201 });
  } catch (error) {
    console.error('Error creating team:', error);
    return NextResponse.json({ error: 'Failed to create team' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const teamId = searchParams.get('id');

    if (!teamId) {
      return NextResponse.json(
        { error: 'Team ID required' },
        { status: 400 }
      );
    }

    if (USE_MOCK_DB) {
      const result = await fileDb.deleteTeam(parseInt(teamId));
      if (!result.success) {
        return NextResponse.json({ error: result.error }, { status: 404 });
      }
      return NextResponse.json({ success: true });
    }

    // Delete all drinks for players on this team
    await sql`
      DELETE FROM drinks
      WHERE player_id IN (
        SELECT id FROM players WHERE team_id = ${teamId}
      )
    `;

    // Delete all players on this team
    await sql`DELETE FROM players WHERE team_id = ${teamId}`;

    // Delete the team
    await sql`DELETE FROM teams WHERE id = ${teamId}`;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting team:', error);
    return NextResponse.json({ error: 'Failed to delete team' }, { status: 500 });
  }
}
