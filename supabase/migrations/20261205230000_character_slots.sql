-- Character slots: every account gets 1 character slot free and can buy up to 4 more at $3 each, paid in
-- KLV, CRO or SOL exactly like the Gate Pass (same quotes, same on-chain checks, same 5% referral reward).
-- Characters an account already had when slots arrived are kept free ("base" slots).

-- What a quote and a payment are for.
alter table public.membership_quotes add column if not exists product text not null default 'gatepass';
alter table public.membership_payments add column if not exists product text not null default 'gatepass';
alter table public.membership_quotes drop constraint if exists membership_quotes_product_check;
alter table public.membership_quotes add constraint membership_quotes_product_check check (product in ('gatepass','slot'));
alter table public.membership_payments drop constraint if exists membership_payments_product_check;
alter table public.membership_payments add constraint membership_payments_product_check check (product in ('gatepass','slot'));

-- A slot quote has no term: duration 0 and a $3 price.
alter table public.membership_quotes drop constraint if exists membership_quotes_term_price_check;
alter table public.membership_quotes add constraint membership_quotes_term_price_check check (
  (product = 'gatepass' and ((duration_days = 30 and usd_amount = 5.00)
                          or (duration_days = 180 and usd_amount = 27.00)
                          or (duration_days = 365 and usd_amount = 48.00)))
  or (product = 'slot' and duration_days = 0 and usd_amount = 3.00));

create table if not exists public.character_slots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  base integer not null default 1 check (base between 1 and 8),
  purchased integer not null default 0 check (purchased between 0 and 4),
  updated_at timestamptz not null default now()
);
alter table public.character_slots enable row level security;
revoke all on public.character_slots from public, anon, authenticated;
grant all on public.character_slots to service_role;

-- Keep every character accounts already made: their roster size becomes their free base.
insert into public.character_slots(user_id, base)
select a.user_id, least(8, greatest(1, jsonb_array_length(a.progress->'roster'->'chars')))
  from public.hunter_accounts a
 where jsonb_typeof(a.progress->'roster'->'chars') = 'array'
   and jsonb_array_length(a.progress->'roster'->'chars') > 1
on conflict (user_id) do update set base = greatest(public.character_slots.base, excluded.base);

-- How many characters an account may hold: its base plus what it bought, up to 5 (or more if its base
-- was already larger). Buying is possible while that is below 5.
create or replace function public.character_slot_limit(p_base integer, p_purchased integer)
returns integer language sql immutable set search_path = ''
as $$ select least(greatest(5, greatest(coalesce(p_base,1),1)), greatest(coalesce(p_base,1),1) + coalesce(p_purchased,0)) $$;

create or replace function public.character_slots_for(p_user_id uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'limit', public.character_slot_limit(coalesce(s.base,1), coalesce(s.purchased,0)),
    'base', coalesce(s.base,1), 'purchased', coalesce(s.purchased,0), 'max', 5,
    'canBuy', public.character_slot_limit(coalesce(s.base,1), coalesce(s.purchased,0)) < 5)
  from (select 1) one left join public.character_slots s on s.user_id = p_user_id
$$;
revoke all on function public.character_slots_for(uuid) from public, anon, authenticated;
grant execute on function public.character_slots_for(uuid) to service_role;

