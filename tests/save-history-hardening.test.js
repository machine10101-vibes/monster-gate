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

test('the retention migration is timestamped after every earlier migration', () => {
  const files = readdirSync(new URL('../supabase/migrations', import.meta.url)).filter((f) => f.endsWith('.sql'));
  const name = '20261208120000_save_history_retention_and_rate_limit.sql';
  const stamp = parseStamp(name);
  assert.ok(stamp, 'YYYYMMDDHHMMSS must be a real datetime (hour 00-23)');
  assert.ok(files.includes(name));
  for (const file of files) {
    if (file === name) continue;
    const other = file.slice(0, 14);
    if (other > stamp) continue; // later files such as 20261208130000_support_tickets.sql
    assert.ok(other < stamp, `${file} must sort before the retention migration`);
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

function functionBody(sql, name) {
  const start = sql.indexOf(`create or replace function public.${name}`);
  assert.ok(start >= 0, name);
  const end = sql.indexOf('$function$;', start);
  return sql.slice(start, end);
}

test('refused-save logging is throttled to one stored copy per account per minute', () => {
  const sql = src(MIGRATION);
  assert.match(sql, /snapshot_kind = 'rejected'/);
  assert.match(sql, /clock_timestamp\(\) - interval '1 minute'/);
});

test('history copies throttle recent rows to one per ~10s; the hunt write is never refused', () => {
  const sql = src(MIGRATION);
  const archive = functionBody(sql, 'archive_account_hunt_before_update');
  const save = functionBody(sql, 'save_account_hunt');
  assert.match(archive, /snapshot_kind = 'recent'/);
  assert.match(archive, /clock_timestamp\(\) - interval '10 seconds'/);
  assert.match(archive, /store := false/);
  assert.match(archive, /kind := 'checkpoint'/);
  assert.doesNotMatch(save, /save_rate_limited/);
  assert.doesNotMatch(save, /rateLimited/);
  assert.doesNotMatch(save, /updated_at > clock_timestamp\(\) - interval '10 seconds'/);
  assert.match(save, /if public\.account_progress_regressed\(row\.progress, p_progress\)/);
  assert.match(save, /update public\.hunter_accounts/);
});

/** Mirrors save_account_hunt after this change: a passing save always writes. */
function applyAccountHunt(row, incoming, now) {
  if (incoming.savedAt < row.savedAt) return { ok: false, row, reason: 'stale' };
  if (incoming.regressed) return { ok: false, row, reason: 'protected' };
  return {
    ok: true,
    row: {
      ...row,
      savedAt: incoming.savedAt,
      gold: incoming.gold,
      revision: row.revision + 1,
      updatedAt: now,
    },
  };
}

test('two saves 1s apart are both applied', () => {
  const first = applyAccountHunt(
    { savedAt: 1000, gold: 1, revision: 1, updatedAt: 0 },
    { savedAt: 5000, gold: 10 },
    10_000,
  );
  assert.equal(first.ok, true);
  const second = applyAccountHunt(first.row, { savedAt: 5001, gold: 11 }, 11_000);
  assert.equal(second.ok, true);
  assert.equal(second.row.gold, 11);
  assert.equal(second.row.revision, 3);
  assert.equal(second.row.updatedAt - first.row.updatedAt, 1000);
});

test('a final save right after autosave is applied (MG-SYS-13/14 keepalive / zone change)', () => {
  const autosave = applyAccountHunt(
    { savedAt: 1, gold: 20, revision: 4, updatedAt: 0 },
    { savedAt: 30_000, gold: 21 },
    30_000,
  );
  const final = applyAccountHunt(autosave.row, { savedAt: 30_050, gold: 22 }, 30_050);
  assert.equal(autosave.ok, true);
  assert.equal(final.ok, true);
  assert.equal(final.row.gold, 22);
  assert.equal(final.row.revision, 6);
  const main = src('../src/main.js');
  assert.match(main, /const wait = force \? 0 : Math\.max\(0, CLOUD_PUSH_MIN_MS/);
  assert.match(main, /addEventListener\('pagehide'[\s\S]{0,180}this\.checkpointTabClose\(\)/);
  assert.match(main, /scheduleAccountSave\(\{ force: true, keepalive: true \}\)/);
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
  assert.doesNotMatch(src('../supabase/functions/hunter/index.ts'), /save_rate_limited/);
  assert.doesNotMatch(src('../supabase/functions/hunter/index.ts'), /429/);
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
