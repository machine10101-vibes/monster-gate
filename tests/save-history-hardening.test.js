import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { CORS_HEADERS } from '../supabase/functions/_shared/cors.js';
import { DB_TIMEOUT_MS, DbTimeoutError, isDbTimeout, withDbTimeout } from '../supabase/functions/_shared/dbTimeout.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const MIGRATION = '../supabase/migrations/20261208120000_save_history_retention_and_rate_limit.sql';
const MANUAL = '../supabase/manual/2026-12-08_prune_save_history.sql';
const GUARD = '../supabase/migrations/20261205240000_save_guard_talent_rework.sql';

function parseStamp(name) {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})_/.exec(name);
  if (!m) return null;
  const [, ys, ms, ds, hs, mins, ss] = m;
  const y = Number(ys);
  const mo = Number(ms);
  const d = Number(ds);
  const h = Number(hs);
  const min = Number(mins);
  const s = Number(ss);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || min > 59 || s > 59) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d, h, min, s));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  if (dt.getUTCHours() !== h) return null;
  return name.slice(0, 14);
}

test('the retention migration is timestamped after every existing migration', () => {
  const files = readdirSync(new URL('../supabase/migrations', import.meta.url)).filter((f) => f.endsWith('.sql'));
  const stamp = parseStamp('20261208120000_save_history_retention_and_rate_limit.sql');
  assert.ok(stamp, 'YYYYMMDDHHMMSS must be a real datetime (hour 00-23)');
  for (const file of files) {
    if (file === '20261208120000_save_history_retention_and_rate_limit.sql') continue;
    assert.ok(file.slice(0, 14) < stamp, `${file} must sort before the new migration`);
  }
});

test('history retention caps refused copies at 20 per account and 7 days, and keeps recent/checkpoint caps', () => {
  const sql = src(MIGRATION);
  assert.match(sql, /create or replace function public\.prune_hunter_save_history/);
  assert.match(sql, /security definer/);
  assert.match(sql, /grant execute on function public\.prune_hunter_save_history\(uuid\) to service_role/);
  assert.match(sql, /revoke all on function public\.prune_hunter_save_history\(uuid\) from public, anon, authenticated/);
  assert.match(sql, /snapshot_kind = 'recent' and ranked\.rn > 50/);
  assert.match(sql, /snapshot_kind = 'checkpoint' and h\.created_at < now\(\) - interval '30 days'/);
  assert.match(sql, /snapshot_kind = 'rejected' and \(/);
  assert.match(sql, /interval '7 days' or ranked\.rn > 20/);
  assert.match(sql, /after insert on public\.hunter_account_save_history/);
  assert.match(sql, /perform public\.prune_hunter_save_history\(new\.user_id\)/);
  assert.match(sql, /perform public\.prune_hunter_save_history\(old\.user_id\)/);
});

test('refused-save logging is throttled to one stored copy per account per minute', () => {
  const sql = src(MIGRATION);
  assert.match(sql, /snapshot_kind = 'rejected'/);
  assert.match(sql, /clock_timestamp\(\) - interval '1 minute'/);
});

test('account saves faster than 10s are refused with save_rate_limited', () => {
  const sql = src(MIGRATION);
  assert.match(sql, /interval '10 seconds'/);
  assert.match(sql, /'code', 'save_rate_limited'/);
  assert.match(sql, /'rateLimited', true/);
  assert.match(sql, /CLOUD_AUTOSAVE_MS \/ CLOUD_PUSH_MIN_MS = 30s/);
});

test('pg_cron schedules a daily prune, with a notice to run the function by hand if it cannot', () => {
  const sql = src(MIGRATION);
  assert.match(sql, /create extension if not exists pg_cron/);
  assert.match(sql, /cron\.schedule\(\s*'prune-hunter-save-history'/);
  assert.match(sql, /Run select public\.prune_hunter_save_history\(\); daily as service_role/);
});

function sqlBody(text) {
  return text.replace(/--[^\n]*/g, '');
}

test('the migration does not replace the talent-rework save guard and does not vacuum', () => {
  const sql = src(MIGRATION);
  const guard = src(GUARD);
  assert.doesNotMatch(sql, /create or replace function public\.account_progress_regressed/);
  assert.doesNotMatch(sqlBody(sql), /vacuum/i);
  assert.match(sql, /account_progress_regressed\(\)/);
  assert.match(sql, /if public\.account_progress_regressed\(row\.progress, p_progress\)/);
  assert.match(guard, /coalesce\(old_hunt->'skills'->>'v', '1'\) = coalesce\(new_hunt->'skills'->>'v', '1'\)/);
});

test('the one-time DELETE and VACUUM FULL need owner approval and are not in the migration', () => {
  const sql = src(MIGRATION);
  const manual = src(MANUAL);
  assert.doesNotMatch(sqlBody(sql), /vacuum full/i);
  assert.match(sql, /supabase\/manual\/2026-12-08_prune_save_history\.sql/);
  assert.match(manual, /Needs the owner's approval/);
  assert.match(manual, /vacuum full public\.hunter_account_save_history/i);
  assert.match(manual, /delete from public\.hunter_account_save_history/i);
  assert.match(manual, /340–350 MB/);
  assert.match(manual, /ranked\.rn > 20/);
  assert.doesNotMatch(manual, /select public\.prune_hunter_save_history/);
});

test('edge functions cache CORS preflight for a day and bound DB calls at 10s', () => {
  assert.equal(CORS_HEADERS['Access-Control-Max-Age'], '86400');
  assert.equal(DB_TIMEOUT_MS, 10_000);
  for (const file of [
    '../supabase/functions/hunter/index.ts',
    '../supabase/functions/membership/index.ts',
    '../supabase/functions/wallet/index.ts',
    '../supabase/functions/signup/index.ts',
    '../supabase/functions/admin/index.ts',
  ]) {
    const text = src(file);
    assert.match(text, /CORS_HEADERS/, file);
    assert.match(text, /withDbTimeout|timedAdmin/, file);
    assert.match(text, /isDbTimeout/, file);
  }
  assert.match(src('../supabase/functions/hunter/index.ts'), /save_rate_limited/);
  assert.match(src('../supabase/functions/hunter/index.ts'), /429/);
});

test('withDbTimeout rejects hung work and lets a fast call through', async () => {
  const fast = await withDbTimeout(Promise.resolve(7), 50);
  assert.equal(fast, 7);
  await assert.rejects(() => withDbTimeout(new Promise(() => {}), 20), DbTimeoutError);
  assert.equal(isDbTimeout(new DbTimeoutError()), true);
  assert.equal(isDbTimeout(new Error('nope')), false);
});

test('the device-session check is 60s plus focus and visibilitychange', () => {
  const main = src('../src/main.js');
  assert.match(main, /const DEVICE_CHECK_MS = 60000;/);
  assert.doesNotMatch(main, /const DEVICE_CHECK_MS = 4000;/);
  const watch = main.slice(main.indexOf('startDeviceWatch()'), main.indexOf('async watchDevice()'));
  assert.match(watch, /addEventListener\('focus'/);
  assert.match(watch, /addEventListener\('visibilitychange'/);
  assert.match(watch, /removeEventListener\('focus'/);
  assert.match(watch, /removeEventListener\('visibilitychange'/);
});
