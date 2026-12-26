/**
 * Plays the Group Finder through on a local World 1: Ann on a computer, Bea on a phone, Cal and Dan as stand-ins.
 *   (cd agent-logs/pvp-coliseums && MONSTERS=1 PORT=4391 WHO=ann,bea PHONE=bea LEVEL=ann:60,bea:60 node match.mjs)   until "ready"
 *   OUT=/some/folder node agent-logs/group-finder/check.mjs     SHOTS=ready,arrived takes only those pictures
 */
import assert from 'node:assert/strict';
const API = `http://127.0.0.1:${Number(process.env.PORT || 4391) + 1}`;
const OUT = process.env.OUT || '/tmp';
const post = async (path, body) => {
  const r = await fetch(API + path, { method: 'POST', body });
  const t = await r.text();
  if (!r.ok) throw new Error(t);
  return JSON.parse(t);
};
const page = (who, js) => post(`/eval?who=${who}`, js);
const world = (js) => post('/world', js);
const shot = (who, file, w, h) => (process.env.SHOTS && !process.env.SHOTS.split(',').includes(file) ? null : fetch(`${API}/shot?who=${who}&file=${OUT}/${file}.jpg&w=${w}&h=${h}&wait=100`).then((r) => r.text()));
const until = async (what, fn, ms = 60_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 200))) if (await fn()) return;
  throw new Error(`never happened: ${what}`);
};
const status = (who) => page(who, 'return g.mmo.finder.state.status');
const press = (who, name) => page(who, `const b = [...document.querySelectorAll('.gf button, #finder-ui button')].find((n) => n.offsetParent && n.textContent.trim().startsWith(${JSON.stringify(name)})); if (!b) throw new Error('no button ${name}'); b.click(); return !b.disabled;`);
const open = (who) => page(who, "(await import('/src/ui/groupFinder.js')).openFinder(g); return 1;");
const step = (s) => console.log('ok', s);

await world(`const cls = { Ann: 'warrior', Bea: 'ranger', Cal: 'mage', Dan: 'paladin' };
  for (const n of ['cal', 'dan']) { const b = bots[n]?.ws.readyState === 1 ? bots[n] : await bot(n); if (!b.told) { b.told = true; setInterval(() => { if (b.ws.readyState === 1) b.send('ping', { t: Date.now() }); }, 5000); b.ws.on('message', (r) => { const m = JSON.parse(String(r)); if (m.type === 'finder_state') b.state = m; }); } b.send('finder_cancel'); }
  for (const s of srv.world.players.values()) { s.classId = cls[s.name]; }
  srv.world.finder.locks.clear();`);

for (const who of ['ann', 'bea']) await page(who, `g.hud.closePanel(); g.mmo.finder.cancel(); if (g.social.snapshot().party) await g.social.leaveParty();
  if (g.world.realm !== 'over') (await import('/src/world/cave.js')).leaveCave(g); window.__frames.length = 0; return 1;`);
await until('nobody is in a party', async () => !(await page('ann', 'return !!g.social.snapshot().party')) && !(await page('bea', 'return !!g.social.snapshot().party')));

