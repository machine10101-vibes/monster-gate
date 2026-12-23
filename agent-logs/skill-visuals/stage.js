// The real hunter, the real skill code and the real effects on a bare lit field, at a fixed World 1 time: used by
// gallery.mjs (pictures) and cost.mjs (numbers). Nothing here is part of the game.
import { THREE, DT, make, tick, beginStep, WEAPONS } from '../hunter-motion/sim.js';
import { VFX } from '../../src/engine/vfx.js';
import { FX } from '../../src/engine/fx.js';
import { castSkillVisual, updateSkillWorld } from '../../src/systems/skillcast.js';
import { buildProjectileMesh, endProjectile, initProjectile, meleeSwing, tickProjectile } from '../../src/systems/skillfx.js';
import { stepLunge } from '../../src/entities/attackCombos.js';
import { SKILLS } from '../../src/data/skills.js';
import { qualityById } from '../../src/engine/quality.js';

const T0 = 1_800_000_000_000;
const noop = () => {};
const quiet = new Proxy({}, { get: () => noop });

/** A field with a hunter holding `weapon` and two still foes in front of them. */
export function stage(weapon, { quality = 'high', night = false } = {}) {
  let now = T0;
  Date.now = () => now;
  const p = make(weapon);
  const classId = WEAPONS[weapon][1];
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(night ? 0x121a2c : 0x8fb4c8);
  const k = night ? 0.3 : 1;
  scene.add(new THREE.HemisphereLight(0xa6d6ff, 0x6f8058, 1.1 * k), new THREE.AmbientLight(0xc8d4e8, 0.22 * k));
  const sun = new THREE.DirectionalLight(0xfff0d2, 2.1 * k);
  sun.position.set(5, 9, -6);
  scene.add(sun);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90, 1, 1), new THREE.MeshLambertMaterial({ color: 0x5c8a44 }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  scene.add(p.obj, p.trail.mesh);
  p.trail.scene = scene;
  const foes = [[0.5, 2.6], [-1.3, 4.6]].map(([x, z], i) => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.9, 4, 10), new THREE.MeshLambertMaterial({ color: 0x6a4a44 }));
    m.position.set(x, 0.87, z);
    scene.add(m);
    return { mesh: m, x, y: 0, z, yaw: Math.PI, radius: 0.5, hover: 0, hp: 1e6, maxHp: 1e6, dead: false, serverId: `f${i}`, markT: 0, stun: 0, poisonT: 0, burnT: 0, slowT: 0, def: { aggro: 5, dmg: 5 }, afflict: noop, showAffliction: noop, endAffliction: noop, hurt: noop };
  });
  const q = qualityById(quality);
  const game = p.game;
  game.player = p;
  Object.assign(game, {
    scene, quality: q, monsters: foes, projectiles: [], skillState: null, vfxAuras: {}, items: [p.item], sel: 0,
    world: { heightAt: () => 0, canStep: () => true, resolve() {}, waterAt: () => null, blocked: () => false }, sky: { night: night ? 1 : 0 }, hud: quiet, audio: quiet, mmo: null, targeting: null,
    progress: new Proxy({ classId, data: {}, skillPoints: () => ({ spent: 0 }), drawArrow: () => true, level: () => 1 }, { get: (o, key) => (key in o ? o[key] : () => 0) }),
    shake: noop, punch: noop, hitstop: noop, strikeMonster: noop, retaliate: noop, screenOf: () => [0, 0, true],
    worldView: { localPlayerId: () => 'wv:ann' },
    spawnProjectile(o) {
      const mesh = buildProjectileMesh(o);
      mesh.position.set(o.x, o.y, o.z);
      mesh.rotation.y = Math.atan2(o.vx, o.vz);
      scene.add(mesh);
      const proj = { vy: 0, gravity: 0, ...o, mesh, age: 0, hit: new Set() };
      this.projectiles.push(proj);
      initProjectile(this, proj);
    },
  });
  game.fx = new FX(scene, q);
  game.vfx = new VFX(game);
  game.fx.vfx = game.vfx;
  const cam = new THREE.PerspectiveCamera(42, 16 / 10, 0.1, 200);
  const look = (a = 2.45, d = 7.2, h = 3.1) => {
    cam.position.set(Math.sin(a) * d, h, 1.1 + Math.cos(a) * d);
    cam.lookAt(0, 1.0, 1.1);
    cam.updateMatrixWorld(true);
  };
  look();
  const flyShots = () => {
    for (const s of game.projectiles) {
      s.age += DT;
      s.vy -= s.gravity * DT;
      const m = s.mesh.position;
      m.x += s.vx * DT; m.y += s.vy * DT; m.z += s.vz * DT;
      tickProjectile(game, s, DT);
      const met = !s.pierce && foes.some((f) => Math.hypot(f.x - m.x, f.z - m.z) < f.radius + (s.r || 0.3));
      if (s.age > s.life || m.y < 0.1 || met) {
        s.dead = true;
        scene.remove(s.mesh);
        endProjectile(game, s, m.y < 0.1);
      }
    }
    game.projectiles = game.projectiles.filter((s) => !s.dead);
  };
  const TIMERS = ['warcryT', 'packT', 'evasionT', 'sprintT', 'flurryT', 'cripT', 'danceT', 'blurT', 'ironT', 'faithT', 'retribT'];
  const step = (vx = 0, vz = 0) => {
    now += DT * 1000;
    for (const t of TIMERS) if (p[t] > 0) p[t] -= DT;
    if (p.leapT > 0) {
      p.leapT -= DT;
      vx = p.leapDir.x * (p.leapSpeed || 6); vz = p.leapDir.z * (p.leapSpeed || 6);
      p.pos.y = Math.max(0, Math.sin(Math.max(0, p.leapT / 0.42) * Math.PI) * 0.9);
      if (p.leapT <= 0 && p.leapArm) { p.leapArm = false; p.leapLand = true; p.pos.y = 0; }
    }
    tick(p, vx, vz);
    p.updateTrail(DT);
    updateSkillWorld(game, DT);
    flyShots();
    game.fx.update?.(DT, cam, p.pos);
    game.vfx.update(DT, cam);
  };
  const cast = (id) => {
    p.fxSeq = (p.fxSeq || 0) + 1;
    p.cds = {};
    p.fury = p.mana = p.stamina = 999;
    return castSkillVisual(game, id);
  };
  /** One swing of the weapon's chain with its effects; each(tt) after every frame. */
  const swing = (combo, each) => {
    p.attackId = (p.attackId || 0) + 1;
    const s = beginStep(p, combo);
    let hit = false;
    while (p.stateT / p.stateDur < 1) {
      const tt = p.stateT / p.stateDur;
      const v = stepLunge(s, tt);
      if (!hit && tt >= s.hit) {
        hit = true;
        if (p.item.kind === 'melee') meleeSwing(game, p, p.item, combo, (p.item.reach || 2.4) * (s.reach ?? 1), s.fx);
        else game.spawnProjectile({ ...p.shotOf(p.item, p.facing), cosmetic: true });
      }
      step(Math.sin(p.yaw) * v, Math.cos(p.yaw) * v);
      each(Math.min(1, p.stateT / p.stateDur), s);
    }
    p.setState('idle');
  };
  const reset = () => {
    for (let i = 0; i < 200; i++) step();
    game.vfx.clear();
    p.pos.set(0, 0, 0);
    p.yaw = 0;
    p.syncObj();
    step();
  };
  return { THREE, DT, SKILLS, p, game, scene, cam, look, step, cast, swing, reset, foes };
}
