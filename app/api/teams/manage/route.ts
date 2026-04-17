import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { USE_MOCK_DB } from '@/lib/db-config';
import { fileDb } from '@/lib/file-db';
import { getServerSession } from '@/lib/auth';

// Add player to team
export async function POST(request: Request) {
  try {
    const { teamId, playerName } = await request.json();

    if (!teamId || !playerName) {
      return NextResponse.json(
        { error: 'Team ID and player name required' },
        { status: 400 }
      );
    }

    if (USE_MOCK_DB) {
      const auth = await getServerSession();
      const accountId = auth?.session.accountId ?? null;
      const result = await fileDb.addPlayerToTeam(parseInt(teamId), playerName, '', accountId);
      if (!result.success) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      // Link session to the newly joined player
      if (auth && result.player) {
        await fileDb.updateSessionPlayer(auth.token, result.player.id);
      }
      return NextResponse.json(result.player, { status: 201 });
    }

    // Check for duplicate player name
    const existing = await sql`SELECT id FROM players WHERE LOWER(name) = LOWER(${playerName}) LIMIT 1`;
    if (existing.rows.length > 0) {
      return NextResponse.json({ error: `Player name "${playerName}" is already taken` }, { status: 400 });
    }

    const playerResult = await sql`
      INSERT INTO players (name, team_id)
      VALUES (${playerName}, ${teamId})
      RETURNING id, name, team_id
    `;

    return NextResponse.json(playerResult.rows[0], { status: 201 });
  } catch (error) {
    console.error('Error adding player:', error);
    return NextResponse.json({ error: 'Failed to add player' }, { status: 500 });
  }
}

// Update team name
export async function PATCH(request: Request) {
  try {
    const { teamId, newName } = await request.json();

    if (!teamId || !newName) {
      return NextResponse.json(
        { error: 'Team ID and new name required' },
        { status: 400 }
      );
    }

    if (USE_MOCK_DB) {
      const result = await fileDb.updateTeamName(parseInt(teamId), newName);
      if (!result.success) {
        return NextResponse.json({ error: result.error }, { status: 404 });
      }
      return NextResponse.json({ success: true });
    }

    await sql`UPDATE teams SET name = ${newName} WHERE id = ${teamId}`;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating team name:', error);
    return NextResponse.json({ error: 'Failed to update team name' }, { status: 500 });
  }
}
