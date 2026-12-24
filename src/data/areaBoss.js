/**
 * What the giants' instances share (the Titan's Fold in src/data/cyclopsKing.js and the Emberdeep in
 * src/data/magmaLord.js): a Casindora den of three warded halls and a throne hall (CAS_DENS in
 * src/data/casindoraDens.js), and a boss whose attacks are marked on the floor and hit everyone in their area.
 * Plain functions and data, shared by the client and the World 1 server.
 */
import { denPosts } from './casindoraDens.js';

/**
 * The den's side of it: who stands where, which hall each belongs to, and the wards between the halls.
 *   den       one of CAS_DENS
 *   boss      the boss's monster type
 *   wards     [crew, fromRoom, toRoom, tunnelHalfWidth, name] for each ward, in the order they are met; `name` where
 *             the crew it waits for is not that of the hall it hangs in
 *   ring      { room, dz, r }: the ground the boss keeps to, round the middle of his hall moved `dz` cells
 */
export function denKit(den, boss, wards, ring) {
  const room = (id) => den.rooms.find((r) => r.id === id);
  /** The post indices (into den.posts) of one hall's crew. */
  const crew = (n) => den.posts.map((p, i) => (p[4] === n ? i : -1)).filter((i) => i >= 0);
  /** The World 1 id of the monster at post `i` (server/content.js names a Casindora den's monsters this way). */
  const guardId = (i) => `${den.kind}_${den.posts[i][0]}_${i}`;
  const bossPost = den.posts.findIndex((p) => p[0] === boss);
  /**
   * A ward hangs across the way out of a hall, a few strides into the tunnel to the next; it stands while any of
   * that hall's crew does and stops a hunter going on (never one coming back). In world coordinates: (x, z) the
   * middle of the ward, (nx, nz) the way on, `half` its half width (wider than the tunnel, so it cannot be walked
   * round). The same shape as the pirate cove's wards, so `coveWardStep` (src/data/pirateCove.js) keeps them.
   */
  const gates = wards.map(([n, from, to, hw, name]) => {
    const A = room(from);
    const B = room(to);
    const dx = B.x - A.x;
    const dz = B.z - A.z;
    const L = Math.hypot(dx, dz);
    const nx = dx / L;
    const nz = dz / L;
    // Clear of the hall's wall (a wall wobbles up to 12% past its radius) by a few strides.
    const s = (A.box ? Math.min(A.box[0] / Math.max(0.001, Math.abs(nx)), A.box[1] / Math.max(0.001, Math.abs(nz))) : A.r * 1.12) + 3.5;
    return { crew: n, name: name || A.name, room: from, x: den.ox + A.x + nx * s, z: den.oz + A.z + nz * s, nx, nz, half: hw + 2.6 };
  });
  const R = room(ring.room);
  return {
    den,
    room,
    crew,
    guardId,
    bossPost,
    bossId: guardId(bossPost),
    gates,
    ring: { x: den.ox + R.x, z: den.oz + R.z + (ring.dz || 0), r: ring.r },
    /** True for a world position in the den's map. */
    inside: (x, z) => x >= den.ox && z >= den.oz && x < den.ox + den.w && z < den.oz + den.d,
    /** The den's posts in world coordinates, in the order of den.posts. */
    posts: () => denPosts(den),
  };
}

/**
 * The boss's side of it. `skills` maps a name to one attack:
 *   blast   a circle of radius `r` round a point `off` ahead of him
 *   line    a band `w` wide and `l` long from his feet, straight ahead
 *   fan     such bands spread before him, `spread` apart: three of them, or as many as `arms`
 *   cross   such bands all the way round him, `arms` of them evenly spaced, the first straight ahead
 *   rain    `n` circles of radius `r` evenly round him, `out` from his feet, the first straight ahead
 *   ring    the ground from `r0` to `r` round him (right beside him is safe)
 * with `dmg`, `knock`, `wind` and `strike` (seconds), the `range` it is used within, `min` where it is only for
 * hunters some way off, `lunge` where the strike carries him forward, and `rage` where it is his only once he is
 * below half health.
 */
export function bossKit(skills) {
  /** Every server/animation state the attacks use: `<skill>wind` while he winds up, `<skill>` as it lands. */
  const states = new Set(Object.keys(skills).flatMap((k) => [k, `${k}wind`]));
  /** How far each strike carries him forward, for the World 1 server. */
  const lunge = Object.fromEntries(Object.entries(skills).filter(([, s]) => s.lunge).map(([k, s]) => [k, s.lunge]));

  /**
   * Which attack to use on a hunter this far away, or null when none reaches. `roll` is 0..1. Never the same
   * attack twice running when another would do; a `rage` attack only once he is enraged.
   */
  const pick = (dist, roll, last = null, rage = false) => {
    const ok = Object.entries(skills)
      .filter(([, s]) => dist <= s.range && dist >= (s.min || 0) && (!s.rage || rage))
      .map(([k]) => k);
    if (!ok.length) return null;
    const fresh = ok.length > 1 ? ok.filter((k) => k !== last) : ok;
    return fresh[Math.min(fresh.length - 1, Math.floor(roll * fresh.length))];
  };

  /** The yaws of the bands an attack is made of: one for a line, three or more for a fan, all round him for a cross. */
  const lines = (skill, yaw) => {
    const s = skills[skill];
    if (!s) return [];
    const n = s.arms || 3;
    if (s.shape === 'fan') return Array.from({ length: n }, (_, i) => yaw + (i - (n - 1) / 2) * s.spread);
    if (s.shape === 'cross') return Array.from({ length: n }, (_, i) => yaw + (i * Math.PI * 2) / n);
    return s.shape === 'line' ? [yaw] : [];
  };

  /** The middles of the circles an attack is made of: one for a blast, `n` for a rain. */
  const spots = (skill, x, z, yaw) => {
    const s = skills[skill];
    if (s?.shape === 'blast') return [blastAt(skill, x, z, yaw)];
    if (s?.shape !== 'rain') return [];
    return Array.from({ length: s.n }, (_, i) => {
      const a = yaw + (i * Math.PI * 2) / s.n;
      return { x: x + Math.sin(a) * s.out, z: z + Math.cos(a) * s.out };
    });
  };

  /** The middle of an attack's circle, for those that land away from him. */
  const blastAt = (skill, x, z, yaw) => {
    const s = skills[skill];
    return { x: x + Math.sin(yaw) * s.off, z: z + Math.cos(yaw) * s.off };
  };

  /** True when a hunter at (px, pz) is caught by `skill` from the boss at (x, z) facing `yaw`. */
  const hits = (skill, x, z, yaw, px, pz, pad = 0.4) => {
    const s = skills[skill];
    if (!s) return false;
    const dx = px - x;
    const dz = pz - z;
    const d = Math.hypot(dx, dz);
    if (s.shape === 'ring') return d <= s.r + pad && d >= s.r0 - pad;
    if (s.shape === 'blast') {
      const c = blastAt(skill, x, z, yaw);
      return Math.hypot(px - c.x, pz - c.z) <= s.r + pad;
    }
    if (s.shape === 'rain') return spots(skill, x, z, yaw).some((c) => Math.hypot(px - c.x, pz - c.z) <= s.r + pad);
    return lines(skill, yaw).some((a) => {
      const fx = Math.sin(a);
      const fz = Math.cos(a);
      const along = dx * fx + dz * fz;
      const across = Math.abs(dx * fz - dz * fx);
      return along >= -0.6 && along <= s.l + pad && across <= s.w / 2 + pad;
    });
  };

  return { skills, states, lunge, pick, lines, spots, blastAt, hits };
}
