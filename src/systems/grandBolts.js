import * as THREE from 'three';
import { HOUSE } from '../entities/grandHouse.js';
import { GRAND_KEY } from '../entities/forgedGrand.js';
import { PROPS } from '../entities/grandProps.js';
import { GRAND_OWNER, GRAND_WEAPONS } from '../data/grandGear.js';
import { toonMaterial } from '../engine/materials.js';

/**
 * What the twenty staves of Castle Hollowmere and the Loomdeep throw, each in the light of its own house
 * (src/entities/grandHouse.js). A style is one of those in skillfx.js with three things more:
 *
 *   body   [sculpt from grandProps.js, size, how it turns: 'tumbler', 'roll' or null, how many go round together]
 *   spin   turned about as it flies
 *   end    what is left where it lands, beside the light: 'arc', 'smoke', 'chips', 'drops'
 *   fall   how hard the sparks of it drop (less than nothing: they climb)
 */
const LOOKS = {
  gravewright: { burns: true, smoke: true, smokeCol: 0x20342e, end: 'smoke', fall: -2 },
  grimmaul: { shard: true, c1: 0xfff0c4, end: 'chips' },
  headsman: { coreSize: 0, body: ['blade', 0.62, 'flip', 1], end: 'drops', fall: 8 },
  sercorvin: { burns: true, smoke: true, smokeCol: 0x101c2a, size: 2.8, end: 'smoke', fall: -2 },
  countess: { rate: 78, spin: true, end: 'drops', fall: 11 },
  vorgrath: { coreSize: 0.44, trail: 0.44, end: 'drops', fall: 10 },
  doctorthorne: { smoke: true, smokeCol: 0x4a6a1c, coreSize: 0.42, spin: true, end: 'smoke', fall: -1 },
  patchwork: { zap: true, end: 'arc' },
  evaine: { burns: true, smoke: true, smokeCol: 0x6a98a8, end: 'drops', fall: 6 },
  sunlessduke: { coreSize: 0, body: ['nightsun', 0.42, 'roll', 1], size: 3.4, trail: 0.74, smoke: true, smokeCol: 0x140c12, end: 'smoke', fall: 3 },
  khezzik: { shard: true, end: 'chips', fall: 8 },
  siccara: { coreSize: 0, body: ['petal', 0.26, 'tumbler', 5], rate: 40, end: 'chips', fall: 1 },
  brannoch: { smoke: true, smokeCol: 0x5a2a6a, body: ['toadstool', 0.4, 'tumbler', 1], coreSize: 0, end: 'smoke', fall: -1 },
  quillmarrow: { coreSize: 0.4, body: ['bee', 0.8, null, 3], end: 'drops', fall: 10 },
  vesskir: { shard: true, smoke: true, smokeCol: 0x35540e, size: 2.2, end: 'smoke', fall: 5 },
  lumivane: { coreSize: 0.4, spin: true, rings: 2, trail: 0.6, end: 'chips', fall: -1 },
  omm: { coreSize: 0.52, spin: true, end: 'drops', fall: 11 },
  skolath: { coreSize: 0, body: ['thorn', 0.34, 'flip', 3], smoke: true, smokeCol: 0x4a3418, end: 'chips', fall: 7 },
  oletha: { coreSize: 0, body: ['needle', 0.85, null, 1], trail: 0.3, end: 'chips', fall: 1 },
  ysmera: { coreSize: 0.24, body: ['needle', 0.6, null, 3], trail: 0.5, size: 3, end: 'arc', fall: 1 },
};

/** Bolt name to style, for STYLES in skillfx.js. */
export const GRAND_STYLES = Object.fromEntries(Object.entries(LOOKS).map(([type, look]) => {
  const [, mid, hot, white] = HOUSE[type].glow;
  return [`${GRAND_KEY[type]}bolt`, { core: white, c1: mid, size: 2.6, sparks: [white, hot, mid], rate: 62, light: hot, coreSize: 0.36, fall: 4, ...look, trail: [mid, look.trail || 0.54, 0.34], grand: true }];
}));

