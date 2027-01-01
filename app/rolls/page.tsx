'use client';

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, CometIcon, DieIcon, MaskIcon, PlusIcon, ShieldIcon, UpIcon, WheelIcon } from '@/components/icons';
import {
  COMEBACK_COST, HEIST_COST, nextRollText, ordinal, plural, rollsReady, teamColor, usePowers, wait, wantsLessMotion,
  type Power, type PowerAction, type RivalTeam,
} from '@/components/powers';

type Stage =
  | { kind: 'menu' }
  | { kind: 'target'; power: 'attack' | 'heist' }
  | { kind: 'working'; title: string; die: number | null }
  | { kind: 'result'; title: string; body: string; die: number | null };

const PIPS: Record<number, [number, number][]> = {
  1: [[55, 55]],
  2: [[30, 30], [80, 80]],
  3: [[30, 30], [55, 55], [80, 80]],
  4: [[30, 30], [80, 30], [30, 80], [80, 80]],
  5: [[30, 30], [80, 30], [55, 55], [30, 80], [80, 80]],
  6: [[30, 30], [80, 30], [30, 55], [80, 55], [30, 80], [80, 80]],
};

function Die({ face }: { face: number }) {
  return (
    <svg role="img" aria-label={`Die showing ${face}`} width="128" height="128" viewBox="0 0 110 110">
      <rect x="5" y="5" width="100" height="100" rx="22" fill="#FF8A3D" />
      {PIPS[face].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="9" fill="#16100B" />)}
    </svg>
  );
}

function Option({ icon, title, sub, cost, onClick, href, disabled }: {
  icon: ReactNode; title: string; sub: string; cost: number; onClick?: () => void; href?: string; disabled?: boolean;
}) {
  const className = `w-full min-h-[62px] px-4 py-2 rounded-2xl bg-app-card flex items-center gap-3.5 text-left ${
    disabled ? 'text-label-secondary' : 'text-white active:bg-app-elevated'
  }`;
  const content = (
    <>
      <span className={disabled ? 'text-label-secondary' : 'text-app-accent'}>{icon}</span>
      <span className="flex-1 min-w-0">
        <span className="block text-[17px] leading-[22px] font-semibold">{title}</span>
        <span className="block text-sm text-label-secondary">{sub}</span>
      </span>
      <span className="text-sm text-label-soft whitespace-nowrap">{cost} {cost === 1 ? 'roll' : 'rolls'}</span>
    </>
  );
  if (href && !disabled) return <Link href={href} className={className}>{content}</Link>;
  return <button type="button" onClick={onClick} disabled={disabled} className={className}>{content}</button>;
}

function resultText(action: PowerAction): { title: string; body: string } {
  const target = action.target_name ?? 'them';
  const gained = action.detail.changes.find(c => c.teamId === action.actor_team_id)?.points ?? 0;
  switch (action.power) {
    case 'point':
      return { title: 'You took 1 point', body: 'Slow and steady.' };
    case 'coaster':
      return { title: 'Your Coaster is up', body: 'It blocks the next attack, even while your phone is away. Only your team can see it.' };
    case 'comeback':
      return { title: `You gained ${plural(gained)}`, body: 'That closes half the gap to first.' };
    case 'heist':
      return {
        title: `You took ${gained} from ${target}`,
        body: action.detail.blocked ? 'Their Coaster saved the rest.' : 'Nobody can hit them again for an hour.',
      };
    default:
      if (action.detail.blocked) return { title: 'Blocked', body: `${target} had a Coaster up. It’s used up now.` };
      if (gained > 0) return { title: `You took ${gained} from ${target}`, body: 'Nobody can hit them again for an hour.' };
      return { title: `You missed ${target}`, body: 'No points moved.' };
  }
}

