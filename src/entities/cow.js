import * as THREE from 'three';
import { COW_FORM as F, cowForm } from './cowForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { carriage, clamp, ease, falling, glance, lerp, ramp, soon, spring } from './beastMoves.js';
import { monsterEvents, ownPhase } from './monsterDice.js';

/**
 * The farm cow: how her pieces (src/entities/cowForm.js) hang together, and how she goes. Most of the day her head is
 * down in the grass, tearing and chewing; then it comes up and she stands with her jaw going round, looks about, lows,
 * swats a fly off her flank with her nose or stamps one off her belly. She ambles on four beats, and bolts in a heavy
 * rocking gallop with her tail up, her bell flying and a buck to start with.
 */
const U = 0.05;
const { sin, cos, max, min, PI, floor, abs } = Math;

export function buildCow(coat = 'pied') {
  const form = cowForm(coat);
  const { mat, joint } = hangForm(form, U);
  const root = new THREE.Group();
  const body = joint(root, F.chest, 'chest');
  const rump = joint(body, F.rump, 'rump');
  const neck = joint(body, F.neck, 'neck');
  const nape = joint(neck, F.nape, 'nape');
  const head = joint(nape, F.head, 'head');
  const jaw = joint(head, F.jaw, 'jaw');
  head.scale.setScalar(1.14);
  const bell = joint(nape, F.bell, 'bell');
  const at = ([x, y, z], side) => [x * side, y, z];
  const ears = [1, -1].map((side) => joint(head, at(F.ear, side), side > 0 ? 'earL' : 'earR'));
  const fore = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(body, at(F.fore, side), `upper${s}`);
    const knee = joint(hip, [0, -F.upper, 0], `shin${s}`);
    const foot = joint(knee, [0, -F.shin, 0], `hoof${s}`);
    return { hip, knee, foot, bend: 1, sole: F.sole * U, toe: 1.7 * U, heel: 0.9 * U };
  });
  const hind = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const hip = joint(rump, at(F.thigh, side), `thigh${s}`);
    const knee = joint(hip, [0, -F.shank, 0], `gaskin${s}`);
    const foot = joint(knee, [0, -F.hock, 0], `cannon${s}`);
    const toes = joint(foot, F.toes, `hoof${s}`);
    return { hip, knee, foot, toes, bend: 1, sole: (F.sole - F.toes[1]) * U, toe: F.toes[2] * U, heel: 0 };
  });
  const tail = [joint(rump, F.tail, 'tailA')];
  tail.push(joint(tail[0], [0, -F.tails[0], 0], 'tailB'));
  const legs = [...fore, ...hind];
  const model = { root, body, mat, coat: null, parts: { body, rump, neck, nape, head, jaw, bell, ears, tail, legs: legs.map((l) => l.hip) } };
  model.coat = coat;
  giveFeet(model, { legs, lift: 0.13, soft: 0.004, stride: 0.7, heels: false, busy: /^$/ });
  const rest = [[0.8, F.chest[2] + F.fore[2] + 0.5, F.sole], [0.86, F.chest[2] + F.rump[2] + F.thigh[2] - 2.6, F.sole - F.toes[1]]];
  model.walk.legs.forEach((L, i) => {
    const [x, z, y] = rest[i >> 1];
    L.rest.set(L.rest.x * x, y * U, z * U);
    poseFoot(model, i);
  });
  // As she is seen in the codex: her tail hung, her head up and level.
  neck.rotation.x = 0.1;
  head.rotation.x = 0.32;
  return model;
}

/** Puts another coat on a cow already standing. The pieces are shared by every cow of that coat. */
export function dressCow(model, coat) {
  if (model.coat === coat) return;
  const { geos } = cowForm(coat);
  model.root.traverse((g) => {
    const solid = geos[g.name]?.solid;
    const mesh = solid && g.children.find((o) => o.isMesh && o.material === model.mat);
    if (mesh) mesh.geometry = solid;
  });
  model.coat = coat;
}

