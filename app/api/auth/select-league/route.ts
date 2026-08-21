import { NextResponse } from 'next/server';
import { buildAuthState, requireServerSession } from '@/lib/auth';
import { ApiError, handleRouteError, positiveInteger, readJsonObject } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

export async function POST(request: Request) {
  try {
    const auth = await requireServerSession();
    const body = await readJsonObject(request);
    const leagueId = positiveInteger(body.leagueId, 'leagueId');
    const playerId = await fileDb.selectAccountLeague(auth.token, auth.account.id, leagueId);
    if (!playerId) throw new ApiError(403, 'That league does not belong to this account', 'FORBIDDEN');
    auth.session.playerId = playerId;
    auth.session.pendingLeagueId = null;
    return NextResponse.json({ success: true, ...(await buildAuthState(auth)) });
  } catch (error) {
    return handleRouteError(error, 'Failed to select league');
  }
}
