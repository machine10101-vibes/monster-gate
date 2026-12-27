import * as THREE from 'three';
import { placeRuneGate } from './runeGate.js';
import { markGateDressing } from './gateClearing.js';
import { keepFrame } from './keeps.js';
import { NOISE_GLSL, lampField, lin, poolSheet, reachOf } from './denCraft.js';
import { landMaterial, landMeshes } from './easedLand.js';
import { throneFloor } from './throneFloor.js';
import { THRONE_PIECES, buildForge } from './throneProps.js';
import { makeCutaway } from './cutaway.js';
import { worldSeconds } from './worldClock.js';
import { coveWardDepth, coveWardSide, coveWardStep } from '../data/pirateCove.js';
import { DAWN_THRONE, HELL_THRONE } from '../data/throneHalls.js';

/**
 * The two throne instances (src/data/throneHalls.js): the inside of Dawnspire, where the Holy Juggernaut sits, and the
 * inside of Hellspire, where the Shadow King does. The World 1 server runs the knights and their lords; this builds
 * what a hunter sees and walks on, the same on every screen. The stone, props and lights are made the first time a
 * hunter goes in, so the halls cost nothing at load.
 */

const LOOK = {
  dawnthrone: {
    lamp: 0x7fc4ff, warm: 0xffe2a0, ward: 0xffd76a, wardOpen: 0xeaf4ff,
    stone: 0xd9d5cc,
    mood: { fog: 0x2a3654, bg: 0x141a2a, near: 30, far: 104, sky: 0xf4f6ff, ground: 0xb09c70, hemi: 1.5, sun: 0xffe9c0, sunI: 1.25 },
    area: 'Dawnspire',
    hint: (V) => `${V.name}: the seat of the Holy Juggernaut, lord of the Holy Knights. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enter: 'Three halls of the White Castle lie ahead. A ward of light shuts the way out of each until every Holy Knight in that hall is down. The Holy Juggernaut waits before his throne beyond them.',
    fell: 'The ward of light goes out', back2: 'its knights stand again, and the ward is back.', held: 'The ward of light holds.',
  },
  hellthrone: {
    lamp: 0xff6a1a, warm: 0xffa040, ward: 0xff3a1a, wardOpen: 0xb887ff,
    stone: 0x34343d,
    mood: { fog: 0x1c0b0c, bg: 0x0c0507, near: 26, far: 92, sky: 0xd8c0d0, ground: 0xa04a28, hemi: 1.6, sun: 0xffb48a, sunI: 1.15 },
    area: 'Hellspire',
    hint: (V) => `${V.name}: the seat of the Shadow King, lord of the Demon Knights. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enter: 'Three halls of the Black Fortress lie ahead. A ward of fire shuts the way out of each until every Demon Knight in that hall is down. The Shadow King waits before his throne beyond them.',
    fell: 'The ward of fire burns out', back2: 'its knights stand again, and the ward is back.', held: 'The ward of fire holds.',
  },
};

export const buildDawnThrone = (world) => buildThroneHall(world, DAWN_THRONE);
export const buildHellThrone = (world) => buildThroneHall(world, HELL_THRONE);

