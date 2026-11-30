-- Selling, swapping, salvaging, or storing a crafted gear set is valid play
-- and must not trip the account save guard. Reject only a real wipe/rollback:
-- total XP, rank, kills, class, learned skills, portals, completed quests
-- going backwards, or most of that progression being emptied. Crafted-item
-- removals alone never reject.

create or replace function public.account_progress_regressed(
  p_current jsonb,
  p_incoming jsonb
) returns boolean
language plpgsql
immutable
set search_path = public
as $$
declare
  old_char jsonb;
  new_char jsonb;
  old_hunt jsonb;
  new_hunt jsonb;
  old_id text;
  old_num numeric;
  new_num numeric;
  old_rank numeric;
  old_xp_total numeric;
  new_xp_total numeric;
  old_done integer;
  new_done integer;
  old_marks integer;
  new_marks integer;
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

    -- Per-skill XP is monotonic. A stale snapshot that wipes XP fails here.
    for pair in select key, value from jsonb_each(coalesce(old_hunt->'xp', '{}'::jsonb)) loop
      if jsonb_typeof(pair.value) = 'number' then
        old_num := (pair.value #>> '{}')::numeric;
        new_num := case when jsonb_typeof(new_hunt->'xp'->pair.key) = 'number'
          then (new_hunt->'xp'->>pair.key)::numeric else 0 end;
        if new_num < old_num then return true; end if;
      end if;
    end loop;

    select coalesce(sum((e.value #>> '{}')::numeric), 0) into old_xp_total
      from jsonb_each(coalesce(old_hunt->'xp', '{}'::jsonb)) e
      where jsonb_typeof(e.value) = 'number';
    select coalesce(sum((e.value #>> '{}')::numeric), 0) into new_xp_total
      from jsonb_each(coalesce(new_hunt->'xp', '{}'::jsonb)) e
      where jsonb_typeof(e.value) = 'number';
    if new_xp_total + 0.05 < old_xp_total then return true; end if;

    for pair in select key, value from jsonb_each(coalesce(old_hunt->'kills', '{}'::jsonb)) loop
      if jsonb_typeof(pair.value) = 'number' then
        old_num := (pair.value #>> '{}')::numeric;
        new_num := case when jsonb_typeof(new_hunt->'kills'->pair.key) = 'number'
          then (new_hunt->'kills'->>pair.key)::numeric else 0 end;
        if new_num < old_num then return true; end if;
      end if;
    end loop;

    old_rank := case when jsonb_typeof(old_hunt->'hunter'->'rank') = 'number'
      then (old_hunt->'hunter'->>'rank')::numeric else 0 end;
    new_num := case when jsonb_typeof(new_hunt->'hunter'->'rank') = 'number'
      then (new_hunt->'hunter'->>'rank')::numeric else 0 end;
    if new_num < old_rank then return true; end if;

    if coalesce(old_hunt->'skills'->>'classId', '') <> ''
       and coalesce(new_hunt->'skills'->>'classId', '') <> old_hunt->'skills'->>'classId' then
      return true;
    end if;

    if exists (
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

    select count(*) into old_done
      from jsonb_each(coalesce(old_hunt->'journal'->'quests', '{}'::jsonb)) q
      where q.value->>'done' in ('true');
    select count(*) into new_done
      from jsonb_each(coalesce(new_hunt->'journal'->'quests', '{}'::jsonb)) q
      where q.value->>'done' in ('true');
    if new_done < old_done then return true; end if;

    -- Most of progress emptied (a reset-device save). Crafted gear is excluded.
    select
      (select count(*) from jsonb_each(coalesce(old_hunt->'xp', '{}'::jsonb)) e
        where jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0)
      + (select count(*) from jsonb_each(coalesce(old_hunt->'kills', '{}'::jsonb)) e
        where jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0)
      + (select count(*) from jsonb_each(coalesce(old_hunt->'skills'->'learned', '{}'::jsonb)) e
        where e.value = 'true'::jsonb)
      + old_done
      + coalesce(jsonb_array_length(case when jsonb_typeof(old_hunt->'portals') = 'array'
          then old_hunt->'portals' else '[]'::jsonb end), 0)
      + case when old_rank > 0 then 1 else 0 end
    into old_marks;
    select
      (select count(*) from jsonb_each(coalesce(new_hunt->'xp', '{}'::jsonb)) e
        where jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0)
      + (select count(*) from jsonb_each(coalesce(new_hunt->'kills', '{}'::jsonb)) e
        where jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0)
      + (select count(*) from jsonb_each(coalesce(new_hunt->'skills'->'learned', '{}'::jsonb)) e
        where e.value = 'true'::jsonb)
      + new_done
      + coalesce(jsonb_array_length(case when jsonb_typeof(new_hunt->'portals') = 'array'
          then new_hunt->'portals' else '[]'::jsonb end), 0)
      + case when new_num > 0 then 1 else 0 end
    into new_marks;
    if old_marks >= 4 and new_marks * 2 <= old_marks then return true; end if;
  end loop;

  return false;
end;
$$;

revoke all on function public.account_progress_regressed(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.account_progress_regressed(jsonb, jsonb) to service_role;
