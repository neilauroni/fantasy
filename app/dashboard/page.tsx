'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ActionIcon from '@/components/ActionIcon';
import { lobbyText, useCabo } from '@/components/cabo';
import HappyHourBanner from '@/components/HappyHourBanner';
import { BeerIcon, CardsIcon, ChevronDown, ChevronRight, DieIcon, ShotIcon, WineIcon } from '@/components/icons';
import {
  clockTime, describeAction, plural, rollsReady, teamColor, usePowers, type PowerAction,
} from '@/components/powers';
import TabBar from '@/components/TabBar';

interface Player {
  id: number;
  name: string;
  team_id: number | null;
  team_name?: string | null;
  total_points: number;
  drink_count: number;
}

interface Team {
  id: number;
  name: string;
  total_points: number;
  power_points?: number;
  player_count?: number;
}

interface LeagueInfo {
  id: number;
  name: string;
  invite_code?: string;
}

interface RecentDrink {
  id: number;
  player_name: string;
  drink_type: string;
  points: number;
  timestamp: string;
}

interface Recap {
  actions: PowerAction[];
  welcome: boolean;
}

const DRINK_NAMES: Record<string, string> = { beer: 'a beer', wine: 'a drink', shot: 'a shot' };

function DrinkIcon({ type }: { type: string }) {
  const Icon = type === 'wine' ? WineIcon : type === 'shot' ? ShotIcon : BeerIcon;
  return <Icon size={20} />;
}

const drinksText = (count: number) => `${count} ${count === 1 ? 'drink' : 'drinks'}`;

