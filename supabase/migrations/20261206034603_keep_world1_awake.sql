-- Keep World 1 awake.
--
-- World 1 runs on Render's free plan, which puts the service to sleep after about 15 minutes with no inbound
-- traffic. The next hunter to arrive then waits 30-60 seconds for a cold start: the World 1 link fails or hangs,
-- logout cannot confirm the hunter's spot, and the hunt looks broken. The GitHub Actions ping
-- (.github/workflows/keep-world-awake.yml) was meant to prevent this every 10 minutes, but GitHub only ran it
-- about three times a day (2026-12-03 to 2026-12-06), so World 1 slept for hours at a time.
--
-- pg_cron runs on the database itself and fires on time; pg_net makes the request without blocking. One light
-- GET to /healthz every 5 minutes. A single always-on free service stays within Render's 750 free hours a month.

create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'keep-world1-awake';
end $$;

select cron.schedule(
  'keep-world1-awake',
  '*/5 * * * *',
  $job$select net.http_get(url := 'https://monster-gate-world-1.onrender.com/healthz', timeout_milliseconds := 30000)$job$
);
