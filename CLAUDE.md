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
- `npm run typecheck` — Next typegen + `tsc --noEmit`

## Project Structure
```
app/
├── layout.tsx          # Root layout (html/body, PWA meta, safe areas)
├── globals.css         # Global styles + Tailwind imports
├── page.tsx            # Home — redirects to /signup
├── not-found.tsx       # 404 page
├── signup/page.tsx     # Auth + onboarding (client component)
├── dashboard/page.tsx  # Leaderboard + recap + bottom nav (client component)
├── score/page.tsx      # Drink logging + bottom nav (client component)
├── rolls/page.tsx      # Spend saved rolls on powers (client component)
├── wheel/page.tsx      # Chaos wheel (client component)
├── cabo/page.tsx       # Cabo card game and its lobby (client component)
├── admin/page.tsx      # Admin console (client component)
├── manage/page.tsx     # Team/player management + bottom nav (client component)
└── api/                # BACKEND — do not modify
components/             # Shared UI: TabBar, icons, happy hour, roll helpers (powers.ts)
lib/                    # BACKEND — do not modify
public/                 # Static assets (PWA icons, manifest.json)
```

## Pages

### `/signup` — Auth & Onboarding
Multi-step form with modes: `auth` → `register` → `choose-league` (multi-league accounts) / `league-choice` → `join-league`/`create-league`. Joining or creating a league atomically creates an account-linked **free agent** player and returns auth state `ready`, so there is no separate name/team step. Uses `router.replace` after login or session restore so Back does not return to the form. Redirects to `/dashboard` when complete.

### `/dashboard` — Live Leaderboard
Main experience with bottom tab bar. Polls every 5-10s for teams, recent drinks, and happy hour status. Features: rolls-ready link, expandable team rows with player stats, latest activity, a "While you were away" recap of rivals' rolls (last seen id kept in `localStorage`), happy hour countdown banner, user menu dropdown with sign out and admin link.

### `/score` — Drink Logging
Player-specific drink entry with bottom tab bar. Four quick-add buttons (Beer=1pt, Wine=2pt, Shot=3pt, Water=0pt). 1.5s cooldown between entries. Shows drink history with delete option. Points multiplied during Happy Hour. Toast notification on drink add.

### `/rolls` and `/wheel` — Rolls & Powers
Teams earn a roll every 30 minutes and can save as many as their place (1st saves 1, 5th saves 5). `/rolls` lists the powers, picks a target, and shows the result; `/wheel` spins the Chaos wheel. The server decides every outcome, and pages only animate to it.

### `/cabo` — Cabo Card Game
A side game that never affects drinking scores. Each league has one table: anyone can sit down, anyone seated can deal, and late arrivals join the next round. Polls every 1.5s through `useCabo` in `components/cabo.ts`. The server only sends cards this player may see. The dashboard links here and shows who is at the table.

### `/admin` — Admin Console
Global-administrator only (`GET /api/auth/me` → `account.isAdmin`; checked before auth state `ready` so an admin with no league persona still gets in). No bottom tab bar. Trigger Happy Hour per league, create blank teams, delete leagues/teams, assign free agents, move/unassign players, and browse registered users via `GET /api/admin/users`.

### `/manage` — Team Management
League-owner (or admin) view with bottom tab bar. Gated on `GET /api/auth/manage-access`: `403` shows a "Manager Access Only" notice, an authorized-but-locked owner sees a management-password form (server-checked, unlock lasts 12 hours), and admins bypass the password. Once unlocked: create blank teams, assign free agents to teams, rename teams, move players, and unassign players. A `403` with code `MANAGE_AUTH_REQUIRED` on any mutation returns to the password form. A Lock button (`DELETE /api/auth/manage-access`) ends the unlock early.

## Navigation
Bottom tab bar on Dashboard, Score, and Manage pages:
- **Leaderboard** (chart icon) → `/dashboard`
- **Score** (plus circle icon) → `/score`
- **Manage** (people icon) → `/manage` — only rendered when `GET /api/auth/manage-access` succeeds (league owner, locked or unlocked, or admin); hidden on `403`.

Active tab is highlighted with `text-app-accent`. Tab bar uses `backdrop-blur-xl` and `safe-area-inset-bottom` for iPhone home indicator.

## API Routes (read-only reference)
```
Auth:     GET /api/auth/me | POST login | POST register | POST logout
          POST select-league | POST select-player
          GET/POST/DELETE /api/auth/manage-access
Leagues:  GET /api/leagues | POST { name } | DELETE | GET [id] | POST join { invite_code }
Teams:    GET /api/teams?leagueId= | POST { name, leagueId } | DELETE | GET [id]
          POST manage { teamId, playerId } | PATCH manage { teamId, newName }
Players:  GET /api/players?leagueId= | GET [id] | DELETE manage?id= | PATCH manage { playerId, newTeamId }
Drinks:   POST /api/drinks | GET [playerId] | GET recent?leagueId= | DELETE
Powers:   GET /api/powers | POST { power, target_team_id?, request_id }
Cabo:     GET /api/cabo | POST { action, slot?, slots?, player_id?, their_slot? }
Events:   GET /api/events/active?leagueId= | POST active?leagueId=
Admin:    GET /api/admin/users
```
`POST /api/leagues` and `POST /api/leagues/join` return the league fields plus a
full `ready` auth state (`state`, `account`, `player`, `league`, `redirect`).
`POST /api/players` still exists as a legacy compatibility path — new UI must not use it.

