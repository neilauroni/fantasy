import { NextResponse } from 'next/server';
import { requireActivePlayer, requireServerSession } from '@/lib/auth';
import { ApiError, handleRouteError, optionalUuid, positiveInteger, readJsonObject } from '@/lib/api';
import { fileDb } from '@/lib/file-db';
import { activeTeams, isPower, limitOf, msUntilNextRoll, placeOf, PowerRuleError } from '@/lib/powers';
import type { Player } from '@/lib/file-db';

async function powerView(player: Player) {
  const [state, feed] = await Promise.all([
    fileDb.settlePowers(player.league_id),
    fileDb.getPowerActions(player.league_id),
  ]);
  const { teams, nowMs } = state;
  const mine = teams.find(team => team.id === player.team_id);
  return {
    me: mine && {
      team_id: mine.id,
      name: mine.name,
      score: mine.score,
      place: placeOf(mine, teams),
      rolls: mine.rolls,
      limit: limitOf(mine, teams),
      next_roll_ms: msUntilNextRoll(mine, teams, nowMs),
      coaster: mine.coaster,
    },
    teams: activeTeams(teams)
      .map(team => ({
        id: team.id,
        name: team.name,
        score: team.score,
        place: placeOf(team, teams),
        safe_ms: Math.max(0, team.safeUntilMs - nowMs),
      }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)),
    // Coasters are secret: a team only ever sees its own.
    feed: feed.filter(action => action.power !== 'coaster' || action.actor_team_id === player.team_id),
  };
}

export async function GET() {
  try {
    const auth = await requireServerSession();
    return NextResponse.json(await powerView(await requireActivePlayer(auth)));
  } catch (error) {
    return handleRouteError(error, 'Failed to load rolls');
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireServerSession();
    const player = await requireActivePlayer(auth);
    const body = await readJsonObject(request);
    if (!isPower(body.power)) throw new ApiError(400, 'Unknown power', 'INVALID_POWER');
    const requestId = optionalUuid(body.request_id, 'request_id');
    if (!requestId) throw new ApiError(400, 'request_id is required', 'INVALID_INPUT');
    if (player.team_id == null) throw new ApiError(409, 'Join a team to use rolls', 'TEAM_REQUIRED');

    const action = await fileDb.usePower({
      leagueId: player.league_id,
      playerId: player.id,
      teamId: player.team_id,
      power: body.power,
      targetId: body.target_team_id == null ? undefined : positiveInteger(body.target_team_id, 'target_team_id'),
      requestId,
    });
    return NextResponse.json({ action, ...(await powerView(player)) }, { status: 201 });
  } catch (error) {
    if (error instanceof PowerRuleError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 409 });
    }
    return handleRouteError(error, 'Failed to use that roll');
  }
}
