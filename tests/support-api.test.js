import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import {
  BODY_MAX,
  CHAT_LINE_MAX_CHARS,
  CHAT_LINES_MAX,
  CLIENT_INFO_MAX_BYTES,
  MESSAGES_PER_HOUR,
  OPEN_TICKETS_MAX,
  SUBJECT_MAX,
  TICKETS_PER_DAY,
  chatLinesFrom,
  clampLimit,
  pickClientInfo,
  sanitizeContext,
  validBody,
  validCategory,
  validReportSource,
  validSubject,
} from '../supabase/functions/_shared/support.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const sql = src('../supabase/migrations/20261208130000_support_tickets.sql');
const fn = src('../supabase/functions/support/index.ts');
const docs = src('../docs/support-api.md');
const workflow = src('../.github/workflows/deploy-support.yml');
const config = src('../supabase/config.toml');

test('chat-lines are truncated to 20 lines of 300 chars instead of rejected', () => {
  const lines = Array.from({ length: 25 }, (_, i) => `${'x'.repeat(400)}-${i}`);
  const out = sanitizeContext({ world: 'world1', 'chat-lines': lines, extra: 'keep' });
  assert.ok(out);
  assert.equal(out.world, 'world1');
  assert.equal(out.extra, 'keep');
  assert.equal(out['chat-lines'].length, CHAT_LINES_MAX);
  assert.equal(out['chat-lines'][0].length, CHAT_LINE_MAX_CHARS);
  assert.equal(chatLinesFrom({ chat_lines: ['a'] }).length, 1);
  const aliased = sanitizeContext({ chat_lines: [' hello ', 'b'] });
  assert.deepEqual(aliased['chat-lines'], ['hello', 'b']);
  assert.equal(aliased.chat_lines, undefined);
  const camel = sanitizeContext({ chatLines: ['one'] });
  assert.deepEqual(camel['chat-lines'], ['one']);
});

test('client_info and p_context over 16 KB are rejected after chat-line truncation', () => {
  const huge = { pad: 'n'.repeat(CLIENT_INFO_MAX_BYTES) };
  assert.equal(sanitizeContext(huge), null);
  const ok = sanitizeContext({ version: 'deadbee', browser: 'Chrome' });
  assert.equal(ok.version, 'deadbee');
  const picked = pickClientInfo({
    version: '  abc  ',
    character_id: 'char-1',
    characterName: 'Bram',
    junk: 'drop me',
    'chat-lines': ['nope'],
  });
  assert.equal(picked.version, 'abc');
  assert.equal(picked.characterId, 'char-1');
  assert.equal(picked.characterName, 'Bram');
  assert.equal(picked.junk, undefined);
});

test('subject and body length rules match the SQL caps', () => {
  assert.equal(validSubject('ok'), true);
  assert.equal(validSubject('x'.repeat(SUBJECT_MAX)), true);
  assert.equal(validSubject('x'.repeat(SUBJECT_MAX + 1)), false);
  assert.equal(validSubject('  '), false);
  assert.equal(validBody('hello'), true);
  assert.equal(validBody('x'.repeat(BODY_MAX)), true);
  assert.equal(validBody('x'.repeat(BODY_MAX + 1)), false);
  assert.equal(validCategory('gate_pass'), true);
  assert.equal(validCategory('nope'), false);
  assert.equal(validReportSource('chat_report'), true);
  assert.equal(validReportSource('app'), false);
  assert.equal(clampLimit(999), 100);
  assert.equal(clampLimit(-3), 1);
});

test('the support migration runs after the save-history migration and has the required tables', () => {
  const names = readdirSync(new URL('../supabase/migrations', import.meta.url))
    .filter((name) => name.endsWith('.sql'))
    .sort();
  assert.ok(names.includes('20261208130000_support_tickets.sql'));
  assert.ok(names.indexOf('20261208130000_support_tickets.sql') > names.indexOf('20261208120000_save_history_retention_and_rate_limit.sql'));
  assert.ok(!names.includes('20261208120000_support_tickets.sql'));
  assert.match(sql, /create table public\.support_staff/);
  assert.match(sql, /role in \('agent', 'admin'\)/);
  assert.match(sql, /create table public\.support_tickets/);
  assert.match(sql, /create table public\.support_messages/);
  assert.match(sql, /source text not null default 'app'/);
  assert.match(sql, /source in \('app', 'player_report', 'chat_report'\)/);
  assert.match(sql, /reported_user_id uuid/);
  assert.match(sql, /support_tickets_user_created_idx on public\.support_tickets \(user_id, created_at\)/);
  assert.match(sql, /support_tickets_status_updated_idx on public\.support_tickets \(status, updated_at\)/);
});

test('RLS is on, players can select only their own rows, and writes are service-role functions', () => {
  assert.match(sql, /alter table public\.support_staff enable row level security/);
  assert.match(sql, /alter table public\.support_tickets enable row level security/);
  assert.match(sql, /alter table public\.support_messages enable row level security/);
  assert.match(sql, /revoke all on table public\.support_staff from public, anon, authenticated/);
  assert.match(sql, /grant select on table public\.support_tickets to authenticated/);
  assert.match(sql, /using \(\(select auth\.uid\(\)\) = user_id\)/);
  assert.match(sql, /t\.user_id = \(select auth\.uid\(\)\)/);
  assert.doesNotMatch(sql, /create policy support_tickets_insert/);
  assert.doesNotMatch(sql, /create policy support_messages_insert/);
  for (const name of [
    'is_support_staff',
    'create_support_ticket',
    'create_report_ticket',
    'reply_support_ticket',
    'close_support_ticket',
    'staff_set_support_status',
    'staff_set_support_priority',
  ]) {
    assert.match(sql, new RegExp(`revoke all on function public\\.${name}`));
    assert.match(sql, new RegExp(`grant execute on function public\\.${name}`));
    assert.match(sql, new RegExp(`grant execute on function public\\.${name}[\\s\\S]*?to service_role`));
  }
  assert.match(sql, /create or replace function public\.is_support_staff\(uid uuid\)/);
  assert.match(sql, /security definer\nset search_path = ''/);
});

