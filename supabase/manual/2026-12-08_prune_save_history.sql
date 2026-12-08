-- ONE-TIME production cleanup for public.hunter_account_save_history.
-- Needs the owner's approval. Do not apply from an agent session, CI, or a migration.
--
-- Why: production is at ~375 MB of a 500 MB free database. ~359 MB is this table:
--   22,423 refused-save copies, 475 checkpoints, 200 recent copies.
-- This DELETE keeps the same caps as 20261208120000_save_history_retention_and_rate_limit.sql:
--   50 recent / account, checkpoints from the last 30 days, at most 20 refused / account
--   from the last 7 days.
-- Expected remaining live data: about 10–15 MB (checkpoints + recent + 20 refused/account).
-- Expected space freed after VACUUM FULL: about 340–350 MB.
-- VACUUM FULL copies only the live remainder (~10–15 MB), which fits in the ~125 MB still free.
-- It takes an exclusive lock; run during a quiet window.
--
-- Production order (owner):
--   1. This DELETE, then VACUUM FULL (this file).
--   2. Apply migration 20261208120000_save_history_retention_and_rate_limit.sql.
--   3. Deploy the changed edge functions (hunter, membership, wallet, signup, admin).
--
-- Standalone: this file does not call prune_hunter_save_history(), so it can run before
-- that function exists.

begin;

delete from public.hunter_account_save_history h
using (
  select s.user_id, s.revision, s.snapshot_kind, s.created_at,
    row_number() over (
      partition by s.user_id, s.snapshot_kind
      order by
        case s.snapshot_kind when 'recent' then s.revision end desc nulls last,
        s.created_at desc
    ) as rn
  from public.hunter_account_save_history s
) ranked
where h.user_id = ranked.user_id
  and h.revision = ranked.revision
  and (
    (h.snapshot_kind = 'recent' and ranked.rn > 50)
    or (h.snapshot_kind = 'checkpoint' and h.created_at < now() - interval '30 days')
    or (h.snapshot_kind = 'rejected' and (
      h.created_at < now() - interval '7 days' or ranked.rn > 20
    ))
  );

commit;

-- VACUUM FULL cannot run inside a transaction. Run after the DELETE commits:
--   vacuum full public.hunter_account_save_history;
vacuum full public.hunter_account_save_history;
