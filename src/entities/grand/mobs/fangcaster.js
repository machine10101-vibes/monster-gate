import { Matrix4, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon } from '../../beastMoves.js';
import { clock } from '../../elfRig.js';
import { dropHeld } from '../../fighterMoves.js';
import { handTo, placed, wayOf } from '../../handTo.js';
import { buildMan, drift, stance, swing } from '../../man.js';
import { BASKET, CHARMER_BONES, CHARMER_U, MOUTH, PIPE, SNAKE, fangcasterForm } from '../fangcasterForm.js';

/**
 * How a Dustviper Charmer goes about it (his body, and hers, are src/entities/grand/fangcasterForm.js). He plays, and sways to it, and the viper
 * in the basket on his back sways to him. It is she who does it: she rears up over his shoulder as the pipe goes up, and spits where it points.
 *
 * She spits over his shoulder; he bows, and she goes out over the top of him; or he spares her, and blows one down the reeds himself. Left alone he
 * plays to her for his own pleasure, scratches her under the chin, and holds the gourd to his ear to hear what is wrong with it.
 *
 * His pipe is not in either hand: both are put to it. `rx`, `ry`, `rz` of a stance are where the middle of it is, in tens of units from his
 * waist; `re` how far it is at his mouth instead; `rb` how far down it points and `ra` how far round; `lw` how far his left hand is on it.
 */
const { max, min, sin, cos } = Math;
const U = CHARMER_U;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const blend = (k, a, b) => { const o = {}; for (const q in b) o[q] = lerp(a[q] ?? 0, b[q], k); return o; };

const CALM = stance({ lean: 0.02, twist: 0.05, crouch: 0.01, rx: 0.1, ry: 0.7, rz: 1.1, re: 1, rb: 0.72, ra: 0.1, lx: 0, ly: 0, lz: 0.2, hx: 0.1, x0: -0.02, x1: 0.02 });
const UP = stance({ lean: 0.08, twist: 0.12, turn: 0.06, crouch: 0.03, rb: 0.34, ra: 0.06, hx: 0.02, z0: 0.14, z1: -0.14 }, CALM);
const THROW = { swing: 0.18, late: 0.02, past: 0.1, hold: 0.28, back: 0.55 };

/** How she lies, joint by joint: over on to his shoulder, forward, by each in turn, and her head last. */
const LIES = { x: [0, 0, 0.16, 0.46, 0.62, 0.46], z: [0.6, 0.16, -0.36, -0.32, -0.08, 0] };
const REARS = { x: [-0.2, -0.16, -0.06, 0.2, 0.9, 1], z: [0.42, -0.06, -0.24, -0.12, 0, 0] };
const SPITS = { x: [0.28, 0.4, 0.42, 0.26, 0.04, 0], z: [0.7, 0.16, -0.34, -0.32, -0.1, 0] };
/** Over his head when he bows: he is most of the way down himself. */
const OVER = { x: [-0.24, 0, 0.34, 0.46, 0.2, 0], z: [0.14, -0.1, -0.02, 0, 0, 0] };
const DOWN = { x: [-0.5, 1.4, 1.5, 1.4, 1.1, 0.5], z: [0, 0, 0, 0, 0, 0] };

/* ------------------------------ what he gets up to, by how far into it he is, 0 to 1 ------------------------------ */

const plays = within(0.06, 0.18, 0.8, 0.94);
const pets = within(0.1, 0.24, 0.72, 0.88);
const hearsIt = within(0.08, 0.2, 0.44, 0.54);
const looksIn = within(0.48, 0.58, 0.78, 0.92);
const SHAKES = (u) => sin(u * 150) * within(0.24, 0.27, 0.36, 0.4)(u);

