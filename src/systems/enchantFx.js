import * as THREE from 'three';
import { actorEvents } from '../engine/sparkDice.js';
import { diceBox } from '../engine/diceBox.js';
import { worldSeconds } from '../world/worldClock.js';

/**
 * How each enchantment looks on the gear it is bound to. A style is a few particle layers; each layer emits along the
 * weapon's blade (or around the hunter's body for armor) at `rate` per second:
 *   drip    - opaque drops that cling and fall (blood, venom, plague)
 *   rise    - glowing embers lifting off (fire, holy light)
 *   fall    - motes drifting down (frost, snow, stardust)
 *   twinkle - short glints that sit in place
 *   mist    - soft glows that drift up and fade
 *   smoke   - dark opaque wisps that rise (shadow, void)
 *   orbit   - motes circling the blade or the body
 *   arc     - a small bolt crawling along the blade
 * The Enchanting window draws the same layers in 2D for its preview (src/ui/enchanting.js).
 */
export const ENCHANT_STYLES = {
  glint: [{ mode: 'twinkle', colors: [0xffffff, 0xcfe0ff], rate: 6, size: 0.14, life: 0.3 }],
  goldglint: [{ mode: 'twinkle', colors: [0xffe07a, 0xffffff], rate: 8, size: 0.15, life: 0.3 }, { mode: 'mist', colors: [0xffc040], rate: 1.5, size: 0.3, life: 0.8 }],
  fire: [{ mode: 'rise', colors: [0xff7a2a, 0xffb040, 0xff3a1a], rate: 18, size: 0.07, life: 0.5 }, { mode: 'mist', colors: [0xff5a1a], rate: 3, size: 0.35, life: 0.5 }],
  frost: [{ mode: 'fall', colors: [0xdff6ff, 0x9fe0ff], rate: 10, size: 0.06, life: 0.8 }, { mode: 'twinkle', colors: [0xbfeaff], rate: 4, size: 0.12, life: 0.35 }, { mode: 'mist', colors: [0x7fd0ff], rate: 2, size: 0.4, life: 0.7 }],
  poison: [{ mode: 'drip', colors: [0x5ad040, 0x2a8a20, 0x8af060], rate: 10, size: 0.08, life: 0.9 }, { mode: 'mist', colors: [0x6ae04a], rate: 3, size: 0.32, life: 0.8 }],
  // Vampiric: thick red drops bead on the edge and fall, over a wet red sheen along the blade.
  blood: [{ mode: 'drip', colors: [0xb00c18, 0xd8182a, 0x7a0010], rate: 16, size: 0.09, life: 1.1 }, { mode: 'mist', colors: [0xc01020], rate: 6, size: 0.22, life: 0.5 }, { mode: 'twinkle', colors: [0xff3040], rate: 4, size: 0.12, life: 0.4 }],
  lightning: [{ mode: 'arc', colors: [0xfff27a, 0xbfe8ff], rate: 5, size: 0.06, life: 0.12 }, { mode: 'twinkle', colors: [0xfff27a], rate: 6, size: 0.12, life: 0.2 }],
  storm: [{ mode: 'arc', colors: [0xa8b8ff, 0xffffff], rate: 4, size: 0.07, life: 0.14 }, { mode: 'smoke', colors: [0x3a4466, 0x5a6488], rate: 5, size: 0.08, life: 0.8 }, { mode: 'twinkle', colors: [0xc8d4ff], rate: 3, size: 0.12, life: 0.25 }],
  holy: [{ mode: 'rise', colors: [0xfff2b0, 0xffffff], rate: 10, size: 0.07, life: 0.7 }, { mode: 'mist', colors: [0xffe08a], rate: 3, size: 0.4, life: 0.7 }],
  shadow: [{ mode: 'smoke', colors: [0x1a0a2a, 0x2a1440], rate: 12, size: 0.09, life: 0.8 }, { mode: 'rise', colors: [0x8a4aff], rate: 5, size: 0.06, life: 0.6 }],
  inferno: [{ mode: 'rise', colors: [0xff4a12, 0xffa030, 0xfff0a0], rate: 28, size: 0.08, life: 0.55 }, { mode: 'smoke', colors: [0x2a1a14, 0x3a2418], rate: 5, size: 0.1, life: 0.9 }, { mode: 'mist', colors: [0xff4a12], rate: 4, size: 0.45, life: 0.5 }],
  glacier: [{ mode: 'fall', colors: [0xffffff, 0xc8f4ff], rate: 12, size: 0.07, life: 0.9 }, { mode: 'mist', colors: [0x7fd0ff], rate: 4, size: 0.5, life: 0.8 }, { mode: 'twinkle', colors: [0xffffff], rate: 6, size: 0.14, life: 0.3 }],
  soul: [{ mode: 'orbit', colors: [0x6affd8, 0xbfffee], rate: 10, size: 0.07, life: 0.7 }, { mode: 'mist', colors: [0x2ad0a8], rate: 3, size: 0.4, life: 0.8 }],
  tempest: [{ mode: 'arc', colors: [0x7ad8ff, 0xffffff], rate: 6, size: 0.06, life: 0.12 }, { mode: 'orbit', colors: [0x7ad8ff, 0xc8f0ff], rate: 10, size: 0.06, life: 0.5 }],
  bloodstorm: [{ mode: 'drip', colors: [0xb00c18, 0xd8182a, 0x7a0010], rate: 24, size: 0.1, life: 1.1 }, { mode: 'orbit', colors: [0xff1a2a], rate: 6, size: 0.07, life: 0.6 }, { mode: 'mist', colors: [0xa00010], rate: 3, size: 0.4, life: 0.7 }],
  plague: [{ mode: 'drip', colors: [0xa8e030, 0x6a8a10], rate: 10, size: 0.08, life: 0.9 }, { mode: 'smoke', colors: [0x4a5a10, 0x6a7a20], rate: 6, size: 0.09, life: 0.9 }, { mode: 'mist', colors: [0xa8e030], rate: 3, size: 0.4, life: 0.8 }],
  dragon: [{ mode: 'rise', colors: [0xff9a1a, 0xffd040, 0xff4010], rate: 24, size: 0.08, life: 0.6 }, { mode: 'orbit', colors: [0xff6a10], rate: 6, size: 0.08, life: 0.5 }],
  star: [{ mode: 'twinkle', colors: [0xffffff, 0xe0d0ff], rate: 10, size: 0.16, life: 0.35 }, { mode: 'orbit', colors: [0xc8b0ff], rate: 6, size: 0.06, life: 0.6 }, { mode: 'fall', colors: [0xfff6d0], rate: 3, size: 0.05, life: 0.8 }],
  void: [{ mode: 'smoke', colors: [0x10061e, 0x2a0a44], rate: 14, size: 0.1, life: 0.8 }, { mode: 'orbit', colors: [0xb040ff, 0xe0a0ff], rate: 8, size: 0.07, life: 0.6 }, { mode: 'arc', colors: [0xd080ff], rate: 1.5, size: 0.06, life: 0.12 }],
  celestial: [{ mode: 'orbit', colors: [0xbfe8ff, 0xffffff], rate: 12, size: 0.07, life: 0.7 }, { mode: 'twinkle', colors: [0xfff6c4], rate: 8, size: 0.15, life: 0.3 }, { mode: 'mist', colors: [0x8ab8ff], rate: 3, size: 0.45, life: 0.8 }],
  eclipse: [{ mode: 'orbit', colors: [0xffb84a, 0xffe08a], rate: 8, size: 0.08, life: 0.6 }, { mode: 'orbit', colors: [0x6a7aff, 0xb0b8ff], rate: 8, size: 0.08, life: 0.6, phase: Math.PI }, { mode: 'smoke', colors: [0x1a1020], rate: 4, size: 0.1, life: 0.8 }],
  godslayer: [{ mode: 'rise', colors: [0xffe680, 0xffffff], rate: 14, size: 0.08, life: 0.7 }, { mode: 'orbit', colors: [0xffd040, 0xfff6c4], rate: 10, size: 0.08, life: 0.6 }, { mode: 'arc', colors: [0xfff6c4], rate: 2, size: 0.07, life: 0.14 }, { mode: 'twinkle', colors: [0xffffff], rate: 6, size: 0.16, life: 0.3 }],
  // Armor styles (drawn around the body).
  vital: [{ mode: 'rise', colors: [0x7cf08a, 0xc8ffd0], rate: 5, size: 0.06, life: 0.9 }],
  arcane: [{ mode: 'orbit', colors: [0x6fb8ff, 0xa8d8ff], rate: 6, size: 0.06, life: 0.8 }],
  amber: [{ mode: 'rise', colors: [0xf2c542, 0xffe8a0], rate: 4, size: 0.06, life: 0.8 }],
  thorns: [{ mode: 'twinkle', colors: [0x8ac040, 0x5a8a20], rate: 5, size: 0.12, life: 0.4 }, { mode: 'drip', colors: [0x3a5a18], rate: 2, size: 0.04, life: 0.6 }],
  ward: [{ mode: 'orbit', colors: [0xd8e0ea, 0xffffff], rate: 5, size: 0.06, life: 0.8 }],
  wind: [{ mode: 'orbit', colors: [0xc8fff0, 0xffffff], rate: 7, size: 0.05, life: 0.45, spin: 2.2 }],
  regen: [{ mode: 'rise', colors: [0x5af07a, 0xc8ffd0], rate: 6, size: 0.07, life: 0.9 }, { mode: 'mist', colors: [0x3ad05a], rate: 1.5, size: 0.4, life: 0.8 }],
  stone: [{ mode: 'drip', colors: [0x8a7a6a, 0xb0a090], rate: 4, size: 0.05, life: 0.7 }],
  bloom: [{ mode: 'rise', colors: [0xff9ad8, 0xffd0f0, 0x9af0a0], rate: 6, size: 0.07, life: 0.9 }],
  phantom: [{ mode: 'mist', colors: [0xc0b8ff, 0x8a80d0], rate: 5, size: 0.5, life: 0.9 }],
  titan: [{ mode: 'rise', colors: [0xffb060, 0xffe0a0], rate: 5, size: 0.07, life: 0.8 }, { mode: 'drip', colors: [0x8a6a4a], rate: 2, size: 0.05, life: 0.6 }],
  phoenix: [{ mode: 'rise', colors: [0xff8a1a, 0xffd040, 0xff3a10], rate: 10, size: 0.08, life: 0.7 }, { mode: 'mist', colors: [0xff6a10], rate: 2, size: 0.4, life: 0.6 }],
  aegis: [{ mode: 'orbit', colors: [0xffe680, 0xffffff], rate: 7, size: 0.07, life: 0.8 }, { mode: 'twinkle', colors: [0xfff6c4], rate: 3, size: 0.14, life: 0.3 }],
  eternity: [{ mode: 'orbit', colors: [0xf0e8ff, 0xc8b8ff], rate: 6, size: 0.07, life: 0.9 }, { mode: 'twinkle', colors: [0xffffff], rate: 4, size: 0.14, life: 0.3 }, { mode: 'rise', colors: [0x7cf08a], rate: 2, size: 0.06, life: 0.8 }],
};

