import { NextResponse } from 'next/server';
import { requireServerSession, resolveLeagueScope } from '@/lib/auth';
import { ApiError, handleRouteError, optionalPositiveInteger, positiveInteger, readJsonObject, requiredString } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

export async function GET(request: Request) {
  try {
    const auth = await requireServerSession();
    const requested = optionalPositiveInteger(new URL(request.url).searchParams.get('leagueId'), 'leagueId');
    if (auth.account.is_admin && !requested) return NextResponse.json(await fileDb.getAllPlayers());
    const leagueId = await resolveLeagueScope(auth, requested);
    return NextResponse.json(await fileDb.getPlayers(leagueId));
  } catch (error) {
    return handleRouteError(error, 'Failed to fetch players');
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireServerSession();
    const body = await readJsonObject(request);
    const playerName = requiredString(body.playerName, 'Player name', { max: 80 });
    const leagueId = positiveInteger(body.leagueId, 'leagueId');
    const existing = await fileDb.getPlayerByAccountAndLeague(auth.account.id, leagueId);
    if (existing) {
      await fileDb.selectAccountLeague(auth.token, auth.account.id, leagueId);
      return NextResponse.json({ ...existing, already_member: true });
    }
    const player = await fileDb.joinLeagueWithoutTeam(leagueId, playerName, auth.account.id, auth.token);
    if (!player) throw new ApiError(409, 'Unable to join: membership or player name already exists', 'CONFLICT');
    return NextResponse.json(player, { status: 201 });
  } catch (error) {
    return handleRouteError(error, 'Failed to create player');
  }
}
