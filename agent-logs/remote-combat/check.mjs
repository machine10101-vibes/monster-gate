// Two hunters on a local World 1: Ann swings, shoots and casts every skill of every class, Bea watches.
// For each action it counts what each screen draws (effect calls, projectiles, the hunter's poses) so a gap
// between what Ann sees and what Bea sees shows up per skill. Run: node agent-logs/remote-combat/check.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
// ROOT: the source tree to serve (a frozen copy keeps edits elsewhere from reloading the pages mid-run).
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || '/tmp';
const PORT = Number(process.env.PORT || 4333);
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const PICK = process.env.PICK ? process.env.PICK.split(',') : null;
const NOSWING = !!process.env.NOSWING;
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const { createMonsters } = await import(`${ROOT}/server/content.js`);
const { SKILLS } = await import(`${ROOT}/src/data/skills.js`);

const SPOT = { x: 52, z: 44 };
const ANN = { x: SPOT.x - 5, z: SPOT.z };
const BEA = { x: SPOT.x - 5, z: SPOT.z + 7 };
const base = createMonsters().find((m) => m.id === 'field_boar_4');
// A boar that never fights back and never dies: something for the skills to aim at, the same on both screens.
const boar = { ...base, id: 'field_boar_4', hp: 9e6, maxHp: 9e6, dmg: 0, aggro: 0, speed: 0, respawn: 1 };

const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const srv = await startWorld({ monsters: [boar], tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function openHunter(token, name) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 225 } });
  const page = await ctx.newPage();
  const logs = [];
  page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') logs.push(`${m.type()} ${m.text()}`); });
  await page.addInitScript((token) => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token }));
  }, token);
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(async (name) => {
    const g = window.__game;
    (await import('/src/systems/saveio.js')).freezeSaves(false);
    g.progress.sessionOnly = false;
    if (!g.roster.chars.length) g.roster.create({ name, look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, name);
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  await page.evaluate((token) => localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token })), token);
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 120000 });
  return { ctx, page, logs, name };
}

