import { NextResponse } from 'next/server';
import { requireManageAccess, requireServerSession, resolveLeagueScope } from '@/lib/auth';
import { ApiError, handleRouteError, optionalPositiveInteger, positiveInteger, readJsonObject, requiredString } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

export async function GET(request: Request) {
  try {
    const auth = await requireServerSession();
    const requested = optionalPositiveInteger(new URL(request.url).searchParams.get('leagueId'), 'leagueId');
    if (auth.account.is_admin && !requested) return NextResponse.json(await fileDb.getAllTeams());
    const leagueId = await resolveLeagueScope(auth, requested);
    return NextResponse.json(await fileDb.getTeams(leagueId));
  } catch (error) {
    return handleRouteError(error, 'Failed to fetch teams');
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireServerSession();
    const body = await readJsonObject(request);
    const name = requiredString(body.name, 'Team name', { max: 80 });
    if (body.players !== undefined && (!Array.isArray(body.players) || body.players.length > 0)) {
      throw new ApiError(
        400,
        'Teams must be created empty; assign registered league members by playerId',
        'REGISTERED_PLAYER_REQUIRED',
      );
    }
    const leagueId = positiveInteger(body.leagueId ?? body.league_id, 'leagueId');
    await requireManageAccess(auth, leagueId);
    const team = await fileDb.createTeam(name, leagueId);
    if (!team) return NextResponse.json({ error: 'League not found' }, { status: 404 });
    return NextResponse.json(team, { status: 201 });
  } catch (error) {
    return handleRouteError(error, 'Failed to create team');
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireServerSession();
    const teamId = positiveInteger(new URL(request.url).searchParams.get('id'), 'id');
    const team = await fileDb.getTeam(teamId);
    if (!team) return NextResponse.json({ error: 'Team not found' }, { status: 404 });
    await requireManageAccess(auth, Number(team.league_id));
    await fileDb.deleteTeam(teamId);
    return NextResponse.json({ success: true, playersUnassigned: true });
  } catch (error) {
    return handleRouteError(error, 'Failed to delete team');
  }
}