export default function RollsPage() {
  const router = useRouter();
  const { view, failed, refresh, play } = usePowers();
  const [stage, setStage] = useState<Stage>({ kind: 'menu' });
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/auth/me')
      .then(res => (res.ok ? res.json() : null))
      .then(data => { if (!data || data.state !== 'ready') router.replace('/'); })
      .catch(() => {});
  }, [router]);

  const me = view?.me;
  const ids = view?.teams.map(t => t.id) ?? [];
  const rivals = (view?.teams ?? []).filter(t => t.id !== me?.team_id);
  const ahead = rivals.filter(t => me && t.score > me.score);

  const run = async (power: Power, target?: RivalTeam) => {
    setError('');
    const rolling = power === 'attack';
    setStage({ kind: 'working', title: target ? `Going after ${target.name}` : 'One second', die: rolling ? 1 : null });
    let tumble: ReturnType<typeof setInterval> | undefined;
    if (rolling && !wantsLessMotion()) {
      tumble = setInterval(() => {
        setStage(s => (s.kind === 'working' ? { ...s, die: 1 + Math.floor(Math.random() * 6) } : s));
      }, 90);
    }
    try {
      const [{ action, apply }] = await Promise.all([play(power, target?.id), wait(rolling ? 900 : 0)]);
      apply();
      setStage({ kind: 'result', ...resultText(action), die: action.detail.die ?? null });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That didn’t go through. Try again.');
      setStage({ kind: 'menu' });
    } finally {
      clearInterval(tumble);
    }
  };

  const targets = stage.kind === 'target' && stage.power === 'heist' ? ahead : rivals;
  const places = (view?.teams ?? []).map((_, i) => i + 1);
  const slots = me ? Math.max(me.limit, me.rolls) : 0;
  const canComeback = !!me && me.limit >= COMEBACK_COST && ahead.length > 0;

  return (
    <div className="h-dvh bg-app-bg flex flex-col overflow-hidden tabular-nums">
      <header className="shrink-0" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="max-w-lg mx-auto flex items-center gap-1 pl-2 pr-5 pt-3 pb-1">
          <Link href="/dashboard" aria-label="Back to leaderboard" className="w-11 h-11 flex items-center justify-center text-app-accent">
            <ChevronLeft />
          </Link>
          <h1 className="flex-1 text-[22px] leading-7 font-bold">Your rolls</h1>
          {me && <span className="text-base text-label-soft">{plural(me.score)}</span>}
        </div>
      </header>

      <main className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-lg mx-auto min-h-full flex flex-col gap-4 px-4 pt-3" style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}>
          {!view && !failed && <p className="p-8 text-center text-label-secondary">Loading your rolls</p>}
          {!view && failed && (
            <div className="p-8 text-center text-label-soft">
              <p>Your rolls didn’t load.</p>
              <button type="button" onClick={refresh} className="mt-3 min-h-[44px] px-4 font-semibold text-app-accent">Try again</button>
            </div>
          )}
          {view && !me && (
            <p className="p-8 text-center text-label-soft">You need to be on a team to earn rolls. Ask your league owner to add you to one.</p>
          )}

          {me && (
            <section aria-label="Rolls saved" className={`flex px-1 ${slots > 4 ? 'flex-col gap-2.5' : 'items-center justify-between gap-3'}`}>
              <div>
                <p className="text-[30px] leading-9 font-bold">{rollsReady(me.rolls)}</p>
                <p className="text-[15px] text-label-secondary">{nextRollText(me)}</p>
              </div>
              <div aria-hidden="true" className="flex flex-wrap gap-1">
                {Array.from({ length: slots }, (_, i) => (
                  <DieIcon key={i} size={slots > 3 ? 25 : 34} className={i < me.rolls ? 'text-app-accent' : 'text-app-tertiary'} />
                ))}
              </div>
            </section>
          )}

          {error && <p role="alert" className="rounded-xl bg-app-elevated px-4 py-3 text-[15px]">{error}</p>}

          {me && stage.kind === 'menu' && (
            <>
              <section aria-label="Spend your rolls" className="flex flex-col gap-2">
                <Option icon={<PlusIcon size={26} />} title="Take 1 point" sub="No risk" cost={1} disabled={me.rolls < 1} onClick={() => run('point')} />
                <Option icon={<CometIcon size={26} />} title="Attack" sub="Roll to steal up to 3" cost={1} disabled={me.rolls < 1 || rivals.length === 0} onClick={() => { setError(''); setStage({ kind: 'target', power: 'attack' }); }} />
                <Option icon={<ShieldIcon size={26} />} title="Coaster" sub={me.coaster ? 'Yours is up and waiting' : 'Blocks the next attack, even offline'} cost={1} disabled={me.rolls < 1 || me.coaster} onClick={() => run('coaster')} />
                <Option icon={<WheelIcon size={26} />} title="Chaos wheel" sub="From +4 to -2" cost={1} disabled={me.rolls < 1 || rivals.length === 0} href="/wheel" />
                <Option icon={<MaskIcon size={26} />} title="Heist" sub={ahead.length ? 'Steal 5 from a team ahead of you' : 'Nobody is ahead of you'} cost={HEIST_COST} disabled={me.rolls < HEIST_COST || ahead.length === 0} onClick={() => { setError(''); setStage({ kind: 'target', power: 'heist' }); }} />
                <Option icon={<UpIcon size={26} />} title="Comeback" sub={canComeback ? 'Close half the gap to first, up to 8' : '4th place or lower only'} cost={COMEBACK_COST} disabled={me.rolls < COMEBACK_COST || !canComeback} onClick={() => run('comeback')} />
              </section>
              <section aria-label="How many rolls each place can save" className="px-1">
                <h2 className="text-[15px] font-semibold text-label-secondary mb-2.5">Most you can save, by place</h2>
                <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(6, Math.max(3, places.length))}, minmax(0, 1fr))` }}>
                  {places.map(n => (
                    <div key={n} className={`rounded-xl py-2 text-center ${n === me.limit ? 'bg-app-accent text-app-ink' : 'bg-app-card'}`}>
                      <div className="text-[13px] leading-[17px]">{ordinal(n)}</div>
                      <div className="text-xl leading-[25px] font-bold">{n}</div>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {me && stage.kind === 'target' && (
            <section aria-label="Choose a team" className="flex flex-col gap-2.5">
              <h2 className="px-1 text-[15px] font-semibold text-label-secondary">
                {stage.power === 'heist' ? 'Who are you robbing?' : 'Who are you attacking?'}
              </h2>
              {targets.map(team => {
                const safe = team.safe_ms > 0;
                const empty = team.score === 0;
                const sub = safe
                  ? `Just got hit, safe for ${Math.ceil(team.safe_ms / 60000)} min`
                  : empty ? 'No points to take'
                  : stage.power === 'heist' ? `${ordinal(team.place)}, take 5`
                  : `${ordinal(team.place)}, take up to ${team.score > me.score ? 3 : 1}`;
                return (
                  <button
                    key={team.id} type="button" disabled={safe || empty} onClick={() => run(stage.power, team)}
                    className={`w-full min-h-[72px] px-4 py-3 rounded-2xl bg-app-card flex items-center gap-3.5 text-left ${safe || empty ? 'text-label-secondary' : 'active:bg-app-elevated'}`}
                  >
                    <span aria-hidden="true" className="w-9 h-9 rounded-full flex items-center justify-center text-[15px] font-bold text-app-ink" style={{ background: teamColor(team.id, ids) }}>
                      {team.name.charAt(0).toUpperCase()}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[17px] leading-[22px] font-semibold truncate">{team.name}</span>
                      <span className="block text-sm text-label-secondary">{sub}</span>
                    </span>
                    <span className="text-xl font-bold">{team.score}</span>
                  </button>
                );
              })}
              <button type="button" onClick={() => setStage({ kind: 'menu' })} className="mt-1.5 min-h-[50px] rounded-xl bg-app-tertiary text-[17px] font-semibold">
                Pick something else
              </button>
            </section>
          )}

          {me && (stage.kind === 'working' || stage.kind === 'result') && (
            <>
              <section role="status" className="flex-1 flex flex-col items-center justify-center gap-6 text-center px-5 py-10">
                {stage.die && <Die face={stage.die} />}
                <div>
                  <p className="text-[26px] leading-8 font-bold">{stage.title}</p>
                  {stage.kind === 'result' && <p className="mt-1.5 text-base text-label-soft">{stage.body}</p>}
                </div>
              </section>
              {stage.kind === 'result' && (
                <div className="flex flex-col gap-2.5">
                  {me.rolls > 0 && (
                    <button type="button" onClick={() => setStage({ kind: 'menu' })} className="min-h-[52px] rounded-xl bg-app-accent text-app-ink text-[17px] font-semibold active:opacity-80">
                      Use another roll
                    </button>
                  )}
                  <Link href="/dashboard" className="min-h-[50px] rounded-xl bg-app-tertiary text-[17px] font-semibold flex items-center justify-center">
                    Back to leaderboard
                  </Link>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
