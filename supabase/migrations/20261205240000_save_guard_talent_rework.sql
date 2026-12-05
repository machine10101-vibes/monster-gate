-- The talent rework (skills format v: 2, PR #435) deliberately starts pre-rework skills over: the class is kept,
-- every point comes back and trainers teach the skills again. The account save guard counted that intended reset
-- as lost progress ("learned" skills disappearing) and refused every save from an upgraded device.
--
-- The learned-skills check now only compares two saves that use the same skills format. Everything else the guard
-- protects (XP, kills, rank, class, portals, owned gear) is unchanged and still checked across the upgrade.
create or replace function public.account_progress_regressed(p_current jsonb, p_incoming jsonb)
returns boolean
language plpgsql
immutable
set search_path to 'public'
as $function$
declare
  old_char jsonb;
  new_char jsonb;
  old_hunt jsonb;
  new_hunt jsonb;
  old_id text;
  old_num numeric;
  new_num numeric;
  removed_owned integer;
  pair record;
begin
  if jsonb_typeof(p_current->'roster'->'chars') <> 'array'
     or jsonb_typeof(p_incoming->'roster'->'chars') <> 'array' then
    return false;
  end if;

  for old_char in select value from jsonb_array_elements(p_current->'roster'->'chars') loop
    old_id := old_char->>'id';
    old_hunt := old_char->'hunt';
    if old_id is null or jsonb_typeof(old_hunt) <> 'object' then
      continue;
    end if;

    select value into new_char
      from jsonb_array_elements(p_incoming->'roster'->'chars')
      where value->>'id' = old_id
      limit 1;

    if new_char is null then
      if not exists (
        select 1
        from jsonb_array_elements(coalesce(p_incoming->'roster'->'deleted', '[]'::jsonb)) d
        where d->>'id' = old_id
          and coalesce((d->>'deletedAt')::numeric, 0) >= coalesce((old_hunt->>'savedAt')::numeric, 0)
      ) then
        return true;
      end if;
      continue;
    end if;

    new_hunt := new_char->'hunt';
    if jsonb_typeof(new_hunt) <> 'object' then
      return true;
    end if;

    -- XP and kill totals are monotonic.
    for pair in select key, value from jsonb_each(coalesce(old_hunt->'xp', '{}'::jsonb)) loop
      if jsonb_typeof(pair.value) = 'number' then
        old_num := (pair.value #>> '{}')::numeric;
        new_num := case when jsonb_typeof(new_hunt->'xp'->pair.key) = 'number'
          then (new_hunt->'xp'->>pair.key)::numeric else 0 end;
        if new_num < old_num then return true; end if;
      end if;
    end loop;

    for pair in select key, value from jsonb_each(coalesce(old_hunt->'kills', '{}'::jsonb)) loop
      if jsonb_typeof(pair.value) = 'number' then
        old_num := (pair.value #>> '{}')::numeric;
        new_num := case when jsonb_typeof(new_hunt->'kills'->pair.key) = 'number'
          then (new_hunt->'kills'->>pair.key)::numeric else 0 end;
        if new_num < old_num then return true; end if;
      end if;
    end loop;

    old_num := case when jsonb_typeof(old_hunt->'hunter'->'rank') = 'number'
      then (old_hunt->'hunter'->>'rank')::numeric else 0 end;
    new_num := case when jsonb_typeof(new_hunt->'hunter'->'rank') = 'number'
      then (new_hunt->'hunter'->>'rank')::numeric else 0 end;
    if new_num < old_num then return true; end if;

    if coalesce(old_hunt->'skills'->>'classId', '') <> ''
       and coalesce(new_hunt->'skills'->>'classId', '') <> old_hunt->'skills'->>'classId' then
      return true;
    end if;

    -- Learned skills only count when both saves use the same skills format: moving to the talent rework (v: 2)
    -- intentionally gives every point back.
    if coalesce(old_hunt->'skills'->>'v', '1') = coalesce(new_hunt->'skills'->>'v', '1')
       and exists (
      select 1 from jsonb_each(coalesce(old_hunt->'skills'->'learned', '{}'::jsonb)) learned
      where learned.value = 'true'::jsonb
        and coalesce(new_hunt->'skills'->'learned'->learned.key, 'false'::jsonb) <> 'true'::jsonb
    ) then return true; end if;

    if exists (
      select 1 from jsonb_array_elements_text(coalesce(old_hunt->'portals', '[]'::jsonb)) portal(id)
      where not exists (
        select 1 from jsonb_array_elements_text(coalesce(new_hunt->'portals', '[]'::jsonb)) fresh(id)
        where fresh.id = portal.id
      )
    ) then return true; end if;

    -- Dropping one item is valid. Losing three or more owned pieces in a
    -- single revision is the reset/corruption signature this guard blocks.
    select count(*) into removed_owned
    from jsonb_each(coalesce(old_hunt->'crafted', '{}'::jsonb)) owned
    where owned.value = 'true'::jsonb
      and coalesce(new_hunt->'crafted'->owned.key, 'false'::jsonb) <> 'true'::jsonb;
    if removed_owned >= 3 then return true; end if;
  end loop;

  return false;
end;
$function$;
revoke all on function public.account_progress_regressed(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.account_progress_regressed(jsonb, jsonb) to service_role;
