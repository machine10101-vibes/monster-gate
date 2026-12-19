-- Belt potions (the Small Health Potion and the Spirit Philter) may change hands like anything else not bound to its
-- hunter: a new listing and trade kind 'stock', kept in the save's `stock` map (at most 99 of each, as World 1's save
-- rules keep it). The Exchange and trade functions take their save bag and stack cap from two helpers instead of
-- assuming goods or materials. Bodies are otherwise those of 20261127124717, 20261204084052, 20261212072318 and
-- 20261203011654.

create or replace function public.market_bag(p_kind text)
returns text language sql immutable set search_path = public
as $$
  select case p_kind when 'good' then 'goods' when 'stock' then 'stock' else 'materials' end;
$$;

create or replace function public.market_bag_cap(p_bag text)
returns bigint language sql immutable set search_path = public
as $$
  select case when p_bag = 'stock' then 99 else 99999 end::bigint;
$$;

create or replace function public.market_cap(p_kind text)
returns bigint language sql immutable set search_path = public
as $$
  select public.market_bag_cap(public.market_bag(p_kind));
$$;

alter table public.market_listings drop constraint if exists market_listings_kind_check;
alter table public.market_listings add constraint market_listings_kind_check check (kind in ('good','material','stock','gear'));

create or replace function public.market_list(
  p_seller uuid, p_seller_name text, p_kind text, p_item_id text, p_qty integer,
  p_price integer, p_hours integer, p_max_active integer, p_fee_bp integer
) returns table(listing_id uuid, version bigint)
language plpgsql security definer set search_path = public
as $$
declare
  state_doc jsonb;
  current_version bigint;
  have bigint;
  active_count integer;
  new_id uuid;
begin
  if p_kind not in ('good','material','stock','gear') or p_item_id !~ '^[a-z0-9_]{1,48}$'
     or p_qty is null or p_qty < 1 or p_qty > 9999 or (p_kind = 'gear' and p_qty <> 1) or (p_kind = 'stock' and p_qty > 99)
     or p_price is null or p_price < 1 or p_price > 1000000
     or p_hours is null or p_hours < 1 or p_hours > 168
     or p_fee_bp is null or p_fee_bp < 0 or p_fee_bp > 2000
     or p_max_active is null or p_max_active < 1 or p_max_active > 100 then
    raise exception 'market_invalid';
  end if;

  select c.state, c.version into state_doc, current_version
  from public.characters c where c.user_id = p_seller for update;
  if state_doc is null then raise exception 'character_not_found'; end if;

  select count(*) into active_count from public.market_listings
  where seller_id = p_seller and status = 'active' and expires_at > now();
  if active_count >= p_max_active then raise exception 'market_limit'; end if;

  if p_kind = 'gear' then
    if coalesce((state_doc->'crafted'->>p_item_id)::boolean, false) is not true then
      raise exception 'market_not_owned';
    end if;
    state_doc := state_doc #- array['crafted', p_item_id];
  else
    have := coalesce((state_doc->(public.market_bag(p_kind))->>p_item_id)::bigint, 0);
    if have < p_qty then raise exception 'market_not_owned'; end if;
    state_doc := jsonb_set(state_doc, array[public.market_bag(p_kind), p_item_id], to_jsonb(have - p_qty), true);
  end if;

  update public.characters as c set state = state_doc, version = c.version + 1, updated_at = now()
  where c.user_id = p_seller returning c.version into current_version;

  insert into public.market_listings(seller_id, seller_name, kind, item_id, qty, price, fee, expires_at)
  values (p_seller, p_seller_name, p_kind, p_item_id, p_qty, p_price, (p_price::bigint * p_fee_bp / 10000)::integer, now() + make_interval(hours => p_hours))
  returning id into new_id;
  return query select new_id, current_version;
end;
$$;

create or replace function public.market_buy(p_listing uuid, p_buyer uuid, p_buyer_name text)
returns table(kind text, item_id text, qty integer, price integer, version bigint)
language plpgsql security definer set search_path = public
as $$
declare
  l public.market_listings%rowtype;
  state_doc jsonb;
  current_version bigint;
  gold_now bigint;
  have bigint;
  bag text;
