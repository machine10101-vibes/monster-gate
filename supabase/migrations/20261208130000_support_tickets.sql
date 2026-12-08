-- In-app Help & Support. Players read their own tickets; every write goes through
-- SECURITY DEFINER functions (service_role) or the support edge function.
-- World 1 player/chat reports use create_report_ticket and land in the same queue.

create table public.support_staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null,
  created_at timestamptz not null default now(),
  constraint support_staff_role_chk check (role in ('agent', 'admin'))
);

comment on table public.support_staff is
  'Help desk roster. No client access. Insert staff by user_id after Brandon approves.';

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  category text not null,
  subject text not null,
  status text not null default 'open',
  priority text not null default 'normal',
  source text not null default 'app',
  reported_user_id uuid,
  client_info jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_player_msg_at timestamptz,
  last_staff_msg_at timestamptz,
  constraint support_tickets_category_chk check (category in (
    'bug', 'account', 'payment', 'gate_pass', 'report_player', 'feedback', 'other'
  )),
  constraint support_tickets_subject_len_chk check (char_length(subject) between 1 and 120),
  constraint support_tickets_status_chk check (status in ('open', 'pending_player', 'resolved', 'closed')),
  constraint support_tickets_priority_chk check (priority in ('low', 'normal', 'high', 'urgent')),
  constraint support_tickets_source_chk check (source in ('app', 'player_report', 'chat_report')),
  constraint support_tickets_client_info_obj_chk check (jsonb_typeof(client_info) = 'object'),
  constraint support_tickets_client_info_size_chk check (octet_length(client_info::text) <= 16384)
);

comment on table public.support_tickets is
  'Help tickets from the app and World 1 player/chat reports. client_info is at most 16 KB.';

comment on column public.support_tickets.source is
  'app = in-game Help & Support. player_report / chat_report = World 1 report tickets.';

comment on column public.support_tickets.reported_user_id is
  'Account reported by a player or chat report. Not a foreign key: World 1 may pass a derived id.';

comment on column public.support_tickets.client_info is
  'version, browser, device, character id/name, world, and optional chat-lines. Max 16 KB.';

create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  author_id uuid,
  is_staff boolean not null default false,
  body text not null,
  created_at timestamptz not null default now(),
  constraint support_messages_body_len_chk check (char_length(body) between 1 and 4000)
);

comment on table public.support_messages is
  'Ticket thread. Body is 1..4000 characters.';

create index support_tickets_user_created_idx on public.support_tickets (user_id, created_at);
create index support_tickets_status_updated_idx on public.support_tickets (status, updated_at);
create index support_tickets_reported_user_idx on public.support_tickets (reported_user_id);
create index support_messages_ticket_created_idx on public.support_messages (ticket_id, created_at);
create index support_messages_author_created_idx on public.support_messages (author_id, created_at);

alter table public.support_staff enable row level security;
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;

revoke all on table public.support_staff from public, anon, authenticated;
grant select, insert, update, delete on table public.support_staff to service_role;

revoke all on table public.support_tickets from public, anon, authenticated;
grant select on table public.support_tickets to authenticated;
grant select, insert, update, delete on table public.support_tickets to service_role;

revoke all on table public.support_messages from public, anon, authenticated;
grant select on table public.support_messages to authenticated;
grant select, insert, update, delete on table public.support_messages to service_role;

create policy support_tickets_select_own
  on public.support_tickets
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy support_messages_select_own
  on public.support_messages
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.support_tickets t
      where t.id = ticket_id
        and t.user_id = (select auth.uid())
    )
  );

create or replace function public.support_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists support_tickets_touch_updated_at on public.support_tickets;
create trigger support_tickets_touch_updated_at
  before update on public.support_tickets
  for each row
  execute procedure public.support_touch_updated_at();

create or replace function public.is_support_staff(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.support_staff s where s.user_id = uid
  );
$$;

comment on function public.is_support_staff(uuid) is
  'True when uid is in support_staff. Service role only.';

revoke all on function public.is_support_staff(uuid) from public, anon, authenticated;
grant execute on function public.is_support_staff(uuid) to service_role;

