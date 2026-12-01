-- The guild master's balance overrides: monster stats, gear stats and drop chances, edited in the guild ledger.
-- One row (id = 1) holds the whole override document (see supabase/functions/_shared/statBounds.js for its shape
-- and limits). The game and the World 1 server read it; only the admin function (service role) writes it.
create table if not exists public.stat_overrides (
  id integer primary key check (id = 1),
  data jsonb not null default '{}'::jsonb,
  version bigint not null default 0,
  updated_at timestamptz not null default now(),
  updated_by text
);
insert into public.stat_overrides (id) values (1) on conflict (id) do nothing;

-- Who changed what, newest last.
create table if not exists public.stat_override_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  by_email text not null,
  version bigint not null,
  changes jsonb not null default '[]'::jsonb
);

alter table public.stat_overrides enable row level security;
alter table public.stat_override_log enable row level security;

drop policy if exists stat_overrides_read on public.stat_overrides;
create policy stat_overrides_read on public.stat_overrides for select to anon, authenticated using (true);

revoke all on public.stat_overrides from anon, authenticated;
grant select on public.stat_overrides to anon, authenticated;
grant all on public.stat_overrides to service_role;

revoke all on public.stat_override_log from anon, authenticated;
grant all on public.stat_override_log to service_role;
grant usage, select on sequence public.stat_override_log_id_seq to service_role;
