import * as THREE from 'three';
import { clamp } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { instantiate } from './beastKit.js';
import { battleRaptorForm } from './battleRaptorForm.js';

/**
 * The saddled Battle Raptor a hunter rides: its joints, and its gait. Its body is carved in src/entities/battleRaptorForm.js,
 * and src/world/horseModels.js gives it its rider's speed. (The wild ones are src/entities/sickleRaptor.js.)
 */
const SAUR_UNIT = 0.03;
/** Its strides were counted at this many times its size. */
const SCALE = 1.3;

/** Where its joints are, in units: [up, forward]. */
const RHIP = [33, 0];
const RNECK1 = [37, 16];
const RNECK2 = [45, 23];
const RHEAD = [51, 28];
const RJAW = [49.6, 30.5];
const RSHOULDER = [33.5, 14];
const RELBOW = [27.5, 10.5];
const RWRIST = [25, 17.5];
const RKNEE = [21.5, 6.5];
const RANKLE = [10, -4.5];
const RFOOT = [2.8, 1];
const RAPTOR_TAIL_Z = [-7, -20, -33, -46, -60];

function spec() {
  const out = [
    { id: 'body', parent: null, pivot: [0, RHIP[0], RHIP[1]] },
    { id: 'neck1', parent: 'body', pivot: [0, RNECK1[0], RNECK1[1]] },
    { id: 'neck2', parent: 'neck1', pivot: [0, RNECK2[0], RNECK2[1]] },
    { id: 'head', parent: 'neck2', pivot: [0, RHEAD[0], RHEAD[1]] },
    { id: 'jaw', parent: 'head', pivot: [0, RJAW[0], RJAW[1]] },
  ];
  for (let i = 0; i < RAPTOR_TAIL_Z.length - 1; i++) out.push({ id: 'tail' + i, parent: i ? 'tail' + (i - 1) : 'body', pivot: [0, 33.5, RAPTOR_TAIL_Z[i]] });
  for (const s of [-1, 1]) {
    const nm = s > 0 ? 'L' : 'R';
    out.push({ id: 'u' + nm, parent: 'body', pivot: [s * 6, RSHOULDER[0], RSHOULDER[1]] });
    out.push({ id: 'f' + nm, parent: 'u' + nm, pivot: [s * 7.6, RELBOW[0], RELBOW[1]] });
    out.push({ id: 'h' + nm, parent: 'f' + nm, pivot: [s * 7.6, RWRIST[0], RWRIST[1]] });
    out.push({ id: 't' + nm, parent: 'body', pivot: [s * 5, RHIP[0], RHIP[1] + 0.5] });
    out.push({ id: 's' + nm, parent: 't' + nm, pivot: [s * 5.6, RKNEE[0], RKNEE[1]] });
    out.push({ id: 'm' + nm, parent: 's' + nm, pivot: [s * 5.6, RANKLE[0], RANKLE[1]] });
    out.push({ id: 'ft' + nm, parent: 'm' + nm, pivot: [s * 5.6, RFOOT[0], RFOOT[1]] });
    out.push({ id: 'k' + nm, parent: 'ft' + nm, pivot: [s * 3.5, 2.6, RFOOT[1] + 1.5] });
  }
  return out;
}

let kind = null;
/** Its geometry, shared by every one of them. */
export const raptorMountKind = () => (kind ??= battleRaptorForm(spec(), SAUR_UNIT));

export function buildRaptorMount() {
  const { tris } = raptorMountKind();
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000), side: THREE.DoubleSide });
  const { root, groups: g } = instantiate(raptorMountKind(), mat);
  const limb = (nm, side) => ({
    arm: { up: g['u' + nm], fore: g['f' + nm], hand: g['h' + nm], side },
    leg: { up: g['t' + nm], shin: g['s' + nm], meta: g['m' + nm], foot: g['ft' + nm], claw: g['k' + nm], side },
  });
  const [L, R] = [limb('L', 1), limb('R', -1)];
  const parts = {
    body: g.body, neck: [g.neck1, g.neck2], head: g.head, jaw: g.jaw,
    tail: RAPTOR_TAIL_Z.slice(0, -1).map((_, i) => g['tail' + i]),
    arms: [L.arm, R.arm], legs: [L.leg, R.leg],
  };
  return { root, mat, parts, tris };
}