-- Truncate chat-lines (20 x 300 chars) rather than reject. Null means still over 16 KB.
create or replace function public.support_sanitize_context(p_context jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v jsonb;
  v_lines jsonb;
  v_out jsonb := '[]'::jsonb;
  i integer;
  n integer;
begin
  if p_context is null or jsonb_typeof(p_context) is distinct from 'object' then
    return '{}'::jsonb;
  end if;
  v := p_context;
  v_lines := coalesce(v->'chat-lines', v->'chat_lines', v->'chatLines');
  if jsonb_typeof(v_lines) = 'array' then
    n := least(jsonb_array_length(v_lines), 20);
    if n > 0 then
      for i in 0 .. n - 1 loop
        v_out := v_out || jsonb_build_array(left(btrim(coalesce(v_lines->>i, '')), 300));
      end loop;
    end if;
    v := (v - 'chat_lines'::text - 'chatLines'::text - 'chat-lines'::text)
      || jsonb_build_object('chat-lines', v_out);
  end if;
  if octet_length(v::text) > 16384 then
    return null;
  end if;
  return v;
end;
$$;

revoke all on function public.support_sanitize_context(jsonb) from public, anon, authenticated;
grant execute on function public.support_sanitize_context(jsonb) to service_role;

create or replace function public.support_rate_limit_error(p_user_id uuid, p_new_ticket boolean)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_n integer;
begin
  if p_user_id is null then
    return 'invalid';
  end if;
  if p_new_ticket then
    select count(*) into v_n
    from public.support_tickets
    where user_id = p_user_id
      and created_at > now() - interval '24 hours';
    if v_n >= 5 then
      return 'rate_limited';
    end if;
    select count(*) into v_n
    from public.support_tickets
    where user_id = p_user_id
      and status in ('open', 'pending_player');
    if v_n >= 3 then
      return 'too_many_open';
    end if;
  end if;
  select count(*) into v_n
  from public.support_messages
  where author_id = p_user_id
    and created_at > now() - interval '1 hour';
  if v_n >= 30 then
    return 'too_many_messages';
  end if;
  return null;
end;
$$;

revoke all on function public.support_rate_limit_error(uuid, boolean) from public, anon, authenticated;
grant execute on function public.support_rate_limit_error(uuid, boolean) to service_role;

create or replace function public.support_insert_ticket(
  p_user_id uuid,
  p_category text,
  p_subject text,
  p_body text,
  p_client_info jsonb,
  p_source text,
  p_reported_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_subject text := btrim(coalesce(p_subject, ''));
  v_body text := btrim(coalesce(p_body, ''));
  v_info jsonb;
  v_reason text;
  v_id uuid;
  v_msg uuid;
begin
  if p_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if p_category is null or p_category not in (
    'bug', 'account', 'payment', 'gate_pass', 'report_player', 'feedback', 'other'
  ) then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if p_source is null or p_source not in ('app', 'player_report', 'chat_report') then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if char_length(v_subject) < 1 or char_length(v_subject) > 120 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if char_length(v_body) < 1 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if char_length(v_body) > 4000 then
    return jsonb_build_object('ok', false, 'error', 'too_large');
  end if;
  v_info := public.support_sanitize_context(p_client_info);
  if v_info is null then
    return jsonb_build_object('ok', false, 'error', 'too_large');
  end if;
  perform pg_advisory_xact_lock(hashtext('mg-support:' || p_user_id::text));
  v_reason := public.support_rate_limit_error(p_user_id, true);
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'error', v_reason);
  end if;
  insert into public.support_tickets (
    user_id, category, subject, status, priority, source, reported_user_id, client_info,
    last_player_msg_at
  )
  values (
    p_user_id, p_category, v_subject, 'open', 'normal', p_source, p_reported_user_id, v_info,
    now()
  )
  returning id into v_id;
  insert into public.support_messages (ticket_id, author_id, is_staff, body)
  values (v_id, p_user_id, false, v_body)
  returning id into v_msg;
  return jsonb_build_object('ok', true, 'ticket_id', v_id, 'message_id', v_msg);
end;
$$;

revoke all on function public.support_insert_ticket(uuid, text, text, text, jsonb, text, uuid)
  from public, anon, authenticated;
grant execute on function public.support_insert_ticket(uuid, text, text, text, jsonb, text, uuid)
  to service_role;

create or replace function public.create_support_ticket(
  p_user_id uuid,
  p_category text,
  p_subject text,
  p_body text,
  p_client_info jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return public.support_insert_ticket(
    p_user_id, p_category, p_subject, p_body, p_client_info, 'app', null
  );
end;
$$;

revoke all on function public.create_support_ticket(uuid, text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.create_support_ticket(uuid, text, text, text, jsonb)
  to service_role;

create or replace function public.create_report_ticket(
  p_reporter uuid,
  p_reported uuid,
  p_source text,
  p_subject text,
  p_body text,
  p_context jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_body text := btrim(coalesce(p_body, ''));
begin
  if p_source is null or p_source not in ('player_report', 'chat_report') then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if char_length(v_body) > 4000 then
    return jsonb_build_object('ok', false, 'error', 'too_large');
  end if;
  return public.support_insert_ticket(
    p_reporter,
    'report_player',
    p_subject,
    v_body,
    p_context,
    p_source,
    p_reported
  );
end;
$$;

comment on function public.create_report_ticket(uuid, uuid, text, text, text, jsonb) is
  'World 1 service-role reports. Same per-user rate limits as app tickets. Truncates chat-lines; p_body max 4000 chars; p_context max 16 KB.';

revoke all on function public.create_report_ticket(uuid, uuid, text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.create_report_ticket(uuid, uuid, text, text, text, jsonb)
  to service_role;

create or replace function public.reply_support_ticket(
  p_user_id uuid,
  p_ticket_id uuid,
  p_body text,
  p_is_staff boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_body text := btrim(coalesce(p_body, ''));
  v_reason text;
  v_ticket public.support_tickets%rowtype;
  v_msg uuid;
begin
  if p_user_id is null or p_ticket_id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if char_length(v_body) < 1 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if char_length(v_body) > 4000 then
    return jsonb_build_object('ok', false, 'error', 'too_large');
  end if;
  if p_is_staff and not public.is_support_staff(p_user_id) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  perform pg_advisory_xact_lock(hashtext('mg-support:' || p_user_id::text));
  v_reason := public.support_rate_limit_error(p_user_id, false);
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'error', v_reason);
  end if;
  select * into v_ticket from public.support_tickets where id = p_ticket_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if not p_is_staff then
    if v_ticket.user_id is distinct from p_user_id then
      return jsonb_build_object('ok', false, 'error', 'not_found');
    end if;
    if v_ticket.status = 'closed' then
      return jsonb_build_object('ok', false, 'error', 'closed');
    end if;
  end if;
  insert into public.support_messages (ticket_id, author_id, is_staff, body)
  values (p_ticket_id, p_user_id, coalesce(p_is_staff, false), v_body)
  returning id into v_msg;
  if p_is_staff then
    update public.support_tickets
    set last_staff_msg_at = now()
    where id = p_ticket_id;
  elsif v_ticket.status in ('resolved', 'pending_player') then
    update public.support_tickets
    set last_player_msg_at = now(), status = 'open'
    where id = p_ticket_id;
  else
    update public.support_tickets
    set last_player_msg_at = now()
    where id = p_ticket_id;
  end if;
  return jsonb_build_object('ok', true, 'message_id', v_msg);
end;
$$;

revoke all on function public.reply_support_ticket(uuid, uuid, text, boolean)
  from public, anon, authenticated;
grant execute on function public.reply_support_ticket(uuid, uuid, text, boolean)
  to service_role;

create or replace function public.close_support_ticket(p_user_id uuid, p_ticket_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ticket public.support_tickets%rowtype;
begin
  if p_user_id is null or p_ticket_id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  select * into v_ticket from public.support_tickets where id = p_ticket_id for update;
  if not found or v_ticket.user_id is distinct from p_user_id then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if v_ticket.status is distinct from 'closed' then
    update public.support_tickets set status = 'closed' where id = p_ticket_id;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.close_support_ticket(uuid, uuid) from public, anon, authenticated;
grant execute on function public.close_support_ticket(uuid, uuid) to service_role;

create or replace function public.staff_set_support_status(
  p_staff_id uuid,
  p_ticket_id uuid,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_support_staff(p_staff_id) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  if p_status is null or p_status not in ('open', 'pending_player', 'resolved', 'closed') then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  update public.support_tickets set status = p_status where id = p_ticket_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.staff_set_support_status(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.staff_set_support_status(uuid, uuid, text)
  to service_role;

create or replace function public.staff_set_support_priority(
  p_staff_id uuid,
  p_ticket_id uuid,
  p_priority text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_support_staff(p_staff_id) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  if p_priority is null or p_priority not in ('low', 'normal', 'high', 'urgent') then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  update public.support_tickets set priority = p_priority where id = p_ticket_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.staff_set_support_priority(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.staff_set_support_priority(uuid, uuid, text)
  to service_role;

create or replace function public.staff_list_support_tickets(
  p_staff_id uuid,
  p_status text,
  p_category text,
  p_search text,
  p_limit integer,
  p_offset integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 50), 100));
  v_offset integer := greatest(0, least(coalesce(p_offset, 0), 100000));
  v_search text := btrim(coalesce(p_search, ''));
  v_like text;
  v_total integer;
  v_rows jsonb;
begin
  if not public.is_support_staff(p_staff_id) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  if p_status is not null and p_status <> ''
     and p_status not in ('open', 'pending_player', 'resolved', 'closed') then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if p_category is not null and p_category <> ''
     and p_category not in (
       'bug', 'account', 'payment', 'gate_pass', 'report_player', 'feedback', 'other'
     ) then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if char_length(v_search) > 64 then
    v_search := left(v_search, 64);
  end if;
  if v_search <> '' then
    v_like := '%' || replace(replace(replace(v_search, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  end if;
  with filtered as (
    select
      t.id,
      t.user_id,
      t.category,
      t.subject,
      t.status,
      t.priority,
      t.source,
      t.reported_user_id,
      t.created_at,
      t.updated_at,
      t.last_player_msg_at,
      t.last_staff_msg_at,
      u.email as player_email,
      (
        select string_agg(distinct btrim(c->>'name'), ', ')
        from public.hunter_accounts h
        cross join lateral jsonb_array_elements(coalesce(h.progress->'roster'->'chars', '[]'::jsonb)) c
        where h.user_id = t.user_id and coalesce(c->>'name', '') <> ''
      ) as hunter_name,
      coalesce(t.last_player_msg_at, t.created_at) as wait_at
    from public.support_tickets t
    left join auth.users u on u.id = t.user_id
    where (p_status is null or p_status = '' or t.status = p_status)
      and (p_category is null or p_category = '' or t.category = p_category)
      and (
        v_like is null
        or t.subject ilike v_like escape '\'
        or coalesce(u.email, '') ilike v_like escape '\'
        or exists (
          select 1
          from public.hunter_accounts h
          cross join lateral jsonb_array_elements(coalesce(h.progress->'roster'->'chars', '[]'::jsonb)) c
          where h.user_id = t.user_id
            and coalesce(c->>'name', '') ilike v_like escape '\'
        )
        or exists (
          select 1 from public.characters ch
          where ch.user_id = t.user_id and ch.name ilike v_like escape '\'
        )
      )
  )
  select
    (select count(*) from filtered),
    coalesce(
      (
        select jsonb_agg(to_jsonb(p) - 'wait_at' order by p.wait_at)
        from (
          select * from filtered order by wait_at asc limit v_limit offset v_offset
        ) p
      ),
      '[]'::jsonb
    )
  into v_total, v_rows;
  return jsonb_build_object('ok', true, 'tickets', coalesce(v_rows, '[]'::jsonb), 'total', v_total);
end;
$$;

revoke all on function public.staff_list_support_tickets(uuid, text, text, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.staff_list_support_tickets(uuid, text, text, text, integer, integer)
  to service_role;

create or replace function public.staff_get_support_ticket(p_staff_id uuid, p_ticket_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ticket jsonb;
  v_messages jsonb;
  v_user uuid;
  v_reported uuid;
  v_email text;
  v_name text;
  v_expires timestamptz;
  v_reported_email text;
  v_reported_name text;
begin
  if not public.is_support_staff(p_staff_id) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  select to_jsonb(t) into v_ticket from public.support_tickets t where t.id = p_ticket_id;
  if v_ticket is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  v_user := (v_ticket->>'user_id')::uuid;
  v_reported := (v_ticket->>'reported_user_id')::uuid;
  select coalesce(jsonb_agg(to_jsonb(m) order by m.created_at), '[]'::jsonb)
  into v_messages
  from public.support_messages m
  where m.ticket_id = p_ticket_id;
  if v_user is not null then
    select u.email into v_email from auth.users u where u.id = v_user;
    select m.expires_at into v_expires from public.memberships m where m.user_id = v_user;
    select string_agg(distinct btrim(c->>'name'), ', ')
    into v_name
    from public.hunter_accounts h
    cross join lateral jsonb_array_elements(coalesce(h.progress->'roster'->'chars', '[]'::jsonb)) c
    where h.user_id = v_user and coalesce(c->>'name', '') <> '';
    if v_name is null then
      select string_agg(distinct ch.name, ', ') into v_name
      from public.characters ch
      where ch.user_id = v_user;
    end if;
  end if;
  if v_reported is not null then
    select u.email into v_reported_email from auth.users u where u.id = v_reported;
    select string_agg(distinct btrim(c->>'name'), ', ')
    into v_reported_name
    from public.hunter_accounts h
    cross join lateral jsonb_array_elements(coalesce(h.progress->'roster'->'chars', '[]'::jsonb)) c
    where h.user_id = v_reported and coalesce(c->>'name', '') <> '';
  end if;
  return jsonb_build_object(
    'ok', true,
    'ticket', v_ticket,
    'messages', coalesce(v_messages, '[]'::jsonb),
    'player_email', v_email,
    'hunter_name', v_name,
    'membership_expires_at', v_expires,
    'reported_email', v_reported_email,
    'reported_hunter_name', v_reported_name
  );
end;
$$;

revoke all on function public.staff_get_support_ticket(uuid, uuid) from public, anon, authenticated;
grant execute on function public.staff_get_support_ticket(uuid, uuid) to service_role;
