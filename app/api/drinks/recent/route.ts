import { NextResponse } from 'next/server';
import { requireServerSession, resolveLeagueScope } from '@/lib/auth';
import { handleRouteError, optionalPositiveInteger } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

export async function GET(request: Request) {
  try {
    const auth = await requireServerSession();
    const requested = optionalPositiveInteger(new URL(request.url).searchParams.get('leagueId'), 'leagueId');
    const leagueId = await resolveLeagueScope(auth, requested);
    return NextResponse.json(await fileDb.getRecentDrinks(leagueId));
  } catch (error) {
    return handleRouteError(error, 'Failed to fetch recent drinks');
  }
}
