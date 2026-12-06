-- A hunter keeps every coin they earn: World 1's character records no longer cap gold at 1,000,000, and gold the
-- hunter earns in their own game (quests, bounties, sales to merchants) is mirrored onto the record with
-- inventory_earn, so World 1 and the account save hold the same purse.
--
-- characters.gold becomes bigint. Every function that capped a balance at 1,000,000 or read gold back as an
-- integer is rewritten in place from its current definition, with only those expressions changed; each rewrite
-- must find what it changes, or the migration stops. Listing prices keep their own 1,000,000 limit (a price, not
-- a purse).

alter table public.characters drop constraint if exists characters_gold_chk;
alter table public.characters alter column gold type bigint;
alter table public.characters add constraint characters_gold_chk check (gold >= 0);

do $migrate$
declare
  fn record;
  def text;
  next_def text;
  edits jsonb := jsonb_build_object(
    'grant_world_reward', jsonb_build_array(
      jsonb_build_array('to_jsonb(least(1000000, coalesce((state_doc->>''gold'')::integer,0)+p_amount))',
                        'to_jsonb(coalesce((state_doc->>''gold'')::bigint,0)+p_amount)'),
      jsonb_build_array('gold=coalesce((state_doc->>''gold'')::integer,c.gold)',
                        'gold=coalesce((state_doc->>''gold'')::bigint,c.gold)')),
    'inventory_spend', jsonb_build_array(
      jsonb_build_array('if p_gold is null or p_gold < 0 or p_gold > 1000000 then',
                        'if p_gold is null or p_gold < 0 then'),
      jsonb_build_array('gold = coalesce((state_doc->>''gold'')::integer, c.gold)',
                        'gold = coalesce((state_doc->>''gold'')::bigint, c.gold)')),
    'market_collect', jsonb_build_array(
      jsonb_build_array('gold_room := greatest(0, 1000000 - coalesce((state_doc->>''gold'')::bigint, 0));',
                        'gold_room := 9007199254740991;'),
      jsonb_build_array('to_jsonb(least(1000000, coalesce((state_doc->>''gold'')::bigint, 0) + earned))',
                        'to_jsonb(coalesce((state_doc->>''gold'')::bigint, 0) + earned)'),
      jsonb_build_array('gold = (state_doc->>''gold'')::integer',
                        'gold = (state_doc->>''gold'')::bigint')),
    'market_buy', jsonb_build_array(
      jsonb_build_array('gold = (state_doc->>''gold'')::integer',
                        'gold = (state_doc->>''gold'')::bigint')),
    'market_buy_quoted', jsonb_build_array(
      jsonb_build_array('gold = (state_doc->>''gold'')::integer',
                        'gold = (state_doc->>''gold'')::bigint')),
    'market_trade', jsonb_build_array(
      jsonb_build_array('gold = coalesce((sa->>''gold'')::integer, c.gold)',
                        'gold = coalesce((sa->>''gold'')::bigint, c.gold)'),
      jsonb_build_array('gold = coalesce((sb->>''gold'')::integer, c.gold)',
                        'gold = coalesce((sb->>''gold'')::bigint, c.gold)')),
    'trade_apply', jsonb_build_array(
      jsonb_build_array('if out_gold < 0 or out_gold > 1000000 or in_gold < 0 or in_gold > 1000000 then',
                        'if out_gold < 0 or in_gold < 0 then'),
      jsonb_build_array('  if gold_now > 1000000 then raise exception ''market_full''; end if;' || chr(10), ''))
  );
  pair jsonb;
begin
  for fn in
    select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f' and p.proname in (select jsonb_object_keys(edits))
  loop
    def := pg_get_functiondef(fn.oid);
    next_def := def;
    for pair in select * from jsonb_array_elements(edits -> fn.proname) loop
      if position(pair->>0 in next_def) = 0 then
        raise exception 'uncapped gold: % no longer contains %', fn.proname, pair->>0;
      end if;
      next_def := replace(next_def, pair->>0, pair->>1);
    end loop;
    execute next_def;
  end loop;
  if (select count(distinct p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prokind = 'f' and p.proname in (select jsonb_object_keys(edits))) <> 7 then
    raise exception 'uncapped gold: a function to rewrite is missing';
  end if;
end;
$migrate$;

-- Gold the hunter earned in their own game, told to World 1 by server/market.js op_earn. Only ever raises.
create or replace function public.inventory_earn(p_user uuid, p_gold bigint)
returns table(version bigint)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  state_doc jsonb;
  current_version bigint;
begin
  if p_gold is null or p_gold < 1 or p_gold > 9007199254740991 then raise exception 'spend_invalid'; end if;
  select c.state, c.version into state_doc, current_version
  from public.characters c where c.user_id = p_user for update;
  if state_doc is null then raise exception 'character_not_found'; end if;

  state_doc := jsonb_set(state_doc, '{gold}',
    to_jsonb(least(9007199254740991, coalesce((state_doc->>'gold')::bigint, 0) + p_gold)), true);

  update public.characters as c set state = state_doc, gold = (state_doc->>'gold')::bigint,
    version = c.version + 1, updated_at = now()
  where c.user_id = p_user returning c.version into current_version;
  return query select current_version;
end;
$function$;

revoke all on function public.inventory_earn(uuid, bigint) from public, anon, authenticated;
grant execute on function public.inventory_earn(uuid, bigint) to service_role;