/** Her pose this frame. Returns how far her whole body is off the ground. */
export function poseCow(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, walk: W } = m.model;
  const ph = ownPhase(m);
  const B = (m.kine ||= { down: 0, bell: { x: 0, v: 0 }, side: { x: 0, v: 0 }, lift: { x: 0, v: 0 }, wag: { x: 0, v: 0 }, ran: 9, swat: 0, low: 0, stamp: 0 });
  const st = m.state === 'chase' ? 'flee' : m.state || 'idle';
  const C = carriage(m, dt, { t, look: st === 'flee' ? 0 : look, breaths: 1.5, every: 4.2 });
  const { pace, run, gallop, a } = C;
  const fleeing = st === 'flee';
  B.ran = fleeing ? (B.was === 'flee' ? B.ran + dt : 0) : 9;
  B.was = st;

  /* Grazing: her head goes down and stays there, tearing a mouthful, chewing it, and moving on to the next. */
  const grazing = st === 'graze' && pace < 0.4;
  B.down += ((grazing ? 1 : 0) - B.down) * soon(dt, grazing ? 2.6 : 3.4);
  const down = ramp(0, 1, B.down);
  const bite = t * 1.15 + ph;
  const tear = down * ramp(0.62, 0.72, bite % 1) * (1 - ramp(0.74, 0.92, bite % 1));
  const reach = down * sin(floor(bite) * 2.4 + ph) * 0.24;

  /* Standing about: a fly on her flank, a fly on her belly, a long low call. */
  const G = glance(m, t + 20, 7);
  const idle = st === 'idle' && !grazing ? C.still * (1 - down) : 0;
  const turn = (want, x, k) => x + (want - x) * soon(dt, k);
  const over = ramp(0.04, 0.16, G.into) * (1 - ramp(0.36, 0.48, G.into));
  B.swat = turn(idle * (G.what < 0.3 ? 1 : 0) * over, B.swat, 8);
  B.low = turn(idle * (G.what > 0.72 ? 1 : 0) * over, B.low, 7);
  const kick = max(idle, down) * (G.what > 0.42 && G.what < 0.6 ? 1 : 0) * ramp(0.1, 0.14, G.into) * (1 - ramp(0.2, 0.25, G.into));
  const flank = G.yaw > 0 ? 1 : -1;

  /* Her body: heavy, and hardly bending. Off she goes with a buck: her quarters fly up and she kicks out behind. */
  const buck = fleeing && B.ran < 0.62 ? sin(clamp(B.ran / 0.62, 0, 1) * PI) : 0;
  const b = p.body;
  const pitch = C.pitch * 0.75 + 0.05 * down + 0.2 * buck - hk * 0.05;
  const hop = buck * 0.16;
  b.position.y += (F.chest[1] * U + C.rise * 0.9 - 0.02 * down + (9 * sin(0.2 * buck)) * U - b.position.y) * soon(dt, 30);
  b.position.z += (F.chest[2] * U + 0.05 * down - b.position.z) * soon(dt, 14);
  ease(b, pitch, C.yaw0 * 0.8, C.roll * 0.9 + kick * 0.03 * flank, soon(dt, 24));
  const sigh = C.breath * (0.009 + 0.016 * C.tired) + B.low * 0.02;
  b.scale.set(1 + sigh, 1 + sigh * 0.6, 1);
  ease(p.rump, -0.2 * C.spine, -C.yaw0 * 1.5 + B.swat * flank * 0.05, -C.roll * 1.7, soon(dt, 22));

  /* Her feet: planted; one foreleg set ahead of the other to reach the grass; one that stamps or kicks at a fly. */
  const ahead = [0.24, -0.14];
  W.legs.forEach((L, i) => {
    if (i < 2) poseFoot(m.model, i, 0, 0, ahead[i] * down);
    else {
      // Brought up under her belly and stamped down; thrown out behind her as she bucks.
      const stamp = kick * (i === (flank > 0 ? 2 : 3) ? 1 : 0);
      const fling = ramp(0.25, 0.8, buck);
      poseFoot(m.model, i, 0, 0, 0);
      L.hip.rotation.x += 0.75 * fling - 0.42 * stamp;
      L.knee.rotation.x += 0.62 * stamp - 0.35 * fling + 0.6 * sin(PI * min(1, fling));
      L.foot.rotation.x += 0.35 * fling * fling;
      L.held = max(stamp, ramp(0, 0.3, fling));
    }
  });

  /* Head and neck, each length of her neck taking its share of the way down. */
  const amble = sin(2 * a + 0.9) * 0.055 * pace * (1 - gallop);
  const nose = pitch;
  const carry = 0.1 + amble - 0.1 * run - 0.12 * C.high * idle - hk * 0.34 - B.low * 0.3;
  const k = soon(dt, hk > 0.1 ? 26 : 9);
  const yaw = C.yaw * (1 - down) * (1 - B.swat);
  ease(p.neck, carry + 0.79 * down - tear * 0.07 - nose * 0.5, yaw * 0.3 + reach * 0.7 + B.swat * flank * 0.62, 0, k);
  ease(p.nape, 0.02 + 0.84 * down - tear * 0.08 - nose * 0.3 + amble * 0.5, yaw * 0.35 + reach * 0.4 + B.swat * flank * 0.72, C.tilt * 0.4 + tear * 0.05, k);
  const toss = B.swat * sin(t * 13) * 0.16;
  ease(p.head, 0.42 - 0.36 * down - tear * 0.2 - carry * 0.5 + C.nod * 0.3 + 0.1 * run - B.low * 0.34 + hk * 0.3, yaw * 0.35 + B.swat * flank * 0.5 + toss, C.tilt * 0.6 - C.roll * 0.5 + toss * 0.6, soon(dt, 14));
  // The jaw of a cow goes round, not up and down.
  const cud = grazing ? (bite % 1 < 0.6 ? 1 : 0.2) : pace < 0.5 && !fleeing && B.low < 0.2 && sin(t * 0.31 + ph) > -0.45 ? 1 : 0;
  B.cud = turn(cud, B.cud || 0, 6);
  const mill = t * (grazing ? 8.5 : 6.2) + ph;
  const gape = max(0.02 + B.cud * (0.075 + 0.07 * sin(mill)), B.low * (0.36 + 0.02 * sin(t * 31)), C.tired * (0.1 + 0.06 * C.breath), hk * 0.34, tear * 0.2);
  p.jaw.rotation.x += (gape - p.jaw.rotation.x) * soon(dt, 24);
  p.jaw.rotation.y += (B.cud * 0.12 * cos(mill) - p.jaw.rotation.y) * soon(dt, 24);

  /* Ears out sideways, flicking at the flies; back along her neck when she bolts. */
  p.ears.forEach((e, i) => {
    const side = i ? -1 : 1;
    const flap = sin(2 * a + 0.5) * 0.12 * pace;
    ease(e, C.ears[i] * 0.5, side * (0.1 + 0.6 * run + 0.5 * hk + C.ears[i] * 0.35), -side * (0.16 + 0.1 * down + flap - C.ears[i] * 0.3 - 0.2 * B.low), soon(dt, 20));
  });

  /* The bell hangs true whatever her neck does, and swings. */
  const hang = -(b.rotation.x + p.neck.rotation.x + p.nape.rotation.x);
  const fling = sin(2 * a) * (0.16 * pace * (1 - gallop) + 0.75 * gallop);
  p.bell.rotation.x = clamp(hang + spring(B.bell, fling + tear * 0.5 + B.swat * toss * 2 + buck * 0.6, 95, 5, dt), -1.75, 1);
  p.bell.rotation.z = clamp(spring(B.side, sin(a) * 0.3 * pace + toss * 1.6 + reach * 0.4, 80, 5, dt) - p.nape.rotation.y * 0.2, -0.9, 0.9);

  /* The tail switches at flies, first over one flank and then the other; bolting she carries it like a flag. */
  const busy = sin(t * 0.62 + ph) > 0.1 ? 1 : 0.12;
  const wag = spring(B.wag, (sin(t * 3.1 + ph) * busy + B.swat * flank * 0.8) * (1 - run) + sin(a) * 0.3 * run, 60, 7, dt);
  const lift = spring(B.lift, 2.9 * run * (0.75 + 0.25 * sin(a + 1)) + 0.5 * B.low + 0.3 * buck, 40, 8, dt);
  p.tail[0].rotation.set(0.1 + lift + abs(wag) * 0.16 - b.rotation.x, 0, wag * 0.42);
  p.tail[1].rotation.set(lift * -0.5 + abs(wag) * 0.24 + sin(a - 1) * 0.2 * run, 0, wag * 0.75);

  // Turf from under her as she runs, and off the ground as she tears at it.
  const beat = floor((a / PI) * (gallop > 0.5 ? 1 : 2));
  if (beat !== B.beat) {
    B.beat = beat;
    if (run > 0.4) m.game?.fx?.dust?.(m.x, m.y, m.z, gallop > 0.5 ? 3 : 1, gallop > 0.5 ? 1.4 : 0.8);
  }
  for (const { R } of monsterEvents(m, 'stamp', 6, kick > 0.6)) m.game?.fx?.dust?.(m.x - sin(m.yaw) + (R() - 0.5) * 0.4, m.y, m.z - cos(m.yaw) + (R() - 0.5) * 0.4, 1, 0.6);
  return hop;
}

