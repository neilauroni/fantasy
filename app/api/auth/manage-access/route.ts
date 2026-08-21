import { createHash, timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import {
  hasManageAccess,
  requireActivePlayer,
  requireLeagueManager,
  requireServerSession,
} from '@/lib/auth';
import { ApiError, handleRouteError, readJsonObject } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

function accessResponse(
  authorized: boolean,
  passwordRequired: boolean,
  expiresAt: string | null,
): NextResponse {
  return NextResponse.json({ authorized, passwordRequired, expiresAt });
}

async function requireSelectedLeagueManager() {
  const auth = await requireServerSession();
  if (!auth.account.is_admin) {
    const player = await requireActivePlayer(auth);
    await requireLeagueManager(auth, player.league_id);
  }
  return auth;
}

function passwordMatches(value: string): boolean {
  const expected = process.env.MANAGE_PASSWORD;
  if (!expected) {
    throw new ApiError(503, 'Management access is not configured', 'MANAGE_AUTH_UNAVAILABLE');
  }
  const suppliedHash = createHash('sha256').update(value, 'utf8').digest();
  const expectedHash = createHash('sha256').update(expected, 'utf8').digest();
  return timingSafeEqual(suppliedHash, expectedHash);
}

export async function GET() {
  try {
    const auth = await requireSelectedLeagueManager();
    if (auth.account.is_admin) return accessResponse(true, false, null);
    const authorized = hasManageAccess(auth);
    return accessResponse(
      authorized,
      true,
      authorized ? auth.session.manageUnlockedUntil : null,
    );
  } catch (error) {
    return handleRouteError(error, 'Failed to check management access');
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireSelectedLeagueManager();
    if (auth.account.is_admin) return accessResponse(true, false, null);

    const body = await readJsonObject(request);
    if (typeof body.password !== 'string' || Buffer.byteLength(body.password, 'utf8') > 128) {
      throw new ApiError(403, 'Invalid management password', 'INVALID_MANAGE_PASSWORD');
    }
    if (!passwordMatches(body.password)) {
      throw new ApiError(403, 'Invalid management password', 'INVALID_MANAGE_PASSWORD');
    }

    const expiresAt = await fileDb.unlockManageSession(auth.token, auth.account.id);
    if (!expiresAt) throw new ApiError(401, 'Not authenticated', 'UNAUTHENTICATED');
    auth.session.manageUnlockedUntil = expiresAt;
    return accessResponse(true, true, expiresAt);
  } catch (error) {
    return handleRouteError(error, 'Failed to unlock management access');
  }
}

export async function DELETE() {
  try {
    const auth = await requireServerSession();
    await fileDb.lockManageSession(auth.token, auth.account.id);
    return accessResponse(auth.account.is_admin, !auth.account.is_admin, null);
  } catch (error) {
    return handleRouteError(error, 'Failed to lock management access');
  }
}
