/** Local-only guest gameplay smoke; PUPPETEER_MODULE points to an external install. */
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { mkdir } from 'node:fs/promises';
const { default: puppeteer } = await import(process.env.PUPPETEER_MODULE || 'puppeteer');
const out = 'agent-logs/combat-verification';
await mkdir(out, { recursive: true });
const vite = await createServer({ server: { host: '127.0.0.1', port: 4178 } });
await vite.listen();
let browser;
try {
  browser = await puppeteer.launch({ headless: 'shell', pipe: true,
    args: ['--single-process', '--no-zygote', '--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    defaultViewport: { width: 960, height: 600 } });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGEERROR', e.message); });
  await page.evaluateOnNewDocument(() => { localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1'); });
  await page.goto('http://127.0.0.1:4178/?debug=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && !window.__game.glFailed && document.getElementById('loading')?.classList.contains('hidden'), { timeout: 180000 });
  console.log('Loaded game');
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(() => {
    const g = window.__game;
    if (!g.roster.chars.length) g.roster.create({ name: 'CombatTester', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
  });
  await page.waitForFunction(() => window.__game?.started && window.__game.renderer.info.render.triangles > 2000, { timeout: 90000 });
  console.log('BOOT', await page.evaluate(() => ({ started: window.__game.started, triangles: window.__game.renderer.info.render.triangles })));
  await page.screenshot({ path: `${out}/browser-start.png` });
  await page.evaluate(() => { const g = window.__game; g.hud.closePanel(); g.player.respawn(72, 73); });
  const before = await page.evaluate(() => window.__game.player.pos.toArray());
  await page.keyboard.down('w');
  await page.waitForFunction((before) => Math.hypot(window.__game.player.pos.x - before[0], window.__game.player.pos.z - before[2]) > 0.2, { timeout: 30000 }, before);
  await page.keyboard.up('w');
  const after = await page.evaluate(() => window.__game.player.pos.toArray());
  assert.ok(Math.hypot(after[0] - before[0], after[2] - before[2]) > 0.2, 'movement');
  console.log('MOVE', before, after);
  const evade = await page.evaluate(() => { const p = window.__game.player; p.setState('idle'); p.stamina = p.maxStamina; return { result: p.tryRoll(p.facing), state: p.state }; });
  assert.equal(evade.result, true); assert.equal(evade.state, 'roll'); console.log('EVADE', evade);
  await new Promise((r) => setTimeout(r, 800));
  const attack = await page.evaluate(() => { const g = window.__game, p = g.player; p.setState('idle'); p.stamina = p.maxStamina; return { result: p.tryAttack(g.items[g.sel]), state: p.state, id: p.attackId }; });
  assert.equal(attack.result, true); assert.equal(attack.state, 'attack'); console.log('ATTACK', attack);
  await new Promise((r) => setTimeout(r, 800));
  // Actual MmoClient frame -> actual Player.die -> actual Game's 2800ms faint timer.
  await page.evaluate(async () => {
    const { MmoClient } = await import('/src/net/mmo.js');
    const g = window.__game;
    g.player.pos.set(100, g.world.heightAt(100, 100), 100); g.player.hp = 5; g.player.dead = false;
    window.__deathClient = new MmoClient(g, {}, { url: 'ws://unused', guest: false });
    for (let i = 0; i < 2; i++) window.__deathClient.onFrame(JSON.stringify({ v: 1, type: 'monster_hit', hp: 0, damage: 5 }));
  });
  assert.equal(await page.evaluate(() => window.__game.player.dead), true);
  await page.waitForFunction(() => !window.__game.player.dead, { timeout: 10000 });
  const respawn = await page.evaluate(() => { const g = window.__game; return { hp: g.player.hp, max: g.player.maxHp, pos: g.player.pos.toArray(), zone: g.zone, faintHidden: document.getElementById('faint').classList.contains('hidden') }; });
  assert.equal(respawn.hp, respawn.max); assert.ok(Math.hypot(respawn.pos[0] - 72, respawn.pos[2] - 73) < 1); assert.equal(respawn.faintHidden, true);
  console.log('RESPAWN', respawn);
  const quest = await page.evaluate(() => {
    const g = window.__game, npc = g.ambient.npcs.find((n) => n.def.id === 'guild');
    for (const n of g.ambient.npcs) n.near = n === npc;
    g.player.pos.set(npc.x, g.world.heightAt(npc.x, npc.z), npc.z + 1);
    g.tryTalk();
    const name = g.talkNpc?.name;
    for (let i = 0; i < 5 && g.talkScript?.phase === 'line'; i++) g.advanceQuestTalk(npc);
    g.pickTalk('lore'); g.advanceQuestTalk(npc);
    return { name, step: g.journal.row('restless').step, pages: g.journal.row('restless').pages.length };
  });
  assert.equal(quest.name, 'Mira'); assert.equal(quest.step, 1); assert.ok(quest.pages > 0);
  console.log('VILLAGE_DIALOGUE_QUEST_PROGRESS', quest);
  await page.screenshot({ path: `${out}/browser-respawn.png` });
  assert.deepEqual(errors, []); console.log('BROWSER SMOKE PASS');
} finally { await browser?.close(); await vite.close(); }
