// What gathering and skilling look like in the world: the fishing line and bobber, the chips, sparks and splashes
// of every stroke, the flourish of a catch, ore or log, the level-up burst.
//
// One copy of each, shared by the local hunter (src/systems/gather.js) and every other hunter on World 1
// (tickRemoteGather, driven by the replicated act: src/net/hunterAct.js). Looks only: nothing here grants,
// rolls or saves anything. Sounds and camera shake stay with the hunter's own screen (gather.js).
import * as THREE from 'three';
import { ROCKS, TREES } from '../data/gathering.js';
import { SHEEP } from '../data/weaving.js';
import { sparkDice } from '../engine/sparkDice.js';
import { CATCH_AT, ROD_TOOLS, SERVE_AT } from './catchHaul.js';

/** The moment of a stroke when the tool lands, as a share of the stroke. */
export const STRIKE_AT = 0.56;
/** The shears close twice in a stroke (skillPoses.js shearPose). */
export const SNIP_AT = [0.34, 0.68];
export const LIGHT_AT = 0.62;
export const NET_DIP_AT = 0.42;
export const NET_LIFT_AT = 0.72;
export const NIBBLE_AT = 0.55;
/** While a hooked fish pulls, it breaks the water at these moments of the haul. */
export const THRASH_AT = [0.4, 0.72];
/** Fat drips off a fish on the spit and hisses in the fire. */
export const SIZZLE_AT = [0.36, 0.6, 0.84];

const REEL_TOOLS = new Set(['large_reel', 'ocean_reel']);
const SPLASH = [0xbfeaff, 0xffffff];
const CRUMBS = [0xffd9a0, 0xb8742e];
const COOKED = [0xfff2a0, 0xff8a22, 0xffe0b0];
const BURNT = [0x2a2a2a, 0x6a6a6a, 0xffe0b0];

/* ------------------------------- the fishing line ------------------------------- */

/** Where the line leaves the rod: the tip of whatever the hunter holds, in the world. */
export function rodTip(player, out = new THREE.Vector3()) {
  player.obj.updateMatrixWorld(true);
  if (REEL_TOOLS.has(player.heldKind) && player.heldTipZ) {
    // The reels are thick poles: the line leaves the end on the side facing the water, not from inside the wood.
    out.set(0, -0.06, player.heldTipZ + 0.01);
  } else out.set(0, 0.08, 1.96);
  player.model.heldSlot.localToWorld(out);
  return out;
}

/** How far the line is out (k, 0..1) and how far the bobber is pulled under (dip), from the fishing stroke; null when no line shows. */
export function lineShape(a) {
  if (!a) return null;
  if (a.name === 'cast') return a.u > 0.52 ? { k: Math.min(1, (a.u - 0.52) / 0.26), dip: 0 } : null;
  if (a.name === 'wait') return { k: 1, dip: (a.dip || 0) * 0.12 };
  if (a.name === 'bite') return { k: 1, dip: 0.1 * (1 - Math.min(1, a.u)) + Math.max(0, a.dip || 0) * 0.16 };
  return null;
}

/** No cast reaches farther than this (a dock or bank is a few blocks from its water). */
export const MAX_LINE = 20;

/** Whether a line from the rod tip to the float at `spot` ([x, y, z]) is one a cast could make. A float left at a
 * spot the hunter has walked or warped away from would otherwise draw a long white line across the world. */
export function lineFits(tip, spot) {
  if (!tip || !Array.isArray(spot) || !spot.every(Number.isFinite)) return false;
  return Math.hypot(spot[0] - tip.x, spot[2] - tip.z) <= MAX_LINE && Math.abs(spot[1] - tip.y) <= MAX_LINE;
}

