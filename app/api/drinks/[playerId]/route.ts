import { NextResponse } from 'next/server';
import { requireActivePlayer, requireServerSession } from '@/lib/auth';
import { ApiError, handleRouteError, positiveInteger } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

export async function GET(_request: Request, { params }: { params: Promise<{ playerId: string }> }) {
  try {
    const auth = await requireServerSession();
    const active = await requireActivePlayer(auth);
    const playerId = positiveInteger((await params).playerId, 'playerId');
    if (playerId !== active.id) throw new ApiError(403, 'You can only view your own drink history', 'FORBIDDEN');
    return NextResponse.json(await fileDb.getDrinkHistory(playerId));
  } catch (error) {
    return handleRouteError(error, 'Failed to fetch drink history');
  }
}