export const CHARMER_KIND = {
  calm: CALM, up: UP, shots: ['charms', 'bows', 'pipes'],
  run: { lean: 0.2, crouch: 0.03, hx: 0 },
  habits: [
    ({ into: u }) => { const k = plays(u); const a = sin(u * 30); return { ...blend(k, CALM, { lean: -0.1, rb: 0.1, hx: -0.16 }), side: 0.07 * k * a, roll: 0.1 * k * a, ra: lerp(CALM.ra, 0.5 * a, k), hy: 0.34 * k * a, twist: 0.05 - 0.2 * k * a }; },
    ({ into: u }) => { const k = pets(u); return { ...blend(k, CALM, { rx: 0.62, ry: 0.42, rz: 0.92, re: 0, rb: 0.5, ra: -0.5, lw: 1, hx: -0.12, hy: -0.62, hz: -0.14, twist: 0.02 }) }; },
    ({ into: u }) => {
      const [h, l] = [hearsIt(u), looksIn(u)];
      const k = max(h, l);
      const j = l / (h + l || 1);
      return blend(k, CALM, { rx: lerp(0.86, 0.3, j), ry: lerp(1.56, 1.34, j) + 0.05 * SHAKES(u), rz: lerp(0.62, 1.4, j), re: 0, rb: lerp(-0.5, 0.05, j) + 0.12 * SHAKES(u), ra: lerp(0.5, 3.0, j), hx: lerp(0.1, 0.12, j), hy: lerp(0.5, 0.02, j), hz: lerp(0.3, 0, j), lean: 0.04 });
    },
  ],
  blows: {
    // Up, and she goes up with it; down at you, and so does she.
    charms: [
      stance({ lean: -0.18, twist: -0.2, turn: -0.08, crouch: 0, rb: -0.62, ra: 0.3, hx: -0.34, z0: 0.24, z1: -0.24 }, UP),
      stance({ lean: 0.24, twist: 0.2, turn: 0.1, crouch: 0.08, rb: 0.42, ra: 0, hx: 0.08, z0: 0.4, z1: -0.32 }, UP), THROW,
    ],
    // His arms spread, and a bow, as if it had been a performance.
    bows: [
      stance({ lean: -0.12, twist: 0.1, crouch: 0.02, rx: 1.2, ry: 1.1, rz: 0.9, re: 0, rb: -0.7, ra: 1, lw: 1, lx: -0.9, lz: 1.2, hx: -0.2, z0: 0.1, z1: -0.2 }, UP),
      stance({ lean: 0.92, twist: 0.05, crouch: 0.12, fwd: -0.1, rx: 1.35, ry: 0.5, rz: 0.2, re: 0, rb: 0.2, ra: 1.3, lw: 1, hx: 0.1, z0: 0.3, z1: -0.3 }, UP), { ...THROW, hold: 0.36 },
    ],
    // A breath, and level.
    pipes: [
      stance({ lean: -0.22, twist: 0.3, turn: 0.1, crouch: 0.02, rx: 0.4, ry: 0.98, rz: 1.24, re: 0, rb: -0.3, ra: 0.4, hx: -0.24, z0: 0.3, z1: -0.24 }, UP),
      stance({ lean: 0.34, twist: 0, turn: 0, crouch: 0.12, re: 1, rb: -0.24, ra: 0, hx: 0.02, z0: 0.46, z1: -0.36 }, UP), { ...THROW, swing: 0.2 },
    ],
  },
  stagger: stance({ lean: -0.2, twist: 0.3, crouch: 0.08, rx: 0.5, ry: 0.4, rz: 1.1, re: 0, rb: 0.5, ra: 0.7, z0: 0.14, z1: -0.3, hx: 0.2, hy: 0.4, hz: 0.2 }, CALM),
  beat: { breaths: 0.6, every: 7.6, slouch: 0.02 },
  each(m, dt, C, s, wind, blow) {
    const { parts: p } = m.model;
    const t = clock(m);
    const u = C.into ?? 0;
    const own = CHARMER_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
    const sway = sin(t * 1.35) * (s == null ? 1 : 0.2);
    p.body.rotation.z += 0.055 * sway;
    p.head.rotation.z -= 0.07 * sway;
    const coil = s == null ? 0 : s < 0 ? smooth(ramp(-wind, -0.16, s)) : 0;
    const hit = s == null ? 0 : ramp(-0.1, 0, s) * (1 - ramp(0.3, 0.75, s));
    pipes(m);
    // She sways the other way from him, higher when there is somebody to look at.
    const wake = 0.34 * (m.man?.up || 0) + 0.7 * own[0] * plays(u);
    const lets = blow === 'bows' ? OVER : SPITS;
    const to = (n) => (i) => {
      let v = lerp(LIES[n][i], REARS[n][i], clamp(wake + (blow === 'pipes' ? 0 : coil), 0, 1));
      if (blow === 'pipes') v = lerp(v, DOWN[n][i], max(coil, hit)); else v = lerp(v, lets[n][i], hit);
      return v + (n === 'z' ? 0.13 : 0.05) * sin(t * (n === 'z' ? 1.35 : 2.1) - i * 0.55 + 2.6) * (1 - 0.8 * max(coil, hit)) * (1 + own[0]);
    };
    const pet = own[1] * pets(u);
    snakes(m, dt, to('x'), to('z'), { quick: hit || coil ? 26 : 7, down: blow === 'pipes' ? max(coil, hit) : 0.75 * clamp(C.hk || 0, 0, 1), gape: blow === 'pipes' ? 0 : max(coil * 0.75, hit) });
    if (pet > 0.002) { placed(m, p.viper, _t, 0, 0.6 * U, (1.9 + 0.5 * sin(u * 70)) * U); handTo(m, 'L', _t, smooth(pet), 0.7, 0); }
    // Where it leaves: her mouth, or the end of the reeds.
    if (blow === 'pipes' && s != null) placed(m, p.pipe, p.gun.position, 0, (PIPE.end + 1.2) * U, 0); else placed(m, p.viper, p.gun.position, 0, (SNAKE.spits + 0.4) * U, 0.6 * U);
    const [fb, lr] = drift(m, C, t);
    for (const k of ['L', 'R']) {
      // His sleeves hang down from wherever his arms are.
      const e = p[`elbow${k}`];
      wayOf(m, e, _w, 0, -1, 0);
      const level = clamp(1 - max(0, -_w.y), 0, 1);
      swing(m, `sleeve${k}`, p[`sleeve${k}`], dt, { x: 0.62 * level + fb * 0.5, z: lr * 0.8, stiff: 46, damp: 5 });
    }
  },
  fall: { way: 1, knees: 0.5, down: 1.05, gone: 2.6, drop: null },
  fallen: (m, dt, u, D) => ends(m, dt, u, D),
};