/** A fishing line and its bobber in the scene. */
export class FishingLine {
  constructor(scene) {
    this.scene = scene;
    this.bobber = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.13), new THREE.MeshBasicMaterial({ color: 0xff3a3a }));
    const bot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.13), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    top.position.y = 0.06;
    bot.position.y = -0.02;
    this.bobber.add(top, bot);
    this.bobber.visible = false;
    scene?.add(this.bobber);

    const geo = new THREE.BufferGeometry();
    this.pts = new Float32Array(14 * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pts, 3));
    this.line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xf6f2e4, transparent: true, opacity: 0.9 }));
    this.line.frustumCulled = false;
    this.line.visible = false;
    scene?.add(this.line);
  }

  /** The line from the rod tip out to the bobber over (bx, by, bz), `k` of the way out, the bobber `dip` under. */
  draw(tip, bx, by, bz, k, dip, time) {
    const y = by + 0.06 - dip + Math.sin(time * 2.4) * 0.025;
    const ex = tip.x + (bx - tip.x) * k;
    const ez = tip.z + (bz - tip.z) * k;
    const flight = Math.sin(k * Math.PI) * 1.4;
    const ey = tip.y + (y - tip.y) * k + (k < 1 ? flight : 0);
    this.bobber.visible = k > 0.02;
    this.bobber.position.set(ex, ey, ez);
    const pts = this.pts;
    const n = pts.length / 3;
    const dist = Math.hypot(ex - tip.x, ez - tip.z);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const sag = Math.sin(u * Math.PI) * Math.min(0.5, dist * 0.09) * (k >= 1 ? 1 : 0.4);
      pts[i * 3] = tip.x + (ex - tip.x) * u;
      pts[i * 3 + 1] = tip.y + (ey - tip.y) * u - sag;
      pts[i * 3 + 2] = tip.z + (ez - tip.z) * u;
    }
    this.line.geometry.attributes.position.needsUpdate = true;
    this.line.visible = true;
  }

  /** The line held tight from the rod tip to the fish hanging on it, the float riding just above. */
  haul(tip, hook) {
    const pts = this.pts;
    const n = pts.length / 3;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      pts[i * 3] = tip.x + (hook.x - tip.x) * u;
      pts[i * 3 + 1] = tip.y + (hook.y - tip.y) * u;
      pts[i * 3 + 2] = tip.z + (hook.z - tip.z) * u;
    }
    this.line.geometry.attributes.position.needsUpdate = true;
    this.line.visible = true;
    const up = Math.min(0.5, 0.35 / Math.max(0.01, hook.distanceTo(tip)));
    this.bobber.position.copy(hook).lerp(tip, up);
    this.bobber.visible = true;
  }

  hide() {
    this.bobber.visible = false;
    this.line.visible = false;
  }

  get visible() {
    return this.line.visible;
  }

  dispose() {
    this.scene?.remove(this.bobber);
    this.scene?.remove(this.line);
    this.line.geometry.dispose();
    this.bobber.traverse((o) => o.geometry?.dispose?.());
  }
}

/* ------------------------------ strokes and effects ------------------------------ */

const crossed = (prev, cur, at) => (cur >= prev ? prev < at && cur >= at : prev - cur > 0.5 && (prev < at || cur >= at));

/**
 * The effect moments between two readings of a gathering stroke ({ name, u }), as the hunter's own screen plays
 * them: the pick or axe landing, the tinder sparking, the net going in and coming out, the float landing, a
 * nibble, a bite.
 */
export function strokeEvents(prev, cur) {
  if (!prev || !cur) return [];
  if (prev.name !== cur.name) {
    if (prev.name === 'cast' && cur.name === 'wait') return ['land'];
    if (prev.name === 'wait' && cur.name === 'bite') return ['bite'];
    // Out of the water. A screen that missed the end of the bite still sees the fish come up.
    if (cur.name === 'catch' && (cur.u || 0) < CATCH_AT.grab) return ['haul'];
    // Done: it comes off the spit cooked, or burnt.
    if (prev.name === 'cook' && cur.name === 'serve') return [String(cur.fish).startsWith('burnt_') ? 'burnt' : 'cooked'];
    return [];
  }
  const a = prev.u || 0;
  const b = cur.u || 0;
  switch (cur.name) {
    case 'mine':
    case 'chop':
      return crossed(a, b, STRIKE_AT) ? [cur.name] : [];
    case 'shear':
      return SNIP_AT.some((at) => crossed(a, b, at)) ? ['shear'] : [];
    case 'light':
      return crossed(a, b, LIGHT_AT) ? ['light'] : [];
    case 'net': {
      const out = [];
      if (crossed(a, b, NET_DIP_AT)) out.push('netDip');
      if (crossed(a, b, NET_LIFT_AT)) out.push('netLift');
      return out;
    }
    case 'wait':
      return crossed(a, b, NIBBLE_AT) ? ['nibble'] : [];
    case 'bite':
      return THRASH_AT.some((at) => crossed(a, b, at)) ? ['thrash'] : [];
    case 'cook':
      return SIZZLE_AT.some((at) => crossed(a, b, at)) ? ['sizzle'] : [];
    case 'catch':
    case 'serve': {
      const at = cur.name === 'serve' ? SERVE_AT : CATCH_AT;
      const out = [];
      if (crossed(a, b, at.grab)) out.push('grab');
      if (crossed(a, b, at.sink)) out.push((cur.dip || 0) > 0.5 ? 'spill' : 'stow');
      return out;
    }
    default:
      return [];
  }
}

