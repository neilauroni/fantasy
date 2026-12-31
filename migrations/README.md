# Database rollout

Do not run migrations against an unidentified database. Take a restorable Neon snapshot or branch first.

## Existing database

### Establish backend integrity (migration 001)

1. Run `000_preflight.sql`. Every result set must be empty.
2. Resolve reported duplicates manually. Preserve drink rows; for duplicate account/league personas, keep one canonical owned player and set `account_id = NULL` on the others.
3. Review which existing account should own each league. Migration `001` defaults to the account attached to the lowest player id in that league.
4. Apply `001_backend_integrity.sql` in one operation. It is transactional and aborts on unresolved ambiguity.
5. Provision global administrators explicitly after reviewing the account id:

   ```sql
   UPDATE accounts SET is_admin = TRUE WHERE id = <reviewed_account_id>;
   ```

6. Continue with migration 002 below before deploying a backend that requires registered memberships.

### Require registered memberships and persistent sessions (migration 002)

1. Confirm migration `001_backend_integrity` is recorded in `schema_migrations`.
2. Run `002_preflight.sql`. It reports every player that is not linked to a registered account, together with league, team, and drink history. The result must be empty before continuing.
3. Resolve every reported player manually. Never attach a player to an account merely because their names match. Preserve drink history and verify the existing one-persona-per-account-per-league constraint before assigning an `account_id`.
4. Apply `002_registered_memberships_and_sessions.sql` in one operation. It is transactional and refuses to run while any unregistered player remains.
5. Deploy the matching backend and frontend contracts together. The old backend can create players without accounts, so it must not continue accepting writes after migration 002 is applied.

Migration 002 keeps sessions that had already passed the old 30-day lifetime expired. Sessions that were still valid when the migration began receive a new 180-day expiry.

### Add rolls and powers (migration 003)

1. Confirm migration `002_registered_memberships_and_sessions` is recorded in `schema_migrations`.
2. Apply `003_rolls_and_powers.sql` in one operation **before** deploying the matching app: team totals read its tables. It only creates tables, so the previous app keeps working after it runs, and running it twice is safe.
3. Deploy the backend and frontend together.

To roll back, redeploy the previous app. The new tables can stay: drink records are never changed by powers.

### Add the Cabo side game (migration 004)

1. Confirm migration `003_rolls_and_powers` is recorded in `schema_migrations`.
2. Apply `004_cabo.sql` before deploying the matching app. It only creates `cabo_tables`; running it twice is safe.

To roll back, redeploy the previous app. The table can stay.

## Fresh database

Apply `schema.sql`; do not also apply migrations `001` to `004`.

## Rollback

Migration 002 makes `players.account_id` mandatory and changes account deletion to `RESTRICT`; the old backend is not write-compatible with that invariant. Restore the Neon snapshot/branch if migration 002 itself must be reversed. Do not make `account_id` nullable again or detach identities after new writes have been accepted.
