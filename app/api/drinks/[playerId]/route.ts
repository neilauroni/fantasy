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
    const [drinks, water] = await Promise.all([
      fileDb.getDrinkHistory(playerId),
      fileDb.getWaterHistory(playerId),
    ]);
    const history = [...drinks, ...water]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 50);
    return NextResponse.json(history);
  } catch (error) {
    return handleRouteError(error, 'Failed to fetch drink history');
  }
}
