import { NextResponse } from 'next/server';
import { requireServerSession, resolveLeagueScope } from '@/lib/auth';
import { handleRouteError, positiveInteger } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireServerSession();
    const playerId = positiveInteger((await params).id, 'id');
    const player = await fileDb.getPlayer(playerId);
    if (!player) return NextResponse.json({ error: 'Player not found' }, { status: 404 });
    await resolveLeagueScope(auth, player.league_id);
    const { account_id: _accountId, phone_number: _phoneNumber, ...safe } = player;
    return NextResponse.json(safe);
  } catch (error) {
    return handleRouteError(error, 'Failed to fetch player');
  }
}
