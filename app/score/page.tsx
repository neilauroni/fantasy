'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

interface Drink {
  id: number;
  drink_type: string;
  points: number;
  timestamp: string;
}

interface PlayerStats {
  total_points: number;
  drink_count: number;
  name: string;
  team_id: number | null;
  team_name: string | null;
}

interface HappyHourEvent {
  id: number;
  league_id: number;
  multiplier: number;
  remaining_ms: number;
}

export default function ScorePage() {
  const router = useRouter();
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [playerName, setPlayerName] = useState('');
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [drinkHistory, setDrinkHistory] = useState<Drink[]>([]);
  const [loading, setLoading] = useState(false);
  const [confirmDrink, setConfirmDrink] = useState<{ type: string; points: number; key: number } | null>(null);
  const toastTimeout = useRef<NodeJS.Timeout | null>(null);
  const [cooldown, setCooldown] = useState(false);
  const cooldownTimeout = useRef<NodeJS.Timeout | null>(null);

  const [canManage, setCanManage] = useState(false);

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
        checkManageAccess();
        const player = data.player;
        const league = data.league;
        setPlayerName(player.name);
        setPlayerId(player.id.toString());
        setStats({
          total_points: player.total_points,
          drink_count: player.drink_count,
          name: player.name,
          team_id: player.team_id ?? null,
          team_name: player.team_name,
        });

        fetch(`/api/drinks/${player.id}`)
          .then(r => r.ok ? r.json() : [])
          .then(history => setDrinkHistory(Array.isArray(history) ? history : []))
          .catch(() => {});

        if (league) {
          const leagueId = league.id.toString();
          checkHappyHour(leagueId);
          happyHourInterval.current = setInterval(() => checkHappyHour(leagueId), 10000);
        }
      })
      .catch(() => router.replace('/'));

    return () => {
      if (happyHourInterval.current) clearInterval(happyHourInterval.current);
      if (countdownInterval.current) clearInterval(countdownInterval.current);
    };
  }, [router]);

  // Only a league owner (locked or unlocked) or an administrator sees Manage.
  const checkManageAccess = async () => {
    try {
      const response = await fetch('/api/auth/manage-access');
      setCanManage(response.ok);
    } catch {
      setCanManage(false);
    }
  };

  const multiplier = happyHour ? happyHour.multiplier : 1;

  const addDrink = async (drinkType: 'beer' | 'wine' | 'shot') => {
    if (!playerId) return;
    if (cooldown) return;

    setLoading(true);
    setCooldown(true);
    if (cooldownTimeout.current) clearTimeout(cooldownTimeout.current);
    cooldownTimeout.current = setTimeout(() => setCooldown(false), 1500);

    const requestId = crypto.randomUUID();

    try {
      const response = await fetch('/api/drinks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          drink_type: drinkType,
          request_id: requestId,
        }),
      });

      if (response.ok) {
        const drink = await response.json();
        if (toastTimeout.current) clearTimeout(toastTimeout.current);
        setConfirmDrink({ type: drinkType, points: drink.points, key: Date.now() });
        toastTimeout.current = setTimeout(() => setConfirmDrink(null), 1800);
        await refreshPlayerStats(playerId!);
      } else if (response.status === 409) {
        // Stale selection or duplicate — refresh state
        await refreshPlayerStats(playerId!);
      }
    } catch (error) {
      console.error('Error adding drink:', error);
    }
    setLoading(false);
  };

  const deleteDrink = async (drinkId: number) => {
    if (!confirm('Remove this drink?')) return;

    try {
      const response = await fetch(`/api/drinks?id=${drinkId}`, {
        method: 'DELETE',
      });

      if (response.ok && playerId) {
        await refreshPlayerStats(playerId!);
      }
    } catch (error) {
      console.error('Error deleting drink:', error);
    }
  };

  const refreshPlayerStats = async (id: string) => {
    try {
      const response = await fetch(`/api/players/${id}`);
      if (response.ok) {
        const player = await response.json();
        setStats({
          total_points: player.total_points,
          drink_count: player.drink_count,
          name: player.name,
          team_id: player.team_id ?? null,
          team_name: player.team_name,
        });
        const historyResponse = await fetch(`/api/drinks/${id}`);
        if (historyResponse.ok) {
          const history = await historyResponse.json();
          setDrinkHistory(Array.isArray(history) ? history : []);
        }
      }
    } catch (error) {
      console.error('Error refreshing player stats:', error);
    }
  };

  const checkHappyHour = async (leagueId: string) => {
    try {
      const response = await fetch(`/api/events/active?leagueId=${leagueId}`);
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

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const drinkEmoji: Record<string, string> = {
    beer: '\u{1F37A}',
    wine: '\u{1F378}',
    shot: '\u{1F943}',
  };

  const drinkLabel: Record<string, string> = {
    beer: 'Beer/Seltzer',
    wine: 'Wine/Mixed',
    shot: 'Shot',
  };

  return (
    <div className="h-screen bg-app-bg flex flex-col overflow-hidden">
      {/* Toast */}
      {confirmDrink && (
        <div key={confirmDrink.key} className="fixed inset-x-0 z-50 flex justify-center pointer-events-none" style={{ top: 'calc(env(safe-area-inset-top) + 80px)' }}>
          <div className="animate-toast-life bg-app-card border border-app-separator rounded-2xl px-8 py-5 shadow-2xl text-center">
            <div className="text-4xl mb-2">{drinkEmoji[confirmDrink.type]}</div>
            <div className="text-white font-semibold text-base">{drinkLabel[confirmDrink.type]}</div>
            <div className="text-app-green font-bold text-2xl mt-1">+{confirmDrink.points} pts</div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-app-card/80 backdrop-blur-lg border-b border-app-separator shrink-0 z-40" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="px-5 py-3">
          <h1 className="text-lg font-bold text-white">{playerName || 'Loading...'}</h1>
          <p className="text-label-secondary text-sm">
            {stats && stats.team_id === null ? 'Free Agent' : stats?.team_name || 'Free Agent'}
          </p>
        </div>
      </header>

      {/* Happy Hour Banner */}
      {happyHour && (
        <div className="animate-pulse-glow bg-app-yellow/10 border-b border-app-yellow/20 text-center py-2.5 px-4 shrink-0">
          <div className="text-app-yellow font-bold text-sm">HAPPY HOUR &mdash; {happyHour.multiplier}X POINTS</div>
          <div className="text-app-yellow/70 text-xs font-medium">{formatCountdown(happyHour.remaining_ms)} remaining</div>
        </div>
      )}

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="px-4 pt-4" style={{ paddingBottom: 'max(96px, calc(76px + env(safe-area-inset-bottom)))' }}>
          {/* Stats */}
          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="bg-app-card rounded-2xl p-4 text-center">
              <div className="text-3xl font-bold text-app-accent">{stats?.total_points || 0}</div>
              <div className="text-label-secondary text-xs mt-1">Total Points</div>
            </div>
            <div className="bg-app-card rounded-2xl p-4 text-center">
              <div className="text-3xl font-bold text-app-blue">{stats?.drink_count || 0}</div>
              <div className="text-label-secondary text-xs mt-1">Total Drinks</div>
            </div>
          </div>

          {/* Drink Buttons */}
          <div className="grid grid-cols-3 gap-3 mb-6">
            {(['beer', 'wine', 'shot'] as const).map((type) => {
              const basePoints = type === 'beer' ? 1 : type === 'wine' ? 2 : 3;
              return (
                <button
                  key={type}
                  onClick={() => addDrink(type)}
                  disabled={loading || !playerId || cooldown}
                  className="relative overflow-hidden bg-app-card active:bg-app-elevated disabled:opacity-40 text-white rounded-2xl py-5 px-3 transition-all"
                >
                  {cooldown && (
                    <div className="absolute bottom-0 left-0 h-1 bg-app-green/40 animate-cooldown-fill rounded-b-2xl" />
                  )}
                  <div className="text-3xl mb-2">{drinkEmoji[type]}</div>
                  <div className="text-sm font-semibold">{drinkLabel[type]}</div>
                  <div className={`text-xs mt-1 ${multiplier > 1 ? 'text-app-yellow font-bold' : 'text-label-secondary'}`}>
                    {multiplier > 1 ? `${basePoints * multiplier} pts (${multiplier}X)` : `${basePoints} pt${basePoints > 1 ? 's' : ''}`}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Drink History */}
          <div className="bg-app-card rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-app-separator">
              <h2 className="text-base font-bold text-white">Recent Drinks</h2>
            </div>
            {drinkHistory.length === 0 ? (
              <div className="p-8 text-center text-label-secondary text-sm">
                No drinks yet. Tap a button above to get started!
              </div>
            ) : (
              <div className="divide-y divide-app-separator">
                {drinkHistory.map((drink) => (
                  <div key={drink.id} className="px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{drinkEmoji[drink.drink_type]}</span>
                      <div>
                        <div className="text-white text-sm font-medium capitalize">{drink.drink_type}</div>
                        <div className="text-label-tertiary text-xs">{formatTime(drink.timestamp)}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-app-accent font-semibold text-sm">+{drink.points}</span>
                      <button
                        onClick={() => deleteDrink(drink.id)}
                        className="text-label-quaternary active:text-app-red text-xs px-2 py-1 rounded-lg transition-colors"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Tab Bar */}
      <nav className="fixed bottom-0 inset-x-0 bg-app-card/90 backdrop-blur-xl border-t border-app-separator z-50">
        <div className="flex items-stretch justify-around max-w-lg mx-auto" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <button onClick={() => router.push('/dashboard')} className="flex-1 flex flex-col items-center pt-2 pb-1 text-label-tertiary active:text-app-accent transition-colors">
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="12" width="5" height="9" rx="1" />
              <rect x="9.5" y="4" width="5" height="17" rx="1" />
              <rect x="16" y="8" width="5" height="13" rx="1" />
            </svg>
            <span className="text-[10px] mt-0.5 font-medium">Leaderboard</span>
          </button>
          <button className="flex-1 flex flex-col items-center pt-2 pb-1 text-app-accent">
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
