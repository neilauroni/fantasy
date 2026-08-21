# Fantasy Drinking Game - Frontend Guide

## Project Overview
A fantasy sports-style drinking game app where players log drinks, earn points, and compete on leaderboards. Built with Next.js 16, React 19, and Tailwind CSS. Designed as an iPhone Add to Home Screen PWA. Deployed on Vercel with Neon Postgres backend.

## Scope
**Frontend only.** Do not modify backend files: `lib/`, `app/api/`, `schema.sql`.

## Tech Stack
- **Next.js 16.1.3** (App Router)
- **React 19.2.3** with hooks (useState, useEffect, useRef, useRouter)
- **TypeScript 5** (strict mode, path alias `@/*` → project root)
- **Tailwind CSS 3.4.1** with iOS dark mode inspired theme
- **No UI component libraries** — pure React + Tailwind
- **No state management libraries** — React hooks only
- **No data-fetching libraries** — native `fetch()` with polling

## Commands
- `npm run dev` — start dev server
- `npm run build` — production build
- `npm run lint` — run ESLint

## Project Structure
```
app/
├── layout.tsx          # Root layout (html/body, PWA meta, safe areas)
├── globals.css         # Global styles + Tailwind imports
├── page.tsx            # Home — redirects to /signup
├── not-found.tsx       # 404 page
├── signup/page.tsx     # Auth + onboarding (client component)
├── dashboard/page.tsx  # Leaderboard + ticker + bottom nav (client component)
├── score/page.tsx      # Drink logging + bottom nav (client component)
├── admin/page.tsx      # Admin console (client component)
├── manage/page.tsx     # Team/player management + bottom nav (client component)
└── api/                # BACKEND — do not modify
lib/                    # BACKEND — do not modify
public/                 # Static assets (PWA icons, manifest.json)
```

## Pages

### `/signup` — Auth & Onboarding
Multi-step form with modes: `auth` → `register` → `league-choice` → `create-league`/`join-league` → `signup-name` → `team-choice` → `signup-team`/`join-team`. Handles login, registration, league creation/joining, player creation, team assignment. Redirects to `/dashboard` when complete.

### `/dashboard` — Live Leaderboard
Main experience with bottom tab bar. Polls every 5-10s for teams, recent drinks, and happy hour status. Features: expandable team rows with player stats, live scrolling ticker, happy hour countdown banner, user menu dropdown with sign out and admin link.

### `/score` — Drink Logging
Player-specific drink entry with bottom tab bar. Three quick-add buttons (Beer=1pt, Wine=2pt, Shot=3pt). 1.5s cooldown between entries. Shows drink history with delete option. Points multiplied during Happy Hour. Toast notification on drink add.

### `/admin` — Admin Console
Password-protected (`twin`). No bottom tab bar. Trigger Happy Hour per league, CRUD for leagues/teams/players, move players between teams, nuclear reset.

### `/manage` — Team Management
Authenticated player view with bottom tab bar. Manage teams/players within user's league: add players, rename teams, move players.

## Navigation
Bottom tab bar on Dashboard, Score, and Manage pages:
- **Leaderboard** (chart icon) → `/dashboard`
- **Score** (plus circle icon) → `/score`
- **Manage** (people icon) → `/manage`

Active tab is highlighted with `text-app-accent`. Tab bar uses `backdrop-blur-xl` and `safe-area-inset-bottom` for iPhone home indicator.

## API Routes (read-only reference)
```
Auth:     GET /api/auth/me | POST login | POST register | POST logout | POST select-player
Leagues:  GET /api/leagues | POST | DELETE | GET [id] | POST join
Teams:    GET /api/teams?leagueId= | POST | DELETE | GET [id] | POST/PATCH manage
Players:  GET /api/players?leagueId= | POST | GET [id] | DELETE/PATCH manage
Drinks:   POST /api/drinks | GET [playerId] | GET recent?leagueId= | DELETE
Events:   GET /api/events/active?leagueId= | POST active?leagueId=
Admin:    POST /api/admin/reset?secret=
```

