import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { buildAuthState, setSessionCookie } from '@/lib/auth';
import { handleRouteError, readJsonObject, requiredString } from '@/lib/api';
import { SESSION_MAX_AGE_SECONDS } from '@/lib/constants';
import { fileDb } from '@/lib/file-db';

const DUMMY_PASSWORD_HASH = '$2b$10$C6UzMDM.H6dfI/f/IKxGhuoJRw4QyF9NAzbxm9vIaQK5Qx5F5wCcu';

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const username = requiredString(body.username, 'Username', { min: 3, max: 32 });
    if (typeof body.password !== 'string' || !body.password || Buffer.byteLength(body.password, 'utf8') > 72) {
      return NextResponse.json({ error: 'Invalid username or password' }, { status: 401 });
    }

    const account = await fileDb.findAccountByUsername(username);
    const valid = await bcrypt.compare(body.password, account?.password_hash ?? DUMMY_PASSWORD_HASH);
    if (!account || !valid) {
      return NextResponse.json({ error: 'Invalid username or password' }, { status: 401 });
    }

    const choices = await fileDb.getLeagueChoicesByAccountId(account.id);
    const selectedPlayerId = choices.length === 1 ? choices[0].playerId : null;
    const oldToken = (await cookies()).get('session')?.value;
    const token = await fileDb.replaceSession(account.id, selectedPlayerId, oldToken);
    await setSessionCookie(token);
    const now = new Date();

    const state = await buildAuthState({
      token,
      account,
      session: {
        accountId: account.id,
        playerId: selectedPlayerId,
        pendingLeagueId: null,
        createdAt: now.toISOString(),
        lastSeenAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000).toISOString(),
        manageUnlockedUntil: null,
        refreshCookie: false,
      },
    });
    return NextResponse.json(state);
  } catch (error) {
    return handleRouteError(error, 'Login failed');
  }
}
