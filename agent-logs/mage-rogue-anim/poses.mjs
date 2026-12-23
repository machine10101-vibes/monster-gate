// node agent-logs/mage-rogue-anim/poses.mjs <tag> <mage|rogue|ranger> [skill,skill|all] [held,held|all]
// MOVE=fwd|back|left|right keeps the hunter running that way (facing held) through each move.
// Plays every class skill and the basic three-step chain in the real game, one frame at a time with the game loop held,
// and writes a contact sheet per move (front three-quarter row, right side row) plus joint and foot numbers.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname;
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const MOVE = process.env.MOVE || '';
const [tag = 'before', classId = 'mage', skillArg = 'all', heldArg = 'all'] = process.argv.slice(2);
const OUT = `${ROOT}agent-logs/mage-rogue-anim/${tag}`;
mkdirSync(OUT, { recursive: true });
const port = 4400 + Math.floor(Math.random() * 300);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 520, height: 600 }, deviceScaleFactor: 1 });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
await page.addInitScript(() => { localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1'); });
await page.goto(`http://127.0.0.1:${port}/play/?debug=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 300000 });
await page.evaluate(() => window.__game.playAsGuest());
await page.waitForTimeout(1500);
await page.evaluate((cls) => {
  const g = window.__game;
  if (!g.roster.chars.length) g.roster.create({ name: 'Poser', look: { skin: 1, hair: 2, style: 0, tunic: 1, beard: false }, classId: cls });
  g.charSelect.hideForm?.();
  g.enterWorld(g.roster.chars[0]);
}, classId);
await page.waitForFunction(() => window.__game.started, null, { timeout: 120000 });
await page.waitForTimeout(4000);

// Hold the loop, find the app's own three.js, and set up the stepper.
await page.evaluate(async (MOVE) => {
  const g = window.__game;
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/deps\/three\.js/.test(n));
  const THREE = await import(url);
  const { GEAR } = await import('/src/data/catalog.js');
  const { ITEMS } = await import('/src/data/items.js');
  const { SKILL_POSES, skillPose } = await import('/src/entities/skillPoses.js');
  for (const el of document.querySelectorAll('#hud, .hud, #ui')) el.style.visibility = 'hidden';
  g.player.god = true;
  for (const m of g.monsters) m.dead = true;
  g.embedPaused = true;
  const p = g.player;
  const cam = g.camera;
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const sheet = document.createElement('canvas');
  const ctx = sheet.getContext('2d');
  const TW = 300;
  const TH = 370;
  const W = { held: null };
  const groundY = () => {
    p.pivot.updateMatrixWorld(true);
    // The floor under an idle hunter: where the feet stood before the move began.
    return W.base;
  };
  const metrics = () => {
    const m = p.model;
    p.obj?.updateMatrixWorld?.(true);
    p.pivot.updateMatrixWorld(true);
    const fl = box.setFromObject(m.ankleL).min.y;
    const fr = box.setFromObject(m.ankleR).min.y;
    const pitch = (a) => { a.getWorldQuaternion(q); v.set(0, 0, 1).applyQuaternion(q); return Math.asin(Math.max(-1, Math.min(1, v.y))); };
    // The fists against the torso, in the torso's own frame.
    const tb = m.torsoBounds;
    // How deep the fist's middle is inside the chest box (0 when outside).
    const inside = (fist) => {
      fist.getWorldPosition(v);
      m.upper.worldToLocal(v);
      const d = Math.min(v.x - tb.min.x, tb.max.x - v.x, v.z - tb.min.z, tb.max.z - v.z, v.y - tb.min.y, tb.max.y - v.y);
      return d > 0 ? +d.toFixed(3) : 0;
    };
    // The held weapon's long axis, sampled, against the chest box shrunk a little: a shaft or blade through the body.
    let wIn = 0;
    const hs = m.heldSlot;
    if (hs.children.length) {
      if (!W.axis || W.axisKind !== p.heldKind) {
        hs.updateWorldMatrix(true, true);
        const inv = hs.matrixWorld.clone().invert();
        const b = new THREE.Box3();
        const part = new THREE.Box3();
        hs.traverse((o) => {
          if (!o.isMesh || !o.geometry) return;
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          part.copy(o.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
          b.union(part);
        });
        const size = b.getSize(new THREE.Vector3());
        const ax = size.x > size.y && size.x > size.z ? 'x' : size.y > size.z ? 'y' : 'z';
        W.axis = { b, ax };
        W.axisKind = p.heldKind;
      }
      const { b, ax } = W.axis;
      const c = b.getCenter(new THREE.Vector3());
      for (let i = 0; i <= 16; i++) {
        v.copy(c);
        v[ax] = b.min[ax] + ((b.max[ax] - b.min[ax]) * i) / 16;
        hs.localToWorld(v);
        m.upper.worldToLocal(v);
        const d = Math.min(v.x - tb.min.x, tb.max.x - v.x, v.z - tb.min.z, tb.max.z - v.z, v.y - tb.min.y, tb.max.y - v.y) - 0.03;
        wIn = Math.max(wIn, d);
      }
    }
    return {
      wIn: +wIn.toFixed(3),
      fL: fl - groundY(), fR: fr - groundY(), pL: pitch(m.ankleL), pR: pitch(m.ankleR),
      kL: m.kneeL.rotation.x, kR: m.kneeR.rotation.x, tL: m.legL.rotation.x, tR: m.legR.rotation.x,
      eL: -m.elbowL.rotation.x, eR: -m.elbowR.rotation.x, aL: m.armL.rotation.x, aR: m.armR.rotation.x,
      lean: m.upper.rotation.x, tilt: m.upper.rotation.z, yaw: m.upper.rotation.y, hipY: m.hip.position.y,
      air: p.pivot.position.y - W.pivotY,
      // The weapon's and the hands' lowest points against the floor.
      wl: m.heldSlot.children.length ? box.setFromObject(m.heldSlot).min.y - W.base : 1,
      hl: Math.min(box.setFromObject(m.fistL).min.y, box.setFromObject(m.fistR).min.y) - W.base,
      inL: inside(m.fistL), inR: inside(m.fistR),
      wL: [m.wristL.rotation.x, m.wristL.rotation.y, m.wristL.rotation.z], wR: [m.wristR.rotation.x, m.wristR.rotation.y, m.wristR.rotation.z],
    };
  };
  const views = [
    { name: 'front', ang: 0.55 },
    { name: 'side', ang: Math.PI / 2 },
  ];
  // A plain stage: only the hunter, the lights and a floor grid at the feet.
  const grid = new THREE.GridHelper(6, 24, 0x8a8f99, 0x4a4f58);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: 0x2b2f36 }));
  floor.rotation.x = -Math.PI / 2;
  const stage = new THREE.Group();
  // Facing: an orange bar from the feet toward the front, a short blue one to the hunter's right.
  const fwd = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.01, 1.4), new THREE.MeshBasicMaterial({ color: 0xff9a3c }));
  fwd.position.set(0, 0.006, 0.9);
  const rgt = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.01, 0.04), new THREE.MeshBasicMaterial({ color: 0x3ca0ff }));
  // A bright, even review light so the dark leathers still show the joints.
  const sky = new THREE.HemisphereLight(0xffffff, 0x556070, 2.2);
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(2, 4, 3);
  stage.add(floor, grid, fwd, rgt, sky, key);
  grid.position.y = 0.002;
  const render = (col) => {
    const saved = { pos: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov, aspect: cam.aspect, bg: g.scene.background, fog: g.scene.fog };
    const c = g.renderer.domElement;
    const hidden = [];
    for (const o of g.scene.children) {
      if (o === p.obj || o.isLight || !o.visible) continue;
      o.visible = false;
      hidden.push(o);
    }
    stage.position.set(p.pos.x, W.base, p.pos.z);
    stage.rotation.y = p.yaw;
    // The hunter's right, from the model: where the right shoulder is.
    p.model.armR.getWorldPosition(v);
    const side = Math.sign((v.x - p.pos.x) * Math.cos(p.yaw) - (v.z - p.pos.z) * Math.sin(p.yaw)) || 1;
    rgt.position.set(side * 0.45, 0.006, 0);
    g.scene.add(stage);
    g.scene.background = new THREE.Color(0x15181d);
    g.scene.fog = null;
    const at = new THREE.Vector3(p.pos.x, W.base + 1.0, p.pos.z);
    views.forEach((vw, row) => {
      const a = p.yaw + vw.ang;
      cam.position.set(at.x + Math.sin(a) * 5.0, at.y + 0.5, at.z + Math.cos(a) * 5.0);
      cam.fov = 30;
      cam.aspect = c.width / c.height;
      cam.updateProjectionMatrix();
      cam.lookAt(at);
      cam.updateMatrixWorld(true);
      g.renderer.render(g.scene, cam);
      const sw = c.width * 0.86;
      const sh = sw * (TH / TW);
      ctx.drawImage(c, (c.width - sw) / 2, (c.height - sh) / 2, sw, sh, col * TW, row * TH, TW, TH);
    });
    g.scene.remove(stage);
    for (const o of hidden) o.visible = true;
    g.scene.background = saved.bg;
    g.scene.fog = saved.fog;
    cam.position.copy(saved.pos);
    cam.quaternion.copy(saved.q);
    cam.fov = saved.fov;
    cam.aspect = saved.aspect;
    cam.updateProjectionMatrix();
  };
  // Running one way while facing another, as a hunter does behind the mouse.
  const input = g.input;
  const drive = (dir) => {
    if (!dir) { g.input = input; return; }
    const move = { fwd: [0, -1], back: [0, 1], right: [1, 0], left: [-1, 0] }[dir];
    g.input = Object.create(input, { moveX: { value: move[0] }, moveY: { value: move[1] }, aim: { value: { has: true } }, touch: { value: false }, strafe: { value: false }, attackHeld: { value: false }, shieldHeld: { value: false } });
    g.cam.yaw = p.yaw + Math.PI;
    p.aimDir = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw));
  };
  const settle = (n = 90) => { for (let i = 0; i < n; i++) { g.time = (g.time || 0) + 1 / 60; p.update(1 / 60); } };
  const itemFor = (held) => ITEMS.find((i) => i.id === held && i.held === held) || GEAR.find((x) => x.item && x.item.held === held)?.item;
  const equip = (held) => {
    drive(null);
    p.pos.copy(W.home || (W.home = p.pos.clone()));
    p.sheathKind = held;
    p.setHeld(held);
    p.showHeld(held);
    p.stow = null;
    p.castT = 0;
    p.state = 'idle';
    p.stateT = 0;
    settle(120);
    // The feet as they stand: the floor for this weapon.
    p.pivot.updateMatrixWorld(true);
    W.pivotY = p.pivot.position.y;
    W.base = Math.min(box.setFromObject(p.model.ankleL).min.y, box.setFromObject(p.model.ankleR).min.y);
    W.held = held;
    if (MOVE) { drive(MOVE); settle(40); }
    return itemFor(held);
  };
  const header = (text, cols) => {
    sheet.width = cols * TW;
    sheet.height = 2 * TH + 22;
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, sheet.width, sheet.height);
  };
  const label = (cols, labels, title) => {
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 2 * TH, sheet.width, 22);
    ctx.fillStyle = '#ffd77a';
    ctx.font = '13px monospace';
    ctx.fillText(title, 6, 2 * TH + 15);
    ctx.fillStyle = '#fff';
    ctx.font = '11px monospace';
    labels.forEach((t, i) => ctx.fillText(t, i * TW + 4, 12));
  };
  const COLS = 7;
  // One moment of a move, large, from four sides.
  const BIG = [
    { ang: 0.55, label: 'front' },
    { ang: Math.PI / 2, label: 'right' },
    { ang: -Math.PI / 2, label: 'left' },
    { ang: Math.PI + 0.5, label: 'back' },
    { ang: 0, label: 'top', top: true },
  ];
  const renderBig = (out) => {
    const c = g.renderer.domElement;
    const saved = { pos: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov, aspect: cam.aspect, bg: g.scene.background, fog: g.scene.fog };
    const hidden = [];
    for (const o of g.scene.children) {
      if (o === p.obj || o.isLight || !o.visible) continue;
      o.visible = false;
      hidden.push(o);
    }
    stage.position.set(p.pos.x, W.base, p.pos.z);
    stage.rotation.y = p.yaw;
    g.scene.add(stage);
    g.scene.background = new THREE.Color(0x15181d);
    g.scene.fog = null;
    const at = new THREE.Vector3(p.pos.x, W.base + 0.9, p.pos.z);
    out.width = BIG.length * 480;
    out.height = 560;
    const o2 = out.getContext('2d');
    BIG.forEach((vw, i) => {
      const a = p.yaw + vw.ang;
      if (vw.top) cam.position.set(at.x + Math.sin(a) * 0.4, at.y + 3.6, at.z + Math.cos(a) * 0.4);
      else cam.position.set(at.x + Math.sin(a) * 3.6, at.y + 0.4, at.z + Math.cos(a) * 3.6);
      cam.fov = 34;
      cam.aspect = c.width / c.height;
      cam.updateProjectionMatrix();
      cam.lookAt(at);
      cam.updateMatrixWorld(true);
      g.renderer.render(g.scene, cam);
      const sw = c.width;
      const sh = sw * (560 / 480);
      o2.drawImage(c, 0, (c.height - sh) / 2, sw, sh, i * 480, 0, 480, 560);
      o2.fillStyle = '#ffd77a';
      o2.font = '14px monospace';
      o2.fillText(vw.label, i * 480 + 8, 18);
    });
    g.scene.remove(stage);
    for (const o of hidden) o.visible = true;
    g.scene.background = saved.bg;
    g.scene.fog = saved.fog;
    cam.position.copy(saved.pos);
    cam.quaternion.copy(saved.q);
    cam.fov = saved.fov;
    cam.aspect = saved.aspect;
    cam.updateProjectionMatrix();
  };
  window.__pose = {
    frame(id, held, u) {
      const out = document.createElement('canvas');
      if (id.startsWith('chain')) {
        const it = equip(held);
        const step = +id.slice(5) || 0;
        p.stamina = 999;
        p.beginAttack(it, step, true);
        const n = Math.max(3, Math.round(p.stateDur * 60));
        for (let f = 1; f <= Math.round(u * n); f++) { g.time += 1 / 60; p.update(1 / 60); }
      } else {
        equip(held);
        p.castSkillId = id;
        p.playCast('cast', 0.34);
        const n = Math.round(p.castDur * 60);
        for (let f = 1; f <= Math.round(u * n); f++) { g.time += 1 / 60; p.update(1 / 60); }
      }
      const mm = metrics();
      renderBig(out);
      p.castSkillId = null;
      p.castT = 0;
      p.state = 'idle';
      return { png: out.toDataURL('image/jpeg', 0.9), m: mm };
    },
    skills: (cls) => {
      const ids = Object.keys(SKILL_POSES);
      return ids;
    },
    // One skill: the sheet and the per-frame numbers.
    skill(id, held) {
      equip(held);
      p.castSkillId = id;
      p.playCast('cast', 0.34);
      const kind = p.heldKind;
      const pose = skillPose(id, kind);
      const dur = p.castDur;
      const n = Math.round(dur * 60);
      const at = new Set(Array.from({ length: COLS }, (_, i) => Math.round((i / (COLS - 1)) * (n - 2)) + 1));
      header('', COLS);
      const frames = [];
      const labels = [];
      let col = 0;
      for (let f = 1; f <= n; f++) {
        g.time = (g.time || 0) + 1 / 60;
        p.update(1 / 60);
        const mm = metrics();
        mm.u = +(f / n).toFixed(3);
        frames.push(mm);
        if (at.has(f) && col < COLS) {
          render(col);
          labels.push(`u ${(f / n).toFixed(2)}`);
          col++;
        }
      }
      label(COLS, labels, `${id} · ${held} · ${dur.toFixed(2)}s${pose?.staff ? '' : ''}`);
      p.castSkillId = null;
      return { png: sheet.toDataURL('image/jpeg', 0.86), frames, dur };
    },
    // The three-step basic chain with this weapon.
    chain(held, itemId) {
      const it = equip(held);
      const frames = [];
      const labels = [];
      header('', 9);
      sheet.width = 9 * TW;
      ctx.fillStyle = '#111';
      ctx.fillRect(0, 0, sheet.width, sheet.height);
      let col = 0;
      for (let step = 0; step < 3; step++) {
        p.stamina = 999;
        p.beginAttack(it, step, true);
        const n = Math.max(3, Math.round(p.stateDur * 60));
        const at = new Set([Math.round(n * 0.12), Math.round(n * 0.45), Math.round(n * 0.85)].map((x) => Math.max(1, x)));
        for (let f = 1; f <= n; f++) {
          g.time = (g.time || 0) + 1 / 60;
          p.update(1 / 60);
          if (p.state !== 'attack') break;
          const mm = metrics();
          mm.step = step;
          mm.u = +(f / n).toFixed(3);
          frames.push(mm);
          if (at.has(f)) {
            render(col);
            labels.push(`${step + 1}: u ${(f / n).toFixed(2)}`);
            col++;
          }
        }
        p.comboT = 1;
      }
      label(9, labels, `basic chain · ${held}`);
      settle(60);
      return { png: sheet.toDataURL('image/jpeg', 0.86), frames };
    },
    // Moving with the weapon carried, no move played: one gait cycle.
    gait(held) {
      equip(held);
      header('', 9);
      sheet.width = 9 * TW;
      const frames = [];
      const labels = [];
      for (let f = 0; f < 36; f++) {
        g.time += 1 / 60;
        p.update(1 / 60);
        frames.push({ ...metrics(), u: f / 36 });
        if (f % 4 === 0) { render(f / 4); labels.push(`f ${f}`); }
      }
      label(9, labels, `moving ${MOVE || 'none'} · ${held}`);
      return { png: sheet.toDataURL('image/jpeg', 0.86), frames };
    },
  };
}, MOVE);

const MAGE = ['fireball', 'frostbolt', 'spark', 'flamewave', 'icenova', 'chainlightning', 'blink', 'meteor', 'glacier', 'thunderclap', 'inferno', 'blizzard', 'stormcall', 'arcanemissiles', 'cataclysm', 'absolutezero', 'tempest'];
const ROGUE = ['stealth', 'sinisterstrike', 'gouge', 'ambush', 'evasion', 'kidneyshot', 'shadowstep', 'fanofknives', 'cripplingpoison', 'sprint', 'eviscerate', 'smokebomb', 'bladeflurry', 'vanish', 'deathmark', 'thousandcuts', 'shadowdance'];
const RANGER = ['callwolf', 'packtactics', 'howl', 'callofthewild', 'wildhunt', 'poisonvolley', 'multishot', 'aimedshot', 'plaguearrow', 'snipe', 'heartseeker', 'rainofarrows', 'disengage', 'markedprey', 'toxiccloud', 'venomburst', 'blightstorm'];
const HELDS = classId === 'mage' ? ['wand', 'tome', 'darkstaff'] : classId === 'ranger' ? ['darkbow', 'darkshortbow', 'darkcrossbow'] : ['irondagger', 'ironsword', 'irononehammer'];
const skills = skillArg === 'all' ? ({ mage: MAGE, ranger: RANGER }[classId] || ROGUE) : skillArg === 'none' ? [] : skillArg.split(',');
const helds = heldArg === 'all' ? HELDS : heldArg.split(',');
const report = {};
if (process.env.FRAMES) {
  // FRAMES="skill:held:u,..." (skill chain0..chain2 for a basic step): close-ups instead of sheets.
  for (const spec of process.env.FRAMES.split(',')) {
    const [id, held, u] = spec.split(':');
    const r = await page.evaluate(([i, h, uu]) => window.__pose.frame(i, h, uu), [id, held, +u]);
    writeFileSync(`${OUT}/frame-${id}-${held}-${u}.jpg`, Buffer.from(r.png.split(',')[1], 'base64'));
    console.log(spec, JSON.stringify(r.m, (k, v) => (typeof v === 'number' ? +v.toFixed(3) : v)));
  }
  await browser.close();
  await vite.close();
  process.exit(0);
}
const save = (name, png) => writeFileSync(`${OUT}/${name}.jpg`, Buffer.from(png.split(',')[1], 'base64'));
for (const held of helds) {
  if (skills.length) {
    // A rogue's skills play the same with any blade; the mage's staff has its own timelines.
    for (const id of skills) {
      if (classId === 'rogue' && held !== helds[0] && !process.env.ALLHELD) continue;
      const r = await page.evaluate(([i, h]) => window.__pose.skill(i, h), [id, held]);
      save(`${classId}-${id}-${held}`, r.png);
      report[`${id}/${held}`] = r.frames;
    }
  }
  if (MOVE) {
    const r = await page.evaluate((h) => window.__pose.gait(h), held);
    save(`${classId}-gait-${held}`, r.png);
  }
  if (process.env.CHAIN !== '0') {
    const r = await page.evaluate((h) => window.__pose.chain(h), held);
    save(`${classId}-chain-${held}`, r.png);
    report[`chain/${held}`] = r.frames;
  }
}
writeFileSync(`${OUT}/${classId}-metrics.json`, JSON.stringify(report));
// Summary: the worst floating or sinking foot, a knee or elbow bent the wrong way, a fist inside the chest.
const rows = [];
for (const [k, fr] of Object.entries(report)) {
  let float = 0;
  let sink = 0;
  let hyperK = 0;
  let hyperE = 0;
  let inside = 0;
  let maxLean = 0;
  let wl = 1;
  let hl = 1;
  let wIn = 0;
  for (const f of fr) {
    wIn = Math.max(wIn, f.wIn);
    wl = Math.min(wl, f.wl);
    hl = Math.min(hl, f.hl);
    // A hop lifts the whole body; what counts is a foot short of the floor the body stands on.
    if (f.air < 0.02) float = Math.max(float, Math.min(f.fL, f.fR) - Math.max(0, f.air));
    sink = Math.min(sink, f.fL, f.fR);
    hyperK = Math.min(hyperK, f.kL, f.kR);
    hyperE = Math.min(hyperE, f.eL, f.eR);
    inside = Math.max(inside, f.inL, f.inR);
    maxLean = Math.max(maxLean, Math.abs(f.lean));
  }
  rows.push({ k, float: +float.toFixed(3), sink: +sink.toFixed(3), hyperK: +hyperK.toFixed(2), hyperE: +hyperE.toFixed(2), inside, lean: +maxLean.toFixed(2), wLow: +wl.toFixed(3), hLow: +hl.toFixed(3), wIn });
}
console.table(rows);
console.log('errors', errs);
await browser.close();
await vite.close();