// Each mote of an aura leaves on World 1's clock with the dice of that moment and that hunter (actorEvents), so the
// same hunter's sword burns the same on every screen.
const D = diceBox('enchantFx');
const R = D.R;
const pick = D.pick;
const TAU = Math.PI * 2;

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _box = new THREE.Box3();
const _size = new THREE.Vector3();

/**
 * Where the weapon is: a segment (from, to) in world space along its length, from the hand to the tip.
 * Uses the weapon in the hand, or the one carried on the back or hip after it is sheathed.
 */
function weaponSegment(game, cache) {
  const p = game.player;
  const model = p?.model;
  if (!model) return null;
  const slot = model.heldSlot;
  if (p.heldKind && slot && slot.children.length) {
    const tip = Number.isFinite(p.heldTipZ) && p.heldTipZ > 0.1 ? p.heldTipZ : 0.9;
    slot.updateWorldMatrix(true, false);
    _a.set(0, 0, tip * 0.22);
    _b.set(0, 0, tip);
    slot.localToWorld(_a);
    slot.localToWorld(_b);
    return { from: _a, to: _b };
  }
  const carried = model.backSlot?.children[0] || model.hipSlot?.children[0];
  if (!carried) return null;
  // A carried weapon: the long axis of its box, measured a few times a second.
  cache.t = (cache.t || 0) - 1;
  if (!cache.from || cache.t <= 0 || cache.obj !== carried) {
    cache.t = 6;
    cache.obj = carried;
    carried.updateWorldMatrix(true, true);
    _box.setFromObject(carried);
    _box.getSize(_size);
    const c = _box.getCenter(new THREE.Vector3());
    const axis = _size.x > _size.y && _size.x > _size.z ? 'x' : _size.z > _size.y ? 'z' : 'y';
    const half = _size[axis] / 2;
    cache.from = c.clone();
    cache.to = c.clone();
    cache.from[axis] -= half * 0.8;
    cache.to[axis] += half * 0.8;
  }
  return { from: cache.from, to: cache.to };
}

