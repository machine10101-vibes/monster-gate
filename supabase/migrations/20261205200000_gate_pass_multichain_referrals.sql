-- Gate Pass: pay in KLV (Klever), CRO (Cronos) or SOL (Solana), and a 5% player referral reward.
--
-- * Quotes and payments now record the chain they were made on. KLV rows keep working exactly as before
--   (chain defaults to 'klv'); CRO and SOL rows record the paying wallet in payer_address instead of
--   klever_address. Amounts move to numeric(40,0) because CRO has 18 decimals (a $48 pass is ~1e21 wei).
-- * activate_membership_payment() replaces activate_membership_service() for every chain. It checks the
--   locked quote, records the payment, extends the paid Gate Pass and, when the payer was referred by
--   another player, books a 5% referral reward for that player in the same transaction — but only when
--   the referrer has a payout wallet connected for the token that was paid; otherwise it is forfeited.
-- * Referral tables: one code per account, one referrer per account, and the reward ledger.

-- ---------------------------------------------------------------------------------------------------
-- Quotes
alter table public.membership_quotes
  add column if not exists chain text not null default 'klv',
  add column if not exists payer_address text,
  add column if not exists amount_atomic numeric(40,0);

alter table public.membership_quotes alter column klever_address drop not null;
alter table public.membership_quotes alter column klv_amount_atomic drop not null;

update public.membership_quotes set amount_atomic = klv_amount_atomic where amount_atomic is null and klv_amount_atomic is not null;

