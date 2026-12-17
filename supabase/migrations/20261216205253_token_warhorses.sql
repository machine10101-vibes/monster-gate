-- The token warhorses at the riding stable: four mounts bought with crypto, one each for Dash, Solana, Klever and
-- Cronos (the alpha's size, level and pace, barded in the token's colours with its logo on the chestplate).
--   * $10 each, paid only in the token the horse is named for: mount_dash in DASH, mount_solana in SOL,
--     mount_klever in KLV, mount_cronos in CRO.
--   * A limited run: 100 of each for the whole game. A quote holds one for its buyer while it is open (and for
--     half an hour after it lapses, while a payment made in time is still being confirmed); no quote is issued
--     once every one is sold or held. A payment made for a quote is always honoured.
--   * Same quotes, on-chain checks and 5% referral reward as every other purchase. A paid mount belongs to the
--     account (every hunter on it owns it).
--
-- Additive: four new payment products and mount kinds, two read functions, one guard trigger on new quotes.
-- account_mounts_for lists the new kinds after the alpha, and activate_membership_payment (the version from
-- mount_purchases) takes the new products in its mount branch. Nothing existing changes shape and no row is
-- rewritten.

alter table public.membership_quotes drop constraint if exists membership_quotes_product_check;
alter table public.membership_quotes add constraint membership_quotes_product_check
  check (product in ('gatepass','slot','mount_horse','mount_alpha','mount_dash','mount_solana','mount_klever','mount_cronos'));
alter table public.membership_payments drop constraint if exists membership_payments_product_check;
alter table public.membership_payments add constraint membership_payments_product_check
  check (product in ('gatepass','slot','mount_horse','mount_alpha','mount_dash','mount_solana','mount_klever','mount_cronos'));

-- A mount quote has no term: duration 0 and its dollar price.
alter table public.membership_quotes drop constraint if exists membership_quotes_term_price_check;
alter table public.membership_quotes add constraint membership_quotes_term_price_check check (
  (product = 'gatepass' and ((duration_days = 30 and usd_amount = 5.00)
                          or (duration_days = 180 and usd_amount = 27.00)
                          or (duration_days = 365 and usd_amount = 48.00)))
  or (product = 'slot' and duration_days = 0 and usd_amount in (3.00, 5.00))
  or (product = 'mount_horse' and duration_days = 0 and usd_amount = 5.00)
  or (product = 'mount_alpha' and duration_days = 0 and usd_amount = 15.00)
  or (product in ('mount_dash','mount_solana','mount_klever','mount_cronos') and duration_days = 0 and usd_amount = 10.00));

