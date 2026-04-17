import { NextResponse } from 'next/server';
import { fileDb } from '@/lib/file-db';
import { getServerSession } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const auth = await getServerSession();
    if (!auth) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { playerId } = await request.json();
    if (!playerId) {
      return NextResponse.json({ error: 'Player ID required' }, { status: 400 });
    }

    // Verify this player belongs to this account
    const players = await fileDb.getPlayersByAccountId(auth.session.accountId);
    const owned = players.find(p => p.id === playerId);
    if (!owned) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    await fileDb.updateSessionPlayer(auth.token, playerId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Select player error:', error);
    return NextResponse.json({ error: 'Failed to select player' }, { status: 500 });
  }
}
