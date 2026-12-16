-- Dual-priced market lots. Existing listings keep their all-or-nothing price.
alter table public.market_listings
  add column unit_price integer check (unit_price between 1 and 1000000),
  add column original_qty integer check (original_qty between 2 and 9999),
  add column original_price integer check (original_price between 1 and 1000000),
  add column lot_fee_bp integer check (lot_fee_bp between 0 and 2000),
  add column pending_payout bigint not null default 0 check (pending_payout >= 0);

create function public.market_list_dual(
  p_seller uuid, p_seller_name text, p_kind text, p_item_id text, p_qty integer,
  p_price integer, p_hours integer, p_max_active integer, p_fee_bp integer, p_unit_price integer
) returns table(listing_id uuid, version bigint)
language plpgsql security definer set search_path = public
as $$
declare made record;
begin
  if p_qty < 2 or p_kind = 'gear' or p_unit_price is null
     or p_unit_price not between 1 and 1000000 or p_price > p_unit_price::bigint * p_qty then
    raise exception 'market_unit_price';
  end if;
  select * into made from public.market_list(p_seller, p_seller_name, p_kind, p_item_id,
    p_qty, p_price, p_hours, p_max_active, p_fee_bp);
  update public.market_listings set unit_price = p_unit_price, original_qty = p_qty,
    original_price = p_price, lot_fee_bp = p_fee_bp where id = made.listing_id;
  return query select made.listing_id, made.version;
end;
$$;

create function public.market_buy_quoted(p_listing uuid, p_buyer uuid, p_buyer_name text,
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
    bag := case when l.kind = 'good' then 'goods' else 'materials' end;
    have := coalesce((state_doc->bag->>l.item_id)::bigint, 0);
    if have + buy_qty > 99999 then raise exception 'market_full'; end if;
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
    bag := case when l.kind = 'good' then 'goods' else 'materials' end;
    have := coalesce((state_doc->bag->>l.item_id)::bigint, 0);
    if have + l.qty > 99999 then raise exception 'market_full'; end if;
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
        bag := case when l.kind = 'good' then 'goods' else 'materials' end;
        have := coalesce((state_doc->bag->>l.item_id)::bigint, 0);
        if have + l.qty > 99999 then continue; end if;
        state_doc := jsonb_set(state_doc, array[bag], coalesce(state_doc->bag, '{}'::jsonb), true);
        state_doc := jsonb_set(state_doc, array[bag, l.item_id], to_jsonb(least(99999, have + l.qty)), true);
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

create function public.market_summary(p_seller uuid)
returns table(due bigint, expired bigint)
language sql stable security definer set search_path = public
as $$
  select coalesce(sum(m.pending_payout + case when m.status = 'sold' and not m.settled then m.price - m.fee else 0 end), 0)::bigint,
    count(*) filter (where m.status = 'active' and m.expires_at <= now())
  from public.market_listings m where m.seller_id = p_seller;
$$;
revoke all on function public.market_list_dual(uuid,text,text,text,integer,integer,integer,integer,integer,integer) from public, anon, authenticated;
revoke all on function public.market_buy_quoted(uuid,uuid,text,text,integer,integer) from public, anon, authenticated;
revoke all on function public.market_summary(uuid) from public, anon, authenticated;
grant execute on function public.market_list_dual(uuid,text,text,text,integer,integer,integer,integer,integer,integer) to service_role;
grant execute on function public.market_buy_quoted(uuid,uuid,text,text,integer,integer) to service_role;
grant execute on function public.market_summary(uuid) to service_role;