/** Where a net goes into the water: in front of the hunter. */
const netPoint = (actor) => {
  const f = actor.facing;
  return [actor.pos.x + f.x * 1.55, actor.pos.z + f.z * 1.55];
};

/**
 * Play one stroke effect. `actor` is the hunter ({ pos, facing }); `ctx` holds the node struck (mine, chop),
 * the water spot `at` = [x, y, z] (net, land, nibble, bite) or the fire spot `at` (light).
 */
export function playGatherFx(game, ev, actor, ctx = {}) {
  const fx = game?.fx;
  const vfx = game?.vfx;
  if (!fx || !actor?.pos) return false;
  const f = actor.facing;
  const P = actor.pos;
  const n = ctx.node;
  switch (ev) {
    case 'mine': {
      const rock = n && ROCKS[n.type];
      if (!rock) return false;
      const hx = P.x + f.x * 1.1;
      const hz = P.z + f.z * 1.1;
      const hy = n.y + 0.7;
      fx.burst(hx, hy, hz, rock.spark, 8, 3.4, 0.06, 0.4, 8, 2);
      fx.burst(hx, hy, hz, [0x8d939c, 0x6f747d], 4, 2.4, 0.09, 0.5, 12, 1.4);
      vfx?.sparks(hx, hy, hz, rock.spark, 8, 3.6, 0.07, 0.45, 8, 1.2);
      vfx?.flash(hx, hy, hz, rock.color, 1.6, 0.14);
      if (n.root?.scale) {
        n.root.scale.set(1.04, 0.95, 1.04);
        setTimeout(() => n.root.scale.set(1, 1, 1), 70);
      }
      return true;
    }
    case 'chop': {
      const tree = n && TREES[n.type];
      if (!tree) return false;
      const hx = P.x + f.x * 1.05;
      const hz = P.z + f.z * 1.05;
      const hy = n.y + 0.85;
      fx.burst(hx, hy, hz, tree.chip, 9, 3.2, 0.07, 0.45, 7, 1.6);
      vfx?.sparks(hx, hy, hz, tree.chip, 7, 3.2, 0.06, 0.4, 6, 1);
      if (n.full?.rotation) {
        // Which way the trunk shudders: the dice of the spot struck, the same on every screen.
        n.full.rotation.z = (sparkDice(hx, hz, tree.chip, 9)() < 0.5 ? -1 : 1) * 0.07;
        setTimeout(() => {
          if (n.full) n.full.rotation.z = 0;
        }, 80);
      }
      return true;
    }
    case 'shear': {
      const sheep = n && SHEEP[n.type];
      if (!sheep) return false;
      const hx = P.x + f.x * 0.72;
      const hz = P.z + f.z * 0.72;
      const hy = n.y + 0.72;
      // Tufts of fleece coming away and drifting down.
      fx.burst(hx, hy, hz, [sheep.look.wool, sheep.look.woolLo, 0xffffff], 7, 1.5, 0.085, 0.8, 2.2, 0.9);
      if (sheep.glow) vfx?.sparks(hx, hy, hz, [sheep.look.horn, 0xffffff], 5, 1.8, 0.05, 0.5, 3, 0.8);
      n.flinch = 1;
      n.held = 1.6;
      return true;
    }
    case 'light': {
      const [x, y, z] = ctx.at || [];
      if (![x, y, z].every(Number.isFinite)) return false;
      fx.burst(x, y, z, [0xfff2a0, 0xffb020, 0xff6a18], 8, 2.4, 0.05, 0.4, 4, 1.4);
      return true;
    }
    case 'netDip':
    case 'netLift': {
      const wy = ctx.at?.[1];
      if (!Number.isFinite(wy)) return false;
      const [tx, tz] = netPoint(actor);
      if (ev === 'netDip') {
        fx.burst(tx, wy + 0.1, tz, SPLASH, 9, 2.2, 0.07, 0.5, -5, 1);
        fx.ring(tx, wy + 0.07, tz, 0xbfeaff, 10, 1.8, 0.07, 0.5);
      } else fx.burst(tx, wy + 0.2, tz, SPLASH, 6, 2.4, 0.05, 0.5, 8, 2);
      return true;
    }
    case 'haul': {
      if (!ctx.at?.every?.(Number.isFinite)) return false;
      const [x, y, z] = ctx.at;
      gotFx(game, ROD_TOOLS.has(actor.heldKind) ? 'rod' : 'net', { x, y, z }, actor);
      return true;
    }
    case 'grab':
    case 'stow':
    case 'spill': {
      // Drops flick off the fish as the hand closes on it (crumbs, off a cooked one); a puff at the bag's mouth, or at the feet.
      const h = actor.haul?.root?.position;
      if (!h) return ev !== 'grab';
      fx.burst(h.x, ev === 'spill' ? P.y + 0.1 : h.y, h.z, /^(cooked|burnt)_/.test(actor.haul.fish) ? CRUMBS : SPLASH, ev === 'grab' ? 8 : 5, ev === 'grab' ? 1.8 : 1, 0.045, 0.4, 8, 0.8);
      return true;
    }
    case 'sizzle':
    case 'cooked':
    case 'burnt': {
      // At the fish on the spit (src/systems/cookSpit.js).
      const at = actor.spit?.seat?.mid;
      if (!at) return false;
      if (ev === 'sizzle') fx.burst(at.x, at.y - 0.3, at.z, COOKED, 6, 1.3, 0.04, 0.4, 3, 1);
      else fx.burst(at.x, at.y, at.z, ev === 'burnt' ? BURNT : COOKED, 12, 1.8, ev === 'burnt' ? 0.07 : 0.06, 0.6, 2, 1.4);
      return true;
    }
    case 'thrash':
    case 'land':
    case 'nibble':
    case 'bite': {
      const [bx, wy, bz] = ctx.at || [];
      if (![bx, wy, bz].every(Number.isFinite)) return false;
      if (ev === 'land') {
        fx.ring(bx, wy + 0.07, bz, 0xbfeaff, 10, 1.6, 0.07, 0.55);
        fx.burst(bx, wy + 0.1, bz, SPLASH, 6, 2, 0.06, 0.4, -4, 1);
      } else if (ev === 'nibble') fx.ring(bx, wy + 0.07, bz, 0xffffff, 8, 1.2, 0.06, 0.4);
      else if (ev === 'thrash') {
        fx.burst(bx, wy + 0.1, bz, SPLASH, 8, 2.4, 0.06, 0.5, 8, 1.8);
        fx.ring(bx, wy + 0.07, bz, 0xbfeaff, 10, 1.6, 0.06, 0.45);
      }
      else {
        fx.burst(bx, wy + 0.15, bz, SPLASH, 12, 2.8, 0.07, 0.6, -6, 2.2);
        fx.ring(bx, wy + 0.07, bz, 0xbfeaff, 12, 2.2, 0.08, 0.6);
      }
      return true;
    }
    default:
      return false;
  }
}