const _t = new Vector3();
const _w = new Vector3();
const _x = new Vector3();
const _z = new Vector3();
const _dir = new Vector3();
const _b = new Matrix4();
/** The pipe where his stance says, and both hands to it. */
function pipes(m) {
  const { pipe, body, head } = m.model.parts;
  const sp = m.fighting.sp;
  const near = clamp(sp.re, 0, 1);
  wayOf(m, body, _dir, sin(sp.ra) * cos(sp.rb), -sin(sp.rb), cos(sp.ra) * cos(sp.rb));
  placed(m, head, _t, MOUTH[0] * U, MOUTH[1] * U, MOUTH[2] * U).addScaledVector(_dir, -PIPE.mouth * U);
  placed(m, body, _w, sp.rx * 10 * U, sp.ry * 10 * U, sp.rz * 10 * U);
  pipe.position.copy(_w).lerp(_t, smooth(near));
  _x.set(_dir.z, 0, -_dir.x).normalize();
  _z.crossVectors(_x, _dir);
  pipe.quaternion.setFromRotationMatrix(_b.makeBasis(_x, _dir, _z));
  const free = clamp(sp.lw || 0, 0, 1);
  handTo(m, 'R', placed(m, pipe, _t, 0.3 * U, PIPE.right * U, 0), 1, 0.55, 0);
  handTo(m, 'L', placed(m, pipe, _t, -0.3 * U, PIPE.left * U, 0), smooth(1 - free), 0.55, 0);
}
/** Her joints, eased to where they are going; `down`: how far she has gone back into the basket. */
function snakes(m, dt, x, z, { quick, down, gape }) {
  const { coils, viper, viperjaw } = m.model.parts;
  const S = (m.coils ||= { x: LIES.x.slice(), z: LIES.z.slice(), down: 0, gape: 0 });
  S.down = lerp(S.down, down, soon(dt, 14));
  S.gape = lerp(S.gape, gape, soon(dt, 20));
  [...coils, viper].forEach((o, i) => {
    const k = soon(dt, max(5, quick - i * 0.8));
    S.x[i] = lerp(S.x[i], x(i), k);
    S.z[i] = lerp(S.z[i], z(i), k);
    o.rotation.set(S.x[i], 0, S.z[i]);
  });
  coils[0].position.y = (SNAKE.at[1] - 8.6 * smooth(S.down)) * U;
  coils[0].scale.setScalar(1 - 0.5 * smooth(S.down));
  viperjaw.rotation.x = 0.06 + 0.85 * S.gape;
}
/** Down on his face. She comes up out of the basket to see what the matter is, looks one way and the other, and goes back in. */
function ends(m, dt, u, { over = 0 }) {
  const { parts: p } = m.model;
  dropHeld(m, p.pipe, dt, u, { from: 0.16, to: [0.72, 1.0], turn: 0.8, weapon: { roll: 'y', tips: TIPS }, as: 'letGo' });
  const looks = sin(ramp(1.1, 2, u) * Math.PI * 2);
  const up = ramp(0.75, 1.05, u) * (1 - ramp(2, 2.35, u));
  const rise = [-0.3, -0.5, -0.5, -0.1, 0.5, 0.6];
  snakes(m, dt, (i) => lerp(LIES.x[i] * (1 - over), rise[i], up), (i) => lerp(LIES.z[i] * 0.4, (i > 1 ? 0.34 : 0.05) * looks, up), { quick: 12, down: u < 0.75 ? 0.6 * ramp(0.1, 0.4, u) : 1 - up, gape: 0.2 * up });
  for (const k of ['L', 'R']) swing(m, `sleeve${k}`, p[`sleeve${k}`], dt, { x: 0, z: 0, stiff: 46, damp: 6 });
}
const TIPS = [[-1.8, PIPE.mouth, 0], [1.8, PIPE.end, 1.6], [-1.8, PIPE.end, -1.6], [0, -2, 2.6], [0, -2, -2.6], [2.6, -2, 0], [-2.6, -2, 0]].map((v) => new Vector3(...v).multiplyScalar(U));

