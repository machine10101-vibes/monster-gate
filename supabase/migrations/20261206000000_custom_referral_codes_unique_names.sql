-- 1. Custom referral codes. A player may replace their random 8-character code with one they choose: 4–16
--    letters and digits, stored upper-case. The existing unique constraint keeps every code distinct (and,
--    because codes are stored upper-case, "Hunter" and "HUNTER" are the same code).
-- 2. Hunter names. Every World 1 character already has a unique name (characters_name_lower_idx). Character
--    creation now checks a name against World 1 while the player types, and reserves it when the character is
--    made, so two players creating hunters at the same time cannot both be told a name is free.

alter table public.referral_codes drop constraint if exists referral_codes_code_check;
alter table public.referral_codes add constraint referral_codes_code_check check (code ~ '^[A-Z0-9]{4,16}$');

create or replace function public.claim_referral(p_user_id uuid, p_code text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_referrer uuid;
begin
  if p_user_id is null or p_code is null or p_code !~ '^[A-Z0-9]{4,16}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  select user_id into v_referrer from public.referral_codes where code = p_code;
  if v_referrer is null then return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  if v_referrer = p_user_id then return jsonb_build_object('ok', false, 'reason', 'self'); end if;
  if exists (select 1 from public.referrals where referee_id = p_user_id) then
    return jsonb_build_object('ok', false, 'reason', 'already_referred');
  end if;
  if exists (select 1 from public.referrals where referee_id = v_referrer and referrer_id = p_user_id) then
    return jsonb_build_object('ok', false, 'reason', 'circular');
  end if;
  if exists (select 1 from public.membership_payments where user_id = p_user_id) then
    return jsonb_build_object('ok', false, 'reason', 'already_subscribed');
  end if;
  insert into public.referrals(referee_id, referrer_id, code) values (p_user_id, v_referrer, p_code)
  on conflict (referee_id) do nothing;
  return jsonb_build_object('ok', true);
end; $$;
revoke all on function public.claim_referral(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_referral(uuid, text) to service_role;

-- Names held for a character that was just made on a device and has not entered World 1 yet.
create table if not exists public.hunter_name_reservations (
  name_key text primary key check (name_key = lower(name_key) and char_length(name_key) between 2 and 14),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists hunter_name_reservations_user_idx on public.hunter_name_reservations (user_id);
alter table public.hunter_name_reservations enable row level security;
revoke all on public.hunter_name_reservations from anon, authenticated;
grant all on public.hunter_name_reservations to service_role;

-- 'available', 'taken' or 'invalid'. p_owned holds the World 1 record ids of the asking account's characters
-- (the account id and the id derived from the account and the name), so a player's own hunter never blocks them.
create or replace function public.hunter_name_status(p_user_id uuid, p_name text, p_owned uuid[])
returns text language plpgsql stable security definer set search_path = ''
as $$
declare v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
declare v_key text := lower(v_name);
begin
  if p_user_id is null or char_length(v_name) not between 2 and 14 or v_name !~ '^[A-Za-z][A-Za-z'' -]*$' then
    return 'invalid';
  end if;
  if exists (select 1 from public.characters c where lower(c.name) = v_key
             and not (c.user_id = p_user_id or c.user_id = any(coalesce(p_owned, '{}'::uuid[])))) then
    return 'taken';
  end if;
  if exists (select 1 from public.hunter_name_reservations r where r.name_key = v_key
             and r.user_id <> p_user_id and r.expires_at > now()) then
    return 'taken';
  end if;
  return 'available';
end; $$;
revoke all on function public.hunter_name_status(uuid, text, uuid[]) from public, anon, authenticated;
grant execute on function public.hunter_name_status(uuid, text, uuid[]) to service_role;

-- Hold a name for 30 days (renewed each time the owner reserves it). Returns the same words as hunter_name_status.
create or replace function public.reserve_hunter_name(p_user_id uuid, p_name text, p_owned uuid[])
returns text language plpgsql security definer set search_path = ''
as $$
declare v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
declare v_state text;
declare v_rows int;
begin
  v_state := public.hunter_name_status(p_user_id, v_name, p_owned);
  if v_state <> 'available' then return v_state; end if;
  insert into public.hunter_name_reservations as r (name_key, user_id, name, expires_at)
  values (lower(v_name), p_user_id, v_name, now() + interval '30 days')
  on conflict (name_key) do update set user_id = excluded.user_id, name = excluded.name, expires_at = excluded.expires_at,
    created_at = case when r.user_id = excluded.user_id then r.created_at else now() end
  where r.user_id = excluded.user_id or r.expires_at <= now();
  get diagnostics v_rows = row_count;
  return case when v_rows > 0 then 'available' else 'taken' end;
end; $$;
revoke all on function public.reserve_hunter_name(uuid, text, uuid[]) from public, anon, authenticated;
grant execute on function public.reserve_hunter_name(uuid, text, uuid[]) to service_role;

-- A deleted character gives its held name back.
create or replace function public.release_hunter_name(p_user_id uuid, p_name text)
returns void language sql security definer set search_path = ''
as $$
  delete from public.hunter_name_reservations
  where user_id = p_user_id and name_key = lower(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')));
$$;
revoke all on function public.release_hunter_name(uuid, text) from public, anon, authenticated;
grant execute on function public.release_hunter_name(uuid, text) to service_role;
