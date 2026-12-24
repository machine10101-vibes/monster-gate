// The stage film.mjs photographs on: one monster driven the way World 1 drives it (its states, on its clock), drawn
// by the game's own Monster class with the real effects. Nothing here is part of the game.
import * as THREE from 'three';
import { Monster, DEFS } from '../../src/entities/monsters.js';
import { FX } from '../../src/engine/fx.js';
import { VFX } from '../../src/engine/vfx.js';
import { qualityById } from '../../src/engine/quality.js';
import { buildProjectileMesh, endProjectile, initProjectile, tickProjectile } from '../../src/systems/skillfx.js';
import { syncWorldClock } from '../../src/world/worldClock.js';
import { FEL_BOLT } from '../../src/data/orcWarband.js';
import * as kits from './kits.js';

const T0 = 1_800_000_000_000;
let now = T0;
Date.now = () => now;
performance.now = () => now - T0;
// What fades by requestAnimationFrame fades on the stage's clock too.
let frames = [];
window.requestAnimationFrame = (fn) => frames.push(fn);
syncWorldClock(T0, T0, T0);

const DT = 1 / 60;
const noop = () => {};
const quiet = new Proxy({}, { get: () => noop });

let S = null;
function stage(W, H) {
  if (S && S.W === W && S.H === H) return S;
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x3b434d);
  scene.fog = new THREE.Fog(0x3b434d, 60, 170);
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x6a6458, 1.5), new THREE.AmbientLight(0xc8d4e8, 0.35));
  const sun = new THREE.DirectionalLight(0xfff0d2, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshLambertMaterial({ color: 0x6c675f }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const grid = new THREE.GridHelper(48, 24, 0x5d5850, 0x5d5850);
  grid.position.y = 0.01;
  scene.add(grid);
  // A hunter's height, where the hunter stands.
  const dummy = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 1.0, 4, 12), new THREE.MeshLambertMaterial({ color: 0x7d96ad }));
  dummy.castShadow = true;
  scene.add(dummy);
  const cam = new THREE.PerspectiveCamera(34, W / H, 0.1, 400);
  const quality = qualityById('high');
  const game = {
    scene, quality, monsters: [], projectiles: [], vfxAuras: {}, time: 0, camera: cam,
    player: { pos: dummy.position, hp: 100, dead: false, invuln: 0, hurt: () => false },
    world: { heightAt: () => 0, groundAt: () => 0, canStep: () => true, resolve: noop, waterAt: () => null, blocked: () => false, realm: 'over' },
    sky: { night: 0 }, hud: quiet, audio: quiet, net: null, mmo: { entities: { monsters: [] } },
    shake: noop, punch: noop, hitstop: noop, screenOf: () => [0, 0, true],
    spawnProjectile(o) {
      const mesh = buildProjectileMesh(o);
      mesh.position.set(o.x, o.y, o.z);
      mesh.rotation.y = Math.atan2(o.vx, o.vz);
      scene.add(mesh);
      const p = { vy: 0, gravity: 0, ...o, mesh, age: 0, hit: new Set() };
      this.projectiles.push(p);
      initProjectile(this, p);
    },
  };
  game.fx = new FX(scene, quality);
  game.vfx = new VFX(game);
  game.fx.vfx = game.vfx;
  for (const k of ['motes', 'gateMotes']) if (game.fx[k]) game.fx[k].visible = false;
  S = { W, H, canvas, renderer, scene, cam, game, sun, dummy, models: new Map() };
  return S;
}

/** A signature attack from the middle of the stage, at a hunter `AIM` metres off. */
const AIM = 9;
const cast = (sp) => ({ x: 0, z: 0, yaw: 0, ax: 0, az: sp.move?.d || (sp.aimed ? AIM : 0) });
const reachOf = (sp) => Math.max(...sp.marks(cast(sp)).map((k) => Math.hypot(k.x, k.z) + (k.r || k.l) * 0.7));

