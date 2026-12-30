import * as THREE from 'three';
import { createMonsters } from '../../server/content.js';
import { World } from '../../server/world.js';
import { BOSS_SPECIALS, inMark, specialPath } from '../../src/data/bossSpecials.js';
import { screen } from './monsterScreen.js';

const DT = 1 / 60;
const TAU = Math.PI * 2;
/** How far from the moment a blow lands it is looked at, either way: World 1 judges it in one tick, and an eye takes this long. */
const LANDING = 0.06;
/** Half as high again as a hunter: seen from above, a tail that goes by a little over their head goes through them. */
const HEAD = 3;
/** What moves slower than this, metres a second, is not seen to strike anybody. */
const FAST = 5;
const SECTORS = 48;
const RAYS = 360;

/** Every monster whose attacks strike all who stand in an area, with what World 1 knows of them: { type: kit }. A new one is in it by itself. */
export function areaKits() {
  const out = {};
  let clock = 1e6;
  for (const m of createMonsters()) {
    if (m.passive || out[m.type]) continue;
    const world = new World({ social: {}, persist: {}, nodes: [], monsters: [m], now: () => clock });
    const hunter = { id: 'h', name: 'h', x: m.x, y: m.y, z: m.z + 5, hp: 1e6, maxHp: 1e6, zone: m.zone, realm: m.realm, ws: { readyState: 1, send() {} } };
    world.players.set(hunter.id, hunter);
    clock += 50;
    world.tickUncontrolledMonsters(clock);
    if (m.areaKit) out[m.type] = m.areaKit;
  }
  return out;
}

const at = new THREE.Matrix4();
const v = new THREE.Vector3();
const solid = ({ material }) => {
  const mat = Array.isArray(material) ? material[0] : material;
  return mat.visible !== false && !mat.transparent && mat.blending !== THREE.AdditiveBlending;
};

/** Points all over the solid parts of a body that show, by part: [x, y, z, x, …] in the world. */
function points(m) {
  m.obj.updateMatrixWorld(true);
  const out = new Map();
  const add = (o) => {
    const p = o.geometry.attributes.position;
    const many = o.isInstancedMesh ? o.count : 1;
    const step = Math.max(1, Math.floor(p.count / (many > 1 ? 50 : 400)));
    const list = [];
    for (let k = 0; k < many; k += Math.max(1, Math.floor(many / 60))) {
      if (o.isInstancedMesh) o.getMatrixAt(k, at);
      else at.identity();
      at.premultiply(o.matrixWorld);
      for (let i = 0; i < p.count; i += step) {
        v.fromBufferAttribute(p, i);
        if (o.isSkinnedMesh) o.applyBoneTransform(i, v);
        v.applyMatrix4(at);
        list.push(v.x, v.y, v.z);
      }
    }
    out.set(o, list);
  };
  (function walk(o) {
    if (!o.visible) return;
    if (o.isMesh && o.geometry?.attributes?.position && solid(o)) add(o);
    o.children.forEach(walk);
  })(m.obj);
  return out;
}

const sector = (x, z) => Math.floor(((Math.atan2(x, z) / TAU) * SECTORS + SECTORS) % SECTORS);

/** How far a place is from ground `hit` says is struck. */
function outside(hit, x, z) {
  for (let r = 0; r < 14; r += 0.1) for (let i = 0; i < 24; i++) if (hit(x + Math.sin((i / 24) * TAU) * r, z + Math.cos((i / 24) * TAU) * r)) return r;
  return 14;
}

/**
 * A monster on a hunter's screen, for measuring how far past the ground it strikes its blows are seen to go.
 * `blow` shows one attack as World 1 tells it and gives the most, in metres, any part of the body goes further out than
 * the attack does as it lands, and which part that is; 0 where none does.
 *
 * What counts is what a hunter there would take for the blow: solid, no higher than HEAD, moving fast, and out
 * past the ground the monster takes up when it only stands there. And only the ways it strikes: a band down the floor
 * says nothing of the arm he swings out to the side.
 */
