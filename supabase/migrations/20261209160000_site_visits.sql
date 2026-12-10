-- Web traffic for the admin Traffic tab. One row per page load, written by the track
-- edge function (service_role). No IP address and no account id are kept: the visitor
-- id is a random id the browser keeps in localStorage, the session id lasts 30 idle minutes.

create table public.site_visits (
  id bigserial primary key,
  visitor_id uuid not null,
  session_id uuid not null,
  path text not null,
  referrer_host text,
  utm_source text,
  device text not null default 'Desktop',
  browser text not null default 'Other',
  os text not null default 'Other',
  lang text,
  screen_w int,
  is_new_visitor boolean not null default false,
  new_session boolean not null default false,
  created_at timestamptz not null default now(),
  constraint site_visits_path_len_chk check (char_length(path) <= 40),
  constraint site_visits_ref_len_chk check (referrer_host is null or char_length(referrer_host) <= 120),
  constraint site_visits_utm_len_chk check (utm_source is null or char_length(utm_source) <= 60),
  constraint site_visits_text_len_chk check (
    char_length(device) <= 20 and char_length(browser) <= 30 and char_length(os) <= 20
    and (lang is null or char_length(lang) <= 16)
  )
);

comment on table public.site_visits is
  'Page loads for the admin Traffic tab. Written by the track edge function only. No IPs.';

create index site_visits_created_at_idx on public.site_visits (created_at desc);
create index site_visits_visitor_idx on public.site_visits (visitor_id, created_at);

alter table public.site_visits enable row level security;
revoke all on public.site_visits from anon, authenticated;
revoke all on sequence public.site_visits_id_seq from anon, authenticated;

-- One JSON summary for the last p_days days (1 to 365), in UTC days.
create or replace function public.site_analytics(p_days int default 30)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with params as (
    select greatest(1, least(coalesce(p_days, 30), 365)) as days
  ),
  bounds as (
    select (date_trunc('day', now() at time zone 'utc') - make_interval(days => days - 1)) at time zone 'utc' as since,
           days
    from params
  ),
  w as (
    select v.* from public.site_visits v, bounds b where v.created_at >= b.since
  ),
  visitors as (
    select visitor_id, bool_or(is_new_visitor) as is_new, count(distinct session_id) as sessions
    from w group by visitor_id
  ),
  sessions as (
    select session_id, count(*) as views from w group by session_id
  ),
  days as (
    select generate_series(
      (select since from bounds) at time zone 'utc',
      date_trunc('day', now() at time zone 'utc'),
      interval '1 day'
    )::date as day
  ),
  day_visitors as (
    select (created_at at time zone 'utc')::date as day, visitor_id, bool_or(is_new_visitor) as is_new
    from w group by 1, 2
  ),
  day_views as (
    select (created_at at time zone 'utc')::date as day, count(*) as views, count(distinct session_id) as visits
    from w group by 1
  ),
  day_split as (
    select day, count(*) filter (where is_new) as new_visitors, count(*) filter (where not is_new) as returning_visitors
    from day_visitors group by day
  ),
  daily as (
    select d.day, coalesce(v.views, 0) as views, coalesce(v.visits, 0) as visits,
      coalesce(s.new_visitors, 0) as new_visitors, coalesce(s.returning_visitors, 0) as returning_visitors
    from days d
    left join day_views v on v.day = d.day
    left join day_split s on s.day = d.day
  ),
  top as (
    select 'pages' as k, path as label, count(*) as views, count(distinct visitor_id) as visitors from w group by path
    union all
    select 'referrers', coalesce(referrer_host, 'Direct'), count(*), count(distinct visitor_id) from w where new_session group by 2
    union all
    select 'campaigns', utm_source, count(*), count(distinct visitor_id) from w where new_session and utm_source is not null group by 2
    union all
    select 'devices', device, count(*), count(distinct visitor_id) from w group by device
    union all
    select 'browsers', browser, count(*), count(distinct visitor_id) from w group by browser
    union all
    select 'systems', os, count(*), count(distinct visitor_id) from w group by os
    union all
    select 'languages', coalesce(lang, 'unknown'), count(*), count(distinct visitor_id) from w group by 2
  ),
  ranked as (
    select k, label, views, visitors, row_number() over (partition by k order by visitors desc, views desc, label) as rn
    from top
  )
  select jsonb_build_object(
    'days', (select days from bounds),
    'since', (select since from bounds),
    'generatedAt', now(),
    'totals', jsonb_build_object(
      'pageViews', (select count(*) from w),
      'visits', (select count(*) from sessions),
      'visitors', (select count(*) from visitors),
      'newVisitors', (select count(*) from visitors where is_new),
      'returningVisitors', (select count(*) from visitors where not is_new),
      'revisits', (select count(*) from w where new_session and not is_new_visitor),
      'bouncedVisits', (select count(*) from sessions where views = 1),
      'activeNow', (select count(distinct visitor_id) from public.site_visits where created_at >= now() - interval '5 minutes'),
      'allTimeVisitors', (select count(distinct visitor_id) from public.site_visits)
    ),
    'daily', coalesce((select jsonb_agg(jsonb_build_object(
      'day', day, 'views', views, 'visits', visits, 'newVisitors', new_visitors, 'returningVisitors', returning_visitors
    ) order by day) from daily), '[]'::jsonb),
    'top', coalesce((select jsonb_object_agg(k, rows) from (
      select k, jsonb_agg(jsonb_build_object('label', label, 'views', views, 'visitors', visitors) order by rn) as rows
      from ranked where rn <= 10 group by k
    ) t), '{}'::jsonb),
    'recent', coalesce((select jsonb_agg(r order by r.seen desc) from (
      select created_at as seen, path, coalesce(referrer_host, '') as referrer, device, browser, os,
             coalesce(lang, '') as lang, is_new_visitor as "newVisitor", new_session as "newSession",
             left(visitor_id::text, 8) as visitor
      from public.site_visits order by created_at desc limit 50
    ) r), '[]'::jsonb)
  );
$$;

revoke all on function public.site_analytics(int) from public, anon, authenticated;
grant execute on function public.site_analytics(int) to service_role;
