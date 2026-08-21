import { NextResponse } from 'next/server';
import { buildAuthState, requireServerSession } from '@/lib/auth';
import { ApiError, handleRouteError, readJsonObject, requiredString } from '@/lib/api';
import { INVITE_CODE_PATTERN } from '@/lib/constants';
import { fileDb } from '@/lib/file-db';

export async function POST(request: Request) {
  try {
    const auth = await requireServerSession();
    const body = await readJsonObject(request);
    const code = requiredString(body.invite_code, 'Invite code', { min: 6, max: 6 }).toUpperCase();
    if (!INVITE_CODE_PATTERN.test(code)) {
      throw new ApiError(400, 'Invite code has an invalid format', 'INVALID_INPUT');
    }
    const joined = await fileDb.joinLeagueAsFreeAgent(code, auth.account.id, auth.token);
    if (joined === 'already-member') throw new ApiError(409, 'You already belong to that league', 'ALREADY_MEMBER');
    if (joined === 'name-conflict') {
      throw new ApiError(409, 'Unable to create a unique league profile', 'PLAYER_NAME_CONFLICT');
    }
    if (!joined) return NextResponse.json({ error: 'Invalid invite code' }, { status: 404 });
    auth.session.playerId = joined.player_id;
    auth.session.pendingLeagueId = null;
    const {
      owner_account_id: _ownerAccountId,
      player_id: _playerId,
      player_name: _playerName,
      ...league
    } = joined;
    return NextResponse.json({
      success: true,
      ...league,
      is_owner: false,
      ...(await buildAuthState(auth)),
    });
  } catch (error) {
    return handleRouteError(error, 'Failed to join league');
  }
}
