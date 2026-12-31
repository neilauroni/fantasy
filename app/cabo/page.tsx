'use client';

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  cardName, cardPower, cardRank, cardSuit, eventText, isRed, namesText, useCabo, type CaboSeat,
} from '@/components/cabo';
import { ChevronLeft } from '@/components/icons';

const RULES = [
  'Lowest total wins. Ace is 1, Jack 11, Queen 12, black King 13. A red King is 0, the best card.',
  'You get 4 face-down cards and one look at the two on the right. After that you play from memory.',
  'On your turn, draw from the deck or take the discard. Swap it for one of your cards, or throw a drawn card away.',
  'Holding two or more of the same rank? Pick them all and swap them for one card. Guess wrong and you get an extra card.',
  'Throw away a 7 or 8 to look at your own card, a 9 or 10 to look at someone else’s, a Jack or Queen to trade blind.',
  'Think you’re lowest? Call Cabo at the start of your turn. Everyone else gets one more turn, and your cards are locked.',
];

function PlayingCard({ card, big, marked, picked, label, onClick }: {
  card: string | null; big?: boolean; marked?: boolean; picked?: boolean; label: string; onClick?: () => void;
}) {
  const size = big ? 'w-[64px] h-[90px] rounded-xl' : 'w-10 h-14 rounded-lg';
  const ring = picked
    ? 'ring-[3px] ring-app-accent -translate-y-1.5'
    : marked ? 'ring-2 ring-app-yellow' : onClick ? 'ring-1 ring-label-tertiary' : '';
  const face = card ? 'bg-[#F4F1EA]' : 'bg-[#3D4656]';
  const content = card ? (
    <span className={`flex flex-col items-center font-bold ${isRed(card) ? 'text-[#C0322B]' : 'text-app-ink'} ${big ? 'text-2xl leading-7' : 'text-[15px] leading-[18px]'}`}>
      <span>{cardRank(card)}</span><span>{cardSuit(card)}</span>
    </span>
  ) : <span className={`rounded-full bg-[#77839A] ${big ? 'w-3 h-3' : 'w-2 h-2'}`} />;
  const className = `${size} ${face} ${ring} shrink-0 flex items-center justify-center motion-safe:transition-transform`;
  const name = `${label}, ${card ? cardName(card) : 'face down'}`;
  return onClick
    ? <button type="button" onClick={onClick} aria-label={name} aria-pressed={picked} className={`${className} active:opacity-80`}>{content}</button>
    : <span role="img" aria-label={name} className={className}>{content}</span>;
}

function Button({ children, onClick, quiet, disabled }: { children: ReactNode; onClick: () => void; quiet?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button" onClick={onClick} disabled={disabled}
      className={`flex-1 min-h-[50px] px-3 rounded-xl text-base leading-5 font-semibold active:opacity-80 disabled:opacity-40 ${quiet ? 'bg-app-tertiary' : 'bg-app-accent text-app-ink'}`}
    >
      {children}
    </button>
  );
}

function Pile({ label, children }: { label: string; children: ReactNode }) {
  return <div className="flex flex-col items-center gap-1.5">{children}<span className="text-[13px] text-label-secondary">{label}</span></div>;
}

