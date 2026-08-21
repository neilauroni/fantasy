# Backend contract and frontend handoff

The backend in this branch requires migration `002_registered_memberships_and_sessions` and a server-only `MANAGE_PASSWORD` deployment secret. Set that secret to the agreed value in the hosting environment; never place it in a client component, browser storage, or a committed env file.

No frontend files were changed. The changes below must be coordinated with the UI deployment because the old signup and name-based roster forms are intentionally incompatible with the hardened APIs.

## Authentication and persistence

The `session` cookie remains first-party, `HttpOnly`, production-`Secure`, and path `/`. It is now `SameSite=Lax`, has a 180-day lifetime, and is renewed at most once per day while the user is active. The matching database session has a rolling `expires_at`; do not add a browser token or `localStorage` fallback.

`POST /api/auth/login`, `POST /api/auth/register`, and `GET /api/auth/me` continue to return the existing top-level auth states:

- `onboarding`: registered account has not joined or created a league.
- `choose_league`: account belongs to multiple leagues but none is selected.
- `ready`: includes the selected `player` and `league` and may navigate to `/dashboard`.

Frontend work in `app/signup/page.tsx`:

- Keep the initial `GET /api/auth/me`; same-origin fetch sends the cookie automatically.
- Use `router.replace` after session restoration/login so Back does not return to the login form.
- Add Safari autofill hints: `username`, `current-password`, and `new-password` as appropriate.
- The signup page's current fake sign-out action only changes local UI state. Replace it with `POST /api/auth/logout` before clearing local state.

Private browsing, cleared Safari website data, and switching hostnames cannot preserve a browser login.

## League onboarding is now immediate free agency

These operations now atomically create an account-linked player with `team_id: null`, select it in the current session, and return a top-level `ready` auth state:

```http
POST /api/leagues/join
Content-Type: application/json

{ "invite_code": "ABC234" }
```

```http
POST /api/leagues
Content-Type: application/json

{ "name": "League name" }
```

The response preserves the league fields for transition and adds the auth state:

```ts
{
  success: true;
  id: number;
  name: string;
  invite_code: string;
  created_at: string;
  is_owner: boolean;
  state: 'ready';
  account: { username: string; isAdmin: boolean };
  player: Player; // account-linked, team_id is null
  league: { id: number; name: string };
  redirect: '/dashboard';
}
```

The initial player name is the registered username. If that display name is already used in the league, the backend generates a collision-resistant fallback name. Identity is never inferred from a matching display name.

Frontend work in `app/signup/page.tsx`:

- On successful league join/create, pass the response directly to the existing auth-state router and navigate to the dashboard.
- Remove the mandatory player/team second stage: `signup-name`, `team-choice`, `join-team`, and `signup-team` modes.
- Remove teammate-name entry and the old calls to `POST /api/teams/manage { teamId, playerName }`, `POST /api/players`, and `POST /api/teams { name, players, league_id }`.
- `POST /api/players` remains only as a safe compatibility path for a legacy pending session; new UI must not use it.

## Management password

The password is checked only by the server. A valid unlock is stored on the current database session for 12 hours. It supplements league owner authorization; it does not replace it. Global administrators bypass this shared password.

```http
GET /api/auth/manage-access
```

- Owner, unlocked or locked: `200 { authorized, passwordRequired: true, expiresAt: string | null }`
- Administrator: `200 { authorized: true, passwordRequired: false, expiresAt: null }`
- Authenticated non-owner: `403 FORBIDDEN`
- No valid login: `401 UNAUTHENTICATED`

```http
POST /api/auth/manage-access
Content-Type: application/json

{ "password": "user-entered value" }
```

- Correct: `200 { authorized: true, passwordRequired: true, expiresAt }`
- Incorrect: `403 INVALID_MANAGE_PASSWORD`
- Missing server secret: `503 MANAGE_AUTH_UNAVAILABLE`

`DELETE /api/auth/manage-access` removes the current session's unlock.

Frontend work in `app/manage/page.tsx`:

- After `/api/auth/me` returns `ready`, check `GET /api/auth/manage-access` before loading/rendering management controls.
- Show a password form for a locked owner, submit only to the endpoint above, and never cache the value.
- Treat `403` from management mutations with `MANAGE_AUTH_REQUIRED` as an expired lock and return to the password form.
- Offer an explicit lock action if desired using `DELETE`.

