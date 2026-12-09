-- A free 10-day Gate Pass for every new account, switched on by itself at launch.
-- signup calls grant_welcome_pass() right after it creates the account. The pass
-- starts at launch (2027-01-01 08:00 UTC = 12:00 AM PT, the site countdown) or at
-- once for accounts made after that. A pg_cron job switches on due passes; before
-- launch it does nothing. One pass per account; it extends the same Gate Pass
-- expiry (memberships.expires_at) that the rest of the game already reads.

create table if not exists public.welcome_passes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  starts_at timestamptz not null,
  activated_at timestamptz,
  expires_at timestamptz
);

create index if not exists welcome_passes_due_idx
  on public.welcome_passes(starts_at) where activated_at is null;

alter table public.welcome_passes enable row level security;
revoke all on public.welcome_passes from anon, authenticated;
grant all on public.welcome_passes to service_role;

create or replace function public.welcome_pass_launch()
returns timestamptz language sql immutable set search_path = ''
as $$ select timestamptz '2027-01-01 08:00:00+00' $$;

create or replace function public.activate_welcome_passes(p_user_id uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
  v_expires timestamptz;
  v_count integer := 0;
begin
  for v_row in
    select w.user_id from public.welcome_passes w
     where w.activated_at is null and w.starts_at <= now()
       and (p_user_id is null or w.user_id = p_user_id)
     order by w.starts_at
     for update skip locked
  loop
    insert into public.memberships(user_id, klever_address, expires_at, trial_pass_expires_at, updated_at)
    values (v_row.user_id, null, now() + interval '10 days', now() + interval '10 days', now())
    on conflict (user_id) do update
      set expires_at = greatest(public.memberships.expires_at, now()) + interval '10 days',
          trial_pass_expires_at = greatest(coalesce(public.memberships.trial_pass_expires_at, now()), now()) + interval '10 days',
          updated_at = now()
    returning expires_at into v_expires;
    update public.welcome_passes set activated_at = now(), expires_at = v_expires where user_id = v_row.user_id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

create or replace function public.grant_welcome_pass(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_starts timestamptz := greatest(now(), public.welcome_pass_launch());
  v_row public.welcome_passes;
begin
  if p_user_id is null then raise exception 'invalid user'; end if;
  insert into public.welcome_passes(user_id, starts_at) values (p_user_id, v_starts)
  on conflict (user_id) do nothing;
  perform public.activate_welcome_passes(p_user_id);
  select * into v_row from public.welcome_passes where user_id = p_user_id;
  return jsonb_build_object('ok', true, 'starts_at', v_row.starts_at, 'active', v_row.activated_at is not null, 'expires_at', v_row.expires_at);
end;
$$;

revoke all on function public.welcome_pass_launch() from public, anon, authenticated;
revoke all on function public.activate_welcome_passes(uuid) from public, anon, authenticated;
revoke all on function public.grant_welcome_pass(uuid) from public, anon, authenticated;
grant execute on function public.welcome_pass_launch() to service_role;
grant execute on function public.activate_welcome_passes(uuid) to service_role;
grant execute on function public.grant_welcome_pass(uuid) to service_role;

create extension if not exists pg_cron;

do $$
begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'activate-welcome-passes';
end $$;

select cron.schedule(
  'activate-welcome-passes',
  '*/10 * * * *',
  $job$select public.activate_welcome_passes()$job$
);