export default function CaboPage() {
  const router = useRouter();
  const { table, failed, refresh, move } = useCabo();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showRules, setShowRules] = useState(false);
  const [mine, setMine] = useState<number[]>([]);
  const [theirs, setTheirs] = useState<{ playerId: number; slot: number } | null>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then(res => (res.ok ? res.json() : null))
      .then(data => { if (!data || data.state !== 'ready') router.replace('/'); })
      .catch(() => {});
  }, [router]);

  // Picks only make sense for the step they were made in.
  const stage = table ? `${table.round}-${table.turn_id}-${table.step}` : '';
  useEffect(() => {
    setMine([]);
    setTheirs(null);
  }, [stage]);

  const act = async (body: Record<string, unknown>) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await move(body);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'That didn’t go through. Try again.');
      refresh();
    }
    setBusy(false);
  };

  const header = (
    <header className="shrink-0" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="max-w-lg mx-auto flex items-center gap-1 pl-2 pr-3 pt-3 pb-1">
        <Link href="/dashboard" aria-label="Back to leaderboard" className="w-11 h-11 flex items-center justify-center text-app-accent">
          <ChevronLeft />
        </Link>
        <h1 className="flex-1 text-[22px] leading-7 font-bold">Cabo</h1>
        <button type="button" onClick={() => setShowRules(!showRules)} aria-expanded={showRules} className="min-h-[44px] px-3 font-semibold text-app-accent">
          {showRules ? 'Hide rules' : 'Rules'}
        </button>
      </div>
      {showRules && (
        <ul className="max-w-lg mx-auto px-5 pb-3 flex flex-col gap-2 text-[15px] leading-[21px] text-label-soft max-h-[45dvh] overflow-y-auto">
          {RULES.map(rule => <li key={rule}>{rule}</li>)}
        </ul>
      )}
    </header>
  );

  if (!table) {
    return (
      <div className="h-dvh bg-app-bg flex flex-col">
        {header}
        <p className="p-8 text-center text-label-secondary">{failed ? 'Can’t reach the table. Check your signal.' : 'Loading'}</p>
      </div>
    );
  }

  const me = table.players.find(p => p.id === table.me_id);
  const others = table.players.filter(p => p.id !== table.me_id);
  const live = table.phase === 'peek' || table.phase === 'play';
  const myTurn = table.phase === 'play' && table.turn_id === table.me_id;
  const turnName = table.players.find(p => p.id === table.turn_id)?.name;
  const caller = table.players.find(p => p.id === table.caller_id);
  const waiting = live && me && !me.cards.length;
  const drawn = table.drawn;
  const isMarked = (playerId: number, slot: number) => table.marks.some(m => m.playerId === playerId && m.slot === slot);
  const canLeaveQuietly = !live || waiting;

  const leave = () => {
    if (canLeaveQuietly || confirm('Leave this round? Your cards go back in the pile.')) act({ action: 'leave' });
  };

  const tapMine = (slot: number): (() => void) | undefined => {
    if (!myTurn) return undefined;
    if (table.step === 'drawn') return () => setMine(mine.includes(slot) ? mine.filter(s => s !== slot) : [...mine, slot]);
    if (table.step === 'power' && table.power === 'peek') return () => act({ action: 'peek', slot });
    if (table.step === 'power' && table.power === 'trade') return () => setMine([slot]);
    return undefined;
  };
  const tapTheirs = (player: CaboSeat, slot: number): (() => void) | undefined => {
    if (!myTurn || table.step !== 'power' || player.id === table.caller_id) return undefined;
    if (table.power === 'spy') return () => act({ action: 'spy', player_id: player.id, slot });
    if (table.power === 'trade') return () => setTheirs({ playerId: player.id, slot });
    return undefined;
  };

  let status = '';
  let buttons: ReactNode = null;
  if (table.phase === 'peek' && me && !waiting) {
    const slow = table.players.filter(p => p.cards.length && !p.ready && p.id !== me.id).map(p => p.name);
    status = me.ready ? `Waiting for ${namesText(slow)}` : 'Remember the two on the right';
    if (!me.ready) buttons = <Button disabled={busy} onClick={() => act({ action: 'ready' })}>Got it</Button>;
  } else if (myTurn && table.step === 'draw') {
    status = caller ? `${caller.name} called Cabo. Last turn!` : 'Your turn. Tap the deck or the discard.';
    if (!caller) buttons = <Button quiet disabled={busy} onClick={() => act({ action: 'cabo' })}>Call Cabo</Button>;
  } else if (myTurn && table.step === 'drawn' && drawn?.card) {
    const power = drawn.from === 'deck' ? cardPower(drawn.card) : null;
    status = power ? `Swap it in, or throw it to ${power}` : drawn.from === 'deck' ? 'Tap a card to swap it out, or throw this away' : 'Tap the card you want to swap out';
    buttons = (
      <>
        {drawn.from === 'deck' && <Button quiet disabled={busy} onClick={() => act({ action: 'discard' })}>Throw it away</Button>}
        <Button disabled={busy || !mine.length} onClick={() => act({ action: 'swap', slots: mine })}>
          {mine.length > 1 ? `Swap ${mine.length} matching` : 'Swap'}
        </Button>
      </>
    );
  } else if (myTurn && table.step === 'power') {
    status = table.power === 'peek' ? 'Tap one of your cards to look at it'
      : table.power === 'spy' ? 'Tap someone’s card to look at it'
        : 'Pick one of yours and one of theirs';
    buttons = (
      <>
        <Button quiet disabled={busy} onClick={() => act({ action: 'pass' })}>No thanks</Button>
        {table.power === 'trade' && (
          <Button
            disabled={busy || !mine.length || !theirs}
            onClick={() => act({ action: 'trade', slot: mine[0], player_id: theirs?.playerId, their_slot: theirs?.slot })}
          >
            Trade
          </Button>
        )}
      </>
    );
  } else if (myTurn && table.step === 'look') {
    status = 'Only you can see this';
    buttons = <Button disabled={busy} onClick={() => act({ action: 'done' })}>Got it</Button>;
  } else if (table.phase === 'play') {
    status = `${turnName}’s turn`;
  }
  if (waiting) status = 'You’re in from the next round';
  const canSkip = live && !!me && table.skip_in_ms === 0 && !myTurn && (table.phase === 'play' || me.ready);

  const problem = (error || failed) && (
    <p role="alert" className="rounded-xl bg-app-elevated px-4 py-2.5 text-[15px]">{error || 'Can’t reach the table. Check your signal.'}</p>
  );

  // Between rounds: the lobby, or the last round's cards face up.
  if (!live) {
    const over = table.phase === 'over';
    const seats = over ? [...table.players].sort((a, b) => (a.total ?? 99) - (b.total ?? 99)) : table.players;
    const winners = table.players.filter(p => p.won).map(p => (p.id === table.me_id ? 'You' : p.name));
    return (
      <div className="h-dvh bg-app-bg flex flex-col overflow-hidden tabular-nums">
        {header}
        <main className="flex-1 min-h-0 overflow-y-auto">
          <div className="max-w-lg mx-auto px-4 pt-3 pb-4 flex flex-col gap-3">
            <div className="px-1">
              <h2 className="text-[26px] leading-8 font-bold">
                {over ? `${namesText(winners)} won` : table.players.length ? 'At the table' : 'The table’s empty'}
              </h2>
              <p className="mt-1 text-label-soft">
                {over && caller ? `${caller.id === table.me_id ? 'You' : caller.name} called Cabo. ` : ''}
                {table.players.length < 2 ? 'You need at least 2 players. Anyone in the league can sit down.' : 'Anyone at the table can deal.'}
              </p>
            </div>
            {seats.length > 0 && (
              <ul className="rounded-2xl bg-app-card divide-y divide-app-separator">
                {seats.map(p => (
                  <li key={p.id} className="px-4 py-3 flex flex-col gap-2">
                    <span className="flex items-baseline gap-2">
                      <span className="flex-1 min-w-0 truncate text-[17px] font-semibold">{p.id === table.me_id ? 'You' : p.name}</span>
                      {p.wins > 0 && <span className="text-sm text-label-secondary">{p.wins} {p.wins === 1 ? 'win' : 'wins'}</span>}
                      {p.total !== null && <span className={`min-w-[34px] text-right text-2xl font-bold ${p.won ? 'text-app-accent' : ''}`}>{p.total}</span>}
                    </span>
                    {p.cards.length > 0 && (
                      <span className="flex flex-wrap gap-1.5">
                        {p.cards.map((card, slot) => <PlayingCard key={slot} card={card} label={`${p.name}, card ${slot + 1}`} />)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </main>
        <footer className="shrink-0 max-w-lg w-full mx-auto px-4 pt-2 flex flex-col gap-2.5" style={{ paddingBottom: 'max(16px, calc(8px + env(safe-area-inset-bottom)))' }}>
          {problem}
          <p className="text-center text-sm text-label-secondary">Just for fun. It doesn’t change your drinking score.</p>
          <div className="flex gap-2.5">
            {table.seated ? (
              <>
                <Button quiet disabled={busy} onClick={leave}>Leave</Button>
                <Button disabled={busy || table.players.length < 2} onClick={() => act({ action: 'start' })}>{over ? 'Deal again' : 'Deal'}</Button>
              </>
            ) : (
              <Button disabled={busy || table.players.length >= table.max_players} onClick={() => act({ action: 'join' })}>
                {table.players.length >= table.max_players ? 'The table is full' : 'Take a seat'}
              </Button>
            )}
          </div>
        </footer>
      </div>
    );
  }

  const pileTap = myTurn && table.step === 'draw' && !busy;
  return (
    <div className="h-dvh bg-app-bg flex flex-col overflow-hidden tabular-nums">
      {header}
      <main className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-lg mx-auto px-4 pt-1 pb-3 flex flex-col gap-2">
          {others.map(p => (
            <div key={p.id} className={`rounded-2xl px-3.5 py-2.5 flex items-center gap-3 ${p.id === table.turn_id ? 'bg-app-elevated' : 'bg-app-card'}`}>
              <span className="flex-1 min-w-0">
                <span className="block text-base font-semibold truncate">{p.name}</span>
                <span className={`block text-[13px] ${p.id === table.turn_id || p.id === table.caller_id ? 'text-app-accent' : 'text-label-secondary'}`}>
                  {!p.cards.length ? 'Next round'
                    : p.id === table.caller_id ? 'Called Cabo'
                      : p.id === table.turn_id ? 'Their turn'
                        : table.phase === 'peek' ? (p.ready ? 'Ready' : 'Looking')
                          : p.wins > 0 ? `${p.wins} ${p.wins === 1 ? 'win' : 'wins'}` : 'Waiting'}
                </span>
              </span>
              <span className="flex flex-wrap justify-end gap-1.5 max-w-[190px]">
                {p.cards.map((card, slot) => (
                  <PlayingCard
                    key={slot} card={card} label={`${p.name}, card ${slot + 1}`} marked={isMarked(p.id, slot)}
                    picked={theirs?.playerId === p.id && theirs.slot === slot} onClick={tapTheirs(p, slot)}
                  />
                ))}
              </span>
            </div>
          ))}
          <ul aria-label="Last moves" aria-live="polite" className="px-1 pt-1 text-sm leading-[21px] text-label-secondary">
            {[...table.events].reverse().slice(0, 3).map((event, i) => (
              <li key={event.id} className={i === 0 ? 'text-label-soft' : ''}>{eventText(event, table.me_id)}</li>
            ))}
          </ul>
        </div>
      </main>

      <section aria-label="Your side of the table" className="shrink-0 bg-app-card rounded-t-3xl">
        <div className="max-w-lg mx-auto px-4 pt-4 flex flex-col gap-3.5" style={{ paddingBottom: 'max(16px, calc(8px + env(safe-area-inset-bottom)))' }}>
          <div className="flex justify-center gap-7">
            <Pile label={`Deck, ${table.deck_count}`}>
              <PlayingCard big card={null} label="Deck" onClick={pileTap ? () => act({ action: 'draw' }) : undefined} />
            </Pile>
            <Pile label="Discard">
              {table.discard
                ? <PlayingCard big card={table.discard} label="Discard" onClick={pileTap ? () => act({ action: 'take' }) : undefined} />
                : <span className="w-[64px] h-[90px] rounded-xl border border-dashed border-label-quaternary" />}
            </Pile>
            {drawn && (
              <Pile label={myTurn ? 'You drew' : `${turnName} drew`}>
                <PlayingCard big card={drawn.card} label={myTurn ? 'Your new card' : 'Drawn card'} marked />
              </Pile>
            )}
          </div>

          <p role="status" className="text-center text-[17px] leading-[22px] font-semibold">{status}</p>

          {me && !waiting && (
            <div className="flex flex-wrap justify-center gap-2.5">
              {me.cards.map((card, slot) => (
                <PlayingCard
                  key={slot} big card={card} label={`Your card ${slot + 1}`} marked={isMarked(me.id, slot)}
                  picked={mine.includes(slot)} onClick={tapMine(slot)}
                />
              ))}
            </div>
          )}

          {problem}
          <div className="flex gap-2.5 min-h-[50px]">
            {buttons}
            {!table.seated && <Button disabled={busy} onClick={() => act({ action: 'join' })}>Sit down for the next round</Button>}
            {canSkip && (
              <Button quiet disabled={busy} onClick={() => act({ action: 'skip' })}>
                {table.phase === 'peek' ? 'Start without waiting' : `Skip ${turnName}`}
              </Button>
            )}
            {table.seated && !buttons && !canSkip && <Button quiet disabled={busy} onClick={leave}>Leave</Button>}
          </div>
        </div>
      </section>
    </div>
  );
}
