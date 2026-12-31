'use client';

import { useEffect, useState } from 'react';

/** Polls for a running happy hour and counts it down locally between polls. */
export function useHappyHour(leagueId?: number) {
  const [event, setEvent] = useState<{ multiplier: number; endsAt: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!leagueId) return;
    const check = async () => {
      try {
        const response = await fetch(`/api/events/active?leagueId=${leagueId}`);
        if (!response.ok) return;
        const data = await response.json();
        setEvent(data?.remaining_ms > 0 ? { multiplier: data.multiplier, endsAt: Date.now() + data.remaining_ms } : null);
      } catch (error) {
        console.error('Error checking happy hour:', error);
      }
    };
    check();
    const timer = setInterval(check, 10000);
    return () => clearInterval(timer);
  }, [leagueId]);

  useEffect(() => {
    if (!event) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [event]);

  const remainingMs = event ? event.endsAt - now : 0;
  return event && remainingMs > 0 ? { multiplier: event.multiplier, remainingMs } : null;
}

export function HappyHourNotice({ happyHour }: { happyHour: ReturnType<typeof useHappyHour> }) {
  if (!happyHour) return null;
  const seconds = Math.ceil(happyHour.remainingMs / 1000);
  return (
    <div className="rounded-2xl bg-app-yellow/10 px-4 py-3 flex items-center justify-between font-semibold text-app-yellow">
      <span>Happy hour, {happyHour.multiplier}x points</span>
      <span>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
    </div>
  );
}

export default function HappyHourBanner({ leagueId }: { leagueId: number }) {
  return <HappyHourNotice happyHour={useHappyHour(leagueId)} />;
}
