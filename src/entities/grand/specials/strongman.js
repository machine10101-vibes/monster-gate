import { Group, MeshBasicMaterial } from 'three';
import { ramp } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { beam, boom, chime, lane, later, rise, scatter, thud } from '../looks.js';
import { BOARDS, BULBS } from '../showPaint.js';
import { BELL, BOLO_U as U, strongmanForm } from '../strongmanForm.js';

/**
 * The Great Bolo's signature attack, Ring the Bell (src/data/bossSpecials.js): `rig` as RIG in src/entities/bossSpecialPoses.js (his stances are in
 * src/entities/grand/strongman.js, which writes them in here), `stage` what comes into the hall for it, `show` as SHOWS in src/entities/bossSpecialFx.js.
 *
 * It is the High Striker again, laid along the floor. The bell is let down out of the dark at the far end; he looks up at it; he has one blow; the
 * puck goes out along the boards, and the bulbs come on beside it, and up, and it rings. Everything under it knows about it.
 */
const { cos, floor, max, min, PI, sin } = Math;
const TAU = PI * 2;
export const RINGS = { rows: [], more: [] };
export const rig = () => RINGS.rows;

/** The puck is at the foot of it, and at the bell; how far ahead that is; and how high the crown of it hangs. */
const UP = 0.58;
export const RUNG = 0.9;
const FAR = 16;
const HIGH = 8.6;
const S = 3.4;
const along = (c, d, e = 0) => [c.b.x + sin(c.b.yaw) * d + cos(c.b.yaw) * e, c.b.z + cos(c.b.yaw) * d - sin(c.b.yaw) * e];