function buildThroneHall(world, V) {
  const L = LOOK[V.kind];
  const holy = V.kind === 'dawnthrone';
  const { w: W, d: D, ox: OX, oz: OZ, floor: FLOOR } = V;
  const { open, hall, room } = V.plan();
  const throne = V.halls.find((h) => h.crew === 0);
  /** The walls of the throne hall stand higher than the rest. */
  const tallAt = (z) => (z < throne.z + 31 ? 12 : 9);
  const group = new THREE.Group();
  group.name = V.kind;
  group.visible = false;
  const lights = [];
  const time = { value: 0 };
  const wards = V.wards.map((w) => ({ ...w, ids: V.crew(w.crew).map(V.guardId), posts: V.crew(w.crew), shut: true, left: null, t: 1, mat: null, curtain: null, gem: null }));

  const isRoom = (x, z) => x >= 0 && z >= 0 && x < W && z < D && room[z * W + x] === 1;
  const cell = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    return lx < 0 || lz < 0 || lx >= W || lz >= D ? -1 : lz * W + lx;
  };
  /** The ground under (x, z): the floor World 1 walks its knights on, and the walls round it. */
  const sample = (x, z) => {
    const i = cell(x, z);
    if (i < 0) return FLOOR + 9;
    return V.floorAt(x, z) ?? (room[i] ? (V.inChannel(x - OX, z - OZ) ? FLOOR - 0.6 : FLOOR) : FLOOR + tallAt(z - OZ));
  };

  // What stands in the way is known from the start: a hunter can be put down in here before the stone is drawn.
  for (const [px, pz, pr] of V.posts) world.circle(OX + px, OZ + pz, pr);
  for (const side of [-3.3, 3.3]) world.circle(V.gate.x + side, V.gate.z, 0.9);

  // Walls and doorways between the camera and the hunter are cut down, so an arch just walked through hides nothing.
  const cut = makeCutaway(FLOOR);
  let built = false;
  function prepare() {
    if (built) return;
    built = true;
    const P = THRONE_PIECES[V.kind];
    const M = world.models;
    const wallMats = { glow: cut.wrap(world.mats.glow), window: cut.wrap(world.mats.window), solid: cut.wrap(world.mats.solid) };

    /* ------------------------------ the lamps, for the light laid into the floor and the walls ------------------------------ */
    const lamps = [];
    const lamp = (lx, y, lz, color, r = 9, k = 0.8, spot = true) => {
      lamps.push({ x: lx, z: lz, r, k, color });
      if (spot) lights.push({ x: OX + lx, y: FLOOR + y, z: OZ + lz, color });
    };

    const add = (parts, x, y, z, rot = 0, scale = 1, mats = world.mats) => {
      const g = new THREE.Group();
      for (const p of parts || []) {
        const m = new THREE.Mesh(p.geo, mats[p.kind] || mats.solid);
        m.castShadow = p.kind === 'solid';
        m.receiveShadow = p.kind === 'solid';
        g.add(m);
      }
      g.position.set(x, y, z);
      g.rotation.y = rot;
      g.scale.setScalar(scale);
      group.add(g);
      return g;
    };

    /* ------------------------------ what stands in the halls ------------------------------ */
    const stands = new Map();
    const stand = (key, make, lx, lz, rot, scale = 1) => {
      if (!stands.has(key)) stands.set(key, { parts: make(), at: [] });
      stands.get(key).at.push({ x: OX + lx, y: FLOOR, z: OZ + lz, rot, scale });
    };
    const keep = M?.keeps?.[holy ? 'holy' : 'demon'];
    const flame = holy ? M.volcanic.brazierHoly[0] : M.volcanic.brazierDemon[0];
    V.posts.forEach(([px, pz, pr, kind], k) => {
      const tall = tallAt(pz);
      if (kind === 'pillar') {
        const chained = !holy && V.hallAt(OX + px, OZ + pz)?.id === 'pit';
        stand(`pillar${pr}${chained}${tall}`, () => P.column(tall, pr, 1, chained), px, pz, (k % 4) * (Math.PI / 2));
        if (k % 2 === 0) lamp(px + (px < V.mid ? 1.9 : -1.9), 4, pz, L.lamp, 8, 0.5);
      } else if (kind === 'great') {
        stand('great', () => P.column(tall + 1.4, pr, 2), px, pz, (k % 4) * (Math.PI / 2));
        lamp(px + (px < V.mid ? 2.4 : -2.4), 5.5, pz, k % 4 < 2 ? L.lamp : L.warm, 10, 0.55);
      } else if (kind === 'fountain') {
        add(keep.fountain.parts, OX + px, FLOOR, OZ + pz).name = `${V.kind}-fountain`;
        lamp(px, 5, pz, holy ? 0x7fc4ff : 0xff6a1a, 15, 0.9);
      } else if (kind === 'statue') {
        add(keep.statue.parts, OX + px, FLOOR, OZ + pz, Math.atan2(V.mid - px, 4), 1.25);
      } else if (kind === 'forge') {
        stand('forge', () => buildForge(pr), px, pz, Math.atan2(V.mid - px, V.halls[2].z - pz));
        lamp(px, 2.2, pz, 0xff6a1a, 9, 1);
      } else {
        stand('brazier', () => flame, px, pz, 0, 1.5);
        lamp(px, 4.6, pz, L.lamp, 11, 0.9);
      }
    });
    // A fire each side of every doorway, on both of its faces, and by the way in.
    const fire = (lx, lz) => {
      if (!open[Math.floor(lz) * W + Math.floor(lx)]) return;
      stand('fire', () => flame, lx, lz, 0, 1.05);
      world.circle(OX + lx, OZ + lz, 0.45);
      lamp(lx, 3.4, lz, L.lamp, 9, 0.8);
    };
    for (const w of V.wards) for (const s of [-1, 1]) for (const f of [-2.4, 2.4]) fire(V.mid + s * (V.way.half + 1.6), w.z - OZ + f * 1.6);
    for (const s of [-1, 1]) fire(V.mid + 0.5 + s * 5.4, D - 12.8);

    // The throne on its dais.
    const dw = V.dais.x1 - V.dais.x0;
    const seat = add(P.throne(dw, V.dais.z1 - V.dais.z0), OX + (V.dais.x0 + V.dais.x1) / 2, FLOOR, OZ + V.dais.z0);
    seat.name = `${V.kind}-throne`;
    lamp(V.mid - 5, 8, V.dais.z1 + 1.5, holy ? 0xffe2a0 : 0x9a5cff, 15, 0.9);
    lamp(V.mid + 5, 8, V.dais.z1 + 1.5, holy ? 0xffe2a0 : 0x9a5cff, 15, 0.9);
    lamp(V.ring.x - OX, 6, V.ring.z - OZ, holy ? 0xfff0c8 : 0x8a5aff, 18, 0.55);
    // Lava lights what is beside it.
    if (!holy) for (const [x0, x1, z0, z1] of V.channels) {
      const long = z1 - z0 > x1 - x0;
      for (let t = 2; t < (long ? z1 - z0 : x1 - x0); t += 4) lamp(long ? (x0 + x1) / 2 : x0 + t, 1.4, long ? z0 + t : (z0 + z1) / 2, 0xff5a18, 8, 0.85, t % 12 === 2);
    }
    else for (const [x0, x1, z0, z1] of V.channels) lamp((x0 + x1) / 2, 1.6, (z0 + z1) / 2, 0x5aa0f4, 8, 0.6);

    const glowAt = lampField(lamps, W, D);

    /* ------------------------------ the walls ------------------------------ */
    const bays = new Map();
    const zoneOf = (z) => V.halls.findIndex((h) => z > h.z - h.r - 14 && z < h.z + h.r + 6);
    const bay = (variant, h, cells, x, z, yaw, stretch) => {
      const key = `${zoneOf(z)}|${variant}|${h}|${cells}`;
      if (!bays.has(key)) bays.set(key, []);
      bays.get(key).push({ x, z, yaw, stretch });
    };
    /** Bays along a wall from (ax, az) to (bx, bz), the hall on the left of the way walked. `pick` names the bay at k of n. */
    const runBays = (ax, az, bx, bz, pick = null, out = 0) => {
      const len = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / len;
      const uz = (bz - az) / len;
      // The hall's side of the wall, which the bay faces.
      const nx = uz;
      const nz = -ux;
      const yaw = Math.atan2(nx, nz);
      const h = tallAt((az + bz) / 2);
      const n = Math.max(1, Math.round(len / 4));
      const slim = len < 3;
      const step = len / n;
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) * step;
        const mid = (n - 1) / 2;
        const odd = Math.round(Math.abs(k - mid)) % 2;
        const variant = slim ? 'plain' : pick?.(k, n) ?? (odd ? 'cloth' : 'window');
        bay(variant, h, slim ? 10 : 20, ax + ux * t - nx * out, az + uz * t - nz * out, yaw, step / (slim ? 2 : 4));
      }
    };
    // Slanted walls (the eight-sided halls, the round apse) are given; the rest are read off the plan.
    const slants = [];
    for (const h of V.halls) {
      for (const [cx, cz, half, cut] of h.octs || []) for (const [sx, sz] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) {
        const a = [cx + sx * (half - cut), cz + sz * half];
        const b = [cx + sx * half, cz + sz * (half - cut)];
        slants.push(sx * sz < 0 ? [b, a] : [a, b]);
      }
      for (const [cx, cz, r] of h.discs || []) {
        // Bays round the half of the apse that lies outside the nave, but for its middle, where the great window is.
        const top = Math.min(...h.boxes.map((b) => b[2]));
        const a0 = Math.asin(Math.min(1, (top - cz) / r));
        const from = Math.PI - a0;
        const span = Math.PI + 2 * a0;
        const n = Math.max(3, Math.round((span * r) / 4.2) | 1);
        for (let k = 0; k < n; k++) {
          const p = [from + (span * k) / n, from + (span * (k + 1)) / n].map((a) => [cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
          slants.push([p[1], p[0]]);
        }
      }
    }
    const nearSlant = (x, z) => slants.some(([[ax, az], [bx, bz]]) => {
      const ll = (bx - ax) ** 2 + (bz - az) ** 2;
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ll));
      return Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) < 1.15;
    });
    const great = { half: 5, z: holy ? 4 : 8 };
    const picks = {
      banners: (k) => (k % 2 ? 'cloth' : 'window'), cloister: (k) => ['window', 'niche'][k % 2], chapel: (k, n) => (n < 3 ? 'cross' : k % 2 ? 'cross' : 'window'),
      fangs: (k) => (k % 2 ? 'cloth' : 'niche'), pit: (k) => (k % 2 ? 'window' : 'niche'), forge: (k) => (k % 2 ? 'cross' : 'window'),
      throne: (k) => (k % 2 ? 'cloth' : 'window'),
    };
    const pickAt = (x, z) => {
      const h = V.hallAt(OX + x, OZ + z);
      return h ? picks[h.id] : (k) => (k % 2 ? 'plain' : 'cross');
    };
    /** The wall edges of the plan on one side, as straight runs: [dx, dz] points out of the hall. */
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const along = dx ? D : W;
      const across = dx ? W : D;
      for (let c = 0; c < across; c++) {
        let from = -1;
        for (let t = 0; t <= along; t++) {
          const x = dx ? c : t;
          const z = dx ? t : c;
          const edge = t < along && isRoom(x, z) && !isRoom(x + dx, z + dz) && z < D - 1 && !nearSlant(x + 0.5 + dx * 0.5, z + 0.5 + dz * 0.5);
          if (edge && from < 0) from = t;
          if (edge || from < 0) continue;
          const line = c + (dx + dz > 0 ? 1 : 0);
          const inn = dx ? [c + 0.5, (from + t) / 2] : [(from + t) / 2, c + 0.5];
          // Walked so that the hall lies on the left hand: see runBays.
          const ends = dx ? [[line, from], [line, t]] : [[from, line], [t, line]];
          if (dx > 0 || dz < 0) ends.reverse();
          if (t - from >= 2) runBays(...ends[0], ...ends[1], pickAt(...inn));
          from = -1;
        }
      }
    }
    slants.forEach(([a, b], k) => {
      const mx = (a[0] + b[0]) / 2;
      const mz = (a[1] + b[1]) / 2;
      // The great window takes the middle of the apse.
      if (holy && Math.abs(mx - V.mid) < great.half - 0.6 && mz < V.dais.z0 + 4) return;
      const whole = Math.hypot(b[0] - a[0], b[1] - a[1]) < 6;
      runBays(...a, ...b, whole ? () => (k % 2 ? 'cloth' : 'window') : picks[V.hallAt(OX + mx, OZ + mz)?.id] || null, 0.3);
    });
    // A post on every outer corner, where the mouldings of two bays meet.
    for (let z = 1; z < D; z++) for (let x = 1; x < W; x++) {
      const rooms = isRoom(x, z) + isRoom(x - 1, z) + isRoom(x, z - 1) + isRoom(x - 1, z - 1);
      if (rooms === 3 && !nearSlant(x, z)) bay('corner', tallAt(z), 0, x, z, 0, 1);
    }
    // What hangs over the throne: the rose window, or the skull.
    const wallH = 20;
    const greatW = holy ? 11 : 12;
    add(P.great(greatW, wallH), OX + V.mid, FLOOR, OZ + great.z + 0.35).name = `${V.kind}-great-wall`;

    const tone = new THREE.Color();
    for (const [key, list] of bays) {
      const [, variant, h, cells] = key.split('|');
      const units = Math.round(Number(h) * 5);
      const parts = variant === 'corner' ? P.corner(units) : P.bay(variant, units, Number(cells));
      for (const p of parts) {
        const mesh = new THREE.InstancedMesh(p.geo, wallMats[p.kind], list.length);
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        list.forEach((b, i) => {
          q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.yaw);
          m.compose(new THREE.Vector3(OX + b.x, FLOOR, OZ + b.z), q, new THREE.Vector3(b.stretch, 1, 1));
          mesh.setMatrixAt(i, m);
          if (p.kind === 'solid') {
            // The lamps' light on the stone before it.
            const g = glowAt(b.x + Math.sin(b.yaw) * 1.5, b.z + Math.cos(b.yaw) * 1.5);
            const base = holy ? 0.8 : 1.75;
            const gain = holy ? 0.32 : 1.3;
            mesh.setColorAt(i, tone.setRGB(base + g[0] * gain, base + g[1] * gain, base + g[2] * gain));
          }
        });
        mesh.name = `${V.kind}-wall-${key}`;
        mesh.receiveShadow = p.kind === 'solid';
        mesh.computeBoundingSphere();
        group.add(mesh);
      }
    }

    for (const [key, s] of stands) for (const p of s.parts) {
      const mat = p.kind === 'glow' ? world.mats.glow : p.kind === 'window' ? world.mats.window : world.mats.solid;
      const mesh = new THREE.InstancedMesh(p.geo, mat, s.at.length);
      const o = new THREE.Object3D();
      s.at.forEach((a, i) => {
        o.position.set(a.x, a.y, a.z);
        o.rotation.y = a.rot;
        o.scale.setScalar(a.scale);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.castShadow = p.kind === 'solid';
      mesh.receiveShadow = p.kind === 'solid';
      mesh.name = `${V.kind}-${key}`;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }

    /* ------------------------------ the mass of the keep ------------------------------ */
    const reach = reachOf(room, W, D, 9);
    group.add(keepMass({ V, holy, room, reach, tallAt, trim: (m) => cut.trim(m) }));
    const mass = [];
    for (let z = 0; z < D - 1; z++) for (let x = 0; x < W; x++) if (reach[z * W + x] >= 1 && reach[z * W + x] <= 9 && !room[z * W + x]) mass.push([OX + x, OZ + z, FLOOR + tallAt(z)]);
    const stone = lin(L.stone);
    const section = cut.section(mass, (x, z) => stone.map((c) => c * (reach[(z - OZ) * W + (x - OX)] <= 2 ? 0.55 : 0.32)));
    rubble(section.material);
    section.name = `${V.kind}-section`;
    group.add(section);

    const floor = throneFloor({ V, holy, room, glowAt, time });
    group.add(floor);

    /* ------------------------------ the pools and the lava ------------------------------ */
    const wet = [];
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (room[z * W + x] && V.inChannel(x + 0.5, z + 0.5)) wet.push({ x: OX + x, y: FLOOR - 0.4, z: OZ + z });
    const sheet = holy ? clearPool(wet, time) : poolSheet(wet, 'lava', time, `${V.kind}-lava`);
    sheet.name = `${V.kind}-${holy ? 'pools' : 'lava'}`;
    group.add(sheet);

    // The way out is a rune gate across the entry hall. Walk into its opening to leave.
    placeRuneGate(world, { name: `${V.kind}-den-gate`, parent: group, x: V.gate.x, z: V.gate.z, y: FLOOR, yaw: Math.PI, collide: false });
    lights.push({ x: V.gate.x, y: FLOOR + 2.5, z: V.gate.z - 4, color: 0xffc870 });

    /* ------------------------------ the wards ------------------------------ */
    const door = P.door(V.way.half * 2, 9);
    for (const w of wards) {
      add(door.parts, w.x, FLOOR, w.z, 0, 1, wallMats).name = `${V.kind}-door-${w.crew}`;
      w.mat = wardMaterial(holy, time);
      w.curtain = new THREE.Mesh(new THREE.PlaneGeometry(V.way.half * 2 + 0.4, 9), w.mat);
      w.curtain.position.set(w.x, FLOOR + 4.5, w.z);
      w.curtain.renderOrder = 5;
      w.curtain.name = `${V.kind}-ward-${w.crew}`;
      group.add(w.curtain);
      // The stone at the point of the arch: lit while the ward stands, pale once it has fallen.
      w.gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.46), cut.wrap(new THREE.MeshBasicMaterial({ color: L.ward, fog: false })));
      w.gem.position.set(w.x, FLOOR + 10.1, w.z + 1.9);
      group.add(w.gem);
      lights.push({ x: w.x, y: FLOOR + 4.2, z: w.z + 2.4, color: L.ward });
    }
  }

  /* ------------------------------ keeping the wards ------------------------------ */
  let check = 0;
  let said = 0;
  const from = { x: V.spawn.x, z: V.spawn.z };
  /** How many of a ward's company still stand, by World 1's word where it runs the hall, else by the den's own posts. */
  const standing = (game, ward, den) => {
    const online = game.mmo?.ws?.readyState === 1 && game.mmo.you?.guest === false;
    if (online) {
      const seen = new Map((game.mmo.entities?.monsters || []).map((e) => [e.id, e]));
      // A knight this screen has not been told about yet is taken to be standing.
      return ward.ids.filter((id) => !seen.has(id) || (seen.get(id).alive !== false && seen.get(id).hp > 0)).length;
    }
    return ward.posts.filter((i) => !den.state[i]?.spawned || (game.monsters || []).some((mm) => mm.denPost === `${V.kind}:${i}` && !mm.dead && !mm.remove)).length;
  };
  const tendWards = (game, den, dt, at) => {
    check -= dt;
    if (check <= 0) {
      check = 0.25;
      for (const w of wards) {
        const left = standing(game, w, den);
        const shut = left > 0;
        const near = at && Math.hypot(at.x - w.x, at.z - w.z) < 45;
        if (w.left !== null && shut !== w.shut && near) {
          if (!shut) {
            game.hud?.banner?.(w.name, L.fell, 2600);
            game.audio?.tone?.(holy ? 330 : 110, 0.9, holy ? 'sine' : 'sawtooth', 0.1, holy ? 660 : 55);
            game.fx?.ring?.(w.x, FLOOR + 0.2, w.z, L.ward, 18, 6, 0.12, 0.8);
          } else game.hud?.toast?.(`${w.name}: ${L.back2}`, 3200);
        }
        w.shut = shut;
        w.left = left;
        w.gem?.material.color.setHex(shut ? L.ward : L.wardOpen);
      }
    }
    for (const w of wards) {
      w.t += ((w.shut ? 1 : 0) - w.t) * Math.min(1, dt * 2.2);
      if (!w.mat) continue;
      w.mat.uniforms.uShut.value = w.t;
      w.curtain.visible = w.t > 0.02;
      w.gem.rotation.y += dt * 1.2;
    }
    if (!at) return;
    for (const w of wards) {
      if (!w.shut) continue;
      const held = coveWardStep(w, from.x, from.z, at.x, at.z);
      if (!held) continue;
      at.x = held.x;
      at.z = held.z;
      at.y = sample(held.x, held.z);
      said -= dt;
      if (said <= 0) {
        said = 3.5;
        game.hud?.toast?.(`${L.held} ${w.left} of the knights of ${w.name} still stand${w.left === 1 ? 's' : ''}.`, 3000);
        game.fx?.ring?.(held.x, at.y + 0.2, held.z, L.ward, 10, 2.2, 0.1, 0.4);
      }
    }
    from.x = at.x;
    from.z = at.z;
  };

  let map = null;
  return {
    kind: V.kind,
    name: V.name,
    banner: V.banner,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    get minimap() {
      return (map ||= paintMap(V, holy, open, hall, room));
    },
    lights,
    nest: { x: V.nest.x, z: V.nest.z },
    spawn: { x: V.spawn.x, z: V.spawn.z },
    exitZ: V.gate.z,
    gateX: V.gate.x,
    outside: { x: V.outer.landing.x, y: 0, z: V.outer.landing.z },
    outerGate: V.outer.gate,
    /** Where a hunter is when they come back out, for the area banner. */
    area: L.area,
    areaBanner: ['The Monster Gate', L.area],
    hint: L.hint(V),
    enterNote: L.enter,
    /** What stands where: the companies along the way, then their lord before his throne. */
    posts: [
      ...V.guards.map(([type, x, z]) => ({ type, x, z, delay: V.crewRespawn })),
      { type: V.boss, x: V.nest.x, z: V.nest.z, delay: 120 },
    ],
    state: [],
    cool: 0,
    respawn: 0,
    hinted: false,
    prepare,
    heightAt: sample,
    contains: V.inside,
    walkable(x, z) {
      const i = cell(x, z);
      return i >= 0 && open[i] === 1;
    },
    /** The instance's own decor keeps out of the whole keep: every stone of it is placed. */
    noDecor: () => true,
    /** The wards, for the map and for tests: where each hangs, whether it is up and how many of its company stand. */
    wards,
    /** Called every frame while the hall is on screen. */
    update(dt, at = null, game = null) {
      if (!group.visible) return;
      time.value = worldSeconds() % 4096;
      if (game?.sky) game.sky.denMood = L.mood;
      if (at && game?.camera) cut.aim(at, game.camera.position, dt);
      if (game?.hud || game?.mmo) tendWards(game, this, dt, at);
    },
    wardGap: (x, z) => V.wards.some((w) => Math.abs(coveWardDepth(w, x, z)) < 2.5 && Math.abs(coveWardSide(w, x, z)) < w.half + 1),
  };
}

