// The signature attacks in the game itself: a guest hunter in each boss's own den, the boss told what to do as World 1
// tells it (its state, `sp`, the time it began), the game's own loop, light and effects, on a clock run by hand.
// Run: SERVER=http://127.0.0.1:4502 DENS=cove,hellmaw node agent-logs/monster-attacks/ingame.mjs <out-dir>   (serve first: film.mjs serve 4502)
// BACK=1.4 stands the camera that much further off, for a boss that rears out of the picture.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const logs = [];
const t0 = Date.now();
const took = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
try {
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: Number(process.env.SCALE || 1) })).newPage();
  page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 300)); });
  await page.addInitScript(() => { localStorage.setItem('mg-quality', 'high'); localStorage.setItem('mg-quality-choice-v2', '1'); });
  await page.goto(`${process.env.SERVER}/?debug=1&photo=1&hour=12`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 100000 });
  await page.evaluate(async () => {
    const g = window.__game;
    // From here the loop turns only when it is told to, a thirtieth of a second at a time, and draws only when asked.
    const orig = g.renderer.render.bind(g.renderer);
    window.__draw = false;
    g.renderer.render = (scene, cam) => {
      if (!window.__draw) return undefined;
      const c = window.__cam;
      if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
      return orig(scene, cam);
    };
    g.playAsGuest();
    if (!g.roster.chars.length) g.roster.create({ name: 'Shot', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
  });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 60000 });
  console.log('in the world after', took());
  await page.evaluate(async () => {
    const g = window.__game;
    const { enterCave } = await import('/src/world/cave.js');
    const { BOSS_SPECIALS } = await import('/src/data/bossSpecials.js');
    const THREE = await import('/node_modules/three/build/three.module.js');
    const { syncWorldClock } = await import('/src/world/worldClock.js');
    let queue = [];
    let now = performance.now();
    const base = Date.now() - now;
    window.requestAnimationFrame = (fn) => queue.push(fn);
    await new Promise((r) => setTimeout(r, 300));
    performance.now = () => now;
    Date.now = () => base + now;
    syncWorldClock(Date.now(), Date.now(), Date.now());
    if (!queue.length) queue.push(g.loop);
    window.__turn = (secs) => {
      for (let t = 0; t < secs - 1e-6; t += 1 / 30) {
        now += 1000 / 30;
        const run = queue;
        queue = [];
        const p = g.player;
        p.hp = p.maxHp; p.dead = false;
        if (window.__at) { p.pos.x = window.__at[0]; p.pos.z = window.__at[1]; p.pos.y = g.world.heightAt(...window.__at); p.vel?.set?.(0, 0, 0); p.knock?.set?.(0, 0, 0); }
        for (const fn of run) fn(now);
      }
    };
    window.__den = (kind) => {
      const den = g.world.dens.find((d) => d.kind === kind);
      if (!den) return { error: `no den ${kind}: ${g.world.dens.map((d) => d.kind)}` };
      enterCave(g, den);
      window.__turn(1);
      for (const w of den.wards || []) w.half = -1;
      const m = g.monsters.find((q) => BOSS_SPECIALS[q.type] && den.contains(q.x, q.z));
      if (!m) return { error: `no boss in ${kind}: ${[...new Set(g.monsters.filter((q) => den.contains(q.x, q.z)).map((q) => q.type))]}` };
      const sp = BOSS_SPECIALS[m.type];
      // Its guards keep out of the picture.
      for (const q of g.monsters) if (q !== m) { q.update = () => {}; q.obj.visible = false; }
      // It may itself have been put away for the den before this one.
      delete m.update;
      m.obj.visible = true;
      const spawn = den.spawn;
      const yaw = Math.atan2(spawn.x - m.x, spawn.z - m.z);
      const far = Math.min(sp.range[1] - 1, m.type === 'grandiose' ? 15 : 8.5);
      const at = [m.x + Math.sin(yaw) * far, m.z + Math.cos(yaw) * far];
      window.__at = at;
      g.player.yaw = yaw + Math.PI;
      const row = { id: `boss_${m.type}`, type: m.type, x: m.x, y: m.y, z: m.z, yaw, hp: m.maxHp, maxHp: m.maxHp, state: 'idle', sq: 1, sa: Date.now() };
      Object.assign(m, { serverId: row.id, serverAuthoritative: true });
      const update = m.update;
      m.update = function (dt) {
        const mmo = g.mmo;
        g.mmo = { entities: { monsters: [row] } };
        try { update.call(m, dt); } finally { g.mmo = mmo; }
      };
      let run = [];
      if (sp.move?.d) run = [m.x + Math.sin(yaw) * sp.move.d, m.z + Math.cos(yaw) * sp.move.d];
      const cast = [m.x, m.z, yaw, ...(run.length ? run : at), 1];
      window.__tell = (state, more = {}) => {
        Object.assign(row, more, { state, sq: row.sq + 1, sa: Date.now() });
        m.applyServerState({ ...row });
      };
      window.__boss = m;
      window.__turn(0.2);
      m.obj.updateWorldMatrix(true, true);
      const h = Math.min(13, Math.max(4, new THREE.Box3().setFromObject(m.obj).max.y - m.y)) * (window.__back || 1);
      const floor = g.world.heightAt(...at);
      window.__cam = { at: [at[0] + Math.sin(yaw + 0.5) * (4 + h), floor + 3 + h * 0.75, at[1] + Math.cos(yaw + 0.5) * (4 + h)], to: [m.x + Math.sin(yaw) * far * 0.35, floor + h * 0.36, m.z + Math.cos(yaw) * far * 0.35] };
      g.setPhotoMode?.(!window.__hud);
      // Photo mode takes the panels off the screen, and the warnings off the ground: those stay on here.
      g.photoMode = g.fx.photoMode = false;
      window.__tell('idle');
      window.__turn(0.6);
      window.__cast = { sp, cast };
      const marks = sp.marks({ x: cast[0], z: cast[1], yaw, ax: cast[3], az: cast[4] });
      return { type: m.type, name: sp.name, wind: sp.wind, strike: sp.strike, ats: [...new Set(marks.map((k) => k.at))].sort((a, b) => a - b), floor, y: m.y };
    };
  });
  await page.evaluate((b) => { window.__back = b; }, Number(process.env.BACK || 1));
  for (const kind of process.env.DENS.split(',')) {
    const info = await page.evaluate((k) => window.__den(k), kind);
    console.log(kind, JSON.stringify(info), took());
    if (info.error) continue;
    const shot = async (label) => {
      await page.evaluate(() => { window.__draw = true; window.__turn(1 / 30); window.__draw = false; });
      await page.screenshot({ path: `${OUT}/${info.type}-${label}.jpg`, type: 'jpeg', quality: 86, timeout: 60000 });
    };
    await page.evaluate((i) => { window.__tell(`${i.name}wind`, { sp: window.__cast.cast }); window.__turn(i.wind * 0.75); }, info);
    await shot('1-wind');
    await page.evaluate((i) => { window.__turn(i.wind * 0.25 - 1 / 30); window.__tell(i.name); }, info);
    const times = [info.ats[0] + 0.1, info.ats.at(-1) + 0.1].filter((t, i, all) => !i || t - all[i - 1] > 0.2);
    let t = 0;
    for (const [i, at] of times.entries()) {
      await page.evaluate((secs) => window.__turn(secs), at - t);
      t = at + 1 / 30;
      await shot(`${i + 2}-${at.toFixed(2)}s`);
    }
    const end = await page.evaluate((i) => { const f = window.__boss.special?.failed; window.__tell('recover'); window.__turn(2.5); return { failed: f && `${f.message} ${f.stack}`, left: !!window.__boss.special }; }, info);
    if (end.failed || end.left) logs.push(`${kind}: ${JSON.stringify(end)}`);
  }
} catch (e) {
  logs.push(e.message);
} finally {
  console.log(logs.length ? [...new Set(logs)].slice(0, 12).join('\n') : 'no errors', took());
  await browser.close();
}
process.exit(0);