function onSegment(seg, out) {
  return out.copy(seg.from).lerp(seg.to, D.roll());
}

/** One particle of a layer at world point (x, y, z). axis is the blade direction (null on the body). */
function emitOne(game, layer, x, y, z, axis, center) {
  const v = game.vfx;
  const fx = game.fx;
  const c = pick(layer.colors);
  const s = layer.size * R(0.7, 1.3);
  const life = layer.life * R(0.75, 1.2);
  switch (layer.mode) {
    case 'drip':
      // A drop beads on the edge, then falls.
      fx.emit(x + R(-0.02, 0.02), y - 0.02, z + R(-0.02, 0.02), R(-0.08, 0.08), R(-0.6, -0.1), R(-0.08, 0.08), c, s, life, R(5, 9));
      break;
    case 'rise':
      v.spark(x, y, z, R(-0.25, 0.25), R(0.5, 1.4), R(-0.25, 0.25), c, s, life, -1.5, 0.6);
      break;
    case 'fall':
      v.spark(x, y, z, R(-0.2, 0.2), R(-0.4, 0), R(-0.2, 0.2), c, s, life, 1.2, 0.8);
      break;
    case 'twinkle':
      v.glow(x + R(-0.03, 0.03), y + R(-0.03, 0.03), z + R(-0.03, 0.03), c, s, life, { grow: 0.3, pop: 0.2 });
      break;
    case 'mist':
      v.glow(x, y, z, c, s, life, { vy: R(0.15, 0.45), gain: 0.35, grow: 0.8 });
      break;
    case 'smoke':
      fx.emit(x + R(-0.04, 0.04), y, z + R(-0.04, 0.04), R(-0.15, 0.15), R(0.3, 0.8), R(-0.15, 0.15), c, s, life, -0.8);
      break;
    case 'orbit': {
      const spin = layer.spin || 1;
      if (axis) {
        // Around the blade: a point on a small ring about the axis, moving round it.
        const ref = Math.abs(axis.y) < 0.9 ? _up : _side;
        const u = _u.crossVectors(axis, ref).normalize();
        const w = _w.crossVectors(axis, u).normalize();
        const a = (worldSeconds() % 3600) * 6 * spin + (layer.phase || 0) + R(-0.4, 0.4);
        const r = 0.11;
        const ox = (u.x * Math.cos(a) + w.x * Math.sin(a)) * r;
        const oy = (u.y * Math.cos(a) + w.y * Math.sin(a)) * r;
        const oz = (u.z * Math.cos(a) + w.z * Math.sin(a)) * r;
        const tx = -u.x * Math.sin(a) + w.x * Math.cos(a);
        const ty = -u.y * Math.sin(a) + w.y * Math.cos(a);
        const tz = -u.z * Math.sin(a) + w.z * Math.cos(a);
        v.spark(x + ox, y + oy, z + oz, tx * 0.9, ty * 0.9 + 0.1, tz * 0.9, c, s, life, 0, 1.5);
      } else {
        const a = Math.atan2(z - center.z, x - center.x);
        v.spark(x, y, z, -Math.sin(a) * 1.4 * spin, R(0.05, 0.35), Math.cos(a) * 1.4 * spin, c, s, life, 0, 0.5);
      }
      break;
    }
    case 'arc': {
      const len = 0.18 + D.roll() * 0.22;
      const dx = axis ? axis.x * len : R(-0.3, 0.3);
      const dy = axis ? axis.y * len : R(-0.2, 0.4);
      const dz = axis ? axis.z * len : R(-0.3, 0.3);
      v.bolt({ x, y, z }, { x: x + dx + R(-0.05, 0.05), y: y + dy + R(-0.05, 0.05), z: z + dz + R(-0.05, 0.05) }, { seg: 3, width: s, jag: 0.06, life, branches: 0, color: c });
      break;
    }
    default:
      break;
  }
}