export const GRAND_MELEE = GRAND_WEAPONS.filter((w) => (w.it || w).kind === 'melee').map((w) => w.id);
/** The light a swing of one of their weapons leaves: { c, h }, or null for any other weapon. */
export const grandSwing = (() => {
  const by = new Map(GRAND_MELEE.map((id) => { const [, mid, , white] = HOUSE[GRAND_OWNER[id]].glow; return [id, { c: mid, h: white }]; }));
  return (id) => by.get(id) || null;
})();

const made = new Map();
let mats = null;
/** Hang the sculpted body of a shot in `g`: one in the middle, or several going round it. */
export function grandBody(g, [name, size, turn, n]) {
  mats ||= { solid: toonMaterial({ vertexColors: true }), glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }) };
  if (!made.has(name)) {
    const parts = PROPS[name](), box = new THREE.Box3();
    for (const geo of Object.values(parts)) if (geo?.computeBoundingBox) { geo.computeBoundingBox(); box.union(geo.boundingBox); }
    made.set(name, { parts, mid: box.getCenter(new THREE.Vector3()) });
  }
  const { parts, mid } = made.get(name);
  for (let i = 0; i < n; i++) {
    const one = new THREE.Group(), a = (i / n) * Math.PI * 2, off = n > 1 ? 0.34 : 0;
    for (const part of ['solid', 'glow']) {
      if (!parts[part]) continue;
      const m = new THREE.Mesh(parts[part], mats[part]);
      m.position.copy(mid).negate();
      one.add(m);
    }
    one.scale.setScalar(size * (1 - (i % 2) * 0.2));
    if (turn) one.name = turn;
    const arm = new THREE.Group();
    arm.position.set(Math.cos(a) * off, Math.sin(a) * off, n > 1 ? (i / n - 0.4) * 0.5 : 0);
    arm.add(one);
    g.add(arm);
  }
}

/** Where one lands: a flash in its own colours, and what it leaves. Rolled on the caller's dice `R`. */
export function grandBurst(game, st, x, y, z, ground, R) {
  const { vfx } = game;
  const [white, hot, mid] = st.sparks;
  vfx.glow(x, y, z, white, 1.3, 0.14, { grow: 0.5 });
  vfx.glow(x, y, z, mid, st.size * 0.92, 0.32, { grow: 0.45, gain: 0.65 });
  vfx.sparks(x, y, z, st.sparks, 15, 5, 0.09, 0.52, st.fall);
  vfx.ring(x, y, z, { axis: 'cam', color: hot, r0: 0.1, r1: 1.2, life: 0.26, thick: 0.12 });
  const floor = game.world.heightAt(x, z) + 0.06;
  if (st.end === 'arc') for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + R(0, 0.8), r = R(0.7, 1.3);
    vfx.bolt({ x, y, z }, { x: x + Math.cos(a) * r, y: y + R(-0.3, 0.8), z: z + Math.sin(a) * r }, { seg: 5, width: 0.06, jag: 0.18, life: 0.16, branches: 1, color: hot });
  }
  if (st.end === 'smoke') vfx.plume(x, y, z, { color: st.smokeCol, count: 4, spread: 0.25, out: 0.7, up: 0.7, size: 0.36, grow: 2.4, life: 1, alpha: 0.42, lift: 0.3, drag: 2.2 });
  if (st.end === 'chips') vfx.debris(x, y, z, { color: st.sparks, count: 7, speed: 3.4, up: 3, size: [0.04, 0.1], life: 1.2, bounce: 0.2 });
  if (st.end === 'drops') for (let i = 0; i < 2; i++) vfx.ring(x, floor, z, { color: i ? white : hot, r0: 0.12, r1: 1.4 - i * 0.4, life: 0.55, thick: 0.05, delay: 0.14 + i * 0.12 });
  if (ground && (st.burns || st.zap)) vfx.scorch(x, z, 0.8, 0x0c0a0c, 0.4, 3);
}
