import { keysAt } from '../blow.js';
import { rigPose } from '../bossSpecials.js';
import { keyedPose } from '../fighterMoves.js';
import { poseMan } from '../man.js';
import { onStage } from './stage.js';

/**
 * The body, for makeGrand (brain.js), of a boss of these halls that is carved on the man's rig and goes about it by a kind of its own
 * (`model.kind`, src/entities/man.js).
 *
 * `moves`: { attack: { wind: how many seconds of windup it is written for, rows: [when, pose, ease] (`keyedPose`, src/entities/fighterMoves.js),
 * stage(put, s, info): what it brings into the hall } }; `dies(m, dt, u, tools)`: its end, `u` seconds in; `gone`: when it goes to dust.
 */
export const fighterBody = ({ moves, dies, gone }) => ({
  gone,
  pose(p, info, m) {
    const { dt, t, ctx, atk, s, windS } = info;
    const move = atk && moves[atk];
    m.raging = info.enraged;
    poseMan(m, dt, { t, hk: ctx.hk, look: ctx.lookSm, s: atk ? s : null, wind: windS, blow: atk, track: (stand) => rigPose(m, stand) || (move && keyedPose(move.rows, stand, s, windS, move.wind)) });
    onStage(m, move?.stage ? (put) => move.stage(put, s, { ...info, m }) : null);
    return { rootY: 0, level: true };
  },
  dead(m, dt, c, tools) {
    // With nothing on it a body is cleared away as soon as the usual time is up: its last act may be longer.
    m.lasts = gone + 0.9;
    onStage(m, null);
    m.obj.position.set(m.x, m.y, m.z);
    m.obj.rotation.set(0, m.yaw, 0);
    m.model.mat.emissive.setRGB(0, 0, 0);
    dies(m, dt, c.u, tools);
  },
});

/** Numbers of its own along such rows, for what no other body has: wings, a train, how bright its lamps are. A row left null is `rest`. */
export function along(rows, rest, s, wind, wrote) {
  const [a, b, k] = keysAt(rows, s, wind, wrote);
  const [from, to] = [{ ...rest, ...a }, { ...rest, ...b }];
  for (const q in from) from[q] += (to[q] - from[q]) * k;
  return from;
}