alter table public.membership_quotes
  add constraint membership_quotes_chain_check check (chain in ('klv','cro','sol')),
  add constraint membership_quotes_chain_wallet_check check (coalesce(
    (chain = 'klv' and klever_address is not null and klv_amount_atomic is not null)
    or (chain = 'cro' and payer_address ~ '^0x[0-9a-f]{40}$' and amount_atomic > 0)
    or (chain = 'sol' and payer_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$' and amount_atomic > 0)
  , false));

create index if not exists membership_quotes_user_chain_idx
  on public.membership_quotes(user_id, chain, created_at desc);

-- ---------------------------------------------------------------------------------------------------
-- Payments
alter table public.membership_payments
  add column if not exists chain text not null default 'klv',
  add column if not exists payer_address text;

alter table public.membership_payments alter column klever_address drop not null;
alter table public.membership_payments alter column amount_atomic type numeric(40,0);
alter table public.membership_payments drop constraint if exists membership_payments_tx_hash_check;
alter table public.membership_payments drop constraint if exists membership_payments_receiver_address_check;

alter table public.membership_payments
  add constraint membership_payments_chain_check check (chain in ('klv','cro','sol')),
  add constraint membership_payments_chain_format_check check (coalesce(
    (chain = 'klv' and tx_hash ~ '^[0-9a-f]{64}$'
      and receiver_address ~ '^klv1[02-9ac-hj-np-z]{58}$' and klever_address is not null)
    or (chain = 'cro' and tx_hash ~ '^0x[0-9a-f]{64}$'
      and receiver_address ~ '^0x[0-9a-f]{40}$' and payer_address ~ '^0x[0-9a-f]{40}$')
    or (chain = 'sol' and tx_hash ~ '^[1-9A-HJ-NP-Za-km-z]{64,90}$'
      and receiver_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$' and payer_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$')
  , false));

-- ---------------------------------------------------------------------------------------------------
-- Referrals
create table if not exists public.referral_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  payout_klv_address text check (payout_klv_address ~ '^klv1[02-9ac-hj-np-z]{58}$'),
  payout_cro_address text check (payout_cro_address ~ '^0x[0-9a-f]{40}$'),
  payout_sol_address text check (payout_sol_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.referrals (
  referee_id uuid primary key references auth.users(id) on delete cascade,
  referrer_id uuid not null references auth.users(id) on delete cascade,
  code text not null,
  created_at timestamptz not null default now(),
  constraint referrals_not_self check (referee_id <> referrer_id)
);
create index if not exists referrals_referrer_idx on public.referrals(referrer_id, created_at desc);

create table if not exists public.referral_rewards (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users(id) on delete cascade,
  referee_id uuid not null references auth.users(id) on delete cascade,
  payment_tx_hash text not null unique references public.membership_payments(tx_hash) on delete cascade,
  chain text not null check (chain in ('klv','cro','sol')),
  amount_atomic numeric(40,0) not null check (amount_atomic > 0),
  usd_amount numeric(10,2) not null check (usd_amount >= 0),
  status text not null default 'pending' check (status in ('pending','paid','forfeited')),
  payout_address text,
  payout_tx_hash text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists referral_rewards_referrer_idx on public.referral_rewards(referrer_id, created_at desc);
create index if not exists referral_rewards_pending_idx on public.referral_rewards(status, created_at) where status = 'pending';

alter table public.referral_codes enable row level security;
alter table public.referrals enable row level security;
alter table public.referral_rewards enable row level security;
revoke all on public.referral_codes, public.referrals, public.referral_rewards from anon, authenticated;
grant all on public.referral_codes, public.referrals, public.referral_rewards to service_role;

-- Attach a new player to the player whose link they used. Only once, never to yourself, never to a
-- player you referred, and only before the account's first paid Gate Pass.
create or replace function public.claim_referral(p_user_id uuid, p_code text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_referrer uuid;
begin
  if p_user_id is null or p_code !~ '^[A-HJ-NP-Z2-9]{8}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  select user_id into v_referrer from public.referral_codes where code = p_code;
  if v_referrer is null then return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  if v_referrer = p_user_id then return jsonb_build_object('ok', false, 'reason', 'self'); end if;
  if exists (select 1 from public.referrals where referee_id = p_user_id) then
    return jsonb_build_object('ok', false, 'reason', 'already_referred');
  end if;
  if exists (select 1 from public.referrals where referee_id = v_referrer and referrer_id = p_user_id) then
    return jsonb_build_object('ok', false, 'reason', 'circular');
  end if;
  if exists (select 1 from public.membership_payments where user_id = p_user_id) then
    return jsonb_build_object('ok', false, 'reason', 'already_subscribed');
  end if;
  insert into public.referrals(referee_id, referrer_id, code) values (p_user_id, v_referrer, p_code)
  on conflict (referee_id) do nothing;
  return jsonb_build_object('ok', true);
end; $$;
revoke all on function public.claim_referral(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_referral(uuid, text) to service_role;

-- ---------------------------------------------------------------------------------------------------
-- One activation path for every chain.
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
begin
  if p_user_id is null or p_quote_id is null or p_chain not in ('klv','cro','sol')
     or p_amount_atomic is null or p_amount_atomic <= 0 then
    raise exception 'invalid membership payment';
  end if;

  select * into q from public.membership_quotes
   where id = p_quote_id and user_id = p_user_id and chain = p_chain
     and used_at is null and created_at > now() - interval '7 days'
   for update;
  if not found or q.duration_days not in (30,180,365) then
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
    tx_hash, user_id, chain, klever_address, payer_address, receiver_address, amount_atomic, usd_price, quote_id)
  values (
    p_tx_hash, p_user_id, p_chain,
    case when p_chain = 'klv' then p_payer_address end,
    case when p_chain = 'klv' then null else p_payer_address end,
    p_receiver_address, p_amount_atomic, q.usd_price, p_quote_id);

  insert into public.memberships(user_id, klever_address, expires_at, paid_expires_at, updated_at)
  values (p_user_id, case when p_chain = 'klv' then p_payer_address end,
          now() + make_interval(days => q.duration_days), now() + make_interval(days => q.duration_days), now())
  on conflict (user_id) do update set
    klever_address = coalesce(excluded.klever_address, public.memberships.klever_address),
    expires_at = greatest(public.memberships.expires_at, now()) + make_interval(days => q.duration_days),
    paid_expires_at = greatest(coalesce(public.memberships.paid_expires_at, now()), now()) + make_interval(days => q.duration_days),
    updated_at = now()
  returning expires_at into v_expires;

  update public.membership_quotes set used_at = now() where id = p_quote_id;

  -- 5% of the subscription price (the quoted amount, so an accidental overpayment is not shared).
  select referrer_id into v_referrer from public.referrals where referee_id = p_user_id;
  if v_referrer is not null then
    v_reward := floor(v_quoted * 5 / 100);
    select case p_chain when 'klv' then payout_klv_address when 'cro' then payout_cro_address else payout_sol_address end
      into v_payout from public.referral_codes where user_id = v_referrer;
    -- No payout wallet connected for this token when the payment lands = no fee. The row is kept as
    -- 'forfeited' so the referrer can see what they missed and connect a wallet for next time.
    if v_reward > 0 then
      insert into public.referral_rewards(referrer_id, referee_id, payment_tx_hash, chain, amount_atomic, usd_amount, payout_address, status)
      values (v_referrer, p_user_id, p_tx_hash, p_chain, v_reward, round(q.usd_amount * 0.05, 2), v_payout,
              case when v_payout is null then 'forfeited' else 'pending' end);
    end if;
  end if;

  return jsonb_build_object('ok', true, 'expires_at', v_expires, 'duration_days', q.duration_days,
                            'referral_reward', v_referrer is not null and v_payout is not null);
end; $$;
revoke all on function public.activate_membership_payment(uuid, uuid, text, text, text, text, numeric) from public, anon, authenticated;
grant execute on function public.activate_membership_payment(uuid, uuid, text, text, text, text, numeric) to service_role;

-- Guild master: mark referral rewards paid once the payout transfer has been sent.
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
           select case r.chain when 'klv' then c.payout_klv_address when 'cro' then c.payout_cro_address else c.payout_sol_address end
             from public.referral_codes c where c.user_id = r.referrer_id), r.payout_address)
   where r.id = any(p_ids) and r.status = 'pending';
  get diagnostics v_count = row_count;
  return v_count;
end; $$;
revoke all on function public.mark_referral_rewards_paid(uuid[], text) from public, anon, authenticated;
grant execute on function public.mark_referral_rewards_paid(uuid[], text) to service_role;
