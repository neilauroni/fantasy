# Database rollout

Do not run migrations against an unidentified database. Take a restorable Neon snapshot or branch first.

## Existing database

1. Run `000_preflight.sql`. Every result set must be empty.
2. Resolve reported duplicates manually. Preserve drink rows; for duplicate account/league personas, keep one canonical owned player and set `account_id = NULL` on the others.
3. Review which existing account should own each league. Migration `001` defaults to the account attached to the lowest player id in that league.
4. Apply `001_backend_integrity.sql` in one operation. It is transactional and aborts on unresolved ambiguity.
5. Provision global administrators explicitly after reviewing the account id:

   ```sql
   UPDATE accounts SET is_admin = TRUE WHERE id = <reviewed_account_id>;
   ```

6. Deploy the backend and the UI contract in `BACKEND_HANDOFF.md` together.

## Fresh database

Apply `schema.sql`; do not also apply migration `001`.

## Rollback

Prefer rolling back application code while leaving the compatible columns, indexes, and canonical league backfill in place. If the migration itself must be reversed, restore the Neon snapshot/branch. Do not attempt to split or recreate identities after new writes have been accepted.