const _up = new THREE.Vector3(0, 1, 0);
const _side = new THREE.Vector3(1, 0, 0);
const _u = new THREE.Vector3();
const _w = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _pt = new THREE.Vector3();

/**
 * Per-frame aura: the weapon enchantment along the blade, and up to two armor enchantment styles around the body.
 * state.ev keeps each layer's place on World 1's clock.
 */
export function tickEnchantAura(game, dt, ench, state) {
  const p = game.player;
  if (!p || p.dead || !game.vfx || !game.fx || !ench) return;
  if (p.obj && p.obj.visible === false) return;
  const density = Math.max(0.25, game.vfx.density ?? 1);
  state.ev = state.ev || {};
  state.cache = state.cache || {};
  const events = (key, fx, rate) => actorEvents(p, (state.ev[key] = state.ev[key] || {}), rate, `ench:${key}:${fx}`, density);
  if (ench.weapon) {
    const seg = weaponSegment(game, state.cache);
    const layers = ENCHANT_STYLES[ench.weapon.fx];
    if (seg && layers) {
      _axis.copy(seg.to).sub(seg.from);
      if (_axis.lengthSq() > 1e-6) _axis.normalize();
      layers.forEach((layer, i) => {
        D.each(events('w' + i, ench.weapon.fx, layer.rate), () => {
          onSegment(seg, _pt);
          emitOne(game, layer, _pt.x, _pt.y, _pt.z, _axis, null);
        });
      });
    }
  }
  const seen = new Set();
  const body = [];
  for (const e of ench.armor || []) {
    if (!e || seen.has(e.fx)) continue;
    seen.add(e.fx);
    body.push(e);
    if (body.length >= 2) break;
  }
  const center = p.pos;
  body.forEach((e, bi) => {
    const layers = ENCHANT_STYLES[e.fx];
    if (!layers) return;
    layers.forEach((layer, i) => {
      D.each(events(`a${bi}:${i}`, e.fx, layer.rate * 0.6), () => {
        const a = R(0, TAU);
        const r = R(0.35, 0.6);
        emitOne(game, layer, center.x + Math.cos(a) * r, center.y + R(0.3, 1.9), center.z + Math.sin(a) * r, null, center);
      });
    });
  });
}
