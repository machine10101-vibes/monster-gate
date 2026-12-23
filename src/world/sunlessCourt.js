import { dressCourtGlass } from './courtGlass.js';
import { SURFACE_GLSL } from './waterDetail.js';
import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { buildTerrainMeshes, W as LAND_W, WATER_SURFACE } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { markGateDressing } from './gateClearing.js';
import { noise, vnoise } from './volcanoDen.js';
import { buildWardPylon, buildCourtColumn, buildColdBrazier, buildBlackWell, buildVeilArch, buildCourtBanner, buildSunlessThrone } from './sunlessProps.js';
import { coveWardDepth, coveWardSide, coveWardStep } from '../data/pirateCove.js';
import { SUNLESS_COURT as V, planSunlessCourt, sunlessCourtFloorAt, courtCrew, courtGuardId, inCourtHall } from '../data/sunlessCourt.js';

/**
 * The Sunless Court (src/data/sunlessCourt.js): the dark elves' hall under the sea off Vinecrest, and the Drowned
 * Stair that leads down to its gate. The World 1 server runs the dark elves and the Dark Prince; this builds what a
 * hunter sees and walks on, the same on every screen.
 */
const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;
const VIOLET = 0xb06aff;
const COLD = 0xc9a8ff;

/** Shared pieces of the two shaders that draw standing water and standing shadow. */
const NOISE_GLSL = `
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }`;

