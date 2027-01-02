import { onStage } from './stage.js';

/** A body (fighterBody.js) whose signature attack brings things into the hall as well: `stage(put, s, c)` asks for them, as an attack's own does (stage.js); `c` is the cast (src/entities/bossSpecials.js). */
export const withStage = (body, stage) => ({
  ...body,
  pose(p, info, m) {
    const out = body.pose(p, info, m);
    const c = m.special;
    if (c && !c.broken) onStage(m, (put) => stage(put, c.s, c));
    return out;
  },
});