const LOOK = {
  unit: U, bones: CHARMER_BONES, burns: true, fists: true, kind: CHARMER_KIND, skirts: 'skirts', skirtTop: -1,
  hem: { stiff: 42, damp: 5.5, wide: 0.24, long: true }, gait: { stride: 0.72, lift: 0.05, swing: 0.2 },
  extra(p, hang) {
    const root = p.hip.parent;
    for (const k of ['L', 'R']) p[`sleeve${k}`] = hang(p[`elbow${k}`], [0, 0.4, 0], 'sleeve');
    p.pipe = hang(root, [0, 40, 12], 'pipe');
    p.basket = hang(p.body, BASKET.at, 'basket');
    p.basket.rotation.x = -0.1;
    p.coils = [];
    SNAKE.long.forEach((_, i) => p.coils.push(hang(i ? p.coils[i - 1] : p.basket, i ? [0, SNAKE.long[i - 1], 0] : SNAKE.at, `coil${i}`)));
    p.viper = hang(p.coils[p.coils.length - 1], [0, SNAKE.long[SNAKE.long.length - 1], 0], 'viper');
    p.viperjaw = hang(p.viper, [0, 0.2, 0.4], 'viperjaw');
    p.gun = hang(root, [0, 50, 10], null);
    p.gun.userData.muzzle = [0, 0, 0];
  },
};
export function buildFangcaster() {
  const model = buildMan(fangcasterForm(), LOOK);
  model.fire.toneMapped = false;
  // For a picture of him as he is built: at his pipe.
  const still = { model, obj: model.root, t: 0, phase: 0, avx: 0, avz: 0, yaw: 0, fighting: { sp: CALM, sag: { x: 0 } } };
  for (let i = 0; i < 30; i++) CHARMER_KIND.each(still, 0.1, { into: 0, hk: 0, pace: 0, a: 0 }, null, 0.5, null);
  return model;
}
