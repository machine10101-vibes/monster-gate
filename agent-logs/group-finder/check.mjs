/**
 * Plays the Group Finder through on a local World 1: Ann on a computer, Bea on a phone, Cal and Dan as stand-ins.
 *   (cd agent-logs/pvp-coliseums && MONSTERS=1 PORT=4391 WHO=ann,bea PHONE=bea LEVEL=ann:60,bea:60 node match.mjs)   until "ready"
 *   OUT=/some/folder node agent-logs/group-finder/check.mjs     SHOTS=ready,arrived takes only those pictures,
 *   PART=groups or PART=calls plays only that part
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

if (process.env.PART !== 'calls') {
/* one: a quick group for the Budge Nest, chosen in the panel by hand */
await Promise.all([open('ann'), open('bea')]);
await until('the board', () => page('ann', 'return !!g.mmo.finder.board'));
assert.deepEqual(await page('ann', "return [...document.querySelectorAll('.gf .gf-role')].map((n) => n.disabled)"), [false, true, false], 'a Warrior cannot heal');
assert.equal(await page('ann', "return document.querySelectorAll('.gf-row').length"), 29);
await page('ann', "const f = document.querySelector('.gf-tools input'); f.value = 'budge n'; f.dispatchEvent(new Event('input')); g.mmo.finder.choose({ instances: [], kind: 'quick' }); return 1");
assert.equal(await page('ann', "return document.querySelector('.gf-go').disabled"), true, 'nothing chosen, nothing to queue for');
await press('ann', 'The Budge Nest');
await shot('ann', 'panel-search', 1280, 720);
await page('ann', "const f = document.querySelector('.gf-tools input'); f.value = ''; f.dispatchEvent(new Event('input')); return 1");
await shot('ann', 'panel', 1280, 720);
await shot('bea', 'phone-panel', 390, 844);
await press('ann', 'Join the queue');
await page('bea', "g.mmo.finder.choose({ instances: ['budge', 'tide'], kind: 'quick' }); return 1");
await press('bea', 'Join the queue');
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
await until('both see their group', async () => (await page('ann', "return document.getElementById('run-frame').textContent")).includes('Bea') && !(await page('bea', "return document.getElementById('run-frame').hidden")));
// The boss falls (one blow short of it, World 1 strikes the last), and both read what everybody did.
await world("const run = [...srv.world.runs.runs.values()][0]; const boss = run.monsters.find((m) => m.type === run.goal.type); boss.hp = 0; boss.state = 'dead'; srv.world.runs.dealt(session('ann'), boss, 1, true); return 1");
for (const who of ['ann', 'bea']) await until(`${who} reads the report`, () => page(who, "return document.querySelector('.gf-report')?.classList.contains('on')"));
await shot('ann', 'report', 1280, 720);
for (const who of ['ann', 'bea']) await page(who, 'g.mmo.finder.read(); return 1');

/* two: from inside one den, that party queues for a full group across the sea */
await open('ann');
await page('ann', "g.mmo.finder.choose({ instances: ['titanfold'], kind: 'full' }); return 1");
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
}

