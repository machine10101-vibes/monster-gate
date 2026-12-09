-- Character slots now cost $5 each (were $3). New slot quotes are made at 5.00 by the membership function;
-- 3.00 stays allowed so quotes and payments made before the change remain valid.
alter table public.membership_quotes drop constraint if exists membership_quotes_term_price_check;
alter table public.membership_quotes add constraint membership_quotes_term_price_check check (
  (product = 'gatepass' and ((duration_days = 30 and usd_amount = 5.00)
                          or (duration_days = 180 and usd_amount = 27.00)
                          or (duration_days = 365 and usd_amount = 48.00)))
  or (product = 'slot' and duration_days = 0 and usd_amount in (3.00, 5.00)));
