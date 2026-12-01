-- Hunter display names on friend rows, and the service-role grants the World 1 server needs.
-- The friendships table itself comes from 20261115074240_friendships.sql.
alter table public.friendships
  add column if not exists requester_name text not null default 'Hunter',
  add column if not exists target_name text not null default 'Hunter';

grant select, insert, update, delete on public.friendships to service_role;
grant select on public.friendships to authenticated;
grant select on public.characters to service_role;
