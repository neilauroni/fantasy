import { NextResponse } from 'next/server';
import { requireServerSession, resolveLeagueScope } from '@/lib/auth';
import { handleRouteError, positiveInteger } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireServerSession();
    const teamId = positiveInteger((await params).id, 'id');
    const team = await fileDb.getTeam(teamId);
    if (!team) return NextResponse.json({ error: 'Team not found' }, { status: 404 });
    await resolveLeagueScope(auth, Number(team.league_id));
    return NextResponse.json(team);
  } catch (error) {
    return handleRouteError(error, 'Failed to fetch team');
  }
}
