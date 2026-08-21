import { NextResponse } from 'next/server';
import { requireLeagueManager, requireServerSession, resolveLeagueScope } from '@/lib/auth';
import { handleRouteError, positiveInteger } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

export async function GET(request: Request) {
  try {
    const auth = await requireServerSession();
    const leagueId = positiveInteger(new URL(request.url).searchParams.get('leagueId'), 'leagueId');
    await resolveLeagueScope(auth, leagueId);
    return NextResponse.json(await fileDb.getActiveEvent(leagueId));
  } catch (error) {
    return handleRouteError(error, 'Failed to check active event');
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireServerSession();
    const leagueId = positiveInteger(new URL(request.url).searchParams.get('leagueId'), 'leagueId');
    await requireLeagueManager(auth, leagueId);
    const result = await fileDb.createEvent(leagueId);
    if (!result) return NextResponse.json({ error: 'League not found' }, { status: 404 });
    return NextResponse.json(
      { ...result.event, already_active: result.alreadyActive },
      { status: result.alreadyActive ? 200 : 201 },
    );
  } catch (error) {
    return handleRouteError(error, 'Failed to trigger event');
  }
}
