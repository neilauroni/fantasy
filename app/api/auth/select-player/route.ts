import { NextResponse } from 'next/server';
import { buildAuthState, requireServerSession } from '@/lib/auth';
import { ApiError, handleRouteError, positiveInteger, readJsonObject } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

/** @deprecated Use POST /api/auth/select-league with leagueId. */
export async function POST(request: Request) {
  try {
    const auth = await requireServerSession();
    const body = await readJsonObject(request);
    const playerId = positiveInteger(body.playerId, 'playerId');
    const selected = await fileDb.selectAccountPlayer(auth.token, auth.account.id, playerId);
    if (!selected) throw new ApiError(403, 'That player does not belong to this account', 'FORBIDDEN');
    auth.session.playerId = selected;
    auth.session.pendingLeagueId = null;
    return NextResponse.json({ success: true, ...(await buildAuthState(auth)) });
  } catch (error) {
    return handleRouteError(error, 'Failed to select player');
  }
}
