'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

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
  player_count?: number;
  players?: Player[];
}

interface LeagueInfo {
  id: number;
  name: string;
  invite_code?: string;
}

interface HappyHourEvent {
  id: number;
  league_id: number;
  multiplier: number;
  remaining_ms: number;
}

interface RecentDrink {
  id: number;
  player_name: string;
  team_name: string;
  drink_type: string;
  points: number;
  player_total: number;
  team_total: number;
  timestamp: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const [teams, setTeams] = useState<Team[]>([]);
  const [expandedTeamId, setExpandedTeamId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [leagueId, setLeagueId] = useState<string | null>(null);
  const [leagueInfo, setLeagueInfo] = useState<LeagueInfo | null>(null);

  const [sessionPlayer, setSessionPlayer] = useState<any | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [canManage, setCanManage] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const [unassignedPlayers, setUnassignedPlayers] = useState<Player[]>([]);

  const [recentDrinks, setRecentDrinks] = useState<RecentDrink[]>([]);
  const tickerRef = useRef<HTMLDivElement>(null);
  const firstCopyRef = useRef<HTMLDivElement>(null);
  const tickerPositionRef = useRef(0);
  const tickerAnimationRef = useRef<number | null>(null);

  const [happyHour, setHappyHour] = useState<HappyHourEvent | null>(null);
  const happyHourInterval = useRef<NodeJS.Timeout | null>(null);
  const countdownInterval = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (!data || data.state !== 'ready') {
          router.replace('/');
          return;
        }
        const player = data.player;
        const league = data.league;
        setSessionPlayer(player);
        setIsAdmin(data.account?.isAdmin || false);
        checkManageAccess();

        if (league) {
          const lid = league.id.toString();
          setLeagueId(lid);
          setLeagueInfo(league);
          fetchRecentDrinks(lid);
          fetchUnassignedPlayers(lid);
          checkHappyHour(lid);
          happyHourInterval.current = setInterval(() => checkHappyHour(lid), 10000);
        }
      })
      .catch(() => router.replace('/'));

    return () => {
      if (happyHourInterval.current) clearInterval(happyHourInterval.current);
      if (countdownInterval.current) clearInterval(countdownInterval.current);
    };
  }, [router]);

  useEffect(() => {
    fetchTeams();
    if (leagueId) fetchUnassignedPlayers(leagueId);
    const interval = setInterval(() => {
      fetchTeams();
      if (leagueId) fetchUnassignedPlayers(leagueId);
    }, 5000);
    return () => clearInterval(interval);
  }, [leagueId]);

  useEffect(() => {
    if (!leagueId) return;
    const interval = setInterval(() => fetchRecentDrinks(leagueId), 10000);
    return () => clearInterval(interval);
  }, [leagueId]);

  useEffect(() => {
    const speed = 50;
    let lastTime = performance.now();

    const animate = (time: number) => {
      const delta = (time - lastTime) / 1000;
      lastTime = time;

      tickerPositionRef.current -= speed * delta;

      if (firstCopyRef.current) {
        const w = firstCopyRef.current.offsetWidth;
        if (w > 0 && Math.abs(tickerPositionRef.current) >= w) {
          tickerPositionRef.current += w;
        }
      }

      if (tickerRef.current) {
        tickerRef.current.style.transform = `translateX(${tickerPositionRef.current}px)`;
      }

      tickerAnimationRef.current = requestAnimationFrame(animate);
    };

    tickerAnimationRef.current = requestAnimationFrame(animate);

    return () => {
      if (tickerAnimationRef.current) {
        cancelAnimationFrame(tickerAnimationRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // The Manage tab is only reachable by a league owner (locked or unlocked)
  // or a global administrator; the server decides.
  const checkManageAccess = async () => {
    try {
      const response = await fetch('/api/auth/manage-access');
      setCanManage(response.ok);
    } catch {
      setCanManage(false);
    }
  };

  const fetchUnassignedPlayers = async (id: string) => {
    try {
      const response = await fetch(`/api/players?leagueId=${id}`);
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) {
          setUnassignedPlayers(data.filter((p: any) => p.team_id === null));
        }
      }
    } catch (error) {
      console.error('Error fetching unassigned players:', error);
    }
  };

  const fetchRecentDrinks = async (id: string) => {
    try {
      const response = await fetch(`/api/drinks/recent?leagueId=${id}`);
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) {
          setRecentDrinks(prev => {
            const prevKey = prev.map(d => `${d.id}:${d.player_total}:${d.team_total}`).join(',');
            const newKey = data.map((d: RecentDrink) => `${d.id}:${d.player_total}:${d.team_total}`).join(',');
            return prevKey === newKey ? prev : data;
          });
        }
      }
    } catch (error) {
      console.error('Error fetching recent drinks:', error);
    }
  };

  const checkHappyHour = async (lid: string) => {
    try {
      const response = await fetch(`/api/events/active?leagueId=${lid}`);
      const data = await response.json();
      if (data && data.remaining_ms > 0) {
        setHappyHour(data);
        if (countdownInterval.current) clearInterval(countdownInterval.current);
        countdownInterval.current = setInterval(() => {
          setHappyHour(prev => {
            if (!prev) return null;
            const newRemaining = prev.remaining_ms - 1000;
            if (newRemaining <= 0) {
              if (countdownInterval.current) clearInterval(countdownInterval.current);
              return null;
            }
            return { ...prev, remaining_ms: newRemaining };
          });
        }, 1000);
      } else {
        setHappyHour(null);
        if (countdownInterval.current) clearInterval(countdownInterval.current);
      }
    } catch (error) {
      console.error('Error checking happy hour:', error);
    }
  };

  const formatCountdown = (ms: number): string => {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const fetchTeams = async () => {
    try {
      const url = leagueId ? `/api/teams?leagueId=${leagueId}` : '/api/teams';
      const response = await fetch(url);
      if (!response.ok) return;
      const data = await response.json();
      if (!Array.isArray(data)) return;
      setTeams((prevTeams) =>
        data.map((team: Team) => {
          const prev = prevTeams.find((t) => t.id === team.id);
          return prev?.players ? { ...team, players: prev.players } : team;
        })
      );
    } catch (error) {
      console.error('Error fetching teams:', error);
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/');
  };

  const toggleTeam = async (teamId: number) => {
    if (expandedTeamId === teamId) {
      setExpandedTeamId(null);
      return;
    }

    try {
      const response = await fetch(`/api/teams/${teamId}`);
      if (!response.ok) return;
      const teamData = await response.json();

      setTeams((prevTeams) =>
        prevTeams.map((team) =>
          team.id === teamId ? { ...team, players: teamData.players } : team
        )
      );
      setExpandedTeamId(teamId);
    } catch (error) {
      console.error('Error fetching team details:', error);
    }
  };

  // The recent-drinks query returns the literal 'No team' for an unrostered
  // player, so a falsy check alone never catches free agents.
  const teamLabel = (name: string | null | undefined): string =>
    !name || name === 'No team' ? 'Free Agent' : name;

  const drinkEmoji: Record<string, string> = {
    beer: '\u{1F37A}',
    wine: '\u{1F378}',
    shot: '\u{1F943}',
  };

  const tickerTemplates: Record<string, ((name: string, pts: number, playerTotal: number, teamTotal: number) => string)[]> = {
    beer: [
      (name, pts, _pt, teamTotal) => `${name} logs a beer. ${pts} pt earned, team total now ${teamTotal}.`,
      (name, pts) => `${name} adds a beer to the stat sheet. ${pts} pt.`,
      (name, _pts, playerTotal) => `${name} with the beer, ${playerTotal} pts on the night.`,
      (name, pts, _pt, teamTotal) => `${name} records a beer. ${pts} pt, team sits at ${teamTotal}.`,
      (name, pts, playerTotal) => `${name} checks in with a beer for ${pts} pt. Now at ${playerTotal} total.`,
    ],
    wine: [
      (name, pts, _pt, teamTotal) => `${name} posts ${pts} pts off a wine. Team at ${teamTotal}.`,
      (name, pts, playerTotal) => `${name} with a wine for ${pts} pts. ${playerTotal} pts on the night.`,
      (name, pts) => `${name} logs a wine. ${pts} pts recorded.`,
      (name, pts, _pt, teamTotal) => `${name} puts up ${pts} pts with a wine. Team total ${teamTotal}.`,
      (name, pts, playerTotal) => `${name} adds a wine to the card. ${pts} pts, now at ${playerTotal}.`,
    ],
    shot: [
      (name, pts, _pt, teamTotal) => `${name} drops a shot for ${pts} pts. Team total rises to ${teamTotal}.`,
      (name, pts, playerTotal) => `${name} with the shot. ${pts} pts, ${playerTotal} on the night.`,
      (name, pts) => `${name} fires a shot. ${pts} pts on the board.`,
      (name, pts, _pt, teamTotal) => `${name} records a shot for ${pts} pts. Team now at ${teamTotal}.`,
      (name, pts, playerTotal) => `${name} puts away a shot. ${pts} pts, career night at ${playerTotal}.`,
    ],
  };

  const getTickerLine = (drink: RecentDrink): string => {
    const templates = tickerTemplates[drink.drink_type] || tickerTemplates.beer;
    const template = templates[drink.id % templates.length];
    return template(drink.player_name, drink.points, drink.player_total, drink.team_total);
  };

  const rankColors = ['text-yellow-400', 'text-gray-300', 'text-amber-600'];

  if (loading) {
    return (
      <div className="min-h-screen bg-app-bg flex items-center justify-center">
        <div className="text-label-secondary text-lg">Loading...</div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-app-bg flex flex-col overflow-hidden">
      {/* Header */}
      <header className="bg-app-card/80 backdrop-blur-lg border-b border-app-separator shrink-0 z-40" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="px-5 py-3 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-white">Fantasy Drinking</h1>
            {leagueInfo && (
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-label-secondary text-sm">{leagueInfo.name}</span>
                {leagueInfo.invite_code && (
                  <span className="text-label-quaternary text-[10px] font-mono bg-app-elevated px-1.5 py-0.5 rounded">
                    {leagueInfo.invite_code}
                  </span>
                )}
              </div>
            )}
          </div>

          {sessionPlayer && (
            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="w-9 h-9 bg-app-accent rounded-full flex items-center justify-center text-white text-sm font-semibold active:opacity-80 transition-opacity"
              >
                {sessionPlayer.name.charAt(0).toUpperCase()}
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-52 bg-app-card border border-app-separator rounded-2xl shadow-2xl overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-app-separator">
                    <p className="text-white text-sm font-semibold">{sessionPlayer.name}</p>
                    <p className="text-label-secondary text-xs">
                      {sessionPlayer.team_id === null ? 'Free Agent' : sessionPlayer.team_name || 'Free Agent'}
                    </p>
                  </div>
                  {isAdmin && (
                    <button
                      onClick={() => router.push('/admin')}
                      className="w-full text-left px-4 py-2.5 active:bg-app-elevated transition-colors text-label-secondary text-sm border-b border-app-separator"
                    >
                      Admin
                    </button>
                  )}
                  <button
                    onClick={signOut}
                    className="w-full text-left px-4 py-2.5 active:bg-app-elevated transition-colors text-app-red text-sm font-medium"
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Happy Hour Banner */}
      {happyHour && (
        <div className="animate-pulse-glow bg-app-yellow/10 border-b border-app-yellow/20 text-center py-2.5 px-4 shrink-0">
          <div className="text-app-yellow font-bold text-sm">HAPPY HOUR &mdash; {happyHour.multiplier}X POINTS</div>
          <div className="text-app-yellow/70 text-xs font-medium">{formatCountdown(happyHour.remaining_ms)} remaining</div>
        </div>
      )}

      {/* Ticker */}
      {recentDrinks.length > 0 && (
        <div className="bg-app-card border-b border-app-separator overflow-hidden shrink-0">
          <div className="flex items-center">
            <div className="bg-app-accent px-2.5 py-1.5 text-white text-[10px] font-bold uppercase tracking-wider shrink-0 z-10">
              Live
            </div>
            <div className="overflow-hidden flex-1">
              <div ref={tickerRef} className="whitespace-nowrap flex will-change-transform" style={{ width: 'max-content' }}>
                <div ref={firstCopyRef} className="flex shrink-0">
                  {recentDrinks.map((drink) => (
                    <span key={`a-${drink.id}`} className="inline-flex items-center px-3 py-1.5 text-xs">
                      <span className="mr-1.5">{drinkEmoji[drink.drink_type] || drinkEmoji.beer}</span>
                      <span className="text-app-accent font-semibold uppercase mr-1.5">{teamLabel(drink.team_name)}</span>
                      <span className="text-label-secondary">{getTickerLine(drink)}</span>
                      <span className="text-label-quaternary mx-3">|</span>
                    </span>
                  ))}
                </div>
                <div className="flex shrink-0" aria-hidden="true">
                  {recentDrinks.map((drink) => (
                    <span key={`b-${drink.id}`} className="inline-flex items-center px-3 py-1.5 text-xs">
                      <span className="mr-1.5">{drinkEmoji[drink.drink_type] || drinkEmoji.beer}</span>
                      <span className="text-app-accent font-semibold uppercase mr-1.5">{teamLabel(drink.team_name)}</span>
                      <span className="text-label-secondary">{getTickerLine(drink)}</span>
                      <span className="text-label-quaternary mx-3">|</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="px-4 pt-4" style={{ paddingBottom: 'max(96px, calc(76px + env(safe-area-inset-bottom)))' }}>
          {/* Stats Row */}
          <div className="grid grid-cols-3 gap-3 mb-5">
            <div className="bg-app-card rounded-2xl p-3 text-center">
              <div className="text-xl font-bold text-white">{teams.length}</div>
              <div className="text-[11px] text-label-secondary mt-0.5">Teams</div>
            </div>
            <div className="bg-app-card rounded-2xl p-3 text-center">
              <div className="text-xl font-bold text-app-accent">
                {teams.reduce((sum, team) => sum + (Number(team.total_points) || 0), 0)}
              </div>
              <div className="text-[11px] text-label-secondary mt-0.5">Total Points</div>
            </div>
            <div className="bg-app-card rounded-2xl p-3 text-center">
              <div className="text-sm font-bold text-app-green truncate">
                {teams[0]?.name || '\u2014'}
              </div>
              <div className="text-[11px] text-label-secondary mt-0.5">Leading</div>
            </div>
          </div>

          {/* Team Rankings */}
          <div className="bg-app-card rounded-2xl overflow-hidden mb-5">
            <div className="px-4 py-3 border-b border-app-separator">
              <h2 className="text-base font-bold text-white">Rankings</h2>
            </div>

            {teams.length === 0 ? (
              <div className="p-8 text-center text-label-secondary text-sm">
                No teams yet. Create your first team!
              </div>
            ) : (
              <div className="divide-y divide-app-separator">
                {teams.map((team, index) => (
                  <div key={team.id}>
                    <button
                      onClick={() => toggleTeam(team.id)}
                      className="w-full px-4 py-3.5 flex items-center active:bg-app-elevated/50 transition-colors"
                    >
                      <div className={`w-7 text-center text-lg font-bold ${rankColors[index] || 'text-label-tertiary'}`}>
                        {index + 1}
                      </div>

                      <div className="flex-1 ml-3 text-left">
                        <div className="text-white font-semibold text-[15px]">{team.name}</div>
                        <div className="text-label-tertiary text-xs">{Number(team.player_count) || 0} players</div>
                      </div>

                      <div className="text-right mr-3">
                        <div className="text-app-accent font-bold text-lg">{team.total_points || 0}</div>
                        <div className="text-label-quaternary text-[10px]">pts</div>
                      </div>

                      <svg
                        className={`w-4 h-4 text-label-tertiary transition-transform ${expandedTeamId === team.id ? 'rotate-180' : ''}`}
                        fill="none" stroke="currentColor" viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>

                    {expandedTeamId === team.id && team.players && (
                      <div className="px-4 pb-3">
                        <div className="bg-app-elevated/50 rounded-xl overflow-hidden divide-y divide-app-separator/50">
                          {team.players.map((player) => (
                            <div key={player.id} className="px-3 py-2.5 flex items-center justify-between">
                              <div className="flex items-center gap-2.5">
                                <div className="w-7 h-7 bg-app-tertiary rounded-full flex items-center justify-center text-white text-xs font-semibold">
                                  {player.name.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <div className="text-white text-sm font-medium">{player.name}</div>
                                  <div className="text-label-tertiary text-[11px]">{player.drink_count} drinks</div>
                                </div>
                              </div>
                              <div className="text-app-accent font-semibold text-sm">{player.total_points} pts</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Unassigned Players */}
          {unassignedPlayers.length > 0 && (
            <div className="bg-app-card rounded-2xl overflow-hidden mb-5">
              <div className="px-4 py-3 border-b border-app-separator">
                <h2 className="text-base font-bold text-white">Free Agents</h2>
              </div>
              <div className="divide-y divide-app-separator">
                {unassignedPlayers.map((player: any) => (
                  <div key={player.id} className="px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-app-elevated rounded-full flex items-center justify-center text-white text-sm font-semibold">
                        {player.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="text-white text-sm font-medium">{player.name}</div>
                        <div className="text-label-tertiary text-xs">{player.drink_count} drinks</div>
                      </div>
                    </div>
                    <div className="text-app-accent font-semibold">{player.total_points} pts</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Tab Bar */}
      <nav className="fixed bottom-0 inset-x-0 bg-app-card/90 backdrop-blur-xl border-t border-app-separator z-50">
        <div className="flex items-stretch justify-around max-w-lg mx-auto" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <button className="flex-1 flex flex-col items-center pt-2 pb-1 text-app-accent">
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="12" width="5" height="9" rx="1" />
              <rect x="9.5" y="4" width="5" height="17" rx="1" />
              <rect x="16" y="8" width="5" height="13" rx="1" />
            </svg>
            <span className="text-[10px] mt-0.5 font-medium">Leaderboard</span>
          </button>
          <button onClick={() => router.push('/score')} className="flex-1 flex flex-col items-center pt-2 pb-1 text-label-tertiary active:text-app-accent transition-colors">
            <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v8M8 12h8" />
            </svg>
            <span className="text-[10px] mt-0.5 font-medium">Score</span>
          </button>
          {canManage && (
            <button onClick={() => router.push('/manage')} className="flex-1 flex flex-col items-center pt-2 pb-1 text-label-tertiary active:text-app-accent transition-colors">
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
              </svg>
              <span className="text-[10px] mt-0.5 font-medium">Manage</span>
            </button>
          )}
        </div>
      </nav>
    </div>
  );
}
