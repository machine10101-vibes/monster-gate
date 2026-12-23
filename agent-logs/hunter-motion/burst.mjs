// How much a maxed hunter can honestly deal to one monster, against what World 1 takes in four seconds.
// The real game is stepped at 60 frames a second of its own time with a Warrior fighting flat out; every hit it would send
// is kept with its moment, and then played through World 1's own combat code (server/combat-loot.js).
// node agent-logs/hunter-motion/burst.mjs weapon[,weapon]   (OUT=file.json keeps the hits, LIVE=1 only the live check)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const ROOT = '/home/user/monster-gate';
const PORT = 4400 + Math.floor(Math.random() * 280);
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const { createMonsters } = await import(`${ROOT}/server/content.js`);
const { xpForLevel } = await import(`${ROOT}/src/data/gathering.js`);
const weapons = (process.argv[2] || 'kharzulmaul,magmahammer,grimdual').split(',');
const SECONDS = Number(process.env.SECONDS || 12);
const TIMES = Number(process.env.TIMES || 3);
/** foe: share of health the foe has. mark: a Ranger's mark with Kill Shot. avatar: Avatar of Rage at the start. gap: seconds between two skills. */
const FIGHTS = [
  { name: 'no Avatar, healthy foe', foe: 1, mark: 0, avatar: false, gap: 0.25 },
  { name: 'Avatar, healthy foe', foe: 1, mark: 0, avatar: true, gap: 0.25 },
  { name: 'Avatar, weakened foe', foe: 0.25, mark: 0, avatar: true, gap: 0.25 },
  { name: 'Avatar, weakened foe, Ranger mark', foe: 0.25, mark: 0.7, avatar: true, gap: 0.25 },
];
const base = createMonsters().find((m) => m.id === 'field_boar_4');
const foe = { ...base, id: 'foe', x: 52, z: 44, homeX: 52, homeZ: 44, hp: 1e9, maxHp: 1e9, dmg: 0, aggro: 0.01, speed: 0.001, respawn: 600 };
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const srv = await startWorld({ monsters: [foe], tickMs: 100, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const out = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 480, height: 270 } })).newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: 'ann' }));
  });
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(async () => {
    const g = window.__game;
    (await import('/src/systems/saveio.js')).freezeSaves(false);
    g.progress.sessionOnly = false;
    if (!g.roster.chars.length) g.roster.create({ name: 'Annfoe', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; c.name = 'Annfoe'; g.charSelect.selectedId = c.id; g.enterWorld(c);
  });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  await page.evaluate(() => localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: 'ann' })));
  await page.evaluate(async () => { const g = window.__game; g.renderer.render = () => {}; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 120000 });
  const session = [...srv.world.players.values()].find((p) => p.name === 'Annfoe');
  session.classId = 'warrior';
  for (const stat of ['strength', 'agility', 'stamina', 'attack', 'defense']) session[`${stat}Xp`] = xpForLevel(99, stat);
  await page.evaluate(() => { const p = window.__game.player.pos; p.x = 50.2; p.z = 44; });
  await page.waitForFunction(() => window.__game.monsters.some((m) => m?.serverId === 'foe'), null, { timeout: 60000 });
  // Live, nothing kept back: a swing, and a skill close behind it, as a hunter presses them.
  const refusals = []; const real = srv.world.actionError.bind(srv.world);
  srv.world.actionError = (s, e) => { refusals.push(e?.message); return real(s, e); };
  if (process.env.LIVE) for (const [cls, skill] of [['warrior', 'cleave'], ['paladin', 'crusader'], ['rogue', 'sinisterstrike']]) for (const wait of [0, 250, 900]) {
    session.classId = cls;
    const said = { cast: 0, refused: 0, landed: 0, sent: 0, other: [] };
    for (let k = 0; k < 8; k++) {
      const foe = srv.world.monsters.find((m) => m.id === 'foe'); const was = foe.hitSeq || 0;
      said.sent += await page.evaluate(async ({ cls, skill, wait }) => {
        const g = window.__game; let sent = 0; g.mmo.attackMonster = (...a) => { sent += 1; return Object.getPrototypeOf(g.mmo).attackMonster.apply(g.mmo, a); }; const p = g.player; const { castSkill } = await import('/src/systems/skillcast.js');
        const m = g.monsters.find((x) => x?.serverId === 'foe'); const y = Math.atan2(m.x - p.pos.x, m.z - p.pos.z); p.yaw = y; p.facing.set(Math.sin(y), 0, Math.cos(y));
        p.pos.x = m.x - 1.7 * Math.sin(y); p.pos.z = m.z - 1.7 * Math.cos(y);
        const P = Object.getPrototypeOf(g.progress); g.progress.data.skills.classId = cls; g.progress.hasSkill = (id) => id === skill || P.hasSkill.call(g.progress, id); g.progress.level = () => 99;
        const dice = Math.random; Math.random = () => 0.3; // every blow lands
        const it = g.items.find((x) => x?.kind === 'melee') || { kind: 'melee', dmg: 8, reach: 2.4, knock: 1, stam: 1, dur: 0.45, held: 'sword', style: 'swordshield' };
        p.attackItem = it; p.attackId = (p.attackId || 0) + 1; p.combo = 0; p.doAttackHit(it);
        await new Promise((r) => setTimeout(r, wait));
        p.cds = {}; p.fury = 100; p.stamina = p.maxStamina; p.mana = p.maxMana; castSkill(g, skill); await new Promise((r) => setTimeout(r, 700)); Math.random = dice; return sent;
      }, { cls, skill, wait });
      await new Promise((r) => setTimeout(r, 900));
      said.cast++; said.landed += (foe.hitSeq || 0) - was; said.other.push(...refusals.filter((x) => !/resolved/.test(x))); said.refused += refusals.filter((x) => /resolved/.test(x)).length; refusals.length = 0;
    }
    console.log(`live: ${cls} ${skill} ${wait} ms after a swing, ${said.cast} times: ${said.landed} of ${said.sent} hits sent landed, ${said.refused} refused with "Attack already resolved."${said.other.length ? `; ${said.other.join(", ")}` : ""}`);
  }
  if (process.env.LIVE) throw new Error('live check only');
  for (const weapon of weapons) {
    // Level 99 in everything, every talent, and the melee gear that adds most.
    const worn = await page.evaluate(async (weapon) => {
      const g = window.__game; const pr = g.progress; const d = pr.data;
      const { SKILLS, CLASSES } = await import('/src/data/skills.js'); const { ENCHANTS } = await import('/src/data/enchanting.js');
      const w = CLASSES.warrior; d.skills ||= {}; d.skills.classId = 'warrior';
      d.skills.trained = Object.fromEntries(Object.values(SKILLS).filter((s) => s.classId === 'warrior' && s.source === 'trainer').map((s) => [s.id, true]));
      d.skills.learned = Object.fromEntries(w.paths.flatMap((p) => p.skills).map((s) => [s.id, s.max || 1]));
      const top = Object.fromEntries([...w.attributes, ...w.weapons].map((s) => [s.id, s.max || 1]));
      pr.attrRank = (id) => top[id] || 0; pr.weaponRank = (id) => top[id] || 0; pr.skillPoints = () => ({ spent: 63, total: 100, free: 37 });
      pr.level = () => 99; pr.meetsReq = () => true;
      const gear = { helm: 'relicvolcanowarrior', cape: 'urgothmantle', arms: 'colossusfurgloves', neck: 'relictidewarrior', ring: 'kharzulring' };
      d.crafted = { ...(d.crafted || {}), [weapon]: true };
      if (d.weapon !== weapon) g.wearPiece(weapon);
      d.armor = { ...d.armor, ...gear };
      d.upgrades = { ...(d.upgrades || {}), [weapon]: 3 };
      const on = [ENCHANTS.find((e) => e.id === 'godslayer'), ...Array(5).fill(ENCHANTS.find((e) => e.id === 'celerity'))];
      Object.defineProperty(pr, 'wornEnchants', { configurable: true, get: () => ({ weapon: on[0], armor: on.slice(1), all: on }) });
      if (!window.__hits) {
        window.__hits = [];
        g.mmo.attackMonster = (id, combo, hit) => {
          const p = g.player; const melee = hit.kind === 'melee';
          window.__hits.push({ t: Math.round(window.__now), ...hit, by: hit.kind === 'dot' ? 'burn' : g._enchProc || g._rareProc ? 'proc' : window.__swing ? 'swing' : p.castSkillId || window.__leap, id: melee ? p.swingContact || null : null });
        };
      }
      const it = g.items[g.sel];
      return { weapon: d.weapon, held: it?.id, dmg: it?.dmg, dur: it?.dur, gear: pr.gearBonus };
    }, weapon);
    console.log(JSON.stringify(worn));
    for (const fight of FIGHTS) for (let k = 0; k < TIMES; k++) {
      const run = await page.evaluate(async ({ fight, SECONDS }) => {
        const g = window.__game; const p = g.player; const { castSkill } = await import('/src/systems/skillcast.js');
        const { SKILLS } = await import('/src/data/skills.js');
        const raf = window.requestAnimationFrame; const ORDER = ['worldsplitter', 'execute', 'cleave', 'shieldslam', 'whirlwind', 'titansguard', 'shieldbash', 'bloodstorm', 'leap', 'charge', 'earthquake'];
        await new Promise((r) => raf(r)); window.requestAnimationFrame = () => 0;
        const m = g.monsters.find((x) => x?.serverId === 'foe');
        p.cds = {}; p.fury = 100; p.stamina = p.maxStamina; p.warcryT = 0; p.avatarT = 0; p.dead = false; p.setState('idle'); p.combo = 0; p.comboT = 0; p.leapT = 0; p.leapArm = false;
        if (!window.__own) { window.__own = p.doAttackHit; p.doAttackHit = function (it) { window.__swing = true; try { window.__own.call(this, it); } finally { window.__swing = false; } }; }
        window.__hits = []; g.hitstopT = 0; g.slowT = 0; g.debug = null;
        let now = g.last = performance.now(); const t0 = now; let next = 0; const cast = [];
        const began = performance.now();
        for (let i = 0; i < SECONDS * 60; i++) {
          now += 1000 / 60; window.__now = now - t0; const t = window.__now / 1000;
          m.dead = false; m.maxHp = 1e9; m.hp = 1e9 * fight.foe; m.markT = fight.mark ? 5 : 0; m.markAmp = fight.mark; m.level = 1;
          p.hp = Math.max(p.hp, p.maxHp * 0.9); p.stamina = Math.max(p.stamina, 30);
          // Stands before the foe and holds the attack, pressing one skill at a time as each is ready.
          const y = Math.atan2(m.x - p.pos.x, m.z - p.pos.z); p.yaw = y; p.facing.set(Math.sin(y), 0, Math.cos(y));
          const air = p.leapT > 0 || p.leapArm;
          if (!air) { p.pos.x = m.x - 1.7 * Math.sin(y); p.pos.z = m.z - 1.7 * Math.cos(y); }
          if (t >= next && !air) {
            const list = [...(fight.avatar && !cast.some((c) => c[1] === 'avatarofrage') ? ['avatarofrage'] : []), ...(p.warcryT > 0 ? [] : ['warcry']), ...ORDER, ...(p.fury < 30 ? ['rallyingcry'] : [])];
            const id = list.find((x) => !(p.cds[x] > 0) && p.fury >= (SKILLS[x].resource || 0));
            if (id && castSkill(g, id)) { if (p.leapArm) window.__leap = id; cast.push([+t.toFixed(2), id]); next = t + fight.gap; }
          }
          if (!air) p.tryAttack(g.items[g.sel]);
          g.loop(now);
          if (i % 60 === 59) await new Promise((r) => setTimeout(r));
        }
        window.requestAnimationFrame = raf; raf(g.loop);
        return { hits: window.__hits, cast, ms: Math.round(performance.now() - began), fury: p.fury, hp: p.hp / p.maxHp };
      }, { fight, SECONDS });
      out.push({ ...worn, fight: fight.name, ...run });
    }
    console.log(weapon, out.at(-1).ms, 'ms a fight;', out.at(-1).hits.length, 'hits; casts', out.at(-1).cast.map((c) => c.join(' ')).join(', '));
  }
} catch (e) {
  console.log('ERROR', e.stack);
} finally {
  await browser.close(); await srv.close(); await vite.close();
}
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(out));
await (await import('./burst-replay.mjs')).report(out);
process.exit(0);
