// Items dropped from a hunter's bag onto the ground of World 1.
//
// The world server keeps the list (server/ground.js): it records each drop, shows it to every hunter nearby (and to
// anyone who walks up later), lets exactly one hunter pick it up and forgets it after a while. Both sides use the
// numbers and checks below, so a stack lies, bobs and turns the same on every screen.

import { GOODS } from './gathering.js';
import { MATERIALS, gearById } from './catalog.js';
import { ITEMS } from './items.js';

export const GROUND = {
  /** A dropped stack lies this long before it crumbles away (the same as in solo play). */
  ttlMs: 180_000,
  /** How close a hunter must stand to pick a stack up (the server allows a little more for lag). */
  takeRange: 1.3,
  serverTakeRange: 4.5,
  /** A dropped stack waits this long before anyone can pick it up, so it can be walked away from. */
  sitMs: 1500,
  /** The toss from the hand to the ground, in seconds. */
  tossS: 0.45,
  /** At most this many of one hunter's stacks lie about at once, and this many in the whole world. */
  perHunter: 30,
  world: 800,
  maxQty: 999,
  /**
   * What a full bag cannot take from a gather (mining, woodcutting, fishing) lands under the hunter instead. It lies
   * this long seen by that hunter alone, then this long more seen by every hunter (and anyone may take it), then goes.
   */
  spillPrivateMs: 300_000,
  spillPublicMs: 300_000,
};

/**
 * How many of `id` the gatherer's bag still takes, as their client reported it with the gather (`room`: { id: n }).
 * Infinity when the client did not say (an older page): everything goes to the bag, as it always did. The number only
 * decides where a gathered item lands, the bag or the ground under the hunter, never whether it is paid.
 */
export function gatherRoomFor(room, id) {
  if (!room || typeof room !== 'object' || !Object.prototype.hasOwnProperty.call(room, id)) return Infinity;
  const n = Math.floor(Number(room[id]));
  return Number.isFinite(n) ? Math.max(0, n) : Infinity;
}

/** Whether a stack is still its finder's alone: a gather spill in its first minutes. */
export function groundPrivate(item, now) {
  return !!item?.privateUntil && now < item.privateUntil;
}

const ID_RE = /^[a-z0-9_]{1,48}$/;
/** The bag's names for its cells, as the world calls them. */
export const GROUND_KIND = { good: 'good', part: 'material', material: 'material', gear: 'gear', held: 'held' };

/** Whether an item of this kind and id exists at all. */
export function groundItemKnown(kind, id) {
  if (typeof id !== 'string' || !ID_RE.test(id)) return false;
  if (kind === 'good') return !!GOODS[id];
  if (kind === 'material') return !!MATERIALS[id];
  if (kind === 'gear') return !!gearById(id);
  if (kind === 'held') return ITEMS.some((it) => it.id === id && it.count != null);
  return false;
}

/** A drop request, checked: { kind, id, qty } or null. */
export function cleanGroundDrop(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const kind = GROUND_KIND[raw.kind];
  const id = typeof raw.item === 'string' ? raw.item : '';
  if (!kind || !groundItemKnown(kind, id)) return null;
  const n = Math.floor(Number(raw.qty));
  if (!(n >= 1)) return null;
  const qty = kind === 'gear' ? 1 : Math.min(GROUND.maxQty, n);
  return { kind, id, qty };
}

/** Where a stack is on its way down: from the hand (fx, fz) to where it lands (x, z), `age` seconds after the toss. */
export function groundToss(item, age) {
  const u = Math.max(0, Math.min(1, age / GROUND.tossS));
  const fx = Number.isFinite(item.fx) ? item.fx : item.x;
  const fz = Number.isFinite(item.fz) ? item.fz : item.z;
  if (u >= 1) return { x: item.x, z: item.z, lift: 0, landed: true };
  return { x: fx + (item.x - fx) * u, z: fz + (item.z - fz) * u, lift: Math.sin(u * Math.PI) * 1.1 + (1 - u) * 0.6, landed: false };
}

/** A stable number 0..1 from a ground item id, so its bob and turn start at the same place on every screen. */
export function groundPhase(id) {
  let h = 2166136261;
  const s = String(id || '');
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}
