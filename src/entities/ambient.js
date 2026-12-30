import * as THREE from 'three';
import { buildHumanoid, S } from './humanoid.js';
import { buildButterfly } from './creatures.js';
import { buildHen, poseHen } from './hen.js';
import { RigGroup } from '../engine/rigPass.js';
import { townQueue } from './townQueue.js';
import { HirelingNPC } from './hireling.js';
import { liftFeet, settleFeet } from './footfall.js';
import { clamp, RNG, shade } from '../engine/voxel.js';
import { ZONE, WATER_Y } from '../world/terrain.js';
import { WEAVER_FACING } from '../world/weaverCorner.js';
import { TANNER_FACING } from '../world/leatherShop.js';
import { worldSeconds } from '../world/worldClock.js';

/** Talk / F range. Matches Lira's stall so Mira is not tighter than the crate. */
export const NPC_TALK_RANGE = 3.4;

const TAU = Math.PI * 2;
function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/*
 * On World 1 every hunter must see the village alike: the same people standing in the same spots, the same
 * butterflies over the same flowers. So nothing here draws on the
 * browser's own dice or clock. Each creature's whereabouts is worked out from the world clock
 * (src/world/worldClock.js) and its own fixed seed; folk turn to whichever hunter is nearest, local or not.
 */

/** A fixed number for a name, so the same creature gets the same seed on every screen. */
function seedOf(key) {
  let h = 2166136261;
  const str = String(key);
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A fixed pick in 0..1 for (seed, step, which). */
export function hash01(seed, k, salt = 0) {
  let h = Math.imul((seed ^ 0x9e3779b9) | 0, 0x85ebca6b) ^ Math.imul(((k | 0) + 0x27d4eb2f) | 0, 0xc2b2ae35) ^ Math.imul((salt + 0x165667b1) | 0, 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** The nearest hunter to (x, z): this screen's own and every other hunter in sight. */
export function nearestHunter(game, x, z) {
  let best = null;
  let bd = Infinity;
  const P = game.player;
  if (P?.pos && !P.dead) {
    bd = Math.hypot(P.pos.x - x, P.pos.z - z);
    best = { x: P.pos.x, z: P.pos.z };
  }
  for (const r of game.remotes?.values?.() || []) {
    if (!r?.ready || r.dead) continue;
    const d = Math.hypot(r.x - x, r.z - z);
    if (d < bd) {
      bd = d;
      best = { x: r.x, z: r.z };
    }
  }
  return best ? { ...best, d: bd } : null;
}

/**
 * A slow wander inside a box of half-size (ax, az) round (cx, cz), as a pure function of time, with stops:
 * in every `period` seconds the walker moves for `walk` of them and stands for the rest.
 * Returns { x, z, dx, dz, moving } (dx, dz: the heading, kept while standing).
 */
export function graze(seed, cx, cz, ax, az, T, { period = 10, walk = 4, speed = 0.4 } = {}) {
  const off = hash01(seed, 7, 1) * period;
  const s = T + off;
  const k = Math.floor(s / period);
  const u = s - k * period;
  const tau = k * walk + Math.min(u, walk);
  const p = [0, 1, 2, 3].map((i) => hash01(seed, i, 2) * TAU);
  const fx = speed / Math.max(0.5, ax);
  const fz = speed / Math.max(0.5, az);
  const x = cx + ax * (0.6 * Math.sin(fx * tau + p[0]) + 0.4 * Math.sin(1.7 * fx * tau + p[1]));
  const z = cz + az * (0.6 * Math.sin(fz * tau + p[2]) + 0.4 * Math.sin(1.7 * fz * tau + p[3]));
  const dx = ax * fx * (0.6 * Math.cos(fx * tau + p[0]) + 0.68 * Math.cos(1.7 * fx * tau + p[1]));
  const dz = az * fz * (0.6 * Math.cos(fz * tau + p[2]) + 0.68 * Math.cos(1.7 * fz * tau + p[3]));
  return { x, z, dx, dz, moving: u < walk };
}

/** Seconds a roaming villager's leg lasts: a walk from one spot to the next, then a stand. */
const ROAM_LEG = 12;
const ROAM_SPEED = 1.15;

export const NPC_DEFS = [
  // Oakhollow's class trainers. Their ids are the plain otr_* ids the class quests name.
  { id: 'otr_warrior', name: 'Garrick Stonebrow', title: 'Warrior Trainer', spot: 'otr_warrior', service: 'trainer', trainerClass: 'warrior', yaw: -0.74, look: { skin: 0xd09a70, hair: 0x5a3a22, hairStyle: 'short', beard: true, tunic: 0x8a3428, sleeve: 0x5a4a3a, pants: 0x3a2e24, boots: 0x2a2018, bracer: true, metal: 0x8e9298, belt: true, seed: 430 }, lines: ['Every warrior in this valley learned to stand from me first. Brannoc in Gilantre teaches the rest.', 'Skills cost gold and a level to hold them. Bruises are free.'] },
  { id: 'otr_ranger', name: 'Wren Halloway', title: 'Ranger Trainer', spot: 'otr_ranger', service: 'trainer', trainerClass: 'ranger', yaw: 1.53, look: { skin: 0xe8c09a, hair: 0x3a2a1a, hairStyle: 'long', tunic: 0x4a6a34, sleeve: 0x6a5438, pants: 0x4a3a2c, boots: 0x3a2a1c, hat: 'hood', hatColor: 0x3a5a2a, belt: true, seed: 431, eye: 0x4a7a3a }, lines: ['The meadow is the best teacher a bow ever had. I am the second best.', 'Learn the wind here. Sela in Gilantre will teach you the beasts.'] },
  { id: 'otr_mage', name: 'Edda Quillsworth', title: 'Mage Trainer', spot: 'otr_mage', service: 'trainer', trainerClass: 'mage', yaw: 0.66, look: { skin: 0xf0d0b0, hair: 0xb8b0c8, hairStyle: 'long', tunic: 0x34408a, sleeve: 0x4a56a0, pants: 0x262038, boots: 0x1c1620, hat: 'hood', hatColor: 0x28306a, belt: true, seed: 432, eye: 0x7a9aff }, lines: ['A village teacher, yes. Every great mage started with a village teacher and a singed sleeve.', 'Spells are bought with gold and paid for with focus. Bring both.'] },
  { id: 'otr_paladin', name: 'Sister Maren Dawnhollow', title: 'Paladin Trainer', spot: 'otr_paladin', service: 'trainer', trainerClass: 'paladin', yaw: -2.59, look: { skin: 0xdcae88, hair: 0xc89a4a, hairStyle: 'short', tunic: 0xece4cc, sleeve: 0xcabb8c, pants: 0x4a4030, boots: 0x3a2e20, metal: 0xd8c890, belt: true, seed: 433 }, lines: ['The light found this valley long before the gate did. It will be here after.', 'I teach the first prayers and the first swings. Ser Aldous in Gilantre teaches what comes after.'] },
  { id: 'otr_rogue', name: 'Jory Latch', title: 'Rogue Trainer', spot: 'otr_rogue', service: 'trainer', trainerClass: 'rogue', yaw: -1.65, look: { skin: 0xd8b08a, hair: 0x2a2420, hairStyle: 'short', tunic: 0x2e2a3a, sleeve: 0x4a4038, pants: 0x2a2622, boots: 0x1c1814, hat: 'hood', hatColor: 0x242030, strap: 0x5a4630, belt: true, seed: 435, eye: 0x6a5a8a }, lines: ['You walked up the front of the camp. Everyone does, the first time.', 'I teach the first cuts and how to go unlooked at. Sabine Farrow in Gilantre teaches the rest.'] },
  // Oakhollow's Enchanting Trainer: teaches enchantments for gold as the hunter's Enchanting level rises.
  { id: 'otr_enchanter', name: 'Ysolde Runewright', title: 'Enchanting Trainer', spot: 'otr_enchanter', service: 'enchanter', yaw: 2.52, look: { skin: 0xe6c0a0, hair: 0x2a1a3a, hairStyle: 'long', tunic: 0x5a2a7a, sleeve: 0x8a5ab0, pants: 0x2a2038, boots: 0x1e1626, hat: 'hood', hatColor: 0x3a1a5a, belt: true, seed: 434, eye: 0xc27bff }, lines: ['Steel remembers what you teach it. Fire, frost, blood: I can show you how to bind them all.', 'Every enchantment costs gold to learn and a little more to bind. Open the Enchanting window from your Stats page.'] },
  // Oakhollow's Weaving Trainer: gives out the shears, and teaches patterns for gold as Weaving rises.
  { id: 'otr_weaver', name: 'Wilhelmina Weftwood', title: 'Weaving Trainer', spot: 'otr_weaver', service: 'weaver', yaw: WEAVER_FACING, look: { skin: 0xe2b08a, hair: 0xd8d0c4, hairStyle: 'long', tunic: 0xa84f6a, sleeve: 0xf0e4cc, pants: 0x5a4436, boots: 0x3a2a20, hat: 'cap', hatColor: 0xe58fb4, belt: true, seed: 436, eye: 0x5a7a4a }, lines: ['A sheep, a pair of shears and a dry afternoon. That is all any robe ever was, to begin with.', 'Spinning and weaving I give away. Patterns cost gold, because patterns are where the mistakes were made, and I made all of them.'] },
  // Oakhollow's Leatherman Trainer, outside his shop: teaches blueprints for ranger and rogue leathers for gold.
  { id: 'otr_tanner', name: 'Haldor Tawney', title: 'Leatherman Trainer', spot: 'otr_tanner', service: 'tanner', yaw: TANNER_FACING, look: { skin: 0xc68a5c, hair: 0x7a3a1c, hairStyle: 'short', beard: true, tunic: 0xd8c8a4, sleeve: 0xc8b68e, apron: 0x6b3a20, pants: 0x4a3222, boots: 0x2e1f16, bracer: true, belt: true, metal: 0xb9a06a, seed: 437, eye: 0x6a4a2a }, lines: ['Two hides to a side of leather. One hide teaches you patience, and the other one you keep.', 'Tanning I give away. Blueprints cost gold. There is a Strider cut for bows and a Prowler cut for knives, and nobody has ever thanked me for mixing them up.', 'Start with cows. They graze in Longacre and Eastleas, and there are a few in the pasture at Wend. They will not fight you. They will just look at you, and that is worse.'] },
  { id: 'dalla', name: 'Dalla', title: 'Item Merchant', spot: 'dalla', service: 'market', yaw: Math.PI, look: { skin: 0xe8b892, hair: 0x6a4428, tunic: 0x89652e, sleeve: 0xe9dfc8, pants: 0x40352c, boots: 0x30251b, belt: true, seed: 71 }, lines: ['Bring your gathered goods and monster parts for gold.'] },
  {
    id: 'guild',
    name: 'Mira',
    title: 'Guild Receptionist',
    spot: 'guild',
    yaw: 0.2,
    look: { skin: 0xf0c09a, hair: 0xa8502a, hairStyle: 'short', hairLen: 7, tunic: 0x2f7f5a, sleeve: 0xe9dfc8, pants: 0x4a3a2c, boots: 0x3a2a1f, vest: true, strap: 0x2a5f44, belt: true, seed: 11, eye: 0x2f6f4f },
    lines: [
      'Welcome to the Hunter Guild! The Monster Gate to the north has been restless again.',
      'Every class has a trainer here in Oakhollow: Garrick and Wren on the west side of the square, Edda and Sister Maren on the east, and Jory Latch out of sight behind Greyrock Pit. Your journal says which one is yours.',
      'Slay five creatures and the guild board will pay you in gold. Use Space to roll away from danger.',
      'Hold Shift to raise your shield. Blocking a charging boar is very satisfying.',
      'Monster parts can be smithed into gear. Bram the blacksmith keeps the smithy by Greyrock Pit, just outside town. The forge and the anvils are inside.',
      'Lira the alchemist sells healing draughts and spirit philters from her stall on the south road.',
      'Ysolde Runewright, on the cobbles south-west of the well, teaches enchanting. Blood, frost and lightning bound to your own blade.',
      'Wilhelmina Weftwood keeps a loom on the green behind the market stalls, above the pond. Ask her for a pair of shears, and she will have you in a robe of your own making.',
      'Haldor Tawney has opened a leather shop on the west road, beside the ranger camp. He pays no gold for hides, but he will show a ranger or a rogue how to wear one.',
      'When the hunt starts to stick, press K. Warrior, Ranger, Mage, Paladin, and Rogue each keep three paths, and the same points raise your attributes.',
      'The board in the hall pins three bounties that pay gold and training. They rotate. Do not try to turn the same stack in twice.',
      'Hellspire and Dawnspire are still at war on the Endless Field. If you have the guild mark, ask me about the keeps.',
    ],
  },
  {
    id: 'smith',
    name: 'Bram',
    title: 'Blacksmith',
    spot: 'smith',
    yaw: 0.6,
    look: { skin: 0xc58a5e, hair: 0x1c1410, hairStyle: 'short', beard: true, tunic: 0x6a4a32, sleeve: 0x6a4a32, apron: 0x3e3a38, pants: 0x2a2220, boots: 0x1f1814, bracer: true, seed: 5, metal: 0x777a80 },
    lines: [
      'Steel and leather, friend. That greatsword on your back has seen better days.',
      'Wraiths cannot take a hit from the hammer. Heavy swings, heavy knockback.',
      'Smelt the pit ore at my forge, then take the bars to an anvil and make the piece yourself. Copper first, then iron, then steel from iron and coal. Monster parts work too.',
    ],
  },
  {
    id: 'alchemist',
    name: 'Lira',
    title: 'Alchemist',
    spot: 'alchemist',
    service: 'alchemy',
    yaw: -1.48,
    look: { skin: 0xe8b892, hair: 0x2a1838, hairStyle: 'short', hairLen: 6, tunic: 0x3a2460, sleeve: 0x4c3278, apron: 0x1d3a32, pants: 0x241c30, boots: 0x1a141c, hat: 'hood', hatColor: 0x3a2460, belt: true, seed: 21, eye: 0x3ecf7a },
    lines: [
      'Bubbles, brews and things that glow. Mind the fumes.',
      'A healing draught mends the cuts. A spirit philter fills the bolt.',
    ],
  },
  {
    id: 'farmer',
    name: 'Old Tobin',
    title: 'Farmer',
    spot: 'farmer',
    yaw: 2.4,
    look: { skin: 0xe0a878, hair: 0xd8d4cc, hairStyle: 'short', beard: true, tunic: 0xb8452f, sleeve: 0xb8452f, pants: 0x3f68a8, boots: 0x3a2a1f, hat: 'straw', seed: 8 },
    lines: [
      'The wheat is ripe, but those slimes keep hopping through my fence.',
      'Fowl wander in from the meadow. Gentle things, but they never listen.',
    ],
  },
  {
    id: 'child',
    name: 'Pip',
    title: 'Apprentice',
    spot: 'child',
    yaw: 3.0,
    scale: 0.7,
    look: { skin: 0xf2c8a0, hair: 0x6a3a1c, hairStyle: 'messy', tunic: 0x3c6fb5, sleeve: 0x3c6fb5, pants: 0x5a4a38, boots: 0x3a2a1f, hat: 'cap', hatColor: 0xc8402f, seed: 14 },
    lines: ['Are you really going into the Gate? Wow! Bring me a shiny gem!', 'I want to be a hunter someday. Teach me the roll!'],
  },
];

export class NPC {
  constructor(game, def) {
    this.game = game;
    this.def = def;
    this.name = def.name;
    this.id = 'npc-' + def.id;
    const spot = game.world.npcSpots[def.spot];
    this.x = spot.x;
    this.z = spot.z;
    this.y = game.world.heightAt(this.x, this.z);
    // Everyone wears the realistic body. Class trainers dress as their class; the rest in plain clothes.
    // Built plain at load; npcDetail() puts nearby folk on the hunters' hd body (sculpted head, fists, rounded limbs).
    this.model = this.buildBody(false);
    this.hd = false;
    this.obj = new RigGroup();
    this.obj.add(this.model.root);
    if (def.scale) this.obj.scale.setScalar(def.scale);
    this.obj.position.set(this.x, this.y, this.z);
    this.yaw = def.yaw;
    this.baseYaw = def.yaw;
    this.obj.rotation.y = this.yaw;
    this.seed = seedOf(this.id);
    this.phase = hash01(this.seed, 0, 9) * 10;
    this.home = { x: this.x, z: this.z };
    this.legs = new Map();
    this.line = 0;
    game.scene.add(this.obj);
    if (!def.roam) game.world.circle(this.x, this.z, 0.4);
    this.height = 1.9 * (def.scale || 1);
    this.speed = 0;
  }

  update(dt, t, wt = worldSeconds()) {
    const P = this.game.player.pos;
    const d = Math.hypot(P.x - this.x, P.z - this.z);
    if (this.def.roam) this.roamAt(wt);
    else this.speed = 0;
    // Folk turn to the nearest hunter, whoever's screen this is, so every hunter sees them face the same way.
    const near = nearestHunter(this.game, this.x, this.z);
    const dx = near ? near.x - this.x : 0;
    const dz = near ? near.z - this.z : 0;
    const nd = near ? near.d : Infinity;
    const target = nd < 6 && this.speed < 0.2 ? Math.atan2(dx, dz) : this.baseYaw;
    this.yaw += angDiff(this.yaw, target) * Math.min(1, dt * 4);
    this.obj.rotation.y = this.yaw;
    const m = this.model;
    const b = Math.sin(t * 2 + this.phase);
    m.hip.position.y = m.hipY + b * 0.01;
    const swing = this.speed > 0.2 ? Math.sin(t * 8 + this.phase) * 0.55 : 0;
    if (this.def.roam && this.speed > 0.2) {
      m.legL.rotation.x = swing;
      m.legR.rotation.x = -swing;
      m.armL.rotation.x = -swing * 0.55;
      m.armR.rotation.x = swing * 0.55;
    } else {
      m.legL.rotation.x *= 0.8;
      m.legR.rotation.x *= 0.8;
      m.armL.rotation.x = Math.sin(t * 1.5 + this.phase) * 0.04;
      m.armR.rotation.x = -Math.sin(t * 1.5 + this.phase) * 0.04;
    }
    const look = nd < 6 ? clamp(angDiff(this.yaw, Math.atan2(dx, dz)), -0.6, 0.6) : 0;
    m.head.rotation.y = look * 0.5;
    if (this.id === 'npc-smith') m.armR.rotation.x = -0.9 + Math.sin(t * 4) * 0.35 * (nd > 6 ? 1 : 0.15);
    if (this.id === 'npc-alchemist') {
      m.armR.rotation.x = -1.15 + Math.sin(t * 3.2) * 0.28;
      m.armL.rotation.x = -0.55 + Math.sin(t * 2.1) * 0.08;
    }
    if (this.id === 'npc-guild' && nd < 6) m.armR.rotation.z = -0.5 + Math.sin(t * 5) * 0.25;
    else m.armR.rotation.z *= 0.9;
    this.near = d < NPC_TALK_RANGE;
    if (d >= 16) {
      if (this.labelShown) this.game.hud.placePlate(this.id, 0, 0, false, { dist: d });
      this.labelShown = false;
      return;
    }
    this.labelShown = true;
    const [sx, sy, vis] = this.game.screenOf(this.x, this.y + this.height + 0.4, this.z, true);
    const mark = this.game.journal?.markFor?.(this.def.id) || '';
    const bang = mark ? `<i class="q-bang ${mark}" aria-hidden="true">!</i>` : '';
    // Said only while F does reach them: beside a fishing hole that is nearer, F fishes.
    const hint = this.near && this.def.prompt && this.game.talkTarget?.() === this ? `<small>F · ${this.def.prompt}</small>` : '';
    this.game.hud.plate(this.id, `${this.def.name}<small>${this.def.title}</small>${hint}${bang}`);
    this.game.hud.placePlate(this.id, sx, sy, vis && d < 16, { dist: d });
  }

  bodyOptions(hd) {
    const def = this.def;
    return { ...def.look, hero: false, style: 'real', kit: def.trainerClass || 'folk', hd };
  }

  buildBody(hd) {
    return buildHumanoid(this.bodyOptions(hd));
  }

  /** Swap to the hd body (up close) or back to the plain one (far away), keeping the pose the update loop drives. */
  setDetail(hd, prepared) {
    if (!!hd === this.hd) return;
    const old = this.model;
    const next = hd ? prepared || this.buildBody(true) : this.plain || this.buildBody(false);
    if (hd) this.plain = old;
    else this.plain = null;
    next.head.rotation.copy(old.head.rotation);
    for (const k of ['legL', 'legR', 'armL', 'armR']) next[k].rotation.copy(old[k].rotation);
    next.hip.position.y = next.hipY + (old.hip.position.y - old.hipY);
    this.obj.remove(old.root);
    this.obj.add(next.root);
    if (!hd) disposeBody(old);
    this.model = next;
    this.hd = !!hd;
  }

  /** A spot the villager walks to on leg `k`: inside its roaming ground, reachable in a straight line from home. */
  roamGoal(k) {
    const rects = Array.isArray(this.def.roam) ? this.def.roam : [{ x0: this.home.x - 9, z0: this.home.z - 9, x1: this.home.x + 9, z1: this.home.z + 9 }];
    for (let a = 0; a < 6; a++) {
      const rect = rects[Math.floor(hash01(this.seed, k, 10 + a) * rects.length) % rects.length];
      const g = {
        x: rect.x0 + hash01(this.seed, k, 20 + a) * (rect.x1 - rect.x0),
        z: rect.z0 + hash01(this.seed, k, 30 + a) * (rect.z1 - rect.z0),
      };
      if (this.clearPath(this.home, g)) return g;
    }
    return this.home;
  }

  /** True when a villager can walk straight from a to b: nothing to walk round, no ledge, no water. */
  clearPath(a, b) {
    const w = this.game.world;
    if (!w?.resolve || !w.canStep || !w.heightAt) return true;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil(len / 0.6));
    let y = w.heightAt(a.x, a.z);
    for (let i = 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n;
      const z = a.z + ((b.z - a.z) * i) / n;
      const pos = { x, z };
      w.resolve(pos, 0.34);
      if (Math.hypot(pos.x - x, pos.z - z) > 0.05 || !w.canStep(x, z, y)) return false;
      y = w.heightAt(x, z);
    }
    return true;
  }

  /** Leg `k`: the way from the last spot to the next, straight if it can be, else by way of home. */
  roamLeg(k) {
    let leg = this.legs.get(k);
    if (leg) return leg;
    const from = this.roamGoal(k - 1);
    const to = this.roamGoal(k);
    const pts = this.clearPath(from, to) ? [from, to] : [from, this.home, to];
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    const speed = Math.max(ROAM_SPEED, len / (ROAM_LEG - 1.5));
    leg = { pts, len, speed, walk: len / speed };
    if (this.legs.size > 6) this.legs.clear();
    this.legs.set(k, leg);
    return leg;
  }

  /** Where a roaming villager is at world time T: the same spot on every screen. */
  roamAt(T) {
    const s = T / ROAM_LEG + hash01(this.seed, 1, 3);
    const k = Math.floor(s);
    const u = (s - k) * ROAM_LEG;
    const leg = this.roamLeg(k);
    let along = Math.min(u, leg.walk) * leg.speed;
    let x = leg.pts[0].x;
    let z = leg.pts[0].z;
    let hx = 0;
    let hz = 0;
    for (let i = 1; i < leg.pts.length; i++) {
      const a = leg.pts[i - 1];
      const b = leg.pts[i];
      const seg = Math.hypot(b.x - a.x, b.z - a.z);
      if (seg > 1e-4) {
        hx = b.x - a.x;
        hz = b.z - a.z;
      }
      if (along <= seg || i === leg.pts.length - 1) {
        const f = seg > 1e-4 ? Math.min(1, along / seg) : 1;
        x = a.x + (b.x - a.x) * f;
        z = a.z + (b.z - a.z) * f;
        break;
      }
      along -= seg;
    }
    this.x = x;
    this.z = z;
    this.y = this.game.world.heightAt(x, z);
    this.obj.position.set(this.x, this.y, this.z);
    if (hx || hz) this.baseYaw = Math.atan2(hx, hz);
    this.speed = u < leg.walk && leg.len > 0.05 ? leg.speed : 0;
  }

  nextLine() {
    const l = this.def.lines[this.line % this.def.lines.length];
    this.line++;
    return l;
  }
}

function disposeBody(m) {
  m?.root?.traverse?.((o) => {
    o.geometry?.dispose?.();
    for (const mat of [].concat(o.material || [])) mat?.dispose?.();
  });
}

/** How close an NPC must be for the hd body, and how many wear it at once, by graphics preset. */
export const NPC_DETAIL = {
  high: { near: 30, max: 24 },
  medium: { near: 22, max: 14 },
  low: { near: 14, max: 6 },
};
const NPC_DETAIL_SLACK = 12;

/**
 * Nearby NPCs wear the hunters' hd body: the nearest plain NPC in reach is rebuilt (one per call, so a town
 * fills in over a few frames, never in one long stall). Going back is cheap (the plain body was kept), so every
 * hd NPC well out of reach drops in the same call; a full budget trades its farthest for a nearer plain one.
 */
export function npcDetail(npcs, px, pz, qualityId = 'high') {
  const cfg = NPC_DETAIL[qualityId] || NPC_DETAIL.high;
  const drop = cfg.near + NPC_DETAIL_SLACK;
  let far = null;
  let farD = -1;
  let near = null;
  let nearD = Infinity;
  let ahead = null, aheadD = cfg.near + 40;
  let waiting = 0;
  const queue = townQueue(npcs?.[0]?.game);
  let worn = 0;
  let dropped = 0;
  for (const n of npcs || []) {
    if (!n?.obj || !n.setDetail) continue;
    const d = Math.hypot(n.x - px, n.z - pz);
    if (queue && !n.hd && n.bodyOptions) {
      if (d > cfg.near + 40 || !n.obj.visible) queue.forget(n);
      else if (queue.ready.has(n)) waiting++;
      else if (d < aheadD && queue.canBuild(n, 'folk')) {
        ahead = n;
        aheadD = d;
      }
    }
    if (n.hd) {
      if (d > drop) { n.setDetail(false); dropped++; continue; }
      worn++;
      if (d > farD) { far = n; farD = d; }
    } else if (d <= cfg.near && n.obj.visible !== false && d < nearD) {
      near = n;
      nearD = d;
    }
  }
  // Keep the original detail radius and budget. Prepare at most two spare townspeople.
  // With a full room, only a nearer replacement is worth preparing.
  if (queue && !queue.job && ahead && waiting < 2 && (worn < cfg.max || aheadD < farD)) {
    queue.warm(ahead, 'folk', ahead.bodyOptions(true));
  }
  if (dropped) return 'down';
  if (near?.bodyOptions && queue?.canBuild(near, 'folk') && !queue.ready.has(near)) {
    if (worn >= cfg.max && nearD >= farD) return null;
    if (waiting >= 2) {
      for (const n of queue.ready.keys()) {
        if (n.bodyOptions) { queue.forget(n); break; }
      }
    }
    if (!queue.job) queue.warm(near, 'folk', near.bodyOptions(true));
    return null;
  }
  if (far && worn >= cfg.max && near && nearD < farD) {
    far.setDetail(false);
    return 'down';
  }
  if (near && worn < cfg.max) {
    near.setDetail(true, queue?.take(near, 'folk'));
    return 'up';
  }
  return null;
}

/**
 * A fowl pecking round its spot. It wanders on World 1's clock (graze), so the same bird is in the same place, facing
 * the same way, on every screen. (None are placed at present: the chickens of the meadow are World 1 monsters.)
 */
export class Fowl {
  constructor(game, x, z) {
    this.game = game;
    this.model = buildHen();
    this.obj = new THREE.Group();
    this.obj.add(this.model.root);
    this.baseScale = 1;
    this.t = 0;
    this.x = x;
    this.z = z;
    this.y = game.world.heightAt(x, z);
    this.home = { x, z };
    this.seed = seedOf(`fowl:${Math.round(x * 10)}:${Math.round(z * 10)}`);
    this.yaw = hash01(this.seed, 0, 4) * TAU;
    this.phase = hash01(this.seed, 0, 5) * 10;
    game.scene.add(this.obj);
  }

  update(dt, t, wt = worldSeconds()) {
    const at = graze(this.seed, this.home.x, this.home.z, 3.5, 3.5, wt, { period: 4.5, walk: 2.2, speed: 0.9 });
    const step = Math.max(dt, 1e-3);
    this.avx = at.moving ? (at.x - this.x) / step : 0;
    this.avz = at.moving ? (at.z - this.z) / step : 0;
    this.x = at.x;
    this.z = at.z;
    if (at.moving) this.yaw += angDiff(this.yaw, Math.atan2(at.dx, at.dz)) * Math.min(1, dt * 8);
    // A peck now and then while it stands, at the same moments everywhere.
    const was = this.state;
    this.state = at.moving ? 'wander' : Math.sin(wt * 1.3 + this.phase) > 0.2 ? 'peck' : 'idle';
    this.t = was === this.state ? this.t + dt : 0;
    const gh = this.game.world.heightAt(this.x, this.z);
    this.y += (gh - this.y) * Math.min(1, dt * 14);
    this.obj.position.set(this.x, this.y, this.z);
    this.obj.rotation.y = this.yaw;
    this.model.root.position.y = 0;
    liftFeet(this);
    poseHen(this, dt, { t: wt + this.phase });
    settleFeet(this, dt);
    void t;
  }
}

export class Butterfly {
  constructor(game, x, z, color) {
    this.game = game;
    this.b = buildButterfly(color);
    this.obj = this.b.root;
    this.x = x;
    this.z = z;
    this.home = { x, z };
    this.seed = seedOf(`fly:${Math.round(x * 100)}:${Math.round(z * 100)}`);
    this.yaw = 0;
    this.h = 1 + hash01(this.seed, 0, 6);
    this.t0 = hash01(this.seed, 0, 7) * 100;
    game.scene.add(this.obj);
  }

  /** Flitting round its flowers on the world clock: the same path on every screen. */
  update(dt, wt = worldSeconds()) {
    const T = wt + this.t0;
    const at = graze(this.seed, this.home.x, this.home.z, 3.4, 3.4, T, { period: 1, walk: 1, speed: 0.75 });
    this.x = at.x;
    this.z = at.z;
    this.yaw = Math.atan2(at.dx, at.dz);
    const gh = this.game.world.heightAt(this.x, this.z);
    const y = Math.max(gh, WATER_Y) + this.h + Math.sin(T * 1.7) * 0.35;
    this.obj.position.set(this.x, y, this.z);
    this.obj.rotation.y = this.yaw;
    const f = Math.sin(T * 22) * 0.95 + 0.25;
    this.b.wingL.rotation.z = f;
    this.b.wingR.rotation.z = -f;
  }
}

/** The people, birds and butterflies of the open world. */
export function createAmbient(game) {
  const ambient = { npcs: [], fowl: [], butterflies: [] };
  fillAmbient(game, ambient);
  return ambient;
}

/** Add whoever lives on a continent that has been made since the last time (World.raise). Nobody is made twice. */
export function fillAmbient(game, ambient) {
  const w = game.world;
  const here = new Set(ambient.npcs.map((n) => n.def.id));
  const farmers = (w.farms || []).map((farm) => ({
    id: farm.id,
    name: farm.farmer,
    title: 'Farmer',
    spot: farm.id,
    yaw: farm.yaw || 0,
    roam: farm.roam,
    look: farm.look,
    lines: farm.lines,
  }));
  const folk = [
    ...NPC_DEFS,
    ...farmers,
    ...(w.townsfolk || []),
    // The Northern Jungle villages.
    ...(w.tribe?.folk || []),
    // The Gilantre Exchange: brokers, tenders and the crowd of hunters browsing the stalls.
    ...(w.exchange?.folk || []),
    // Folk other builders add to the overworld, such as Captain Merrow on the Pirate Shore pier.
    ...(w.extraFolk || []),
  ];
  for (const def of folk) {
    if (here.has(def.id) || !w.npcSpots?.[def.spot]) continue;
    ambient.npcs.push(def.hire ? new HirelingNPC(game, def) : new NPC(game, def));
  }
  // Every butterfly there is flies on Noreldin.
  if (!ambient.butterflies.length && (!w.raised || w.raised.has('noreldin'))) addButterflies(game, ambient.butterflies);
}

function addButterflies(game, butterflies) {
  const rng = new RNG(31337);
  const colors = [0xffd23f, 0xff7aa8, 0x7fd0ff, 0xffffff, 0xff9a3a, 0xc27bff];
  for (let i = 0; i < 16; i++) {
    const x = rng.range(40, 110);
    const z = rng.range(78, 110);
    butterflies.push(new Butterfly(game, x, z, colors[i % colors.length]));
  }
  for (let i = 0; i < 6; i++) {
    const x = rng.range(50, 95);
    const z = rng.range(40, 58);
    butterflies.push(new Butterfly(game, x, z, [0x6af4ff, 0x9affef, 0xc27bff][i % 3]));
  }
  if (game.world.gilantre) {
    for (let i = 0; i < 10; i++) {
      butterflies.push(new Butterfly(game, 416 + rng.range(0, 32), 132 + rng.range(0, 24), colors[i % colors.length]));
    }
  }
  for (const v of game.world.tribe?.villages || []) {
    for (let i = 0; i < 8; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = v.r + rng.range(2, 9);
      butterflies.push(new Butterfly(game, v.x + Math.cos(a) * r, v.z + Math.sin(a) * r, colors[i % colors.length]));
    }
  }
  if (game.world.exchange) {
    const ex = game.world.exchange;
    for (let i = 0; i < 6; i++) butterflies.push(new Butterfly(game, ex.x + rng.range(-14, 14), ex.z + rng.range(-4, 16), colors[i % colors.length]));
  }
}

/** Make the people of a realm the first time a hunter arrives (Falenstine's), and add them to the ambient crowd. */
export function spawnRealmFolk(game, defs) {
  if (!game.ambient) return [];
  const made = defs.map((d) => new NPC(game, d));
  game.ambient.npcs.push(...made);
  return made;
}

export { ZONE, shade };