/**
 * The sound of a stroke moment (the events of strokeEvents, plus 'cooked' and 'burnt' as a fish comes off the fire,
 * and 'lit' as a campfire catches),
 * on `audio`: the hunter's own Audio8, or another hunter's voice, so every screen nearby hears the same stroke.
 */
export function gatherSound(audio, ev) {
  if (!audio) return false;
  switch (ev) {
    case 'mine':
      audio.tone(1500, 0.07, 'square', 0.1, -700);
      audio.noise(0.09, 0.16, 2400, 1.2);
      audio.tone(210, 0.1, 'triangle', 0.14, -90, 0.015);
      return true;
    case 'chop':
      audio.tone(210, 0.07, 'triangle', 0.16, -70);
      audio.noise(0.07, 0.14, 900, 0.7);
      return true;
    case 'shear':
      // Two steel blades sliding shut.
      audio.noise(0.05, 0.1, 5200, 1.4);
      audio.tone(2300, 0.05, 'square', 0.035, -900, 0.02);
      audio.noise(0.04, 0.08, 3600, 1.2);
      return true;
    case 'bleat':
      audio.tone(430, 0.34, 'sawtooth', 0.05, -90);
      audio.tone(446, 0.34, 'sawtooth', 0.04, -100, 0.03);
      return true;
    case 'light':
      audio.noise(0.08, 0.1, 1800, 0.6);
      audio.tone(680, 0.05, 'square', 0.05, 200);
      return true;
    case 'netDip':
      audio.noise(0.2, 0.12, 900, 0.8);
      return true;
    case 'land':
      audio.noise(0.18, 0.1, 900, 0.8);
      return true;
    case 'nibble':
      audio.tone(640, 0.04, 'sine', 0.05, 180);
      audio.noise(0.05, 0.04, 1400, 0.6);
      return true;
    case 'bite':
      audio.tone(880, 0.08, 'triangle', 0.1, 400);
      return true;
    case 'thrash':
      audio.noise(0.12, 0.08, 1100, 0.8);
      return true;
    case 'haul':
      audio.noise(0.26, 0.13, 1000, 0.7);
      return true;
    case 'grab':
      audio.noise(0.05, 0.12, 1700, 0.9);
      audio.tone(190, 0.06, 'triangle', 0.08, -60);
      return true;
    case 'stow':
    case 'spill':
      audio.noise(0.09, 0.1, 420, 0.8);
      audio.tone(120, 0.09, 'triangle', 0.1, -40);
      return true;
    case 'sizzle':
      audio.noise(0.3, 0.05, 5200, 0.6);
      return true;
    case 'burnt':
      audio.noise(0.16, 0.12, 500, 0.7);
      return true;
    case 'cooked':
      audio.tone(520, 0.08, 'triangle', 0.08, 240);
      return true;
    case 'lit':
      audio.tone(420, 0.12, 'triangle', 0.12, 180);
      return true;
    default:
      return false;
  }
}