if (process.env.PART !== 'groups') {
/* three: somebody waits, and those who are free are told (but nobody still in their first steps, as new hunters are) */
const calm = () => world("for (const s of srv.world.players.values()) { s.finderCalledAt = undefined; s.finderTold = undefined; } srv.world.finder.locks.clear(); return 1");
const called = (who) => page(who, "const n = document.querySelector('.gf-call'); return n?.classList.contains('on') ? n.querySelector('[data-title]').textContent + ' | ' + n.querySelector('[data-line]').textContent + ' ' + n.querySelector('.gf-more').textContent : ''");
/** Once it has slid in: whether it is all on the screen, and nothing lies over its buttons. */
const reached = (who) => page(who, `const n = document.querySelector('.gf-call'); await Promise.all(n.getAnimations().map((a) => a.finished)); const r = n.getBoundingClientRect(); return { inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight,
  hit: [...n.querySelectorAll('button')].map((b) => { const q = b.getBoundingClientRect(); return n.contains(document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2)); }) };`);
// The pictures take longer here than the notice stays up, so it is held.
for (const who of ['ann', 'bea']) await page(who, "const { leaveCave } = await import('/src/world/cave.js'); if (g.world.realm !== 'over') leaveCave(g); g.hud.closePanel(); g.mmo.finder.cancel(); await g.social.leaveParty(); if (g.firstRun?.active) g.firstRun.skip(); clearInterval(window.__hold); window.__hold = setInterval(() => { if (g.mmo.finder.call) g.mmo.finder.call.until = performance.now() + 15000; }, 500); return 1");
await world("for (const n of ['cal', 'dan']) { bots[n].send('party_leave'); bots[n].send('finder_calls', { on: false }); } return 1");
await until('nobody is in a party', () => world("return [...srv.world.players.values()].every((s) => !srv.world.social.parties.partyOf(s.id))"));
await calm();
await page('ann', "g.mmo.finder.send('finder_queue', { roles: ['tank'], instances: ['budge', 'darksycle'], full: false }); return 1");
await until('Bea is told', () => called('bea'));
assert.match(await called('bea'), /^A hunter is looking for a group \| .*, or 1 more\. Join and you go together\.$/);
for (const [w, h, name] of [[390, 844, 'phone-call'], [844, 390, 'phone-call-side']]) {
  await shot('bea', name, w, h);
  assert.deepEqual(await reached('bea'), { inside: true, hit: [true, true, true] }, name);
}
assert.match(await page('ann', "return (await import('/src/ui/groupFinder.js')).waitLine(g.mmo.finder.state)"), /1 other hunter has been told/);
await press('bea', 'Join');
await until('both are offered it', async () => (await status('ann')) === 'ready' && (await status('bea')) === 'ready', 45_000);
await press('bea', 'Not now');
await until('Ann waits on', async () => (await status('ann')) === 'queued');
await page('ann', 'g.mmo.finder.cancel(); return 1');
await until('Ann is out', async () => (await status('ann')) === 'idle');
step('a free hunter on a phone was told of one who waited, joined from the notice, and both were offered the den');

await calm();
await world("bots.cal.send('finder_queue', { roles: ['dps'], instances: ['titanfold', 'budge'], full: true }); bots.dan.send('finder_queue', { roles: ['healer'], instances: ['budge'], full: true }); return 1");
await until('Ann is told', () => called('ann'));
assert.match(await called('ann'), /^2 hunters need a tank or damage \| The Budge Nest, level \d+\+\. 2 more are needed\.$/);
await shot('ann', 'call', 1280, 720);
assert.deepEqual(await reached('ann'), { inside: true, hit: [true, true, true] });
await page('ann', "const n = document.createElement('div'); n.className = 'col-notice on'; n.id = 'stand-in'; document.getElementById('coliseum-ui').append(n); return 1");
await until('it makes room for the Colosseum', async () => !(await called('ann')));
await page('ann', "document.getElementById('stand-in').remove(); return 1");
await until('and comes back', () => called('ann'));
await world("bots.cal.send('finder_cancel'); bots.dan.send('finder_cancel'); return 1");
await until('it goes when they do', async () => !(await called('ann')));
await calm();
await world("bots.dan.send('finder_queue', { roles: ['healer'], instances: ['budge'] }); return 1");
await until('Ann is told again', () => called('ann'));
await press('ann', 'Stop telling me');
await until('World 1 knows', () => world("return session('ann').finderMute === true"));
await open('ann');
assert.equal(await page('ann', "return document.querySelector('.gf-hears input').checked"), false);
await page('ann', "document.querySelector('.gf-hears').scrollIntoView({ block: 'center' }); return 1");
await shot('ann', 'panel-calls', 1280, 720);
await page('ann', "document.querySelector('.gf-hears input').click(); g.hud.closePanel(); return 1");
await until('and is told when it is on again', () => world("return session('ann').finderMute === false"));
await world("bots.dan.send('finder_cancel'); return 1");
step('a full group named the roles it lacked; the notice made room, left with them, and could be switched off and on');
}

/* four: out on foot, and the finder is empty */
await page('ann', "const { leaveCave } = await import('/src/world/cave.js'); if (g.world.realm !== 'over') leaveCave(g); return 1");
await until('Ann is outside', () => world("return session('ann').zone !== 'cave'"));
assert.deepEqual(await world('return [srv.world.finder.tickets.size, srv.world.finder.proposals.size]'), [0, 0]);
for (const who of ['ann', 'bea']) {
  assert.deepEqual(await page(who, "return window.__frames.filter((f) => f.type === 'error').map((f) => f.message)"), [], `${who} was refused something`);
  const logs = await (await fetch(`${API}/logs?who=${who}`)).json();
  assert.deepEqual(logs.filter((l) => l.startsWith('PAGEERROR')), []);
}
step('out again, nothing left behind, no refusals and no page errors');
