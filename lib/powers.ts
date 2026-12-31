import { randomInt } from 'crypto';

/** Every tunable number for rolls and powers lives here. */
export const POWER_RULES = {
  rollEveryMs: 30 * 60 * 1000,
  startingRolls: 1,
  maxLimit: 5,
  safeMs: 60 * 60 * 1000,
  cost: { point: 1, attack: 1, coaster: 1, wheel: 1, heist: 3, comeback: 4 },
  point: 1,
  attackAhead: [0, 1, 2, 2, 3, 3],
  attackLevelOrBehind: [0, 0, 0, 1, 1, 1],
  heist: 5,
  heistThroughCoaster: 2,
  comebackShare: 0.5,
  comebackMax: 8,
  comebackMinLimit: 4,
  wheel: { gain: 4, steal: 3, stealWhenLeading: 1, lose: 2, firstGivesLast: 3, othersLose: 1, giveAway: 1 },
} as const;

export type Power = keyof typeof POWER_RULES.cost;

export function isPower(value: unknown): value is Power {
  return typeof value === 'string' && Object.hasOwn(POWER_RULES.cost, value);
}

/** One team as the rules see it. Times are database epoch milliseconds. */
export interface PowerTeam {
  id: number;
  name: string;
  score: number;
  playerCount: number;
  rolls: number;
  accrualMs: number;
  coaster: boolean;
  safeUntilMs: number;
}

export interface PowerChange {
  teamId: number;
  name: string;
  points: number;
}

export interface PowerDetail {
  /** Face shown for an attack. */
  die?: number;
  /** Wheel slice, 0-5 clockwise from the top. */
  slice?: number;
  blocked?: boolean;
  changes: PowerChange[];
}

export class PowerRuleError extends Error {
  constructor(message: string, public readonly code: string) {
    super(message);
    this.name = 'PowerRuleError';
  }
}

type Roll = (maxExclusive: number) => number;

/** Teams without players do not take part: they never rank, earn, or get hit. */
export function activeTeams(teams: PowerTeam[]): PowerTeam[] {
  return teams.filter(team => team.playerCount > 0);
}

export function placeOf(team: PowerTeam, teams: PowerTeam[]): number {
  return 1 + activeTeams(teams).filter(other => other.score > team.score).length;
}

/** Most rolls a team can save. Tied teams all get the higher limit. */
export function limitOf(team: PowerTeam, teams: PowerTeam[]): number {
  const count = activeTeams(teams).filter(other => other.id === team.id || other.score >= team.score).length;
  return Math.min(POWER_RULES.maxLimit, count);
}

/**
 * Bank every roll earned since the team's clock last moved. The clock is paused
 * while a team is at (or, after climbing, above) its limit.
 */
export function settleTeam(team: PowerTeam, teams: PowerTeam[], nowMs: number): PowerTeam {
  const earned = Math.floor((nowMs - team.accrualMs) / POWER_RULES.rollEveryMs);
  if (earned < 1 || team.playerCount === 0) return team;
  const room = limitOf(team, teams) - team.rolls;
  if (room <= 0) return { ...team, accrualMs: nowMs };
  const added = Math.min(room, earned);
  return {
    ...team,
    rolls: team.rolls + added,
    accrualMs: added === room ? nowMs : team.accrualMs + earned * POWER_RULES.rollEveryMs,
  };
}

export function settleAll(teams: PowerTeam[], nowMs: number): PowerTeam[] {
  return teams.map(team => settleTeam(team, teams, nowMs));
}

export function msUntilNextRoll(team: PowerTeam, teams: PowerTeam[], nowMs: number): number | null {
  if (team.rolls >= limitOf(team, teams)) return null;
  return Math.max(0, team.accrualMs + POWER_RULES.rollEveryMs - nowMs);
}

function pick<T>(items: T[], roll: Roll): T {
  return items[roll(items.length)];
}

/**
 * Play a power on settled teams. Returns the new team states plus what happened,
 * and throws PowerRuleError when the move is not allowed.
 */
