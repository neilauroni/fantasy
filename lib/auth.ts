import { cookies } from 'next/headers';
import { ApiError } from './api';
import { SESSION_MAX_AGE_SECONDS } from './constants';
import { fileDb, type Account, type LeagueChoice, type Player, type Session } from './file-db';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface AuthContext {
  token: string;
  session: Session;
  account: Account;
}

export type PublicPlayer = Omit<Player, 'account_id' | 'phone_number'>;

export type AuthState =
  | {
      state: 'onboarding';
      account: { username: string; isAdmin: boolean };
      player: null;
      leagues: [];
      pendingLeague: { id: number; name: string; inviteCode: string } | null;
      needsOnboarding: true;
    }
  | {
      state: 'choose_league';
      account: { username: string; isAdmin: boolean };
      player: null;
      leagues: Array<{
        id: number;
        name: string;
        playerId: number;
        teamName: string;
        totalPoints: number;
      }>;
      /** Temporary compatibility field for the existing picker. */
      players: LeagueChoice[];
    }
  | {
      state: 'ready';
      account: { username: string; isAdmin: boolean };
      player: PublicPlayer;
      league: { id: number; name: string };
      redirect: '/dashboard';
    };

function publicPlayer(player: Player): PublicPlayer {
  const { account_id: _accountId, phone_number: _phoneNumber, ...safe } = player;
  return safe;
}

export async function getServerSession(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get('session')?.value;
  if (!token || !UUID_PATTERN.test(token)) return null;

  const session = await fileDb.getSession(token);
  if (!session) return null;
  const account = await fileDb.getAccountById(session.accountId);
  if (!account) return null;
  if (session.refreshCookie) await setSessionCookie(token);
  return { token, session, account };
}

export async function requireServerSession(): Promise<AuthContext> {
  const auth = await getServerSession();
  if (!auth) throw new ApiError(401, 'Not authenticated', 'UNAUTHENTICATED');
  return auth;
}

export async function requireActivePlayer(auth: AuthContext): Promise<Player> {
  if (!auth.session.playerId) {
    throw new ApiError(409, 'Select a league first', 'LEAGUE_SELECTION_REQUIRED');
  }
  const player = await fileDb.getOwnedPlayer(auth.account.id, auth.session.playerId);
  if (!player) {
    throw new ApiError(409, 'The selected league is no longer available', 'STALE_SELECTION');
  }
  return player;
}

export async function resolveLeagueScope(auth: AuthContext, requestedLeagueId?: number): Promise<number> {
  if (auth.account.is_admin && requestedLeagueId) return requestedLeagueId;

  if (auth.session.playerId) {
    const player = await requireActivePlayer(auth);
    if (requestedLeagueId && requestedLeagueId !== player.league_id) {
      throw new ApiError(403, 'That league is not selected', 'FORBIDDEN');
    }
    return player.league_id;
  }

  if (requestedLeagueId && auth.session.pendingLeagueId === requestedLeagueId) {
    return requestedLeagueId;
  }

  throw new ApiError(409, 'Select or join a league first', 'LEAGUE_SELECTION_REQUIRED');
}

export async function requireLeagueManager(auth: AuthContext, leagueId: number): Promise<void> {
  const allowed = await fileDb.accountCanManageLeague(auth.account.id, leagueId, auth.account.is_admin);
  if (!allowed) throw new ApiError(403, 'League owner or administrator access required', 'FORBIDDEN');
}

export function hasManageAccess(auth: AuthContext): boolean {
  if (auth.account.is_admin) return true;
  if (!auth.session.manageUnlockedUntil) return false;
  return new Date(auth.session.manageUnlockedUntil).getTime() > Date.now();
}

export async function requireManageAccess(auth: AuthContext, leagueId: number): Promise<void> {
  await requireLeagueManager(auth, leagueId);
  if (!hasManageAccess(auth)) {
    throw new ApiError(403, 'Management password required', 'MANAGE_AUTH_REQUIRED');
  }
}

export function requireAdministrator(auth: AuthContext): void {
  if (!auth.account.is_admin) {
    throw new ApiError(403, 'Administrator access required', 'FORBIDDEN');
  }
}

export async function buildAuthState(auth: AuthContext): Promise<AuthState> {
  const choices = await fileDb.getLeagueChoicesByAccountId(auth.account.id);
  const account = { username: auth.account.username, isAdmin: auth.account.is_admin };

  if (choices.length === 0) {
    const pending = auth.session.pendingLeagueId
      ? await fileDb.getLeague(auth.session.pendingLeagueId)
      : null;
    return {
      state: 'onboarding',
      account,
      player: null,
      leagues: [],
      pendingLeague: pending
        ? { id: Number(pending.id), name: String(pending.name), inviteCode: String(pending.invite_code) }
        : null,
      needsOnboarding: true,
    };
  }

  let selected = auth.session.playerId
    ? choices.find(choice => choice.playerId === auth.session.playerId)
    : undefined;

  if (!selected && choices.length === 1) {
    const selectedId = await fileDb.selectAccountLeague(auth.token, auth.account.id, choices[0].leagueId);
    if (selectedId) selected = choices[0];
  }

  if (!selected) {
    return {
      state: 'choose_league',
      account,
      player: null,
      leagues: choices.map(choice => ({
        id: choice.leagueId,
        name: choice.league_name,
        playerId: choice.playerId,
        teamName: choice.team_name,
        totalPoints: choice.total_points,
      })),
      players: choices,
    };
  }

  const player = await fileDb.getPlayer(selected.playerId);
  if (!player || player.account_id !== auth.account.id) {
    throw new ApiError(409, 'The selected league is no longer available', 'STALE_SELECTION');
  }

  return {
    state: 'ready',
    account,
    player: publicPlayer(player),
    league: { id: selected.leagueId, name: selected.league_name },
    redirect: '/dashboard',
  };
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set('session', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SESSION_MAX_AGE_SECONDS,
    expires: new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000),
    priority: 'high',
    path: '/',
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set('session', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 0,
    expires: new Date(0),
    priority: 'high',
    path: '/',
  });
}
