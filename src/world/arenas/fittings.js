import * as THREE from 'three';
import { toonMaterial } from '../../engine/materials.js';
import { ARENA_CENTRE } from '../../data/arenas.js';
import { Joiner, pieces, SKIN } from '../joinery.js';
import { awning, gateFront } from './gates.js';
import { sheet } from './paint.js';
import { BANNER, DECK, deckAt, lordCloth, PASSAGE, passageAt, teamCloth, WALL, wallAt } from './walls.js';

/**
 * What is hung, set and carved on the stands (src/world/arenas/shell.js): the carved face of the wall round the sand,
 * the teams' banners, the fronts of their gates, the awnings over the lords' seats. Every place is given in its bay's
 * own metres: x along the wall, y up from the sand, z out from the wall's face, so the fight is at -z.
 */

export const TEAM_LIGHT = [0xff5a48, 0x4aa0ff];
const Y = new THREE.Vector3(0, 1, 0);

/** Many of one flat or carved thing, at `spots` of { at: bay, x, y, z, s: scale, turn }. */
function many(geo, mat, spots, name) {
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  spots.forEach(({ at, x = 0, y = 0, z = 0, s = 1, turn = 0 }, k) => {
    const [sin, cos] = [Math.sin(at.a), Math.cos(at.a)];
    mesh.setMatrixAt(k, m.compose(new THREE.Vector3(at.x + x * cos + z * sin, ARENA_CENTRE.y + y, at.z - x * sin + z * cos), q.setFromAxisAngle(Y, at.a + turn), new THREE.Vector3(s, s, s)));
  });
  mesh.name = name;
  mesh.computeBoundingSphere();
  return mesh;
}

/** The part of the wall's face from x0 to x1, with its own part of the picture. */
function strip(x0, x1) {
  const geo = new THREE.PlaneGeometry(x1 - x0, WALL.h).translate((x0 + x1) / 2, WALL.foot + WALL.h / 2, 0);
  const { position, uv } = geo.attributes;
  for (let k = 0; k < uv.count; k++) uv.setX(k, position.getX(k) / WALL.w + 0.5);
  return geo;
}

/** What a banner hangs from: a turned pole with a point at each end, and the rings it is laced by. */
function rod() {
  const K = new Joiner(61);
  const half = BANNER.w / 2;
  K.of(SKIN.BRASS);
  for (const s of [-1, 1]) K.turn([0, 0, 0], 'x', [[0.036, 0], [0.036, s * (half + 0.02)], [0.062, s * (half + 0.03)], [0.062, s * (half + 0.07)], [0.034, s * (half + 0.085)], [0.072, s * (half + 0.15)], [0.05, s * (half + 0.2)], [0.004, s * (half + 0.32)]], { sides: 9, stuff: SKIN.BRASS, color: 0xd8a53c });
  for (let k = 0; k < 7; k++) K.turn([-half + 0.12 + (k * (BANNER.w - 0.24)) / 6, 0, 0], 'x', [[0.05, -0.022], [0.058, 0], [0.05, 0.022]], { sides: 8, stuff: SKIN.BRASS, color: 0xf0cc68 });
  return pieces(K)[0].geo;
}

/** Cloth that stirs: still at the rod, most at the foot, every banner in its own time. */
function stirring(mat, time) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uClothTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uClothTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
{ float ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3; float low = clamp(-position.y / ${BANNER.h.toFixed(2)}, 0.0, 1.0);
  transformed.z += (sin(uClothTime * 1.3 + ph - position.y * 1.6 + position.x * 0.9) * 0.05 + sin(uClothTime * 0.43 + ph * 2.0) * 0.04 + 0.04) * low * low;
  transformed.x += sin(uClothTime * 0.8 + ph) * 0.03 * low; }
#endif`);
  };
  mat.customProgramCacheKey = () => 'coliseum-cloth';
  return mat;
}

