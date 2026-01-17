import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { USE_MOCK_DB } from '@/lib/db-config';
import { fileDb } from '@/lib/file-db';

// Move player to different team
export async function PATCH(request: Request) {
  try {
    const { playerId, newTeamId } = await request.json();

    if (!playerId || !newTeamId) {
      return NextResponse.json(
        { error: 'Player ID and new team ID required' },
        { status: 400 }
      );
    }

    if (USE_MOCK_DB) {
      const result = await fileDb.movePlayerToTeam(parseInt(playerId), parseInt(newTeamId));
      if (!result.success) {
        return NextResponse.json({ error: result.error }, { status: 404 });
      }
      return NextResponse.json({ success: true });
    }

    await sql`UPDATE players SET team_id = ${newTeamId} WHERE id = ${playerId}`;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error moving player:', error);
    return NextResponse.json({ error: 'Failed to move player' }, { status: 500 });
  }
}

// Remove player from team
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const playerId = searchParams.get('id');

    if (!playerId) {
      return NextResponse.json(
        { error: 'Player ID required' },
        { status: 400 }
      );
    }

    if (USE_MOCK_DB) {
      const result = await fileDb.removePlayerFromTeam(parseInt(playerId));
      if (!result.success) {
        return NextResponse.json({ error: result.error }, { status: 404 });
      }
      return NextResponse.json({ success: true });
    }

    // Note: Drinks are kept in the database for history
    await sql`DELETE FROM players WHERE id = ${playerId}`;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error removing player:', error);
    return NextResponse.json({ error: 'Failed to remove player' }, { status: 500 });
  }
}