-- Each token warhorse is quoted (so paid, since a payment is checked against its quote's chain) in its own token only.
alter table public.membership_quotes drop constraint if exists membership_quotes_mount_chain_check;
alter table public.membership_quotes add constraint membership_quotes_mount_chain_check check (
  (product <> 'mount_dash' or chain = 'dash')
  and (product <> 'mount_solana' or chain = 'sol')
  and (product <> 'mount_klever' or chain = 'klv')
  and (product <> 'mount_cronos' or chain = 'cro'));

alter table public.account_mounts drop constraint if exists account_mounts_mount_check;
alter table public.account_mounts add constraint account_mounts_mount_check
  check (mount in ('horse','alpha','dash','solana','klever','cronos'));

-- The mount kinds an account owns, in stable order: ["horse","alpha","dash","solana","klever","cronos"], [] when none.
create or replace function public.account_mounts_for(p_user_id uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(m.mount order by case m.mount
           when 'horse' then 1 when 'alpha' then 2 when 'dash' then 3
           when 'solana' then 4 when 'klever' then 5 else 6 end), '[]'::jsonb)
    from public.account_mounts m where m.user_id = p_user_id
$$;
revoke all on function public.account_mounts_for(uuid) from public, anon, authenticated;
grant execute on function public.account_mounts_for(uuid) to service_role;

-- How many of a token warhorse are left for p_user_id to buy: the run of 100, less the ones sold, less one for each
-- other account holding a quote for it (open, or lapsed less than half an hour ago) that does not own one yet.
-- Null for a mount that is not a limited run.
create or replace function public.mount_left(p_mount text, p_user_id uuid)
returns integer language sql stable security definer set search_path = ''
as $$
  select case when p_mount in ('dash','solana','klever','cronos') then greatest(0, 100
    - (select count(*) from public.account_mounts a where a.mount = p_mount)
    - (select count(distinct q.user_id) from public.membership_quotes q
        where q.product = 'mount_' || p_mount and q.used_at is null
          and q.expires_at > now() - interval '30 minutes'
          and q.user_id is distinct from p_user_id
          and not exists (select 1 from public.account_mounts o where o.user_id = q.user_id and o.mount = p_mount)))::integer
  end
$$;
revoke all on function public.mount_left(text, uuid) from public, anon, authenticated;
grant execute on function public.mount_left(text, uuid) to service_role;

-- {"dash":37,"solana":100,"klever":0,"cronos":12}: what the stable can still sell (to p_user_id, when given).
create or replace function public.mount_stock(p_user_id uuid default null)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('dash', public.mount_left('dash', p_user_id), 'solana', public.mount_left('solana', p_user_id),
                            'klever', public.mount_left('klever', p_user_id), 'cronos', public.mount_left('cronos', p_user_id))
$$;
revoke all on function public.mount_stock(uuid) from public, anon, authenticated;
grant execute on function public.mount_stock(uuid) to service_role;

-- The run is held here, whichever way a quote is made: one at a time per mount (an advisory lock), no quote once
-- none is left, none in another token, none for an account that owns one already.
create or replace function public.guard_mount_quote()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_mount text;
  v_chain text;
begin
  if new.product in ('mount_dash','mount_solana','mount_klever','mount_cronos') then
    v_mount := substr(new.product, 7);
    -- (Worked out first: in plpgsql an IF's condition ends at its first THEN, a CASE's included.)
    v_chain := case v_mount when 'dash' then 'dash' when 'solana' then 'sol' when 'klever' then 'klv' else 'cro' end;
    perform pg_advisory_xact_lock(hashtext('mount_supply:' || v_mount));
    if new.chain is distinct from v_chain then
      raise exception 'mount_wrong_chain';
    end if;
    if exists (select 1 from public.account_mounts a where a.user_id = new.user_id and a.mount = v_mount) then
      raise exception 'mount_already_owned';
    end if;
    if public.mount_left(v_mount, new.user_id) <= 0 then
      raise exception 'mount_sold_out';
    end if;
  end if;
  return new;
end; $$;
revoke all on function public.guard_mount_quote() from public, anon, authenticated;
drop trigger if exists membership_quotes_mount_supply on public.membership_quotes;
create trigger membership_quotes_mount_supply before insert on public.membership_quotes
  for each row execute function public.guard_mount_quote();

-- Same as the mount_purchases version, with the token warhorses added to the mount branch.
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
  v_mounts jsonb;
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
     or (q.product <> 'gatepass' and q.duration_days <> 0) then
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
  elsif q.product in ('mount_horse','mount_alpha','mount_dash','mount_solana','mount_klever','mount_cronos') then
    insert into public.account_mounts(user_id, mount, payment_tx_hash)
    values (p_user_id, substr(q.product, 7), p_tx_hash)
    on conflict (user_id, mount) do nothing;
    v_mounts := public.account_mounts_for(p_user_id);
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
                            'slots', v_slots, 'mounts', v_mounts,
                            'referral_reward', v_referrer is not null and v_payout is not null);
end; $$;
revoke all on function public.activate_membership_payment(uuid, uuid, text, text, text, text, numeric) from public, anon, authenticated;
grant execute on function public.activate_membership_payment(uuid, uuid, text, text, text, text, numeric) to service_role;