/** Struck down: she goes on her knees, then over on her side, kicks a little and is still. Returns how high she lies. */
export function fallCow(m, dt, u, side) {
  const { root, parts: p, walk: W } = m.model;
  const fall = falling(u, 0.8);
  const k = soon(dt, 13);
  const over = min(1, fall.over);
  const kneel = fall.buckle * (1 - over);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const b = p.body;
  ease(b, 0.3 * kneel, 0, 0, k);
  b.position.y += (lerp(F.chest[1] - 6.2 * fall.buckle, 13, over) * U - b.position.y) * k;
  b.position.z += ((F.chest[2] + 1.5 * fall.buckle) * U - b.position.z) * k;
  b.scale.set(1, 1, 1);
  ease(p.rump, 0.06 * fall.limp, side * -0.05 * fall.limp, 0, k);
  ease(p.neck, lerp(0.1 - 0.4 * kneel, 0.18, fall.limp), side * 0.03 * fall.limp, 0, k);
  ease(p.nape, lerp(-0.2, 0.2, fall.limp), side * -0.02 * fall.limp, 0, k);
  ease(p.head, lerp(0.1, 0.4, fall.limp), side * -0.03 * fall.limp, 0, k);
  p.jaw.rotation.x += (lerp(0.4, 0.16, fall.limp) - p.jaw.rotation.x) * k;
  p.jaw.rotation.y *= 1 - k;
  p.ears.forEach((e, i) => ease(e, 0, 0, (i ? 1 : -1) * 0.5, k));
  p.bell.rotation.x += (lerp(-0.4, 0.2, over) - p.bell.rotation.x) * k;
  p.bell.rotation.z += (-side * 1.2 * over - p.bell.rotation.z) * k;
  ease(p.tail[0], 0.25, 0, side * -0.1 * over, k);
  ease(p.tail[1], 0.2, 0, side * -0.15 * over, k);
  W.legs.forEach((L, i) => {
    const kick = sin(u * 17 + i * 1.9) * fall.kick * 0.4;
    const fore = i < 2;
    const under = (i & 1 ? 1 : -1) === side ? 1 : 0;
    ease(L.hip, (fore ? -0.24 : -0.5) * fall.limp + under * 0.2 * fall.limp + kick - (fore ? 1.05 : 0.5) * kneel, 0, 0, k);
    ease(L.knee, (fore ? 0.4 : 0.75) * fall.limp + kick * 0.5 + (fore ? 2.1 : 0.9) * kneel, 0, 0, k);
    ease(L.foot, (fore ? 0.3 : -0.4) * fall.limp + (fore ? 0.6 : -0.4) * kneel, 0, 0, k);
    if (L.toes) ease(L.toes, 0.35 * fall.limp, 0, 0, k);
  });
  return over * 0.3;
}