test('SQL enforces body, context, chat-line, and rate-limit caps', () => {
  assert.match(sql, /constraint support_messages_body_len_chk check \(char_length\(body\) between 1 and 4000\)/);
  assert.match(sql, /octet_length\(client_info::text\) <= 16384/);
  assert.match(sql, /char_length\(v_body\) > 4000/);
  assert.match(sql, /least\(jsonb_array_length\(v_lines\), 20\)/);
  assert.match(sql, /left\(btrim\(coalesce\(v_lines->>i, ''\)\), 300\)/);
  assert.match(sql, /if octet_length\(v::text\) > 16384 then/);
  assert.match(sql, /create or replace function public\.create_report_ticket\(\s*p_reporter uuid,\s*p_reported uuid,\s*p_source text,\s*p_subject text,\s*p_body text,\s*p_context jsonb/);
  assert.match(sql, /p_source not in \('player_report', 'chat_report'\)/);
  assert.match(sql, /if v_n >= 5 then/);
  assert.match(sql, /status in \('open', 'pending_player'\)/);
  assert.match(sql, /if v_n >= 3 then/);
  assert.match(sql, /created_at > now\(\) - interval '1 hour'/);
  assert.match(sql, /if v_n >= 30 then/);
  assert.equal(TICKETS_PER_DAY, 5);
  assert.equal(OPEN_TICKETS_MAX, 3);
  assert.equal(MESSAGES_PER_HOUR, 30);
  assert.equal(CLIENT_INFO_MAX_BYTES, 16384);
});

test('the support edge function follows membership CORS and JWT auth, with player and staff ops', () => {
  assert.match(fn, /auth: \["publishable"\]/);
  assert.match(fn, /Access-Control-Allow-Origin": "\*"/);
  assert.match(fn, /authorization, x-client-info, apikey, content-type/);
  assert.match(fn, /Access-Control-Allow-Methods": "POST, OPTIONS"/);
  assert.match(fn, /\/auth\/v1\/user/);
  for (const op of [
    'create', 'list', 'get', 'reply', 'close',
    'staff_list', 'staff_get', 'staff_reply', 'staff_set_status', 'staff_set_priority',
  ]) {
    assert.match(fn, new RegExp(`case "${op}":`));
  }
  assert.match(fn, /rpc\("is_support_staff", \{ uid: id \}\)/);
  assert.match(fn, /create_support_ticket/);
  assert.match(fn, /reply_support_ticket/);
  assert.match(fn, /p_is_staff: true/);
  assert.match(fn, /staff_list_support_tickets/);
  assert.match(fn, /staff_get_support_ticket/);
  assert.match(fn, /playerEmail/);
  assert.match(fn, /hunterName/);
  assert.match(fn, /membershipExpiresAt/);
  assert.match(config, /\[functions\.support\]/);
  assert.match(config, /entrypoint = "\.\/functions\/support\/index\.ts"/);
  assert.match(config, /verify_jwt = false/);
});

test('the deploy workflow pins the Supabase CLI and only targets the Monster Gate project', () => {
  assert.match(workflow, /version: 2\.122\.1/);
  assert.match(workflow, /supabase\/setup-cli@v3/);
  assert.match(workflow, /workflow_dispatch/);
  assert.match(workflow, /xkytkzspqyqjpjsuscbb/);
  assert.match(workflow, /supabase functions deploy support --project-ref xkytkzspqyqjpjsuscbb/);
  assert.doesNotMatch(workflow, /wyvhnchwxzviztthoagi/);
  assert.doesNotMatch(sql, /wyvhnchwxzviztthoagi/);
  assert.doesNotMatch(fn, /wyvhnchwxzviztthoagi/);
  assert.doesNotMatch(docs, /wyvhnchwxzviztthoagi/);
});

test('the API doc covers every op, error codes, and the size caps for the UI adapter', () => {
  for (const op of [
    'create', 'list', 'get', 'reply', 'close',
    'staff_list', 'staff_get', 'staff_reply', 'staff_set_status', 'staff_set_priority',
  ]) {
    assert.match(docs, new RegExp('`' + op + '`'));
  }
  assert.match(docs, /create_report_ticket/);
  for (const code of [
    'unauthorized', 'forbidden', 'invalid', 'unknown_op', 'too_large',
    'not_found', 'closed', 'rate_limited', 'too_many_open', 'too_many_messages', 'unavailable',
  ]) {
    assert.match(docs, new RegExp('`' + code + '`'));
  }
  assert.match(docs, /4000 characters/);
  assert.match(docs, /16384/);
  assert.match(docs, /16 KB/);
  assert.match(docs, /20 lines/);
  assert.match(docs, /300 characters/);
  assert.match(docs, /truncate/);
  assert.match(docs, /methisisyou@mail\.grokbot\.com/);
  assert.match(docs, /3356bdca-6eeb-4fa7-9ec5-00860d808131/);
  assert.doesNotMatch(docs, /password\s*[:=]/i);
  assert.equal(existsSync(new URL('../support/index.html', import.meta.url)), false);
  assert.doesNotMatch(src('../vite.config.js'), /support\/index\.html/);
});