/** Count every effect call, projectile and pose on this screen. */
async function instrument(page) {
  await page.evaluate(() => {
    const g = window.__game;
    const C = window.__fxc = { calls: {}, proj: [], states: {}, got: [], sent: [], on: false };
    const skip = new Set(['constructor', 'update', 'tick', 'step', 'render', 'n', 'clear', 'reset', 'dispose']);
    const wrap = (obj, name) => {
      if (!obj || obj.__fxWrapped) return;
      const keys = new Set();
      for (let o = obj; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) for (const k of Object.getOwnPropertyNames(o)) keys.add(k);
      for (const k of keys) {
        if (skip.has(k)) continue;
        let f;
        try { f = obj[k]; } catch { continue; }
        if (typeof f !== 'function') continue;
        obj[k] = function (...a) { if (C.on) { const key = `${name}.${k}`; C.calls[key] = (C.calls[key] || 0) + 1; } return f.apply(this, a); };
      }
      obj.__fxWrapped = true;
    };
    wrap(g.vfx, 'vfx');
    wrap(g.fx, 'fx');
    const sp = g.spawnProjectile.bind(g);
    g.spawnProjectile = (o) => { if (C.on) C.proj.push(`${o.kind || '?'}${o.proj ? `:${o.proj}` : ''}${o.skill ? `@${o.skill}` : ''}`); return sp(o); };
    const watch = () => {
      if (C.on) {
        const who = C.who === 'self' ? g.player : [...(g.worldView?.actors?.values?.() || [])].map((r) => r.remote).find((r) => r?.name === C.who)?.body;
        if (who) { const s = `${who.state}${who.castKind ? `:${who.castKind}` : ''}`; C.states[s] = (C.states[s] || 0) + 1; }
      }
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
    // What this screen sent World 1 about its own swings and casts.
    for (const k of ['sendSwing', 'sendSkillCast']) {
      const f = g.mmo[k].bind(g.mmo);
      g.mmo[k] = (...a) => { const r = f(...a); if (C.on) C.sent.push(`${k.replace('send', '')}:${typeof a[0] === 'string' ? a[0] : a[0]?.combo}${r ? '' : '(not sent)'}`); return r; };
    }
    // What World 1 told this screen about other hunters' swings and casts.
    const v = g.worldView;
    for (const k of ['playRemoteSwing', 'playRemoteSkill', 'playRemoteFlourish']) {
      const f = v[k].bind(v);
      v[k] = (msg) => { if (C.on) C.got.push(`${k.replace('playRemote', '')}:${msg?.skill || msg?.k || msg?.combo}`); return f(msg); };
    }
  });
}
const startCount = (page, who) => page.evaluate((who) => { const C = window.__fxc; C.calls = {}; C.proj = []; C.states = {}; C.got = []; C.sent = []; C.who = who; C.on = true; }, who);
const stopCount = (page) => page.evaluate(() => { const C = window.__fxc; C.on = false; return { calls: C.calls, proj: C.proj, states: C.states, got: C.got, sent: C.sent }; });

const place = (page, at, faceTo) => page.evaluate(({ at, faceTo }) => {
  const g = window.__game; const p = g.player;
  p.pos.x = at.x; p.pos.z = at.z; p.pos.y = g.world.heightAt(at.x, at.z);
  if (faceTo) { const yaw = Math.atan2(faceTo.x - at.x, faceTo.z - at.z); p.yaw = yaw; p.facing?.set?.(Math.sin(yaw), 0, Math.cos(yaw)); if (p.obj) p.obj.rotation.y = yaw; }
  p.vel?.set?.(0, 0, 0);
  g.mmo.view?.emitMove?.();
}, { at, faceTo });

/** Make Ann a hunter of this class with every active skill, holding this weapon, never short of fury, spirit or breath. */
const becomeClass = (page, cls, weapon, skills) => page.evaluate(({ cls, weapon, skills }) => {
  const g = window.__game; const pr = g.progress; const d = pr.data;
  d.skills = d.skills || {};
  d.skills.classId = cls;
  d.skills.trained = Object.fromEntries(skills.map((id) => [id, true]));
  d.skills.learned = {};
  const real = pr.hasSkill.bind(pr);
  pr.hasSkill = (id) => skills.includes(id) || real(id);
  pr.hasArrow = () => true; pr.drawArrow = () => true; pr.meetsReq = () => true;
  d.crafted = { ...(d.crafted || {}), [weapon]: true };
  if (d.weapon !== weapon) g.wearPiece(weapon);
  g.player.stealthT = 0;
  return { cls: pr.classId, weapon: d.weapon, held: g.items[g.sel]?.held };
}, { cls, weapon, skills });

const refill = (page) => page.evaluate(() => {
  const p = window.__game.player;
  p.cds = {}; p.fury = 999; p.mana = 9999; p.maxMana = Math.max(p.maxMana || 0, 9999); p.stamina = 999; p.maxStamina = Math.max(p.maxStamina || 0, 999);
  p.hp = p.maxHp; if (p.state !== 'idle' && !p.dead) p.setState?.('idle', 0);
  for (const k of ['stealthT', 'danceT', 'blurT', 'evasionT', 'sprintT']) p[k] = 0;
});

const cast = (page, id) => page.evaluate(async (id) => {
  const { castSkill } = await import('/src/systems/skillcast.js');
  return castSkill(window.__game, id);
}, id);
const swing = (page) => page.evaluate(() => { const g = window.__game; return g.player.tryAttack(g.items[g.sel]); });
const beaSeesAnn = (page) => page.evaluate(() => {
  const r = [...(window.__game.worldView?.actors?.values?.() || [])].map((x) => x.remote).find((x) => x?.name === 'Annfx');
  return r ? { cls: r.look?.cls, held: r.body?.heldKind, ready: !!r.ready, fxWarned: !!r.fxWarned, x: +r.x?.toFixed(1), z: +r.z?.toFixed(1) } : null;
});

const CLASSES = {
  warrior: { weapon: 'orcblade', alt: ['budgegreatsword', 'budgedual'] },
  paladin: { weapon: 'budgemaul', alt: ['budgegreatsword'] },
  ranger: { weapon: 'budgebow', alt: ['budgeshortbow', 'budgecrossbow', 'volcbow', 'yetishortbow', 'darkbow', 'grandcrossbow'] },
  mage: { weapon: 'budgestaff', alt: ['budgewand', 'darkwand', 'yetistaff', 'volcwand', 'bellstaff', 'skyrwand', 'darkstaff', 'grimstaff', 'quagwand', 'velthstaff', 'morrowstaff', 'bonestaff', 'skyrstaff'] },
  rogue: { weapon: 'budgedual', alt: ['darkdual'] },
};

const NEEDS = {
  // A poisoned foe, poisoned the way a hit poisons it (Monster.afflict), which tells the other screens too.
  venomburst: () => {
    const g = window.__game;
    const m = g.monsters.find((x) => x.serverId && !x.dead);
    m?.afflict?.('poison', 6, 3);
    return { id: m?.serverId, poisonT: m?.poisonT };
  },
};
const rows = [];
function compare(kind, id, own, seen, extra = {}) {
  const sum = (c) => Object.values(c).reduce((a, b) => a + b, 0);
  const missing = Object.keys(own.calls).filter((k) => !seen.calls[k]);
  const ownN = sum(own.calls); const seenN = sum(seen.calls);
  const ses = [...srv.world.players.values()].find((p) => p.name === 'Annfx');
  extra.srvHp = ses ? `${Math.round(ses.hp)}/${Math.round(ses.maxHp || 0)}` : '?';
  const row = { ownCalls: own.calls, seenCalls: seen.calls, got: seen.got, kind, id, own: ownN, seen: seenN, ratio: ownN ? +(seenN / ownN).toFixed(2) : null, projOwn: own.proj.length, projSeen: seen.proj.length, missing, ownStates: Object.keys(own.states), seenStates: Object.keys(seen.states), ...extra };
  rows.push(row);
  const bad = (ownN > 0 && seenN < ownN * 0.5) || seen.proj.length < own.proj.length || missing.length > 2;
  console.log(`${bad ? 'GAP ' : 'ok  '} ${kind.padEnd(6)} ${id.padEnd(16)} own ${String(ownN).padStart(4)} seen ${String(seenN).padStart(4)} proj ${own.proj.length}/${seen.proj.length}${missing.length ? `  missing: ${missing.join(' ')}` : ''}  states ${row.ownStates.join(',')} | ${row.seenStates.join(',')}  got ${(seen.got || []).join(' ')}  annHp ${extra.annHp} srv ${extra.srvHp}  sent ${(own.sent || []).join(' ')}`);
  return row;
}

const gameTime = (page) => page.evaluate(() => window.__game.time);
/** Wait until both screens' game clocks have run `secs` (a slow software-rendered page runs its clock slower than the wall). */
async function waitGame(pages, secs) {
  const t0 = await Promise.all(pages.map(gameTime));
  const start = Date.now();
  for (;;) {
    const t = await Promise.all(pages.map(gameTime));
    if (t.every((v, i) => v - t0[i] >= secs) || Date.now() - start > 30000) return;
    await sleep(150);
  }
}
/** Keep Ann alive on her screen and on World 1: the test is about what is drawn, not about who wins. */
function heal() {
  const ses = [...srv.world.players.values()].find((p) => p.name === 'Annfx');
  if (ses && ses.hp > 0) ses.hp = ses.maxHp || ses.hp;
}
setInterval(heal, 100).unref?.();

async function measure(ann, bea, act, wait = 1.7) {
  await startCount(ann.page, 'self');
  await startCount(bea.page, 'Annfx');
  const ok = await act();
  await waitGame([ann.page, bea.page], wait);
  const own = await stopCount(ann.page);
  const seen = await stopCount(bea.page);
  return { ok, own, seen };
}

try {
  const ann = await openHunter('ann', 'Annfx');
  const bea = await openHunter('bea', 'Beafx');
  await instrument(ann.page);
  await instrument(bea.page);
  await place(bea.page, BEA, ANN);
  await place(ann.page, ANN, SPOT);
  for (const [cls, kit] of Object.entries(CLASSES)) {
    if (ONLY && !ONLY.includes(cls)) continue;
    const skills = Object.values(SKILLS).filter((s) => s.classId === cls && s.kind !== 'passive').map((s) => s.id);
    console.log(`\n== ${cls}`, JSON.stringify(await becomeClass(ann.page, cls, kit.weapon, skills)));
    await sleep(2500);
    console.log('   Bea sees Ann as', JSON.stringify(await beaSeesAnn(bea.page)));
    // Basic attacks with each weapon of the class.
    for (const w of NOSWING ? [] : [kit.weapon, ...kit.alt]) {
      await becomeClass(ann.page, cls, w, skills);
      await sleep(1600);
      for (let i = 0; i < Number(process.env.REPEAT || 2); i++) {
        await refill(ann.page); await place(ann.page, ANN, SPOT); await sleep(300);
        const r = await measure(ann, bea, () => swing(ann.page), 1.3);
        const annHp = await ann.page.evaluate(() => `${Math.round(window.__game.player.hp)}/${window.__game.player.maxHp}${window.__game.player.dead ? ' dead' : ''}`);
        compare('swing', `${w}#${i}`, r.own, r.seen, { ok: r.ok, annHp });
      }
    }
    await becomeClass(ann.page, cls, kit.weapon, skills);
    await sleep(1600);
    for (const id of skills) {
      if (PICK && !PICK.includes(id)) continue;
      await refill(ann.page);
      await place(ann.page, ANN, SPOT);
      await sleep(400);
      // A skill that needs something done first (Venom Burst: a poisoned foe) gets it, uncounted.
      if (NEEDS[id]) {
        console.log(`     before ${id}:`, JSON.stringify(await ann.page.evaluate(NEEDS[id])));
        await waitGame([ann.page, bea.page], 0.6);
        await refill(ann.page);
        console.log('     Bea\'s boar:', JSON.stringify(await bea.page.evaluate(() => window.__game.monsters.filter((m) => m.serverId).map((m) => ({ id: m.serverId, poisonT: +(m.poisonT || 0).toFixed(1) })))));
      }
      const r = await measure(ann, bea, () => cast(ann.page, id), 2.2);
      if (!r.ok) console.log(`     (${id} was refused on Ann's screen)`);
      compare('skill', id, r.own, r.seen, { ok: r.ok });
      if (NEEDS[id]) {
        // The burst spends the poison: it must stop on Bea's screen too, not keep bubbling there.
        const poison = (page) => page.evaluate(() => window.__game.monsters.filter((m) => m.serverId).map((m) => ({ id: m.serverId, poisonT: +(m.poisonT || 0).toFixed(1) })));
        const own = await poison(ann.page); const seen = await poison(bea.page);
        const ended = seen.every((m) => m.poisonT === 0) && own.every((m) => m.poisonT === 0);
        console.log(`     after ${id}: Ann's boar ${JSON.stringify(own)}  Bea's boar ${JSON.stringify(seen)}  ${ended ? 'ok' : 'STILL POISONED'}`);
        rows.push({ kind: 'status-end', id, ok: ended, own, seen });
      }
    }
  }
  console.log('\nBea sees Ann at the end:', JSON.stringify(await beaSeesAnn(bea.page)));
  const fxWarn = [...ann.logs, ...bea.logs].filter((l) => /remote fx|PAGEERROR/.test(l));
  console.log('remote fx warnings / page errors:', fxWarn.length ? fxWarn.join('\n') : 'none');
  writeFileSync(`${OUT}/remote-combat.json`, JSON.stringify({ rows, logs: { ann: ann.logs.slice(-80), bea: bea.logs.slice(-80) } }, null, 1));
} finally {
  await browser.close();
  await srv.close?.();
  await vite.close();
}
