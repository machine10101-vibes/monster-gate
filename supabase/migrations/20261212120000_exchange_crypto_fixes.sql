-- Exchange audit fixes for crypto sales (follow-up to 20261211120000_exchange_crypto_sales.sql).
--
-- 1. A crypto sale no longer wipes gold the seller has not collected yet from earlier single-item sales of the lot.
-- 2. A crypto payment only buys the lot it was quoted for: if items sold for gold after the quote, the order is
--    'unfilled' instead of handing over more items than the listing holds.
-- 3. A buyer cannot hold a listing forever by asking for fresh quotes: unpaid quotes on one listing may span 30
--    minutes, then that buyer waits until 2 hours after their first quote (switching coins inside the window is free).
-- 4. The dollar price shrinks with the lot: after single-item gold sales the crypto price is prorated.
-- 5. One transaction id pays one order, whichever column (seller or fee) it was recorded in.

/** The lot's current dollar price: the listed price, prorated once items sold one at a time. At least $1. */
create or replace function public.market_crypto_lot_cents(p_usd_cents integer, p_qty integer, p_original_qty integer)
returns integer language sql immutable set search_path = public
as $$
  select case
    when p_usd_cents is null then null
    when p_original_qty is null or p_original_qty <= p_qty or p_qty < 1 then p_usd_cents
    else greatest(100, ceil(p_usd_cents::numeric * p_qty / p_original_qty)::integer)
  end;
$$;

create or replace function public.market_crypto_tx_taken(p_tx text, p_order uuid)
returns boolean language sql stable set search_path = public
as $$
  select p_tx is not null and p_tx <> '' and exists (
    select 1 from public.market_crypto_orders o
    where o.id <> p_order and (o.seller_tx = p_tx or o.fee_tx = p_tx));
$$;

create or replace function public.market_crypto_reserve(
  p_listing uuid, p_buyer uuid, p_buyer_account uuid, p_buyer_name text, p_chain text, p_payer text,
  p_seller_address text, p_seller_atomic numeric, p_fee_atomic numeric, p_fee_address text,
  p_usd_price numeric, p_price_source text, p_quote_minutes integer
) returns setof public.market_crypto_orders
language plpgsql security definer set search_path = public
as $$
declare
  l public.market_listings%rowtype;
  prior public.market_crypto_orders%rowtype;
  state_doc jsonb;
  hold timestamptz;
  new_id uuid;
  first_at timestamptz;
begin
  if p_chain not in ('klv','cro','sol','dash') or p_seller_atomic is null or p_seller_atomic <= 0
     or p_fee_atomic is null or p_fee_atomic <= 0 or p_quote_minutes not between 1 and 60
     or p_usd_price is null or p_usd_price <= 0 then
    raise exception 'market_invalid';
  end if;
  select * into l from public.market_listings m where m.id = p_listing for update;
  if not found or l.status <> 'active' or l.expires_at <= now() then raise exception 'market_gone'; end if;
  if l.seller_id = p_buyer then raise exception 'market_own'; end if;
  if l.crypto_chains is null or not (p_chain = any(l.crypto_chains))
     or l.crypto_wallets->>p_chain is distinct from p_seller_address then
    raise exception 'crypto_not_accepted';
  end if;
  if l.kind = 'gear' then
    select c.state into state_doc from public.characters c where c.user_id = p_buyer;
    if state_doc is null then raise exception 'character_not_found'; end if;
    if coalesce((state_doc->'crafted'->>l.item_id)::boolean, false) then raise exception 'market_have_gear'; end if;
  end if;
  -- Unpaid quotes by this buyer on this listing: a 30-minute window, then a wait until 2 hours after the first.
  select min(o.created_at) into first_at from public.market_crypto_orders o
  where o.listing_id = l.id and o.buyer_id = p_buyer and o.status in ('pending', 'replaced', 'expired')
    and o.seller_tx is null and o.fee_tx is null and o.created_at > now() - interval '2 hours';
  if first_at is not null and first_at < now() - interval '30 minutes' then raise exception 'crypto_requote_limit'; end if;
  if l.reserved_order is not null and l.reserved_until > now() then
    select * into prior from public.market_crypto_orders o where o.id = l.reserved_order for update;
    if not found or prior.buyer_id <> p_buyer then raise exception 'crypto_reserved'; end if;
    if prior.seller_tx is not null or prior.fee_tx is not null then raise exception 'crypto_paying'; end if;
    update public.market_crypto_orders set status = 'replaced' where id = prior.id;
  end if;
  hold := now() + make_interval(mins => p_quote_minutes);
  begin
    insert into public.market_crypto_orders(listing_id, buyer_id, buyer_account, buyer_name, seller_id, seller_name, chain,
      payer_address, seller_address, fee_address, seller_atomic, fee_atomic, usd_cents, usd_price, price_source,
      kind, item_id, qty, quote_expires_at)
    values (l.id, p_buyer, p_buyer_account, p_buyer_name, l.seller_id, l.seller_name, p_chain,
      nullif(p_payer, ''), p_seller_address, p_fee_address, p_seller_atomic, p_fee_atomic,
      public.market_crypto_lot_cents(l.crypto_usd_cents, l.qty, l.original_qty), p_usd_price, p_price_source,
      l.kind, l.item_id, l.qty, hold)
    returning id into new_id;
  exception when unique_violation then
    raise exception 'crypto_amount_busy';
  end;
  update public.market_listings set reserved_order = new_id, reserved_until = hold,
    expires_at = greatest(expires_at, hold + interval '1 minute') where id = l.id;
  return query select * from public.market_crypto_orders where id = new_id;
