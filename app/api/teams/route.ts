import { NextResponse } from 'next/server';
import { requireLeagueManager, requireServerSession, resolveLeagueScope } from '@/lib/auth';
import { ApiError, handleRouteError, optionalPositiveInteger, positiveInteger, readJsonObject, requiredString, stringArray } from '@/lib/api';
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
    const players = stringArray(body.players, 'players', { minItems: 1, maxItems: 50, maxLength: 80 });
    const leagueId = positiveInteger(body.league_id, 'league_id');
    const team = await fileDb.createTeamForOnboarding(name, players, leagueId, auth.account.id, auth.token);
    if (!team) {
      throw new ApiError(409, 'Unable to create team: membership or player name already exists', 'CONFLICT');
    }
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
    await requireLeagueManager(auth, Number(team.league_id));
    await fileDb.deleteTeam(teamId);
    return NextResponse.json({ success: true, playersUnassigned: true });
  } catch (error) {
    return handleRouteError(error, 'Failed to delete team');
  }
}
