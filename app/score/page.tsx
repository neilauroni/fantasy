'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { HappyHourNotice, useHappyHour } from '@/components/HappyHourBanner';
import { BeerIcon, ChevronRight, DieIcon, ShotIcon, WaterIcon, WineIcon } from '@/components/icons';
import { clockTime, nextRollText, ordinal, rollsReady, usePowers } from '@/components/powers';
import TabBar from '@/components/TabBar';

const DRINKS = [
  { type: 'beer', label: 'Beer / seltzer', points: 1, Icon: BeerIcon },
  { type: 'wine', label: 'Wine / mixed', points: 2, Icon: WineIcon },
  { type: 'shot', label: 'Shot', points: 3, Icon: ShotIcon },
  { type: 'water', label: 'Water', points: 0, Icon: WaterIcon },
] as const;

type DrinkType = (typeof DRINKS)[number]['type'];

interface Drink {
  id: number;
  drink_type: DrinkType;
  points: number;
  timestamp: string;
}

interface PlayerStats {
  id: number;
  name: string;
  total_points: number;
  drink_count: number;
  team_id: number | null;
  team_name?: string | null;
}

const drinkKind = (type: DrinkType) => DRINKS.find(d => d.type === type) ?? DRINKS[0];

export default function ScorePage() {
  const router = useRouter();
  const [player, setPlayer] = useState<PlayerStats | null>(null);
  const [leagueId, setLeagueId] = useState<number>();
  const [canManage, setCanManage] = useState(false);
  const [history, setHistory] = useState<Drink[]>([]);

  const [saving, setSaving] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const [problem, setProblem] = useState('');
  const [toast, setToast] = useState<{ type: DrinkType; points: number; key: number } | null>(null);
  const cooldownTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const happyHour = useHappyHour(leagueId);
  const { view: powers, refresh: refreshPowers } = usePowers();
  const me = powers?.me;
  const playerId = player?.id;

  useEffect(() => {
    fetch('/api/auth/me')
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (!data || data.state !== 'ready') {
          router.replace('/');
          return;
        }
        setPlayer(data.player);
        setLeagueId(data.league?.id);
      })
      .catch(() => router.replace('/'));

    // Only a league owner (locked or unlocked) or an administrator sees Manage.
    fetch('/api/auth/manage-access')
      .then(res => setCanManage(res.ok))
      .catch(() => setCanManage(false));

    return () => {
      clearTimeout(cooldownTimer.current);
      clearTimeout(toastTimer.current);
    };
  }, [router]);

  const refreshHistory = useCallback(async () => {
    if (!playerId) return;
    try {
      const response = await fetch(`/api/drinks/${playerId}`);
      const data = response.ok ? await response.json() : null;
      if (Array.isArray(data)) setHistory(data);
    } catch (error) {
      console.error('Error loading drinks:', error);
    }
  }, [playerId]);

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

  const refreshAll = async () => {
    const [response] = await Promise.all([fetch(`/api/players/${playerId}`), refreshHistory(), refreshPowers()]);
    if (response.ok) setPlayer(await response.json());
  };

  const addDrink = async (type: DrinkType) => {
    if (!playerId || cooldown || saving) return;
    setSaving(true);
    setProblem('');
    setCooldown(true);
    clearTimeout(cooldownTimer.current);
    cooldownTimer.current = setTimeout(() => setCooldown(false), 1500);

    try {
      const response = await fetch('/api/drinks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ drink_type: type, request_id: crypto.randomUUID() }),
      });
      const drink = await response.json();
      if (!response.ok) {
        setProblem(drink.error);
        throw new Error(drink.error);
      }
      clearTimeout(toastTimer.current);
      setToast({ type, points: drink.points, key: Date.now() });
      toastTimer.current = setTimeout(() => setToast(null), 1800);
    } catch (error) {
      console.error('Error adding drink:', error);
      setProblem(message => message || 'That didn’t save. Check your signal, then tap it again.');
    }
    await refreshAll().catch(() => {});
    setSaving(false);
  };

  const removeDrink = async (drink: Drink) => {
    if (!confirm(`Remove this ${drinkKind(drink.drink_type).label.toLowerCase()}?`)) return;
    setProblem('');
    try {
      const response = await fetch(`/api/drinks?id=${drink.id}${drink.drink_type === 'water' ? '&type=water' : ''}`, { method: 'DELETE' });
      if (!response.ok && response.status !== 404) throw new Error(String(response.status));
      await refreshAll();
    } catch (error) {
      console.error('Error removing drink:', error);
      setProblem('That wasn’t removed. Check your signal, then try again.');
    }
  };

  const toastKind = toast && drinkKind(toast.type);
  const teamLine = me
    ? `${me.name}, ${ordinal(me.place)} place`
    : player ? (player.team_id === null ? 'Free Agent' : player.team_name || 'Free Agent') : '';

  return (
    <div className="h-dvh bg-app-bg flex flex-col overflow-hidden tabular-nums">
      {toast && toastKind && (
        <div key={toast.key} role="status" className="fixed inset-x-0 z-50 flex justify-center pointer-events-none" style={{ top: 'calc(env(safe-area-inset-top) + 84px)' }}>
          <div className="animate-toast-life bg-app-elevated border border-app-separator rounded-2xl px-6 py-4 shadow-2xl flex items-center gap-3">
            <toastKind.Icon size={28} className="text-app-accent" />
            <span className="text-[17px] font-semibold">{toastKind.label}{toast.points > 0 ? `, +${toast.points}` : ' logged'}</span>
          </div>
        </div>
      )}

      <header className="shrink-0" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="max-w-lg mx-auto px-5 pt-3 pb-4 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[26px] leading-[30px] font-bold tracking-tight truncate">{player?.name ?? 'Loading'}</h1>
            <p className="mt-[3px] min-h-[20px] text-sm text-label-secondary truncate">{teamLine}</p>
          </div>
          <p className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-[44px] leading-[44px] font-bold">{me ? me.score : player?.total_points ?? 0}</span>
            <span className="text-[15px] text-label-secondary">{me ? 'team points' : 'points'}</span>
          </p>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto min-h-0">
        <div className="max-w-lg mx-auto px-4 flex flex-col gap-3.5" style={{ paddingBottom: 'calc(76px + env(safe-area-inset-bottom))' }}>
          <HappyHourNotice happyHour={happyHour} />

          <section aria-label="Log a drink" className="grid grid-cols-2 gap-3">
            {DRINKS.map(({ type, label, points, Icon }) => (
              <button
                key={type} type="button" onClick={() => addDrink(type)} disabled={saving || cooldown || !playerId}
                className="relative overflow-hidden min-h-[112px] rounded-2xl bg-app-card active:bg-app-elevated disabled:opacity-50 p-4 flex flex-col justify-between items-start text-left"
              >
                {cooldown && <span aria-hidden="true" className="absolute bottom-0 left-0 h-1 bg-app-accent/60 animate-cooldown-fill" />}
                <Icon size={30} className="text-app-accent" />
                <span className="w-full flex items-baseline justify-between gap-2">
                  <span className="text-base font-semibold">{label}</span>
                  <span className={`text-[15px] ${happyHour && points ? 'text-app-yellow font-semibold' : 'text-label-soft'}`}>
                    +{points * (happyHour?.multiplier ?? 1)}
                  </span>
                </span>
              </button>
            ))}
          </section>

          {problem && <p role="alert" className="rounded-xl bg-app-elevated px-4 py-3 text-[15px]">{problem}</p>}

          {me && (
            <Link href="/rolls" className="rounded-2xl bg-app-card active:bg-app-elevated px-4 py-3.5 flex items-center gap-3.5">
              <DieIcon size={30} className={me.rolls ? 'text-app-accent' : 'text-label-secondary'} />
              <span className="flex-1">
                <span className="block text-[17px] leading-[22px] font-semibold">{rollsReady(me.rolls)}</span>
                <span className="block text-sm text-label-secondary">{nextRollText(me)}</span>
              </span>
              <ChevronRight size={16} className="text-label-secondary" />
            </Link>
          )}

          <section aria-label="Recent drinks" className="rounded-2xl bg-app-card px-4 pt-3 pb-1">
            <div className="flex items-baseline justify-between gap-3 mb-0.5">
              <h2 className="text-[15px] font-semibold text-label-secondary">Recent drinks</h2>
              {player && (
                <span className="text-sm text-label-secondary">
                  You: {player.total_points} from {player.drink_count} {player.drink_count === 1 ? 'drink' : 'drinks'}
                </span>
              )}
            </div>
            {history.length === 0 && <p className="py-6 text-center text-label-secondary">Nothing logged yet. Tap a button above.</p>}
            {history.map(drink => {
              const { label } = drinkKind(drink.drink_type);
              const time = clockTime(drink.timestamp);
              return (
                <div key={`${drink.drink_type === 'water' ? 'water' : 'drink'}-${drink.id}`} className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-2.5 items-center min-h-[46px]">
                  <span className="truncate"><span className="font-medium">{label}</span> <span className="text-sm text-label-secondary">{time}</span></span>
                  <span className="font-semibold">+{drink.points}</span>
                  <button type="button" onClick={() => removeDrink(drink)} aria-label={`Remove ${label} from ${time}`} className="min-h-[44px] pl-2 text-sm text-label-secondary active:text-app-red">
                    Remove
                  </button>
                </div>
              );
            })}
          </section>
        </div>
      </main>

      <TabBar active="score" canManage={canManage} />
    </div>
  );
}
