-- Gate Pass and character slots: pay in DASH from the DashPay mobile wallet.
--
-- * 'dash' joins KLV, CRO and SOL on quotes, payments and referral rewards. Nothing existing changes.
-- * A DASH quote has no payer wallet (DashPay does not share one and cannot attach a memo). Instead every DASH
--   quote asks for an amount no other recent DASH quote holds: the price rounded up to 0.00001 DASH plus a
--   1–999 duff tag. create_dash_quote() picks the tag under a lock, so two quotes made at the same moment can
--   never share an amount, and the edge function matches a transfer to the vault by that exact amount.
-- * Referrers can add a DASH payout address for the 5% referral reward.

alter table public.membership_quotes drop constraint if exists membership_quotes_chain_check;
alter table public.membership_quotes add constraint membership_quotes_chain_check
  check (chain in ('klv','cro','sol','dash'));
alter table public.membership_quotes drop constraint if exists membership_quotes_chain_wallet_check;
alter table public.membership_quotes add constraint membership_quotes_chain_wallet_check check (coalesce(
    (chain = 'klv' and klever_address is not null and klv_amount_atomic is not null)
    or (chain = 'cro' and payer_address ~ '^0x[0-9a-f]{40}$' and amount_atomic > 0)
    or (chain = 'sol' and payer_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$' and amount_atomic > 0)
    or (chain = 'dash' and payer_address is null and amount_atomic > 0)
  , false));
create index if not exists membership_quotes_dash_recent_idx
  on public.membership_quotes(created_at desc) where chain = 'dash';

alter table public.membership_payments drop constraint if exists membership_payments_chain_check;
alter table public.membership_payments add constraint membership_payments_chain_check
  check (chain in ('klv','cro','sol','dash'));
alter table public.membership_payments drop constraint if exists membership_payments_chain_format_check;
alter table public.membership_payments add constraint membership_payments_chain_format_check check (coalesce(
    (chain = 'klv' and tx_hash ~ '^[0-9a-f]{64}$'
      and receiver_address ~ '^klv1[02-9ac-hj-np-z]{58}$' and klever_address is not null)
    or (chain = 'cro' and tx_hash ~ '^0x[0-9a-f]{64}$'
      and receiver_address ~ '^0x[0-9a-f]{40}$' and payer_address ~ '^0x[0-9a-f]{40}$')
    or (chain = 'sol' and tx_hash ~ '^[1-9A-HJ-NP-Za-km-z]{64,90}$'
      and receiver_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$' and payer_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$')
    or (chain = 'dash' and tx_hash ~ '^[0-9a-f]{64}$'
      and receiver_address ~ '^[X7][1-9A-HJ-NP-Za-km-z]{33}$' and payer_address is null)
  , false));

alter table public.referral_rewards drop constraint if exists referral_rewards_chain_check;
alter table public.referral_rewards add constraint referral_rewards_chain_check
  check (chain in ('klv','cro','sol','dash'));

alter table public.referral_codes add column if not exists payout_dash_address text;
alter table public.referral_codes drop constraint if exists referral_codes_payout_dash_address_check;
alter table public.referral_codes add constraint referral_codes_payout_dash_address_check
  check (payout_dash_address ~ '^[X7][1-9A-HJ-NP-Za-km-z]{33}$');

-- Make a DASH quote whose amount no DASH quote of the last 30 minutes holds. p_base_atomic is the price rounded
-- up to 1000 duffs; the tag (1–999 duffs) is added here. Returns { id, amount_atomic } or null when every tag
-- is taken (the caller asks the player to try again in a minute).
create or replace function public.create_dash_quote(
  p_user_id uuid, p_product text, p_usd_price numeric, p_usd_amount numeric, p_duration_days integer,
  p_base_atomic numeric, p_source_time timestamptz, p_expires_at timestamptz
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_start integer;
  v_tag integer;
  v_amount numeric;
  v_id uuid;
begin
  if p_user_id is null or p_base_atomic is null or p_base_atomic <= 0 or mod(p_base_atomic, 1000) <> 0 then
    raise exception 'invalid dash quote';
  end if;
  perform pg_advisory_xact_lock(hashtext('membership_quotes:dash'));
  v_start := floor(random() * 999)::integer;
  for i in 0..998 loop
    v_tag := mod(v_start + i, 999) + 1;
    v_amount := p_base_atomic + v_tag;
    if not exists (select 1 from public.membership_quotes
                    where chain = 'dash' and amount_atomic = v_amount
                      and created_at > now() - interval '30 minutes') then
      insert into public.membership_quotes(user_id, chain, product, payer_address, usd_price, usd_amount,
                                           duration_days, amount_atomic, source_time, expires_at)
      values (p_user_id, 'dash', p_product, null, p_usd_price, p_usd_amount, p_duration_days, v_amount,
              p_source_time, p_expires_at)
      returning id into v_id;
      return jsonb_build_object('id', v_id, 'amount_atomic', v_amount::text);
    end if;
  end loop;
  return null;
end; $$;
revoke all on function public.create_dash_quote(uuid, text, numeric, numeric, integer, numeric, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.create_dash_quote(uuid, text, numeric, numeric, integer, numeric, timestamptz, timestamptz) to service_role;

-- Same as the character_slots version, with 'dash' allowed and its payout address read.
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
  if p_user_id is null or p_quote_id is null or p_chain not in ('klv','cro','sol','dash')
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

  select referrer_id into v_referrer from public.referrals where referee_id = p_user_id;
  if v_referrer is not null then
    v_reward := floor(v_quoted * 5 / 100);
    select case p_chain when 'klv' then payout_klv_address when 'cro' then payout_cro_address
                        when 'sol' then payout_sol_address else payout_dash_address end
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

create or replace function public.mark_referral_rewards_paid(p_ids uuid[], p_payout_tx_hash text)
returns integer language plpgsql security definer set search_path = ''
as $$
declare v_count integer;
begin
  if p_ids is null or cardinality(p_ids) = 0 or cardinality(p_ids) > 500
     or p_payout_tx_hash is null or length(p_payout_tx_hash) not between 40 and 100 then
    raise exception 'invalid referral payout';
  end if;
  update public.referral_rewards r set status = 'paid', payout_tx_hash = p_payout_tx_hash, paid_at = now(),
         payout_address = coalesce((
           select case r.chain when 'klv' then c.payout_klv_address when 'cro' then c.payout_cro_address
                               when 'sol' then c.payout_sol_address else c.payout_dash_address end
             from public.referral_codes c where c.user_id = r.referrer_id), r.payout_address)
   where r.id = any(p_ids) and r.status = 'pending';
  get diagnostics v_count = row_count;
  return v_count;
end; $$;
revoke all on function public.mark_referral_rewards_paid(uuid[], text) from public, anon, authenticated;
grant execute on function public.mark_referral_rewards_paid(uuid[], text) to service_role;
