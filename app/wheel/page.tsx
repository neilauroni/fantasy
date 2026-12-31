'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft } from '@/components/icons';
import { nextRollText, usePowers, wait, wantsLessMotion, wheelResult } from '@/components/powers';

const SLICES = [
  ['You gain', '4'], ['Steal 3', 'from 1st'], ['You lose', '2'],
  ['First gives', 'last 3'], ['All others', 'lose 1'], ['Give away', '1 point'],
];
const HEADLINES = [
  'You gain 4', 'You steal from first', 'You lose 2', 'First gives to last', 'Everyone else loses 1', 'You give away 1 point',
];
const SPIN_MS = 2800;

function point(degrees: number, radius = 150): string {
  const angle = (degrees * Math.PI) / 180;
  return `${(radius * Math.sin(angle)).toFixed(1)} ${(-radius * Math.cos(angle)).toFixed(1)}`;
}

export default function WheelPage() {
  const { view, failed, refresh, play } = usePowers();
  const [turn, setTurn] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<{ slice: number; title: string; body: string } | null>(null);
  const [error, setError] = useState('');

  const me = view?.me;
  const rolls = me?.rolls ?? 0;

  const spin = async () => {
    if (spinning) return;
    setSpinning(true);
    setResult(null);
    setError('');
    try {
      const { action, apply } = await play('wheel');
      const slice = action.detail.slice ?? 0;
      setTurn(previous => Math.ceil(previous / 360) * 360 + 1080 + ((360 - slice * 60) % 360));
      if (!wantsLessMotion()) await wait(SPIN_MS + 100);
      apply();
      const leading = slice === 1 && !action.detail.changes.some(c => c.points < 0);
      setResult({
        slice,
        title: leading ? 'You are first, so you gain 1' : HEADLINES[slice],
        body: wheelResult(slice, action.detail.changes, action.actor_team_id ?? undefined),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That didn’t go through. Try again.');
    } finally {
      setSpinning(false);
    }
  };

  let title = 'Loading your rolls';
  let body = '';
  if (error) { title = 'No spin'; body = error; }
  else if (spinning) { title = 'Spinning'; body = 'Hold on.'; }
  else if (result) { title = result.title; body = result.body; }
  else if (me) {
    title = rolls ? `You have ${rolls} ${rolls === 1 ? 'roll' : 'rolls'}` : 'No rolls left';
    body = rolls ? 'Spin now or save them for later.' : nextRollText(me);
  } else if (view) { title = 'Join a team to spin'; body = 'Your league owner can add you to one.'; }
  else if (failed) { title = 'Your rolls didn’t load'; body = 'Check your connection and try again.'; }

  return (
    <div className="h-dvh bg-app-bg flex flex-col overflow-hidden tabular-nums">
      <header className="shrink-0" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="max-w-lg mx-auto flex items-center gap-1 pl-2 pr-5 pt-3">
          <Link href="/rolls" aria-label="Back to your rolls" className="w-11 h-11 flex items-center justify-center text-app-accent">
            <ChevronLeft />
          </Link>
          <h1 className="text-[22px] leading-7 font-bold">Chaos wheel</h1>
        </div>
      </header>

      <main className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-lg mx-auto min-h-full flex flex-col justify-between gap-5 px-5 pt-2" style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}>
          <p className="text-base text-label-soft">
            Each spin uses one roll. The scores change right away, and everyone else sees it next time they open the app.
          </p>

          <div className="relative w-full max-w-[320px] mx-auto pt-3.5">
            <svg aria-hidden="true" width="26" height="24" viewBox="0 0 26 24" className="absolute left-1/2 -translate-x-1/2 top-0.5 z-10">
              <path d="M2 2h22L13 22z" fill="#FFFFFF" />
            </svg>
            <svg
              role="img" aria-label={`Wheel with six results: ${SLICES.map(s => s.join(' ')).join(', ')}`}
              viewBox="-153 -153 306 306" className="block w-full h-auto motion-reduce:!transition-none"
              style={{ transform: `rotate(${turn}deg)`, transition: `transform ${SPIN_MS}ms cubic-bezier(0.15, 0.75, 0.2, 1)` }}
            >
              {SLICES.map(([top, bottom], i) => {
                const won = result?.slice === i;
                return (
                  <g key={top}>
                    <path d={`M0 0L${point(i * 60 - 30)}A150 150 0 0 1 ${point(i * 60 + 30)}z`} fill={won ? '#FF8A3D' : i % 2 ? '#1F2125' : '#2E3037'} stroke="#0D0E10" strokeWidth="3" />
                    <g transform={`rotate(${i * 60})`} fill={won ? '#16100B' : '#FFFFFF'} fontSize="16" fontWeight="600" textAnchor="middle">
                      <text y="-110">{top}</text>
                      <text y="-90">{bottom}</text>
                    </g>
                  </g>
                );
              })}
              <circle r="24" fill="#0D0E10" />
              <circle r="7" fill="#FF8A3D" />
            </svg>
          </div>

          <div role="status" className="rounded-2xl bg-app-card px-[18px] py-4 min-h-[92px] flex flex-col justify-center gap-1">
            <p className="text-[19px] leading-6 font-semibold">{title}</p>
            <p className="text-base text-label-soft">{body}</p>
          </div>

          {failed && !view ? (
            <button type="button" onClick={refresh} className="min-h-[54px] rounded-xl bg-app-accent text-app-ink text-[17px] font-semibold">Try again</button>
          ) : (
            <button type="button" onClick={spin} disabled={spinning || rolls < 1} className="min-h-[54px] rounded-xl bg-app-accent text-app-ink text-[17px] font-semibold active:opacity-80 disabled:bg-app-tertiary disabled:text-label-soft">
              {spinning ? 'Spinning' : rolls < 1 ? (me ? nextRollText(me) : 'No rolls yet') : result ? `Spin again, ${rolls} left` : 'Spin for 1 roll'}
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