begin
  select * into l from public.market_listings m where m.id = p_listing for update;
  if not found or l.status <> 'active' or l.expires_at <= now() then raise exception 'market_gone'; end if;
  if l.seller_id = p_buyer then raise exception 'market_own'; end if;

  select c.state, c.version into state_doc, current_version
  from public.characters c where c.user_id = p_buyer for update;
  if state_doc is null then raise exception 'character_not_found'; end if;

  gold_now := coalesce((state_doc->>'gold')::bigint, 0);
  if gold_now < l.price then raise exception 'market_gold'; end if;
  state_doc := jsonb_set(state_doc, '{gold}', to_jsonb(gold_now - l.price), true);

  if l.kind = 'gear' then
    if coalesce((state_doc->'crafted'->>l.item_id)::boolean, false) then raise exception 'market_have_gear'; end if;
    state_doc := jsonb_set(state_doc, '{crafted}', coalesce(state_doc->'crafted', '{}'::jsonb), true);
    state_doc := jsonb_set(state_doc, array['crafted', l.item_id], 'true'::jsonb, true);
  else
    bag := public.market_bag(l.kind);
    have := coalesce((state_doc->bag->>l.item_id)::bigint, 0);
    if have + l.qty > public.market_cap(l.kind) then raise exception 'market_full'; end if;
    state_doc := jsonb_set(state_doc, array[bag], coalesce(state_doc->bag, '{}'::jsonb), true);
    state_doc := jsonb_set(state_doc, array[bag, l.item_id], to_jsonb(have + l.qty), true);
  end if;

  update public.characters as c set state = state_doc, gold = (state_doc->>'gold')::integer,
    version = c.version + 1, updated_at = now()
  where c.user_id = p_buyer returning c.version into current_version;

  update public.market_listings set status = 'sold', buyer_id = p_buyer, buyer_name = p_buyer_name, sold_at = now()
  where id = p_listing;
  return query select l.kind, l.item_id, l.qty, l.price, current_version;
end;
$$;

create or replace function public.market_buy_quoted(p_listing uuid, p_buyer uuid, p_buyer_name text,
  p_purchase text, p_expected_qty integer, p_expected_price integer)
returns table(kind text, item_id text, qty integer, price integer, version bigint, remaining integer, payout integer)
language plpgsql security definer set search_path = public
as $$
declare
  l public.market_listings%rowtype;
  state_doc jsonb;
  current_version bigint;
  gold_now bigint;
  have bigint;
  bag text;
  buy_qty integer;
  buy_price integer;
  left_qty integer;
  left_price integer;
  sale_fee integer;
begin
  select * into l from public.market_listings m where m.id = p_listing for update;
  if not found or l.status <> 'active' or l.expires_at <= now() then raise exception 'market_gone'; end if;
  if l.seller_id = p_buyer then raise exception 'market_own'; end if;
  if p_purchase = 'one' and l.unit_price is not null then
    buy_qty := 1;
    buy_price := l.unit_price;
    sale_fee := (buy_price::bigint * l.lot_fee_bp / 10000)::integer;
  elsif p_purchase = 'lot' then
    buy_qty := l.qty;
    buy_price := l.price;
    sale_fee := l.fee;
  else
    raise exception 'market_quote';
  end if;
  if p_expected_qty is distinct from buy_qty or p_expected_price is distinct from buy_price then
    raise exception 'market_quote';
  end if;
  left_qty := l.qty - buy_qty;

  select c.state, c.version into state_doc, current_version
  from public.characters c where c.user_id = p_buyer for update;
  if state_doc is null then raise exception 'character_not_found'; end if;

  gold_now := coalesce((state_doc->>'gold')::bigint, 0);
  if gold_now < buy_price then raise exception 'market_gold'; end if;
  state_doc := jsonb_set(state_doc, '{gold}', to_jsonb(gold_now - buy_price), true);

  if l.kind = 'gear' then
    if coalesce((state_doc->'crafted'->>l.item_id)::boolean, false) then raise exception 'market_have_gear'; end if;
    state_doc := jsonb_set(state_doc, '{crafted}', coalesce(state_doc->'crafted', '{}'::jsonb), true);
    state_doc := jsonb_set(state_doc, array['crafted', l.item_id], 'true'::jsonb, true);
  else
    bag := public.market_bag(l.kind);
    have := coalesce((state_doc->bag->>l.item_id)::bigint, 0);
    if have + buy_qty > public.market_cap(l.kind) then raise exception 'market_full'; end if;
    state_doc := jsonb_set(state_doc, array[bag], coalesce(state_doc->bag, '{}'::jsonb), true);
    state_doc := jsonb_set(state_doc, array[bag, l.item_id], to_jsonb(have + buy_qty), true);
  end if;

  update public.characters as c set state = state_doc, gold = (state_doc->>'gold')::integer,
    version = c.version + 1, updated_at = now()
  where c.user_id = p_buyer returning c.version into current_version;

  if left_qty > 0 then
    -- Always use the original quantity and price so repeated rounding cannot eat the bulk discount.
    left_price := ((l.original_price::bigint * left_qty + l.original_qty - 1) / l.original_qty)::integer;
    update public.market_listings m set qty = left_qty, price = left_price,
      fee = (left_price::bigint * l.lot_fee_bp / 10000)::integer,
      pending_payout = m.pending_payout + buy_price - sale_fee where m.id = p_listing;
  else
    update public.market_listings set status = 'sold', buyer_id = p_buyer, buyer_name = p_buyer_name,
      sold_at = now(), price = buy_price, fee = sale_fee where id = p_listing;
  end if;
  return query select l.kind, l.item_id, buy_qty, buy_price, current_version, left_qty, buy_price - sale_fee;
