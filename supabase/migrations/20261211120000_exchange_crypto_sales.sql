-- Crypto sales on the Gilantre Exchange.
--
-- A seller may let a listing also be bought for KLV, CRO, SOL or DASH at one US dollar price. The game never holds
-- the money: the buyer's wallet pays 95% to the seller's payout wallet and the 5% Exchange fee to the Monster Gate
-- treasury (the Gate Pass wallets). World 1 holds the listing for the buyer while they pay, reads both transfers
-- on-chain, and then calls market_crypto_settle, which hands over the item in the same transaction that closes the
-- listing. Only the World 1 server (service_role) may call these functions or read these tables.

alter table public.market_listings
  add column if not exists crypto_usd_cents integer check (crypto_usd_cents between 100 and 500000),
  add column if not exists crypto_chains text[] check (crypto_chains <@ array['klv','cro','sol','dash']::text[] and cardinality(crypto_chains) between 1 and 4),
  add column if not exists crypto_wallets jsonb,
  add column if not exists reserved_until timestamptz,
  add column if not exists reserved_order uuid,
  add column if not exists crypto_order uuid;

-- Payout wallets per game account, one per coin.
create table if not exists public.market_payout_wallets (
  account_id uuid primary key references auth.users(id) on delete cascade,
  klv text check (klv ~ '^klv1[02-9ac-hj-np-z]{58}$'),
  cro text check (cro ~ '^0x[0-9a-f]{40}$'),
  sol text check (sol ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  dash text check (dash ~ '^[X7][1-9A-HJ-NP-Za-km-z]{33}$'),
  updated_at timestamptz not null default now()
);
alter table public.market_payout_wallets enable row level security;
revoke all on public.market_payout_wallets from anon, authenticated;
grant select, insert, update on public.market_payout_wallets to service_role;

create table if not exists public.market_crypto_orders (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.market_listings(id) on delete restrict,
  buyer_id uuid not null,
  buyer_account uuid not null,
  buyer_name text not null check (length(buyer_name) between 1 and 24),
  seller_id uuid not null,
  seller_name text not null,
  chain text not null check (chain in ('klv','cro','sol','dash')),
  payer_address text,
  seller_address text not null,
  fee_address text not null,
  seller_atomic numeric(40,0) not null check (seller_atomic > 0),
  fee_atomic numeric(40,0) not null check (fee_atomic > 0),
  usd_cents integer not null check (usd_cents between 100 and 500000),
  usd_price numeric not null check (usd_price > 0),
  price_source text,
  kind text not null,
  item_id text not null,
  qty integer not null,
  status text not null default 'pending' check (status in ('pending','paid','expired','replaced','unfilled')),
  created_at timestamptz not null default now(),
  quote_expires_at timestamptz not null,
  seller_tx text,
  fee_tx text,
  settled_at timestamptz,
  delivered_at timestamptz,
  note text
);
-- One transaction pays one order (the seller's share and the fee may share a transaction within that order).
create unique index if not exists market_crypto_orders_seller_tx on public.market_crypto_orders(seller_tx) where seller_tx is not null;
create unique index if not exists market_crypto_orders_fee_tx on public.market_crypto_orders(fee_tx) where fee_tx is not null;
-- DASH orders are matched by exact amount: no two open DASH orders ask a wallet for the same amount.
create unique index if not exists market_crypto_orders_dash_seller on public.market_crypto_orders(seller_address, seller_atomic)
  where status = 'pending' and chain = 'dash';
create unique index if not exists market_crypto_orders_dash_fee on public.market_crypto_orders(fee_address, fee_atomic)
  where status = 'pending' and chain = 'dash';
create index if not exists market_crypto_orders_open on public.market_crypto_orders(status, created_at) where status = 'pending';
create index if not exists market_crypto_orders_buyer on public.market_crypto_orders(buyer_id, created_at desc);
create index if not exists market_crypto_orders_seller on public.market_crypto_orders(seller_id, status, settled_at desc);
alter table public.market_crypto_orders enable row level security;
revoke all on public.market_crypto_orders from anon, authenticated;
grant select on public.market_crypto_orders to service_role;

-- A held listing cannot be sold for gold, cancelled or returned until the hold lapses. Only the settle of the
-- order holding it may close it (it marks the transaction with market.crypto_settle).
create or replace function public.market_listing_hold_guard()
returns trigger language plpgsql set search_path = public
as $$
begin
  if old.reserved_order is not null and old.reserved_until > now()
     and (new.status <> old.status or new.qty <> old.qty)
     and coalesce(current_setting('market.crypto_settle', true), '') <> old.reserved_order::text then
    raise exception 'market_reserved';
  end if;
  return new;
end;
$$;
drop trigger if exists market_listing_hold_guard on public.market_listings;
create trigger market_listing_hold_guard before update on public.market_listings
  for each row execute function public.market_listing_hold_guard();

/** List with an optional crypto price: the same escrow as market_list / market_list_dual, then the crypto terms. */
create or replace function public.market_list_crypto(
  p_seller uuid, p_seller_name text, p_kind text, p_item_id text, p_qty integer,
  p_price integer, p_hours integer, p_max_active integer, p_fee_bp integer, p_unit_price integer,
  p_usd_cents integer, p_chains text[], p_wallets jsonb
) returns table(listing_id uuid, version bigint)
language plpgsql security definer set search_path = public
as $$
declare
  made record;
  c text;
  w text;
begin
  if p_usd_cents is null or p_usd_cents not between 100 and 500000 then raise exception 'crypto_price'; end if;
  if p_chains is null or cardinality(p_chains) not between 1 and 4
     or not (p_chains <@ array['klv','cro','sol','dash']::text[])
     or cardinality(array(select distinct unnest(p_chains))) <> cardinality(p_chains) then
    raise exception 'crypto_coins';
  end if;
  foreach c in array p_chains loop
    w := p_wallets->>c;
    if w is null
       or (c = 'klv' and w !~ '^klv1[02-9ac-hj-np-z]{58}$')
       or (c = 'cro' and w !~ '^0x[0-9a-f]{40}$')
       or (c = 'sol' and w !~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$')
       or (c = 'dash' and w !~ '^[X7][1-9A-HJ-NP-Za-km-z]{33}$') then
      raise exception 'crypto_wallet';
    end if;
  end loop;
  if p_unit_price is null then
    select * into made from public.market_list(p_seller, p_seller_name, p_kind, p_item_id, p_qty, p_price, p_hours, p_max_active, p_fee_bp);
  else
    select * into made from public.market_list_dual(p_seller, p_seller_name, p_kind, p_item_id, p_qty, p_price, p_hours, p_max_active, p_fee_bp, p_unit_price);
  end if;
  update public.market_listings set crypto_usd_cents = p_usd_cents, crypto_chains = p_chains,
    crypto_wallets = (select jsonb_object_agg(k, p_wallets->>k) from unnest(p_chains) as k)
  where id = made.listing_id;
  return query select made.listing_id, made.version;
end;
$$;

create or replace function public.market_set_payout_wallet(p_account uuid, p_chain text, p_address text)
returns setof public.market_payout_wallets
language plpgsql security definer set search_path = public
as $$
begin
  if p_chain not in ('klv','cro','sol','dash') then raise exception 'crypto_wallet_bad'; end if;
  insert into public.market_payout_wallets(account_id) values (p_account) on conflict (account_id) do nothing;
  begin
    execute format('update public.market_payout_wallets set %I = $1, updated_at = now() where account_id = $2', p_chain)
      using nullif(p_address, ''), p_account;
  exception when check_violation then
    raise exception 'crypto_wallet_bad';
  end;
  return query select * from public.market_payout_wallets where account_id = p_account;
end;
$$;

/** Hold a listing for a crypto buyer and open their order. */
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
  if l.reserved_order is not null and l.reserved_until > now() then
    select * into prior from public.market_crypto_orders o where o.id = l.reserved_order for update;
    if not found or prior.buyer_id <> p_buyer then raise exception 'crypto_reserved'; end if;
    if prior.seller_tx is not null or prior.fee_tx is not null then raise exception 'crypto_paying'; end if;
    update public.market_crypto_orders set status = 'replaced' where id = prior.id;
  end if;
  if l.kind = 'gear' then
    select c.state into state_doc from public.characters c where c.user_id = p_buyer;
    if state_doc is null then raise exception 'character_not_found'; end if;
    if coalesce((state_doc->'crafted'->>l.item_id)::boolean, false) then raise exception 'market_have_gear'; end if;
  end if;
  hold := now() + make_interval(mins => p_quote_minutes);
  begin
    insert into public.market_crypto_orders(listing_id, buyer_id, buyer_account, buyer_name, seller_id, seller_name, chain,
      payer_address, seller_address, fee_address, seller_atomic, fee_atomic, usd_cents, usd_price, price_source,
      kind, item_id, qty, quote_expires_at)
    values (l.id, p_buyer, p_buyer_account, p_buyer_name, l.seller_id, l.seller_name, p_chain,
      nullif(p_payer, ''), p_seller_address, p_fee_address, p_seller_atomic, p_fee_atomic, l.crypto_usd_cents, p_usd_price, p_price_source,
      l.kind, l.item_id, l.qty, hold)
    returning id into new_id;
  exception when unique_violation then
    raise exception 'crypto_amount_busy';
  end;
  -- The trigger lets a hold change hands only from inside its own settle; a fresh hold on a free listing is allowed.
  update public.market_listings set reserved_order = new_id, reserved_until = hold,
    expires_at = greatest(expires_at, hold + interval '1 minute') where id = l.id;
  return query select * from public.market_crypto_orders where id = new_id;
end;
$$;

/** The buyer reports the transaction(s) their wallet sent; the hold stretches so the payment can confirm. */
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

/**
 * Both legs are confirmed on-chain: hand the item to the buyer and close the listing, in one transaction. If the
 * listing is gone, the order becomes 'unfilled' for the guild master to resolve.
 */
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
  begin
    update public.market_crypto_orders set seller_tx = p_seller_tx, fee_tx = p_fee_tx where id = p_order;
  exception when unique_violation then
    raise exception 'crypto_tx_used';
  end;
  select * into l from public.market_listings m where m.id = o.listing_id for update;
  if not found or l.status <> 'active' or (l.reserved_order is distinct from o.id and l.reserved_until > now()) then
    update public.market_crypto_orders set status = 'unfilled', settled_at = now(),
      note = 'Paid on-chain after the listing closed.' where id = p_order;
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

  perform set_config('market.crypto_settle', o.id::text, true);
  update public.market_listings set status = 'sold', buyer_id = o.buyer_id, buyer_name = o.buyer_name, sold_at = now(),
    settled = true, pending_payout = 0, crypto_order = o.id, reserved_order = null, reserved_until = null
  where id = l.id;
  perform set_config('market.crypto_settle', '', true);
  update public.market_crypto_orders set status = 'paid', settled_at = now() where id = p_order;
  return query select 'paid'::text, current_version;
end;
$$;

/** An unpaid order ran past its window: close it and free the listing. */
create or replace function public.market_crypto_expire(p_order uuid)
returns setof public.market_crypto_orders
language plpgsql security definer set search_path = public
as $$
declare
  o public.market_crypto_orders%rowtype;
begin
  select * into o from public.market_crypto_orders where id = p_order for update;
  if not found or o.status <> 'pending' then return; end if;
  update public.market_crypto_orders set status = 'expired' where id = p_order;
  update public.market_listings set reserved_order = null, reserved_until = null
  where id = o.listing_id and reserved_order = o.id;
  return query select * from public.market_crypto_orders where id = p_order;
end;
$$;

create or replace function public.market_crypto_ack(p_buyer uuid, p_orders uuid[])
returns void language sql security definer set search_path = public
as $$
  update public.market_crypto_orders set delivered_at = now()
  where buyer_id = p_buyer and id = any(p_orders) and status = 'paid' and delivered_at is null;
$$;

revoke all on function public.market_listing_hold_guard() from public, anon, authenticated;
revoke all on function public.market_list_crypto(uuid,text,text,text,integer,integer,integer,integer,integer,integer,integer,text[],jsonb) from public, anon, authenticated;
revoke all on function public.market_set_payout_wallet(uuid,text,text) from public, anon, authenticated;
revoke all on function public.market_crypto_reserve(uuid,uuid,uuid,text,text,text,text,numeric,numeric,text,numeric,text,integer) from public, anon, authenticated;
revoke all on function public.market_crypto_record_tx(uuid,uuid,text,text,integer) from public, anon, authenticated;
revoke all on function public.market_crypto_settle(uuid,text,text) from public, anon, authenticated;
revoke all on function public.market_crypto_expire(uuid) from public, anon, authenticated;
revoke all on function public.market_crypto_ack(uuid,uuid[]) from public, anon, authenticated;
grant execute on function public.market_list_crypto(uuid,text,text,text,integer,integer,integer,integer,integer,integer,integer,text[],jsonb) to service_role;
grant execute on function public.market_set_payout_wallet(uuid,text,text) to service_role;
grant execute on function public.market_crypto_reserve(uuid,uuid,uuid,text,text,text,text,numeric,numeric,text,numeric,text,integer) to service_role;
grant execute on function public.market_crypto_record_tx(uuid,uuid,text,text,integer) to service_role;
grant execute on function public.market_crypto_settle(uuid,text,text) to service_role;
grant execute on function public.market_crypto_expire(uuid) to service_role;
grant execute on function public.market_crypto_ack(uuid,uuid[]) to service_role;
