import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { buildAuthState, setSessionCookie } from '@/lib/auth';
import { ApiError, handleRouteError, readJsonObject, requiredString } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const username = requiredString(body.username, 'Username', { min: 3, max: 32 });
    if (typeof body.password !== 'string' || body.password.length < 6) {
      throw new ApiError(400, 'Password must be at least 6 characters', 'INVALID_INPUT');
    }
    if (Buffer.byteLength(body.password, 'utf8') > 72) {
      throw new ApiError(400, 'Password must be at most 72 UTF-8 bytes', 'INVALID_INPUT');
    }

    const passwordHash = await bcrypt.hash(body.password, 10);
    const { account, token } = await fileDb.createAccountWithSession(username, passwordHash);
    await setSessionCookie(token);
    const state = await buildAuthState({
      token,
      account,
      session: {
        accountId: account.id,
        playerId: null,
        pendingLeagueId: null,
        createdAt: new Date().toISOString(),
      },
    });
    return NextResponse.json({ ...state, success: true, username: account.username }, { status: 201 });
  } catch (error) {
    return handleRouteError(error, 'Registration failed');
  }
}
