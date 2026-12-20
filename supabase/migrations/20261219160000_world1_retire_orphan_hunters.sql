-- World 1 slots follow the cloud roster (Ranger beta: "No hunter slots" with a new hunter).
--
-- A World 1 row whose hunter was deleted from the account's roster kept its slot forever, and the player had
-- no way to see or free it. Such a row can now be retired: it stays in the table untouched (name, state, gold,
-- items), but no longer counts toward the account's slots and is not listed to World 1. If that hunter is
-- restored to the roster later, create_character brings the row back, under the same slot check as a new hunter.
--
-- Only the World 1 server (service role) retires rows, and only rows whose names are not in the account's own
-- saved roster (hunter_accounts.progress.roster.chars), when a join would otherwise fail with slot_limit.

alter table public.characters add column if not exists retired_at timestamptz;

comment on column public.characters.retired_at is
  'Set when the hunter left the account roster and World 1 needed its slot. Retired rows keep all data, do not count toward slots and are not listed; create_character clears it when the hunter returns.';

-- How many live (not retired) World 1 rows belong to this account (primary id plus hashed extra ids).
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
   where c.retired_at is null
     and (c.user_id = p_user
      or (v_primary is not null
          and public.character_name_key(c.name) is distinct from public.character_name_key(v_primary)
          and c.user_id = public.character_record_id(p_user, c.name, v_primary)));
  return coalesce(n, 0);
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
   where c.retired_at is null
     and (c.user_id = p_user
      or (v_primary is not null
          and public.character_name_key(c.name) is distinct from public.character_name_key(v_primary)
          and c.user_id = public.character_record_id(p_user, c.name, v_primary)));
  return jsonb_build_object('ok', true, 'characters', v_rows);
end;
$$;

-- Retire this account's live World 1 rows whose names are not in p_keep (the roster's names). Returns the
-- names retired. Nothing in a retired row is changed but retired_at.
create or replace function public.retire_world_characters(p_user uuid, p_keep text[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_primary text;
  v_keep text[];
  v_names jsonb;
begin
  if p_user is null then
    return jsonb_build_object('ok', false, 'retired', '[]'::jsonb);
  end if;
  perform pg_advisory_xact_lock(hashtext('mg.character:' || p_user::text));
  select coalesce(array_agg(public.character_name_key(k)), array[]::text[]) into v_keep
    from unnest(coalesce(p_keep, array[]::text[])) as k;
  select c.name into v_primary from public.characters c where c.user_id = p_user;
  with gone as (
    update public.characters c
       set retired_at = now()
     where c.retired_at is null
       and not (public.character_name_key(c.name) = any (v_keep))
       and (c.user_id = p_user
        or (v_primary is not null
            and public.character_name_key(c.name) is distinct from public.character_name_key(v_primary)
            and c.user_id = public.character_record_id(p_user, c.name, v_primary)))
    returning c.name
  )
  select coalesce(jsonb_agg(name), '[]'::jsonb) into v_names from gone;
  return jsonb_build_object('ok', true, 'retired', v_names);
end;
$$;

-- create_character: as 20261217113522_rogue_class.sql left it, but a retired row is revived under the slot check.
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
  if v_class is not null and v_class not in ('warrior', 'ranger', 'mage', 'paladin', 'rogue') then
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
    if v_existing.retired_at is not null then
      -- A retired hunter came back to the roster: it takes a slot again, so it must fit.
      perform 1 from public.character_slots s where s.user_id = p_user for update;
      if public.character_world1_count(p_user) >= public.character_slot_capacity(p_user) then
        return jsonb_build_object('ok', false, 'error', 'slot_limit');
      end if;
      update public.characters c set retired_at = null where c.user_id = v_existing.user_id
        returning * into v_existing;
    end if;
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
     limit 1
       for update;
    if v_existing.retired_at is not null then
      perform 1 from public.character_slots s where s.user_id = p_user for update;
      if public.character_world1_count(p_user) >= public.character_slot_capacity(p_user) then
        return jsonb_build_object('ok', false, 'error', 'slot_limit');
      end if;
      update public.characters c set retired_at = null where c.user_id = v_existing.user_id
        returning * into v_existing;
    end if;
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

revoke all on function public.character_world1_count(uuid) from public, anon, authenticated;
revoke all on function public.list_characters(uuid) from public, anon, authenticated;
revoke all on function public.retire_world_characters(uuid, text[]) from public, anon, authenticated;
revoke all on function public.create_character(uuid, text, text, jsonb, text, double precision, double precision, double precision, jsonb) from public, anon, authenticated;
grant execute on function public.character_world1_count(uuid) to service_role;
grant execute on function public.list_characters(uuid) to service_role;
grant execute on function public.retire_world_characters(uuid, text[]) to service_role;
grant execute on function public.create_character(uuid, text, text, jsonb, text, double precision, double precision, double precision, jsonb) to service_role;

comment on function public.retire_world_characters(uuid, text[]) is
  'Service role only. Retires (retired_at = now()) the account''s live World 1 rows whose names are not in p_keep. Data is kept; create_character revives a retired row under the slot check.';