/** A springing bird's run: the body level, the head held dead still against it, the tail stiff as a rod. */
export function animateRaptorMount(m, dt, { t: now = 0, spd: speed = 0 }) {
  const p = m.model.parts;
  const t = now + (m.phase || 0) * 3.1;
  const spd = speed / SCALE;
  const walk = clamp(spd / 1.6, 0, 1);
  const run = clamp((spd - 1.4) / 2, 0, 1);
  m.step = (m.step || 0) + dt * (2.2 + clamp(spd, 0, 5) * 2.9);
  const ph = m.step;

  // Never quite still: the head ticks from side to side like a bird's, the tail tip switches.
  const tick = Math.floor(t * 0.9);
  const cock = ((tick * 2654435761) >>> 0) % 5;
  const tk = clamp((t * 0.9 - tick) * 9, 0, 1) * Math.min(1, dt * 30);
  const standing = walk > 0.3 ? 0 : 1;
  m.cockY = (m.cockY ?? 0) + ([0, 0.5, -0.4, 0.2, -0.6][cock] * standing - (m.cockY ?? 0)) * tk;
  m.cockZ = (m.cockZ ?? 0) + ([0, 0.3, -0.35, 0, 0.25][cock] * standing - (m.cockZ ?? 0)) * tk;
  const breath = Math.sin(t * 2.3);
  const going = walk > 0.02 ? 1 : 0;

  const pitch = going * (0.1 * run + Math.cos(ph * 2) * 0.03 * walk);
  const y = breath * 0.012 + going * (-Math.abs(Math.cos(ph)) * 0.06 * walk - 0.05 * run);
  const k = Math.min(1, dt * 10);
  const tw = (o, key, v, kk = k) => {
    o.rotation[key] += (v - o.rotation[key]) * kk;
  };
  const quick = Math.min(1, dt * 22);
  tw(p.body, 'x', pitch);
  tw(p.body, 'z', going * Math.sin(ph) * 0.05 * walk);
  tw(p.neck[0], 'x', -0.05 + breath * 0.02 + going * (0.22 * run - Math.cos(ph * 2) * 0.05 * walk));
  tw(p.neck[1], 'x', 0.05 - going * 0.1 * run - pitch * 0.6);
  tw(p.neck[0], 'y', m.cockY * 0.35);
  tw(p.head, 'x', 0.02 + going * (-0.2 * run + Math.cos(ph * 2 + 0.4) * 0.05 * walk));
  tw(p.head, 'y', m.cockY * 0.65, quick);
  tw(p.head, 'z', m.cockZ, quick);
  tw(p.jaw, 'x', 0.03 + going * 0.18 * run, Math.min(1, dt * 30));
  p.tail.forEach((sgm, i) => {
    tw(sgm, 'x', (going ? -0.03 * run : Math.sin(t * 1.3 - i * 0.6) * 0.02) - (i === 0 ? pitch * 0.7 : 0));
    tw(sgm, 'y', going ? Math.sin(ph - 0.5 - i * 0.5) * (0.05 + i * 0.03) * walk : Math.sin(t * 1.9 - i * 0.9) * (0.04 + i * 0.03));
  });
  p.arms.forEach((A, i) => {
    tw(A.up, 'x', Math.sin(t * 1.6 + i * 2) * 0.06 + going * (0.25 * run + Math.sin(ph + i * Math.PI) * 0.12 * walk));
    tw(A.up, 'z', 0);
    tw(A.fore, 'x', going * -0.25 * run);
  });
  p.legs.forEach((L, i) => {
    const s = Math.sin(ph + i * Math.PI);
    const lift = Math.max(0, Math.cos(ph + i * Math.PI)) * going;
    const w = walk * going;
    tw(L.up, 'x', (-s * (0.5 + run * 0.25) - lift * 0.2) * w - pitch);
    tw(L.shin, 'x', lift * (0.75 + run * 0.3) * w);
    tw(L.meta, 'x', (-lift * 0.9 + Math.max(0, -s) * 0.3) * w);
    tw(L.foot, 'x', (lift * 0.7 - Math.max(0, -s) * 0.3) * w);
    // The sickle claw is carried cocked up off the ground, always.
    tw(L.claw, 'x', -0.25 + Math.sin(t * 2.2 + i * 1.7) * 0.06 - lift * 0.3 * w);
  });
  m.rootY = (m.rootY || 0) + (y - (m.rootY || 0)) * k;
  return { rootY: m.rootY };
}
