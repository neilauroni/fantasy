'use client';

import Link from 'next/link';

const TABS = [
  {
    key: 'leaderboard', href: '/dashboard', label: 'Leaderboard',
    icon: <><rect x="3" y="12" width="5" height="9" rx="1" /><rect x="9.5" y="4" width="5" height="17" rx="1" /><rect x="16" y="8" width="5" height="13" rx="1" /></>,
  },
  { key: 'score', href: '/score', label: 'Score', icon: <><circle cx="12" cy="12" r="9.5" /><path d="M12 8v8M8 12h8" /></> },
  {
    key: 'manage', href: '/manage', label: 'Manage',
    icon: <><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" /></>,
  },
] as const;

export default function TabBar({ active, canManage }: { active: 'leaderboard' | 'score' | 'manage'; canManage: boolean }) {
  return (
    <nav aria-label="Main" className="fixed bottom-0 inset-x-0 bg-app-card border-t border-app-separator z-40">
      <div className="flex items-stretch justify-around max-w-lg mx-auto" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {TABS.filter(tab => tab.key !== 'manage' || canManage).map(tab => (
          <Link
            key={tab.key} href={tab.href} aria-current={tab.key === active ? 'page' : undefined}
            className={`flex-1 min-h-[56px] flex flex-col items-center justify-center gap-[3px] text-xs font-medium ${
              tab.key === active ? 'text-app-accent' : 'text-label-secondary active:text-app-accent'
            }`}
          >
            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
              {tab.icon}
            </svg>
            {tab.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