end;
$$;

create or replace function public.market_cancel(p_listing uuid, p_seller uuid)
returns table(kind text, item_id text, qty integer, version bigint)
language plpgsql security definer set search_path = public
as $$
declare
  l public.market_listings%rowtype;
  state_doc jsonb;
  current_version bigint;
  have bigint;
  bag text;
begin
  select * into l from public.market_listings m where m.id = p_listing for update;
  if not found or l.seller_id <> p_seller or l.status <> 'active' then raise exception 'market_gone'; end if;

  select c.state, c.version into state_doc, current_version
  from public.characters c where c.user_id = p_seller for update;
  if state_doc is null then raise exception 'character_not_found'; end if;

  if l.kind = 'gear' then
    state_doc := jsonb_set(state_doc, '{crafted}', coalesce(state_doc->'crafted', '{}'::jsonb), true);
    state_doc := jsonb_set(state_doc, array['crafted', l.item_id], 'true'::jsonb, true);
  else
    bag := public.market_bag(l.kind);
    have := coalesce((state_doc->bag->>l.item_id)::bigint, 0);
    if have + l.qty > public.market_cap(l.kind) then raise exception 'market_full'; end if;
    state_doc := jsonb_set(state_doc, array[bag], coalesce(state_doc->bag, '{}'::jsonb), true);
    state_doc := jsonb_set(state_doc, array[bag, l.item_id], to_jsonb(have + l.qty), true);
  end if;

  update public.characters as c set state = state_doc, version = c.version + 1, updated_at = now()
  where c.user_id = p_seller returning c.version into current_version;
  update public.market_listings set status = 'cancelled', settled = true where id = p_listing;
  return query select l.kind, l.item_id, l.qty, current_version;
end;
$$;

create or replace function public.market_collect(p_seller uuid)
returns table(gold integer, items jsonb, version bigint)
language plpgsql security definer set search_path = public
as $$
declare
  l record;
  state_doc jsonb;
  current_version bigint;
  earned bigint := 0;
  returned jsonb := '[]'::jsonb;
  have bigint;
  bag text;
  due bigint;
  payable bigint;
  gold_room bigint;
begin
  select c.state, c.version into state_doc, current_version
  from public.characters c where c.user_id = p_seller for update;
  if state_doc is null then raise exception 'character_not_found'; end if;

  gold_room := greatest(0, 1000000 - coalesce((state_doc->>'gold')::bigint, 0));
  for l in select * from public.market_listings m
    where m.seller_id = p_seller and (m.pending_payout > 0
      or (m.status = 'sold' and not m.settled) or (m.status = 'active' and m.expires_at <= now()))
    order by m.id for update
  loop
    due := l.pending_payout + case when l.status = 'sold' and not l.settled then l.price - l.fee else 0 end;
    if due > 0 then
      payable := least(gold_room - earned, due);
      earned := earned + payable;
      update public.market_listings set pending_payout = due - payable,
        settled = case when l.status = 'sold' then true else l.settled end where id = l.id;
    end if;
    if l.status = 'active' and l.expires_at <= now() then
      if l.kind = 'gear' then
        state_doc := jsonb_set(state_doc, '{crafted}', coalesce(state_doc->'crafted', '{}'::jsonb), true);
        state_doc := jsonb_set(state_doc, array['crafted', l.item_id], 'true'::jsonb, true);
      else
        bag := public.market_bag(l.kind);
        have := coalesce((state_doc->bag->>l.item_id)::bigint, 0);
        if have + l.qty > public.market_cap(l.kind) then continue; end if;
        state_doc := jsonb_set(state_doc, array[bag], coalesce(state_doc->bag, '{}'::jsonb), true);
        state_doc := jsonb_set(state_doc, array[bag, l.item_id], to_jsonb(least(public.market_cap(l.kind), have + l.qty)), true);
      end if;
      returned := returned || jsonb_build_object('kind', l.kind, 'id', l.item_id, 'qty', l.qty);
      update public.market_listings set status = 'expired', settled = true where id = l.id;
    end if;
  end loop;

  if earned > 0 then
    state_doc := jsonb_set(state_doc, '{gold}', to_jsonb(least(1000000, coalesce((state_doc->>'gold')::bigint, 0) + earned)), true);
  end if;
  if earned > 0 or jsonb_array_length(returned) > 0 then
    update public.characters as c set state = state_doc, gold = (state_doc->>'gold')::integer,
      version = c.version + 1, updated_at = now()
    where c.user_id = p_seller returning c.version into current_version;
  end if;
  return query select earned::integer, returned, current_version;
