# Backend contract handoff

This file is the coordination contract for the concurrent UI overhaul. The dashboard data shapes remain snake_case and its polling intervals do not need to change.

## Required navigation behavior

Both `POST /api/auth/login` and `GET /api/auth/me` return one of these states:

```ts
type AuthState =
  | {
      state: 'onboarding';
      account: { username: string; isAdmin: boolean };
      player: null;
      leagues: [];
      pendingLeague: { id: number; name: string; inviteCode: string } | null;
      needsOnboarding: true; // temporary compatibility field
    }
  | {
      state: 'choose_league';
      account: { username: string; isAdmin: boolean };
      player: null;
      leagues: Array<{
        id: number;          // league id
        name: string;
        playerId: number;
        teamName: string;
        totalPoints: number;
      }>;
      players: unknown[];    // temporary legacy picker field; do not use in new UI
    }
  | {
      state: 'ready';
      account: { username: string; isAdmin: boolean };
      player: Player;
      league: { id: number; name: string };
      redirect: '/dashboard'; // temporary compatibility field
    };
```

Navigation must be:

- `onboarding` -> resume `pendingLeague` when present; otherwise show join/create flow.
- `choose_league` -> render `leagues`, then call `POST /api/auth/select-league` with `{ "leagueId": number }`.
- `ready` -> `/dashboard`.

`POST /api/auth/select-player` remains temporarily for the old UI but is deprecated. A picker refresh is restored by `/api/auth/me`; do not infer onboarding merely from `player === null`.

## Onboarding

- Every onboarding call requires the session cookie.
- `POST /api/leagues/join` validates the invite and records a pending league in the session. Body: `{ "invite_code": "ABC234" }`.
- `POST /api/leagues` creates an owned league and records it as pending. Body: `{ "name": string }`.
- After either call, finish with exactly one of:
  - `POST /api/teams` with `{ name, players, league_id }`.
  - `POST /api/teams/manage` with `{ teamId, playerName }` to join an existing team.
  - `POST /api/players` with `{ playerName, leagueId }` to join unassigned.
- The finishing call atomically creates/claims the caller's persona, selects it, and clears the pending league.
- Public league browsing is gone. `GET /api/leagues` returns only the caller's leagues, except for server-authorized admins.

## Dashboard and scoring

- Dashboard collection routes require authentication and derive/verify league scope from the selected session. Existing `leagueId` parameters may remain, but a mismatch returns `403`.
- Do not issue collection requests before `/api/auth/me` returns `ready`.
- `POST /api/drinks` body is `{ "drink_type": "beer" | "wine" | "shot", "request_id"?: UUID }`. Remove `player_id`; the backend always scores the selected persona.
- Generate one `request_id` per tap and reuse it for network retries. This prevents duplicate scoring.
- `DELETE /api/drinks?id=...` only removes a drink belonging to the selected persona.
- `GET /api/drinks/[playerId]` only permits the selected persona's history.
- Existing team/player/recent-drink response field names used by the dashboard are preserved.

## Management and admin UI

- `accounts.is_admin` is the server-side global admin flag; `account.isAdmin` is exposed by the auth state.
- League owner or global admin is required for rename/move/unassign/delete and happy-hour trigger operations. Handle `403` in the UI.
- `POST /api/teams/manage` has two safe modes:
  - pending onboarding: claims/creates the caller and selects them;
  - owner/admin roster management: creates an unclaimed player and never changes the caller's session.
- `DELETE /api/players/manage?id=...` now unassigns the player from the team; it does not delete their identity or drinks. The response includes `unassigned: true`.
- Deleting a team unassigns its players. The response includes `playersUnassigned: true`.
- `POST /api/events/active?leagueId=...` is owner/admin only.
- Remove the client-only password gate and the reset UI. `/api/admin/reset` and `/api/init-db` no longer exist.

## Error handling

Errors are JSON: `{ error: string, code?: string }`.

- `400`: malformed JSON, invalid IDs, invalid enum/string/array input.
- `401`: missing or expired session.
- `403`: authenticated but outside the selected league or lacking owner/admin permission.
- `404`: resource not found.
- `409`: selection/onboarding conflict, stale selection, duplicate membership/name, or cross-league move.

Important codes include `UNAUTHENTICATED`, `LEAGUE_SELECTION_REQUIRED`, `STALE_SELECTION`, `FORBIDDEN`, `ALREADY_MEMBER`, `INVALID_INPUT`, and `CONFLICT`.
