# Codex Project Context

## Scope and source of truth

- This is a single Next.js App Router application, not separate frontend and backend services. The backend is implemented by route handlers in `app/api/**/route.ts` plus server-side modules in `lib/`.
- Default Codex ownership in this repository is backend-only: change `app/api/**`, `lib/**`, `schema.sql`, and backend configuration or documentation. Read client pages to understand API contracts, but do not edit UI files unless the user explicitly expands the scope.
- Treat current source code, `schema.sql`, `package.json`, and `package-lock.json` as authoritative. Most root Markdown guides predate the Neon migration and incorrectly describe mock, in-memory, JSON-file, `POSTGRES_URL`, or `/api/init-db` workflows.
- Keep this file updated whenever the backend architecture, schema, commands, environment variables, or API contracts change.

## Runtime architecture

- Runtime: Next.js 16.1.3, React 19, TypeScript in strict/no-emit mode, Node.js >= 20.9.0.
- HTTP entry points: `app/api/**/route.ts`; responses use `NextResponse.json`.
- Active persistence adapter: `lib/file-db.ts`. Despite its legacy name, it is the only adapter and uses `@neondatabase/serverless` plus `DATABASE_URL`. The connection is initialized lazily so type generation and builds do not require a live database.
- Authentication and authorization helpers are in `lib/auth.ts`; shared request validation/error handling is in `lib/api.ts`.
- Canonical clean-install schema: `schema.sql`. Existing databases use the reviewed SQL in `migrations/`, including the read-only preflights before migrations 001 and 002.
- Optional SMS wrapper: `lib/twilio.ts`. It reads Twilio credentials, but no current route calls it.
- Client consumers are in `app/signup/page.tsx`, `app/dashboard/page.tsx`, `app/score/page.tsx`, `app/manage/page.tsx`, and `app/admin/page.tsx`. Use them to confirm request and response shapes before changing an endpoint.
- `@/*` resolves from the repository root through `tsconfig.json`.

### Removed legacy paths

- `lib/mock-db.ts`, `lib/db.ts`, `lib/db-config.ts`, direct `@vercel/postgres` branches, and the dependency itself were removed.
- `data/db.json`, `data/README.md`, `reset-local.sh`, and file-database instructions are obsolete.
- `/api/init-db` and `/api/admin/reset` were removed. Database provisioning and destructive resets must not be exposed as public HTTP routes.

## Data model

`schema.sql` defines these domain tables plus `schema_migrations`:

- `accounts`: case-preserving, case-insensitively unique username, bcrypt password hash, and server-side admin flag.
- `leagues`: name, six-character invite code, owner account, and optional legacy next happy-hour time.
- `teams`: belong to a league.
- `players`: registered account-backed league personas; they always belong to one canonical league and may be assigned to a same-league team or remain a free agent.
- `drinks`: append-only scoring records with server-owned base points, applied multiplier/event, and an optional idempotency UUID.
- `events`: timed per-league point multipliers.
- `sessions`: UUID token, account, optional selected player, legacy optional pending league, rolling activity/expiry timestamps, and an optional time-limited management unlock.
- `league_powers`: one version number per league, the optimistic lock for every roll change.
- `team_powers`: saved rolls, accrual clock, Coaster, and safe-until time per team.
- `power_actions`: history of powers used, with an idempotency UUID per player.
- `point_adjustments`: points moved by powers. A team's total is its drinks plus these, never below zero.
- `water_logs`: water, worth no points and kept out of `drinks`.
- `cabo_tables`: one live Cabo card table per league, as JSON with a version number for optimistic locking. It includes hidden cards.

An account owns one persona per league and may own personas across leagues. Every player must reference a registered account. `players.league_id` is authoritative; a session's selected player is the selected league. Team/league consistency and normalized uniqueness are enforced by database constraints.

League deletion cascades through league data, selected-session players use `ON DELETE SET NULL`, team deletion unassigns players, and onboarding writes use single SQL statements. Account deletion is restricted while a player persona exists. Run `migrations/000_preflight.sql` before migration 001 and `002_preflight.sql` before migration 002; both intentionally stop on ambiguous legacy data rather than guessing identity or deleting history.

## API map

