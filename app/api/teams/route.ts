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
      const teams = await fileDb.getTeams(leagueId ? parseInt(leagueId) : undefined);
      return NextResponse.json(teams);
    } catch (error) {
      console.error('Error fetching teams:', error);
      return NextResponse.json({ error: 'Failed to fetch teams' }, { status: 500 });
    }
  }

  try {
    let result;
    if (leagueId) {
      result = await sql`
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
        WHERE t.league_id = ${leagueId}
        GROUP BY t.id, t.name, t.league_id, t.created_at
        ORDER BY total_points DESC, t.name ASC
      `;
    } else {
      result = await sql`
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
        GROUP BY t.id, t.name, t.league_id, t.created_at
        ORDER BY total_points DESC, t.name ASC
      `;
    }

    // Ensure numeric types are properly converted (Postgres may return strings)
    const teams = result.rows.map(team => ({
      ...team,
      total_points: Number(team.total_points) || 0,
      player_count: Number(team.player_count) || 0,
    }));

    return NextResponse.json(teams);
  } catch (error) {
    console.error('Error fetching teams:', error);
    return NextResponse.json([]);
  }
}

export async function POST(request: Request) {
  try {
    const { name, players, league_id } = await request.json();

    if (!name || !players || !Array.isArray(players) || players.length < 1) {
      return NextResponse.json(
        { error: 'Team name and at least 1 player required' },
        { status: 400 }
      );
    }

    if (!league_id) {
      return NextResponse.json(
        { error: 'League ID is required' },
        { status: 400 }
      );
    }

    if (USE_MOCK_DB) {
      const auth = await getServerSession();
      const accountId = auth?.session.accountId ?? null;
      const playerData = players.map((p: any, i: number) => ({
        name: String(p),
        phone_number: '',
        account_id: i === 0 ? accountId : null,
      }));
      const result = await fileDb.createTeam(name, playerData, league_id);
      if ('error' in result) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      // Link session to the newly created primary player
      if (auth && result.primaryPlayerId) {
        await fileDb.updateSessionPlayer(auth.token, result.primaryPlayerId);
      }
      return NextResponse.json(result, { status: 201 });
    }

    // Check for duplicate player names
    for (const playerName of players) {
      const existing = await sql`SELECT id FROM players WHERE LOWER(name) = LOWER(${playerName}) LIMIT 1`;
      if (existing.rows.length > 0) {
        return NextResponse.json({ error: `Player name "${playerName}" is already taken` }, { status: 400 });
      }
    }

    const teamResult = await sql`
      INSERT INTO teams (name, league_id)
      VALUES (${name}, ${league_id})
      RETURNING id, name, league_id, created_at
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
