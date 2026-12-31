'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CaboEvent, CaboView } from '@/lib/cabo';

export type CaboTable = CaboView & { version: number; me_id: number };
export type CaboSeat = CaboTable['players'][number];

/** The league's Cabo table, kept fresh while the page is on screen. */
export function useCabo(everyMs = 1500) {
  const [table, setTable] = useState<CaboTable | null>(null);
  const [failed, setFailed] = useState(false);
  const newest = useRef(0);

  // A slow poll must never overwrite the result of a newer move.
  const accept = useCallback((next: CaboTable) => {
    if (next.version < newest.current) return;
    newest.current = next.version;
    setTable(next);
    setFailed(false);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/cabo');
      if (!response.ok) throw new Error(String(response.status));
      accept(await response.json());
    } catch {
      setFailed(true);
    }
  }, [accept]);

  useEffect(() => {
    refresh();
    const whenVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    const timer = setInterval(whenVisible, everyMs);
    document.addEventListener('visibilitychange', whenVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', whenVisible);
    };
  }, [refresh, everyMs]);

  const move = useCallback(async (body: Record<string, unknown>) => {
    const response = await fetch('/api/cabo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    accept(data);
  }, [accept]);

  return { table, failed, refresh, move };
}

export const cardRank = (card: string) => card.slice(0, -1);
export const cardSuit = (card: string) => ({ S: '♠', H: '♥', D: '♦', C: '♣' })[card.slice(-1)] ?? '';
export const isRed = (card: string) => card.endsWith('H') || card.endsWith('D');
export const cardName = (card: string) => `${cardRank(card)}${cardSuit(card)}`;

/** What throwing this card away lets you do, or null. */
export function cardPower(card: string): string | null {
  switch (cardRank(card)) {
    case '7': case '8': return 'look at one of your cards';
    case '9': case '10': return 'look at someone else’s card';
    case 'J': case 'Q': return 'trade a card with someone';
    default: return null;
  }
}

export function namesText(names: string[]): string {
  if (names.length < 3) return names.join(' and ');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

export function lobbyText(table: CaboTable): string {
  if (!table.players.length) return 'Card game, just for fun';
  if (table.phase === 'peek' || table.phase === 'play') return `Round on, ${table.players.length} playing`;
  const others = table.players.filter(p => p.id !== table.me_id).map(p => p.name);
  if (!others.length) return 'You’re waiting for players';
  return `${namesText(others)} ${others.length === 1 ? 'is' : 'are'} at the table`;
}

export function eventText(event: CaboEvent, meId: number): string {
  const me = event.actorId === meId;
  const who = me ? 'You' : event.actor;
  const target = event.targetId === meId ? 'you' : event.target;
  const whose = event.targetId === meId ? 'your' : `${event.target}’s`;
  switch (event.kind) {
    case 'start': return `${who} dealt the cards`;
    case 'swap':
      if (event.count! > 1) return `${who} matched ${event.count} cards and dropped them all`;
      return `${who} swapped in ${event.from === 'deck' ? 'a new card' : 'the discard'}, threw ${cardName(event.card!)}`;
    case 'mismatch': return `${who} tried a match and missed, plus one card`;
    case 'discard': return `${who} threw ${cardName(event.card!)}`;
    case 'peek': return `${who} looked at ${me ? 'your' : 'their'} own card`;
    case 'spy': return `${who} looked at ${whose} card`;
    case 'trade': return `${who} traded a card with ${target}`;
    case 'cabo': return `${who} called Cabo`;
    case 'skip': return `${who} ${me ? 'were' : 'was'} skipped`;
    case 'leave': return `${who} left the table`;
  }
}