-- One activation path for every paid product, every chain. Gate Pass: extend the membership.
-- Slot: add one character slot. Both book the referrer's 5% in the same transaction.
create or replace function public.activate_membership_payment(
  p_user_id uuid, p_quote_id uuid, p_chain text, p_payer_address text,
  p_tx_hash text, p_receiver_address text, p_amount_atomic numeric
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  q record;
  v_quoted numeric;
  v_expires timestamptz;
  v_referrer uuid;
  v_reward numeric;
  v_payout text;
  v_slots jsonb;
begin
  if p_user_id is null or p_quote_id is null or p_chain not in ('klv','cro','sol')
     or p_amount_atomic is null or p_amount_atomic <= 0 then
    raise exception 'invalid membership payment';
  end if;

  select * into q from public.membership_quotes
   where id = p_quote_id and user_id = p_user_id and chain = p_chain
     and used_at is null and created_at > now() - interval '7 days'
   for update;
  if not found
     or (q.product = 'gatepass' and q.duration_days not in (30,180,365))
     or (q.product = 'slot' and q.duration_days <> 0) then
    raise exception 'membership quote is invalid or already used';
  end if;

  if p_chain = 'klv' then
    if q.klever_address is distinct from p_payer_address then raise exception 'membership quote wallet mismatch'; end if;
    v_quoted := coalesce(q.amount_atomic, q.klv_amount_atomic);
  else
    if q.payer_address is distinct from p_payer_address then raise exception 'membership quote wallet mismatch'; end if;
    v_quoted := q.amount_atomic;
  end if;
  if v_quoted is null or p_amount_atomic < v_quoted then
    raise exception 'membership payment is below the quoted amount';
  end if;

  insert into public.membership_payments(
    tx_hash, user_id, chain, klever_address, payer_address, receiver_address, amount_atomic, usd_price, quote_id, product)
  values (
    p_tx_hash, p_user_id, p_chain,
    case when p_chain = 'klv' then p_payer_address end,
    case when p_chain = 'klv' then null else p_payer_address end,
    p_receiver_address, p_amount_atomic, q.usd_price, p_quote_id, q.product);

  if q.product = 'slot' then
    -- The payment is on chain already, so it always counts; the cap only stops new quotes (see the function).
    insert into public.character_slots(user_id, purchased, updated_at) values (p_user_id, 1, now())
    on conflict (user_id) do update set purchased = least(4, public.character_slots.purchased + 1), updated_at = now();
    v_slots := public.character_slots_for(p_user_id);
  else
    insert into public.memberships(user_id, klever_address, expires_at, paid_expires_at, updated_at)
    values (p_user_id, case when p_chain = 'klv' then p_payer_address end,
            now() + make_interval(days => q.duration_days), now() + make_interval(days => q.duration_days), now())
    on conflict (user_id) do update set
      klever_address = coalesce(excluded.klever_address, public.memberships.klever_address),
      expires_at = greatest(public.memberships.expires_at, now()) + make_interval(days => q.duration_days),
      paid_expires_at = greatest(coalesce(public.memberships.paid_expires_at, now()), now()) + make_interval(days => q.duration_days),
      updated_at = now()
    returning expires_at into v_expires;
  end if;

  update public.membership_quotes set used_at = now() where id = p_quote_id;

  -- 5% of the price (the quoted amount, so an accidental overpayment is not shared).
  select referrer_id into v_referrer from public.referrals where referee_id = p_user_id;
  if v_referrer is not null then
    v_reward := floor(v_quoted * 5 / 100);
    select case p_chain when 'klv' then payout_klv_address when 'cro' then payout_cro_address else payout_sol_address end
      into v_payout from public.referral_codes where user_id = v_referrer;
    if v_reward > 0 then
      insert into public.referral_rewards(referrer_id, referee_id, payment_tx_hash, chain, amount_atomic, usd_amount, payout_address, status)
      values (v_referrer, p_user_id, p_tx_hash, p_chain, v_reward, round(q.usd_amount * 0.05, 2), v_payout,
              case when v_payout is null then 'forfeited' else 'pending' end);
    end if;
  end if;

  return jsonb_build_object('ok', true, 'product', q.product, 'expires_at', v_expires, 'duration_days', q.duration_days,
                            'slots', v_slots, 'referral_reward', v_referrer is not null and v_payout is not null);
end; $$;
revoke all on function public.activate_membership_payment(uuid, uuid, text, text, text, text, numeric) from public, anon, authenticated;
grant execute on function public.activate_membership_payment(uuid, uuid, text, text, text, text, numeric) to service_role;
