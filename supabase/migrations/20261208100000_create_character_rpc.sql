-- MG-SEC-11 (data side): World 1 character creation must enforce slot limits and unique
-- names in the database. Slot checks in the browser are not enough.
--
-- public.create_character / public.list_characters are SECURITY DEFINER and executable
-- by service_role only. Do not grant them to anon or authenticated. World 1 (server/)
-- still inserts into public.characters directly today; this migration does not change
-- that path. After Brandon applies this file, MG Servers must call create_character
-- and only spawn hunters the function returns (see docs/character-api.md).
--
-- Name length stays 2–14 with charset ^[A-Za-z][A-Za-z' -]*$ (client roster + table
-- check). The ticket mentioned 3–16; changing that here would reject live 2-letter
-- names and 15–16-letter names would fail characters_name_len.
--
-- This file does not delete character rows. Duplicate lower(name) groups, if any,
-- are recorded in public.character_name_duplicate_report and the unique index is
-- left uncreated rather than failing the migration.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Duplicate-name report (empty when the unique index is already holding)
-- ---------------------------------------------------------------------------
create table if not exists public.character_name_duplicate_report (
  name_key text primary key,
  n integer not null,
  user_ids uuid[] not null,
  names text[] not null,
  noted_at timestamptz not null default now()
);
alter table public.character_name_duplicate_report enable row level security;
revoke all on table public.character_name_duplicate_report from public, anon, authenticated;
grant select, insert, update, delete on table public.character_name_duplicate_report to service_role;

delete from public.character_name_duplicate_report;

insert into public.character_name_duplicate_report (name_key, n, user_ids, names)
select lower(c.name) as name_key,
       count(*)::integer,
       array_agg(c.user_id order by c.created_at, c.user_id),
       array_agg(c.name order by c.created_at, c.user_id)
  from public.characters c
 group by lower(c.name)
having count(*) > 1;

do $dup$
declare
  v_groups integer;
begin
  select count(*)::integer into v_groups from public.character_name_duplicate_report;
  if v_groups > 0 then
    raise notice 'MG-SEC-11: % duplicate lower(name) group(s) on public.characters. Unique index not created. See public.character_name_duplicate_report. Rows were not deleted.', v_groups;
    -- Lookup aid only. A unique index would fail while duplicates remain.
    if to_regclass('public.characters_name_lower_idx') is null then
      execute 'create index if not exists characters_name_lower_lookup_idx on public.characters (lower(name))';
    end if;
  else
    -- Already created by 20261115074234_characters.sql in a clean database.
    if to_regclass('public.characters_name_lower_idx') is null then
      execute 'create unique index characters_name_lower_idx on public.characters (lower(name))';
    end if;
  end if;
end;
$dup$;

