import { randomInt } from 'node:crypto';

/** Rules for the Cabo side game. Pure functions: nothing here reads the clock or the database. */
export const CABO_RULES = {
  minPlayers: 2,
  maxPlayers: 8,
  handSize: 4,
  /** Slots each player may look at before the round: the two on the right. */
  openingPeek: [2, 3],
  /** Anyone at the table may skip a player who has sat still this long. */
  skipAfterMs: 45_000,
  /** Skipped this many times in a row, a player gives up their seat. */
  skipsToRemove: 2,
  /** A table nobody has touched for this long is cleared. */
  idleMs: 30 * 60_000,
} as const;

export type CaboPower = 'peek' | 'spy' | 'trade';
export type CaboStep = 'draw' | 'drawn' | 'power' | 'look';

export interface CaboPlayer {
  id: number;
  name: string;
  /** Empty for someone who sat down mid-round and is waiting for the next one. */
  cards: string[];
  ready: boolean;
  wins: number;
  skips: number;
}

export interface CaboSpot { playerId: number; slot: number }

export interface CaboEvent {
  id: number;
  kind: 'start' | 'swap' | 'mismatch' | 'discard' | 'peek' | 'spy' | 'trade' | 'cabo' | 'skip' | 'leave';
  actorId: number;
  actor: string;
  targetId?: number;
  target?: string;
  count?: number;
  from?: 'deck' | 'discard';
  card?: string;
}

export interface CaboState {
  phase: 'lobby' | 'peek' | 'play' | 'over';
  round: number;
  players: CaboPlayer[];
  deck: string[];
  discard: string[];
  turnId: number | null;
  step: CaboStep;
  drawn: { card: string; from: 'deck' | 'discard' } | null;
  power: CaboPower | null;
  look: CaboSpot | null;
  callerId: number | null;
  /** Once Cabo is called: who still gets a last turn, in order. */
  lastTurns: number[];
  turnAt: number;
  marks: CaboSpot[];
  events: CaboEvent[];
}

export type CaboMove =
  | { action: 'join' | 'leave' | 'start' | 'ready' | 'draw' | 'take' | 'discard' | 'done' | 'pass' | 'cabo' | 'skip' }
  | { action: 'swap'; slots: number[] }
  | { action: 'peek'; slot: number }
  | { action: 'spy'; playerId: number; slot: number }
  | { action: 'trade'; slot: number; playerId: number; theirSlot: number };

export class CaboRuleError extends Error {
  constructor(message: string, public readonly code = 'CABO_RULE') {
    super(message);
    this.name = 'CaboRuleError';
  }
}

type Roll = (maxExclusive: number) => number;

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS = ['S', 'H', 'D', 'C'];

export const rankOf = (card: string) => card.slice(0, -1);

/** Ace is 1, Jack 11, Queen 12, black King 13. A red King is worth nothing, which is the best card. */
export function cardValue(card: string): number {
  if (card === 'KH' || card === 'KD') return 0;
  return RANKS.indexOf(rankOf(card)) + 1;
}

export const handTotal = (cards: string[]) => cards.reduce((sum, card) => sum + cardValue(card), 0);

export function powerOf(card: string): CaboPower | null {
  switch (rankOf(card)) {
    case '7': case '8': return 'peek';
    case '9': case '10': return 'spy';
    case 'J': case 'Q': return 'trade';
    default: return null;
  }
}

export const emptyTable = (): CaboState => ({
  phase: 'lobby', round: 0, players: [], deck: [], discard: [], turnId: null, step: 'draw', drawn: null,
  power: null, look: null, callerId: null, lastTurns: [], turnAt: 0, marks: [], events: [],
});