/** What the thick walls are filled with, seen where they are cut for the camera: broken stones in mortar. */
function rubble(material) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${NOISE_GLSL}\nvoid main() {`).replace('#include <color_fragment>', `#include <color_fragment>
      vec2 fill_ = plates(vCut.xz * 1.9 + (vec2(vn(vCut.xz * 2.3), vn(vCut.xz * 2.3 + 7.0)) - 0.5) * 0.5);
      diffuseColor.rgb *= mix(0.55, 0.82 + fill_.y * 0.4 + 0.1 * vn(vCut.xz * 9.0), smoothstep(0.03, 0.03 + fwidth(fill_.x) * 1.5 + 0.05, fill_.x));`);
  };
  material.customProgramCacheKey = () => 'throne-rubble';
}

/**
 * The keep's own stone behind the bays: its courses and the flags on its top, drawn by the shader, falling off into the
 * dark away from the halls; and the sides and beds of the sunk channels.
 */
function keepMass({ V, holy, room, reach, tallAt, trim }) {
  const { w: W, d: D, ox: OX, oz: OZ, floor: FLOOR } = V;
  const list = { pos: [], nor: [], bed: [], side: [], idx: [] };
  const near = (r) => Math.max(0, 1 - Math.max(0, r - 3) / 5);
  const quad = (pts, n, light) => {
    const b = list.pos.length / 3;
    for (const p of pts) {
      list.pos.push(OX + p[0], p[1], OZ + p[2]);
      list.nor.push(...n);
      list.bed.push(light);
      list.side.push(...n);
    }
    list.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  const sunk = (x, z) => room[z * W + x] && V.inChannel(x + 0.5, z + 0.5);
  /** The top of a cell's stone. The two cells the bays stand in are hollow but for the flags over them. */
  const topOf = (x, z) => {
    if (x < 0 || z < 0 || x >= W || z >= D) return FLOOR;
    const r = reach[z * W + x];
    if (sunk(x, z)) return FLOOR - 1.2;
    return r > 2 || (r && z === D - 1) ? FLOOR + tallAt(z) : FLOOR;
  };
  /** The faces on one side of the plan's lines, each run of like cells as one. */
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const [lines, along] = dx ? [W, D] : [D, W];
    for (let c = 0; c < lines; c++) {
      let run = null;
      for (let t = 0; t <= along; t++) {
        const [x, z] = dx ? [c, t] : [t, c];
        const y1 = t < along ? topOf(x, z) : 0;
        const y0 = t < along ? topOf(x + dx, z + dz) : 0;
        const light = t < along && y1 > y0 ? near(reach[z * W + x]) : 0;
        if (run && (y1 !== run.y1 || y0 !== run.y0 || light !== run.light)) {
          const e = c + (dx + dz > 0 ? 1 : 0);
          const [a, b] = dx > 0 || dz < 0 ? [t, run.t] : [run.t, t];
          const at = (q, y) => (dx ? [e, y, q] : [q, y, e]);
          quad([at(a, run.y0), at(b, run.y0), at(b, run.y1), at(a, run.y1)], [dx, 0, dz], run.light);
          run = null;
        }
        if (!run && y1 > y0) run = { t, y0, y1, light };
      }
    }
  }
  for (let z = 0; z < D; z++) {
    let from = 0;
    const kind = (x) => (x >= W ? -2 : sunk(x, z) ? -1 : reach[z * W + x]);
    for (let x = 1; x <= W; x++) if (kind(x) !== kind(from)) {
      const k = kind(from);
      if (k) {
        const y = k < 0 ? FLOOR - 1.2 : FLOOR + tallAt(z) - 0.02 - (k > 5 ? 0.6 : 0);
        quad([[from, y, z], [from, y, z + 1], [x, y, z + 1], [x, y, z]], [0, 1, 0], k < 0 ? 0.4 : near(k));
      }
      from = x;
    }
  }
  const material = trim(landMaterial({
    key: `throne-${V.kind}`, walls: true, ox: OX, oz: OZ,
    body: `
      // Courses of ashlar up the walls, broad flags along their tops.
      bool flat_ = side.y > 0.5; vec2 q = flat_ ? p : vec2(abs(side.x) > 0.5 ? p.y : p.x, w.y - ${FLOOR.toFixed(1)});
      vec2 s = flat_ ? vec2(1.5, 1.0) : vec2(1.36, 0.72); float row = floor(q.y / s.y); float u = q.x / s.x + fract(row * 0.5) + h21(vec2(row, 3.0)) * 0.3;
      vec2 id = vec2(floor(u), row); vec2 f = vec2(fract(u) * s.x, fract(q.y / s.y) * s.y); float d = min(min(f.x, s.x - f.x), min(f.y, s.y - f.y));
      float luck = h21(id + 7.0); float cloud = vn(q * 0.7 + luck * 30.0) * 0.6 + vn(q * 3.1) * 0.4; float grit = vn(q * 23.0);
      col = mix(${holy ? 'rgb(196.0, 191.0, 182.0), rgb(222.0, 217.0, 206.0)' : 'rgb(38.0, 38.0, 46.0), rgb(58.0, 58.0, 68.0)'}, luck * 0.6 + cloud * 0.4) * (0.95 + 0.08 * (grit - 0.5));
      ${holy ? 'col = mix(col, rgb(154.0, 162.0, 184.0), smoothstep(0.05, 0.0, abs(vn(q * 0.9 + luck * 9.0) + 0.4 * vn(q * 2.7) - 0.7)) * 0.4);' : 'float hair = plates(q * 0.6 + 4.0).x; col *= 1.0 - within(hair - 0.012) * 0.5;'}
      col *= 1.0 + 0.1 * within(d - 0.045); float joint = within(d - 0.014 - 0.008 * grit); col = mix(col, ${holy ? 'rgb(128.0, 124.0, 118.0)' : 'rgb(17.0, 17.0, 21.0)'}, joint);
      relief = smoothstep(0.0, 0.05, d) * 0.03 + luck * 0.01;
      // Away from the halls it goes into the dark.
      col *= mix(0.4, ${holy ? '0.8' : '0.95'}, bed);`,
  }));
  const [mesh] = landMeshes([list], `${V.kind}-land`, material, { walls: true });
  mesh.castShadow = false;
  mesh.geometry.computeBoundingSphere();
  return mesh;
}

/* ------------------------------------------------ water and wards ------------------------------------------------ */

/** The castle's still pools: clear blue water over pale stone, light moving on it. */
function clearPool(cells, time) {
  const pos = [];
  const idx = [];
  for (const c of cells) {
    const b = pos.length / 3;
    pos.push(c.x, c.y, c.z, c.x, c.y, c.z + 1, c.x + 1, c.y, c.z + 1, c.x + 1, c.y, c.z);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, uniforms: { uTime: time },
    vertexShader: 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 vW; uniform float uTime;
      ${NOISE_GLSL}
      void main(){
        vec2 p = vW.xz;
        float a = vn(p * 0.9 + vec2(uTime * 0.12, uTime * 0.07));
        float b = vn(p * 1.5 - vec2(uTime * 0.08, uTime * 0.11));
        float web = smoothstep(0.07, 0.0, abs(a - b));
        vec3 col = mix(vec3(0.02, 0.13, 0.36), vec3(0.06, 0.3, 0.62), a);
        col += vec3(0.5, 0.75, 0.95) * web * 0.5;
        // A star floats in it here and there.
        vec2 c = floor(p / 1.7); float seed = h21(c);
        vec2 at = (c + 0.5 + (vec2(h21(c + 3.0), h21(c + 5.0)) - 0.5) * 0.7) * 1.7;
        col += vec3(1.0, 0.9, 0.6) * (smoothstep(0.13, 0.05, length(p - at)) + 0.35 * smoothstep(0.4, 0.05, length(p - at))) * step(0.55, seed) * (0.6 + 0.4 * sin(uTime * 1.4 + seed * 30.0));
        gl_FragColor = vec4(col, 0.9);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 3;
  return mesh;
}

/**
 * The curtain across the way out of a hall. The castle's is a wall of light with gold crosses rising through it; the
 * fortress's is fire behind black bars. It stands while any of that hall's company does (World 1 says who is
 * standing, so it is up or down on every screen at once) and stops a hunter going in.
 */
function wardMaterial(holy, time) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: { uTime: time, uShut: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vUv; uniform float uTime; uniform float uShut;
      ${NOISE_GLSL}
      void main(){
        // Metres from the middle of the sill, and the size of a pixel.
        vec2 m = vec2((vUv.x - 0.5) * 9.4, vUv.y * 9.0); float aa = max(length(dFdx(m)), length(dFdy(m))) * 0.8;
        ${holy ? `
        float shaft = vn(vec2(m.x * 1.7 + sin(uTime * 0.3) * 0.4 + m.y * 0.12, uTime * 0.25));
        float rise = vn(vec2(m.x * 2.6, m.y * 0.9 - uTime * 0.9)) * 0.6 + vn(vec2(m.x * 6.0, m.y * 1.7 - uTime * 1.5)) * 0.4;
        vec3 col = mix(vec3(0.2, 0.42, 0.95), vec3(0.85, 0.93, 1.0), shaft * 0.7 + rise * 0.3);
        // Gold crosses climb through the light, each arm widening to its end.
        vec2 g = vec2(m.x / 1.56 + 0.5, (m.y - uTime * 0.5) / 2.0); vec2 id = floor(g); vec2 f = (fract(g) - 0.5) * vec2(1.56, 2.0);
        float luck = h21(id); f.y += (luck - 0.5) * 0.5; vec2 e = abs(f - vec2(0.0, 0.14));
        float cross_ = min(max(e.x - 0.055 - 0.13 * max(0.0, f.y < 0.14 ? e.y * 0.6 : e.y), max(f.y - 0.5, -0.62 - f.y)), max(e.y - 0.055 - 0.16 * e.x, e.x - 0.36));
        float on = step(0.4, luck); float sign_ = clamp(0.5 - cross_ / aa, 0.0, 1.0) * on; float halo = smoothstep(0.3, 0.0, cross_) * on;
        col = mix(col, vec3(1.0, 0.86, 0.5), halo * 0.35); col = mix(col, mix(vec3(0.98, 0.72, 0.24), vec3(1.0, 0.92, 0.62), smoothstep(-0.01, -0.06, cross_)), sign_);
        // Motes of light rise with them.
        vec2 mg = vec2(m.x * 1.9, m.y * 1.3 - uTime * 1.1); vec2 mi = floor(mg); vec2 mf = (fract(mg) - 0.5 - (vec2(h21(mi + 4.0), h21(mi + 8.0)) - 0.5) * 0.7) / vec2(1.9, 1.3);
        float mote = smoothstep(0.045, 0.01, length(mf)) * step(0.6, h21(mi)); col = mix(col, vec3(1.0, 0.97, 0.85), mote);
        float a = max(0.34 + shaft * 0.3 + rise * 0.12 + sign_ * 0.45 + halo * 0.1, mote * 0.9);
        float foot = smoothstep(1.3, 0.0, m.y + vn(vec2(m.x * 2.2, uTime * 0.7)) * 0.5);
        col = mix(col, vec3(1.0, 0.92, 0.65), foot * 0.8); a = max(a, foot * 0.9);` : `
        // Tongues of fire, each drawn up into a point and let go.
        vec2 sway = vec2((vn(vec2(m.x * 0.9, m.y * 0.8 - uTime * 1.3)) - 0.5) * 0.9, 0.0); vec2 h = m + sway * (0.3 + m.y * 0.12);
        float f1 = vn(vec2(h.x * 1.2, h.y * 0.55 - uTime * 1.6)); float f2 = vn(vec2(h.x * 3.1 + 9.0, h.y * 1.1 - uTime * 2.6)); float f3 = vn(vec2(h.x * 7.0 + 3.0, h.y * 2.4 - uTime * 3.7));
        float heat = f1 * 0.62 + f2 * 0.34 + f3 * 0.14 - vUv.y * 0.42;
        vec3 col = mix(vec3(0.12, 0.01, 0.02), vec3(0.95, 0.2, 0.03), smoothstep(0.2, 0.48, heat));
        col = mix(col, vec3(1.0, 0.56, 0.1), smoothstep(0.46, 0.6, heat)); col = mix(col, vec3(1.0, 0.84, 0.42), smoothstep(0.62, 0.78, heat));
        float a = 0.62 + smoothstep(0.15, 0.5, heat) * 0.34;
        // Black iron bars standing in the fire, barbed, bound across by two rails; their near edge takes the light.
        float bx = m.x - floor(m.x / 1.17 + 0.5) * 1.17; float by = m.y - (floor(m.y / 1.5) + 0.5) * 1.5;
        float barb = max(abs(bx) * 0.62 + abs(by) - 0.2, abs(by) - 0.15); float rail = min(abs(m.y - 0.7), abs(m.y - 5.4)) - 0.1;
        float iron = min(min(abs(bx) - 0.085, barb), rail); float stud = length(vec2(bx, min(abs(m.y - 0.7), abs(m.y - 5.4)))) - 0.13;
        float bar = clamp(0.5 - min(iron, stud) / aa, 0.0, 1.0); float edge = smoothstep(-0.045, 0.0, min(iron, stud));
        col = mix(col, vec3(0.03, 0.026, 0.04) + vec3(0.5, 0.12, 0.03) * edge * (0.3 + heat) + 0.05 * smoothstep(-0.02, -0.06, stud), bar); a = max(a, bar);`}
        // As it falls away it sinks into the floor.
        float gone = smoothstep(uShut * 1.25 - 0.25, uShut * 1.25, vUv.y);
        // Under the arch, not over it.
        float over = min(1.0, max(0.0, m.y - 5.4) / 3.2);
        float arch = step(abs(m.x), 4.6 * (1.0 - over * over * 0.9) * sqrt(max(0.0, 1.0 - over * 0.55)));
        gl_FragColor = vec4(col, a * (1.0 - gone) * arch);
      }`,
  });
}