/* one: a quick group for the Budge Nest, chosen in the panel by hand */
await Promise.all([open('ann'), open('bea')]);
await until('the board', () => page('ann', 'return !!g.mmo.finder.board'));
assert.deepEqual(await page('ann', "return [...document.querySelectorAll('.gf .gf-role')].map((n) => n.disabled)"), [false, true, false], 'a Warrior cannot heal');
assert.equal(await page('ann', "return document.querySelectorAll('.gf-row').length"), 29);
await page('ann', "const f = document.querySelector('.gf-tools input'); f.value = 'budge n'; f.dispatchEvent(new Event('input')); g.mmo.finder.choose({ instances: [], full: false }); return 1");
assert.equal(await page('ann', "return document.querySelector('.gf-go').disabled"), true, 'nothing chosen, nothing to queue for');
await press('ann', 'The Budge Nest');
await shot('ann', 'panel-search', 1280, 720);
await page('ann', "const f = document.querySelector('.gf-tools input'); f.value = ''; f.dispatchEvent(new Event('input')); return 1");
await shot('ann', 'panel', 1280, 720);
await shot('bea', 'phone-panel', 390, 844);
await press('ann', 'Find a group');
await page('bea', "g.mmo.finder.choose({ instances: ['budge', 'tide'], full: false }); return 1");
await press('bea', 'Find a group');
await until('both wait', async () => (await status('ann')) === 'queued' && (await status('bea')) === 'queued');
await page('bea', 'g.hud.closePanel(); return 1');
await Promise.all([shot('ann', 'waiting', 1280, 720), shot('bea', 'phone-pill', 844, 390)]);
step('two hunters wait, one on a phone');
await until('the offer', async () => (await status('ann')) === 'ready');
await until('the offer on the phone', async () => (await status('bea')) === 'ready');
await shot('bea', 'phone-ready', 390, 844);
await press('bea', 'Enter');
await press('ann', 'Enter');
for (const who of ['ann', 'bea']) await until(`${who} in the den`, () => page(who, "return g.world.realm === 'cave' && g.world.den.kind === 'budge'"));
await until('World 1 has both there', () => world("return ['ann', 'bea'].every((n) => session(n).zone === 'cave' && Math.hypot(session(n).x - 1232, session(n).z - 920) < 9)"));
await until('each sees the other', async () => (await page('ann', 'return [...g.mmo.nearby.values()].map((p) => p.name)')).includes('Bea') && (await page('bea', 'return [...g.mmo.nearby.values()].map((p) => p.name)')).includes('Ann'));
assert.deepEqual((await page('ann', 'return g.social.snapshot().party.members.map((m) => m.name)')).sort(), ['Ann', 'Bea']);
await until('the monsters of the den', () => page('ann', "return g.monsters.filter((m) => m.serverId && Math.hypot(m.x - 1232, m.z - 920) < 90).length > 0"));
await shot('ann', 'arrived', 1280, 720);
step('both stand in the Budge Nest as one party, and see each other and the den\'s monsters');

/* two: from inside one den, that party queues for a full group across the sea */
await open('ann');
await page('ann', "g.mmo.finder.choose({ instances: ['titanfold'], full: true }); return 1");
await press('ann', 'Queue the party');
await until('the role check on the phone', async () => (await status('bea')) === 'roles');
await shot('bea', 'phone-roles', 390, 844);
await press('bea', 'Join');
await until('the party waits', async () => (await status('ann')) === 'queued');
await world("bots.cal.send('finder_queue', { roles: ['dps'], instances: ['titanfold'] }); bots.dan.send('finder_queue', { roles: ['healer', 'dps'], instances: ['titanfold'] });");
await until('all four are offered it', async () => (await status('bea')) === 'ready');
await until('all four are offered it', async () => (await status('ann')) === 'ready');
await world("for (const b of [bots.cal, bots.dan]) b.send('finder_confirm', { proposal_id: b.state.proposal_id, accept: true });");
await shot('ann', 'ready', 1280, 720);
await press('ann', 'Enter');
await press('bea', 'Enter');
for (const who of ['ann', 'bea']) await until(`${who} in Titan's Fold`, () => page(who, "return g.world.realm === 'cave' && g.world.den.kind === 'titanfold'"));
assert.equal(await page('bea', 'return g.social.snapshot().party.members.length'), 4);
step('a party of two was filled to four and went from one den straight to another across the sea');

/* three: out on foot, and the finder is empty */
await page('ann', "const { leaveCave } = await import('/src/world/cave.js'); leaveCave(g); return 1");
await until('Ann is outside', () => world("return session('ann').zone !== 'cave'"));
assert.deepEqual(await world('return [srv.world.finder.tickets.size, srv.world.finder.proposals.size]'), [0, 0]);
for (const who of ['ann', 'bea']) {
  assert.deepEqual(await page(who, "return window.__frames.filter((f) => f.type === 'error').map((f) => f.message)"), [], `${who} was refused something`);
  const logs = await (await fetch(`${API}/logs?who=${who}`)).json();
  assert.deepEqual(logs.filter((l) => l.startsWith('PAGEERROR')), []);
}
step('out again, nothing left behind, no refusals and no page errors');
