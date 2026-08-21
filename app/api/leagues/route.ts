import { NextResponse } from 'next/server';
import { buildAuthState, requireManageAccess, requireServerSession } from '@/lib/auth';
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
    const created = await fileDb.createLeague(
      name,
      auth.account.id,
      auth.token,
    );
    auth.session.playerId = created.player_id;
    auth.session.pendingLeagueId = null;
    const {
      owner_account_id: _ownerAccountId,
      player_id: _playerId,
      player_name: _playerName,
      ...league
    } = created;
    return NextResponse.json(
      { success: true, ...league, is_owner: true, ...(await buildAuthState(auth)) },
      { status: 201 },
    );
  } catch (error) {
    return handleRouteError(error, 'Failed to create league');
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireServerSession();
    const leagueId = positiveInteger(new URL(request.url).searchParams.get('id'), 'id');
    await requireManageAccess(auth, leagueId);
    const deleted = await fileDb.deleteLeague(leagueId);
    if (!deleted) return NextResponse.json({ error: 'League not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(error, 'Failed to delete league');
  }
}