## Data Model (read-only reference)
- **accounts** — id, username, password_hash
- **leagues** — id, name, invite_code, next_happy_hour
- **teams** — id, name, league_id
- **players** — id, name, team_id (nullable = free agent), league_id, phone_number, account_id (required — every player is a registered account's league membership)
- **drinks** — id, player_id, drink_type (beer|wine|shot), points, timestamp
- **events** — id, league_id, started_at, duration_ms (10min), multiplier (2x)
- **sessions** — token (UUID), account_id, player_id?, expires_at (rolling 180 days, renewed at most daily), manage_unlocked_until?

## Frontend Types (defined inline per page)
```typescript
interface Player { id: number; name: string; team_id: number | null; team_name?: string | null; total_points: number; drink_count: number; league_id?: number }
interface Team { id: number; name: string; league_id: number; total_points: number; player_count?: number; players?: Player[] }
interface LeagueInfo { id: number; name: string; invite_code: string; team_count?: number; player_count?: number }
interface Drink { id: number; drink_type: 'beer' | 'wine' | 'shot'; points: number; timestamp: string }
interface HappyHourEvent { id: number; league_id: number; multiplier: number; remaining_ms: number; already_active?: boolean }
interface Membership { player_id: number; player_name: string; league_id: number; league_name: string; team_id: number | null; team_name: string | null }
interface RegisteredUser { id: number; username: string; is_admin: boolean; created_at: string; memberships: Membership[] }
```

## Styling

### Design System — iOS Dark Mode
Near-black background with elevated card surfaces, inspired by native iOS dark mode. Optimized for iPhone Add to Home Screen (standalone PWA).

### Theme Colors (Tailwind `app-*` and `label-*` prefixes)
- `app-bg: #0d0e10` — page background
- `app-card: #1a1b1f` — card surfaces
- `app-elevated: #26282d` — inputs, secondary surfaces
- `app-tertiary: #34363c` — hover/active states
- `app-separator: #2b2d32` — borders, dividers
- `app-accent: #ff8a3d` — primary orange accent
- `app-ink: #16100b` — text on accent and green buttons
- `app-green: #30d158` — success, confirmations
- `app-blue: #0a84ff` — links, info actions
- `app-red: #ff453a` — destructive actions, errors
- `app-yellow: #ffd60a` — happy hour, warnings
- `label-primary: #ffffff` — primary text
- `label-secondary: #a9acb4` — secondary text
- `label-soft: #c9cbd1` — supporting text on cards
- `label-tertiary: #92959e` — tertiary/muted text
- `label-quaternary: #858892` — disabled/faint text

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
Protected pages call `GET /api/auth/me` on mount. If unauthorized, redirect to `/signup`. Session info stored in component state. The `session` cookie is `HttpOnly` and same-origin — never add a browser token or `localStorage` fallback.

### Management Access
Roster mutations require league ownership **plus** a server-side management-password unlock (12 hours, stored on the session; admins bypass it). Pages check `GET /api/auth/manage-access` and treat `MANAGE_AUTH_REQUIRED` on any mutation as an expired unlock. Never cache or store the entered password.

### Free Agency
Players enter a league unassigned (`team_id === null`) and are labeled **Free Agent** in the UI. Only registered league members can be rostered — there is no add-player-by-name form. Free agents can score, and their historical points move with them when assigned.

### Points System
Beer/Seltzer = 1pt, Wine/Mixed = 2pt, Shot = 3pt. Multiplied during Happy Hour (default 2x). Points calculated server-side when drink is logged.

### UI Conventions
- Near-black background everywhere (`bg-app-bg`)
- iOS-style cards with `rounded-2xl` corners
- Orange accent for primary actions
- `active:` states for touch (not `hover:`)
- Loading/disabled states use `opacity-40`
- `window.confirm()` for destructive actions
- Inline error messages
- No modals except the dashboard's roll recap — expandable sections and inline forms
- Backend error bodies (`{ error, code }`) are displayed rather than generic text
- Error codes to recognize: `MANAGE_AUTH_REQUIRED`, `INVALID_MANAGE_PASSWORD`, `MANAGE_AUTH_UNAVAILABLE`, `REGISTERED_PLAYER_REQUIRED`, `PLAYER_ALREADY_ASSIGNED`, `PLAYER_NAME_CONFLICT`, `CROSS_LEAGUE_MOVE`
- Bottom tab bar for main navigation
- Safe area padding on all edges
