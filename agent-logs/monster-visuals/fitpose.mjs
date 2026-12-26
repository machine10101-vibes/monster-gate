/**
 * Finds the arm's numbers for a two-handed stance: node agent-logs/monster-visuals/fitpose.mjs FILE BUILD KIND < stances
 * Each line of stdin is one stance as JSON: {"expr":"blows.smash[0]","fist":[x,y,z],"way":[x,y,z],"face":[x,y,z],"out":n}, where the
 * right fist, the haft, the hammer's face and the back of a gun's barrel should be, in metres from between his feet. It searches rx ry rz re rb ra (and rr)
 * so that they are, the left hand is on the haft and neither arm goes through his trunk (TRUNK: its half width and depth).
 */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
const N = new URL('../../src/entities', import.meta.url).href;
const [file, build, kind] = process.argv.slice(2);
const M = await import(`${N}/${file}`); const { poseFighter } = await import(`${N}/fighterMoves.js`);
const K = M[kind]; const model = M[build](); const F = model.fighter; const v = new THREE.Vector3(); const u = new THREE.Vector3();
const at = (T) => { const m = { model, t: 0, phase: 0, state: 'stand', baseScale: 1, avx: 0, avz: 0, yaw: 0 }; for (let i = 0; i < 3; i++) poseFighter(m, 1, T, { t: 0, rate: 60 }); model.root.updateMatrixWorld(true);
  const w = F.weapon.node; const fist = w.getWorldPosition(new THREE.Vector3()); const way = new THREE.Vector3(0, 1, 0).transformDirection(w.matrixWorld); const q = F.weapon.node.worldToLocal(F.handL.getWorldPosition(v)); const el = model.parts.elbowR.getWorldPosition(new THREE.Vector3());
  // How deep his hands and the middles of his forearms are in his trunk: an oval column in the body's own space.
  let deep = 0; const [bx, bz] = (process.env.TRUNK || '0.4,0.36').split(',').map(Number); const U = +(process.env.UNIT || 0.044);
  for (const q of ['L', 'R']) { const e = model.parts[`elbow${q}`].getWorldPosition(new THREE.Vector3()); const h = q === 'L' ? F.handL.getWorldPosition(new THREE.Vector3()) : fist.clone();
    for (const [k, r] of [[1, 0.06], [0.75, 0.07], [0.5, 0.07]]) { const c = model.parts.body.worldToLocal(e.clone().lerp(h, k)); if (c.y < -6 * U || c.y > 13 * U) continue; const d = Math.hypot(c.x / (bx + r), (c.z - 0.01) / (bz + r)); if (d < 1) deep += (1 - d) ** 2 * (q === 'L' ? 1 : 0.6); } }
  const face = new THREE.Vector3(0, 0, 1).transformDirection(w.matrixWorld); return { face, deep, fist, way, off: Math.hypot(q.x, q.z), along: q.y, el }; };
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
for (const line of readFileSync(0, 'utf8').trim().split('\n')) {
  const J = JSON.parse(line); const base = { rr: 0, ry: 0, ra: 0, ...eval(`(({K}) => K.${J.expr})`)({ K }) }; const start = base; if (J.out != null) F.weapon.out = J.out; const keys = J.keys || ['rx', 'ry', 'rz', 're', 'rb', 'ra', ...(J.face || J.top ? ['rr'] : [])];
  const lim = { rx: [-3, 0.8], ry: [-1.4, 0.9], rz: [-0.5, 1.2], re: [-2.1, -0.12], rb: [-3.2, 2], ra: [-1.4, 1.4], rr: [-3.14, 3.14], twist: [-1, 1.1] };
  const cost = (T) => { const a = at(T); let c = 0; if (J.fist) c += a.fist.distanceToSquared(u.fromArray(J.fist)) * 14; if (J.way) c += a.way.distanceToSquared(u.fromArray(J.way).normalize()) * 4; c += Math.max(0, a.off - (J.off ?? 0.075)) ** 2 * 260; c += a.deep * 5; if (J.top) c += (1 + a.face.dot(u.fromArray(J.top).normalize())) * 1.2; if (J.face) c += (1 - Math.abs(a.face.dot(u.fromArray(J.face).normalize()))) * 0.5; for (const k of keys) c += (T[k] - start[k]) ** 2 * 0.012; return c; };
  let best = base; let bc = cost(base); let step = 0.7;
  for (let i = 0; i < 1500; i++) { const T = { ...best }; for (const k of keys) if (rnd() < 0.6) T[k] = Math.min(lim[k][1], Math.max(lim[k][0], T[k] + (rnd() + rnd() - 1) * step * (rnd() < 0.3 ? 2 : 1))); const c = cost(T); if (c < bc) { bc = c; best = T; } if (i % 100 === 99) step *= 0.75; }
  const a = at(best); const f = (x) => x.toArray().map((n) => n.toFixed(2)).join(','); console.log(J.expr, bc.toFixed(3), `fist ${f(a.fist)} way ${f(a.way)} off ${a.off.toFixed(3)} deep ${a.deep.toFixed(3)} at ${a.along.toFixed(2)} elbow ${f(a.el)}`); console.log('   ', keys.map((k) => `${k}: ${+best[k].toFixed(2)}`).join(', '));
}