Frontend work in `app/dashboard/page.tsx` and `app/score/page.tsx`:

- The Manage tab is currently shown to every user. Check `GET /api/auth/manage-access` after auth.
- Show the tab for a selected-league owner (including a locked owner so they can reach the prompt) or an administrator; hide it when the endpoint returns `403`.

Ordinary team/player collection reads remain league-member accessible because the dashboard consumes them. Protection is enforced on every management mutation, even if a user navigates directly to `/manage`.

## Registered-only roster management

Every `players` row is now a registered account's league membership. `account_id` is database-required, and account deletion is restricted while memberships exist. The old placeholder creation and name-based claim paths were removed.

Assign an existing registered free agent:

```http
POST /api/teams/manage
Content-Type: application/json

{ "teamId": 12, "playerId": 34 }
```

Success:

```json
{ "success": true, "assigned": true, "playerId": 34, "teamId": 12 }
```

The player must be registered, in the same league, and currently unassigned (or already on that team). Relevant conflicts are `REGISTERED_PLAYER_REQUIRED`, `CROSS_LEAGUE_MOVE`, and `PLAYER_ALREADY_ASSIGNED`.

Existing move/unassign contracts remain:

```http
PATCH /api/players/manage
{ "playerId": 34, "newTeamId": 56 }

DELETE /api/players/manage?id=34
```

All three require selected-league ownership plus a current management unlock, or global administrator status.

Frontend work in `app/manage/page.tsx` and `app/admin/page.tsx`:

- Delete the arbitrary `playerName` add form.
- Populate an "Assign Free Agent" picker from league players whose `team_id === null` and send `playerId`.
- Make the frontend `team_id` and `team_name` types nullable.
- Use a league-filtered team selector for moves instead of accepting a raw team ID.
- Display backend error bodies for non-2xx responses.

There is no later account-link step: registration creates the account, joining creates its linked free-agent membership, and management assigns that same membership to a team.

## Blank teams

Create a team without players:

```http
POST /api/teams
Content-Type: application/json

{ "name": "Team name", "leagueId": 7 }
```

This returns the new team with status `201` and requires owner plus management unlock, or administrator status. A legacy non-empty `players` array is rejected with `REGISTERED_PLAYER_REQUIRED`.

Frontend work in `app/admin/page.tsx`:

- Add league and team-name inputs and call the contract above.
- Do not send `players` or the legacy `league_id` field.
- Refresh team data after `201`.

Empty teams already work in existing team reads and dashboard aggregation.

## Registered users for the admin console

`GET /api/admin/users` is global-administrator-only and returns a safe array without password hashes or session data:

```ts
interface RegisteredUser {
  id: number;
  username: string;
  is_admin: boolean;
  created_at: string;
  memberships: Array<{
    player_id: number;
    player_name: string;
    league_id: number;
    league_name: string;
    team_id: number | null;
    team_name: string | null;
  }>;
}
```

Frontend work in `app/admin/page.tsx`:

- Fetch this endpoint with leagues, teams, and players and add a Registered Users section.
- Include accounts with no memberships; show admin status and creation date.
- Render each membership and use `Free Agent` when `team_name` is null.
- Cross-reference membership `player_id` when labeling registered free agents in the assignment picker.
- Check `data.account?.isAdmin` before requiring auth state `ready`; an administrator with no league persona must still reach the global console.
- Parse each fetch response once. The existing league fetch consumes `.json()` and then attempts to consume/clone it again.

## Scoring note

Free agents can score. Current team totals are based on the player's current `team_id`, so when a free agent is assigned, their historical points immediately count toward that team. Changing that behavior would require recording team membership on each drink or maintaining membership history; it is not part of this backend change.

## Errors

Errors remain JSON: `{ error: string, code?: string }`. In addition to existing codes, the UI should recognize `MANAGE_AUTH_REQUIRED`, `INVALID_MANAGE_PASSWORD`, `MANAGE_AUTH_UNAVAILABLE`, `REGISTERED_PLAYER_REQUIRED`, `PLAYER_ALREADY_ASSIGNED`, and `PLAYER_NAME_CONFLICT`.