end;
$$;

create or replace function public.market_crypto_settle(p_order uuid, p_seller_tx text, p_fee_tx text)
returns table(result text, version bigint)
language plpgsql security definer set search_path = public
as $$
declare
  o public.market_crypto_orders%rowtype;
  l public.market_listings%rowtype;
  state_doc jsonb;
  current_version bigint;
  have bigint;
  bag text;
begin
  select * into o from public.market_crypto_orders m where m.id = p_order for update;
  if not found or o.status <> 'pending' then raise exception 'crypto_order'; end if;
  if public.market_crypto_tx_taken(p_seller_tx, o.id) or public.market_crypto_tx_taken(p_fee_tx, o.id) then
    raise exception 'crypto_tx_used';
  end if;
  begin
    update public.market_crypto_orders set seller_tx = p_seller_tx, fee_tx = p_fee_tx where id = p_order;
  exception when unique_violation then
    raise exception 'crypto_tx_used';
  end;
  select * into l from public.market_listings m where m.id = o.listing_id for update;
  if not found or l.status <> 'active' or l.qty <> o.qty
     or (l.reserved_order is distinct from o.id and l.reserved_until > now()) then
    update public.market_crypto_orders set status = 'unfilled', settled_at = now(),
      note = case when found and l.status = 'active' and l.qty <> o.qty
        then 'Paid on-chain after part of the lot sold for gold.'
        else 'Paid on-chain after the listing closed.' end
    where id = p_order;
    return query select 'unfilled'::text, null::bigint;
    return;
  end if;

  select c.state, c.version into state_doc, current_version
  from public.characters c where c.user_id = o.buyer_id for update;
  if state_doc is null then raise exception 'character_not_found'; end if;
  if o.kind = 'gear' then
    state_doc := jsonb_set(state_doc, '{crafted}', coalesce(state_doc->'crafted', '{}'::jsonb), true);
    state_doc := jsonb_set(state_doc, array['crafted', o.item_id], 'true'::jsonb, true);
  else
    bag := public.market_bag(o.kind);
    have := coalesce((state_doc->bag->>o.item_id)::bigint, 0);
    state_doc := jsonb_set(state_doc, array[bag], coalesce(state_doc->bag, '{}'::jsonb), true);
    state_doc := jsonb_set(state_doc, array[bag, o.item_id], to_jsonb(least(public.market_cap(o.kind), have + o.qty)), true);
  end if;
  update public.characters as c set state = state_doc, version = c.version + 1, updated_at = now()
  where c.user_id = o.buyer_id returning c.version into current_version;

  -- Gold owed from earlier single-item sales of this lot stays owed (pending_payout); collect pays it.
  perform set_config('market.crypto_settle', o.id::text, true);
  update public.market_listings set status = 'sold', buyer_id = o.buyer_id, buyer_name = o.buyer_name, sold_at = now(),
    settled = true, crypto_order = o.id, reserved_order = null, reserved_until = null
  where id = l.id;
  perform set_config('market.crypto_settle', '', true);
  update public.market_crypto_orders set status = 'paid', settled_at = now() where id = p_order;
  return query select 'paid'::text, current_version;
end;
$$;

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
  foreach bag in array array['goods', 'materials', 'stock'] loop
    for k, v in select * from jsonb_each_text(coalesce(p_out->bag, '{}'::jsonb)) loop
      if k !~ '^[a-z0-9_]{1,48}$' or v::bigint < 1 or v::bigint > public.market_bag_cap(bag) then raise exception 'trade_invalid'; end if;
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
  foreach bag in array array['goods', 'materials', 'stock'] loop
    for k, v in select * from jsonb_each_text(coalesce(p_in->bag, '{}'::jsonb)) loop
      if k !~ '^[a-z0-9_]{1,48}$' or v::bigint < 1 or v::bigint > public.market_bag_cap(bag) then raise exception 'trade_invalid'; end if;
      have := coalesce((s->bag->>k)::bigint, 0);
      if have + v::bigint > public.market_bag_cap(bag) then raise exception 'market_full'; end if;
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

revoke all on function public.market_bag(text) from public, anon, authenticated;
revoke all on function public.market_bag_cap(text) from public, anon, authenticated;
revoke all on function public.market_cap(text) from public, anon, authenticated;
grant execute on function public.market_bag(text) to service_role;
grant execute on function public.market_bag_cap(text) to service_role;
grant execute on function public.market_cap(text) to service_role;
