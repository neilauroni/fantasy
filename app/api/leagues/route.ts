import { NextResponse } from 'next/server';
import { requireLeagueManager, requireServerSession } from '@/lib/auth';
import { handleRouteError, positiveInteger, readJsonObject, requiredString } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

export async function GET() {
  try {
    const auth = await requireServerSession();
    return NextResponse.json(await fileDb.getLeagues(auth.account.id, auth.account.is_admin));
  } catch (error) {
    return handleRouteError(error, 'Failed to fetch leagues');
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireServerSession();
    const body = await readJsonObject(request);
    const name = requiredString(body.name, 'League name', { max: 80 });
    const { owner_account_id: _ownerAccountId, ...league } = await fileDb.createLeague(
      name,
      auth.account.id,
      auth.token,
    );
    return NextResponse.json({ ...league, is_owner: true }, { status: 201 });
  } catch (error) {
    return handleRouteError(error, 'Failed to create league');
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireServerSession();
    const leagueId = positiveInteger(new URL(request.url).searchParams.get('id'), 'id');
    await requireLeagueManager(auth, leagueId);
    const deleted = await fileDb.deleteLeague(leagueId);
    if (!deleted) return NextResponse.json({ error: 'League not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(error, 'Failed to delete league');
  }
}