/** Every attack of every monster: the server's state names and seconds. */
function list() {
  const out = [];
  for (const type of Object.keys(DEFS)) {
    if (type === 'chicken') continue;
    const kit = kits.of(type);
    if (kit) for (const [attack, s] of Object.entries(kit)) out.push({ type, attack, wind: s.wind, strike: s.strike, rest: 0.8, lunge: s.lunge || 0, reach: s.special ? reachOf(s) : Array.isArray(s.at) ? Math.max(...s.at.map(([f, side, r]) => Math.hypot(f, side) + r)) : s.l || (s.off || s.at || 0) + (s.r || 6), kit: true, special: s.special });
    if (!kit || kits.PLAIN.has(type)) {
      const bolt = kits.SHOOTERS.has(type);
      for (let i = 0; i < (kits.variants?.(type) || 1); i++) {
        out.push({ type, attack: i ? `attack${i + 1}` : 'attack', wind: bolt ? FEL_BOLT.windMs / 1000 : 0.55, strike: bolt ? FEL_BOLT.releaseMs / 1000 : 0.35, rest: bolt ? 0.9 : 0.55, lunge: 0, reach: bolt ? 8 : 2.5, bolt, variant: i });
      }
    }
  }
  return out;
}

function shoot(job, { W, H, zoom = 1 }) {
  const at = [window.realNow()];
  const st = stage(W, H);
  const { game, scene, cam, renderer, canvas, dummy, sun } = st;
  const errors = [];
  // The dice pick the stroke by the count of the monster's states: start the count where they pick this one.
  let seq = 0;
  if (!job.kit) while (seq < 400 && !kits.isStroke(`film_${job.type}`, job.type, seq + 3, job.variant || 0)) seq++;
  const m = new Monster(game, job.type, 0, 0);
  at.push(window.realNow());
  m.spawnT = 0;
  m.serverId = `film_${job.type}`;
  m.serverAuthoritative = true;
  game.monsters = [m];
  const row = { id: m.serverId, type: job.type, x: 0, y: 0, z: 0, yaw: 0, state: 'idle', hp: m.maxHp, maxHp: m.maxHp, sq: seq, sa: now };
  game.mmo.entities.monsters = [row];
  const box = new THREE.Box3();
  // Its size at rest frames every picture of it the same way.
  m.yaw = m.vyaw = m.prevYaw = 0;
  const tell = (state, more = {}) => {
    Object.assign(row, more, { state, sq: ++seq, sa: now });
    m.applyServerState({ ...row });
  };
  let cost = 0;
  let n = 0;
  const step = () => {
    now += DT * 1000;
    game.time += DT;
    const run = frames;
    frames = [];
    for (const fn of run) fn(now - T0);
    try {
      m.update(DT);
    } catch (e) {
      if (errors.length < 3) errors.push(`${row.state}: ${e.message} ${(e.stack || '').split('\n')[1] || ''}`);
    }
    for (const p of game.projectiles) {
      p.age += DT;
      p.vy -= p.gravity * DT;
      const q = p.mesh.position;
      q.x += p.vx * DT; q.y += p.vy * DT; q.z += p.vz * DT;
      tickProjectile(game, p, DT);
      if (p.age > p.life) { p.dead = true; scene.remove(p.mesh); endProjectile(game, p, true); }
    }
    game.projectiles = game.projectiles.filter((p) => !p.dead);
    game.fx.update(DT, game.time, dummy.position, 600, 0, 0);
    game.vfx.update(DT, cam);
  };
  const run = (secs) => { for (let t = 0; t < secs - 1e-6; t += DT) step(); };
  dummy.position.set(0, 0.84, 60);
  tell('idle');
  run(0.7);
  m.obj.updateMatrixWorld(true);
  box.setFromObject(m.obj);
  const size = box.getSize(new THREE.Vector3());
  const tall = Math.max(size.y, 1);
  const wide = Math.max(size.x, size.z);
  const sp = job.special ? kits.of(job.type)[job.attack] : null;
  const far = sp ? (sp.aimed || sp.move ? AIM : 7) : Math.min(Math.max(job.reach * 0.75, size.z * 0.5 + 0.9), wide * 0.6 + 9);
  dummy.position.set(0, 0.84, far);
  const span = sp ? Math.max(tall * 1.7, wide * 0.9, job.reach * 0.86) * zoom : Math.max(tall * 1.5, wide * 0.95, (far + size.z * 0.5) * 0.8);
  const ang = 0.92;
  const mid = new THREE.Vector3(0, tall * 0.5, Math.min(far * 0.36, span * 0.4));
  const d = (span * 0.5) / Math.tan((cam.fov * Math.PI) / 360) + span * 0.2;
  if (sp) mid.z = Math.max(...sp.marks(cast(sp)).map((k) => k.z + (k.shape === 'circle' ? k.r : Math.max(0, Math.cos(k.yaw)) * (k.r || k.l)))) * 0.42;
  cam.position.set(mid.x + Math.sin(ang) * d, mid.y + d * (sp ? 0.42 : 0.3), mid.z + Math.cos(ang) * d);
  cam.lookAt(mid);
  cam.updateMatrixWorld(true);
  sun.position.set(span * 0.9, span * 2.2, span * 1.1);
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -span * 1.6; sc.right = sc.top = span * 1.6; sc.near = 0.1; sc.far = span * 6;
  sc.updateProjectionMatrix();
  tell('chase');
  run(0.4);

  at.push(window.realNow());
  const shots = [];
  const snap = (label) => {
    renderer.render(scene, cam);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    c.getContext('2d').drawImage(canvas, 0, 0);
    shots.push([label, c]);
  };
  const timed = (secs, marks) => {
    let t = 0;
    const left = [...marks];
    while (t < secs - 1e-6) {
      if (sp && row.state === sp.name) [row.x, row.z] = kits.pathOf(sp, cast(sp), t + DT);
      const a = window.realNow();
      step();
      cost += window.realNow() - a;
      n++;
      t += DT;
      while (left.length && t >= left[0][0] - 1e-6) snap(left.shift()[1]);
    }
    for (const l of left) snap(l[1]);
  };
  const aim = [dummy.position.x, 1.1, dummy.position.z];
  const b = sp && cast(sp);
  tell(job.kit ? `${job.attack}wind` : 'windup', sp ? { sp: [b.x, b.z, b.yaw, b.ax, b.az, 1] } : {});
  timed(job.wind, [[job.wind * 0.5, 'winding up'], [job.wind * 0.94, 'about to strike']]);
  tell(job.kit ? job.attack : 'attack', { aim: job.bolt ? aim : undefined, z: row.z + job.lunge });
  const k = job.strike;
  if (sp) {
    // A picture as each wave of its marks lands, and one between where the wait is long.
    const ats = [...new Set(sp.marks(b).map((q) => q.at))].sort((x, y) => x - y);
    let shown = [...ats.map((v) => v + 0.09), 0.12, ats[0] * 0.55].filter((v) => v > 0.05).sort((x, y) => x - y);
    shown = shown.filter((v, i) => !i || v - shown[i - 1] > 0.1 || v === shown.at(-1));
    for (let i = 1; i < shown.length && shown.length < 6; i++) {
      if (shown[i] - shown[i - 1] <= 0.3) continue;
      shown.splice(i, 0, (shown[i - 1] + shown[i]) / 2);
      i++;
    }
    while (shown.length > 6) shown.splice(1 + ((shown.length - 2) >> 1), 1);
    timed(k, shown.map((v) => [Math.min(v, k - 0.02), `${v.toFixed(2)} s`]));
    if (m.special?.failed) errors.push(`effects: ${m.special.failed.stack.split('\n').slice(0, 3).join(' ')}`);
  } else timed(k, [[Math.min(0.07, k * 0.2), 'strikes'], [k * 0.45, 'lands'], [k * 0.92, 'follows through']]);
  if (m.broke) errors.push(`effects: ${m.broke.split('\n').slice(0, 3).join(' ')}`);
  tell('recover');
  timed(job.rest, [[Math.min(0.3, job.rest * 0.4), 'recovers']]);

  at.push(window.realNow());
  const sheet = document.createElement('canvas');
  sheet.width = W * shots.length;
  sheet.height = H + 18;
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  ctx.font = '12px sans-serif';
  shots.forEach(([label, c], i) => {
    ctx.drawImage(c, i * W, 18);
    ctx.fillStyle = '#e8e8e8';
    ctx.fillText(i ? label : `${DEFS[job.type].name}: ${job.attack} — ${label}`, i * W + 5, 13);
  });
  // Clear the stage for the next one.
  for (const p of game.projectiles) scene.remove(p.mesh);
  game.projectiles = [];
  try { m.clearWarn(); m.clearStrikes(); m.dispose?.(); } catch { /* it is going anyway */ }
  scene.remove(m.obj);
  game.fx.particles.length = 0;
  for (const s of game.fx.tele) { s.active = false; s.mesh.visible = false; }
  game.vfx.clear();
  game.monsters = [];
  row.id = '';
  dummy.position.set(0, 0.84, 60);
  for (let i = 0; i < 90; i++) { now += DT * 1000; game.fx.update(DT, game.time, dummy.position, 600, 0, 0); game.vfx.update(DT, cam); }
  at.push(window.realNow());
  return { parts: at.map((v, i) => (i ? Math.round(v - at[i - 1]) : 0)).slice(1), img: sheet.toDataURL('image/jpeg', 0.88), errors, cost: +(cost / n).toFixed(3) };
}

window.film = { list, shoot };
