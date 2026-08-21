import { NextResponse } from 'next/server';
import { requireLeagueManager, requireServerSession } from '@/lib/auth';
import { ApiError, handleRouteError, positiveInteger, readJsonObject, requiredString } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

export async function POST(request: Request) {
  try {
    const auth = await requireServerSession();
    const body = await readJsonObject(request);
    const teamId = positiveInteger(body.teamId, 'teamId');
    const playerName = requiredString(body.playerName, 'Player name', { max: 80 });
    const team = await fileDb.getTeam(teamId);
    if (!team) return NextResponse.json({ error: 'Team not found' }, { status: 404 });
    const leagueId = Number(team.league_id);

    if (!auth.session.playerId && auth.session.pendingLeagueId === leagueId) {
      const player = await fileDb.joinTeamForOnboarding(teamId, playerName, auth.account.id, auth.token);
      if (!player) throw new ApiError(409, 'That player name is unavailable or belongs to another team', 'CONFLICT');
      return NextResponse.json({ ...player, claimedByCaller: true }, { status: 201 });
    }

    await requireLeagueManager(auth, leagueId);
    const player = await fileDb.addRosterPlayer(teamId, playerName);
    if (!player) return NextResponse.json({ error: 'Team not found' }, { status: 404 });
    return NextResponse.json({ ...player, claimedByCaller: false }, { status: 201 });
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
    await requireLeagueManager(auth, Number(team.league_id));
    await fileDb.updateTeamName(teamId, newName);
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(error, 'Failed to update team');
  }
}
