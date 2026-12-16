import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { foldHtml, isOpen, pickHtml } from '../src/admin/fold.js';
import { DEFAULT_LIMIT, LIMITS, stageHtml, windowsHtml } from '../src/admin/view.js';
import { buildLedger, present } from '../supabase/functions/_shared/ledger.js';

const src = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('a drop-down section draws its body only while open, and opens by screen size until the viewer chooses', () => {
  let drawn = 0;
  const body = () => { drawn += 1; return '<p>inside</p>'; };
  const wide = foldHtml({ id: 't-a', title: 'Paths', kicker: 'Characters', meta: '4 classes', body, narrow: false });
  assert.match(wide, /<details data-fold="t-a" data-shown="1" open>/);
  assert.match(wide, /<p>inside<\/p>/);
  assert.equal(drawn, 1);
  const phone = foldHtml({ id: 't-a', title: 'Paths', body, narrow: true });
  assert.match(phone, /<details data-fold="t-a" data-shown="0">/, 'closed on a phone by default');
  assert.doesNotMatch(phone, /inside/);
  assert.equal(drawn, 1, 'a closed section never builds its body');
  assert.match(foldHtml({ id: 't-b', title: 'First', body, phone: true, narrow: true }), / open>/, 'the first section of a page opens on a phone');
  assert.equal(isOpen('t-c', { open: false }, false), false);
  assert.match(foldHtml({ id: 't-d', title: '<b>x</b>', meta: '"q"', body: '' }), /&lt;b&gt;x&lt;\/b&gt;[\s\S]*&quot;q&quot;/, 'title and meta are escaped');
  assert.match(foldHtml({ id: 't-e', title: 'Warrior', style: '--ink:#c33', body: '' }), /<section class="sheet fold mg-frame" style="--ink:#c33">/, 'the frame sits outside the details so its corners show while closed');
});

test('chip rows became drop-downs: time window, rows to show, sort', () => {
  const pick = pickHtml('data-limit-pick', [[25, '25'], [50, '50']], 50, 'Rows <to> show');
  assert.match(pick, /<select class="pick" data-limit-pick aria-label="Rows &lt;to&gt; show">/);
  assert.match(pick, /<option value="50" selected>50<\/option>/);
  assert.match(windowsHtml({ window: '7' }), /<select class="pick" data-window-pick[^>]*>[\s\S]*<option value="7" selected>/);
  const main = src('../src/admin/main.js');
  assert.match(main, /el\.dataset\.windowPick !== undefined && WINDOWS\.includes\(el\.value\)/);
  assert.match(main, /el\.dataset\.limitPick !== undefined && LIMITS\.includes\(Number\(el\.value\)\)/);
  assert.match(main, /bindFolds\(\$\('stage'\), \(\) => paint\(\)\)/);
  assert.match(src('../src/admin/traffic.js'), /bindFolds\(root, \(\) => draw\(\)\)/);
  assert.match(src('../src/admin/spawns.js'), /data-own-folds/);
  assert.match(src('../src/admin/portals.js'), /data-own-folds/);
});

test('the hunter and account tables draw the chosen number of rows, 50 by default', () => {
  const accounts = Array.from({ length: 60 }, (_, i) => ({
    user_id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
    email: `h${i}@hunt.test`,
    updated_at: new Date(Date.UTC(2026, 11, 1) + i * 60000).toISOString(),
    progress: { roster: { chars: [{ id: 'c1', name: `Hunter${i}`, hunt: { gold: i } }] } },
  }));
  const ledger = buildLedger({ accounts }, Date.UTC(2026, 11, 2));
  const screen = present(ledger, { now: Date.UTC(2026, 11, 2) });
  const rows = (html) => (html.match(/<tr class="[^"]*" data-player=/g) || []).length;
  assert.equal(DEFAULT_LIMIT, 50);
  assert.deepEqual(LIMITS, [25, 50, 100, 200]);
  assert.equal(rows(stageHtml(screen, { tab: 'hunters', sort: 'updated', dir: 'desc' })), 50);
  assert.equal(rows(stageHtml(screen, { tab: 'hunters', sort: 'updated', dir: 'desc', limit: 25 })), 25);
  assert.equal(rows(stageHtml(screen, { tab: 'hunters', sort: 'updated', dir: 'desc', limit: 999 })), 50, 'an unknown size falls back to 50');
  assert.equal(rows(stageHtml(screen, { tab: 'accounts', limit: 100 })), 60);
  assert.match(stageHtml(screen, { tab: 'hunters', sort: 'gold', dir: 'desc' }), /50 of 60 hunters/);
  const dash = stageHtml(screen, { tab: 'ledger', canPromote: true });
  for (const id of ['dash-tools', 'dash-paths', 'dash-levels', 'dash-activity', 'dash-realms', 'dash-latest', 'dash-staff']) {
    assert.match(dash, new RegExp(`data-fold="${id}"`), id);
  }
});