function shuffle(cards: string[], roll: Roll): string[] {
  const deck = [...cards];
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = roll(i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

const inRound = (state: CaboState) => state.players.filter(player => player.cards.length > 0);
const playing = (state: CaboState) => state.phase === 'peek' || state.phase === 'play';

/** Everyone tied for the lowest total wins the round. */
export function winnersOf(state: CaboState): number[] {
  const hands = inRound(state);
  const best = Math.min(...hands.map(player => handTotal(player.cards)));
  return hands.filter(player => handTotal(player.cards) === best).map(player => player.id);
}

/** Apply one move and return the new table. Throws CaboRuleError when the move is not allowed. */
export function playCabo(
  before: CaboState, me: { id: number; name: string }, move: CaboMove, nowMs: number, roll: Roll = randomInt,
): CaboState {
  const state = structuredClone(before);
  const seat = state.players.find(player => player.id === me.id);

  const say = (event: Omit<CaboEvent, 'id' | 'actorId' | 'actor'>, actor: { id: number; name: string } = me) => {
    const id = (state.events.at(-1)?.id ?? 0) + 1;
    state.events = [...state.events, { id, actorId: actor.id, actor: actor.name, ...event }].slice(-4);
  };
  const finish = () => {
    state.phase = 'over';
    state.turnId = null;
    state.drawn = null;
    state.look = null;
    state.power = null;
    const winners = winnersOf(state);
    state.players.forEach(player => { if (winners.includes(player.id)) player.wins += 1; });
  };
  const beginTurn = (playerId: number) => {
    state.turnId = playerId;
    state.step = 'draw';
    state.drawn = null;
    state.power = null;
    state.look = null;
    state.turnAt = nowMs;
  };
  /** The next player still in the round after this seat, going round the table. */
  const seatAfter = (index: number): number | null => {
    for (let step = 1; step <= state.players.length; step += 1) {
      const next = state.players[(index + step) % state.players.length];
      if (next.cards.length) return next.id;
    }
    return null;
  };
  const endTurn = (from = state.players.findIndex(player => player.id === state.turnId)) => {
    const next = state.callerId === null ? seatAfter(from) : state.lastTurns.shift() ?? null;
    if (next === null) finish();
    else beginTurn(next);
  };
  const removeSeat = (playerId: number) => {
    const index = state.players.findIndex(player => player.id === playerId);
    const hadTurn = state.phase === 'play' && state.turnId === playerId;
    const [gone] = state.players.splice(index, 1);
    if (!playing(state) || !gone.cards.length) {
      if (state.players.length === 0) Object.assign(state, emptyTable());
      return;
    }
    // Their cards go under the discard pile, so the deck can still be reshuffled in full.
    state.discard.unshift(...gone.cards);
    state.marks = [];
    state.lastTurns = state.lastTurns.filter(id => id !== playerId);
    if (inRound(state).length < CABO_RULES.minPlayers) {
      // Nobody left to play against: no winner, straight back to the lobby.
      const players = state.players.map(player => ({ ...player, cards: [], ready: false, skips: 0 }));
      Object.assign(state, emptyTable(), { round: state.round, players, events: state.events });
      return;
    }
    if (hadTurn) {
      if (state.drawn) state.discard.push(state.drawn.card);
      endTurn(index - 1);
    } else if (state.phase === 'peek' && inRound(state).every(player => player.ready)) {
      startPlay();
    }
  };
  const startPlay = () => {
    state.phase = 'play';
    // The first turn moves one seat each round.
    beginTurn(seatAfter((state.round - 2 + state.players.length) % state.players.length)!);
  };

  if (move.action === 'join') {
    if (seat) return state;
    if (state.players.length >= CABO_RULES.maxPlayers) throw new CaboRuleError('The table is full', 'TABLE_FULL');
    state.players.push({ id: me.id, name: me.name, cards: [], ready: false, wins: 0, skips: 0 });
    return state;
  }
  if (!seat) throw new CaboRuleError('Join the table first', 'NOT_SEATED');

  if (move.action === 'leave') {
    say({ kind: 'leave' });
    removeSeat(me.id);
    return state;
  }

  if (move.action === 'start') {
    if (playing(state)) throw new CaboRuleError('A round is already going', 'ROUND_ACTIVE');
    if (state.players.length < CABO_RULES.minPlayers) throw new CaboRuleError('You need at least 2 players', 'NEED_PLAYERS');
    const deck = shuffle(RANKS.flatMap(rank => SUITS.map(suit => rank + suit)), roll);
    state.players.forEach(player => {
      player.cards = deck.splice(0, CABO_RULES.handSize);
      player.ready = false;
      player.skips = 0;
    });
    Object.assign(state, {
      phase: 'peek', round: state.round + 1, discard: deck.splice(0, 1), deck, callerId: null, lastTurns: [],
      turnId: null, step: 'draw', drawn: null, power: null, look: null, marks: [], turnAt: nowMs, events: [],
    });
    say({ kind: 'start' });
    return state;
  }

  if (!playing(state)) throw new CaboRuleError('No round is going', 'NO_ROUND');

  if (move.action === 'skip') {
    if (nowMs - state.turnAt < CABO_RULES.skipAfterMs) throw new CaboRuleError('Give them a little longer', 'TOO_SOON');
    const slow = state.phase === 'peek'
      ? inRound(state).filter(player => !player.ready)
      : state.players.filter(player => player.id === state.turnId);
    for (const player of slow) {
      player.skips += 1;
      say({ kind: 'skip' }, player);
    }
    if (state.phase === 'peek') {
      slow.forEach(player => { player.ready = true; });
      startPlay();
    } else if (slow[0].skips >= CABO_RULES.skipsToRemove) {
      removeSeat(slow[0].id);
    } else {
      if (state.drawn) state.discard.push(state.drawn.card);
      state.marks = [];
      endTurn();
    }
    return state;
  }

  if (!seat.cards.length) throw new CaboRuleError('You’re in from the next round', 'WAITING');

  if (move.action === 'ready') {
    if (state.phase !== 'peek') throw new CaboRuleError('The round has started', 'WRONG_STEP');
    seat.ready = true;
    if (inRound(state).every(player => player.ready)) startPlay();
    return state;
  }

  if (state.phase !== 'play' || state.turnId !== me.id) throw new CaboRuleError('It’s not your turn', 'NOT_YOUR_TURN');
  const need = (step: CaboStep) => {
    if (state.step !== step) throw new CaboRuleError('You can’t do that right now', 'WRONG_STEP');
  };
  const needPower = (power: CaboPower) => {
    need('power');
    if (state.power !== power) throw new CaboRuleError('That card does something else', 'WRONG_STEP');
  };
  const slotOf = (player: CaboPlayer, slot: number) => {
    if (!Number.isInteger(slot) || slot < 0 || slot >= player.cards.length) throw new CaboRuleError('Pick a card', 'INVALID_CARD');
    return slot;
  };
  const rivals = () => inRound(state).filter(player => player.id !== me.id && player.id !== state.callerId);
  const rival = (playerId: number) => {
    const found = rivals().find(player => player.id === playerId);
    if (!found) {
      throw new CaboRuleError(
        playerId === state.callerId ? 'They called Cabo, so their cards are locked' : 'Pick another player’s card', 'INVALID_TARGET',
      );
    }
    return found;
  };
  seat.skips = 0;
  state.turnAt = nowMs;

  switch (move.action) {
    case 'draw':
      need('draw');
      if (state.deck.length === 0) {
        if (state.discard.length < 2) throw new CaboRuleError('The deck is empty, so take the discard', 'DECK_EMPTY');
        const top = state.discard.pop()!;
        state.deck = shuffle(state.discard, roll);
        state.discard = [top];
      }
      state.drawn = { card: state.deck.pop()!, from: 'deck' };
      state.step = 'drawn';
      state.marks = [];
      break;

    case 'take':
      need('draw');
      // A missed match can carry the only discard into someone's hand.
      if (!state.discard.length) throw new CaboRuleError('There’s no discard, so draw from the deck', 'NO_DISCARD');
      state.drawn = { card: state.discard.pop()!, from: 'discard' };
      state.step = 'drawn';
      state.marks = [];
      break;

    case 'swap': {
      need('drawn');
      const slots = [...new Set(move.slots)].map(slot => slotOf(seat, slot)).sort((a, b) => a - b);
      if (!slots.length) throw new CaboRuleError('Pick a card', 'INVALID_CARD');
      const { card, from } = state.drawn!;
      const out = slots.map(slot => seat.cards[slot]);
      if (out.some(other => rankOf(other) !== rankOf(out[0]))) {
        // A wrong match costs you: everything stays, and the new card joins your hand.
        seat.cards.push(card);
        state.marks = [{ playerId: me.id, slot: seat.cards.length - 1 }];
        say({ kind: 'mismatch' });
      } else {
        seat.cards[slots[0]] = card;
        seat.cards = seat.cards.filter((_, slot) => !slots.slice(1).includes(slot));
        state.discard.push(...out);
        state.marks = [{ playerId: me.id, slot: slots[0] }];
        say({ kind: 'swap', count: out.length, from, card: out[0] });
      }
      endTurn();
      break;
    }

    case 'discard': {
      need('drawn');
      const { card, from } = state.drawn!;
      if (from === 'discard') throw new CaboRuleError('You took that card, so swap it in', 'WRONG_STEP');
      state.discard.push(card);
      state.drawn = null;
      say({ kind: 'discard', card });
      const power = powerOf(card);
      if (power && (power === 'peek' || rivals().length)) {
        state.power = power;
        state.step = 'power';
      } else endTurn();
      break;
    }

    case 'peek':
      needPower('peek');
      state.look = { playerId: me.id, slot: slotOf(seat, move.slot) };
      state.marks = [state.look];
      state.step = 'look';
      say({ kind: 'peek' });
      break;

    case 'spy': {
      needPower('spy');
      const target = rival(move.playerId);
      state.look = { playerId: target.id, slot: slotOf(target, move.slot) };
      state.marks = [state.look];
      state.step = 'look';
      say({ kind: 'spy', targetId: target.id, target: target.name });
      break;
    }

    case 'trade': {
      needPower('trade');
      const target = rival(move.playerId);
      const mine = slotOf(seat, move.slot);
      const theirs = slotOf(target, move.theirSlot);
      [seat.cards[mine], target.cards[theirs]] = [target.cards[theirs], seat.cards[mine]];
      state.marks = [{ playerId: me.id, slot: mine }, { playerId: target.id, slot: theirs }];
      say({ kind: 'trade', targetId: target.id, target: target.name });
      endTurn();
      break;
    }

    case 'pass':
      need('power');
      endTurn();
      break;

    case 'done':
      need('look');
      endTurn();
      break;

    case 'cabo': {
      need('draw');
      if (state.callerId !== null) throw new CaboRuleError('Cabo has already been called', 'ALREADY_CALLED');
      const index = state.players.findIndex(player => player.id === me.id);
      state.callerId = me.id;
      state.marks = [];
      state.lastTurns = [...state.players.slice(index + 1), ...state.players.slice(0, index)]
        .filter(player => player.cards.length).map(player => player.id);
      say({ kind: 'cabo' });
      endTurn();
      break;
    }
  }
  return state;
}

/** What one person is allowed to see. Hidden cards are null and never leave the server. */
export function caboView(state: CaboState, viewerId: number, nowMs: number) {
  const over = state.phase === 'over';
  const winners = over ? winnersOf(state) : [];
  const myTurn = state.turnId === viewerId;
  const canSee = (player: CaboPlayer, slot: number) => over
    || (state.phase === 'peek' && player.id === viewerId && !player.ready
      && (CABO_RULES.openingPeek as readonly number[]).includes(slot))
    || (myTurn && state.look?.playerId === player.id && state.look.slot === slot);

  return {
    phase: state.phase,
    round: state.round,
    seated: state.players.some(player => player.id === viewerId),
    players: state.players.map(player => ({
      id: player.id,
      name: player.name,
      cards: player.cards.map((card, slot) => (canSee(player, slot) ? card : null)),
      ready: player.ready,
      wins: player.wins,
      total: over && player.cards.length ? handTotal(player.cards) : null,
      won: winners.includes(player.id),
    })),
    turn_id: state.turnId,
    step: state.step,
    power: state.power,
    look: myTurn ? state.look : null,
    drawn: state.drawn && {
      from: state.drawn.from,
      card: myTurn || state.drawn.from === 'discard' ? state.drawn.card : null,
    },
    discard: state.discard.at(-1) ?? null,
    deck_count: state.deck.length,
    caller_id: state.callerId,
    skip_in_ms: playing(state) ? Math.max(0, state.turnAt + CABO_RULES.skipAfterMs - nowMs) : null,
    marks: state.marks,
    events: state.events,
    max_players: CABO_RULES.maxPlayers,
  };
}

export type CaboView = ReturnType<typeof caboView>;
