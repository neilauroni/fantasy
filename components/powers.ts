'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type Power = 'point' | 'attack' | 'coaster' | 'wheel' | 'heist' | 'comeback';

export interface PowerAction {
  id: number;
  power: Power;
  actor_team_id: number | null;
  actor_name: string;
  target_team_id: number | null;
  target_name: string | null;
  detail: {
    die?: number;
    slice?: number;
    blocked?: boolean;
    changes: { teamId: number; name: string; points: number }[];
  };
  created_at: string;
}

export interface MyPowers {
  team_id: number;
  name: string;
  score: number;
  place: number;
  rolls: number;
  limit: number;
  next_roll_ms: number | null;
  coaster: boolean;
}

export interface RivalTeam {
  id: number;
  name: string;
  score: number;
  place: number;
  safe_ms: number;
}

export interface PowerView {
  me?: MyPowers;
  teams: RivalTeam[];
  feed: PowerAction[];
}

export const HEIST_COST = 3;
export const COMEBACK_COST = 4;

const COLORS = ['#7FB6F5', '#EBA0BC', '#E5C46B', '#86CBA6', '#E9A177', '#B9A5F0', '#7FD0D3', '#D3B08C'];

/** A stable color per team: league teams in id order walk through the palette, then spread around the color wheel. */
export function teamColor(teamId: number, teamIds: number[]): string {
  const index = Math.max(0, [...teamIds].sort((a, b) => a - b).indexOf(teamId));
  return COLORS[index] ?? `hsl(${Math.round(index * 137.5) % 360} 60% 72%)`;
}

export function ordinal(n: number): string {
  const tail = n % 100;
  if (tail >= 11 && tail <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}

export const rollsReady = (rolls: number) =>
  rolls === 0 ? 'No rolls yet' : `${rolls} ${rolls === 1 ? 'roll' : 'rolls'} ready`;

export function nextRollText(me: MyPowers): string {
  if (me.next_roll_ms == null) return 'Full, spend one to keep earning';
  return `Next in ${Math.max(1, Math.ceil(me.next_roll_ms / 60000))} min`;
}

export const plural = (n: number) => `${n} ${n === 1 ? 'point' : 'points'}`;

/** One feed line, told from the viewer's side. */
export function describeAction(action: PowerAction, myTeamId?: number): { title: string; sub: string } {
  const mine = action.actor_team_id != null && action.actor_team_id === myTeamId;
  const onMe = action.target_team_id != null && action.target_team_id === myTeamId;
  const who = mine ? 'You' : action.actor_name;
  const target = onMe ? 'you' : action.target_name ?? 'a team';
  const { changes, blocked, slice } = action.detail;
  const gained = changes.find(c => c.teamId === action.actor_team_id)?.points ?? 0;

  switch (action.power) {
    case 'point':
      return { title: `${who} took 1 point`, sub: 'The safe choice' };
    case 'coaster':
      return { title: 'You put up a Coaster', sub: 'Only you can see this' };
    case 'comeback':
      return { title: `${who} made a comeback`, sub: `Gained ${plural(gained)}` };
    case 'attack':
      if (blocked) {
        return onMe
          ? { title: `Your Coaster blocked ${action.actor_name}`, sub: 'No points lost. Coaster used up.' }
          : { title: `${who} attacked ${target}`, sub: 'Blocked by a Coaster' };
      }
      if (gained > 0) return { title: `${who} took ${gained} from ${target}`, sub: `Rolled a ${action.detail.die}` };
      return { title: `${who} attacked ${target}`, sub: 'Missed' };
    case 'heist':
      return { title: `${who} robbed ${target}`, sub: `Took ${plural(gained)}${blocked ? ' through a Coaster' : ''}` };
    case 'wheel':
      return { title: `${who} spun the wheel`, sub: wheelResult(slice ?? 0, changes, myTeamId) };
  }
}

export function wheelResult(slice: number, changes: PowerAction['detail']['changes'], myTeamId?: number): string {
  if (changes.length === 0) return 'Nobody had points to move';
  if (slice === 4) return 'Everyone else lost 1';
  return changes
    .map(c => `${c.teamId === myTeamId ? 'You' : c.name} ${c.points > 0 ? '+' : '-'}${Math.abs(c.points)}`)
    .join(', ');
}

export function clockTime(timestamp: string): string {
  return new Date(timestamp).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

/** Loads the viewer's rolls and keeps them fresh while the app is on screen. */
export function usePowers(pollMs = 15000) {
  const [view, setView] = useState<PowerView | null>(null);
  const [failed, setFailed] = useState(false);
  const requestNumber = useRef(0);

  const refresh = useCallback(async () => {
    const mine = ++requestNumber.current;
    try {
      const response = await fetch('/api/powers');
      if (!response.ok) throw new Error(String(response.status));
      const data = await response.json();
      if (mine === requestNumber.current) {
        setView(data);
        setFailed(false);
      }
    } catch {
      if (mine === requestNumber.current) setFailed(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, pollMs);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh, pollMs]);

  /** Spends rolls. The returned view replaces whatever a slower poll brings back. */
  const play = useCallback(async (power: Power, targetTeamId?: number): Promise<{ action: PowerAction; apply: () => void }> => {
    requestNumber.current += 1;
    const response = await fetch('/api/powers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ power, target_team_id: targetTeamId, request_id: crypto.randomUUID() }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
      refresh();
      throw new Error(data?.code === 'INTERNAL_ERROR' || !data?.error ? 'That didn\u2019t go through. Try again.' : data.error);
    }
    const { action, ...next } = data;
    return {
      action,
      apply: () => {
        requestNumber.current += 1;
        setView(next);
      },
    };
  }, [refresh]);

  return { view, failed, refresh, play };
}

export const wantsLessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