export function playPower(
  input: { power: Power; actorId: number; targetId?: number; teams: PowerTeam[]; nowMs: number },
  roll: Roll = randomInt,
): { teams: PowerTeam[]; detail: PowerDetail } {
  const { power, actorId, targetId, nowMs } = input;
  const limitBefore = new Map(input.teams.map(team => [team.id, limitOf(team, input.teams)]));
  const teams = input.teams.map(team => ({ ...team }));
  const active = activeTeams(teams);
  const actor = active.find(team => team.id === actorId);
  if (!actor) throw new PowerRuleError('Join a team to use rolls', 'TEAM_REQUIRED');

  const cost = POWER_RULES.cost[power];
  if (actor.rolls < cost) {
    throw new PowerRuleError(cost === 1 ? 'No rolls left' : `That needs ${cost} rolls`, 'NOT_ENOUGH_ROLLS');
  }

  const changed = new Map<number, number>();
  /** Scores never drop below zero, so this returns what actually moved. */
  const add = (team: PowerTeam, points: number): number => {
    const applied = Math.max(points, -team.score);
    team.score += applied;
    changed.set(team.id, (changed.get(team.id) ?? 0) + applied);
    return applied;
  };
  const move = (from: PowerTeam, to: PowerTeam, points: number) => {
    add(to, -add(from, -points));
  };
  const detail: Omit<PowerDetail, 'changes'> = {};

  const requireTarget = (): PowerTeam => {
    const target = active.find(team => team.id === targetId);
    if (!target || target.id === actor.id) throw new PowerRuleError('Choose another team', 'INVALID_TARGET');
    if (target.safeUntilMs > nowMs) {
      throw new PowerRuleError(`${target.name} just got hit and is safe for now`, 'TARGET_SAFE');
    }
    if (target.score <= 0) throw new PowerRuleError(`${target.name} has no points to take`, 'TARGET_EMPTY');
    return target;
  };

  switch (power) {
    case 'point':
      add(actor, POWER_RULES.point);
      break;

    case 'coaster':
      if (actor.coaster) throw new PowerRuleError('Your Coaster is already up', 'COASTER_ACTIVE');
      actor.coaster = true;
      break;

    case 'attack': {
      const target = requireTarget();
      const table = target.score > actor.score ? POWER_RULES.attackAhead : POWER_RULES.attackLevelOrBehind;
      detail.die = roll(6) + 1;
      const points = table[detail.die - 1];
      if (points > 0 && target.coaster) {
        target.coaster = false;
        detail.blocked = true;
      } else if (points > 0) {
        move(target, actor, points);
        target.safeUntilMs = nowMs + POWER_RULES.safeMs;
      }
      break;
    }

    case 'heist': {
      const target = requireTarget();
      if (target.score <= actor.score) {
        throw new PowerRuleError('You can only rob a team ahead of you', 'INVALID_TARGET');
      }
      detail.blocked = target.coaster;
      target.coaster = false;
      move(target, actor, detail.blocked ? POWER_RULES.heistThroughCoaster : POWER_RULES.heist);
      target.safeUntilMs = nowMs + POWER_RULES.safeMs;
      break;
    }

    case 'comeback': {
      const gap = Math.max(...active.map(team => team.score)) - actor.score;
      if ((limitBefore.get(actor.id) ?? 0) < POWER_RULES.comebackMinLimit || gap <= 0) {
        throw new PowerRuleError('Comeback is for 4th and 5th place', 'NOT_ELIGIBLE');
      }
      add(actor, Math.min(POWER_RULES.comebackMax, Math.ceil(gap * POWER_RULES.comebackShare)));
      break;
    }

    case 'wheel': {
      const others = active.filter(team => team.id !== actor.id);
      if (others.length === 0) throw new PowerRuleError('The wheel needs at least two teams', 'NOT_ELIGIBLE');
      const top = Math.max(...active.map(team => team.score));
      const first = pick(active.filter(team => team.score === top), roll);
      const rest = active.filter(team => team.id !== first.id);
      const bottom = Math.min(...rest.map(team => team.score));
      const last = pick(rest.filter(team => team.score === bottom), roll);
      const values = POWER_RULES.wheel;
      detail.slice = roll(6);
      if (detail.slice === 0) add(actor, values.gain);
      else if (detail.slice === 1) {
        if (first.id === actor.id) add(actor, values.stealWhenLeading);
        else move(first, actor, values.steal);
      } else if (detail.slice === 2) add(actor, -values.lose);
      else if (detail.slice === 3) move(first, last, values.firstGivesLast);
      else if (detail.slice === 4) others.forEach(team => add(team, -values.othersLose));
      else move(actor, pick(others, roll), values.giveAway);
      break;
    }
  }

  // Leaving a full bank restarts the clock, so the next roll is a full wait away.
  if (actor.rolls >= (limitBefore.get(actor.id) ?? 0)) actor.accrualMs = nowMs;
  actor.rolls -= cost;

  return {
    teams,
    detail: {
      ...detail,
      changes: [...changed]
        .filter(([, points]) => points !== 0)
        .map(([teamId, points]) => ({ teamId, name: teams.find(team => team.id === teamId)!.name, points })),
    },
  };
}