export function buildSunlessCourt(world) {
  const { open, hall } = planSunlessCourt();
  const H = new Float32Array(W * D);
  const zone = new Uint8Array(W * D);
  const top = new Uint8Array(W * D);
  const tint = new Float32Array(W * D * 3);
  const pathMask = new Float32Array(W * D);
  const slope = new Float32Array(W * D);
  const forest = new Float32Array(W * D);
  const throne = V.halls.find((h) => h.id === 'throne');
  const cellOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;
  const nearOpen = (x, z, r) => {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (cellOpen(x + dx, z + dz)) return true;
    return false;
  };
  const inDais = (x, z) => x >= V.dais.x0 && x < V.dais.x1 && z >= V.dais.z0 && z < V.dais.z1;
  const postAt = (x, z) => V.posts.find(([px, pz, pr]) => Math.hypot(x + 0.5 - px, z + 0.5 - pz) < pr) || null;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 71);
      const cx = x + 0.5;
      const cz = z + 0.5;
      let h = FLOOR;
      let tile = TILE.FLAGSTONE;
      // The floor: night-glass flags in two tones, a pale runner up the middle of the way.
      let k = ((x >> 1) + (z >> 1)) % 2 ? 0.44 : 0.36;
      let violet = 1.22;
      if (Math.abs(cx - V.way.x) < 1.5 && cz >= V.way.z0) k = 0.7;
      if (hall[i] && V.halls[hall[i] - 1].r) {
        // Round courts: rings of paler stone about the middle.
        const c = V.halls[hall[i] - 1];
        const d = Math.hypot(cx - c.x, cz - c.z);
        if (d % 6 < 1) k = 0.66;
        if (c === throne) {
          // The black sun under the Prince's feet, ringed in violet.
          if (d < 3) k = 0.16;
          else if (d < 4.2) { k = 0.74; violet = 1.7; }
          else if (Math.abs(d - V.ring.r) < 0.6) { k = 0.6; violet = 1.6; }
        }
      }
      if (!open[i] && !postAt(x, z) && !inDais(x, z)) {
        // The walls: sheer and flat-topped where they face a hall, rougher rock behind.
        const tall = z < 74 && inCourtHall({ x: throne.x, z: throne.z, r: throne.r + 12 }, cx, cz) ? 15 : WALL;
        h = nearOpen(x, z, 2) ? tall : tall + 1.5 + vnoise(x * 0.3, z * 0.3, 72) * 3 + n * 0.6;
        const band = vnoise(x * 0.15, z * 0.15, 73);
        tile = band > 0.6 ? TILE.OBSIDIAN : band < 0.38 ? TILE.DARK_STONE : TILE.BASALT;
        k = 0.4 + band * 0.14;
        violet = 1.16;
      }
      H[i] = h;
      top[i] = tile;
      // The flags are warm stone by nature: the floor's tint takes the red and the green well down, so the Court
      // reads as cold night-glass and not as a paved yard.
      const floorCell = tile === TILE.FLAGSTONE;
      tint[i * 3] = k * (floorCell ? 0.34 : 0.92) + n * 0.02;
      tint[i * 3 + 1] = k * (floorCell ? 0.52 : 0.86) + n * 0.02;
      tint[i * 3 + 2] = Math.min(1, k * violet * (floorCell ? 1.38 : 1) + n * 0.02);
    }
  }
  const data = { H, zone, top, tint, pathMask, slope, forest };
  const land = buildTerrainMeshes(data, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ });
  const group = new THREE.Group();
  group.name = 'sunless-court';
  group.add(land);
  group.visible = false;

  const cell = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    return lx < 0 || lz < 0 || lx >= W || lz >= D ? -1 : lz * W + lx;
  };
  /** The ground under (x, z): the floor the World 1 server walks its dark elves on, and the walls round it. */
  const sample = (x, z) => {
    const i = cell(x, z);
    if (i < 0) return WALL;
    return sunlessCourtFloorAt(x, z) ?? H[i];
  };
  const add = (parts, x, y, z, rot = 0, scale = 1) => {
    const g = new THREE.Group();
    for (const p of parts || []) {
      if (!p.geo) continue;
      g.add(new THREE.Mesh(p.geo, p.kind === 'glow' ? world.mats.glow : p.kind === 'window' ? world.mats.window : world.mats.solid));
    }
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.scale.setScalar(scale);
    group.add(g);
    return g;
  };
  const lights = [];
  const time = { value: 0 };
  const orbit = dressCourtGlass(group, V);

  /* ------------------------------ what stands in the halls ------------------------------ */
  const columns = [buildCourtColumn(WALL + 1.5, 1.3, 1), buildCourtColumn(WALL + 1.5, 1.3, 2)];
  const greatColumn = buildCourtColumn(16, 1.5, 3);
  const brazier = [buildColdBrazier(0), buildColdBrazier(2)];
  V.posts.forEach(([px, pz, pr, kind], k) => {
    const x = OX + px;
    const z = OZ + pz;
    world.circle(x, z, pr);
    if (kind === 'pillar') {
      const great = pr > 1.4;
      add(great ? greatColumn : columns[k % 2], x, FLOOR, z, (k % 4) * 0.4);
      if (k % 2 === 0) lights.push({ x, y: FLOOR + (great ? 5.5 : 4), z, color: VIOLET });
    } else if (kind === 'well') {
      const well = add(buildBlackWell(pr, 5), x, FLOOR, z);
      well.name = 'sunless-court-well';
      lights.push({ x, y: FLOOR + 2.2, z, color: 0x7a3aff });
    } else {
      add(brazier[k % 2], x, FLOOR, z, 0, 1.5);
      lights.push({ x, y: FLOOR + 3.4, z, color: COLD });
    }
  });
  // The throne on its dais, against the north wall.
  const seat = add(buildSunlessThrone(V.dais.x1 - V.dais.x0, V.dais.z1 - V.dais.z0, 9), OX + (V.dais.x0 + V.dais.x1) / 2, FLOOR, OZ + V.dais.z0);
  seat.name = 'sunless-court-throne';
  lights.push({ x: V.nest.x, y: FLOOR + 7, z: OZ + V.dais.z1 + 2, color: 0x8a5aff });
  lights.push({ x: V.nest.x, y: FLOOR + 5, z: V.nest.z, color: 0x9fb0ff });

  // Banners of the Prince against the walls of each boxed hall, and a cold brazier either side of each way in.
  const banners = [buildCourtBanner(0), buildCourtBanner(1)];
  const stand = (parts, lx, lz, rot, scale, r, light) => {
    if (!cellOpen(Math.floor(lx), Math.floor(lz))) return;
    add(parts, OX + lx, FLOOR, OZ + lz, rot, scale);
    if (r) world.circle(OX + lx, OZ + lz, r);
    if (light) lights.push({ x: OX + lx, y: FLOOR + 2.6, z: OZ + lz, color: light });
  };
  for (const h of V.halls) {
    if (h.r) continue;
    for (let z = h.z0 + 5; z < h.z1 - 2; z += 8) {
      stand(banners[0], h.x0 + 0.7, z, Math.PI / 2, 1.5, 0.3);
      stand(banners[1], h.x1 - 0.7, z, -Math.PI / 2, 1.5, 0.3);
    }
    for (const sx of [-1, 1]) {
      stand(brazier[0], V.way.x + sx * (V.way.half + 2), h.z1 - 1.2, 0, 1.15, 0.6, COLD);
      stand(brazier[1], V.way.x + sx * (V.way.half + 2), h.z0 + 1.2, 0, 1.15, 0.6, COLD);
    }
  }
  for (const a of [0.62, 0.86, 1.14, 1.38]) {
    // Round the throne hall's far wall, between the columns.
    const lx = throne.x + Math.cos(a * Math.PI) * (throne.r - 1.4);
    const lz = throne.z - Math.sin(a * Math.PI) * (throne.r - 1.4);
    stand(banners[0], lx, lz, Math.atan2(throne.x - lx, throne.z - lz) - Math.PI / 2, 1.8, 0.3);
  }
  // The entry hall.
  for (const sx of [-1, 1]) stand(brazier[0], V.way.x + sx * 5.2, D - 12.5, 0, 1.15, 0.6, COLD);

  /* ------------------------------ the sea's light ------------------------------ */
  // The halls lie under a dome of dark glass with the sea over it: its light moves on the floor of the round courts.
  const seaLight = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: time },
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      varying vec2 vUv; varying vec3 vW; uniform float uTime;
      ${NOISE_GLSL}
      void main(){
        vec2 p = floor(vW.xz * 4.0) / 4.0;
        float a = vn(p * 0.55 + vec2(uTime * 0.11, uTime * 0.07));
        float b = vn(p * 0.9 - vec2(uTime * 0.08, -uTime * 0.1));
        float web = smoothstep(0.1, 0.0, abs(a - b));
        float edge = smoothstep(0.5, 0.3, length(vUv - 0.5));
        gl_FragColor = vec4(vec3(0.34, 0.5, 0.95) * web * edge * 0.3, 1.0);
      }`,
  });
  for (const h of V.halls) {
    if (!h.r) continue;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(h.r, 40), seaLight);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(OX + h.x, FLOOR + 0.04, OZ + h.z);
    disc.renderOrder = 2;
    disc.name = `sunless-court-light-${h.id}`;
    group.add(disc);
  }

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'sunless-court-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lights.push({ x: gateX, y: FLOOR + 2.5, z: gateZ - 4, color: 0xffc870 });

  /* --------------------------------- the veils --------------------------------- */
  // A curtain of shadow across the way out of each hall. It stands while any of that hall's company does (World 1
  // says who is standing, so it is up or down on every screen at once) and stops a hunter going in.
  const veilMat = () => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: { uTime: time, uShut: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime; uniform float uShut;
      ${NOISE_GLSL}
      void main(){
        // Shadow rising in slow folds, with threads of violet light climbing through it.
        vec2 q = floor(vUv * vec2(72.0, 48.0)) / vec2(72.0, 48.0);
        float fold = vn(vec2(q.x * 7.0 + sin(q.y * 3.0 + uTime * 0.5) * 0.6, q.y * 2.2 - uTime * 0.5));
        float wisp = vn(vec2(q.x * 20.0, q.y * 5.0 - uTime * 1.3));
        vec3 col = mix(vec3(0.02, 0.0, 0.05), vec3(0.2, 0.07, 0.4), fold);
        col += vec3(0.7, 0.42, 1.0) * smoothstep(0.84, 1.0, wisp) * 0.75;
        float foot = smoothstep(0.1, 0.0, vUv.y);
        col = mix(col, vec3(0.6, 0.4, 0.95), foot * 0.5);
        // As it falls away it thins from the top.
        float gone = smoothstep(uShut * 1.25 - 0.25, uShut * 1.25, vUv.y);
        float a = (0.8 + fold * 0.14) * (1.0 - gone) * smoothstep(1.0, 0.9, vUv.y);
        gl_FragColor = vec4(col, a);
      }`,
  });
  const wards = V.wards.map((w, k) => {
    const span = w.half * 2;
    const y = FLOOR;
    const yaw = Math.atan2(-w.nx, -w.nz);
    const frame = add(buildVeilArch(span + 0.6, k), w.x, y - 0.05, w.z, yaw, 1);
    frame.name = `sunless-court-veil-arch-${w.crew}`;
    const mat = veilMat();
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(span, 7.2), mat);
    curtain.position.set(w.x, y + 3.6, w.z);
    curtain.rotation.y = yaw;
    curtain.renderOrder = 5;
    curtain.name = `sunless-court-veil-${w.crew}`;
    group.add(curtain);
    // The gem at the point of the arch: violet while the veil stands, silver-white once it has fallen.
    const eyes = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), new THREE.MeshBasicMaterial({ color: VIOLET, fog: false }));
    eyes.position.set(w.x - w.nx * 0.6, y + 8.3, w.z - w.nz * 0.6);
    group.add(eyes);
    lights.push({ x: w.x - w.nx * 2.2, y: y + 4.2, z: w.z - w.nz * 2.2, color: VIOLET });
    return { ...w, mat, curtain, eyes, ids: courtCrew(w.crew).map(courtGuardId), posts: courtCrew(w.crew), shut: true, left: null, t: 1 };
  });
  let wardCheck = 0;
  let wardSaid = 0;
  const wardFrom = { x: V.spawn.x, z: V.spawn.z };
  /** How many of a veil's company still stand, by World 1's word where it runs the court, else by the den's own posts. */
  const crewStanding = (game, ward, den) => {
    const online = game.mmo?.ws?.readyState === 1 && game.mmo.you?.guest === false;
    if (online) {
      const seen = new Map((game.mmo.entities?.monsters || []).map((e) => [e.id, e]));
      // A guard this screen has not been told about yet is taken to be standing.
      return ward.ids.filter((id) => !seen.has(id) || (seen.get(id).alive !== false && seen.get(id).hp > 0)).length;
    }
    return ward.posts.filter((i) => !den.state[i]?.spawned || (game.monsters || []).some((mm) => mm.denPost === `sunlesscourt:${i}` && !mm.dead && !mm.remove)).length;
  };
  /** Keep the veils: who stands, which curtains are up, and the hunter held at one that is. */
  const tendWards = (game, den, dt, at) => {
    wardCheck -= dt;
    if (wardCheck <= 0) {
      wardCheck = 0.25;
      for (const w of wards) {
        const left = crewStanding(game, w, den);
        const shut = left > 0;
        const near = at && Math.hypot(at.x - w.x, at.z - w.z) < 45;
        if (w.left !== null && shut !== w.shut && near) {
          if (!shut) {
            game.hud?.banner?.(w.name, 'The veil parts', 2600);
            game.audio?.tone?.(196, 0.9, 'triangle', 0.1, 392);
            game.fx?.ring?.(w.x, FLOOR + 0.2, w.z, VIOLET, 18, 6, 0.12, 0.8);
          } else game.hud?.toast?.(`${w.name}: its company stands again, and the veil is back.`, 3200);
        }
        w.shut = shut;
        w.left = left;
        w.eyes.material.color.setHex(shut ? VIOLET : 0xe8ecff);
      }
    }
    for (const w of wards) {
      w.t += ((w.shut ? 1 : 0) - w.t) * Math.min(1, dt * 2.2);
      w.mat.uniforms.uShut.value = w.t;
      w.curtain.visible = w.t > 0.02;
      w.eyes.rotation.y += dt * 1.2;
    }
    if (!at) return;
    for (const w of wards) {
      if (!w.shut) continue;
      const held = coveWardStep(w, wardFrom.x, wardFrom.z, at.x, at.z);
      if (!held) continue;
      at.x = held.x;
      at.z = held.z;
      at.y = sample(held.x, held.z);
      wardSaid -= dt;
      if (wardSaid <= 0) {
        wardSaid = 3.5;
        game.hud?.toast?.(`The veil of shadow holds. ${w.left} of the company of ${w.name} still stand${w.left === 1 ? 's' : ''}.`, 3000);
        game.fx?.ring?.(held.x, at.y + 0.2, held.z, VIOLET, 10, 2.2, 0.1, 0.4);
      }
    }
    wardFrom.x = at.x;
    wardFrom.z = at.z;
  };

  const minimap = paintCourtMap(open, hall);

  return {
    kind: 'sunlesscourt',
    name: V.name,
    banner: V.banner,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    minimap,
    lights,
    nest: { x: V.nest.x, z: V.nest.z },
    spawn: { x: V.spawn.x, z: V.spawn.z },
    exitZ: gateZ,
    gateX,
    outside: { x: V.outer.landing.x, y: 0, z: V.outer.landing.z },
    outerGate: V.outer.gate,
    /** Where a hunter is when they come back out, for the area banner. */
    area: 'Vinecrest',
    areaBanner: ['The Monster Gate', 'Vinecrest'],
    hint: `The Sunless Court — the hall of Prince Noctyr, the Dark Prince. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Three halls of the Dark Prince\'s court lie ahead. A veil of shadow shuts the way out of each until every dark elf in that hall is down. The Prince waits before his throne beyond them.',
    /** What stands where: the companies along the way, then the Dark Prince before his throne. */
    posts: [
      ...V.guards.map(([type, x, z]) => ({ type, x, z, delay: V.crewRespawn })),
      { type: 'darkprince', x: V.nest.x, z: V.nest.z, delay: 120 },
    ],
    state: [],
    cool: 0,
    respawn: 0,
    hinted: false,
    heightAt: sample,
    contains(x, z) {
      return x >= OX && z >= OZ && x < OX + W && z < OZ + D;
    },
    walkable(x, z) {
      const i = cell(x, z);
      return i >= 0 && open[i] === 1;
    },
    /** The instance's own decor keeps off the throne hall, the way through and the veils: this is a built place. */
    noDecor(x, z) {
      const lx = x - OX;
      const lz = z - OZ;
      if (Math.abs(lx - V.way.x) < V.way.half + 1.5) return true;
      if (inCourtHall(throne, lx, lz)) return true;
      return V.wards.some((w) => Math.abs(coveWardDepth(w, x, z)) < 2.5 && Math.abs(coveWardSide(w, x, z)) < w.half + 1);
    },
    /** The veils, for the map and for tests: where each hangs, whether it is up and how many of its company stand. */
    wards,
    /** The sea's light and the veils. Called every frame while the court is on screen. */
    update(dt, at = null, game = null) {
      if (!group.visible) return;
      time.value += dt;
      orbit.rotation.y = time.value * 0.18;
      orbit.position.y = FLOOR + 2 + Math.sin(time.value * 1.3) * 0.16;
      if (game) tendWards(game, this, dt, at);
    },
  };
}

function paintCourtMap(open, hall) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = open[i] ? (hall[i] ? [92, 82, 128] : [74, 68, 100]) : [18, 16, 28];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#b06aff';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  // The veils, as short violet bars across the way.
  ctx.strokeStyle = '#c9a8ff';
  ctx.lineWidth = 1.5;
  for (const w of V.wards) {
    ctx.beginPath();
    ctx.moveTo(w.x - OX + w.nz * 4, w.z - OZ - w.nx * 4);
    ctx.lineTo(w.x - OX - w.nz * 4, w.z - OZ + w.nx * 4);
    ctx.stroke();
  }
  return c;
}

/**
 * The walls of water round the Drowned Stair: one sheet up every edge where dry ground under the water line meets
 * the sea, from the dry ground to the surface. Drawn from the land's own `dry` mask, so it stands exactly where the
 * sea's surface stops.
 */
function buildSeaWalls(world, land) {
  const { H, dry } = land.data;
  const pos = [];
  const idx = [];
  const sea = (x, z) => x >= 0 && z >= 0 && x < LAND_W && z < LAND_W && !dry[z * LAND_W + x] && H[z * LAND_W + x] < WATER_SURFACE;
  const top = WATER_SURFACE + 0.02;
  for (let z = 1; z < LAND_W - 1; z++) {
    for (let x = 1; x < LAND_W - 1; x++) {
      const i = z * LAND_W + x;
      if (!dry[i] || H[i] >= WATER_SURFACE) continue;
      const x0 = land.x0 + x;
      const z0 = land.z0 + z;
      // [neighbour dx, dz, then the edge's two ends].
      for (const [dx, dz, ax, az, bx, bz] of [[-1, 0, x0, z0, x0, z0 + 1], [1, 0, x0 + 1, z0 + 1, x0 + 1, z0], [0, -1, x0 + 1, z0, x0, z0], [0, 1, x0, z0 + 1, x0 + 1, z0 + 1]]) {
        if (!sea(x + dx, z + dz)) continue;
        const base = pos.length / 3;
        pos.push(ax, H[i], az, bx, H[i], bz, bx, top, bz, ax, top, az);
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
  }
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: world.waterMat?.uniforms.uTime || { value: 0 }, uLight: world.waterMat?.uniforms.uLight || { value: 1 }, uSurface: { value: WATER_SURFACE } },
    vertexShader: `varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      ${SURFACE_GLSL}
      varying vec3 vW; uniform float uTime; uniform float uLight; uniform float uSurface;
      ${NOISE_GLSL}
      void main(){
        float depth = uSurface - vW.y;
        // On a 1/8 grid, as the sea's own surf is, so it stays pixel art.
        vec2 q = floor(vec2(vW.x + vW.z, vW.y) * 8.0) / 8.0;
        float slow = vn(vec2(q.x * 0.5 + uTime * 0.12, q.y * 0.45 - uTime * 0.2));
        float fine = vn(vec2(q.x * 1.6 - uTime * 0.1, q.y * 1.2 + uTime * 0.35));
        float light = smoothstep(0.5, 0.95, slow * 0.62 + fine * 0.5);
        // Linear light, as the sea's own colours are: the sea's blue at the top, near black at the foot.
        vec3 col = mix(vec3(0.008, 0.085, 0.24), vec3(0.002, 0.014, 0.065), smoothstep(0.0, 8.0, depth));
        col += vec3(0.03, 0.16, 0.22) * light * (0.5 - 0.3 * smoothstep(0.0, 8.0, depth));
        col = poolDetail(col, vec2(vW.x+vW.z, vW.y), uTime*.66, vec3(.16,.36,.64), 1.0-smoothstep(.0,7.0,depth));
        // The ward that holds it: threads of violet light climbing the wall.
        float lane = floor(q.x * 0.5);
        float thread = smoothstep(0.9, 1.0, sin(q.y * 2.4 - uTime * 1.5 + lane * 1.7)) * step(0.62, h21(vec2(lane, 3.0)));
        col += vec3(0.3, 0.08, 0.8) * thread * 0.5;
        float lip = smoothstep(0.3, 0.0, depth);
        col = mix(col, vec3(0.7, 0.86, 1.0), lip * 0.7);
        col *= mix(0.45, 1.0, uLight);
        col += vec3(0.3, 0.08, 0.8) * thread * 0.3;
        gl_FragColor = vec4(col, mix(0.9, 0.98, smoothstep(0.0, 5.0, depth)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'drowned-stair-water';
  mesh.renderOrder = 3;
  return mesh;
}

/**
 * The Drowned Stair off Vinecrest's north-west shore: the rune gate on the sea bed, the walls of water round it,
 * and the ward pylons that hold the sea back. The ground itself is cut by sinkDrownedStair (src/world/northJungle.js).
 */
export function placeSunlessGate(world) {
  const g = V.outer.gate;
  const S = V.outer.stair;
  const land = world.lands?.find((l) => l.kind === 'vinecrest');
  if (!land?.data?.dry) return;
  const walls = buildSeaWalls(world, land);
  if (walls) world.group.add(walls);

  // Nothing the jungle plants stands on the stair or at its head.
  const site = placeRuneGate(world, {
    name: 'sunless-gate', x: g.x, z: g.z, y: S.floor, yaw: g.yaw,
    clear: { lane: S.topX + S.apron - g.x, half: S.half + 2.5 },
    clearAlso: [{ x: S.topX + S.apron / 2, z: S.z, r: S.half + 4 }],
  });
  // Nobody walks through the gate's opening and out of its back.
  for (let d = -4.6; d <= 4.61; d += 1.15) world.circle(g.x - Math.sin(g.yaw) * 2.9 + Math.cos(g.yaw) * d, g.z - Math.cos(g.yaw) * 2.9 - Math.sin(g.yaw) * d, 0.9);
  const dress = (parts, x, z, y, rot, scale, r) => {
    world.putAt(parts, x, z, rot, scale, { y });
    if (r) world.circle(x, z, r);
    markGateDressing(world, x, z);
  };
  // Seven pylons stand on the floor against the wall of water, their points clear of the sea: one either side of
  // the gate (nobody walks round behind it), the rest round the wall.
  const tall = [buildWardPylon(WATER_SURFACE - S.floor + 2.6, 1), buildWardPylon(WATER_SURFACE - S.floor + 3.4, 2)];
  const ring = S.well.r - 1.1;
  const spots = [[g.x, S.z - 5.8], [g.x, S.z + 5.8]];
  for (const a of [0.3, 0.5, 1, 1.5, 1.7]) spots.push([S.well.x + Math.cos(a * Math.PI) * ring, S.z + Math.sin(a * Math.PI) * ring]);
  spots.forEach(([x, z], k) => {
    dress(tall[k % 2], x, z, S.floor, k * 0.5, 1, 1.15);
    world.lightSpots.push({ x, y: WATER_SURFACE + (k % 2 ? 4.2 : 3.4), z, color: VIOLET });
  });
  // At the head of the stair, on the beach: two shorter pylons and two cold braziers, so it is found from the shore.
  const low = buildWardPylon(5.5, 3);
  const fire = buildColdBrazier(1);
  for (const side of [-1, 1]) {
    const z = S.z + side * (S.half + 1.3);
    dress(low, S.topX + 0.8, z, world.heightAt(S.topX + 0.8, z), side * 0.4, 1, 0.9);
    dress(fire, S.topX + 4.2, z, world.heightAt(S.topX + 4.2, z), 0, 1.3, 0.6);
    world.lightSpots.push({ x: S.topX + 0.8, y: S.top + 6, z, color: VIOLET });
    world.lightSpots.push({ x: S.topX + 4.2, y: S.top + 2.8, z, color: COLD });
  }
  world.lightSpots.push({ x: g.x + 2.4, y: (site?.y ?? S.floor) + 2.4, z: g.z, color: 0xffc870 });
  world.lightSpots.push({ x: S.well.x + 3, y: S.floor + 3, z: S.z, color: 0x7a5aff });
}