/**
 * The flourish of a successful gather at node `n` (or the water spot of a catch): the rock breaking, the tree
 * coming down, the splash of the fish coming out. Returns where the prize flies from, [x, y, z].
 */
export function gotFx(game, kind, n, actor) {
  const fx = game?.fx;
  if (!n) return null;
  if (kind === 'mine') {
    fx?.burst(n.x, n.y + 0.8, n.z, [0x8d939c, 0x6f747d, 0xb3b8c0], 14, 3.6, 0.12, 0.8, 11, 2.4);
    fx?.shockwave(n.x, n.y, n.z, 0xb9ae98, 1.2);
    return [n.x, n.y + 0.9, n.z];
  }
  if (kind === 'chop') {
    const tree = TREES[n.type];
    const chip = tree?.chip || [0x8a6a44];
    fx?.burst(n.x, n.y + 1.6, n.z, chip, 18, 3.8, 0.12, 0.9, 6, 2.2);
    fx?.shockwave(n.x, n.y, n.z, chip[0], 1.3);
    return [n.x, n.y + 1.2, n.z];
  }
  if (kind === 'shear') {
    const look = SHEEP[n.type]?.look;
    if (look) {
      fx?.burst(n.x, n.y + 0.9, n.z, [look.wool, look.woolLo, 0xffffff], 20, 2.6, 0.12, 1.1, 3, 1.8);
      fx?.shockwave(n.x, n.y, n.z, look.wool, 1.1);
    }
    return [n.x, n.y + 1, n.z];
  }
  // A catch: the rod's float sits on the spot; a net comes up in front of the hunter.
  const [tx, tz] = kind === 'net' && actor?.pos ? netPoint(actor) : [n.x, n.z];
  fx?.burst(tx, n.y + 0.2, tz, SPLASH, 14, 3.4, 0.08, 0.7, 8, 2.8);
  fx?.ring(tx, n.y + 0.07, tz, 0xbfeaff, 14, 2.4, 0.08, 0.6);
  return [tx, n.y + 0.3, tz];
}

/** The level-up burst and rings around a hunter. `pos` is read again for the trailing sparkles, so they follow. */
export function levelUpFx(game, pos, color) {
  const fx = game?.fx;
  const vfx = game?.vfx;
  if (!fx || !pos) return;
  const col = typeof color === 'string' ? parseInt(color.replace('#', ''), 16) : color;
  fx.burst(pos.x, pos.y + 1.4, pos.z, [col, 0xffffff, 0xffe9a0], 26, 4, 0.1, 1, -1, 3);
  vfx?.ring(pos.x, pos.y + 0.12, pos.z, { color: col, r0: 0.3, r1: 2.8, life: 0.7, thick: 0.18, gain: 0.8 });
  vfx?.ring(pos.x, pos.y + 0.12, pos.z, { color: 0xffffff, r0: 0.2, r1: 2.0, life: 0.55, thick: 0.1, gain: 0.7 });
  // The trailing sparkles: where each goes is fixed now, by where the hunter stood and the skill's colour.
  const R = sparkDice(pos.x, pos.z, col, 6, 5);
  for (let k = 0; k < 6; k++) {
    const ox = (R() - 0.5) * 1.6;
    const oy = 2 + R() * 1.3;
    const oz = (R() - 0.5) * 1.6;
    setTimeout(() => {
      fx.burst(pos.x + ox, pos.y + oy, pos.z + oz, [col, 0xffffff, 0xffe9a0], 10, 2.4, 0.08, 0.8, 1.5, 0.4);
    }, 120 + k * 110);
  }
}

