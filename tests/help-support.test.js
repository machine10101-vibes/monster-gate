import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BODY_MAX, BODY_MIN, CATEGORIES, SUBJECT_MAX, SUBJECT_MIN } from '../supabase/functions/_shared/support.js';
import {
  CATEGORY_LABELS,
  PLAYER_TOPICS,
  SUPPORT_COPY,
  SUPPORT_DRAFT_COPY,
  SUPPORT_PASSWORD_SAFETY_LINE_ENABLED,
  categoryForPlayerTopic,
  friendlySupportMessage,
  helpPasswordSafetyLine,
  isPlayerCreateCategory,
  playerCategoryLabel,
  playerVisibleMessages,
  supportFaqItems,
  supportHelpLines,
} from '../src/content/support.js';
import {
  PLAYER_OPS,
  STAFF_OPS,
  clientInfoFromGame,
  isStaffForbidden,
  probeSupportStaff,
  supportFail,
  supportFunctionUrl,
  supportRequest,
  validateCreatePayload,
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

test('Brandon-approved Help & Support copy is used verbatim', () => {
  assert.equal(SUPPORT_COPY.title, 'Help & Support');
  assert.equal(
    SUPPORT_COPY.intro,
    'Stuck, found a bug, or having trouble with your account? Tell us what happened and a staff member will get back to you here in the game.',
  );
  assert.deepEqual(PLAYER_TOPICS.map((row) => row.label), [
    'Account and login',
    'Gate Pass and payments',
    'Bug or glitch',
    'Report a player',
    'Something else',
  ]);
  assert.deepEqual(PLAYER_TOPICS.map((row) => row.value), [
    'account',
    'gate_pass',
    'bug',
    'report_player',
    'other',
  ]);
  for (const row of PLAYER_TOPICS) assert.ok(CATEGORIES.includes(row.value));
  assert.equal(categoryForPlayerTopic('Account and login'), 'account');
  assert.equal(categoryForPlayerTopic('Gate Pass and payments'), 'gate_pass');
  assert.notEqual(categoryForPlayerTopic('Gate Pass and payments'), 'payment');
  assert.equal(categoryForPlayerTopic('Bug or glitch'), 'bug');
  assert.equal(categoryForPlayerTopic('Report a player'), 'report_player');
  assert.equal(categoryForPlayerTopic('Something else'), 'other');
  assert.equal(isPlayerCreateCategory('payment'), false);
  assert.equal(isPlayerCreateCategory('feedback'), false);
  assert.equal(isPlayerCreateCategory('gate_pass'), true);
  assert.equal(playerCategoryLabel('gate_pass'), 'Gate Pass and payments');
  assert.equal(playerCategoryLabel('payment'), CATEGORY_LABELS.payment);
  assert.equal(SUPPORT_COPY.bodyHint, 'What happened? Include where you were and what you were doing.');
  assert.equal(SUPPORT_COPY.send, 'Send to support');
  assert.equal(SUPPORT_COPY.sent, 'Got it. Your request is in, and you\'ll see staff replies right here.');
  assert.equal(SUPPORT_COPY.unavailable, 'That didn\'t go through. Check your connection and try again.');
  assert.equal(SUPPORT_COPY.timeout, SUPPORT_COPY.unavailable);
  assert.equal(friendlySupportMessage('unavailable'), SUPPORT_COPY.unavailable);
  assert.equal(friendlySupportMessage('timeout'), SUPPORT_COPY.unavailable);
  assert.equal(friendlySupportMessage('nope'), SUPPORT_COPY.unavailable);
  assert.equal(SUPPORT_COPY.empty, 'No requests yet. If something goes wrong, we\'re here.');
  assert.equal(
    SUPPORT_COPY.accountHelp,
    "Forgot your password? Use 'Forgot password?' on the sign-in screen to reset it.",
  );
  assert.equal(SUPPORT_COPY.reportBugQuestion, 'How do I report a bug?');
  assert.equal(
    SUPPORT_COPY.reportBug,
    "Report it in the game: open Help & Support and pick 'Bug or glitch'.",
  );
  assert.deepEqual(supportHelpLines(), [SUPPORT_COPY.accountHelp]);
  assert.deepEqual(supportFaqItems(), [
    { q: 'How do I report a bug?', a: SUPPORT_COPY.reportBug },
  ]);
  const panel = src('../src/support/panel.js');
  assert.match(panel, /PLAYER_TOPICS/);
  assert.match(panel, /supportHelpLines/);
  assert.match(panel, /supportFaqItems/);
  assert.match(panel, /appendHelpLines/);
  assert.doesNotMatch(panel, /for \(const id of CATEGORIES\)/);
  assert.match(src('../src/ui/hud.js'), /SUPPORT_COPY\.title/);
  assert.match(src('../src/ui/hud.js'), /SUPPORT_COPY\.unavailable/);
  // The landing FAQ (index.html) sends players here; its answer must match the in-game copy.
  const landing = src('../index.html');
  assert.match(landing, /<summary>How do I report a bug\?<\/summary>/);
  assert.ok(
    landing.includes(SUPPORT_COPY.reportBug.replace('&', '&amp;')),
    'landing FAQ bug answer matches the Help & Support copy',
  );
  // The game page (play/index.html) has no FAQ of its own: that lives on the Help & Support screen.
  assert.doesNotMatch(src('../play/index.html'), /Report it in the game/);
});

test('client never says the game has no bug-report feature', () => {
  const stale = /no in-game.{0,40}bug report|no bug-report path|has no bug-report feature|no bug report path|cannot report a bug|can't report a bug|game has no bug[- ]report/i;
  for (const rel of [
    '../index.html',
    '../play/index.html',
    '../src/content/support.js',
    '../src/support/panel.js',
    '../src/support/adminPage.js',
    '../src/ui/hud.js',
    '../src/ui/options.js',
    '../src/main.js',
  ]) {
    assert.doesNotMatch(src(rel), stale, rel);
  }
  assert.equal(SUPPORT_COPY.reportBugQuestion, 'How do I report a bug?');
  assert.equal(
    SUPPORT_COPY.reportBug,
    "Report it in the game: open Help & Support and pick 'Bug or glitch'.",
  );
});

test('subject placeholder uses MG Social draft pending Brandon OK', () => {
  assert.equal(SUPPORT_COPY.subjectHint, "Short summary, like 'Can't equip sword'.");
  assert.match(src('../src/support/panel.js'), /SUPPORT_COPY\.subjectHint/);
  assert.doesNotMatch(src('../src/support/panel.js'), /Short summary \(up to 120 characters\)/);
});

test('every staff message is a player-visible reply; is_staff is not an internal note', () => {
  const rows = [
    { id: '1', body: 'I fell in the lake', isStaff: false },
    { id: '2', body: 'Hang tight, looking now', is_staff: true },
    { id: '3', body: 'Fixed on our side', isStaff: true },
  ];
  const visible = playerVisibleMessages(rows);
  assert.equal(visible.length, 3);
  assert.equal(visible[1].isStaff, true);
  assert.equal(visible[2].isStaff, true);
  assert.equal(visible[1].body, 'Hang tight, looking now');
  const panel = src('../src/support/panel.js');
  const admin = src('../src/support/adminPage.js');
  assert.match(panel, /playerVisibleMessages/);
  assert.match(admin, /playerVisibleMessages/);
  assert.doesNotMatch(panel + admin, /internal.?note/i);
  assert.doesNotMatch(src('../src/content/support.js'), /filter\(\s*\(msg\)\s*=>\s*!msg\.isStaff/);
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
  assert.equal(SUBJECT_MIN, 1);
  assert.equal(BODY_MIN, 1);
  assert.equal(SUBJECT_MAX, 120);
  assert.equal(BODY_MAX, 4000);
  assert.equal(validateTicketDraft('ok', 'hello'), null);
  assert.equal(validateTicketDraft('x', 'y'), null);
  assert.equal(validateTicketDraft('x'.repeat(SUBJECT_MAX), 'y'), null);
  assert.equal(validateTicketDraft('ok', 'x'.repeat(BODY_MAX)), null);
  assert.equal(validateTicketDraft('', 'hello').code, 'invalid');
  assert.equal(validateTicketDraft('   ', 'hello').code, 'invalid');
  assert.equal(validateTicketDraft('ok', '').code, 'invalid');
  assert.equal(validateTicketDraft('ok', '   ').code, 'invalid');
  assert.equal(validateTicketDraft('x'.repeat(SUBJECT_MAX + 1), 'hello').code, 'invalid');
  assert.equal(validateTicketDraft('ok', 'x'.repeat(BODY_MAX + 1)).code, 'too_large');
  assert.match(validateTicketDraft('ok', 'x'.repeat(BODY_MAX + 1)).message, /4,000 characters/);
  assert.equal(validateCreatePayload({ category: 'bug', subject: 'Hi', body: 'Body' }), null);
  assert.equal(validateCreatePayload({ category: 'payment', subject: 'Hi', body: 'Body' }).code, 'invalid');
  assert.equal(validateCreatePayload({ category: 'gate_pass', subject: 'Hi', body: 'Body' }), null);
  const panel = src('../src/support/panel.js');
  assert.match(panel, /sub\.minLength = SUBJECT_MIN/);
  assert.match(panel, /sub\.maxLength = SUBJECT_MAX/);
  assert.match(panel, /area\.minLength = BODY_MIN/);
  assert.match(panel, /area\.maxLength = BODY_MAX/);
  assert.match(panel, /validateCreatePayload/);
});

test('create never sends payment or any category the live API would reject', async () => {
  const deps = harness(async () => jsonRes(200, { ok: true, ticketId: 't1' }));
  await assert.rejects(
    () => supportRequest(SESSION, { op: 'create', category: 'payment', subject: 'Hi', body: 'Paid?' }, deps),
    (err) => err.code === 'invalid',
  );
  await assert.rejects(
    () => supportRequest(SESSION, { op: 'create', category: 'feedback', subject: 'Hi', body: 'Idea' }, deps),
    (err) => err.code === 'invalid',
  );
  await assert.rejects(
    () => supportRequest(SESSION, { op: 'create', category: 'bug', subject: '', body: 'Body' }, deps),
    (err) => err.code === 'invalid',
  );
  await assert.rejects(
    () => supportRequest(SESSION, { op: 'create', category: 'bug', subject: 'Hi', body: '' }, deps),
    (err) => err.code === 'invalid',
  );
  assert.equal(deps.calls.length, 0);
  await supportRequest(SESSION, { op: 'create', category: 'gate_pass', subject: 'Hi', body: 'Pass question' }, deps);
  assert.equal(JSON.parse(deps.calls[0].opts.body).category, 'gate_pass');
});

test('support is in-app only; password-safety line stays behind the disabled flag', () => {
  assert.equal(existsSync(new URL('../src/support/loginHelp.js', import.meta.url)), false);
  assert.equal(SUPPORT_PASSWORD_SAFETY_LINE_ENABLED, false);
  assert.equal(helpPasswordSafetyLine(), '');
  assert.equal(helpPasswordSafetyLine(true), 'Staff will never ask for your password.');
  assert.equal(SUPPORT_DRAFT_COPY.staffNeverPassword, 'Staff will never ask for your password.');
  assert.equal(SUPPORT_COPY.subjectHint, "Short summary, like 'Can't equip sword'.");
  const supportFiles = [
    '../src/content/support.js',
    '../src/support/panel.js',
    '../src/support/api.js',
    '../src/support/adminPage.js',
    '../src/main.js',
    '../index.html',
    '../play/index.html',
  ].map(src).join('\n');
  assert.doesNotMatch(supportFiles, /Can't sign in\?/);
  assert.doesNotMatch(supportFiles, /Try 'Forgot password\?' first/);
  assert.doesNotMatch(supportFiles, /SUPPORT_EMAIL/);
  assert.doesNotMatch(supportFiles, /mountCantSignInLink|loginHelp/);
  assert.doesNotMatch(src('../src/content/support.js'), /mailto:|@gmail\.com/i);
  assert.doesNotMatch(src('../src/support/panel.js'), /mailto:|@gmail\.com/i);
  assert.match(src('../play/index.html'), /id="account-forgot"/);
  assert.match(src('../play/index.html'), /Forgot password\?/);
  assert.doesNotMatch(src('../play/index.html'), /Staff will never ask for your password/);
  assert.doesNotMatch(src('../index.html'), /Staff will never ask for your password/);
  assert.match(src('../src/support/panel.js'), /helpPasswordSafetyLine/);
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