async function getList<T>(url: string): Promise<T[] | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const data = await response.json();
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [league, setLeague] = useState<LeagueInfo | null>(null);
  const [sessionPlayer, setSessionPlayer] = useState<Player | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [canManage, setCanManage] = useState(false);

  const [teams, setTeams] = useState<Team[]>([]);
  const [freeAgents, setFreeAgents] = useState<Player[]>([]);
  const [recentDrinks, setRecentDrinks] = useState<RecentDrink[]>([]);
  const [openTeam, setOpenTeam] = useState<{ id: number; players: Player[] } | null>(null);

  const [showUserMenu, setShowUserMenu] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const { view: powers } = usePowers(10000);
  const { table: cabo } = useCabo(10000);
  const [recap, setRecap] = useState<Recap | null>(null);
  const recapChecked = useRef(false);

  const leagueId = league?.id;

  useEffect(() => {
    fetch('/api/auth/me')
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (!data || data.state !== 'ready') {
          router.replace('/');
          return;
        }
        setSessionPlayer(data.player);
        setIsAdmin(Boolean(data.account?.isAdmin));
        setLeague(data.league);
        // The session doesn't carry the invite code, so ask the league itself.
        fetch(`/api/leagues/${data.league.id}`)
          .then(res => (res.ok ? res.json() : null))
          .then(full => full && setLeague(full))
          .catch(() => {});
      })
      .catch(() => router.replace('/'));

    // Only a league owner (locked or unlocked) or an administrator sees Manage;
    // the server decides.
    fetch('/api/auth/manage-access')
      .then(res => setCanManage(res.ok))
      .catch(() => setCanManage(false));
  }, [router]);

  const refresh = useCallback(async () => {
    if (!leagueId) return;
    const [nextTeams, players, drinks] = await Promise.all([
      getList<Team>(`/api/teams?leagueId=${leagueId}`),
      getList<Player>(`/api/players?leagueId=${leagueId}`),
      getList<RecentDrink>(`/api/drinks/recent?leagueId=${leagueId}`),
    ]);
    if (nextTeams) setTeams(nextTeams);
    if (players) setFreeAgents(players.filter(p => p.team_id === null));
    if (drinks) setRecentDrinks(drinks);
    setLoading(false);
  }, [leagueId]);

  useEffect(() => {
    refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, 5000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  useEffect(() => {
    const closeMenu = (event: MouseEvent) => {
      if (!userMenuRef.current?.contains(event.target as Node)) setShowUserMenu(false);
    };
    document.addEventListener('mousedown', closeMenu);
    return () => document.removeEventListener('mousedown', closeMenu);
  }, []);

  // On the first load, show what rivals did since this phone last looked.
  // Remembering that is a convenience, so storage failures are ignored.
  useEffect(() => {
    if (!powers || !leagueId) return;
    const key = `last-action-${leagueId}`;
    try {
      const seen = localStorage.getItem(key);
      if (!recapChecked.current && seen !== null) {
        const missed = powers.feed.filter(a => a.id > Number(seen) && a.actor_team_id !== powers.me?.team_id);
        if (missed.length) setRecap({ actions: missed, welcome: true });
      }
      localStorage.setItem(key, String(powers.feed[0]?.id ?? 0));
    } catch {
      // Private browsing can block storage.
    }
    recapChecked.current = true;
  }, [powers, leagueId]);

  useEffect(() => {
    if (!recap) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setRecap(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [recap]);

  const signOut = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/');
  };

  const toggleTeam = async (teamId: number) => {
    if (openTeam?.id === teamId) {
      setOpenTeam(null);
      return;
    }
    try {
      const response = await fetch(`/api/teams/${teamId}`);
      if (response.ok) setOpenTeam({ id: teamId, players: (await response.json()).players ?? [] });
    } catch (error) {
      console.error('Error fetching team details:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh bg-app-bg flex items-center justify-center">
        <p className="text-label-secondary text-lg">Loading</p>
      </div>
    );
  }

  const me = powers?.me;
  const myTeamId = sessionPlayer?.team_id ?? undefined;
  const teamIds = teams.map(team => team.id);
  const topScore = teams[0]?.total_points || 0;
  const placeOf = (team: Team) => 1 + teams.filter(other => other.total_points > team.total_points).length;
  const gapNote = (team: Team) => {
    if (!team.player_count) return 'No players yet';
    if (topScore === 0) return 'No points yet';
    const behind = topScore - team.total_points;
    if (behind > 0) return `${behind} behind`;
    return teams.filter(other => other.total_points === topScore).length > 1 ? 'Tied for the lead' : 'In the lead';
  };

  const latest: { key: string; icon: ReactNode; text: string; timestamp: string }[] = [
    ...recentDrinks.map(drink => ({
      key: `drink-${drink.id}`,
      icon: <DrinkIcon type={drink.drink_type} />,
      text: `${drink.player_name} had ${DRINK_NAMES[drink.drink_type] ?? 'a drink'}, +${drink.points}`,
      timestamp: drink.timestamp,
    })),
    ...(powers?.feed ?? []).map(action => ({
      key: `action-${action.id}`,
      icon: <ActionIcon action={action} />,
      text: describeAction(action, myTeamId).title,
      timestamp: action.created_at,
    })),
  ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 6);

  return (
    <div className="h-dvh bg-app-bg flex flex-col overflow-hidden tabular-nums">
      <header className="shrink-0 relative z-50" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="max-w-lg mx-auto px-5 pt-3 pb-3.5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[26px] leading-[30px] font-bold tracking-tight truncate">{league?.name ?? 'Fantasy Drinking'}</h1>
            {league?.invite_code && <p className="mt-[3px] text-sm text-label-secondary">Invite code {league.invite_code}</p>}
          </div>

          {sessionPlayer && (
            <div className="relative shrink-0" ref={userMenuRef}>
              <button
                type="button" onClick={() => setShowUserMenu(!showUserMenu)} aria-label="Open your menu" aria-expanded={showUserMenu}
                className="w-11 h-11 rounded-full flex items-center justify-center text-app-ink text-[17px] font-bold active:opacity-80"
                style={{ background: myTeamId ? teamColor(myTeamId, teamIds) : '#FF8A3D' }}
              >
                {sessionPlayer.name.charAt(0).toUpperCase()}
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-56 bg-app-elevated border border-app-separator rounded-2xl shadow-2xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-app-separator">
                    <p className="font-semibold truncate">{sessionPlayer.name}</p>
                    <p className="text-label-secondary text-sm truncate">
                      {sessionPlayer.team_id === null ? 'Free Agent' : sessionPlayer.team_name || 'Free Agent'}
                    </p>
                  </div>
                  {isAdmin && (
                    <button type="button" onClick={() => router.push('/admin')} className="w-full min-h-[48px] text-left px-4 active:bg-app-tertiary border-b border-app-separator">
                      Admin
                    </button>
                  )}
                  <button type="button" onClick={signOut} className="w-full min-h-[48px] text-left px-4 active:bg-app-tertiary text-app-red font-medium">
                    Sign out
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 overflow-y-auto min-h-0">
        <div className="max-w-lg mx-auto px-4 flex flex-col gap-3" style={{ paddingBottom: 'calc(76px + env(safe-area-inset-bottom))' }}>
          {leagueId && <HappyHourBanner leagueId={leagueId} />}

          {me && (
            <Link href="/rolls" className="min-h-[56px] px-4 rounded-2xl bg-app-card active:bg-app-elevated flex items-center gap-3">
              <DieIcon size={26} className={me.rolls ? 'text-app-accent' : 'text-label-secondary'} />
              <span className="flex-1 font-semibold">{rollsReady(me.rolls)}</span>
              {me.rolls > 0
                ? <span className="font-semibold text-app-accent">{me.rolls === 1 ? 'Use it' : 'Use them'}</span>
                : me.next_roll_ms != null && <span className="text-label-secondary">Next in {Math.max(1, Math.ceil(me.next_roll_ms / 60000))} min</span>}
              <ChevronRight size={16} className="text-label-secondary" />
            </Link>
          )}

          <section aria-label="Standings" className="rounded-2xl bg-app-card overflow-hidden divide-y divide-app-separator">
            {teams.length === 0 && (
              <p className="p-8 text-center text-label-secondary">No teams yet. The league owner can add them under Manage.</p>
            )}
            {teams.map(team => {
              const color = teamColor(team.id, teamIds);
              const open = openTeam?.id === team.id;
              const fromRolls = team.power_points ?? 0;
              return (
                <div key={team.id}>
                  <button
                    type="button" onClick={() => toggleTeam(team.id)} aria-expanded={open}
                    className="w-full min-h-[76px] px-4 py-3 grid grid-cols-[18px_36px_minmax(0,1fr)_auto_16px] gap-x-3 items-center text-left active:bg-app-elevated"
                  >
                    <span className="font-semibold text-label-secondary">{placeOf(team)}</span>
                    <span aria-hidden="true" className="w-9 h-9 rounded-full flex items-center justify-center text-[15px] font-bold text-app-ink" style={{ background: color }}>
                      {team.name.charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[17px] leading-[21px] font-semibold truncate">{team.name}</span>
                      <span className="block text-[13px] leading-[17px] mt-0.5 text-label-secondary">{gapNote(team)}</span>
                      <span className="block h-1 mt-1.5 rounded-full bg-app-separator overflow-hidden">
                        <span className="block h-full rounded-full motion-safe:transition-[width] duration-500" style={{ background: color, width: `${topScore ? (team.total_points / topScore) * 100 : 0}%` }} />
                      </span>
                    </span>
                    <span className="min-w-[36px] text-right text-[26px] font-bold">{team.total_points}</span>
                    <ChevronDown size={16} className={`text-label-secondary motion-safe:transition-transform ${open ? 'rotate-180' : ''}`} />
                  </button>

                  {open && (
                    <div className="px-4 pb-3 text-[15px]">
                      {openTeam.players.map(player => (
                        <div key={player.id} className="flex items-center justify-between gap-3 py-2 pl-[30px]">
                          <span className="min-w-0 truncate">{player.name} <span className="text-sm text-label-secondary">{drinksText(player.drink_count)}</span></span>
                          <span className="font-semibold">{player.total_points}</span>
                        </div>
                      ))}
                      {openTeam.players.length === 0 && <p className="py-2 pl-[30px] text-label-secondary">Nobody on this team yet</p>}
                      {fromRolls !== 0 && (
                        <div className="flex items-center justify-between gap-3 py-2 pl-[30px] text-label-soft">
                          <span>From rolls</span>
                          <span className="font-semibold">{fromRolls > 0 ? '+' : '-'}{Math.abs(fromRolls)}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          {cabo && (
            <Link href="/cabo" className="min-h-[62px] px-4 py-2 rounded-2xl bg-app-card active:bg-app-elevated flex items-center gap-3">
              <CardsIcon size={26} className={cabo.players.length ? 'text-app-accent' : 'text-label-secondary'} />
              <span className="flex-1 min-w-0">
                <span className="block font-semibold">Cabo</span>
                <span className="block text-sm text-label-secondary truncate">{lobbyText(cabo)}</span>
              </span>
              <span className="font-semibold text-app-accent">{cabo.seated ? 'Back to table' : cabo.players.length ? 'Join' : 'Play'}</span>
              <ChevronRight size={16} className="text-label-secondary" />
            </Link>
          )}

          {latest.length > 0 && (
            <section aria-label="Latest activity" className="rounded-2xl bg-app-card px-4 pt-2 pb-2.5">
              <div className="flex items-center justify-between min-h-[40px]">
                <h2 className="text-[15px] font-semibold text-label-secondary">Latest</h2>
                {!!powers?.feed.length && (
                  <button type="button" onClick={() => setRecap({ actions: powers.feed, welcome: false })} className="min-h-[40px] pl-4 text-[15px] font-semibold text-app-accent">
                    See all rolls
                  </button>
                )}
              </div>
              {latest.map(item => (
                <div key={item.key} className="flex items-center gap-3 min-h-[38px] py-1 text-[15px]">
                  <span className="text-app-accent">{item.icon}</span>
                  <span className="flex-1 min-w-0">{item.text}</span>
                  <span className="text-[13px] text-label-secondary whitespace-nowrap">{clockTime(item.timestamp)}</span>
                </div>
              ))}
            </section>
          )}

          {freeAgents.length > 0 && (
            <section aria-label="Free agents" className="rounded-2xl bg-app-card px-4 pt-3 pb-2">
              <h2 className="text-[15px] font-semibold text-label-secondary mb-1">Free agents</h2>
              {freeAgents.map(player => (
                <div key={player.id} className="flex items-center justify-between gap-3 min-h-[40px]">
                  <span className="min-w-0 truncate">{player.name} <span className="text-sm text-label-secondary">{drinksText(player.drink_count)}</span></span>
                  <span className="font-semibold">{player.total_points}</span>
                </div>
              ))}
            </section>
          )}
        </div>
      </main>

      <TabBar active="leaderboard" canManage={canManage} />

      {recap && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/65" onClick={() => setRecap(null)}>
          <section
            role="dialog" aria-modal="true" aria-labelledby="recap-title" onClick={event => event.stopPropagation()}
            className="w-full max-w-lg mx-auto max-h-[85dvh] flex flex-col bg-app-elevated rounded-t-3xl px-5 pt-6"
            style={{ paddingBottom: 'max(24px, calc(12px + env(safe-area-inset-bottom)))' }}
          >
            <h2 id="recap-title" className="text-2xl font-bold">{recap.welcome ? 'While you were away' : 'All rolls'}</h2>
            {recap.welcome && me && (
              <p className="mt-1 text-label-soft">
                {me.name} has {plural(me.score)} and {me.rolls === 0 ? 'no rolls yet' : rollsReady(me.rolls)}.
              </p>
            )}
            <div className="mt-2 flex-1 min-h-0 overflow-y-auto">
              {recap.actions.map(action => {
                const { title, sub } = describeAction(action, myTeamId);
                return (
                  <div key={action.id} className="grid grid-cols-[24px_minmax(0,1fr)_auto] gap-x-3.5 py-2.5">
                    <span className="text-app-accent"><ActionIcon action={action} size={24} /></span>
                    <span>
                      <span className="block font-semibold">{title}</span>
                      <span className="block text-sm text-label-soft">{sub}</span>
                    </span>
                    <span className="text-[13px] leading-6 text-label-secondary">{clockTime(action.created_at)}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex flex-col gap-2.5">
              {recap.welcome && !!me?.rolls && (
                <Link href="/rolls" className="min-h-[52px] rounded-xl bg-app-accent text-app-ink text-[17px] font-semibold flex items-center justify-center active:opacity-80">
                  {me.rolls === 1 ? 'Use your roll' : 'Use your rolls'}
                </Link>
              )}
              <button type="button" autoFocus onClick={() => setRecap(null)} className="min-h-[50px] rounded-xl bg-app-tertiary text-[17px] font-semibold">
                {recap.welcome && me?.rolls ? 'Save for later' : 'Close'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