/* ------------------------------------------------ the map ------------------------------------------------ */

function paintMap(V, holy, open, hall, room) {
  const c = document.createElement('canvas');
  c.width = V.w;
  c.height = V.d;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(V.w, V.d);
  const tone = holy
    ? { hall: [206, 204, 210], way: [150, 170, 214], wet: [70, 130, 220], post: [190, 150, 64], wall: [40, 46, 66] }
    : { hall: [86, 78, 88], way: [110, 40, 34], wet: [255, 106, 26], post: [40, 38, 46], wall: [16, 14, 20] };
  for (let i = 0; i < V.w * V.d; i++) {
    const x = (i % V.w) + 0.5;
    const z = Math.floor(i / V.w) + 0.5;
    const rgb3 = !room[i] ? tone.wall : V.inChannel(x, z) ? tone.wet : !open[i] ? tone.post : Math.abs(x - V.mid) < 2.3 || !hall[i] ? tone.way : tone.hall;
    img.data.set([...rgb3, 255], i * 4);
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = holy ? '#ffd76a' : '#b06aff';
  ctx.fillRect(V.nest.x - V.ox - 2, V.nest.z - V.oz - 2, 4, 4);
  // The wards, as short bars across the way.
  ctx.fillStyle = holy ? '#fff0b0' : '#ff5a1a';
  for (const w of V.wards) ctx.fillRect(w.x - V.ox - w.half, w.z - V.oz - 0.75, w.half * 2, 1.5);
  return c;
}

/* ------------------------------------------------ the gates outside ------------------------------------------------ */

/** The keep, the fountain, two statues and two braziers of a courtyard, in its own frame (raiseKeep in src/world/keeps.js). */
const YARD = [[0, -12], [0, 12], [-14, 4], [14, 4], [-6, 14], [6, 14]];

/**
 * The monster gate of each instance, in the courtyard of its own keep (src/world/keeps.js) between the keep's steps
 * and the fountain, facing the gatehouse. Only the ground a hunter needs is cleared: the courtyard's own pieces are
 * spaced round it.
 */
export function placeThroneGates(world) {
  for (const V of [DAWN_THRONE, HELL_THRONE]) {
    if (!world.dens?.some((d) => d.kind === V.kind)) continue;
    const g = V.outer.gate;
    const holy = V.kind === 'dawnthrone';
    // The keep, its fountain, the nearer statues and braziers stand close by: they are the gate's setting, and stay.
    const yard = holy ? world.holyKeep : world.demonKeep;
    const F = keepFrame(yard.x, yard.z, g.yaw);
    for (const [lx, lz] of YARD) markGateDressing(world, ...F.at(lx, lz));
    const c = Math.cos(g.yaw);
    const s = Math.sin(g.yaw);
    const at = (lx, lz) => [g.x + lx * c + lz * s, g.z - lx * s + lz * c];
    const site = placeRuneGate(world, { name: `${V.kind}-gate`, x: g.x, z: g.z, yaw: g.yaw, clear: { r: 3.4, lane: 4, half: 2.4 } });
    const [lx, lz] = at(0, 3);
    world.lightSpots.push({ x: lx, y: (site?.y ?? world.heightAt(g.x, g.z)) + 2.6, z: lz, color: holy ? 0xffe2a0 : 0xff5a1a });
  }
}