-- ---------------------------------------------------------------------------
-- Name helpers (trim / lower / World 1 record id). Same derivation as
-- server/persistence/ids.js characterRecordId.
-- ---------------------------------------------------------------------------
create or replace function public.character_name_key(p_name text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select lower(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')));
$$;

create or replace function public.character_name_clean(p_name text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
$$;

-- First character of an account keeps the account UUID. Every other name hashes
-- SHA-1("monster-gate:character:" || account || ":" || lower(name)) into a UUID.
create or replace function public.character_record_id(p_account uuid, p_name text, p_primary_name text)
returns uuid
language plpgsql
immutable
parallel safe
set search_path = public, extensions
as $$
declare
  v_key text := public.character_name_key(p_name);
  v_primary text := public.character_name_key(p_primary_name);
  v_seed text;
  v_hash bytea;
  v_out bytea;
begin
  if p_account is null then
    return null;
  end if;
  if p_primary_name is null or p_primary_name = '' or v_key = v_primary then
    return p_account;
  end if;
  v_seed := 'monster-gate:character:' || p_account::text || ':' || v_key;
  v_hash := digest(convert_to(v_seed, 'UTF8'), 'sha1');
  v_out := substring(v_hash from 1 for 16);
  -- UUID version 5 / RFC 4122 variant, same byte patches as ids.js.
  v_out := set_byte(v_out, 6, (get_byte(v_out, 6) & 15) | 80);
  v_out := set_byte(v_out, 8, (get_byte(v_out, 8) & 63) | 128);
  return encode(v_out, 'hex')::uuid;
end;
$$;

-- How many World 1 rows belong to this account (primary id plus hashed extra ids).
create or replace function public.character_world1_count(p_user uuid)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_primary text;
  n integer;
begin
  if p_user is null then
    return 0;
  end if;
  select c.name into v_primary from public.characters c where c.user_id = p_user;
  select count(*)::integer into n
    from public.characters c
   where c.user_id = p_user
      or (v_primary is not null
          and public.character_name_key(c.name) is distinct from public.character_name_key(v_primary)
          and c.user_id = public.character_record_id(p_user, c.name, v_primary));
  return coalesce(n, 0);
end;
$$;

-- Free slots (character_slots.base, default 1) plus paid slots actually recorded
-- (greatest of character_slots.purchased and membership_payments with product = 'slot').
create or replace function public.character_slot_capacity(p_user uuid)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_base integer := 1;
  v_purchased integer := 0;
  v_paid integer := 0;
begin
  if p_user is null then
    return 0;
  end if;
  select coalesce(s.base, 1), coalesce(s.purchased, 0)
    into v_base, v_purchased
    from public.character_slots s
   where s.user_id = p_user;
  v_base := coalesce(v_base, 1);
  v_purchased := coalesce(v_purchased, 0);
  select count(*)::integer into v_paid
    from public.membership_payments p
   where p.user_id = p_user and p.product = 'slot';
  v_purchased := greatest(v_purchased, coalesce(v_paid, 0));
  return public.character_slot_limit(v_base, v_purchased);
end;
$$;

create or replace function public.character_name_invalid(p_name text)
returns boolean
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
declare
  v_name text := public.character_name_clean(p_name);
begin
  if char_length(v_name) < 2 or char_length(v_name) > 14 then
    return true;
  end if;
  if v_name !~ '^[A-Za-z][A-Za-z'' -]*$' then
    return true;
  end if;
  if public.character_name_key(v_name) in ('admin', 'support', 'gm', 'moderator') then
    return true;
  end if;
  return false;
end;
$$;

create or replace function public.character_look_clean(p_look jsonb)
returns jsonb
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
declare
  v_src jsonb := case when jsonb_typeof(p_look) = 'object' then p_look else '{}'::jsonb end;
begin
  return jsonb_build_object(
    'skin', least(4, greatest(0, coalesce((v_src->>'skin')::integer, 1))),
    'hair', least(6, greatest(0, coalesce((v_src->>'hair')::integer, 1))),
    'style', least(3, greatest(0, coalesce((v_src->>'style')::integer, 0))),
    'tunic', least(6, greatest(0, coalesce((v_src->>'tunic')::integer, 0))),
    'beard', coalesce((v_src->>'beard')::boolean, false)
  );
exception
  when others then
    return jsonb_build_object('skin', 1, 'hair', 1, 'style', 0, 'tunic', 0, 'beard', false);
end;
$$;

create or replace function public.character_blank_state(
  p_name text, p_class text, p_look jsonb, p_zone text,
  p_x double precision, p_y double precision, p_z double precision
) returns jsonb
language sql
immutable
parallel safe
set search_path = ''
as $$
  select jsonb_build_object(
    'name', p_name,
    'look', p_look,
    'gold', 0,
    'xp', '{}'::jsonb,
    'goods', '{}'::jsonb,
    'materials', '{}'::jsonb,
    'stock', '{}'::jsonb,
    'armor', '{}'::jsonb,
    'weapon', null,
    'ammo', null,
    'quiverLoad', jsonb_build_object('id', null, 'n', 0),
    'skills', jsonb_build_object(
      'v', 2,
      'classId', p_class,
      'learned', '{}'::jsonb,
      'trained', '{}'::jsonb,
      'equipped', jsonb_build_array(null, null, null, null, null),
      'attrs', '{}'::jsonb,
      'weapons', '{}'::jsonb
    ),
    'seen', '{}'::jsonb,
    'kills', '{}'::jsonb,
    'crafted', jsonb_build_object('knife', true),
    'pvp', jsonb_build_object('rating', 1000, 'wins', 0, 'losses', 0),
    'portals', '[]'::jsonb,
    'journal', jsonb_build_object('quests', '{}'::jsonb, 'activity', '[]'::jsonb, 'challengeNew', 0),
    'hunter', jsonb_build_object(
      'x', p_x, 'y', p_y, 'z', p_z, 'yaw', 0,
      'hp', 20, 'mana', 32, 'stamina', 100,
      'rank', 0, 'quest', null, 'realm', p_zone
    ),
    'last_seen', null,
    'importedAt', null,
    'savedAt', 0
  );
$$;

-- ---------------------------------------------------------------------------
-- create_character: slot limit, unique name, reserved words, per-user lock
-- ---------------------------------------------------------------------------
create or replace function public.create_character(
  p_user uuid,
  p_name text,
  p_class text default null,
  p_look jsonb default null,
  p_zone text default 'over',
  p_x double precision default 72,
  p_y double precision default 3,
  p_z double precision default 72.5,
  p_state jsonb default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_key text;
  v_class text;
  v_zone text;
  v_x double precision;
  v_y double precision;
  v_z double precision;
  v_look jsonb;
  v_state jsonb;
  v_primary text;
  v_record_id uuid;
  v_existing public.characters%rowtype;
  v_created public.characters%rowtype;
  v_limit integer;
  v_count integer;
  v_owned uuid[];
begin
  if p_user is null then
    return jsonb_build_object('ok', false, 'error', 'name_invalid');
  end if;

  -- One create (or list) at a time per account, including first-row races.
  perform pg_advisory_xact_lock(hashtext('mg.character:' || p_user::text));

  if not exists (select 1 from auth.users u where u.id = p_user) then
    return jsonb_build_object('ok', false, 'error', 'name_invalid');
  end if;

  v_name := public.character_name_clean(p_name);
  v_key := public.character_name_key(v_name);
  if public.character_name_invalid(v_name) then
    return jsonb_build_object('ok', false, 'error', 'name_invalid');
  end if;

  v_class := nullif(lower(btrim(coalesce(p_class, ''))), '');
  if v_class is not null and v_class not in ('warrior', 'ranger', 'mage', 'paladin') then
    return jsonb_build_object('ok', false, 'error', 'name_invalid');
  end if;

  v_zone := case when p_zone = 'cave' then 'cave' else 'over' end;
  v_x := coalesce(p_x, 72);
  v_y := coalesce(p_y, 3);
  v_z := coalesce(p_z, 72.5);
  v_look := public.character_look_clean(p_look);

  if jsonb_typeof(p_state) = 'object' then
    v_state := p_state;
    v_state := jsonb_set(v_state, '{name}', to_jsonb(v_name), true);
    v_state := jsonb_set(v_state, '{look}', v_look, true);
    if v_class is not null then
      v_state := jsonb_set(v_state, '{skills,classId}', to_jsonb(v_class), true);
    end if;
    v_state := jsonb_set(v_state, '{hunter,realm}', to_jsonb(v_zone), true);
    v_state := jsonb_set(v_state, '{hunter,x}', to_jsonb(v_x), true);
    v_state := jsonb_set(v_state, '{hunter,y}', to_jsonb(v_y), true);
    v_state := jsonb_set(v_state, '{hunter,z}', to_jsonb(v_z), true);
  else
    v_state := public.character_blank_state(v_name, v_class, v_look, v_zone, v_x, v_y, v_z);
  end if;
  if jsonb_typeof(v_state) is distinct from 'object'
     or octet_length(v_state::text) > 262144 then
    return jsonb_build_object('ok', false, 'error', 'name_invalid');
  end if;

  -- Lock the primary row if it exists so occupancy cannot race a rename.
  select c.name into v_primary
    from public.characters c
   where c.user_id = p_user
   for update;
  v_record_id := public.character_record_id(p_user, v_name, v_primary);

  select * into v_existing
    from public.characters c
   where c.user_id = v_record_id
   for update;
  if found then
    return jsonb_build_object('ok', true, 'character', to_jsonb(v_existing));
  end if;

  -- Same account, same name under the other record id (primary vs hashed).
  if exists (
    select 1 from public.characters c
     where public.character_name_key(c.name) = v_key
       and (c.user_id = p_user
            or (v_primary is not null
                and c.user_id = public.character_record_id(p_user, c.name, v_primary)))
  ) then
    select * into v_existing from public.characters c
     where public.character_name_key(c.name) = v_key
       and (c.user_id = p_user
            or (v_primary is not null
                and c.user_id = public.character_record_id(p_user, c.name, v_primary)))
     limit 1;
    return jsonb_build_object('ok', true, 'character', to_jsonb(v_existing));
  end if;

  if exists (
    select 1 from public.characters c
     where public.character_name_key(c.name) = v_key
       and c.user_id is distinct from v_record_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'name_taken');
  end if;

  v_owned := array[p_user, v_record_id];
  if public.hunter_name_status(p_user, v_name, v_owned) = 'taken' then
    return jsonb_build_object('ok', false, 'error', 'name_taken');
  end if;

  -- Slot occupancy: World 1 rows this account already holds. A name already on
  -- this account is returned above, so this is always a new hunter.
  perform 1 from public.character_slots s where s.user_id = p_user for update;
  v_limit := public.character_slot_capacity(p_user);
  v_count := public.character_world1_count(p_user);
  if v_count >= v_limit then
    return jsonb_build_object('ok', false, 'error', 'slot_limit');
  end if;

  begin
    insert into public.characters (
      user_id, name, zone, x, y, z, gold, last_seen, imported_at, version, state
    ) values (
      v_record_id, v_name, v_zone, v_x, v_y, v_z, 0, null, null, 1, v_state
    ) returning * into v_created;
  exception
    when unique_violation then
      return jsonb_build_object('ok', false, 'error', 'name_taken');
    when check_violation then
      return jsonb_build_object('ok', false, 'error', 'name_invalid');
  end;

  perform public.reserve_hunter_name(p_user, v_name, v_owned);

  return jsonb_build_object('ok', true, 'character', to_jsonb(v_created));
end;
$$;

create or replace function public.list_characters(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_primary text;
  v_rows jsonb;
begin
  if p_user is null then
    return jsonb_build_object('ok', false, 'error', 'name_invalid');
  end if;
  select c.name into v_primary from public.characters c where c.user_id = p_user;
  select coalesce(jsonb_agg(to_jsonb(c) order by c.created_at, c.user_id), '[]'::jsonb)
    into v_rows
    from public.characters c
   where c.user_id = p_user
      or (v_primary is not null
          and public.character_name_key(c.name) is distinct from public.character_name_key(v_primary)
          and c.user_id = public.character_record_id(p_user, c.name, v_primary));
  return jsonb_build_object('ok', true, 'characters', v_rows);
end;
$$;

revoke all on function public.character_name_key(text) from public, anon, authenticated;
revoke all on function public.character_name_clean(text) from public, anon, authenticated;
revoke all on function public.character_record_id(uuid, text, text) from public, anon, authenticated;
revoke all on function public.character_world1_count(uuid) from public, anon, authenticated;
revoke all on function public.character_slot_capacity(uuid) from public, anon, authenticated;
revoke all on function public.character_name_invalid(text) from public, anon, authenticated;
revoke all on function public.character_look_clean(jsonb) from public, anon, authenticated;
revoke all on function public.character_blank_state(text, text, jsonb, text, double precision, double precision, double precision) from public, anon, authenticated;
revoke all on function public.create_character(uuid, text, text, jsonb, text, double precision, double precision, double precision, jsonb) from public, anon, authenticated;
revoke all on function public.list_characters(uuid) from public, anon, authenticated;

grant execute on function public.character_name_key(text) to service_role;
grant execute on function public.character_name_clean(text) to service_role;
grant execute on function public.character_record_id(uuid, text, text) to service_role;
grant execute on function public.character_world1_count(uuid) to service_role;
grant execute on function public.character_slot_capacity(uuid) to service_role;
grant execute on function public.character_name_invalid(text) to service_role;
grant execute on function public.character_look_clean(jsonb) to service_role;
grant execute on function public.character_blank_state(text, text, jsonb, text, double precision, double precision, double precision) to service_role;
grant execute on function public.create_character(uuid, text, text, jsonb, text, double precision, double precision, double precision, jsonb) to service_role;
grant execute on function public.list_characters(uuid) to service_role;

comment on function public.create_character(uuid, text, text, jsonb, text, double precision, double precision, double precision, jsonb) is
  'MG-SEC-11. Service role only. Creates a World 1 characters row for an auth user after slot, name, and uniqueness checks. Returns {ok, character} or {ok:false, error: slot_limit|name_taken|name_invalid}.';

comment on function public.list_characters(uuid) is
  'MG-SEC-11. Service role only. Lists World 1 characters rows that belong to the account (primary id plus hashed extra ids).';
