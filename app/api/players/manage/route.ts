import { NextResponse } from 'next/server';
import { requireManageAccess, requireServerSession } from '@/lib/auth';
import { ApiError, handleRouteError, positiveInteger, readJsonObject } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

export async function PATCH(request: Request) {
  try {
    const auth = await requireServerSession();
    const body = await readJsonObject(request);
    const playerId = positiveInteger(body.playerId, 'playerId');
    const newTeamId = positiveInteger(body.newTeamId, 'newTeamId');
    const player = await fileDb.getPlayer(playerId);
    if (!player) return NextResponse.json({ error: 'Player not found' }, { status: 404 });
    if (player.account_id == null) {
      throw new ApiError(409, 'Only registered users can be assigned to a team', 'REGISTERED_PLAYER_REQUIRED');
    }
    await requireManageAccess(auth, player.league_id);
    const moved = await fileDb.movePlayerToTeam(playerId, newTeamId);
    if (!moved) throw new ApiError(409, 'The destination team must be in the same league', 'CROSS_LEAGUE_MOVE');
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(error, 'Failed to move player');
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireServerSession();
    const playerId = positiveInteger(new URL(request.url).searchParams.get('id'), 'id');
    const player = await fileDb.getPlayer(playerId);
    if (!player) return NextResponse.json({ error: 'Player not found' }, { status: 404 });
    await requireManageAccess(auth, player.league_id);
    await fileDb.removePlayerFromTeam(playerId);
    return NextResponse.json({ success: true, unassigned: true });
  } catch (error) {
    return handleRouteError(error, 'Failed to remove player from team');
  }
}
