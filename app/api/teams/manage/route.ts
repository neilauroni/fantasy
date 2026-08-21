import { NextResponse } from 'next/server';
import { requireManageAccess, requireServerSession } from '@/lib/auth';
import { ApiError, handleRouteError, positiveInteger, readJsonObject, requiredString } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

export async function POST(request: Request) {
  try {
    const auth = await requireServerSession();
    const body = await readJsonObject(request);
    const teamId = positiveInteger(body.teamId, 'teamId');
    const playerId = positiveInteger(body.playerId, 'playerId');
    const team = await fileDb.getTeam(teamId);
    if (!team) return NextResponse.json({ error: 'Team not found' }, { status: 404 });
    const leagueId = Number(team.league_id);
    await requireManageAccess(auth, leagueId);

    const player = await fileDb.getPlayer(playerId);
    if (!player) return NextResponse.json({ error: 'Player not found' }, { status: 404 });
    if (player.account_id == null) {
      throw new ApiError(409, 'Only registered users can be assigned to a team', 'REGISTERED_PLAYER_REQUIRED');
    }
    if (player.league_id !== leagueId) {
      throw new ApiError(409, 'The player and team must be in the same league', 'CROSS_LEAGUE_MOVE');
    }
    if (player.team_id != null && player.team_id !== teamId) {
      throw new ApiError(409, 'The player is already assigned to another team', 'PLAYER_ALREADY_ASSIGNED');
    }
    if (player.team_id !== teamId) {
      const assigned = await fileDb.assignRegisteredFreeAgentToTeam(playerId, teamId);
      if (!assigned) throw new ApiError(409, 'Unable to assign that registered player', 'CONFLICT');
    }
    return NextResponse.json({ success: true, assigned: true, playerId, teamId });
  } catch (error) {
    return handleRouteError(error, 'Failed to add player');
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireServerSession();
    const body = await readJsonObject(request);
    const teamId = positiveInteger(body.teamId, 'teamId');
    const newName = requiredString(body.newName, 'Team name', { max: 80 });
    const team = await fileDb.getTeam(teamId);
    if (!team) return NextResponse.json({ error: 'Team not found' }, { status: 404 });
    await requireManageAccess(auth, Number(team.league_id));
    await fileDb.updateTeamName(teamId, newName);
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(error, 'Failed to update team');
  }
}
