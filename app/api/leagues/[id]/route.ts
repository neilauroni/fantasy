import { NextResponse } from 'next/server';
import { requireServerSession, resolveLeagueScope } from '@/lib/auth';
import { handleRouteError, positiveInteger } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireServerSession();
    const leagueId = positiveInteger((await params).id, 'id');
    await resolveLeagueScope(auth, leagueId);
    const league = await fileDb.getLeague(leagueId);
    if (!league) return NextResponse.json({ error: 'League not found' }, { status: 404 });
    const { owner_account_id, ...safe } = league;
    return NextResponse.json({ ...safe, is_owner: owner_account_id === auth.account.id });
  } catch (error) {
    return handleRouteError(error, 'Failed to fetch league');
  }
}
