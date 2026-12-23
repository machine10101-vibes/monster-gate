// node agent-logs/hunter-motion/measure.mjs [weapon,...]  How human the three-step chain is, in numbers.
import { THREE, WEAPONS, DT, make, chain } from './sim.js';
import { footBox } from '../../src/entities/hunterFeet.js';
const names = (process.argv[2] || Object.keys(WEAPONS).join(',')).split(',');
const v = new THREE.Vector3();
const q = new THREE.Quaternion();
const yawOf = (o) => { o.getWorldQuaternion(q); v.set(0, 0, 1).applyQuaternion(q); return Math.atan2(v.x, v.z); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const rows = [];
for (const n of names) {
  const p = make(n);
  const m = p.model;
  const foot = (side) => { const f = footBox(m, side); const a = side < 0 ? m.ankleL : m.ankleR; let lo = null; for (const y of [f.y0]) for (const z of [f.z0, f.z1]) { v.set(0, y, z).applyMatrix4(a.matrixWorld); if (!lo || v.y < lo.y) lo = v.clone(); } const c = v.set(0, f.y0, (f.z0 + f.z1) / 2).applyMatrix4(a.matrixWorld).clone(); c.low = lo.y; return c; };
  let slide = 0; let gaze = 0; let gazeN = 0; let gazeMax = 0; let last = null; let sink = 0; let jerk = 0; let frames = 0; let float = 0;
  const base = Math.min(foot(-1).low, foot(1).low);
  const peaks = [];
  let cur = {};
  let lastC = -1;
  chain(p, (c, tt, step) => {
    frames++;
    const f = [foot(-1), foot(1)];
    const spin = p.pivot.rotation.y;
    if (last) f.forEach((a, i) => { if (a.low - base < 0.02 && last.f[i].low - base < 0.02) slide += Math.hypot(a.x - last.f[i].x, a.z - last.f[i].z); });
    for (const a of f) sink = Math.min(sink, a.low - base);
    if (!(p.atkPose?.hop > 0.02 && p.state === 'attack')) float = Math.max(float, Math.min(f[0].low, f[1].low) - base);
    const g = Math.abs(wrap(yawOf(m.head) - p.yaw - spin));
    if (step) { gaze += g; gazeN++; gazeMax = Math.max(gazeMax, g); }
    const hip = wrap(yawOf(m.hip) - p.yaw - spin);
    const chest = wrap(yawOf(m.upper) - p.yaw - spin);
    m.hand.getWorldPosition(v); p.pivot.worldToLocal(v); const hand = v.clone();
    m.heldSlot.localToWorld(v.set(0, 0, p.heldTipZ || 1)); p.pivot.worldToLocal(v); const tip = v.clone();
    if (step && c !== lastC) { if (cur.t) peaks.push(cur); cur = { t: {}, s: {}, hit: step.hit, c }; lastC = c; }
    if (last && step && Math.abs(tt - step.hit) < 0.3) {
      const sp = { hip: Math.abs(wrap(hip - last.hip)), chest: Math.abs(wrap(chest - last.chest)), hand: hand.distanceTo(last.hand), tip: tip.distanceTo(last.tip) };
      for (const k in sp) if (sp[k] > (cur.s[k] || 0)) { cur.s[k] = sp[k]; cur.t[k] = tt; }
    }
    if (last?.v) { const nv = hand.clone().sub(last.hand); jerk = Math.max(jerk, nv.distanceTo(last.v) / DT / DT / 100); }
    last = { f, hip, chest, hand, tip, v: last ? hand.clone().sub(last.hand) : null };
  });
  peaks.push(cur);
  const rel = (k) => peaks.map((x) => ((x.t[k] ?? NaN) - x.hit).toFixed(2)).join(' ');
  rows.push({ weapon: n, 'slide cm': Math.round(slide * 100), 'gaze off': (gaze / gazeN * 57.3).toFixed(0), 'max': (gazeMax * 57.3).toFixed(0), sink: +(sink * 100).toFixed(1), float: +(float * 100).toFixed(1), 'hip peak': rel('hip'), 'chest peak': rel('chest'), 'hand peak': rel('hand'), 'tip peak': rel('tip'), jerk: Math.round(jerk) });
}
console.table(rows);
process.exit(0);