let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(strongmanForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
const [bell, puck] = ['bell', 'puck'].map(piece);
/** How far down it has been let, 0 to 1. */
const down = (s) => ramp(-0.95, -0.35, s) * (1 - ramp(1.66, 2.1, s));

export function stage(put, s, c) {
  const k = down(s);
  if (k > 0) {
    const [x, z] = along(c, FAR);
    const rung = s > RUNG ? 0.5 * Math.exp(-(s - RUNG) * 2) * sin((s - RUNG) * 17) : 0.03 * sin(s * 3);
    put('bell', bell, x, c.y + HIGH + 9 * (1 - k) ** 2, z, { ry: c.b.yaw, rx: rung, s: S });
  }
  if (s > 0.02 && s < RUNG + 0.1) {
    const d = s < UP ? 1 + (FAR - 1) * ((s - 0.02) / (UP - 0.02)) : FAR;
    const [x, z] = along(c, d);
    const y = s < UP ? 0.12 : 0.12 + (HIGH - BELL.deep * U * S - 0.9) * (1 - (1 - min(1, (s - UP) / (RUNG - UP))) ** 1.7);
    put('puck', puck, x, c.y + y, z, { ry: c.b.yaw + s * 9, rx: s < UP ? 0.2 * sin(s * 40) : 0, s: 3 });
  }
}

export const show = {
  color: 0xffb848, flare: [0.4, 0.25, 0.06], plate: 6.4,
  tick(c) {
    const { g, m, y } = c;
    const k = down(c.s);
    const [bx, bz] = along(c, FAR);
    if (k > 0) for (const { R } of monsterEvents(m, 'shines', 26)) { const a = R() * TAU; const r = 2.4 * Math.sqrt(R()); g.fx.emit(bx + sin(a) * r, y + HIGH - 3 - R() * 2, bz + cos(a) * r, 0, -1.6 * R(), 0, R() < 0.5 ? BULBS.hi : BULBS.hue, 0.1, 0.9, 0.6); }
    if (c.phase === 'wind') {
      // The bulbs along the two sides of the lane: one goes round them, and round.
      const n = floor((c.s + 9) / 0.05);
      if (c.bulbs !== n) {
        c.bulbs = n;
        for (const e of [-1, 1]) { const [x, z] = along(c, 1.5 + (n % 15), e * 2.2); g.fx.emit(x, y + 0.16, z, 0, 0.3, 0, BULBS.hi, 0.24, 0.45, 0); g.fx.emit(x, y + 0.16, z, 0, 0.1, 0, BULBS.hue, 0.4, 0.3, 0); }
        if (n % 3 === 0) g.audio.tone(520 + 24 * (n % 15), 0.08, 'triangle', 0.05, 40);
      }
      if (c.s > -0.45) rise(m, BULBS, { x: m.x, y: y + 0.1, z: m.z }, { rate: 40, r: 1.6, up: 3, size: 0.12, key: 'hoists' });
      return;
    }
    // Sparks behind the puck, along and then up.
    if (c.s < UP) { const [x, z] = along(c, 1 + (FAR - 1) * max(0, c.s / UP)); for (const { R } of monsterEvents(m, 'runs', 130)) g.fx.emit(x + (R() - 0.5), y + 0.2, z + (R() - 0.5), (R() - 0.5) * 3, 1 + R() * 3, (R() - 0.5) * 3, R() < 0.5 ? BULBS.hi : BULBS.hue, 0.13, 0.5, 6); }
    else if (c.s < RUNG) for (const { R } of monsterEvents(m, 'climbs', 130)) g.fx.emit(bx + (R() - 0.5) * 0.7, y + 5 * ramp(UP, RUNG, c.s), bz + (R() - 0.5) * 0.7, (R() - 0.5), -2 * R(), (R() - 0.5), R() < 0.5 ? BULBS.hi : BULBS.hue, 0.15, 0.5, 2);
  },
  land(c, k, i) {
    const { g, b, y } = c;
    if (k.shape === 'line') {
      lane(g, BOARDS, k.x, y, k.z, b.yaw, 0, k.l, k.w, { secs: 0.1, k: 0.5, tear: true });
      for (const e of [-1, 1]) for (const d of [0.9, 2.7]) {
        const [x, z] = [k.x + sin(b.yaw) * d + cos(b.yaw) * e * k.w * 0.5, k.z + cos(b.yaw) * d - sin(b.yaw) * e * k.w * 0.5];
        g.vfx.sparks(x, y + 0.3, z, [BULBS.hi, BULBS.hue], 7, 3, 0.13, 0.8, 5, 4, 0.3);
      }
      g.audio.tone(330 * [1, 1.25, 1.5, 2][i], 0.3, 'triangle', 0.16, 60);
      if (!i) { boom(g, BOARDS, k.x, y, k.z, 2.2, { k: 1 }); thud(g, 42, 150, 0.3); g.shake(0.6); }
      return;
    }
    const top = y + HIGH - BELL.deep * U * S;
    g.vfx.flash(k.x, top, k.z, BULBS.hue, 9, 0.5, 26);
    g.vfx.ring(k.x, top, k.z, { axis: 'cam', color: BULBS.hi, r0: 0.6, r1: 6, life: 0.5, thick: 0.16 });
    scatter(g, k.x, top, k.z, [BULBS.hi, BULBS.hue, 0xff9a4a], 46, 9, 0.16, 1.2, 9, 2);
    for (let n = 0; n < 3; n++) later(g, n * 0.1, () => g.vfx.ring(k.x, y + 0.14 + 0.05 * n, k.z, { color: n % 2 ? BULBS.hi : BULBS.hue, r0: 0.6, r1: k.r * (1.05 - 0.14 * n), life: 0.5, thick: 0.28 }));
    for (let n = 0; n < 6; n++) { const a = (n / 6) * TAU; beam(g, BULBS, { x: k.x + sin(a) * 0.9, y: top, z: k.z + cos(a) * 0.9 }, { x: k.x + sin(a) * k.r * 0.8, y: y + 0.1, z: k.z + cos(a) * k.r * 0.8 }, 0.34, 0.36); }
    boom(g, BOARDS, k.x, y, k.z, k.r, { k: 1.1 });
    chime(g, 880, 0.24, 4);
    for (const at of [0, 0.22, 0.44]) later(g, at, () => { g.audio.tone(1320, 0.9, 'triangle', 0.16 - at * 0.2, -14); g.audio.tone(2217, 0.6, 'sine', 0.1 - at * 0.1, -10); });
    thud(g, 50, 220, 0.24);
    g.shake(0.9);
  },
};
