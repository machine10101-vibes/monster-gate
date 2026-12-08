import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BODY_MAX, SUBJECT_MAX } from '../supabase/functions/_shared/support.js';
import { friendlySupportMessage, SUPPORT_COPY } from '../src/content/support.js';
import {
  PLAYER_OPS,
  STAFF_OPS,
  clientInfoFromGame,
  isStaffForbidden,
  probeSupportStaff,
  supportFail,
  supportFunctionUrl,
  supportRequest,
  validateTicketDraft,
} from '../src/support/api.js';
import {
  dedicatedSupportAdminHref,
  isSupportAdminPath,
  shouldRedirectBareSupportAdminPath,
} from '../src/support/routes.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

const CFG = {
  url: 'https://xkytkzspqyqjpjsuscbb.supabase.co',
  key: 'sb_publishable_test_key',
};

const SESSION = {
  kind: 'email',
  email: 'hunter@example.com',
  userId: '11111111-1111-4111-8111-111111111111',
  accessToken: 'user-jwt',
  expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
};

function jsonRes(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function harness(handler) {
  const calls = [];
  return {
    calls,
    loadCloudConfig: async () => CFG,
    refreshSession: async (session) => session,
    fetch: async (url, opts) => {
      calls.push({ url: String(url), opts });
      return handler(url, opts, calls);
    },
  };
}

test('friendly copy names the live limits from #488', () => {
  assert.match(SUPPORT_COPY.rateLimited, /5 tickets a day/);
  assert.match(SUPPORT_COPY.tooManyOpen, /3 open tickets/);
  assert.match(SUPPORT_COPY.tooManyMessages, /30 messages an hour/);
  assert.match(SUPPORT_COPY.tooLarge, /4,000 characters/);
  assert.match(SUPPORT_COPY.tooLarge, /16 KB/);
  assert.equal(friendlySupportMessage('rate_limited'), SUPPORT_COPY.rateLimited);
  assert.equal(friendlySupportMessage('too_many_open'), SUPPORT_COPY.tooManyOpen);
  assert.equal(friendlySupportMessage('too_many_messages'), SUPPORT_COPY.tooManyMessages);
  assert.equal(friendlySupportMessage('too_large'), SUPPORT_COPY.tooLarge);
  assert.equal(friendlySupportMessage('forbidden'), SUPPORT_COPY.forbidden);
  assert.equal(BODY_MAX, 4000);
  assert.equal(SUBJECT_MAX, 120);
});

test('the live client posts to functions/v1/support with the publishable key and user JWT', async () => {
  const deps = harness(async () => jsonRes(200, { tickets: [{ id: 't1', userId: SESSION.userId }] }));
  const result = await supportRequest(SESSION, { op: 'list' }, deps);
  assert.equal(deps.calls.length, 1);
  assert.equal(deps.calls[0].url, `${CFG.url}/functions/v1/support`);
  assert.equal(supportFunctionUrl(CFG), `${CFG.url}/functions/v1/support`);
  const headers = deps.calls[0].opts.headers;
  assert.equal(headers.apikey, CFG.key);
  assert.equal(headers.authorization, 'Bearer user-jwt');
  assert.doesNotMatch(headers.apikey, /service_role/i);
  assert.doesNotMatch(headers.authorization, /service_role/i);
  const payload = JSON.parse(deps.calls[0].opts.body);
  assert.equal(payload.op, 'list');
  assert.equal(payload.accessToken, 'user-jwt');
  assert.equal(result.data.tickets[0].userId, SESSION.userId);
  assert.equal(deps.calls[0].opts.method, 'POST');
});

test('player ops never send create_report_ticket and never fetch it', async () => {
  const deps = harness(async () => jsonRes(200, { ok: true }));
  await assert.rejects(
    () => supportRequest(SESSION, { op: 'create_report_ticket', body: 'nope' }, deps),
    (err) => err.code === 'unknown_op',
  );
  await assert.rejects(
    () => supportRequest(SESSION, { op: 'delete' }, deps),
    (err) => err.code === 'unknown_op',
  );
  assert.equal(deps.calls.length, 0);
  assert.deepEqual([...PLAYER_OPS], ['create', 'list', 'get', 'reply', 'close']);
  assert.ok(!PLAYER_OPS.includes('create_report_ticket'));
  assert.ok(!STAFF_OPS.includes('create_report_ticket'));
});

test('limit errors from mocked responses become the friendly messages', async () => {
  const cases = [
    ['rate_limited', 429, SUPPORT_COPY.rateLimited],
    ['too_many_open', 429, SUPPORT_COPY.tooManyOpen],
    ['too_many_messages', 429, SUPPORT_COPY.tooManyMessages],
    ['too_large', 413, SUPPORT_COPY.tooLarge],
    ['forbidden', 403, SUPPORT_COPY.forbidden],
    ['closed', 409, SUPPORT_COPY.closed],
    ['not_found', 404, SUPPORT_COPY.notFound],
  ];
  for (const [code, status, message] of cases) {
    const deps = harness(async () => jsonRes(status, { error: code, message: 'generic' }));
    await assert.rejects(
      () => supportRequest(SESSION, { op: 'create', category: 'bug', subject: 'Hi', body: 'Body' }, deps),
      (err) => err.code === code && err.message === message,
    );
  }
});

test('a service-role key is refused before fetch', async () => {
  const deps = harness(async () => jsonRes(200, { tickets: [] }));
  deps.loadCloudConfig = async () => ({ url: CFG.url, key: 'eyJhbGciOi.service_role.secret' });
  await assert.rejects(
    () => supportRequest(SESSION, { op: 'list' }, deps),
    (err) => err.code === 'unavailable',
  );
  assert.equal(deps.calls.length, 0);
});

test('staff probe uses staff_list and treats 403 as not staff', async () => {
  const denied = harness(async () => jsonRes(403, { error: 'forbidden', message: 'Not authorized.' }));
  const no = await probeSupportStaff(SESSION, denied);
  assert.equal(no.staff, false);
  assert.equal(isStaffForbidden(supportFail('forbidden')), true);
  const payload = JSON.parse(denied.calls[0].opts.body);
  assert.equal(payload.op, 'staff_list');

  const ok = harness(async () => jsonRes(200, { tickets: [], total: 0 }));
  const yes = await probeSupportStaff(SESSION, ok);
  assert.equal(yes.staff, true);
  assert.equal(JSON.parse(ok.calls[0].opts.body).op, 'staff_list');
});

test('get and reply stay on player ops; staff_get is a separate staff op', async () => {
  const deps = harness(async (_url, opts) => {
    const body = JSON.parse(opts.body);
    if (body.op === 'get') return jsonRes(200, { ticket: { id: body.ticketId, userId: SESSION.userId }, messages: [] });
    if (body.op === 'reply') return jsonRes(200, { ok: true, messageId: 'm1' });
    if (body.op === 'close') return jsonRes(200, { ok: true });
    return jsonRes(400, { error: 'unknown_op' });
  });
  const got = await supportRequest(SESSION, { op: 'get', ticketId: 'aaaaaaaa-1111-4111-8111-111111111111' }, deps);
  assert.equal(got.data.ticket.userId, SESSION.userId);
  await supportRequest(SESSION, { op: 'reply', ticketId: got.data.ticket.id, body: 'Thanks' }, deps);
  await supportRequest(SESSION, { op: 'close', ticketId: got.data.ticket.id }, deps);
  assert.deepEqual(deps.calls.map((c) => JSON.parse(c.opts.body).op), ['get', 'reply', 'close']);
});

test('draft validation stops over-long messages before a network call', () => {
  assert.equal(validateTicketDraft('ok', 'hello'), null);
  assert.equal(validateTicketDraft('x'.repeat(SUBJECT_MAX + 1), 'hello').code, 'invalid');
  assert.equal(validateTicketDraft('ok', 'x'.repeat(BODY_MAX + 1)).code, 'too_large');
  assert.match(validateTicketDraft('ok', 'x'.repeat(BODY_MAX + 1)).message, /4,000 characters/);
});

test('client_info keeps the known #488 shape', () => {
  const info = clientInfoFromGame({
    character: { id: 'char-1', name: 'Bram' },
    worldView: { status: 'play' },
  });
  assert.equal(info.characterId, 'char-1');
  assert.equal(info.characterName, 'Bram');
  assert.equal(info.world, 'world1');
  assert.equal(info.junk, undefined);
});

test('/support-admin is a dedicated GitHub Pages path, not /support/', () => {
  assert.equal(existsSync(new URL('../support/index.html', import.meta.url)), false);
  assert.equal(existsSync(new URL('../support-admin/index.html', import.meta.url)), true);
  const vite = src('../vite.config.js');
  assert.match(vite, /support-admin\/index\.html/);
  assert.doesNotMatch(vite, /support\/index\.html/);
  const page = src('../support-admin/index.html');
  assert.match(page, /src\/support\/adminPage\.js/);
  assert.doesNotMatch(page, /src\/main\.js/);
  assert.match(page, /id="support-admin-root"/);
  assert.equal(isSupportAdminPath('/support-admin'), true);
  assert.equal(isSupportAdminPath('/support-admin/'), true);
  assert.equal(isSupportAdminPath('/support'), false);
  assert.equal(
    dedicatedSupportAdminHref({ pathname: '/support-admin', search: '', hash: '' }),
    '/support-admin/',
  );
  assert.equal(shouldRedirectBareSupportAdminPath({ pathname: '/support-admin/', search: '', hash: '' }, { getElementById: () => null }), false);
  assert.equal(shouldRedirectBareSupportAdminPath({ pathname: '/support-admin', search: '', hash: '' }, { getElementById: () => null }), true);
  assert.equal(shouldRedirectBareSupportAdminPath({ pathname: '/support-admin', search: '', hash: '' }, { getElementById: () => ({}) }), false);
});

test('Game Menu opens Help & Support and main.js sends bare /support-admin to the desk', () => {
  const options = src('../src/ui/options.js');
  const hud = src('../src/ui/hud.js');
  const main = src('../src/main.js');
  assert.match(options, /button\('Help & Support', \{ id: 'gm-support'/);
  assert.match(hud, /name === 'support'/);
  assert.match(hud, /mountSupportPanel/);
  assert.match(main, /shouldRedirectBareSupportAdminPath/);
  assert.match(main, /dedicatedSupportAdminHref/);
});

test('client sources never ship a service-role key, mock adapter, or create_report_ticket call', () => {
  const api = src('../src/support/api.js');
  const files = [
    '../src/support/panel.js',
    '../src/support/adminPage.js',
    '../src/support/routes.js',
    '../src/content/support.js',
    '../support-admin/index.html',
  ].map(src).join('\n');
  assert.match(api, /rejectServiceRoleKey/);
  assert.doesNotMatch(api, /SUPABASE_SERVICE_ROLE|service_role_key/i);
  assert.doesNotMatch(files, /service_role/i);
  assert.doesNotMatch(api + files, /VITE_SUPPORT_LIVE/);
  assert.match(api, /op === 'create_report_ticket'/);
  assert.doesNotMatch(src('../src/support/panel.js'), /create_report_ticket/);
  assert.doesNotMatch(src('../src/support/adminPage.js'), /create_report_ticket/);
  assert.doesNotMatch(api + files, /mock adapter|mockSupport/i);
  assert.match(src('../src/support/adminPage.js'), /probeSupportStaff|staff_list/);
  assert.match(src('../src/support/adminPage.js'), /forbidden/);
  assert.doesNotMatch(src('../src/support/adminPage.js'), /methisisyou@mail\.grokbot\.com/);
});