/* ------------------------------ finding a node again ------------------------------ */

/** A gathering node of this screen's world by its World 1 id. */
export function nodeByServerId(world, id) {
  if (!world || !id) return null;
  const key = String(id);
  for (const n of [...(world.rockNodes || []), ...(world.treeNodes || []), ...(world.fishSpots || []), ...(world.sheepNodes || [])]) {
    if (n.serverId === key) return n;
  }
  return world.worldTrees?.byId?.get(key) || null;
}

/** The rock or tree a hunter at `pos`, facing `f`, is striking. */
export function struckNode(world, kind, pos, f) {
  if (!world || !pos) return null;
  const hx = pos.x + (f?.x || 0) * 1.1;
  const hz = pos.z + (f?.z || 0) * 1.1;
  let best = null;
  let bd = kind === 'mine' ? 2.6 : 3.4;
  const consider = (n, d) => {
    if (d < bd) {
      bd = d;
      best = n;
    }
  };
  if (kind === 'mine') {
    for (const n of world.rockNodes || []) consider(n, Math.hypot(n.x - hx, n.z - hz));
    return best;
  }
  if (kind === 'shear') {
    for (const n of world.sheepNodes || []) consider(n, Math.hypot(n.x - hx, n.z - hz));
    return best;
  }
  for (const n of world.treeNodes || []) consider(n, Math.hypot(n.x - hx, n.z - hz));
  for (const n of world.worldTrees?.near?.(hx, hz, 5) || []) {
    if (TREES[n.type]) consider(n, Math.max(0, Math.hypot(n.x - hx, n.z - hz) - (n.reach || 0) + 0.3));
  }
  return best;
}

/* ------------------------------ another hunter, gathering ------------------------------ */

/**
 * Each frame of another hunter: their fishing line, and every stroke effect their own screen plays, from the
 * act their screen sends (the stroke `g`, the fishing spot `fl`). Runs the same code as the local hunter.
 */
export function tickRemoteGather(game, remote) {
  const b = remote?.body;
  if (!b) return;
  const st = remote.gatherLook || (remote.gatherLook = { prev: null, line: null });
  const a = b.state === 'gather' && b.gatherReady ? b.gAnim : null;
  const spot = Array.isArray(remote.act?.fl) && remote.act.fl.length === 3 ? remote.act.fl : null;
  // The line, out to the same float.
  const shape = spot && ROD_TOOLS.has(b.heldKind) && b.obj?.visible !== false ? lineShape(a) : null;
  const tip = shape && b.model?.heldSlot ? rodTip(b) : null;
  const hauled = a?.name === 'catch' && b.haul?.hooked && b.obj?.visible !== false ? b.haul.hook : null;
  if (hauled) {
    if (!st.line) st.line = new FishingLine(game.scene);
    st.line.haul(rodTip(b), hauled);
  } else if (tip && lineFits(tip, spot)) {
    if (!st.line) st.line = new FishingLine(game.scene);
    st.line.draw(tip, spot[0], spot[1], spot[2], shape.k, shape.dip, Number.isFinite(game.time) ? game.time : remote.clock || 0);
  } else st.line?.hide();
  // The strokes.
  if (a && st.prev && game.fx) {
    for (const ev of strokeEvents(st.prev, a)) {
      const ctx = {};
      if (ev === 'mine' || ev === 'chop' || ev === 'shear') ctx.node = struckNode(game.world, ev, b.pos, b.facing);
      else if (ev === 'light') ctx.at = [b.pos.x, (game.world?.heightAt?.(b.pos.x, b.pos.z) ?? b.pos.y) + 0.6, b.pos.z];
      else ctx.at = spot;
      // The stroke's sound, as their own screen plays it with the same effect (gather.js), heard by distance.
      if (playGatherFx(game, ev, b, ctx)) gatherSound(b.game?.audio, ev);
    }
  }
  st.prev = a ? { name: a.name, u: a.u, dip: a.dip } : null;
}

/** Take another hunter's fishing line out of the world. */
export function dropRemoteGather(remote) {
  remote?.gatherLook?.line?.dispose();
  if (remote) remote.gatherLook = null;
}