export function buildFittings(id, T, BAYS, bayAt, group, mats, time, cut = null) {
  const trim = (m) => (cut ? cut.trim(m) : m);
  // Cloth goes whole when the wall it hangs on is cut away: half a banner is only a rag.
  const whole = (m) => cut?.vanish(m, 'instanceMatrix[3].xyz') || m;
  const add = (mesh, receive = true) => { mesh.receiveShadow = receive; group.add(mesh); return mesh; };
  const bays = BAYS.map((kind, k) => ({ kind, at: bayAt(k) }));

  // The face of the wall, the same length of it in every bay: it was cut by one workshop, and it meets at the piers.
  const face = trim(toonMaterial(sheet(WALL.w, WALL.h, wallAt(id))));
  add(many(strip(-WALL.w / 2, WALL.w / 2), face, bays.filter(({ kind }) => !kind.startsWith('gate')).map(({ at }) => ({ at, z: -0.02, turn: Math.PI })), 'coliseum-wall'));
  for (const s of [-1, 1]) add(many(strip(s < 0 ? -WALL.w / 2 : 3.4, s < 0 ? -3.4 : WALL.w / 2), face, bays.filter(({ kind }) => kind.startsWith('gate')).map(({ at }) => ({ at, z: -0.02, turn: Math.PI })), 'coliseum-wall'));

  const way = trim(toonMaterial(sheet(PASSAGE.w, PASSAGE.h, passageAt(T.deck[0], T.fireHex))));
  add(many(new THREE.PlaneGeometry(PASSAGE.w, PASSAGE.h).translate(0, PASSAGE.h / 2, 0), way, bays.filter(({ kind }) => kind.startsWith('gate')).map(({ at }) => ({ at, z: 0.96, turn: Math.PI })), 'coliseum-passage'));

  const cloth = new THREE.PlaneGeometry(BANNER.w, BANNER.h, 6, 8).translate(0, -BANNER.h / 2, 0);
  const rods = [];
  const hung = (colour, spots) => {
    if (!spots.length) return;
    const mat = whole(stirring(toonMaterial({ ...sheet(BANNER.w, BANNER.h, colour, BANNER.per), alphaTest: 0.5, side: THREE.DoubleSide }), time));
    add(many(cloth, mat, spots.map((s) => ({ ...s, turn: Math.PI })), 'coliseum-banner')).castShadow = true;
    rods.push(...spots);
  };
  for (const team of [0, 1]) hung(teamCloth(team, [0xa92a22, 0x2456ae][team]), bays.flatMap(({ kind, at }) => (
    kind === `cloth${team}` ? [-3.1, 0, 3.1].map((x) => ({ at, x, y: 3.42, z: -0.36 }))
      : kind === `gate${team}` ? [-2.88, 2.88].map((x) => ({ at, x, y: 5.3, z: -0.62, s: 0.62 })) : [])));
  hung(lordCloth(T.cloth), bays.filter(({ kind }) => kind === 'box').map(({ at }) => ({ at, y: 3.2, z: -0.62, s: 0.98 })));
  add(many(rod(), whole(toonMaterial({ vertexColors: true })), rods, 'coliseum-rod'));

  // Each gate its own front, its eyes in its team's light, and a deck to look down on.
  const carved = (parts, spots, name) => { for (const p of parts) add(many(p.geo, mats[p.kind] || mats.solid, spots, name), p.kind === 'solid').castShadow = p.kind === 'solid'; };
  for (const { kind, at } of bays.filter((b) => b.kind.startsWith('gate'))) {
    const team = Number(kind.at(-1));
    carved(gateFront(id, TEAM_LIGHT[team]).parts(), [{ at }], 'coliseum-gate');
    const [stone, joint] = T.deck;
    add(many(new THREE.PlaneGeometry(DECK.w, DECK.h).rotateX(-Math.PI / 2), trim(toonMaterial(sheet(DECK.w, DECK.h, deckAt(stone, joint, [0xa92a22, 0x2456ae][team])))), [{ at, y: 5.77, z: 0.96, turn: Math.PI }], 'coliseum-deck'));
  }
  carved(awning(T.cloth).parts(), bays.filter(({ kind }) => kind === 'box').map(({ at }) => ({ at, y: 6.6, z: 1.6 })), 'coliseum-awning');
}