| Area | Methods and paths | Purpose |
| --- | --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout` | Account creation and database-backed session lifecycle |
| Auth | `GET /api/auth/me`, `POST /api/auth/select-league` | Resolve `onboarding`/`choose_league`/`ready` state or select an owned league |
| Auth | `GET/POST/DELETE /api/auth/manage-access` | Check, unlock for 12 hours, or relock league management access |
| Auth | `POST /api/auth/select-player` | Deprecated compatibility endpoint for the old picker |
| Leagues | `GET/POST/DELETE /api/leagues`, `GET /api/leagues/[id]`, `POST /api/leagues/join` | List, create, delete, inspect, and resolve by invite code |
| Teams | `GET/POST/DELETE /api/teams`, `GET /api/teams/[id]` | Team list/detail, blank-team creation, and deletion |
| Teams | `POST/PATCH /api/teams/manage` | Assign a registered free agent by player ID and rename a team |
| Players | `GET/POST /api/players`, `GET /api/players/[id]` | Rankings/detail and deprecated pending-onboarding compatibility |
| Players | `PATCH/DELETE /api/players/manage` | Same-league move or unassign a player |
| Drinks | `POST/DELETE /api/drinks`, `GET /api/drinks/[playerId]`, `GET /api/drinks/recent` | Score, undo, history, and league activity feed |
| Powers | `GET/POST /api/powers` | The league's rolls, places, and power history; use a power |
| Cabo | `GET/POST /api/cabo` | The league's card table as this player may see it; make a move |
| Events | `GET/POST /api/events/active` | Read or manually start a league happy hour |
| Admin | `GET /api/admin/users` | Safe global registered-account and league-membership list for administrators |

Dynamic route parameters are promises in the current Next.js handlers and are awaited before use. Collection filters and destructive IDs are generally query parameters such as `leagueId` and `id`. API/database field names intentionally remain snake_case.

## Core behavior

- Drink values are server-owned: beer/seltzer = 1 point, wine/mixed drink = 2, shot = 3. Never accept arbitrary points from the client.
- `POST /api/drinks` also accepts `drink_type: "water"` (0 points); remove one with `DELETE /api/drinks?id=&type=water`.
- Roll rules live in `lib/powers.ts` (`POWER_RULES`) as pure functions. A team earns a roll every 30 minutes up to its place (1st saves 1, 5th saves 5). There is no scheduler: due rolls are banked on the next request.
- Powers read the league, compute the result, and write everything in one statement guarded by `league_powers.version`, retrying when another request got there first.
- Coasters are secret. Never expose a rival's Coaster in a response.
- Cabo is a side game and never touches drinks, points, or rolls. Its rules are pure functions in `lib/cabo.ts`. Send browsers only `caboView`, never the stored state, which holds everyone's hidden cards.
- An active event multiplies the stored points. Happy hour is manual-only and defaults to 10 minutes at 2x.
- Invite codes are six uppercase characters chosen from a reduced, unambiguous alphabet.
- Player-name uniqueness is case-insensitive within a league and database-enforced.
- Creating or joining a league atomically creates an account-linked free-agent persona and selects it. Managers never create name-only players or claim personas by display-name match.
- `POST /api/teams` creates an empty team. Roster assignment uses an existing registered league `playerId`; cross-league and unregistered assignments are rejected.
- Dashboard clients poll teams every 5 seconds and recent drinks/events every 10 seconds, so preserve stable JSON shapes and efficient league-scoped queries.
- No scheduler starts events and no route sends happy-hour SMS.

## Authentication and security reality

- Passwords are hashed with bcrypt (cost 10). Sessions are random UUID rows with a rolling 180-day expiry refreshed at most once per day.
- The `session` cookie is HTTP-only, `SameSite=Lax`, path `/`, has a rolling 180-day max age, and is `Secure` in production.
- Every active route requires a database session except register/login/logout. Reads are selected-league scoped; legacy onboarding reads require the session's pending league. Management requires league ownership plus a current password unlock, or `accounts.is_admin`.
- Drink scoring ignores client player IDs and always uses the account-owned selected player. Admin authorization is server-side.
- League management mutations require both owner authorization and a current server-verified management unlock; global administrators bypass the shared management password. The password must never be bundled into the UI.

## Environment and database setup

- Required at runtime: `DATABASE_URL` for Neon and `MANAGE_PASSWORD` for non-admin league management. Importing the adapter does not connect until a database method is called.
- Optional: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_PHONE_NUMBER` for `lib/twilio.ts`.
- `.env.example` documents the active variables. Set `MANAGE_PASSWORD` to the agreed value only in local/deployment secrets; do not commit it. `RESET_SECRET` and `POSTGRES_*` variables are not used.
- Provision a new database by applying `schema.sql` directly, for example with the Neon SQL editor or `psql "$DATABASE_URL" -f schema.sql`. Never claim `/api/init-db` performed provisioning.
- Schema changes must update `schema.sql` and include an explicit rollout/migration plan for existing databases; the current backend requires migrations 001 to 004 in order. Editing idempotent `CREATE TABLE IF NOT EXISTS` definitions alone will not alter deployed tables.
- Never commit `.env`, `.env.local`, connection strings, passwords, session tokens, or Twilio credentials.

## Backend change conventions

- Follow the active flow: route handler -> validation/authentication -> `fileDb` method -> parameterized Neon SQL -> JSON response.
- Add new SQL and persistence behavior to `lib/file-db.ts`; do not extend inactive adapter branches unless the task explicitly includes removing or redesigning the compatibility layer.
- Validate parsed JSON, enum values, query parameters, numeric IDs, resource existence, and cross-resource league consistency at the server boundary.
- Preserve parameterized tagged-template SQL. Do not build SQL by concatenating user input.
- For multi-row or multi-table writes, account for partial failure and concurrency; use an appropriate atomic strategy rather than copying the current check-then-write patterns blindly.
- Keep errors JSON-shaped with a suitable HTTP status, log useful server context, and do not return credentials, password hashes, session tokens, or raw internal errors.
- When changing a response contract, search all `fetch('/api/...')` consumers in `app/**/*.tsx` and either preserve compatibility or explicitly coordinate the client change.
- Do not silently fix unrelated frontend or legacy-documentation issues during a backend task. Record them separately if they affect correctness.

## Commands and validation

```bash
npm ci
npm run dev
npm run typecheck:backend
npm run typecheck
npm run build
npm run start
```

- Prefer `npm ci` because the lockfile is committed.
- There is no automated test runner or safe disposable database configured. Database integration testing requires a separately identified test database with the migration applied.
- `npm run build` is the primary repository-wide validation and `npm exec tsc -- --noEmit` is the focused type check.
- Do not report `npm run lint` as a valid check in the current repository. It runs removed `next lint` behavior, has no ESLint configuration, and pairs Next 16.1.3 with `eslint-config-next` 15.1.3.
- Backend runtime or smoke testing requires a safe Neon database with `schema.sql` already applied. Never run destructive routes or SQL against an unidentified database.
- After backend changes, at minimum run the type check and build when dependencies and required environment are available. State clearly when validation could not run and why.
