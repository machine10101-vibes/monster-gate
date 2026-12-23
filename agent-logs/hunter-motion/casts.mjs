// node agent-logs/hunter-motion/casts.mjs [class,...] [skill,...]  How human each skill cast is, in numbers, for every weapon its class casts it with.
import { THREE, DT, make, tick } from './sim.js';
import { footBox } from '../../src/entities/hunterFeet.js';
import { SKILLS } from '../../src/data/skills.js';
import { skillPose } from '../../src/entities/skillPoses.js';
export const HANDS = { warrior: ['sword', 'greatsword'], paladin: ['onehammer', 'greatsword'], ranger: ['longbow', 'crossbow'], mage: ['wand', 'staff'], rogue: ['dagger'] };
const [classes = Object.keys(HANDS).join(','), only = ''] = process.argv.slice(2);
const want = only ? only.split(',') : null;
const v = new THREE.Vector3();
const q = new THREE.Quaternion();
const yawOf = (o) => { o.getWorldQuaternion(q); v.set(0, 0, 1).applyQuaternion(q); return Math.atan2(v.x, v.z); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const rows = [];
for (const cls of classes.split(',')) for (const name of HANDS[cls]) {
  const p = make(name);
  const m = p.model;
  for (const s of Object.values(SKILLS)) {
    if (s.classId !== cls || s.kind === 'passive' || (want && !want.includes(s.id))) continue;
    const pose = skillPose(s.id, p.heldKind);
    if (!pose) { rows.push({ cast: `${name} ${s.id}`, sec: 'no pose' }); continue; }
    p.setState('idle');
    for (let i = 0; i < 90; i++) tick(p);
    p.castSkillId = s.id;
    p.playCast('cast', 0.34);
    p.castSkillId = null;
    let last = null; let slide = 0; let steps = 0; let gaze = 0; let gazeMax = 0; let n = 0; let hop = 0; let turn = 0; let sink = 0; let still = 0; let hand = 0; let both = 0;
    const base = p.lowestSole();
    const y0 = p.pivot.position.y;
    while (p.castT > 0) {
      tick(p);
      if (p.state === 'use' && p.stateT >= p.stateDur) p.setState('idle');
      const spin = p.pivot.rotation.y;
      const feet = p.steps.feet.map((f) => ({ ...f }));
      const foot = [-1, 1].map((side) => { const f = footBox(m, side); const a = side < 0 ? m.ankleL : m.ankleR; return v.set(0, f.y0, (f.z0 + f.z1) / 2).applyMatrix4(a.matrixWorld).clone(); });
      const g = Math.abs(wrap(yawOf(m.head) - p.yaw - spin));
      const at = p.pivot.worldToLocal(m.wristR.getWorldPosition(v)).clone();
      const at2 = p.pivot.worldToLocal(m.wristL.getWorldPosition(v)).clone();
      if (last) {
        feet.forEach((f, i) => { if (f.y < 0.015 && last.feet[i].y < 0.015 && f.u >= 1) slide += Math.hypot(foot[i].x - last.foot[i].x, foot[i].z - last.foot[i].z); if (f.u < 1 && last.feet[i].u >= 1) steps++; });
        const mv = Math.max(at.distanceTo(last.at), at2.distanceTo(last.at2)) / DT;
        hand = Math.max(hand, mv);
        if (mv < 0.06) still += DT;
        turn = Math.max(turn, Math.abs(wrap(spin - last.spin)) / DT / Math.PI / 2);
      }
      if (feet.every((f) => f.y > 0.02)) both += DT;
      hop = Math.max(hop, p.pivot.position.y - y0);
      sink = Math.min(sink, p.lowestSole() - base);
      gaze += g; n++; gazeMax = Math.max(gazeMax, g);
      last = { feet, foot, spin, at, at2 };
    }
    rows.push({ cast: `${name} ${s.id}`, sec: +(n * DT).toFixed(2), 'slide cm': Math.round(slide * 100), steps, 'air s': +both.toFixed(2), 'hop cm': Math.round(hop * 100), 'turns/s': +turn.toFixed(1), 'gaze off': Math.round(gaze / n * 57.3), 'gaze max': Math.round(gazeMax * 57.3), 'sink cm': +(sink * 100).toFixed(1), 'hand m/s': +hand.toFixed(1), 'frozen s': +still.toFixed(2) });
  }
}
console.table(rows);
process.exit(0);