## Data Model (read-only reference)
- **accounts** — id, username, password_hash
- **leagues** — id, name, invite_code, next_happy_hour
- **teams** — id, name, league_id
- **players** — id, name, team_id?, league_id?, phone_number, account_id?
- **drinks** — id, player_id, drink_type (beer|wine|shot), points, timestamp
- **events** — id, league_id, started_at, duration_ms (10min), multiplier (2x)
- **sessions** — token (UUID), account_id, player_id?

## Frontend Types (defined inline per page)
```typescript
interface Player { id: number; name: string; team_id: number | null; team_name?: string; total_points: number; drink_count: number; league_id?: number }
interface Team { id: number; name: string; league_id: number; total_points: number; player_count?: number; players?: Player[] }
interface LeagueInfo { id: number; name: string; invite_code: string; team_count?: number; player_count?: number }
interface Drink { id: number; drink_type: 'beer' | 'wine' | 'shot'; points: number; timestamp: string }
interface HappyHourEvent { id: number; league_id: number; multiplier: number; remaining_ms: number; already_active?: boolean }
```

## Styling

### Design System — iOS Dark Mode
Pure black background with elevated card surfaces, inspired by native iOS dark mode. Optimized for iPhone Add to Home Screen (standalone PWA).

### Theme Colors (Tailwind `app-*` and `label-*` prefixes)
- `app-bg: #000000` — page background (pure black)
- `app-card: #1c1c1e` — card surfaces
- `app-elevated: #2c2c2e` — inputs, secondary surfaces
- `app-tertiary: #3a3a3c` — hover/active states
- `app-separator: #38383a` — borders, dividers
- `app-accent: #ff6b00` — primary orange accent
- `app-green: #30d158` — success, confirmations
- `app-blue: #0a84ff` — links, info actions
- `app-red: #ff453a` — destructive actions, errors
- `app-yellow: #ffd60a` — happy hour, warnings
- `label-primary: #ffffff` — primary text
- `label-secondary: #8e8e93` — secondary text
- `label-tertiary: #636366` — tertiary/muted text
- `label-quaternary: #48484a` — disabled/faint text

### Custom Animations
- `toast-life` (1.8s) — drink confirmation popup (slide up/fade)
- `cooldown-fill` (1.5s) — button cooldown progress bar
- `pulse-glow` — happy hour banner subtle pulse

### PWA / iPhone Conventions
- `viewport-fit: cover` with `safe-area-inset-*` for notch/home indicator
- `maximumScale: 1, userScalable: false` to prevent pinch zoom
- `overscroll-behavior: none` to prevent pull-to-refresh
- `-webkit-tap-highlight-color: transparent` for clean tap feedback
- Input `font-size: 16px` to prevent iOS auto-zoom
- `backdrop-blur-xl` on fixed headers and bottom nav
- `active:opacity-80` on buttons (touch feedback instead of hover)

## Key Patterns

### Data Fetching
All pages are client components (`'use client'`). Data fetched via `fetch()` in `useEffect`. Live pages use `setInterval` polling (teams: 5s, drinks/events: 10s). No SSR data fetching on frontend pages.

### Auth Check
Protected pages call `GET /api/auth/me` on mount. If unauthorized, redirect to `/signup`. Session info stored in component state.

### Points System
Beer/Seltzer = 1pt, Wine/Mixed = 2pt, Shot = 3pt. Multiplied during Happy Hour (default 2x). Points calculated server-side when drink is logged.

### UI Conventions
- Pure black background everywhere (`bg-app-bg`)
- iOS-style cards with `rounded-2xl` corners
- Orange accent for primary actions
- `active:` states for touch (not `hover:`)
- Loading/disabled states use `opacity-40`
- `window.confirm()` for destructive actions
- Inline error messages
- No modals — expandable sections and inline forms
- Bottom tab bar for main navigation
- Safe area padding on all edges
