-- Bound hunter_account_save_history. Account saves themselves are never rate-limited:
-- a World 1 zone-change/disconnect write and the browser's keepalive on tab close
-- (MG-SYS-13/14) must land if they pass the progress guard.
--
-- Production (2026-12-08): this table was ~359 MB of a 375 MB / 500 MB free database
-- (22,423 refused copies, 475 checkpoints, 200 recent). Caps below stop unbounded growth.
-- The one-time DELETE + VACUUM FULL is NOT in this migration; see
-- supabase/manual/2026-12-08_prune_save_history.sql (owner ran that prune on Dec 8).
--
-- History throttle only: at most one 'recent' copy per account per ~10s, and at most
-- one stored refused copy per account per minute. Checkpoints still write on the
-- 15-minute bucket.
--
-- account_progress_regressed() is intentionally not replaced. The talent-rework guard
-- (20261205240000_save_guard_talent_rework.sql) stays in effect.

-- Caps: 50 recent / account, checkpoints 30 days, refused 20 / account and 7 days.
create or replace function public.prune_hunter_save_history(p_user_id uuid default null)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  deleted integer := 0;
begin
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
    where p_user_id is null or s.user_id = p_user_id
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
  get diagnostics deleted = row_count;
  return deleted;
end;
$function$;

comment on function public.prune_hunter_save_history(uuid) is
  'Drops extra hunter_account_save_history rows. 50 recent/account, 30-day checkpoints, 20 refused/account from the last 7 days. Call as service_role: select public.prune_hunter_save_history();';

revoke all on function public.prune_hunter_save_history(uuid) from public, anon, authenticated;
grant execute on function public.prune_hunter_save_history(uuid) to service_role;

create or replace function public.enforce_hunter_save_history_caps()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  perform public.prune_hunter_save_history(new.user_id);
  return new;
end;
$function$;

revoke all on function public.enforce_hunter_save_history_caps() from public, anon, authenticated;

drop trigger if exists enforce_hunter_save_history_caps on public.hunter_account_save_history;
create trigger enforce_hunter_save_history_caps
after insert on public.hunter_account_save_history
for each row execute function public.enforce_hunter_save_history_caps();

create or replace function public.archive_account_hunt_before_update()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  kind text := 'recent';
  store boolean := true;
  bucket_start timestamptz := date_trunc('hour', now())
    + floor(extract(minute from now()) / 15) * interval '15 minutes';
begin
  if not exists (
    select 1 from public.hunter_account_save_history
    where user_id = old.user_id
      and snapshot_kind = 'checkpoint'
      and created_at >= bucket_start
      and created_at < bucket_start + interval '15 minutes'
  ) then
    kind := 'checkpoint';
  elsif exists (
    select 1 from public.hunter_account_save_history
    where user_id = old.user_id
      and snapshot_kind = 'recent'
      and created_at >= clock_timestamp() - interval '10 seconds'
  ) then
    -- Hunt still writes. Skip only a duplicate recent history copy.
    store := false;
  end if;

  if store then
    insert into public.hunter_account_save_history
      (user_id, revision, saved_at, progress, snapshot_kind, created_at)
    values
      (old.user_id, old.revision, coalesce((old.progress->>'savedAt')::bigint, 0), old.progress, kind, clock_timestamp())
    on conflict (user_id, revision) do nothing;
  end if;

  perform public.prune_hunter_save_history(old.user_id);
  return new;
end;
$function$;

create or replace function public.save_account_hunt(
  p_user_id uuid,
  p_email text,
  p_progress jsonb
) returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  row public.hunter_accounts%rowtype;
  incoming numeric;
  current_at numeric;
begin
  if auth.role() <> 'service_role' then raise exception 'service role required'; end if;
  if p_email is null or char_length(p_email) < 3 or char_length(p_email) > 254 then raise exception 'bad email'; end if;
  if jsonb_typeof(p_progress) is distinct from 'object' then raise exception 'bad progress'; end if;
  if octet_length(p_progress::text) > 262144 then raise exception 'too large'; end if;

  incoming := coalesce((p_progress->>'savedAt')::numeric, 0);
  select * into row from public.hunter_accounts where user_id = p_user_id for update;
  if not found then
    insert into public.hunter_accounts (user_id, email, progress, revision)
    values (p_user_id, p_email, p_progress, 1)
    returning * into row;
    return jsonb_build_object('ok', true, 'revision', row.revision, 'savedAt', incoming);
  end if;

  current_at := coalesce((row.progress->>'savedAt')::numeric, 0);
  if incoming < current_at then
    return jsonb_build_object('ok', false, 'revision', row.revision, 'savedAt', current_at, 'progress', row.progress);
  end if;

  if public.account_progress_regressed(row.progress, p_progress) then
    if not exists (
      select 1 from public.hunter_account_save_history
      where user_id = row.user_id
        and snapshot_kind = 'rejected'
        and created_at >= clock_timestamp() - interval '1 minute'
    ) then
      insert into public.hunter_account_save_history
        (user_id, revision, saved_at, progress, snapshot_kind, created_at)
      values (row.user_id, -1 * (extract(epoch from clock_timestamp()) * 1000000)::bigint,
        incoming::bigint, p_progress, 'rejected', clock_timestamp())
      on conflict do nothing;
    end if;
    return jsonb_build_object(
      'ok', false,
      'protected', true,
      'revision', row.revision,
      'savedAt', current_at,
      'progress', row.progress
    );
  end if;

  update public.hunter_accounts
    set email = p_email, progress = p_progress, revision = revision + 1, updated_at = now()
    where user_id = p_user_id
    returning * into row;
  return jsonb_build_object('ok', true, 'revision', row.revision, 'savedAt', incoming);
end;
$function$;

revoke all on function public.save_account_hunt(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.save_account_hunt(uuid, text, jsonb) to service_role;

comment on table public.hunter_account_save_history is
  'Recoverable account checkpoints. Caps: 50 recent/account (at most one recent insert per ~10s), 15-minute checkpoints for 30 days, at most 20 refused copies/account from the last 7 days (one refused insert per account per minute). Account saves themselves are never rate-limited.';

-- Daily prune. pg_cron is already enabled for keep-world1-awake; if it is missing here,
-- run `select public.prune_hunter_save_history();` as service_role (SQL editor or psql).
do $cron$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = 'prune-hunter-save-history';
  perform cron.schedule(
    'prune-hunter-save-history',
    '15 4 * * *',
    $job$select public.prune_hunter_save_history()$job$
  );
exception
  when others then
    raise notice 'pg_cron unavailable or prune-hunter-save-history not scheduled (%). Run select public.prune_hunter_save_history(); daily as service_role.', sqlerrm;
end;
$cron$;
