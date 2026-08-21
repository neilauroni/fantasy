import { NextResponse } from 'next/server';
import { requireServerSession } from '@/lib/auth';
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
    const league = await fileDb.beginJoinLeague(code, auth.account.id, auth.token);
    if (league === 'already-member') throw new ApiError(409, 'You already belong to that league', 'ALREADY_MEMBER');
    if (!league) return NextResponse.json({ error: 'Invalid invite code' }, { status: 404 });
    const { owner_account_id: _ownerAccountId, ...safe } = league;
    return NextResponse.json({ ...safe, is_owner: false });
  } catch (error) {
    return handleRouteError(error, 'Failed to join league');
  }
}
