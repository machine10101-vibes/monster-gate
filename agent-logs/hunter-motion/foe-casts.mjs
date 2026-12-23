// The seven skills that need a foe near, cast at World 1 monsters on a local world while a second hunter watches.
// Checks who is struck, what the server takes off, where a step comes out, and that both screens agree.
// node agent-logs/hunter-motion/foe-casts.mjs [class,class]   (OUT=dir for pictures, PICS=0 to skip them)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const ROOT = '/home/user/monster-gate';
const OUT = process.env.OUT || '/tmp/foe-casts';
const PICS = process.env.PICS !== '0';
const PORT = 4700 + Math.floor(Math.random() * 250);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const { createMonsters } = await import(`${ROOT}/server/content.js`);
const { xpForLevel } = await import(`${ROOT}/src/data/gathering.js`);
const { SKILLS } = await import(`${ROOT}/src/data/skills.js`);
mkdirSync(OUT, { recursive: true });
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  ${detail}` : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ANN = { x: 47, z: 44 };
const BEA = { x: 45, z: 50 };
const base = createMonsters().find((m) => m.id === 'field_boar_4');
// Nine boars in a block ahead of Ann, sturdy and still; the last test gives them their own strength back.
const boars = Array.from({ length: 9 }, (_, i) => {
  const x = 52 + (i % 3) * 3.2; const z = 44 + (Math.floor(i / 3) - 1) * 3.2;
  return { ...base, id: `foe_${i}`, x, z, homeX: x, homeZ: z, hp: 1e6, maxHp: 1e6, dmg: 0, aggro: 0.01, speed: 0.001, respawn: 600 }; // 0 would mean 'not set' to World 1
});
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const srv = await startWorld({ monsters: boars, tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const refusals = [];
const realError = srv.world.actionError.bind(srv.world);
srv.world.actionError = (s, e) => { refusals.push(`${s.name}: ${e?.message}`); return realError(s, e); };
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function openHunter(token, name, cls) {
  const ctx = await browser.newContext({ viewport: { width: 640, height: 360 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { failed += 1; console.log('PAGEERROR', token, e.message); });
  page.on('console', (m) => { if (/remote fx/.test(m.text())) { failed += 1; console.log('REMOTE FX', token, m.text()); } });
  await page.addInitScript((token) => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token }));
  }, token);
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(async ([name, cls]) => {
    const g = window.__game;
    (await import('/src/systems/saveio.js')).freezeSaves(false);
    g.progress.sessionOnly = false;
    if (!g.roster.chars.length) g.roster.create({ name, look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: cls });
    const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, [name, cls]);
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  await page.evaluate((token) => localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token })), token);
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 120000 });
  await page.evaluate(() => {
    const g = window.__game;
    // Software drawing is a frame a second here: the picture is left out except when one is taken.
    window.__draw = g.renderer.render; window.__noDraw = () => {}; g.renderer.render = window.__noDraw;
    window.__seen = []; const sent = g.mmo.sendSkillCast.bind(g.mmo); window.__sent = [];
    g.mmo.sendSkillCast = (...a) => { window.__sent.push(a[0]); return sent(...a); };
    const ft = g.hud.floatText.bind(g.hud); window.__miss = 0;
    g.hud.floatText = (x, y, t, ...r) => { if (t === 'Miss') window.__miss++; return ft(x, y, t, ...r); };
  });
  return page;
}
const place = (page, at, face) => page.evaluate(({ at, face }) => {
  const g = window.__game; const p = g.player;
  p.pos.x = at.x; p.pos.z = at.z; p.pos.y = g.world.heightAt(at.x, at.z);
  const yaw = Math.atan2(face.x - at.x, face.z - at.z); p.yaw = yaw; p.facing?.set?.(Math.sin(yaw), 0, Math.cos(yaw));
  p.vel?.set?.(0, 0, 0); g.mmo.view?.emitMove?.();
}, { at, face });
const session = () => [...srv.world.players.values()].find((p) => p.name === 'Annfoe');
const become = async (page, cls, weapon, spent, passives = []) => {
  // World 1 reads the class from the account's save, which this test world has none of.
  session().classId = cls;
  // The level those talent points come from (one a level, two to start).
  for (const stat of ['strength', 'agility', 'stamina', 'attack', 'defense']) session()[`${stat}Xp`] = xpForLevel(Math.max(1, spent - 1), stat);
  return page.evaluate(({ cls, weapon, spent, passives }) => {
  const g = window.__game; const pr = g.progress; const d = pr.data;
  const ids = Object.values(window.__skills).filter((s) => s.classId === cls && s.kind !== 'passive').map((s) => s.id);
  d.skills = d.skills || {}; d.skills.classId = cls; d.skills.trained = Object.fromEntries(ids.map((id) => [id, true])); d.skills.learned = {};
  const P = Object.getPrototypeOf(pr);
  pr.hasSkill = (id) => ids.includes(id) || passives.includes(id) || P.hasSkill.call(pr, id);
  pr.skillPoints = () => ({ ...P.skillPoints.call(pr), spent });
  pr.hasArrow = () => true; pr.drawArrow = () => true; pr.meetsReq = () => true;
  d.crafted = { ...(d.crafted || {}), [weapon]: true };
  if (d.weapon !== weapon) g.wearPiece(weapon);
  return { cls: pr.classId, weapon: d.weapon, held: g.items[g.sel]?.held };
  }, { cls, weapon, spent, passives });
};
/** Everything back as it was before a cast: foes whole and clear of statuses, the hunter rested. */
async function reset(pages, at = ANN, yaw = 0) {
  for (const m of srv.world.monsters) { m.x = m.homeX; m.z = m.homeZ; m.yaw = yaw; m.goal = null; m.hp = m.maxHp; m.recentHits?.clear?.(); m.stunUntil = 0; m.slowUntil = 0; srv.world.dirtyMonsters.add(m.id); }
  for (const pl of srv.world.players.values()) pl.hp = pl.maxHp || pl.hp;
  await Promise.all(pages.map((pg) => pg.evaluate(() => {
    const g = window.__game; const p = g.player;
    for (const m of g.monsters) if (m) { m.markT = 0; m.poisonT = 0; m.ownPoisonT = 0; m.stun = 0; m.burnT = 0; m.ownBurnT = 0; m.slowT = 0; m.toldFx = {}; }
    p.deathMark = null; p.cds = {}; p.fury = 999; p.mana = 9999; p.maxMana = 9999; p.stamina = 999; p.maxStamina = 999; p.hp = p.maxHp; p.stealthT = 0; p.danceT = 0;
    if (p.state !== 'idle' && !p.dead) p.setState?.('idle', 0);
    window.__sent = []; window.__miss = 0;
  })));
  await place(pages[0], at, { x: 52, z: 44 });
  await sleep(700);
}
/** Cast, and watch the hunter's own figure until the cast is over. */
const cast = (page, id, before) => page.evaluate(async ({ id, before }) => {
  const g = window.__game; const p = g.player; const { castSkill } = await import('/src/systems/skillcast.js');
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  if (before === 'poison') {
    const near = g.monsters.filter((m) => m?.serverId && !m.dead).sort((a, b) => Math.hypot(a.x - p.pos.x, a.z - p.pos.z) - Math.hypot(b.x - p.pos.x, b.z - p.pos.z));
    for (const m of near.slice(0, 3)) m.afflict('poison', 6, 3);
    for (let i = 0; i < 12; i++) await frame();
  }
  const out = { bad: [], frames: 0, anim: null, alive: !p.dead };
  // The foe it should go for: the nearest before the cast (a step may come out nearer to another).
  const aim = g.monsters.filter((m) => m?.serverId && !m.dead).sort((a, b) => Math.hypot(a.x - p.pos.x, a.z - p.pos.z) - Math.hypot(b.x - p.pos.x, b.z - p.pos.z))[0]?.serverId;
  const st0 = p.stamina;
  out.ok = castSkill(g, id); out.dur = p.castT; out.anim = p.castAnim; out.spent = Math.round(st0 - p.stamina); out.cd = (p.cds[id] || 0) > 0;
  const t0 = performance.now();
  while (p.castT > 0 && performance.now() - t0 < 6000) {
    await frame(); out.frames++;
    for (const j of ['legL', 'legR', 'kneeL', 'kneeR', 'armL', 'armR', 'elbowR', 'hip', 'upper', 'head', 'heldSlot']) if (!p.model[j].quaternion.toArray().every(Number.isFinite)) out.bad.push(j);
    out.headDown = Math.max(out.headDown || 0, p.model.head.rotation.x);
  }
  out.over = !(p.castT > 0);
  const foes = g.monsters.filter((m) => m?.serverId && !m.dead).map((m) => ({ id: m.serverId, d: Math.hypot(m.x - p.pos.x, m.z - p.pos.z), x: m.x, z: m.z, yaw: m.yaw, mark: +(m.markT || 0).toFixed(1), poison: +(m.poisonT || 0).toFixed(1) })).sort((a, b) => a.d - b.d);
  return { ...out, aim, x: p.pos.x, z: p.pos.z, yaw: p.yaw, y: p.pos.y, ground: g.world.heightAt(p.pos.x, p.pos.z), foes, sent: window.__sent, miss: window.__miss, state: p.state };
}, { id, before });
/** What Bea's screen shows of Ann meanwhile. */
const watch = (page, id, ms) => page.evaluate(({ id, ms }) => new Promise((done) => {
  const g = window.__game; const out = { played: 0, bad: 0, stunned: {}, marked: {}, poisoned: {}, last: null }; const t0 = performance.now();
  const tick = () => {
    const r = [...(g.worldView?.actors?.values?.() || [])].map((a) => a.remote).find((a) => a?.name === 'Annfoe');
    if (r) {
      if (r.body?.castT > 0 && r.body.castAnim === id) out.played++;
      for (const j of ['legL', 'legR', 'armL', 'armR', 'upper', 'head']) if (r.model?.[j] && !r.model[j].quaternion.toArray().every(Number.isFinite)) out.bad++;
      out.last = { x: r.x, z: r.z, yaw: r.yaw };
    }
    for (const m of g.monsters) if (m?.serverId) { if (m.stun > 0) out.stunned[m.serverId] = 1; if (m.markT > 0) out.marked[m.serverId] = 1; if (m.poisonT > 0) out.poisoned[m.serverId] = 1; }
    if (performance.now() - t0 < ms) requestAnimationFrame(tick);
    else { out.poisonLeft = g.monsters.filter((m) => m?.serverId && m.poisonT > 0).length; out.hp = Object.fromEntries(g.monsters.filter((m) => m?.serverId).map((m) => [m.serverId, m.hp])); done(out); }
  };
  tick();
}), { id, ms });
const lost = () => Object.fromEntries(srv.world.monsters.filter((m) => m.hp < m.maxHp).map((m) => [m.id, m.maxHp - m.hp]));
const refused = (page, id, how) => page.evaluate(async ({ id, how }) => {
  const g = window.__game; const p = g.player; const { castSkill } = await import('/src/systems/skillcast.js');
  const all = g.monsters; if (how === 'none') g.monsters = [];
  const b = [p.mana, p.stamina, p.fury]; const n = window.__sent.length; const c = p.castT;
  const ok = castSkill(g, id); g.monsters = all;
  return !ok && b.every((v, i) => v === [p.mana, p.stamina, p.fury][i]) && !(p.cds[id] > 0) && window.__sent.length === n && p.castT === c;
}, { id, how });
/** The damage World 1 takes for a plain 50 blow of a spell, which never misses. */
async function blow(page, foe) {
  const m = srv.world.monsters.find((x) => x.id === foe); const h = m.hp;
  await page.evaluate((foe) => { const g = window.__game; g.strikeMonster(g.monsters.find((x) => x?.serverId === foe), 50, 0, 0, 0, false, 'spell'); }, foe);
  await sleep(350); return h - m.hp;
}
async function picture(ann, bea, id, before, tag) {
  await reset([ann, bea]);
  await Promise.all([ann, bea].map((p) => p.evaluate(() => { const g = window.__game; g.renderer.render = window.__draw; })));
  await sleep(1500);
  await ann.evaluate(async ({ id, before }) => {
    const g = window.__game; const { castSkill } = await import('/src/systems/skillcast.js');
    if (before) for (const m of g.monsters.filter((m) => m?.serverId && !m.dead).slice(0, 3)) m.afflict('poison', 6, 3);
    castSkill(g, id);
  }, { id, before });
  for (let i = 0; i < 2; i++) await Promise.all([ann.screenshot({ path: `${OUT}/${tag}-${id}-own${i}.png`, timeout: 60000 }), bea.screenshot({ path: `${OUT}/${tag}-${id}-seen${i}.png`, timeout: 60000 })]);
  await Promise.all([ann, bea].map((p) => p.evaluate(() => { const g = window.__game; g.renderer.render = window.__noDraw; })));
}

const KIT = { ranger: ['budgebow', 'budgecrossbow'], rogue: ['budgedual', 'irondagger'], mage: ['budgewand', 'budgestaff'], paladin: [], warrior: [] };
const TODO = { ranger: ['markedprey', 'venomburst'], rogue: ['shadowstep', 'deathmark'], mage: ['chainlightning', 'stormcall', 'tempest'], paladin: [], warrior: [] };
const STRUCK = { markedprey: 0, venomburst: 3, shadowstep: 0, deathmark: 1, chainlightning: 4, stormcall: 5, tempest: 8 };
const EDGE = { shadowstep: 9.6, deathmark: 10.6 };
const angle = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

try {
  const only = process.argv[2]?.split(',') || Object.keys(KIT);
  const [ann, bea] = await Promise.all([openHunter('ann', 'Annfoe', only[0]), openHunter('bea', 'Beafoe', 'warrior')]);
  for (const p of [ann, bea]) await p.evaluate(async () => { window.__skills = (await import('/src/data/skills.js')).SKILLS; });
  await place(bea, BEA, { x: 52, z: 44 });
  await place(ann, ANN, { x: 52, z: 44 });
  await sleep(2500);
  console.log('foes on both screens', JSON.stringify(await Promise.all([ann, bea].map((p) => p.evaluate(() => window.__game.monsters.filter((m) => m?.serverId && !m.dead).length)))));
  for (const cls of only) for (const [w, weapon] of KIT[cls].entries()) {
    for (const spent of w ? [0] : [0, 40]) {
      console.log(`\n== ${cls} ${JSON.stringify(await become(ann, cls, weapon, spent))} talent points spent ${spent}`);
      await sleep(1800);
      for (const id of TODO[cls]) {
        const before = id === 'venomburst' ? 'poison' : null;
        await reset([ann, bea]);
        const tag = `${id} (${weapon}, ${spent} points)`;
        if (!spent) {
          const none = await refused(ann, id, 'none'); const clean = before ? await refused(ann, id, 'clean') : true;
          check(`${tag}: refused with no foe, at no cost`, none && clean);
        }
        refusals.length = 0;
        const [own, seen] = await Promise.all([cast(ann, id, before), watch(bea, id, 2600)]);
        await sleep(300);
        const hits = lost(); const n = Object.keys(hits).length;
        check(`${tag}: cast plays through with sound joints`, own.ok && own.anim === id && own.over && own.frames > 4 && !own.bad.length && own.state !== 'cast', `${own.dur?.toFixed(2)} s, ${own.frames} frames${own.alive ? '' : ', HUNTER WAS DEAD'}`);
        check(`${tag}: World 1 takes the damage off the right foes`, n === STRUCK[id] || (own.miss > 0 && n + own.miss === STRUCK[id]), `${JSON.stringify(hits)}${own.miss ? ` misses ${own.miss}` : ''}`);
        check(`${tag}: nothing refused by World 1`, !refusals.length, refusals.join('; '));
        check(`${tag}: the other hunter sees the same cast`, seen.played > 0 && !seen.bad && own.sent.join() === id, `${seen.played} frames`);
        const wrongHp = srv.world.monsters.filter((m) => seen.hp[m.id] !== m.hp).length;
        check(`${tag}: foes' health is the same on the other screen`, wrongHp === 0, wrongHp ? `${wrongHp} differ` : '');
        if (['stormcall', 'tempest'].includes(id)) check(`${tag}: struck foes are stunned on the other screen`, Object.keys(seen.stunned).length === STRUCK[id], `${Object.keys(seen.stunned).length}`);
        if (before) check(`${tag}: the poison is spent on both screens`, Object.keys(seen.poisoned).length === 3 && !seen.poisonLeft && own.foes.every((f) => !f.poison), `seen poisoned ${Object.keys(seen.poisoned).length}, left ${seen.poisonLeft}`);
        if (id === 'markedprey' || id === 'deathmark') {
          const m = own.foes.find((f) => f.mark); check(`${tag}: one foe marked on both screens`, !!m && own.foes.filter((f) => f.mark).length === 1 && Object.keys(seen.marked).join() === m.id && m.id === own.aim, m?.id);
          if (m) { const a = await blow(ann, m.id); const b = await blow(ann, own.foes.find((f) => !f.mark).id); check(`${tag}: the marked foe takes more`, a > b, `${a} against ${b}`); }
        }
        if (EDGE[id] && !spent) for (const [far, yaw] of [[5, 0], [EDGE[id], 2.2], [EDGE[id], 4.5]]) {
          await reset([ann, bea], { x: 52, z: 47.2 + far }, yaw);
          refusals.length = 0;
          const [o, s] = await Promise.all([cast(ann, id), watch(bea, id, 1800)]);
          const f = o.foes.find((x) => x.id === o.aim); const ses = session();
          const behind = Math.sin(f.yaw) * (o.x - f.x) + Math.cos(f.yaw) * (o.z - f.z);
          const off = angle(o.yaw, Math.atan2(f.x - o.x, f.z - o.z));
          check(`${tag}: from ${far} m, comes out behind the foe and facing it`, o.ok && behind < -0.6 && f.d < 2.6 && off < 0.15 && Math.abs(o.y - o.ground) < 0.3, `${f.d.toFixed(2)} m, ${behind.toFixed(2)} along its facing, ${(off * 57.3).toFixed(0)} deg off, foe yaw ${f.yaw.toFixed(1)}`);
          check(`${tag}: from ${far} m, World 1 and the other screen have the hunter there`, !refusals.length && Math.hypot(ses.x - o.x, ses.z - o.z) < 0.3 && Math.hypot(s.last.x - o.x, s.last.z - o.z) < 0.3, `server ${Math.hypot(ses.x - o.x, ses.z - o.z).toFixed(2)} m, seen ${Math.hypot(s.last.x - o.x, s.last.z - o.z).toFixed(2)} m ${refusals.join('; ')}`);
        }
        if (PICS && !spent) await picture(ann, bea, id, before, weapon);
      }
    }
  }
  if (only.includes('rogue')) {
    await become(ann, 'rogue', 'irondagger', 0); await sleep(1500);
    // A tree stands on the straight line to a foe that faces the hunter (foe_6).
    for (const id of TODO.rogue) for (const far of [3, 5, 9.6]) {
      await reset([ann, bea], { x: 52, z: 47.2 + far }, 0); refusals.length = 0;
      const o = await cast(ann, id); await sleep(300);
      const f = o.foes.find((x) => x.id === o.aim);
      check(`${id}: round a tree to the back of a foe that faces the hunter, from ${far} m`, o.ok && o.z - f.z < -0.6 && f.d < 2.6 && !refusals.length, `${(o.z - f.z).toFixed(2)} along its facing ${refusals.join('; ')}`);
    }
    // From the far edge of Death Mark's reach, over and over: World 1 must always have the hunter there first.
    let far = 0; let missed = 0;
    for (let k = 0; k < 8; k++) {
      await reset([ann, bea], { x: 52, z: 57.8 }, 2.2); refusals.length = 0;
      const o = await cast(ann, 'deathmark'); await sleep(250);
      if (refusals.length) far++; else if (o.miss) missed++;
    }
    check('deathmark from 10.6 m, eight times: World 1 never says out of range', far === 0, `${far} refused, ${missed} missed as a blade can`);
    for (const id of TODO.rogue) {
      await reset([ann, bea], { x: 41.4, z: 44 }); refusals.length = 0;
      const o = await cast(ann, id); await sleep(300);
      check(`${id}: a foe up a cliff is refused at no cost`, !o.ok && Math.hypot(o.x - 41.4, o.z - 44) < 0.05 && !o.spent && !o.cd && !o.sent.length && !Object.keys(lost()).length && !refusals.length, `spent ${o.spent}`);
    }
    for (const blade of ['orcdagger', 'piratedagger', 'budgeblade']) {
      await become(ann, 'rogue', blade, 41, ['coldblood', 'honededge']); await sleep(1800);
      let o; let hit;
      for (let k = 0; k < 6 && !(hit > 0 || refusals.length); k++) { await reset([ann, bea]); refusals.length = 0; o = await cast(ann, 'deathmark'); await sleep(300); hit = Object.values(lost())[0]; }
      check(`deathmark with ${blade}, 41 talent points and Cold Blood: World 1 takes the blow`, hit > 200 && !refusals.length, `${hit} ${refusals.join('; ')}`);
      refusals.length = 0;
    }
  }
  if (only.includes('mage')) {
    // The weakest wand, every point spent and the best robes, book and jewels (their sum): past what the wand allows.
    await become(ann, 'mage', 'budgewand', 63); await sleep(1500);
    await ann.evaluate(() => {
      const pr = window.__game.progress; const l = pr.data.skills.learned;
      for (const [id, n] of Object.entries({ searing: 2, wintersbite: 2, voltage: 2, wildfire: 3, permafrost: 3, stormborn: 3 })) l[id] = n;
      const own = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(pr), 'gearBonus').get;
      Object.defineProperty(pr, 'gearBonus', { configurable: true, get() { const b = own.call(this); return { ...b, spell: b.spell + 0.93 }; } });
    });
    for (const id of TODO.mage) {
      await reset([ann, bea]); refusals.length = 0;
      const o = await cast(ann, id); await sleep(300);
      const most = Math.max(0, ...Object.values(lost()));
      check(`${id} with the weakest wand and everything else at its best: World 1 takes it`, o.ok && most > 120 && !refusals.length, `${most} ${refusals[0] || ''}`);
    }
    await ann.evaluate(() => { delete window.__game.progress.gearBonus; });
  }
  // The weakest weapon, every point spent, the best gear (its sum), Strength 62 and the class's buffs.
  const BEST = {
    mage: { weapon: 'budgewand', has: ['immolate', 'shatter'], ranks: { searing: 2, wintersbite: 2, voltage: 2, wildfire: 3, permafrost: 3, stormborn: 3 }, buffs: {}, near: 3, casts: [['meteor'], ['glacier'], ['thunderclap']] },
    paladin: { weapon: 'copperspear', has: ['wrathoflight', 'reckoning'], ranks: { purity: 2, sanctified: 3, vindication: 3, zealotsward: 2 }, buffs: { mightT: 8 }, near: 1.7,
      casts: [['crusader'], ['divinestorm'], ['smite'], ['judgment'], ['hammerofwrath'], ['holynova'], ['lightbringer'], ['lightbringer', true]] },
    warrior: { weapon: 'copperspear', has: ['bloodlust', 'savage', 'rampage', 'thickhide'], ranks: { ferocity: 2, crushingblows: 2, primal: 3, vengefulguard: 2 }, buffs: { warcryT: 8, avatarT: 8 }, near: 1.7,
      casts: [['bloodstorm'], ['earthquake'], ['shieldbash'], ['whirlwind'], ['cleave'], ['shieldslam'], ['hurlaxe'], ['execute'], ['execute', true], ['worldsplitter']] },
    ranger: { weapon: 'budgecrossbow', has: ['deadeye', 'killshot', 'piercingshots'], ranks: { noxious: 2, steadyhand: 2, lethality: 3, feralbond: 3 }, buffs: { packT: 8, stillT: 9 }, near: 4,
      casts: [['howl'], ['plaguearrow'], ['aimedshot'], ['snipe'], ['multishot'], ['venomburst'], ['wildhunt'], ['heartseeker']] },
  };
  for (const cls of only.filter((c) => BEST[c])) {
    const b = BEST[cls];
    await become(ann, cls, b.weapon, 63, b.has); await sleep(1800);
    await ann.evaluate((ranks) => {
      const pr = window.__game.progress; const l = pr.data.skills.learned;
      Object.assign(l, ranks);
      const own = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(pr), 'gearBonus').get;
      Object.defineProperty(pr, 'gearBonus', { configurable: true, get() { const b = own.call(this); return { ...b, spell: b.spell + 0.93, melee: b.melee + 0.31, ranged: b.ranged + 0.31 }; } });
      const level = pr.level.bind(pr); pr.level = (x) => (x === 'strength' ? 62 : level(x));
    }, b.ranks);
    // Then a plain blow of the weapon, and one that sets off Godslayer's judgment.
    for (const [id, weak] of [...b.casts, ['swing'], ['judgment of a swing']]) {
      let most = 0;
      // A weapon can miss: up to six tries for one that lands.
      for (let k = 0; k < 6 && !(most > 0 || refusals.length && k); k++) {
        refusals.length = 0;
        const foe = srv.world.monsters.find((m) => m.id === 'foe_6');
        await reset([ann, bea], { x: foe.homeX, z: foe.homeZ - b.near });
        await place(ann, { x: foe.homeX, z: foe.homeZ - b.near }, { x: foe.homeX, z: foe.homeZ });
        if (weak) { for (const m of srv.world.monsters) { m.hp = Math.floor(m.maxHp * 0.3); srv.world.dirtyMonsters.add(m.id); } await sleep(500); }
        const was = Object.fromEntries(srv.world.monsters.map((m) => [m.id, m.hp]));
        await ann.evaluate((buffs) => { const p = window.__game.player; Object.assign(p, buffs); p.cds = {}; p.mana = p.maxMana; }, b.buffs);
        if (/swing/.test(id)) {
          await ann.evaluate(async (proc) => {
            const g = window.__game; const p = g.player; const { onEnchantHit } = await import('/src/systems/enchanting.js');
            const { ENCHANTS } = await import('/src/data/enchanting.js'); const strike = g.strikeMonster;
            if (proc) g.strikeMonster = function (m, dmg, ...r) {
              const ok = strike.call(this, m, dmg, ...r);
              if (ok && r[4] !== 'spell') { this.enchantState = { ...this.enchantState, weapon: ENCHANTS.find((e) => e.id === 'godslayer') }; onEnchantHit(this, m, dmg, 'melee', () => 0); }
              return ok;
            };
            p.combo = 2; p.doAttackHit(g.items[g.sel]);
            const t0 = performance.now(); while (performance.now() - t0 < 900) await new Promise((r) => requestAnimationFrame(r));
            g.strikeMonster = strike;
          }, id !== 'swing');
        } else await cast(ann, id, id === 'venomburst' ? 'poison' : null);
        await sleep(id === 'meteor' ? 2200 : 900);
        most = Math.max(0, ...srv.world.monsters.map((m) => was[m.id] - m.hp));
      }
      check(`${cls}: ${id}${weak ? ' on a weakened foe' : ''} with the weakest weapon and the rest at its best: World 1 takes it`, most > 0 && !refusals.length, `${most} ${refusals[0] || ''}`);
    }
    await ann.evaluate(() => { delete window.__game.progress.gearBonus; delete window.__game.progress.level; });
  }
  // A real fight: the boars get their own strength, chase and hit back, and the skills are cast until they fall.
  for (const cls of only.filter((c) => TODO[c].length)) {
    await become(ann, cls, KIT[cls][0], 10); await sleep(1500);
    for (const m of srv.world.monsters) Object.assign(m, { dead: false, hp: base.hp, maxHp: base.hp, dmg: base.dmg, aggro: 14, speed: base.speed, x: m.homeX, z: m.homeZ, state: 'idle', corpse: null, respawnAt: 0 });
    await reset([ann, bea]); refusals.length = 0;
    const heal = setInterval(() => { const x = session(); if (x?.hp > 0) x.hp = x.maxHp || x.hp; }, 40);
    const fight = await ann.evaluate(async (ids) => {
      const g = window.__game; const p = g.player; const { castSkill } = await import('/src/systems/skillcast.js');
      const frame = () => new Promise((r) => requestAnimationFrame(r)); const out = { casts: {}, hurt: 0, bad: 0 }; let hp = p.hp;
      const t0 = performance.now();
      while (performance.now() - t0 < 14000) {
        for (const id of ids) {
          p.cds = {}; p.mana = 9999; p.stamina = 999; p.fury = 999;
          const near = g.monsters.filter((m) => m?.serverId && !m.dead && Math.hypot(m.x - p.pos.x, m.z - p.pos.z) < 9);
          if (id === 'venomburst') near.forEach((m) => m.afflict('poison', 6, 3));
          if (castSkill(g, id)) out.casts[id] = (out.casts[id] || 0) + 1;
          const t = performance.now();
          while (p.castT > 0 || performance.now() - t < 350) { await frame(); if (p.hp < hp) out.hurt++; hp = p.hp; if (!p.model.armR.quaternion.toArray().every(Number.isFinite)) out.bad++; if (performance.now() - t > 3000) break; }
        }
      }
      return { ...out, hp: Math.round(p.hp), max: p.maxHp, dead: !!p.dead };
    }, TODO[cls]);
    await sleep(1200); clearInterval(heal);
    const down = srv.world.monsters.filter((m) => m.dead || m.hp <= 0).map((m) => m.id);
    const gone = await Promise.all([ann, bea].map((p) => p.evaluate((ids) => ids.filter((id) => { const m = window.__game.monsters.find((x) => x?.serverId === id); return m && !m.dead; }).length, down)));
    check(`${cls}: a real fight with boars that hit back`, down.length > 0 && !fight.bad && !fight.dead && gone.every((n) => n === 0), `${JSON.stringify(fight)}, ${down.length} killed, still standing on a screen ${gone}`);
    check(`${cls}: World 1 took every honest hit`, refusals.filter((r) => !/not alive/.test(r)).length === 0, [...new Set(refusals)].join('; '));
  }
} catch (e) {
  failed += 1;
  console.log('ERROR', e.stack);
} finally {
  await browser.close();
  await srv.close();
  await vite.close();
  console.log(failed ? `${failed} FAILED` : 'ALL PASS');
  process.exit(failed ? 1 : 0);
}