end;
$$;

create or replace function public.market_crypto_record_tx(
  p_order uuid, p_buyer uuid, p_seller_tx text, p_fee_tx text, p_paying_minutes integer
) returns setof public.market_crypto_orders
language plpgsql security definer set search_path = public
as $$
declare
  o public.market_crypto_orders%rowtype;
  l public.market_listings%rowtype;
  hold timestamptz;
begin
  select * into o from public.market_crypto_orders where id = p_order for update;
  if not found or o.buyer_id <> p_buyer or o.status <> 'pending' then raise exception 'crypto_order'; end if;
  if public.market_crypto_tx_taken(nullif(p_seller_tx, ''), o.id) or public.market_crypto_tx_taken(nullif(p_fee_tx, ''), o.id) then
    raise exception 'crypto_tx_used';
  end if;
  begin
    update public.market_crypto_orders set seller_tx = coalesce(nullif(p_seller_tx, ''), seller_tx),
      fee_tx = coalesce(nullif(p_fee_tx, ''), fee_tx) where id = p_order;
  exception when unique_violation then
    raise exception 'crypto_tx_used';
  end;
  select * into l from public.market_listings where id = o.listing_id for update;
  if found and l.status = 'active' and (l.reserved_order = o.id or l.reserved_until is null or l.reserved_until <= now()) then
    hold := greatest(coalesce(l.reserved_until, now()), now() + make_interval(mins => greatest(1, least(p_paying_minutes, 120))));
    update public.market_listings set reserved_order = o.id, reserved_until = hold,
      expires_at = greatest(expires_at, hold + interval '1 minute') where id = l.id;
  end if;
  return query select * from public.market_crypto_orders where id = p_order;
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
    bag := case when o.kind = 'good' then 'goods' else 'materials' end;
    have := coalesce((state_doc->bag->>o.item_id)::bigint, 0);
    state_doc := jsonb_set(state_doc, array[bag], coalesce(state_doc->bag, '{}'::jsonb), true);
    state_doc := jsonb_set(state_doc, array[bag, o.item_id], to_jsonb(least(99999, have + o.qty)), true);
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

revoke all on function public.market_crypto_lot_cents(integer,integer,integer) from public, anon, authenticated;
revoke all on function public.market_crypto_tx_taken(text,uuid) from public, anon, authenticated;
grant execute on function public.market_crypto_lot_cents(integer,integer,integer) to service_role;
grant execute on function public.market_crypto_tx_taken(text,uuid) to service_role;
GitHub API error 404: {"message":"Not Found","documentation_url":"https://docs.github.com/rest/repos/contents#get-repository-content","status":"404"}