export function reachOf(type) {
  const s = screen(type, 7);
  const { m } = s;
  let T = 5000;
  const go = (secs, each = () => {}) => {
    for (let i = 1; i <= Math.round(secs / DT); i++) {
      T += DT;
      s.frame(T, DT);
      each(i);
    }
  };
  s.tell(T, { state: 'chase' });
  go(0.6);
  /** How far out its body goes every way as it stands. */
  const stands = new Array(SECTORS).fill(0);
  go(1, (n) => {
    if (n % 10) return;
    for (const list of points(m).values()) {
      for (let i = 0; i < list.length; i += 3) {
        const [x, z] = [list[i] - m.obj.position.x, list[i + 2] - m.obj.position.z];
        const [k, d] = [sector(x, z), Math.hypot(x, z)];
        for (const j of [k, (k + 1) % SECTORS, (k + SECTORS - 1) % SECTORS]) stands[j] = Math.max(stands[j], d);
      }
    }
  });

  /** From where it stands, how far out `hit` goes each way: 0 where it is not struck, or less than half as far as the furthest. */
  const edges = (hit, x0, z0) => {
    const out = Array.from({ length: RAYS }, (_, i) => {
      const [sx, sz] = [Math.sin((i / RAYS) * TAU), Math.cos((i / RAYS) * TAU)];
      let far = 0;
      for (let d = 0.25; d < 30; d += 0.25) if (hit(x0 + sx * d, z0 + sz * d)) far = d;
      return far;
    });
    const most = Math.max(...out);
    return out.map((d) => (d < most / 2 ? 0 : d));
  };

  return {
    /** `lands`: seconds into the strike at which it falls; `hit(x, z)` whether a hunter there is struck; `from(s)` where the attack goes out from. */
    blow(name, { wind, strike, lands = [0], hit, from = () => [0, 0], to = 0, sp }) {
      s.tell(T, { state: `${name}wind`, x: 0, z: 0, yaw: 0, ...(sp ? { sp } : {}) });
      const first = Math.min(...lands) - LANDING - DT;
      go(wind + Math.min(0, first));
      let t = Math.min(0, first);
      let told = false;
      let was = null;
      let seen = '';
      let edge = null;
      let worst = { over: 0, part: '', at: null };
      const last = Math.min(strike, Math.max(...lands) + LANDING);
      while (t < last) {
        if (!told && t > -1e-6) {
          told = true;
          s.tell(T, { state: name, z: to });
        }
        T += DT;
        t += DT;
        s.frame(T, DT);
        const near = lands.some((l) => Math.abs(t - l) <= LANDING);
        const now = near || lands.some((l) => Math.abs(t + DT - l) <= LANDING) ? points(m) : null;
        if (near && was) {
          const [x0, z0] = from(t);
          if (seen !== `${x0} ${z0}`) edge = edges(hit, x0, z0);
          seen = `${x0} ${z0}`;
          for (const [o, a] of now) {
            const b = was.get(o);
            if (b?.length !== a.length) continue;
            for (let i = 0; i < a.length; i += 3) {
              if (a[i + 1] > HEAD || a[i + 1] < -0.4) continue;
              const [x, z] = [a[i] - x0, a[i + 2] - z0];
              const d = Math.hypot(x, z);
              const e = edge[Math.round(((Math.atan2(x, z) / TAU + 1) % 1) * RAYS) % RAYS];
              if (!e || d - e <= worst.over) continue;
              if (Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]) < FAST * DT) continue;
              const [bx, bz] = [a[i] - m.obj.position.x, a[i + 2] - m.obj.position.z];
              const past = Math.hypot(bx, bz) - stands[sector(bx, bz)];
              if (past <= worst.over) continue;
              const over = Math.min(d - e, past, outside(hit, a[i], a[i + 2]));
              if (over <= worst.over) continue;
              let part = o;
              while (part && !part.name) part = part.parent;
              worst = { over, part: part?.name || 'body', at: [x, a[i + 1], z] };
            }
          }
        }
        was = now;
      }
      if (!told) s.tell(T, { state: name, z: to });
      s.tell(T, { state: 'recover' });
      go(0.6);
      s.tell(T, { state: 'chase', x: 0, z: 0 });
      go(0.8);
      return worst;
    },
  };
}

/** Every area attack of a monster on World 1's own reckoning, for `blow`: [name, how]. */
export function areaBlows(kit) {
  // Some attacks are kept to the hall it lives in, so they are asked about from the middle of it.
  const { x, z } = kit.ring;
  return Object.entries(kit.skills).map(([name, { wind, strike }]) => [name, { wind, strike, hit: (px, pz) => kit.hits(name, x, z, 0, x + px, z + pz), to: kit.lunge?.[name] || 0 }]);
}

/** A monster's signature attack (src/data/bossSpecials.js), thrown at a hunter ahead of it. */
export function signature(type) {
  const sp = BOSS_SPECIALS[type];
  const ahead = sp.move?.d || Math.min(sp.range[1], Math.max(sp.range[0], 7));
  const cast = { x: 0, z: 0, yaw: 0, ax: 0, az: ahead };
  const marks = sp.marks(cast);
  return [sp.name, {
    wind: sp.wind, strike: sp.strike, lands: [...new Set(marks.map((k) => k.at))], hit: (x, z) => marks.some((k) => inMark(k, x, z)),
    from: (s) => specialPath(sp, cast, s), sp: [0, 0, 0, 0, ahead, 1],
  }];
}
