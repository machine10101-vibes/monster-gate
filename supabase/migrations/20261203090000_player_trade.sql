-- Hunter-to-hunter trading on World 1. One transaction swaps two hunters' offers: each gives its offer and
-- receives the other's, or nothing changes. Both character rows are locked in a fixed order so two trades
-- cannot deadlock. Only the World 1 server (service role) may call these.

create or replace function public.trade_apply(p_state jsonb, p_out jsonb, p_in jsonb)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  s jsonb := coalesce(p_state, '{}'::jsonb);
  k text;
  v text;
  g text;
  have bigint;
  gold_now bigint;
  out_gold bigint := coalesce((p_out->>'gold')::bigint, 0);
  in_gold bigint := coalesce((p_in->>'gold')::bigint, 0);
  bag text;
begin
  if out_gold < 0 or out_gold > 1000000 or in_gold < 0 or in_gold > 1000000 then raise exception 'trade_invalid'; end if;
  gold_now := coalesce((s->>'gold')::bigint, 0);
  if gold_now < out_gold then raise exception 'market_gold'; end if;
  gold_now := gold_now - out_gold + in_gold;
  if gold_now > 1000000 then raise exception 'market_full'; end if;
  s := jsonb_set(s, '{gold}', to_jsonb(gold_now), true);

  -- What this hunter gives.
  foreach bag in array array['goods', 'materials'] loop
    for k, v in select * from jsonb_each_text(coalesce(p_out->bag, '{}'::jsonb)) loop
      if k !~ '^[a-z0-9_]{1,48}$' or v::bigint < 1 or v::bigint > 99999 then raise exception 'trade_invalid'; end if;
      have := coalesce((s->bag->>k)::bigint, 0);
      if have < v::bigint then raise exception 'market_not_owned'; end if;
      s := jsonb_set(s, array[bag, k], to_jsonb(have - v::bigint), true);
    end loop;
  end loop;
  for g in select * from jsonb_array_elements_text(coalesce(p_out->'gear', '[]'::jsonb)) loop
    if g !~ '^[a-z0-9_]{1,48}$' then raise exception 'trade_invalid'; end if;
    if not coalesce((s->'crafted'->>g)::boolean, false) then raise exception 'market_not_owned'; end if;
    s := s #- array['crafted', g];
  end loop;

  -- What this hunter receives.
  foreach bag in array array['goods', 'materials'] loop
    for k, v in select * from jsonb_each_text(coalesce(p_in->bag, '{}'::jsonb)) loop
      if k !~ '^[a-z0-9_]{1,48}$' or v::bigint < 1 or v::bigint > 99999 then raise exception 'trade_invalid'; end if;
      have := coalesce((s->bag->>k)::bigint, 0);
      if have + v::bigint > 99999 then raise exception 'market_full'; end if;
      s := jsonb_set(s, array[bag], coalesce(s->bag, '{}'::jsonb), true);
      s := jsonb_set(s, array[bag, k], to_jsonb(have + v::bigint), true);
    end loop;
  end loop;
  for g in select * from jsonb_array_elements_text(coalesce(p_in->'gear', '[]'::jsonb)) loop
    if g !~ '^[a-z0-9_]{1,48}$' then raise exception 'trade_invalid'; end if;
    if coalesce((s->'crafted'->>g)::boolean, false) then raise exception 'market_have_gear'; end if;
    s := jsonb_set(s, '{crafted}', coalesce(s->'crafted', '{}'::jsonb), true);
    s := jsonb_set(s, array['crafted', g], 'true'::jsonb, true);
  end loop;
  return s;
end;
$$;

create or replace function public.market_trade(p_a uuid, p_b uuid, p_a_offer jsonb, p_b_offer jsonb)
returns table(a_version bigint, b_version bigint)
language plpgsql security definer set search_path = public
as $$
declare
  sa jsonb;
  sb jsonb;
  va bigint;
  vb bigint;
begin
  if p_a is null or p_b is null or p_a = p_b then raise exception 'trade_invalid'; end if;
  -- Lock both rows in a fixed order.
  perform 1 from public.characters c where c.user_id in (p_a, p_b) order by c.user_id for update;
  select c.state into sa from public.characters c where c.user_id = p_a;
  select c.state into sb from public.characters c where c.user_id = p_b;
  if sa is null or sb is null then raise exception 'character_not_found'; end if;

  sa := public.trade_apply(sa, p_a_offer, p_b_offer);
  sb := public.trade_apply(sb, p_b_offer, p_a_offer);

  update public.characters as c set state = sa, gold = coalesce((sa->>'gold')::integer, c.gold),
    version = c.version + 1, updated_at = now()
  where c.user_id = p_a returning c.version into va;
  update public.characters as c set state = sb, gold = coalesce((sb->>'gold')::integer, c.gold),
    version = c.version + 1, updated_at = now()
  where c.user_id = p_b returning c.version into vb;
  return query select va, vb;
end;
$$;

revoke all on function public.trade_apply(jsonb, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.market_trade(uuid, uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.market_trade(uuid, uuid, jsonb, jsonb) to service_role;
