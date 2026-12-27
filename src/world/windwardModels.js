import { VoxelModel, clamp, hash3, mix, shade } from '../engine/voxel.js';
import { J, buildStall, bundle, cyl } from './models.js';

/**
 * The coast's boats and piers. Rowboats (afloat, beached or turned keel-up) and pier lengths are shared by every
 * shore: Windward Haven, Pirate Shore and the jungle coast, Casindora's fishing towns and Falenstine's strand.
 * Windward Haven's own: planked fishing cutters (moored with the sail furled, or under sail for the
 * charter crossing), the long charter vessel that lies at the fishing grounds, pier pieces on weed-grown piles,
 * mooring lines and the quay's clutter (lobster pots, fish crates, a net rack, marker buoys).
 * Every builder works in metres from the model's own origin and returns a list of parts, like the other models.
 */

const flo = Math.floor;
const lerp = (a, b, t) => a + (b - a) * t;
const pickC = (arr, x, y, z, s) => arr[flo(hash3(x, y, z, s) * arr.length) % arr.length];
const ROPE = [0xd6c394, 0xb59f6e];
/** A laid rope: strands winding round it, `k` voxels along and `row` across. */
const LAY = [0xcfbb8a, 0xc6b17e, 0xb7a272];
const lay = (k, row = 0) => LAY[(((k + row) % 3) + 3) % 3];
const TAR = 0x3a2e24;
const IRON = 0x33363d;
const LAMP = 0xffc860;
const WINDOW = 0xffc866;

/** A voxel grid addressed in metres. The origin is the point that lands at (0, 0, 0) of the model. */
class Rig {
  constructor(s, x0, y0, z0, x1, y1, z1) {
    this.s = s;
    this.ox = Math.round(-x0 / s);
    this.oy = Math.round(-y0 / s);
    this.oz = Math.round(-z0 / s);
    this.M = new VoxelModel(this.ox + Math.ceil(x1 / s) + 1, this.oy + Math.ceil(y1 / s) + 1, this.oz + Math.ceil(z1 / s) + 1);
  }

  X(m) { return Math.round(this.ox + m / this.s); }
  Y(m) { return Math.round(this.oy + m / this.s); }
  Z(m) { return Math.round(this.oz + m / this.s); }
  xm(v) { return (v + 0.5 - this.ox) * this.s; }
  ym(v) { return (v + 0.5 - this.oy) * this.s; }
  zm(v) { return (v + 0.5 - this.oz) * this.s; }
  /** A length in voxels, never less than one. */
  n(m) { return Math.max(1, Math.round(m / this.s)); }

  /** A box between two corners in metres, at least one voxel thick each way. */
  fill(x0, x1, y0, y1, z0, z1, color, glow = false) {
    const a = this.X(Math.min(x0, x1)), b = this.Y(Math.min(y0, y1)), c = this.Z(Math.min(z0, z1));
    this.M.box(a, b, c, Math.max(a + 1, this.X(Math.max(x0, x1))), Math.max(b + 1, this.Y(Math.max(y0, y1))), Math.max(c + 1, this.Z(Math.max(z0, z1))), color, glow);
  }

  cut(x0, x1, y0, y1, z0, z1) {
    const a = this.X(Math.min(x0, x1)), b = this.Y(Math.min(y0, y1)), c = this.Z(Math.min(z0, z1));
    this.M.carve(a, b, c, Math.max(a + 1, this.X(Math.max(x0, x1))), Math.max(b + 1, this.Y(Math.max(y0, y1))), Math.max(c + 1, this.Z(Math.max(z0, z1))));
  }

  line(ax, ay, az, bx, by, bz, color, th = 1, glow = false) {
    const f = (m, o) => o + m / this.s;
    this.M.line(f(ax, this.ox), f(ay, this.oy), f(az, this.oz), f(bx, this.ox), f(by, this.oy), f(bz, this.oz), color, th, glow);
  }

  /** A rope that sags between two points. */
  rope(ax, ay, az, bx, by, bz, sag = 0, color = null, th = 1) {
    const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay, bz - az) / this.s) * 2);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = this.ox + lerp(ax, bx, t) / this.s, y = this.oy + (lerp(ay, by, t) - Math.sin(t * Math.PI) * sag) / this.s, z = this.oz + lerp(az, bz, t) / this.s;
      for (let k = 0; k < th; k++) this.M.set(flo(x), flo(y) + k, flo(z), color ?? lay(i >> 1, k));
    }
  }

  /** An upright round post: radius in metres. */
  post(x, z, y0, y1, r, color, glow = false) {
    cyl(this.M, this.ox + x / this.s, this.oz + z / this.s, this.Y(Math.min(y0, y1)), Math.max(this.Y(Math.min(y0, y1)) + 1, this.Y(Math.max(y0, y1))), r / this.s, color, glow);
  }

  /** A round spar lying along x. */
  sparX(x0, x1, y, z, r, color) {
    const cy = this.oy + y / this.s, cz = this.oz + z / this.s, R = r / this.s, k = Math.ceil(R) + 1;
    for (let x = this.X(Math.min(x0, x1)); x < this.X(Math.max(x0, x1)); x++)
      for (let dy = -k; dy <= k; dy++)
        for (let dz = -k; dz <= k; dz++) {
          const vy = flo(cy) + dy, vz = flo(cz) + dz;
          if ((vy + 0.5 - cy) ** 2 + (vz + 0.5 - cz) ** 2 > R * R) continue;
          const c = typeof color === 'function' ? color(x, vy, vz) : color;
          if (c !== null && c !== undefined) this.M.set(x, vy, vz, c);
        }
  }

  ball(x, y, z, rx, ry, rz, color, glow = false) {
    this.M.ellipsoid(this.ox + x / this.s, this.oy + y / this.s, this.oz + z / this.s, rx / this.s, ry / this.s, rz / this.s, color, glow);
  }

  entry() {
    return [this.M, this.s, this.ox, this.oy, this.oz];
  }
}

/* ------------------------------------------------------------------ */
/* Hulls                                                               */
/* ------------------------------------------------------------------ */

const SCHEMES = {
  // The charter's own colours: the cutter that sails the crossing, her berth at the quay and the long vessel offshore.
  blue: { top: 0x1f5468, band: 0x2a6a80, boot: 0xe9e2d0, bottom: 0x6e2c26, wale: 0xd8b25a, inner: 0xcbb98a, cap: 0x8a5a30, wall: 0xe9dfc6, trim: 0x1f5468, roof: 0x2f5f6e, sail: 0xe9e0c8, sailLo: 0xd6cbae, pennant: 0xb02a2a },
  red: { top: 0x9c3a2e, band: 0xb24a38, boot: 0xefe8d4, bottom: 0x26343c, wale: 0xefe8d4, inner: 0xc9b891, cap: 0x7a4e2c, wall: 0xe4d6b4, trim: 0x9c3a2e, roof: 0x4a3a30, sail: 0x9a4a34, sailLo: 0x843c2a, pennant: 0xe6b73c },
  // Rowboats: bare tarred boards, and sky blue under a white sheer strake.
  plain: { top: 0x8a5a32, band: 0xb88a58, boot: 0x7a4e2c, bottom: 0x4a3420, wale: 0x6a4526, inner: 0xb08a58, cap: 0xb88a58 },
  sky: { top: 0x2a6aa8, band: 0xf0ece0, boot: 0xf0ece0, bottom: 0x7a3028, wale: 0xf0ece0, inner: 0xb9a57c, cap: 0x9a6c3f },
  green: { top: 0x2f6a4c, band: 0x3c7d5a, boot: 0xe9e2d0, bottom: 0x5a2a24, wale: 0x2a2420, inner: 0xcfc4a4, cap: 0x8a5a30, wall: 0xd9cfae, trim: 0x2f6a4c, roof: 0x3d4a52, sail: 0xb0683c, sailLo: 0x96562f, pennant: 0xf2f2ee },
};

/**
 * A planked hull: `cfg.plan`, `cfg.sheer`, `cfg.keelY` and `cfg.deckAt` shape it along its length (bow on +x, the
 * waterline at y 0). Above the deck only the bulwark is left standing, with its cap rail, scuppers and rubbing strake.
 */
function buildHull(cfg) {
  const { s, L, B, P } = cfg;
  const h = L / 2;
  const R = new Rig(s, -h - (cfg.aft ?? 0.5), cfg.keel - s, -B / 2 - (cfg.side ?? 0.6), h + (cfg.fore ?? 0.5), cfg.top, B / 2 + (cfg.side ?? 0.6));
  const M = R.M;
  const seed = cfg.seed ?? 1;
  const mainDeck = cfg.deck;
  const deckAt = cfg.deckAt ?? (() => mainDeck);
  const strake = Math.max(2, Math.round(0.26 / s));
  const uOf = (xm, ym) => {
    const up = Math.max(0, ym);
    return (xm - (cfg.rake ?? 0.3) * up * clamp(xm / (h * 0.5), 0, 1) + (cfg.sternRake ?? 0.1) * up * clamp(-xm / (h * 0.5), 0, 1)) / h;
  };
  for (let x = 0; x < M.sx; x++) {
    const xm = R.xm(x);
    const dk = deckAt(xm);
    for (let y = 0; y < M.sy; y++) {
      const ym = R.ym(y);
      const u = uOf(xm, ym);
      if (u < -1 || u > 1) continue;
      if (ym > cfg.sheer(u, xm) || ym < cfg.keelY(u)) continue;
      let hw = (B / 2) * cfg.plan(u, xm);
      if (ym < mainDeck) {
        const k = cfg.keelY(u);
        const t = clamp((ym - k) / (mainDeck - k), 0, 1);
        hw *= (cfg.bilge ?? 0.3) + (1 - (cfg.bilge ?? 0.3)) * Math.pow(t, cfg.turn ?? 0.5);
      }
      const wale = ym > mainDeck - 0.02 && ym < mainDeck + Math.max(s * 1.5, 0.2);
      if (wale) hw += s;
      if (hw < s * 0.4) hw = ym < mainDeck ? s * 0.55 : hw;
      for (let z = 0; z < M.sz; z++) {
        const zm = R.zm(z);
        if (Math.abs(zm) > hw) continue;
        let c;
        if (ym < -0.04) c = J(mix(P.bottom, 0x3d5a3c, ym > -0.3 ? 0.35 * hash3(x >> 1, y, z >> 1, seed) : 0), x, y, z, seed, 0.08);
        else if (ym < (cfg.boot ?? 0.14)) c = J(P.boot, x, y, z, seed, 0.04);
        else if (wale) c = J(P.wale, x, y, z, seed, 0.05);
        else if (cfg.sheerStrake && ym > cfg.sheer(u, xm) - cfg.sheerStrake) c = J(P.band, x, y, z, seed, 0.05);
        else if (ym > dk + 0.08 && ym < dk + 0.08 + Math.max(s, 0.16) && cfg.bandStripe !== false) c = J(P.band, x, y, z, seed, 0.05);
        else {
          const row = flo(y / strake);
          const butt = (x + row * 11) % Math.round(3.4 / s) === 0;
          c = J(shade(P.top, y % strake === 0 || butt ? 0.8 : 1 - 0.1 * hash3(row, flo((x + row * 11) / Math.round(3.4 / s)), 0, seed)), x, y, z, seed, 0.05);
        }
        M.set(x, y, z, c);
      }
    }
  }
  // Hollow everything above the deck, leaving a bulwark two voxels thick: paint outside, bare boards inside.
  const wall = cfg.wall ?? 2;
  const solidAt = (x, y, z) => M.has(x, y, z);
  for (let y = R.Y(mainDeck); y < M.sy; y++) {
    const keep = [];
    for (let x = 0; x < M.sx; x++) {
      const dk = deckAt(R.xm(x));
      if (R.ym(y) < dk) continue;
      for (let z = 0; z < M.sz; z++) {
        if (!solidAt(x, y, z)) continue;
        let depth = wall;
        // The open air over a lower deck is not the ship's side: no wall is left standing across a break in the deck.
        for (let d = 1; d <= wall && depth === wall; d++)
          for (const [dx, dz] of [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, d], [d, -d], [-d, -d]]) if (!solidAt(x + dx, y, z + dz) && !(dx && deckAt(R.xm(x + dx)) < dk && Math.abs(R.zm(z + dz)) < (B / 2) * cfg.plan(0, R.xm(x)) - wall * s)) { depth = d - 1; break; }
        keep.push([x, z, depth]);
      }
    }
    for (const [x, z, depth] of keep) {
      if (depth >= wall) M.clear(x, y, z);
      else if (depth >= 1) M.set(x, y, z, x % Math.round((cfg.ribs ?? 1.25) / s) === 0 ? J(shade(P.cap, 0.8), x, y, z, seed + 2, 0.06) : J(P.inner, x, y >> 1, z, seed + 2, 0.06));
    }
  }
  // Cap rail on the bulwark, and the deck's planking under the open sky.
  const plankW = Math.max(2, Math.round(0.24 / s));
  const DECK = cfg.deckTones ?? [0xb8935c, 0xa9844f, 0xc4a06a, 0x9d7846];
  for (let x = 0; x < M.sx; x++) {
    const yd = R.Y(deckAt(R.xm(x))) - 1;
    for (let z = 0; z < M.sz; z++) {
      if (M.has(x, yd, z) && !M.has(x, yd + 1, z)) {
        const pz = flo((z - R.oz) / plankW);
        const butt = (x + pz * 13) % Math.round(4.2 / s) === 0;
        const tone = DECK[flo(hash3(pz, flo((x + pz * 13) / Math.round(4.2 / s)), 3, seed) * DECK.length)];
        M.set(x, yd, z, J(butt ? shade(tone, 0.7) : tone, x, yd, z, seed + 4, 0.05));
        continue;
      }
      let top = -1;
      for (let y = M.sy - 1; y > yd; y--) if (M.has(x, y, z)) { top = y; break; }
      if (top > yd) M.set(x, top, z, J(P.cap, x >> 2, top, z, seed + 5, 0.07));
    }
  }
  // Scuppers: gaps at deck level where the water runs off.
  if (cfg.scuppers) {
    const [a, b, step] = cfg.scuppers;
    for (let xm = a; xm <= b; xm += step) {
      const y = R.Y(deckAt(xm));
      for (const dx of [0, 1]) for (let z = 0; z < M.sz; z++) {
        if (!M.has(R.X(xm) + dx, y, z) || Math.abs(R.zm(z)) < B / 2 - wall * s - s) continue;
        // The rubbing strake outside stays whole, with a dark slot where the water runs out.
        if (Math.abs(R.zm(z)) > B / 2) M.set(R.X(xm) + dx, y, z, 0x1c1e22);
        else M.clear(R.X(xm) + dx, y, z);
      }
    }
  }
  return R;
}

/* ------------------------------------------------------------------ */
/* Fittings shared by the vessels                                      */
/* ------------------------------------------------------------------ */

const wood = (tone, seed) => (x, y, z) => J(pickC([tone, shade(tone, 0.9), shade(tone, 1.08)], x >> 1, y >> 2, z >> 1, seed), x, y, z, seed, 0.06);
const iron = (seed) => (x, y, z) => J(IRON, x, y, z, seed, 0.08);

function mast(R, x, z, y0, y1, r, seed) {
  const n = R.Y(y1) - R.Y(y0);
  for (let i = 0; i < n; i++) {
    const t = i / n;
    cyl(R.M, R.ox + x / R.s, R.oz + z / R.s, R.Y(y0) + i, R.Y(y0) + i + 1, Math.max(0.55, (r * (1 - 0.45 * t)) / R.s), (vx, vy, vz) => J(vy % 9 === 0 ? 0x4a3018 : 0x6a4526, vx, vy, vz, seed, 0.07));
  }
  // Iron hoops low on the mast and a truck on top.
  for (const f of [0.06, 0.32]) R.post(x, z, lerp(y0, y1, f), lerp(y0, y1, f) + R.s, r + R.s * 0.6, iron(seed));
  R.ball(x, y1 + R.s, z, R.s * 1.2, R.s * 1.2, R.s * 1.2, 0xc9a23a);
}

/** A sail rolled along its spar and tied down. */
function furled(R, x0, x1, y, z, r, P, seed) {
  const tie = R.n(0.62);
  R.sparX(x0, x1, y, z, r, (vx, vy, vz) => {
    if ((vx - R.X(x0)) % tie === flo(tie / 2)) return J(ROPE[1], vx, vy, vz, seed, 0.05);
    const fold = hash3(vx >> 2, vy, vz, seed) > 0.55;
    return J(fold ? P.sailLo : P.sail, vx, vy, vz, seed, 0.05);
  });
}

/** A flat sail between corner points [x, y], bellied to one side. `seam` is the cloth width. */
function sail(R, pts, belly, P, seed, zAt = 0) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const inside = (px, py) => {
    let hit = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };
  const cloth = R.n(0.7);
  for (let vx = R.X(x0); vx <= R.X(x1); vx++)
    for (let vy = R.Y(y0); vy <= R.Y(y1); vy++) {
      const px = R.xm(vx), py = R.ym(vy);
      if (!inside(px, py)) continue;
      const tx = (px - x0) / (x1 - x0 || 1), ty = (py - y0) / (y1 - y0 || 1);
      const zb = zAt + belly * Math.sin(Math.PI * clamp(tx, 0, 1));
      const seamed = vx % cloth === 0;
      const reef = Math.abs(ty - 0.2) < 0.012 || Math.abs(ty - 0.34) < 0.012;
      const c = reef ? (vx % 3 === 0 ? ROPE[1] : P.sailLo) : seamed ? P.sailLo : mix(P.sail, P.sailLo, 0.35 * hash3(vx >> 2, vy >> 2, 0, seed));
      R.M.set(vx, vy, R.Z(zb), J(c, vx, vy, 0, seed, 0.04));
    }
}

/** A gull standing on `y`, looking along `face` (-1 or 1) of x. */
function gull(R, x, y, z, face = 1) {
  const s = R.s;
  const f = (a, b, c, d, e, g, col) => R.fill(x + face * a, x + face * b, y + c, y + d, z + e, z + g, col);
  for (const e of [-s, 0]) f(0, s, 0, s, e, e + s, 0xe0a03a);
  f(-2 * s, 2 * s, s, 3 * s, -s, s, 0xf4f4f0);
  f(-3 * s, s, 2 * s, 3 * s, -1.5 * s, 1.5 * s, 0x9aa6b0);
  f(-4 * s, -3 * s, 2 * s, 3 * s, -s, s, 0x2a2d33);
  f(s, 3 * s, 3 * s, 5 * s, -s, s, 0xf8f8f4);
  f(3 * s, 4 * s, 3 * s, 4 * s, -s / 2, s / 2, 0xe8a83a);
}

/** An iron horn cleat on y, lying along x, with a line made fast on it. */
function cleat(R, x, y, z, seed) {
  const s = R.s;
  R.fill(x - s, x + s, y, y + s, z - s / 2, z + s / 2, iron(seed));
  R.fill(x - 2 * s, x + 2 * s, y + s, y + 2 * s, z - s / 2, z + s / 2, iron(seed + 1));
}

/** The low timber that edges a quay or pier, `y` up on its blocks, along x between a and b; `gaps` are left open. */
function kerb(R, a, b, z, seed, gaps = []) {
  const s = R.s;
  const open = (x) => gaps.some(([g0, g1]) => x > g0 && x < g1);
  for (let x = R.X(a); x < R.X(b); x++) {
    const xm = R.xm(x);
    if (open(xm)) continue;
    const block = (x - R.X(a)) % R.n(1.0) < R.n(0.3);
    const joint = (x - R.X(a)) % R.n(3) === R.n(3) - 1;
    for (let k = 0; k < 2; k++) {
      const vz = R.Z(z) - 1 + k;
      if (block) R.M.set(x, R.Y(0), vz, J(0x4f3220, x, 0, vz, seed, 0.1));
      R.M.set(x, R.Y(0) + 1, vz, J(joint ? 0x4a3018 : mix(0x7d5733, 0x926a42, hash3(x >> 3, k, vz, seed)), x, 1, vz, seed + 1, 0.06));
    }
  }
}

/** A ladder of rungs between two stiles down a pier's side that faces z (`dir`), or its end when `alongX`. */
function ladder(R, x, y0, y1, z, seed) {
  const s = R.s;
  for (const e of [-0.24, 0.24]) R.fill(x + e, x + e + s, y0, y1, z, z + s, wood(0x5a3b22, seed));
  for (let y = y0 + 0.2; y < Math.min(0, y1); y += 0.3) R.fill(x - 0.24, x + 0.24 + s, y, y + s, z, z + s, wood(0x8a6238, seed + 1));
}

/** The colour of a trodden plank: paler down the middle where boots go, dark and mossy along the edges. */
function worn(tone, across, x, z, seed) {
  const r = hash3(x, z, 5, seed);
  if (across > 0.8 && r > 0.93) return 0x5f6f3e;
  if (across > 0.72) return shade(tone, 0.88 + 0.08 * hash3(x >> 2, z, 1, seed));
  return across < 0.45 ? shade(mix(tone, 0xc0a47c, 0.16), 1.02) : tone;
}

/** A lantern: brass cage round a lit glass. */
function lantern(R, x, y, z, size = 0.3) {
  const a = size / 2;
  R.fill(x - a, x + a, y, y + R.s, z - a, z + a, 0xc9a23a);
  R.fill(x - a + R.s * 0.5, x + a - R.s * 0.5, y + R.s, y + size, z - a + R.s * 0.5, z + a - R.s * 0.5, LAMP, true);
  R.fill(x - a, x + a, y + size, y + size + R.s, z - a, z + a, 0xc9a23a);
  R.fill(x - R.s / 2, x + R.s / 2, y + size + R.s, y + size + R.s * 2, z - R.s / 2, z + R.s / 2, 0x8a6a2a);
}

/** An open fish crate: silver catch on crushed ice, rope handles. */
function fishCrate(R, x, y, z, w, d, seed, full = true) {
  const hgt = 0.36;
  R.fill(x - w / 2, x + w / 2, y, y + hgt, z - d / 2, z + d / 2, (vx, vy, vz) => J((vy - R.Y(y)) % 2 ? 0x9a7446 : 0x86623a, vx, vy, vz, seed, 0.07));
  R.cut(x - w / 2 + R.s, x + w / 2 - R.s, y + R.s * 2, y + hgt + R.s, z - d / 2 + R.s, z + d / 2 - R.s);
  if (full) R.fill(x - w / 2 + R.s, x + w / 2 - R.s, y + R.s * 2, y + hgt - R.s, z - d / 2 + R.s, z + d / 2 - R.s, (vx, vy, vz) => {
    const r = hash3(vx, vy, vz, seed);
    return r > 0.62 ? 0xe8f0f4 : r > 0.3 ? 0x9fb6c4 : r > 0.12 ? 0x7f98a8 : 0x5a7486;
  });
}

/** A lobster pot: a half-round cage of withies on a slatted base. */
function lobsterPot(R, x, y, z, len, seed, along = 'x') {
  const r = 0.26;
  const n = R.n(len);
  for (let i = 0; i < n; i++) {
    const hoop = i === 0 || i === n - 1 || i % R.n(0.24) === 0;
    for (let a = -R.n(r); a <= R.n(r); a++)
      for (let b = 0; b <= R.n(r * 1.5); b++) {
        const am = a * R.s, bm = b * R.s;
        const d = Math.hypot(am / r, bm / (r * 1.5));
        const shell = d <= 1.02 && d > 0.72;
        const base = b === 0 && Math.abs(am) <= r;
        if (!base && !(shell && (hoop || (a + b + i) % 2 === 0))) continue;
        const c = base ? 0x6a4a2c : hoop ? 0x8a6a3a : J(0xb08a52, i, a, b, seed, 0.1);
        const vx = along === 'x' ? R.X(x) + i - (n >> 1) : R.X(x) + a;
        const vz = along === 'x' ? R.Z(z) + a : R.Z(z) + i - (n >> 1);
        R.M.set(vx, R.Y(y) + b, vz, c);
      }
  }
}

/** A heap of net with its cork floats. */
function netHeap(R, x, y, z, rx, ry, rz, seed, tone = 0x3f6f5a) {
  R.ball(x, y, z, rx, ry, rz, (vx, vy, vz) => {
    if (vy < R.Y(y)) return null;
    const r = hash3(vx, vy, vz, seed);
    if (r > 0.94) return 0xe07a2a;
    if (r > 0.9) return 0xf2e9d0;
    return (vx + vy + vz) % 2 ? J(tone, vx, vy, vz, seed, 0.12) : J(shade(tone, 0.72), vx, vy, vz, seed, 0.1);
  });
}

/** A net hung up to dry: a sheet of mesh between two points, sagging, weighted with floats along its foot. */
function netSheet(R, ax, ay, az, bx, by, bz, drop, seed, tone = 0x3f6f5a) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / R.s);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = lerp(ax, bx, t), z = lerp(az, bz, t);
    const top = lerp(ay, by, t) - Math.sin(t * Math.PI) * 0.25;
    const len = drop * (0.55 + 0.45 * Math.sin(t * Math.PI)) * (0.85 + 0.3 * hash3(i >> 2, 0, 0, seed));
    const rows = R.n(len);
    for (let k = 0; k <= rows; k++) {
      const vx = flo(R.ox + x / R.s), vy = flo(R.oy + top / R.s) - k, vz = flo(R.oz + z / R.s);
      if (k === 0) R.M.set(vx, vy, vz, ROPE[(i >> 1) & 1]);
      else if (k === rows && i % 4 === 0) R.M.set(vx, vy, vz, i % 8 ? 0xe07a2a : 0xf2e9d0);
      else if ((i + k) % 2 === 0) R.M.set(vx, vy, vz, J(tone, i, k, 0, seed, 0.14));
    }
  }
}

/** A marker buoy lying on deck or standing: a float on a pole with a flag. */
function markerBuoy(R, x, y, z, lean, flag, seed) {
  const top = 1.7;
  R.line(x, y, z, x + lean * top, y + top, z + lean * 0.4 * top, 0x5a4a34);
  R.ball(x + lean * 0.5, y + 0.5, z + lean * 0.2, 0.17, 0.2, 0.17, (vx, vy) => (vy % 3 === 0 ? 0xf2f2ee : flag));
  R.fill(x + lean * top, x + lean * top + 0.34, y + top - 0.28, y + top, z + lean * 0.4 * top, z + lean * 0.4 * top + R.s, J(flag, x * 10, 0, 0, seed, 0.05));
}

/** A rope fender hung over the side. */
function fender(R, x, yTop, z, len = 0.6) {
  R.post(x, z, yTop - len, yTop, 0.14, (vx, vy, vz) => J(vy % 3 === 0 ? 0x6a5a3a : 0xc4ae7a, vx, vy, vz, 4, 0.07));
  R.line(x, yTop, z, x, yTop + 0.3, z, ROPE[1]);
}

/** A life ring on a wall that faces z. */
function lifeRing(R, x, y, z) {
  const r = 0.3;
  for (let a = -R.n(r); a <= R.n(r); a++)
    for (let b = -R.n(r); b <= R.n(r); b++) {
      const d = Math.hypot(a, b) * R.s;
      if (d > r + R.s * 0.3 || d < r - R.s * 1.3) continue;
      const q = Math.atan2(b, a) / (Math.PI / 4);
      R.M.set(R.X(x) + a, R.Y(y) + b, R.Z(z), Math.abs(q - Math.round(q)) < 0.3 && Math.round(q) % 2 ? 0xc0392b : 0xf2f2ee);
    }
}

/** A coil of rope lying flat. */
function coil(R, x, y, z, r, seed) {
  for (let l = 0; l < 2; l++)
    for (let a = 0; a < 64; a++) {
      const ang = (a / 64) * Math.PI * 2;
      for (const rr of [r - l * R.s, r - R.s * 1.4 - l * R.s]) {
        if (rr < R.s) continue;
        R.M.set(flo(R.ox + (x + Math.cos(ang) * rr) / R.s), R.Y(y) + l, flo(R.oz + (z + Math.sin(ang) * rr) / R.s), J(ROPE[(a >> 2) & 1], a, l, 0, seed, 0.06));
      }
    }
}

/** A small barrel standing on end. */
function keg(R, x, y, z, r, hgt, seed) {
  const n = R.n(hgt);
  for (let i = 0; i < n; i++) {
    const bulge = 1 - 0.16 * Math.abs((i + 0.5) / n - 0.5) * 2;
    const hoop = i === 1 || i === n - 2;
    cyl(R.M, R.ox + x / R.s, R.oz + z / R.s, R.Y(y) + i, R.Y(y) + i + 1, (r * bulge) / R.s, (vx, vy, vz) => (hoop ? J(IRON, vx, vy, vz, seed, 0.08) : J((vx + vz) % 2 ? 0x8a5a30 : 0x764a28, vx, vy, vz, seed, 0.07)));
  }
}

/** A deckhouse with a planked wall, lit windows on every side, a door aft and an overhanging roof. */
function deckhouse(R, x0, x1, y0, hgt, hz, P, seed, o = {}) {
  const s = R.s;
  const trimH = Math.max(s, 0.14);
  R.fill(x0, x1, y0, y0 + hgt, -hz, hz, (vx, vy, vz) => {
    const row = vy - R.Y(y0);
    if (row < R.n(trimH)) return J(P.trim, vx, vy, vz, seed, 0.05);
    return J(row % R.n(0.3) === 0 ? shade(P.wall, 0.86) : P.wall, vx, vy, vz, seed, 0.04);
  });
  // Corner posts in the trim colour.
  for (const cx of [x0, x1 - s]) for (const cz of [-hz, hz - s]) R.fill(cx, cx + s, y0, y0 + hgt, cz, cz + s, J(P.trim, cx * 9, 0, cz * 9, seed, 0.05));
  const wy0 = y0 + hgt * 0.46, wy1 = y0 + hgt * 0.8;
  const frame = shade(P.trim, 0.8);
  // Forward windows (three lights), side windows, and a porthole in the door.
  const fw = (hz * 2 - s * 6) / 3;
  for (let i = 0; i < 3; i++) {
    const za = -hz + s * 2 + i * (fw + s);
    R.fill(x1 - s, x1, wy0 - s, wy1 + s, za - s, za + fw + s, frame);
    R.fill(x1 - s, x1, wy0, wy1, za, za + fw, WINDOW, 2);
  }
  const len = x1 - x0;
  for (const side of [-1, 1]) {
    const z = side < 0 ? -hz : hz - s;
    const n = len > 3 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const a = x0 + len * (n === 1 ? 0.42 : 0.2 + i * 0.42), b = a + len * (n === 1 ? 0.36 : 0.26);
      R.fill(a - s, b + s, wy0 - s, wy1 + s, z, z + s, frame);
      R.fill(a, b, wy0, wy1, z, z + s, WINDOW, 2);
    }
  }
  const dz = o.doorZ ?? 0;
  R.fill(x0, x0 + s, y0 + trimH, y0 + hgt * 0.86, dz - 0.36, dz + 0.36, (vx, vy, vz) => J(vz % 2 ? 0x6a4526 : 0x5a3b22, vx, vy, vz, seed, 0.06));
  R.fill(x0, x0 + s, y0 + hgt * 0.55, y0 + hgt * 0.72, dz - 0.14, dz + 0.14, WINDOW, 2);
  R.fill(x0 - s, x0, y0 + hgt * 0.42, y0 + hgt * 0.42 + s, dz + 0.22, dz + 0.22 + s, 0xc9a23a);
  // Roof: boards with an overhang, a rail, a stove pipe and the lantern.
  const ov = o.overhang ?? 0.2;
  R.fill(x0 - ov, x1 + ov * 1.6, y0 + hgt, y0 + hgt + s, -hz - ov, hz + ov, (vx, vy, vz) => J(vz % R.n(0.3) === 0 ? shade(P.roof, 0.8) : P.roof, vx, vy, vz, seed, 0.06));
  R.fill(x0 - ov + s, x1 + ov * 1.6 - s, y0 + hgt + s, y0 + hgt + s * 2, -hz - ov + s * 2, hz + ov - s * 2, (vx, vy, vz) => J(shade(P.roof, 1.12), vx, vy, vz, seed, 0.06));
  const py = y0 + hgt + s * 2;
  R.post(x0 + len * 0.25, -hz * 0.5, py, py + 0.7, s * 0.75, 0x2c2f36);
  R.fill(x0 + len * 0.25 - s, x0 + len * 0.25 + s, py + 0.7, py + 0.7 + s, -hz * 0.5 - s, -hz * 0.5 + s, 0x1c1e22);
  lantern(R, x1 - 0.2, py, hz * 0.55, Math.max(0.28, s * 2));
}

/** A windlass on its bitts, with the cable round the barrel. */
function windlass(R, x, y, w, seed) {
  for (const z of [-w / 2, w / 2 - R.s]) R.fill(x - R.s, x + R.s, y, y + 0.55, z, z + R.s, wood(0x5a3b22, seed));
  const n = R.n(w);
  for (let i = 1; i < n - 1; i++) {
    const ropey = i > n * 0.3 && i < n * 0.7;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (Math.hypot(a, b) <= 1.9) R.M.set(R.X(x) + a, R.Y(y + 0.34) + b, R.Z(-w / 2) + i, ropey ? ROPE[i & 1] : J(IRON, a, b, i, seed, 0.1));
  }
}

/** An anchor hung under the bow rail, on the side `side`. */
function anchor(R, x, y, z) {
  const c = iron(3);
  R.fill(x, x + R.s, y - 0.9, y, z, z + R.s, c);
  R.fill(x - 0.3, x + 0.3 + R.s, y - 0.9, y - 0.9 + R.s, z, z + R.s, c);
  for (const d of [-0.3, 0.3]) R.fill(x + d, x + d + R.s, y - 0.9, y - 0.62, z, z + R.s, c);
  R.fill(x - 0.2, x + 0.2 + R.s, y - 0.12, y - 0.12 + R.s, z, z + R.s, wood(0x5a3b22, 3));
}

/** A hatch over the hold: a coaming, a tarred cloth and battens. */
function hatch(R, x0, x1, y, hz, seed) {
  R.fill(x0, x1, y, y + 0.28, -hz, hz, wood(0x6a4526, seed));
  R.fill(x0 + R.s, x1 - R.s, y + 0.28, y + 0.28 + R.s, -hz + R.s, hz - R.s, (vx, vy, vz) => J((vx + vz) % 7 === 0 ? 0x3d4a50 : 0x4d5c62, vx, vy, vz, seed, 0.07));
  for (let x = x0 + 0.3; x < x1 - 0.2; x += Math.max(0.5, R.s * 3)) R.fill(x, x + R.s, y + 0.28 + R.s, y + 0.28 + R.s * 2, -hz, hz, wood(0x8a6238, seed));
}

/* ------------------------------------------------------------------ */
/* The fishing cutter                                                  */
/* ------------------------------------------------------------------ */

/**
 * A gaff cutter of the Windward fleet. Bow along +x, waterline at y 0, deck at `deck`.
 * `sails`: 'furled' (moored) or 'set' (under way). `scheme`: a paint scheme from SCHEMES.
 * The crossing stands its people at fixed spots, so the deck gear keeps to the same places at every size.
 */
export function buildFishingCutter({ L = 12.5, B = 4, s = 0.125, deck = 0.85, scheme = 'blue', sails = 'furled', seed = 1, net = true } = {}) {
  const P = SCHEMES[scheme] || SCHEMES.blue;
  const h = L / 2;
  const k = L / 12.5;
  const mastTop = deck + 0.64 * L;
  const sprit = 0.2 * L;
  const R = buildHull({
    s, L, B, P, seed, deck,
    keel: -0.95 * Math.sqrt(k), top: mastTop + 0.7, fore: sprit + 0.6, aft: 0.9, side: 0.6,
    rake: 0.32, sternRake: 0.12,
    plan: (u) => (u > 0.1 ? Math.max(0, 1 - ((u - 0.1) / 0.9) ** 2.1) ** 0.72 : u < -0.55 ? 1 - 0.28 * ((-u - 0.55) / 0.45) ** 2 : 1),
    sheer: (u) => deck + 0.48 * Math.sqrt(k) + 0.6 * k * Math.max(0, u) ** 2 + 0.22 * k * Math.max(0, -u) ** 2,
    keelY: (u) => -0.95 * Math.sqrt(k) * (1 - 0.96 * Math.max(0, (u - 0.5) / 0.5) ** 2) * (1 - 0.4 * Math.max(0, (-u - 0.6) / 0.4) ** 2),
    scuppers: [-0.3 * h, 0.3 * h, 0.3 * h],
  });
  const hb = (xm) => (B / 2) * (xm / h > 0.1 ? Math.max(0, 1 - ((xm / h - 0.1) / 0.9) ** 2.1) ** 0.72 : xm / h < -0.55 ? 1 - 0.28 * ((-xm / h - 0.55) / 0.45) ** 2 : 1);

  // Rudder and its post under the counter; stem post and bowsprit.
  R.fill(-h - 0.42, -h + 0.05, -0.8 * Math.sqrt(k), deck - 0.1, -s / 2, s / 2, wood(0x5a3b22, seed));
  R.fill(-h - 0.12, -h + 0.05, deck - 0.1, deck + 0.75, -s / 2, s / 2, wood(0x5a3b22, seed));
  R.sparX(h - 0.6, h + sprit, deck + 0.52 * Math.sqrt(k) + 0.6 * k, 0, Math.max(s * 0.9, 0.11), (x, y, z) => J(0x6a4526, x, y, z, seed, 0.07));
  const spritY = deck + 0.52 * Math.sqrt(k) + 0.6 * k;
  R.line(h + sprit - 0.1, spritY, 0, h * 0.94, 0.25, 0, IRON);

  // Wheelhouse aft.
  const hx0 = -0.77 * h, hx1 = -0.41 * h;
  const hz = Math.min(0.27 * B, hb(hx0) - 0.5);
  const hh = 1.9 * Math.pow(k, 0.35);
  deckhouse(R, hx0, hx1, deck, hh, hz, P, seed + 7);
  lifeRing(R, (hx0 + hx1) / 2 - 0.1 * k, deck + hh * 0.26, hz);
  // A name board on the other side.
  R.fill(hx0 + 0.3, hx1 - 0.3, deck + hh * 0.2, deck + hh * 0.34, -hz - s, -hz, (x, y, z) => ((x * 7 + y * 3) % 5 === 0 ? 0xf2e9d0 : shade(P.trim, 0.7)));

  // Mast, boom and gaff.
  const mx = 0.16 * h;
  const boomY = deck + hh + 0.75;
  const boomAft = -0.7 * h;
  mast(R, mx, 0, deck, mastTop, Math.max(0.15, 0.17 * Math.sqrt(k)), seed + 9);
  R.sparX(boomAft, mx - 0.1, boomY, 0, Math.max(s * 0.8, 0.09), (x, y, z) => J(0x6a4526, x, y, z, seed, 0.07));
  // Crutch that carries the boom over the wheelhouse.
  R.fill(hx0 + 0.3, hx0 + 0.3 + s, deck + hh + s * 2, boomY - s, -s / 2, s / 2, wood(0x5a3b22, seed));
  const rope = 0x4a3c2c;
  if (sails === 'set') {
    const throat = [mx - 0.18, deck + 0.64 * L * 0.7], peak = [-0.36 * h, mastTop - 0.15];
    R.line(throat[0], throat[1], 0, peak[0], peak[1], 0, 0x6a4526, 1);
    sail(R, [[mx - 0.2, boomY + 0.15], throat, peak, [boomAft + 0.15, boomY + 0.15]], 0.5 * k, P, seed + 11, 0.05);
    sail(R, [[h + sprit - 0.2, spritY + 0.2], [mx + 0.25, mastTop - 0.9], [mx + 1.1 * k, deck + 1.5 * k]], -0.4 * k, P, seed + 12, -0.05);
    // Pennant at the masthead, streaming aft.
    for (let i = 0; i < R.n(1.5); i++) R.M.set(R.X(mx) - 2 - i, R.Y(mastTop + 0.35) + (i % 5 === 4 ? 1 : 0) - flo(i / 6), R.Z(0), i % 4 === 3 ? shade(P.pennant, 0.8) : P.pennant);
    for (let i = 0; i < R.n(1.5); i++) R.M.set(R.X(mx) - 2 - i, R.Y(mastTop + 0.35) + 1 - flo(i / 6), R.Z(0), P.pennant);
  } else {
    furled(R, boomAft + 0.3, mx - 0.25, boomY + Math.max(0.2, s * 1.6), 0, Math.max(0.19, s * 1.5), P, seed + 11);
    // The gaff lowered on top of the roll, and the jib bundled at the stem head.
    R.sparX(boomAft + 0.9, mx - 0.2, boomY + Math.max(0.46, s * 3.6), 0, Math.max(s * 0.6, 0.07), (x, y, z) => J(0x6a4526, x, y, z, seed, 0.07));
    furled(R, h * 0.62, h + sprit * 0.5, spritY + 0.2, 0, Math.max(0.12, s * 1.1), P, seed + 12);
    for (let i = 0; i < R.n(0.9); i++) R.M.set(R.X(mx) - 2 - flo(i * 0.5), R.Y(mastTop + 0.35) - flo(i * 0.8), R.Z(0), P.pennant);
  }
  // Standing rigging: forestay, shrouds to both rails, a topping lift to the boom end.
  R.line(mx + 0.1, mastTop - 0.5, 0, h + sprit - 0.1, spritY + 0.12, 0, rope);
  for (const side of [-1, 1]) for (const dx of [-0.5 * k, 0.35 * k]) R.line(mx, mastTop * 0.8, 0, mx + dx, deck + 0.55, side * (hb(mx + dx) - s * 1.5), rope);
  R.line(mx - 0.1, mastTop - 0.3, 0, boomAft, boomY + (sails === 'set' ? 0.2 : 0.5), 0, rope);
  // Masthead lantern and the side lights on the wheelhouse.
  lantern(R, mx + 0.3, mastTop * 0.62, 0, Math.max(0.24, s * 2));
  R.fill(hx1 - 0.3, hx1 - 0.3 + s * 2, deck + hh * 0.84, deck + hh * 0.84 + s * 2, hz, hz + s, 0x4fe08a, true);
  R.fill(hx1 - 0.3, hx1 - 0.3 + s * 2, deck + hh * 0.84, deck + hh * 0.84 + s * 2, -hz - s, -hz, 0xff5a4a, true);

  // The hold's hatch, the windlass and the anchor.
  hatch(R, -0.2 * h, 0.02 * h, deck, 0.17 * B, seed + 13);
  windlass(R, 0.86 * h, deck, Math.min(1.1 * k, hb(0.86 * h) * 1.4), seed + 14);
  anchor(R, 0.8 * h, deck + 0.35, hb(0.8 * h) + s);
  // Deck gear: fish crates by the mast, pots, a net heap with its floats, a keg, coiled line.
  fishCrate(R, 0.44 * h, deck, -0.2 * B, 1.0 * k, 0.8 * k, seed + 15);
  fishCrate(R, 0.44 * h + 0.1, deck + 0.36, -0.2 * B + 0.05, 0.9 * k, 0.7 * k, seed + 16, false);
  fishCrate(R, -0.15 * h, deck, 0.31 * B, 0.9 * k, 0.66 * k, seed + 17);
  netHeap(R, -0.08 * h, deck, -0.3 * B, 0.75 * k, 0.5 * k, 0.45 * k, seed + 18);
  keg(R, -0.32 * h, deck, -0.34 * B, 0.3, 0.8, seed + 19);
  coil(R, 0.66 * h, deck, 0.1 * B, 0.36 * k, seed + 20);
  lobsterPot(R, 0.3 * h, deck, 0.32 * B, 0.8, seed + 21);
  if (sails !== 'set') {
    lobsterPot(R, 0.3 * h + 0.1, deck + 0.42, 0.32 * B - 0.05, 0.8, seed + 22);
    // Marker buoys stowed against the wheelhouse, flags up.
    markerBuoy(R, hx0 - 0.25, deck, -0.2 * B, -0.12, 0xe07a2a, seed);
    markerBuoy(R, hx0 - 0.3, deck, 0.18 * B, -0.2, 0xc0392b, seed + 1);
    // A net drying from the forestay.
    if (net) netSheet(R, mx + 0.5, deck + 3.1 * k, 0, h * 0.82, deck + 1.5 * k, 0, 1.5 * k, seed + 23);
  }
  // Fenders along both sides, hung from the rail.
  for (const fx of [-0.52, -0.18, 0.2]) for (const side of [-1, 1]) fender(R, fx * h, deck + 0.3, side * (hb(fx * h) + s * 1.6), 0.62);
  return bundle([R.entry()]);
}

const cutters = new Map();
/** The fleet's cutters, built once each: the village, the crossing and the fishing grounds show the same boats. */
export function fishingCutter(scheme = 'blue', sails = 'furled') {
  const key = `${scheme}|${sails}`;
  if (!cutters.has(key)) cutters.set(key, sails === 'set' ? buildFishingCutter({ L: 19, B: 5.6, s: 0.16, deck: 1.6, scheme, sails }) : buildFishingCutter({ scheme, seed: key.length + scheme.charCodeAt(0) }));
  return cutters.get(key);
}

/**
 * A rowboat: clinker strakes, ribs, floor boards, three thwarts and stern sheets, rowlocks, a pair of oars, the
 * painter coiled in the bow. Bow along +x. Upright, y 0 is her waterline (the keel 0.3 below it, so on a beach she
 * settles into the sand). `scale` sizes her, `lift` raises her, `alongZ` turns her bow to +z. `upturned`: laid keel-up for the winter, gunwales on the ground at y 0, oars beside her.
 */
export function buildRowboat(opts = {}) {
  const { scale = 1, lift = 0, alongZ = false } = opts;
  const parts = rowboatParts(opts);
  for (const p of parts) {
    if (scale !== 1) p.geo.scale(scale, scale, scale);
    if (alongZ) p.geo.rotateY(Math.PI / 2);
    if (lift) p.geo.translate(0, lift, 0);
    p.geo.computeBoundingBox();
    p.geo.computeBoundingSphere();
  }
  return parts;
}

function rowboatParts({ L = 4.2, B = 1.6, scheme = 'plain', seed = 5, upturned = false, gear = true }) {
  const P = SCHEMES[scheme] || SCHEMES.plain;
  const s = 0.0625, deck = 0.12;
  const k = L / 4.2;
  const h = L / 2;
  const sheer = (u) => deck + 0.36 * k + 0.2 * k * Math.max(0, u) ** 2 + 0.06 * k * Math.max(0, -u) ** 2;
  const plan = (u) => (u > 0 ? Math.max(0, 1 - u ** 2.2) ** 0.7 : 1 - 0.25 * u * u);
  const R = buildHull({
    s, L, B, P, seed, deck, keel: -0.3 * k, top: 1.0 * k, fore: 0.4, aft: 0.3, side: 0.7, rake: 0.5, sternRake: 0.1, bilge: 0.5, boot: 0.05, bandStripe: false,
    sheerStrake: 0.13, ribs: 0.42, plan, sheer,
    keelY: (u) => -0.3 * k * (1 - 0.9 * Math.max(0, (u - 0.4) / 0.6) ** 2),
    deckTones: [0x9a7446, 0x8a6238, 0xa58050],
  });
  const M = R.M;
  const hb = (x) => (B / 2) * plan(x / h);
  if (upturned) {
    // Turn her over: the gunwale's lowest point comes to rest on the ground.
    let top = 0;
    for (let y = M.sy - 1; y > 0 && !top; y--) for (let i = 0; i < M.sx * M.sz && !top; i++) if (M.has(i % M.sx, y, flo(i / M.sx))) top = y;
    const flipped = new Int32Array(M.data.length);
    for (let z = 0; z < M.sz; z++) for (let y = 0; y <= top; y++) for (let x = 0; x < M.sx; x++) flipped[M.idx(x, top - y, z)] = M.data[M.idx(x, y, z)];
    M.data.set(flipped);
    R.oy = 0;
    // Keel and bilge runners along her bottom, a patch where a plank was let in, and the oars on the sand.
    for (let x = 0; x < M.sx; x++) for (const [dz, c] of [[0, 0x3a2a1c], [-1, 0x3a2a1c], [R.n(0.34), 0x5a3b22], [-R.n(0.34) - 1, 0x5a3b22]]) {
      const z = R.oz + dz;
      for (let y = M.sy - 1; y >= 0; y--) if (M.has(x, y, z)) { if (dz === 0 || dz === -1 || Math.abs(R.xm(x)) < h * 0.55) M.set(x, y + (dz === 0 || dz === -1 ? 1 : 0), z, J(c, x, y, z, seed, 0.08)); break; }
    }
    for (const side of [-1, 1]) {
      const z = side * (B / 2 + 0.3);
      R.line(-h * 0.7, s * 1.5, z, h * 0.5, s * 1.5, z + side * 0.12, (x, y, zz) => J(0x9a6c3f, x, y, zz, seed, 0.06), 2);
      R.fill(h * 0.5, h * 0.5 + 0.55, 0, s * 2, z + side * 0.12 - 0.1, z + side * 0.12 + 0.1, (x, y, zz) => J(0xb88a58, x, y, zz, seed, 0.06));
    }
    return bundle([R.entry()]);
  }
  // Thwarts on their risers, stern sheets and a breasthook in the bow.
  const seatY = deck + 0.2 * k;
  for (const x of [-0.18 * h, 0.3 * h]) R.fill(x - 0.13, x + 0.13, seatY, seatY + s, -hb(x) + 0.1, hb(x) - 0.1, wood(0xa57a46, seed));
  R.fill(-h + 0.12, -h + 0.62, seatY, seatY + s, -hb(-h + 0.3) + 0.12, hb(-h + 0.3) - 0.12, wood(0xa57a46, seed));
  for (let x = 0.7 * h; x < 0.9 * h; x += s) R.fill(x, x + s, sheer(x / h) - s * 2, sheer(x / h) - s, -hb(x) + s * 2, hb(x) - s * 2, wood(0x8a6238, seed));
  // Rowlocks, and a ring in the stem for the painter.
  for (const side of [-1, 1]) {
    const z = side * (hb(0.05 * h) - 0.06);
    for (const dx of [-0.05, 0.05]) R.fill(0.05 * h + dx - s / 2, 0.05 * h + dx + s / 2, sheer(0) , sheer(0) + 0.12, z - s / 2, z + s / 2, IRON);
  }
  if (gear) {
    // Oars shipped along the thwarts, blades forward; the painter coiled in the bow; a bailer and a small anchor aft.
    for (const side of [-1, 1]) {
      R.line(-0.72 * h, seatY + s * 2, side * 0.26, 0.62 * h, seatY + s * 3, side * 0.36, (x, y, z) => J(0xc8a878, x, y, z, seed, 0.05), 1);
      R.fill(0.42 * h, 0.42 * h + 0.5, seatY + s * 2, seatY + s * 3, side * 0.36 - 0.08, side * 0.36 + 0.08, (x, y, z) => J(0xb89460, x, y, z, seed, 0.05));
    }
    coil(R, 0.58 * h, deck, 0, 0.2, seed + 2);
    R.rope(0.6 * h, deck + s, 0.1, 0.9 * h, sheer(0.9) - s * 2, 0, 0.02);
    R.post(-0.5 * h, 0.22, deck, deck + 0.22, 0.12, wood(0x7a5632, seed));
    R.post(-0.5 * h, 0.22, deck + 0.16, deck + 0.22, 0.07, 0x4f8fb0);
    R.fill(-0.62 * h, -0.62 * h + s, deck, deck + 0.3, -0.3, -0.3 + s, IRON);
    R.fill(-0.62 * h - 0.14, -0.62 * h + 0.14 + s, deck, deck + s, -0.3, -0.3 + s, IRON);
  }
  return bundle([R.entry()]);
}

/** Windward's tenders are the same rowboat, with a hand net aboard. */
export function buildSkiff(scheme = 'green', seed = 5) {
  return buildRowboat({ scheme, seed });
}

/* ------------------------------------------------------------------ */
/* The charter vessel                                                  */
/* ------------------------------------------------------------------ */

/**
 * Where the charter vessel's working deck lies in her own space: bow on +x, deck `deck` above her waterline.
 * The den stands her so this rectangle is its walkable deck, and keeps hunters off `solid` (the hatch, the winch,
 * the crate stack and the mainmast).
 */
export const CHARTER_VESSEL = {
  L: 47, B: 11, deck: 1.25,
  work: { x0: -16.75, x1: 12.25, hz: 5 },
  solid: [
    { x0: 2.2, x1: 6.2, z0: -1.6, z1: 1.6 },
    { x0: -15.6, x1: -13.6, z0: -1.9, z1: 1.9 },
    { x0: -7.2, x1: -5.4, z0: -1.1, z1: 1.1 },
    { x0: 8.6, x1: 9.8, z0: -0.6, z1: 0.6 },
  ],
};

/**
 * The long vessel that lies at the Windward fishing grounds: a clear working deck between a raised foredeck and a
 * quarterdeck with the cabin under it, two masts with the sails furled, a stern gallows with the trawl hung from it.
 */
export function buildCharterVessel() {
  const V = CHARTER_VESSEL;
  const P = SCHEMES.blue;
  const s = 0.25;
  const { L, B, deck } = V;
  const h = L / 2;
  const fore = deck + 1.0, quarter = deck + 1.5;
  const fx = 13.5, qx = -17.5;
  const plan = (u, xm) => (xm > fx ? Math.max(0, 1 - ((xm - fx) / (h - fx)) ** 2.0) ** 0.75 : xm < qx ? 1 - 0.2 * ((qx - xm) / (h + qx)) ** 2 : 1);
  const deckAt = (xm) => (xm > fx ? fore : xm < qx ? quarter : deck);
  const R = buildHull({
    s, L, B, P, seed: 41, deck, deckAt,
    keel: -2.5, top: quarter + 1.5, fore: 0.6, aft: 1.2, side: 0.8,
    rake: 0.5, sternRake: 0.16, bilge: 0.42, turn: 0.42, boot: 0.4,
    plan,
    sheer: (u, xm) => deckAt(xm) + 1.0 + (xm > fx ? 0.9 * ((xm - fx) / (h - fx)) ** 2 : 0) + (xm < qx ? 0.3 * ((qx - xm) / (h + qx)) ** 2 : 0),
    keelY: (u) => -2.5 * (1 - 0.97 * Math.max(0, (u - 0.55) / 0.45) ** 2) * (1 - 0.35 * Math.max(0, (-u - 0.7) / 0.3) ** 2),
    scuppers: [-15, 12, 4.5],
    deckTones: [0xb49462, 0xad8d5c, 0xb99967, 0xa88858],
  });
  // Rudder.
  R.fill(-h - 0.9, -h + 0.1, -2.2, 0.6, -s / 2, s / 2, wood(0x5a3b22, 41));

  // Everything finer than the hull's planks is built at half its voxel size, in pieces.
  const f = 0.125;
  const rigs = [R];
  const fine = (x0, y0, z0, x1, y1, z1) => {
    const r = new Rig(f, x0, y0, z0, x1, y1, z1);
    rigs.push(r);
    return r;
  };
  const hb = (xm) => (B / 2) * plan(0, xm);

  // The quarterdeck's bulkhead: cabin door, lit windows, two stairways up, kegs and a lantern each side.
  {
    const D = fine(qx - 0.3, deck, -5.2, qx + 1.7, quarter + 2.6, 5.2);
    D.fill(qx, qx + f, deck, quarter, -4.9, 4.9, (x, y, z) => J(y % 3 === 0 ? shade(P.wall, 0.86) : P.wall, x, y, z, 43, 0.04));
    D.fill(qx, qx + f, deck, deck + 0.2, -4.9, 4.9, J(P.trim, 1, 1, 1, 43, 0.03));
    D.fill(qx, qx + f * 2, quarter - 0.16, quarter, -4.9, 4.9, wood(0x8a5a30, 43));
    D.fill(qx, qx + f, deck + 0.2, quarter - 0.2, -0.45, 0.45, (x, y, z) => J(z % 2 ? 0x6a4526 : 0x5a3b22, x, y, z, 43, 0.06));
    D.fill(qx, qx + f, deck + 0.85, deck + 1.1, -0.18, 0.18, WINDOW, 2);
    for (const side of [-1, 1]) {
      D.fill(qx, qx + f, deck + 0.62, deck + 1.12, side * 1.15 - 0.36, side * 1.15 + 0.36, shade(P.trim, 0.8));
      D.fill(qx, qx + f, deck + 0.7, deck + 1.05, side * 1.15 - 0.28, side * 1.15 + 0.28, WINDOW, 2);
      // Stairway of five treads against the bulkhead.
      for (let i = 0; i < 6; i++) D.fill(qx + i * 0.01, qx + 1.35 - i * 0.22, deck + i * 0.25, deck + i * 0.25 + 0.12, side * 3.3 - 0.55, side * 3.3 + 0.55, wood(0x8a6238, 44 + i));
      for (const e of [-0.55, 0.55 - f]) D.line(qx + 1.3, deck + 0.9, side * 3.3 + e, qx + 0.05, quarter + 0.9, side * 3.3 + e, 0x5a3b22);
      lantern(D, qx + 0.3, deck + 1.02, side * 2.15, 0.26);
      D.fill(qx, qx + 0.3, deck + 0.98, deck + 1.02, side * 2.15 - 0.03, side * 2.15 + 0.03, IRON);
      keg(D, qx + 0.5, deck, side * 4.3, 0.34, 0.85, 45);
    }
    netHeap(D, qx + 0.6, deck, -2.0, 0.55, 0.45, 0.6, 80);
    // Rail along the break of the quarterdeck.
    for (let z = -4.8; z <= 4.8; z += 0.8) if (Math.abs(Math.abs(z) - 3.3) > 0.6) D.fill(qx - 0.1, qx, quarter, quarter + 0.85, z, z + f, wood(0x6a4526, 46));
    for (const [a, b] of [[-4.8, -3.9], [-2.7, 2.7], [3.9, 4.9]]) D.fill(qx - 0.12, qx + f, quarter + 0.85, quarter + 0.98, a, b, wood(0x8a5a30, 46));
  }
  // On the quarterdeck: the wheel and binnacle, a skylight, the mizzen with its furled sail, stern lanterns and ensign.
  {
    const D = fine(-h - 1.4, quarter, -4.6, qx - 0.3, quarter + 11.5, 4.6);
    const wx = qx - 2.2;
    D.fill(wx - 0.1, wx + 0.1, quarter, quarter + 0.75, -0.1, 0.1, wood(0x5a3b22, 47));
    for (let a = 0; a < 48; a++) {
      const ang = (a / 48) * Math.PI * 2;
      D.M.set(D.X(wx) + 1, flo(D.oy + (quarter + 0.95 + Math.sin(ang) * 0.5) / f), flo(D.oz + (Math.cos(ang) * 0.5) / f), a % 6 === 0 ? 0xc9a23a : 0x7a4e2c);
      if (a % 6 === 0) D.line(wx + f, quarter + 0.95, 0, wx + f, quarter + 0.95 + Math.sin(ang) * 0.66, Math.cos(ang) * 0.66, 0x8a5a30);
    }
    D.fill(wx + 0.7, wx + 1.05, quarter, quarter + 0.8, -0.18, 0.18, wood(0x6a4526, 48));
    D.fill(wx + 0.74, wx + 1.0, quarter + 0.8, quarter + 0.95, -0.14, 0.14, 0xc9a23a);
    // Skylight.
    D.fill(qx - 1.3, qx - 0.5, quarter, quarter + 0.3, -1.0, 1.0, wood(0x6a4526, 49));
    D.fill(qx - 1.2, qx - 0.6, quarter + 0.3, quarter + 0.3 + f, -0.9, 0.9, (x, y, z) => (z % 4 === 0 ? 0x5a3b22 : WINDOW), 2);
    // Mizzen.
    const mz = -h + 2.6;
    mast(D, mz, 0, quarter, quarter + 10.5, 0.2, 51);
    D.sparX(-h - 1.2, mz - 0.1, quarter + 2.3, 0, 0.1, (x, y, z) => J(0x6a4526, x, y, z, 51, 0.07));
    furled(D, -h - 0.9, mz - 0.3, quarter + 2.52, 0, 0.2, P, 52);
    for (const side of [-1, 1]) for (const dx of [-0.7, 0.6]) D.line(mz, quarter + 8.4, 0, mz + dx, quarter + 0.9, side * 4.2, 0x4a3c2c);
    D.line(mz, quarter + 10.2, 0, -h - 1.1, quarter + 2.9, 0, 0x4a3c2c);
    for (const side of [-1, 1]) {
      D.fill(-h + 0.5, -h + 0.5 + f, quarter + 0.9, quarter + 1.9, side * 3.4, side * 3.4 + f, IRON);
      lantern(D, -h + 0.5, quarter + 1.9, side * 3.4, 0.36);
    }
    // Ensign on a staff at the taffrail.
    D.fill(-h + 0.2, -h + 0.2 + f, quarter + 0.9, quarter + 3.4, 0, f, 0x6a4526);
    for (let i = 0; i < 12; i++) for (let j = 0; j < 7; j++) D.M.set(D.X(-h + 0.2) - 1 - i, D.Y(quarter + 3.3) - j - flo(i / 4), D.Z(0), j === 3 || i === 5 ? 0xf2e9d0 : P.pennant);
  }
  // The foredeck: bulkhead with a store door, pots stacked against it, a ladder, the windlass, anchors and bowsprit.
  {
    const D = fine(fx - 1.6, deck, -5.2, h + 4.6, fore + 3.4, 5.2);
    D.fill(fx - f, fx, deck, fore, -4.9, 4.9, (x, y, z) => J(y % 3 === 0 ? shade(P.wall, 0.86) : P.wall, x, y, z, 53, 0.04));
    D.fill(fx - f, fx, deck, deck + 0.2, -4.9, 4.9, J(P.trim, 1, 1, 1, 43, 0.03));
    D.fill(fx - f * 2, fx, fore - 0.16, fore, -4.9, 4.9, wood(0x8a5a30, 53));
    D.fill(fx - f, fx, deck + 0.2, fore - 0.2, 2.4, 3.2, (x, y, z) => J(z % 2 ? 0x6a4526 : 0x5a3b22, x, y, z, 53, 0.06));
    for (let i = 0; i < 4; i++) D.fill(fx - 0.3, fx, deck + 0.22 + i * 0.25, deck + 0.3 + i * 0.25, -0.4, 0.4, wood(0x8a6238, 54));
    for (const e of [-0.4, 0.4 - f]) D.fill(fx - 0.3, fx - 0.3 + f, deck, fore + 0.9, e, e + f, wood(0x5a3b22, 54));
    // Lobster pots three high, crates of bait.
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) lobsterPot(D, fx - 0.5, deck + j * 0.42, -4.3 + i * 0.75 + j * 0.2, 0.9, 55 + i + j, 'x');
    fishCrate(D, fx - 0.6, deck, -1.6, 0.9, 0.8, 57);
    fishCrate(D, fx - 0.55, deck + 0.36, -1.55, 0.9, 0.8, 58, false);
    keg(D, fx - 0.5, deck, 4.2, 0.34, 0.85, 59);
    for (let z = -4.8; z <= 4.8; z += 0.8) if (Math.abs(z) > 0.6) D.fill(fx, fx + 0.1, fore, fore + 0.8, z, z + f, wood(0x6a4526, 46));
    for (const [a, b] of [[-4.9, -0.5], [0.5, 4.9]]) D.fill(fx - f, fx + 0.12, fore + 0.8, fore + 0.92, a, b, wood(0x8a5a30, 46));
    windlass(D, fx + 4.6, fore, 2.4, 60);
    coil(D, fx + 2.4, fore, 2.2, 0.55, 61);
    coil(D, fx + 2.6, fore, -2.3, 0.45, 62);
    for (const side of [-1, 1]) anchor(D, fx + 6.2, fore + 0.7, side * (hb(fx + 6.2) + 0.06));
    D.sparX(h - 2.4, h + 4.2, fore + 1.7, 0, 0.16, (x, y, z) => J(0x6a4526, x, y, z, 63, 0.07));
    D.line(h + 4.1, fore + 1.6, 0, h - 0.2, 0.5, 0, IRON);
    furled(D, h - 0.6, h + 3.2, fore + 2.02, 0, 0.15, P, 64);
    lantern(D, h - 1.2, fore + 1.95, 0, 0.3);
  }
  // Mainmast on the working deck, with its fife rail, boom, furled sail and rigging.
  {
    const mx = 9.2;
    const top = deck + 15;
    const D = fine(-3.4, deck, -5.3, h + 4.3, top + 0.8, 5.3);
    mast(D, mx, 0, deck, top, 0.27, 65);
    for (const [dx, dz] of [[-0.45, -0.45], [-0.45, 0.45], [0.45, -0.45], [0.45, 0.45]]) D.fill(mx + dx - 0.05, mx + dx + 0.05, deck, deck + 0.75, dz - 0.05, dz + 0.05, wood(0x5a3b22, 66));
    for (const dz of [-0.45, 0.45]) D.fill(mx - 0.5, mx + 0.5, deck + 0.7, deck + 0.8, dz - 0.06, dz + 0.06, wood(0x8a5a30, 66));
    for (const dx of [-0.45, 0.45]) D.fill(mx + dx - 0.06, mx + dx + 0.06, deck + 0.7, deck + 0.8, -0.5, 0.5, wood(0x8a5a30, 66));
    D.sparX(-2.6, mx - 0.1, deck + 3.2, 0, 0.12, (x, y, z) => J(0x6a4526, x, y, z, 65, 0.07));
    furled(D, -2.2, mx - 0.35, deck + 3.48, 0, 0.27, P, 67);
    D.sparX(-0.8, mx - 0.3, deck + 3.84, 0, 0.08, (x, y, z) => J(0x6a4526, x, y, z, 65, 0.07));
    // Crosstrees and a crow's nest.
    D.fill(mx - 0.1, mx + 0.1, deck + 10.4, deck + 10.5, -1.5, 1.5, wood(0x5a3b22, 68));
    D.post(mx, 0, deck + 10.5, deck + 10.6, 0.7, wood(0x6a4526, 68));
    for (let a = 0; a < 40; a++) D.fill(mx + Math.cos(a * 0.157) * 0.7, mx + Math.cos(a * 0.157) * 0.7 + f, deck + 10.6, deck + 11.3, Math.sin(a * 0.157) * 0.7, Math.sin(a * 0.157) * 0.7 + f, a % 5 === 0 ? 0x5a3b22 : wood(0x8a6238, 68));
    const rope = 0x4a3c2c;
    for (const side of [-1, 1]) {
      for (const dx of [-1.1, -0.2, 0.7]) D.line(mx, deck + 10.4, side * 1.4, mx + dx, deck + 1.1, side * 5.05, rope);
      // Ratlines up the after pair of shrouds.
      for (let y = 1.8; y < 10; y += 0.55) {
        const t = (y - 1.1) / 9.3;
        D.line(mx - 1.1 * (1 - t), deck + y, side * lerp(5.05, 1.4, t), mx - 0.2 * (1 - t), deck + y, side * lerp(5.05, 1.4, t), rope);
      }
      D.line(mx, top - 0.6, 0, mx - 0.3, deck + 10.5, side * 1.45, rope);
    }
    D.line(mx + 0.1, top - 0.8, 0, h + 4.1, fore + 1.85, 0, rope);
    D.line(mx + 0.1, deck + 10.2, 0, h - 0.8, fore + 1.1, 0, rope);
    D.line(mx - 0.1, top - 0.4, 0, -2.6, deck + 3.7, 0, rope);
    lantern(D, mx + 0.42, deck + 5.2, 0, 0.32);
    for (let i = 0; i < 14; i++) for (let j = 0; j < 4 - flo(i / 5); j++) D.M.set(D.X(mx) - 2 - i, D.Y(top + 0.5) - j - flo(i / 7), D.Z(0), P.pennant);
  }
  // The hold's hatch amidships, with a catch laid out on it.
  {
    const D = fine(2, deck, -1.8, 6.4, deck + 1.4, 1.8);
    hatch(D, 2.4, 6.0, deck, 1.4, 69);
    fishCrate(D, 3.3, deck + 0.42, -0.6, 1.0, 0.8, 70);
    fishCrate(D, 3.4, deck + 0.42, 0.55, 1.0, 0.8, 71);
    fishCrate(D, 4.8, deck + 0.42, 0.1, 1.0, 0.8, 72, false);
    coil(D, 5.4, deck + 0.42, -0.8, 0.34, 73);
  }
  // A stack of fish crates and a keg by the helm.
  {
    const D = fine(-7.4, deck, -1.3, -5.2, deck + 1.6, 1.3);
    fishCrate(D, -6.7, deck, -0.5, 0.9, 0.8, 74);
    fishCrate(D, -6.7, deck, 0.45, 0.9, 0.8, 75);
    fishCrate(D, -6.65, deck + 0.36, -0.05, 0.9, 0.8, 76);
    fishCrate(D, -6.6, deck + 0.72, -0.1, 0.9, 0.8, 77, false);
    keg(D, -5.75, deck, 0.2, 0.32, 0.82, 78);
  }
  // The net winch and, over the stern rail, the gallows with the trawl hung up to dry.
  {
    const D = fine(-16, deck, -5.2, -13.2, deck + 4.6, 5.2);
    for (const z of [-1.7, 1.7 - f]) D.fill(-15.2, -14.0, deck, deck + 1.0, z, z + f * 1.5, wood(0x5a3b22, 79));
    for (let i = 0; i < 26; i++) for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
      if (Math.hypot(a, b) > 4.2) continue;
      const net = Math.hypot(a, b) > 2;
      D.M.set(D.X(-14.6) + a, D.Y(deck + 0.75) + b, D.Z(-1.6) + i, net ? ((a + b + i) % 2 ? 0x3f6f5a : 0x2f5646) : J(IRON, a, b, i, 79, 0.1));
    }
    D.fill(-14.7, -14.5, deck + 0.7, deck + 0.82, -2.05, -1.7, IRON);
    D.fill(-14.7, -14.5, deck + 0.4, deck + 0.82, -2.1, -2.0, 0xc9a23a);
    // Nets drying along both rails, hung from the cap.
    for (const side of [-1, 1]) netSheet(D, -15.8, deck + 1.05, side * 4.86, -13.4, deck + 1.05, side * 4.86, 0.8, 81 + side);
  }
  // Marker buoys stood against the foredeck's bulkhead.
  {
    const D = fine(12.2, deck, 1.0, 13.5, deck + 2.2, 2.2);
    markerBuoy(D, 13.2, deck, 1.3, -0.1, 0xe07a2a, 83);
    markerBuoy(D, 13.25, deck, 1.7, -0.14, 0xe6b73c, 84);
    markerBuoy(D, 13.2, deck, 2.0, -0.06, 0xc0392b, 85);
  }
  // Along each rail: lanterns on the cap, rods stood ready in their racks, bait buckets and coiled lines.
  for (const side of [-1, 1]) {
    const D = fine(-16.2, deck, Math.min(side * 4.5, side * 5.5), 12.6, deck + 3.0, Math.max(side * 4.5, side * 5.5));
    for (const x of [-9, -1.5, 6]) {
      D.fill(x - f / 2, x + f / 2, deck + 1.0, deck + 1.7, side * 5.2 - f / 2, side * 5.2 + f / 2, IRON);
      lantern(D, x, deck + 1.7, side * 5.2, 0.3);
    }
    for (let i = 0, x = -14.6; x < 11.5; x += 2.9, i++) {
      if (i % 2 === 0) {
        // A rack of two rods leant in the angle of the bulwark, a bait bucket by it.
        D.fill(x - 0.5, x + 0.5, deck + 0.62, deck + 0.7, side * 4.94 - f / 2, side * 4.94 + f / 2, wood(0x6a4526, 90));
        for (const dx of [-0.3, 0.3]) {
          D.line(x + dx, deck, side * 4.72, x + dx + 0.5 * Math.sign(dx), deck + 1.9, side * 4.98, 0x7a5632);
          D.fill(x + dx - f / 2, x + dx + f / 2, deck + 0.4, deck + 0.52, side * 4.7 - f, side * 4.7, 0xc9a23a);
        }
        D.post(x + 0.95, side * 4.78, deck, deck + 0.3, 0.15, wood(0x7a5632, 91 + i));
        D.post(x + 0.95, side * 4.78, deck + 0.24, deck + 0.3, 0.1, i % 4 ? 0x4f8fb0 : 0x9fb6c4);
      } else coil(D, x, deck, side * 4.72, 0.24, 92 + i);
    }
  }
  return bundle(rigs.map((r) => r.entry()));
}

/** Where the charter vessel's rail lanterns hang, in her own space: [x, y above the deck, z]. */
export const CHARTER_LAMPS = [-9, -1.5, 6].flatMap((x) => [[x, 1.85, -5.2], [x, 1.85, 5.2]]);

/* ------------------------------------------------------------------ */
/* Piers                                                               */
/* ------------------------------------------------------------------ */

const PLANK = [0x9a6c3f, 0x8a5e35, 0xa5774a, 0x7f5530, 0xb08050];

function pile(R, x, z, bottom, top, seed, waterline, wrap = false) {
  const s = R.s;
  for (let y = R.Y(bottom); y < R.Y(top); y++) {
    const ym = R.ym(y) - waterline;
    cyl(R.M, R.ox + x / s, R.oz + z / s, y, y + 1, (ym < -1.2 ? 0.27 : 0.23) / s, (vx, vy, vz) => {
      const r = hash3(vx, vy, vz, seed);
      if (ym < 0.12 && ym > -0.28) return J(r > 0.3 ? 0x3a7a44 : 0x2f5f3a, vx, vy, vz, seed, 0.12);
      if (ym <= -0.28) return r > 0.84 ? (r > 0.93 ? 0xd2cfbe : 0xa09c8c) : J(mix(0x4a4a38, 0x3f5a42, hash3(vx, vy >> 2, vz, seed)), vx, vy, vz, seed, 0.1);
      if (ym < 0.45) return J(mix(0x4a3a2a, 0x5a4a34, r), vx, vy, vz, seed, 0.08);
      return J(mix(0x6a4a2c, 0x8a6238, hash3(vx >> 1, vy >> 3, vz >> 1, seed)), vx, vy, vz, seed, 0.07);
    });
  }
  // End grain on top, and an iron band under it.
  R.post(x, z, top, top + s, 0.2, (vx, vy, vz) => J(0xa5855a, vx, vy, vz, seed, 0.08));
  R.post(x, z, top - 0.3, top - 0.3 + s, 0.27, iron(seed));
  if (wrap) for (let k = 0; k < 3; k++) R.post(x, z, top - 0.62 + k * s, top - 0.62 + (k + 1) * s, 0.28, (vx, vy, vz) => J(lay(vx - vz, k), vx, vy, vz, seed, 0.06));
}

/**
 * One length of Windward's piers: 6 m of planked walkway on a pair of piles, long axis on x, the deck top at y 0
 * and the origin at its centre. `rope`: which sides ([-z, +z]) carry the rope rail. `berth`: -1 or 1 makes that
 * side a berth instead (bollards, a ladder to the water, fenders; `tie` puts a stanchion at its -x / +x end for the
 * neighbouring rail's ropes). `head`: the seaward end, with lamps on its
 * corner piles, a ladder and a rail across. `shore`: the landward end, with a lamp arch over the walkway. `lamp`: a
 * lamp post on that side's pile; `bird`: a gull on that side's pile.
 */
export function buildPierPiece({ len = 6, wid = 4, drop = 3.9, waterline = -1.05, rope = [true, true], berth = 0, tie = [false, false], head = false, shore = false, lamp = 0, bird = 0, seed = 1 } = {}) {
  const s = 0.1;
  const hz = wid / 2;
  const R = new Rig(s, -len / 2, -drop, -hz - 0.7, len / 2 + (head ? 0.3 : 0), shore ? 3.9 : head || lamp ? 3.5 : 1.7, hz + 0.7);
  const M = R.M;
  const x0 = -len / 2, x1 = len / 2;
  // Stringers under the planks and a fascia along each edge.
  for (const zf of [-0.62, 0, 0.62]) R.fill(x0, x1, -0.62, -0.2, zf * hz - 0.14, zf * hz + 0.14, (x, y, z) => J(pickC([0x4f3220, 0x5a3a24], x >> 3, y, z, seed), x, y, z, seed, 0.1));
  for (const side of [-1, 1]) {
    R.fill(x0, x1, -0.5, -0.2, side * hz - 0.1, side * hz + 0.1, (x, y, z) => J(pickC([0x7a4e2c, 0x6a4424], x >> 4, 0, z, seed + 1), x, y, z, seed + 1, 0.07));
    for (let x = x0 + 0.5; x < x1; x += 1.2) R.fill(x, x + s, -0.4, -0.3, side * hz + (side > 0 ? 0 : -s), side * hz + (side > 0 ? s : 0), 0x2a2420);
  }
  // Planks laid across: uneven ends, grain, nail heads, the odd new board and a few worn dark.
  const pitch = 5;
  const X0 = R.X(x0), X1 = R.X(x1), Z0 = R.Z(-hz), Z1 = R.Z(hz), top = R.Y(0);
  for (let x = X0; x < X1; x++) {
    const pi = flo((x - X0) / pitch);
    const gap = (x - X0) % pitch === pitch - 1;
    const r = hash3(pi, 2, 7, seed);
    const tone = r > 0.93 ? 0xc79a64 : r < 0.07 ? 0x6a4a30 : PLANK[flo(hash3(pi, 0, 1, seed) * PLANK.length)];
    const a = Z0 - (hash3(pi, 1, 1, seed) > 0.6 ? 1 : 0) - (hash3(pi, 4, 1, seed) > 0.9 ? 1 : 0), b = Z1 + (hash3(pi, 1, 2, seed) > 0.6 ? 1 : 0) + (hash3(pi, 4, 2, seed) > 0.9 ? 1 : 0);
    for (let z = a; z < b; z++) {
      if (gap) {
        M.set(x, top - 2, z, 0x2a1c12);
        continue;
      }
      const grain = (z + pi * 5) % 9 === 0 || hash3(x, z, pi, seed) > 0.96 ? 0.88 : 1;
      M.set(x, top - 1, z, J(worn(shade(tone, grain), Math.abs(R.zm(z)) / hz, x, z, seed), x, top, z, seed + 4, 0.06));
      M.set(x, top - 2, z, J(shade(tone, 0.82), x, top, z, seed + 5, 0.06));
      if ((x - X0) % pitch === 1 && (z === Z0 + 2 || z === Z1 - 3 || z === ((Z0 + Z1) >> 1))) M.set(x, top - 1, z, 0x2a2420);
    }
  }
  // The bent: a pile each side standing clear of the walkway, a cap beam between them and cross braces below.
  const px = head ? x1 - 0.45 : 0;
  const tall = (side) => 0.78 + 0.22 * hash3(side + 2, seed, 3, 5);
  const postTop = { '-1': tall(-1), 1: tall(1) };
  R.fill(px - 0.16, px + 0.16, -1.0, -0.62, -hz - 0.3, hz + 0.3, (x, y, z) => J(0x4f3220, x, y, z, seed + 8, 0.1));
  for (const side of [-1, 1]) pile(R, px, side * (hz + 0.3), -drop, postTop[side], seed + 10 + side, waterline, true);
  for (const dir of [-1, 1]) R.line(px, -1.1, dir * (hz + 0.15), px, -drop + 0.9, -dir * (hz + 0.15), (x, y, z) => J(0x4a3420, x, y, z, seed + 9, 0.1), 2);
  // Knee braces along the pier from each pile up to the stringers, and a waler bolted low between the pair.
  for (const side of [-1, 1]) for (const d of head ? [-1] : [-1, 1]) R.line(px, -1.5, side * (hz + 0.1), px + d * 1.1, -0.5, side * (hz + 0.02), (x, y, z) => J(0x55381f, x, y, z, seed + 9, 0.1), 2);
  // The kerb along each edge, left open where a ladder comes up and under the landward arch.
  for (const side of [-1, 1]) {
    const gaps = berth === side ? [[0.62, 1.48]] : [];
    if (shore) gaps.push([x0 - 1, x0 + 0.9]);
    kerb(R, x0, x1, side * (hz - 0.12), seed + 40 + side, gaps);
    if (berth !== side && !shore) cleat(R, (hash3(side + 3, seed, 1, 8) - 0.5) * (len - 3), 0.2, side * (hz - 0.12), seed);
  }
  if (bird && !lamp && !head) gull(R, px, postTop[bird] + s, bird * (hz + 0.3), seed % 2 ? 1 : -1);
  // Rope rails from pile to pile (the piece ends half way between two bents).
  for (const side of [-1, 1]) {
    const on = rope[side < 0 ? 0 : 1] && berth !== side;
    if (!on || head) continue;
    const z = side * (hz + 0.3);
    for (let x = X0; x < X1; x++) {
      if (shore && R.xm(x) < x0 + 0.6) continue;
      const t = Math.abs(R.xm(x)) / (len / 2);
      for (const [yy, sagM] of [[0.62, 0.3], [0.3, 0.16]]) {
        const y = R.Y(yy - Math.sin((t * Math.PI) / 2) * sagM);
        M.set(x, y, R.Z(z), J(lay(x), x, y, 0, seed, 0.05));
        if (yy > 0.5) M.set(x, y + 1, R.Z(z), J(lay(x, 1), x, y, 1, seed, 0.05));
      }
    }
  }
  if (lamp) {
    // A lamp on a tall post stepped on this side's pile.
    const z = lamp * (hz + 0.3);
    R.fill(-0.05, 0.05, postTop[lamp], 2.6, z - 0.05, z + 0.05, wood(0x4f3220, seed + 23));
    R.fill(-0.05, 0.05, 2.5, 2.6, z - lamp * 0.4, z, wood(0x4f3220, seed + 23));
    R.fill(-s / 2, s / 2, 2.38, 2.5, z - lamp * 0.36, z - lamp * 0.36 + s, IRON);
    lantern(R, 0, 2.0, z - lamp * 0.36 + s / 2, 0.3);
  }
  if (berth) {
    const z = berth * hz;
    // Bollards for the mooring lines, a ladder to the water, rope fenders.
    for (const bx of [-2.1, 2.1]) {
      R.post(bx, z - berth * 0.3, 0, 0.42, 0.13, iron(seed + 20));
      R.post(bx, z - berth * 0.3, 0.42, 0.5, 0.2, iron(seed + 20));
      for (let k = 0; k < 2; k++) R.post(bx, z - berth * 0.3, 0.14 + k * s, 0.14 + (k + 1) * s, 0.19, (vx, vy, vz) => J(lay(vx - vz, k), vx, vy, vz, seed, 0.06));
    }
    const lz = z + berth * 0.16;
    ladder(R, 1.0, waterline - 0.7, 0.75, lz, seed + 21);
    for (const fxm of [-1.2, -0.3, 2.6]) fender(R, fxm, -0.15, z + berth * 0.26, 0.7);
    // Where the berth meets a railed length, a stanchion takes the end of its ropes.
    tie.forEach((on, i) => {
      if (!on) return;
      const tx = i ? x1 - 0.08 : x0 + 0.08;
      R.fill(tx - 0.06, tx + 0.06, -0.4, 0.5, berth * (hz + 0.3) - 0.06, berth * (hz + 0.3) + 0.06, wood(0x5a3b22, seed + 26));
      R.fill(tx - 0.08, tx + 0.08, 0.5, 0.56, berth * (hz + 0.3) - 0.08, berth * (hz + 0.3) + 0.08, 0x8a6238);
    });
  }
  if (head) {
    // The end beam, a rope across, and a lamp on each corner pile.
    R.fill(x1 - 0.12, x1 + 0.08, -0.5, -0.2, -hz, hz, (x, y, z) => J(0x7a4e2c, x, y, z, seed + 1, 0.07));
    for (const [yy, sagM] of [[0.62, 0.2], [0.3, 0.1]]) R.rope(px, yy, -hz - 0.3, px, yy, hz + 0.3, sagM, null, yy > 0.5 ? 2 : 1);
    for (const side of [-1, 1]) {
      const z = side * (hz + 0.3);
      R.fill(px - 0.05, px + 0.05, postTop[side], 2.6, z - 0.05, z + 0.05, wood(0x4f3220, seed + 23));
      R.fill(px - 0.05, px + 0.05, 2.5, 2.6, z - side * 0.4, z, wood(0x4f3220, seed + 23));
      R.fill(px - s / 2, px + s / 2, 2.38, 2.5, z - side * 0.36, z - side * 0.36 + s, IRON);
      lantern(R, px, 2.0, z - side * 0.36 + s / 2, 0.3);
      R.rope(-len / 2, 0.32, z, px, 0.62, z, 0.12, null, 2);
      R.rope(-len / 2, 0.14, z, px, 0.3, z, 0.06);
      // Fenders over the end beam for boats that nose in.
      fender(R, x1 + 0.14, -0.1, side * hz * 0.62, 0.75);
    }
    // A ladder down the end, a life ring on the lamp post, a kerb across.
    for (const e of [-0.24, 0.24]) R.fill(x1 + 0.06, x1 + 0.06 + s, waterline - 0.7, 0, e, e + s, wood(0x5a3b22, seed + 21));
    for (let y = waterline - 0.5; y < 0; y += 0.3) R.fill(x1 + 0.06, x1 + 0.06 + s, y, y + s, -0.24, 0.24 + s, wood(0x8a6238, seed + 22));
    lifeRing(R, px - 0.02, 1.35, -hz - 0.3 + s * 1.2);
    R.fill(x1 - 0.2, x1, 0, 0.2, -hz + 0.2, -0.5, wood(0x7d5733, seed + 41));
    R.fill(x1 - 0.2, x1, 0, 0.2, 0.5, hz - 0.2, wood(0x7d5733, seed + 42));
    coil(R, x1 - 1.5, 0, -0.9, 0.4, seed + 24);
  }
  if (shore) {
    // A lamp arch over the way onto the pier, hung with floats.
    for (const side of [-1, 1]) R.fill(x0 + 0.5, x0 + 0.66, -0.4, 3.0, side * (hz + 0.2) - 0.08, side * (hz + 0.2) + 0.08, wood(0x5a3b22, seed + 25));
    R.fill(x0 + 0.5, x0 + 0.66, 2.84, 3.0, -hz - 0.5, hz + 0.5, wood(0x6a4526, seed + 25));
    for (const side of [-1, 1]) R.line(x0 + 0.58, 2.2, side * (hz + 0.2), x0 + 0.58, 2.84, side * (hz - 0.5), 0x4f3220);
    for (const z of [-1.0, 1.0]) {
      R.fill(x0 + 0.56, x0 + 0.56 + s, 2.6, 2.84, z, z + s, IRON);
      lantern(R, x0 + 0.6, 2.2, z + s / 2, 0.3);
    }
    for (let i = 0; i < 5; i++) {
      const z = -0.5 + i * 0.25;
      R.fill(x0 + 0.56, x0 + 0.56 + s, 2.55 - (i % 2) * 0.1, 2.84, z, z + s, ROPE[i & 1]);
      R.ball(x0 + 0.6, 2.46 - (i % 2) * 0.1, z + s / 2, 0.1, 0.12, 0.1, i % 2 ? 0xe07a2a : 0x3f8fb0);
    }
    // A painted board over the lintel, a fish on both faces.
    R.fill(x0 + 0.52, x0 + 0.64, 3.0, 3.7, -0.8, 0.8, (x, y, z) => J(shade(0x2f5f6e, (y - R.Y(3.0)) % 3 === 0 ? 0.84 : 1), x, y, z, seed + 27, 0.05));
    for (const [z0, z1, y0, y1] of [[-0.85, 0.85, 3.68, 3.78], [-0.85, 0.85, 2.96, 3.04]]) R.fill(x0 + 0.5, x0 + 0.66, y0, y1, z0, z1, wood(0x8a6238, seed + 28));
    const fish = ['...11111...1', '.111111111.1', '110111111111', '.111111111.1', '...11111...1'];
    fish.forEach((row, j) => [...row].forEach((c, i) => {
      if (c !== '1') return;
      // Painted on, not nailed on: each face's own voxel. The head points the same way along the board on both.
      for (const vx of [R.X(x0 + 0.52), R.X(x0 + 0.52) + R.n(0.12) - 1]) M.set(vx, R.Y(3.12) + 4 - j, R.Z(0) - 6 + i, 0xe9e2d0);
    }));

    // The way on: a header beam and a tread down to the ground.
    R.fill(x0, x0 + 0.14, -0.5, -0.2, -hz, hz, wood(0x6a4424, seed + 29));
  }
  return bundle([R.entry()]);
}

/** Lamp positions of a pier piece in its own space (for the world's light spots). */
export function pierLamps({ len = 6, wid = 4, head = false, shore = false, lamp = 0 } = {}) {
  if (lamp) return [[0, 2.2, lamp * (wid / 2 - 0.06)]];
  if (head) return [-1, 1].map((side) => [len / 2 - 0.45, 2.2, side * (wid / 2 - 0.06)]);
  if (shore) return [-1, 1].map((z) => [-len / 2 + 0.6, 2.35, z]);
  return [];
}

/**
 * A square fishing stage at a pier's end: `size` m of planks on nine piles, its deck top at y 0 and the origin at
 * its centre. The pier joins it on the -x side, which stays open over the pier's width (`gate`); rope rails run
 * round the rest. Lamps stand on the two seaward corner piles; a gutting table stands in the middle, crates and
 * a keg in one landward corner and a rod rack in the other. `gangway`: -1 or 1 opens that side's rail (z) just
 * seaward of its middle pile, where a ship's gangplank comes aboard.
 */
export function buildPierStage({ size = 10, gate = 3.4, drop = 3.6, waterline = -0.65, seed = 1, s = 0.125, gangway = 0 } = {}) {
  const hs = size / 2;
  const R = new Rig(s, -hs - 0.7, -drop, -hs - 0.7, hs + 0.7, 3.5, hs + 0.7);
  const M = R.M;
  for (const zf of [-0.8, -0.4, 0, 0.4, 0.8]) R.fill(-hs, hs, -0.62, -0.2, zf * hs - 0.14, zf * hs + 0.14, (x, y, z) => J(pickC([0x4f3220, 0x5a3a24], x >> 3, y, z, seed), x, y, z, seed, 0.1));
  for (const side of [-1, 1]) {
    R.fill(-hs, hs, -0.5, -0.2, side * hs - 0.1, side * hs + 0.1, (x, y, z) => J(pickC([0x7a4e2c, 0x6a4424], x >> 4, 0, z, seed + 1), x, y, z, seed + 1, 0.07));
    R.fill(side * hs - 0.1, side * hs + 0.1, -0.5, -0.2, -hs, hs, (x, y, z) => J(pickC([0x7a4e2c, 0x6a4424], z >> 4, 0, x, seed + 1), x, y, z, seed + 1, 0.07));
  }
  const pitch = Math.round(0.5 / s);
  const X0 = R.X(-hs), X1 = R.X(hs), Z0 = R.Z(-hs), Z1 = R.Z(hs), top = R.Y(0);
  for (let x = X0; x < X1; x++) {
    const pi = flo((x - X0) / pitch);
    const gap = (x - X0) % pitch === pitch - 1;
    const r = hash3(pi, 2, 7, seed);
    const tone = r > 0.93 ? 0xc79a64 : r < 0.07 ? 0x6a4a30 : PLANK[flo(hash3(pi, 0, 1, seed) * PLANK.length)];
    // Two boards to the width, butted on the middle stringer.
    const butt = R.Z(0) + (pi % 2 ? 2 : -3);
    for (let z = Z0 - (hash3(pi, 1, 1, seed) > 0.6 ? 1 : 0); z < Z1 + (hash3(pi, 1, 2, seed) > 0.6 ? 1 : 0); z++) {
      if (gap) { M.set(x, top - 2, z, 0x2a1c12); continue; }
      const far = z >= butt;
      const t2 = far ? shade(tone, 0.93 + 0.14 * hash3(pi, 9, 1, seed)) : tone;
      const grain = (z + pi * 5) % 9 === 0 || hash3(x, z, pi, seed) > 0.96 || z === butt ? 0.86 : 1;
      M.set(x, top - 1, z, J(worn(shade(t2, grain), Math.max(Math.abs(R.xm(x)), Math.abs(R.zm(z))) / hs - 0.12, x, z, seed), x, top, z, seed + 4, 0.06));
      M.set(x, top - 2, z, J(shade(t2, 0.82), x, top, z, seed + 5, 0.06));
      if ((x - X0) % pitch === 1 && (z === Z0 + 2 || z === Z1 - 3 || z === butt - 2 || z === butt + 2)) M.set(x, top - 1, z, 0x2a2420);
    }
  }
  // Piles: the outer ring stands clear of the planks and carries the rails; cap beams and braces under.
  const at = [-hs - 0.3, 0, hs + 0.3];
  const tops = {};
  for (const px of at) {
    R.fill(px === 0 ? -0.16 : px - Math.sign(px) * 0.5 - 0.16, px === 0 ? 0.16 : px - Math.sign(px) * 0.5 + 0.16, -1.0, -0.62, -hs - 0.3, hs + 0.3, (x, y, z) => J(0x4f3220, x, y, z, seed + 8, 0.1));
    for (const pz of at) {
      const outer = px !== 0 || pz !== 0;
      const t = outer ? 0.8 + 0.2 * hash3(px + 9, pz + 9, 3, seed) : -0.65;
      tops[`${px},${pz}`] = t;
      pile(R, px, pz, -drop, t, seed + 10 + Math.round(px + pz * 3), waterline, outer);
    }
    for (const dir of [-1, 1]) R.line(px, -1.1, dir * hs, px, -drop + 0.9, 0, (x, y, z) => J(0x4a3420, x, y, z, seed + 9, 0.1), 2);
  }
  const rail = (ax, az, bx, bz) => {
    for (const [yy, sagM] of [[0.62, 0.26], [0.3, 0.14]]) R.rope(ax, yy, az, bx, yy, bz, sagM, null, yy > 0.5 ? 2 : 1);
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const z = side * (hs + 0.3);
      if (side === gangway && i === 1) {
        R.fill(1.64, 1.76, -0.4, 0.8, z - 0.06, z + 0.06, wood(0x5a3b22, seed + 26));
        R.fill(1.62, 1.78, 0.8, 0.86, z - 0.08, z + 0.08, 0x8a6238);
        rail(1.7, z, at[2], z);
      } else rail(at[i], z, at[i + 1], z);
      rail(hs + 0.3, at[i], hs + 0.3, at[i + 1]);
    }
    // Landward side: railed from the corner in to a post at the pier's edge.
    const gz = side * (gate / 2 + 0.3);
    R.fill(-hs - 0.36, -hs - 0.24, -0.4, 0.8, gz - 0.06, gz + 0.06, wood(0x5a3b22, seed + 26));
    R.fill(-hs - 0.38, -hs - 0.22, 0.8, 0.86, gz - 0.08, gz + 0.08, 0x8a6238);
    rail(-hs - 0.3, side * (hs + 0.3), -hs - 0.3, gz);
    // Lamps on the seaward corners.
    const z = side * (hs + 0.3), px = hs + 0.3;
    R.fill(px - 0.05, px + 0.05, tops[`${px},${z}`], 2.6, z - 0.05, z + 0.05, wood(0x4f3220, seed + 23));
    R.fill(px - 0.4, px, 2.5, 2.6, z - 0.05, z + 0.05, wood(0x4f3220, seed + 23));
    R.fill(px - 0.36, px - 0.36 + s, 2.38, 2.5, z - s / 2, z + s / 2, IRON);
    lantern(R, px - 0.36 + s / 2, 2.0, z, 0.3);
  }
  // Kerbs, cleats, a life ring, fenders and a gull; braces from the piles to the planks.
  for (const side of [-1, 1]) {
    kerb(R, -hs, hs, side * (hs - 0.14), seed + 40 + side, side === gangway ? [[0.1, 1.65]] : []);
    cleat(R, -2.4, 0.25, side * (hs - 0.14), seed);
    cleat(R, 3.2, 0.25, side * (hs - 0.14), seed + 1);
    for (const fx of [-3.4, 2.6]) fender(R, fx, -0.1, side * (hs + 0.24), 0.7);
    for (const px of at) for (const d of [-1, 1]) if (Math.abs(px + d) < hs) R.line(px, -1.5, side * (hs + 0.1), px + d * 1.1, -0.5, side * hs, (x, y, z) => J(0x55381f, x, y, z, seed + 9, 0.1), 2);
  }
  R.fill(hs - 0.25, hs, 0, 0.25, -hs + 0.3, hs - 0.3, wood(0x7d5733, seed + 41));
  lifeRing(R, hs + 0.28, 1.35, -hs - 0.3 + s * 1.2);
  gull(R, hs + 0.3, tops[`${hs + 0.3},0`] + s, 0, -1);
  // The gutting table: a catch laid out, a knife, a bucket under it.
  R.fill(-0.7, 0.7, 0.74, 0.82, -0.45, 0.45, wood(0x8a6238, seed + 30));
  for (const tx of [-0.62, 0.56]) for (const tz of [-0.38, 0.32]) R.fill(tx, tx + 0.08, 0, 0.74, tz, tz + 0.08, wood(0x5a3b22, seed + 30));
  for (const [fx, fz, len] of [[-0.45, -0.2, 0.5], [-0.1, 0.1, 0.6], [0.15, -0.25, 0.4]]) {
    R.fill(fx, fx + len, 0.82, 0.9, fz, fz + 0.14, (x, y, z) => J(x % 3 ? 0x9fb6c4 : 0x7f98a8, x, y, z, seed, 0.06));
    R.fill(fx - 0.08, fx, 0.82, 0.9, fz - 0.04, fz + 0.18, 0x5a7486);
  }
  R.fill(0.3, 0.55, 0.82, 0.86, 0.22, 0.26, 0xc8ccd4);
  R.fill(0.55, 0.66, 0.82, 0.86, 0.22, 0.26, 0x4a3018);
  R.post(0.1, 0.05, 0, 0.3, 0.15, wood(0x7a5632, seed));
  R.post(0.1, 0.05, 0.24, 0.3, 0.1, 0x8a3a34);
  // Landward corners: crates of the catch and a keg; rods in a rack, a coil and marker buoys.
  fishCrate(R, -hs + 0.7, 0, -hs + 0.75, 0.9, 0.7, seed + 31);
  fishCrate(R, -hs + 0.72, 0.36, -hs + 0.8, 0.9, 0.7, seed + 32, false);
  fishCrate(R, -hs + 1.75, 0, -hs + 0.7, 0.9, 0.7, seed + 33);
  keg(R, -hs + 0.6, 0, -hs + 1.75, 0.3, 0.8, seed + 34);
  const rz = hs - 0.5;
  for (const rx of [-hs + 0.5, -hs + 1.9]) R.fill(rx, rx + 0.1, 0, 1.3, rz, rz + 0.1, wood(0x5a3b22, seed + 35));
  R.fill(-hs + 0.5, -hs + 2.0, 1.2, 1.3, rz, rz + 0.1, wood(0x7a5632, seed + 35));
  for (let i = 0; i < 4; i++) {
    const rx = -hs + 0.75 + i * 0.32;
    R.line(rx, 0, rz - 0.5, rx + 0.05, 2.3, rz + 0.05, i % 2 ? 0x8a6238 : 0x6a4a2c);
    R.fill(rx, rx + s, 0.5, 0.62, rz - 0.42, rz - 0.3, 0xc9a23a);
  }
  coil(R, -hs + 2.6, 0, hs - 0.8, 0.4, seed + 36);
  markerBuoy(R, -hs + 0.4, 0, hs - 1.6, 0.06, 0xe07a2a, seed);
  lobsterPot(R, hs - 0.7, 0, 0, 0.85, seed + 37, 'z');
  lobsterPot(R, hs - 0.7, 0.42, 0.1, 0.85, seed + 38, 'z');
  return bundle([R.entry()]);
}

/** A mooring line: a rope along +x from the origin, `len` long, rising `rise` and sagging between. */
export function buildMooringLine(len = 2, rise = 0, sag = 0.25) {
  const R = new Rig(0.0625, -0.1, Math.min(0, rise) - sag - 0.1, -0.1, len + 0.1, Math.max(0, rise) + 0.2, 0.1);
  R.rope(0, 0, 0, len, rise, 0, sag, null, 2);
  return bundle([R.entry()]);
}

/**
 * A gangplank from a quay up to a ship's rail: its foot at the origin, running `run` along +x and climbing `rise`.
 * Two stringers under cleated boards, stanchions with rope hand lines, a roller at the foot and hooks over the rail.
 */
export function buildGangplank({ run = 5, rise = 2.3, wid = 1.1, seed = 1 } = {}) {
  const s = 0.1;
  const hz = wid / 2;
  const R = new Rig(s, -0.4, -0.2, -hz - 0.3, run + 0.5, rise + 1.4, hz + 0.3);
  const M = R.M;
  const at = (xm) => 0.12 + rise * clamp(xm / run, 0, 1);
  const n = R.n(run);
  // A steep brow is a stair: its cleats come closer together.
  const pitch = rise / run > 0.8 ? 3 : 4;
  for (let i = 0; i < n; i++) {
    const x = R.X(0) + i, y = R.Y(at(i * s)), y1 = R.Y(at((i + 1) * s));
    for (let z = R.Z(-hz); z < R.Z(hz); z++) {
      const edge = z === R.Z(-hz) || z === R.Z(hz) - 1;
      const seam = (z - R.Z(-hz)) % 4 === 3;
      for (let k = y; k <= Math.max(y, y1 - 1); k++) M.set(x, k, z, J(shade(edge ? 0x6a4424 : 0xa07848, seam ? 0.84 : 1), x, y, z, seed, 0.06));
      if (edge) for (let k = 1; k <= 2; k++) M.set(x, y - k, z, J(0x5a3a24, x, y, z, seed, 0.08));
      else if (i % pitch === 1) M.set(x, y + 1, z, J(0x6a4a28, x, y, z, seed + 1, 0.08));
    }
  }
  const posts = Math.max(2, Math.round(Math.hypot(run, rise) / 1.5));
  for (const side of [-1, 1]) {
    const z = side * (hz + 0.05);
    let last = null;
    for (let i = 0; i <= posts; i++) {
      const xm = 0.15 + ((run - 0.3) * i) / posts;
      const y = at(xm);
      R.fill(xm - s / 2, xm + s / 2, y - 0.1, y + 0.95, z - s / 2, z + s / 2, wood(0x5a3b22, seed + 2));
      R.fill(xm - s / 2, xm + s / 2, y + 0.95, y + 1.05, z - s / 2, z + s / 2, 0xc9a23a);
      if (last) for (const [h, sag] of [[0.9, 0.12], [0.5, 0.08]]) R.rope(last[0], last[1] + h, z, xm, y + h, z, sag);
      last = [xm, y];
    }
    // The hooks that hold it over the ship's rail.
    R.fill(run - 0.1, run + 0.35, rise + 0.02, rise + 0.12, side * (hz - 0.2) - s / 2, side * (hz - 0.2) + s / 2, iron(seed));
    R.fill(run + 0.25, run + 0.35, rise - 0.2, rise + 0.12, side * (hz - 0.2) - s / 2, side * (hz - 0.2) + s / 2, iron(seed));
  }
  R.fill(-0.12, 0.08, 0, 0.16, -hz - 0.1, hz + 0.1, iron(seed + 3));
  return bundle([R.entry()]);
}

/* ------------------------------------------------------------------ */
/* Stone quays                                                         */
/* ------------------------------------------------------------------ */

const COPING = [0xcac4b4, 0xbdb7a7, 0xd3cdbd, 0xb2ac9d];
const ASHLAR = [0xa8a294, 0x9b9588, 0xb1ab9c, 0x928c80];

/**
 * A length of stone quay edge, along x with the water on +z: the coping course that finishes the paving (its top at
 * y 0, let in 0.7 m behind the edge), the dressed wall under it, stained and weeded at the waterline, timber
 * fenders strapped to the wall and an iron mooring ring. `steps`: a ladder let into the wall.
 */
export function buildQuayEdge({ len = 8, drop = 3, waterline = -1.05, steps = false, seed = 1 } = {}) {
  const s = 0.125;
  const R = new Rig(s, -len / 2, -drop, -0.75, len / 2, 0.9, 0.7);
  const M = R.M;
  const X0 = R.X(-len / 2), X1 = R.X(len / 2);
  const stone = R.n(1), course = R.n(0.5);
  for (let x = X0; x < X1; x++) {
    // Coping: metre blocks with a worn arris, proud of the wall by a hand.
    const b = flo((x - X0) / stone);
    const joint = (x - X0) % stone === 0;
    const tone = COPING[flo(hash3(b, 0, 3, seed) * COPING.length)];
    for (let z = R.Z(-0.7); z < R.Z(0.2); z++) for (let y = R.Y(-0.375); y < R.Y(0); y++) {
      const lip = z === R.Z(0.2) - 1 && y === R.Y(0) - 1;
      if (lip && hash3(x >> 1, b, 2, seed) > 0.8) continue;
      const top = y === R.Y(0) - 1;
      M.set(x, y, z, J(joint || z === R.Z(-0.7) ? 0x8a8474 : top && hash3(x, z, 0, seed) > 0.95 ? shade(tone, 0.86) : tone, x, y, z, seed, 0.05));
    }
    // The wall: half-bonded ashlar down to the bed.
    for (let y = R.Y(-drop); y < R.Y(-0.375); y++) {
      const row = flo((R.Y(-0.375) - 1 - y) / course);
      const off = row % 2 ? stone >> 1 : 0;
      const mortar = (R.Y(-0.375) - 1 - y) % course === course - 1 || (x - X0 + off) % stone === 0;
      const ym = R.ym(y) - waterline;
      const r = hash3(x, y, row, seed);
      let c = mortar ? 0x6f695e : ASHLAR[flo(hash3(flo((x - X0 + off) / stone), row, 5, seed) * ASHLAR.length)];
      if (ym < 0.15 && ym > -0.3) c = r > 0.35 ? 0x3f7446 : 0x355c3b;
      else if (ym <= -0.3) c = r > 0.9 ? 0xb9b6a4 : mix(c, 0x3f5a42, 0.55);
      else if (ym < 0.5) c = mix(c, 0x4f5a48, 0.4 * (1 - ym / 0.5) + 0.2 * r);
      for (let z = R.Z(-0.1); z < R.Z(0.08); z++) M.set(x, y, z, J(c, x, y, z, seed + 1, 0.06));
    }
  }
  // Fenders: squared timbers in iron straps, rubbed pale at a hull's height.
  const at = steps ? [-len / 2 + 1, len / 2 - 1] : [-len / 4, len / 4];
  for (const fx of at) {
    R.fill(fx - 0.15, fx + 0.15, waterline - 0.9, -0.12, 0.08, 0.38, (x, y, z) => {
      const ym = R.ym(y) - waterline;
      return J(ym < 0.1 ? 0x3a5a3a : ym < 0.4 ? 0x4a3a2a : mix(0x6a4a2c, 0x9a7446, hash3(x, y >> 2, z, seed) * 0.8), x, y, z, seed + 6, 0.07);
    });
    for (const y of [-0.45, waterline + 0.12]) R.fill(fx - 0.2, fx + 0.2, y, y + s, 0.08, 0.42, iron(seed));
  }
  // A mooring ring hung from a staple.
  const rx = steps ? 1.5 : 0;
  R.fill(rx - 0.12, rx + 0.12, -0.62, -0.5, 0.08, 0.2, iron(seed + 2));
  for (let a = 0; a < 24; a++) M.set(R.X(rx + Math.cos((a / 24) * (Math.PI * 2)) * 0.2), R.Y(-0.8 + Math.sin((a / 24) * (Math.PI * 2)) * 0.2), R.Z(0.16), J(0x5a4a3c, a, 0, 0, seed, 0.1));
  if (steps) {
    for (const e of [-0.28, 0.28]) {
      R.fill(e - s / 2, e + s / 2, waterline - 0.8, 0.6, 0.22, 0.22 + s, iron(seed));
      R.fill(e - s / 2, e + s / 2, 0.5, 0.62, -0.25, 0.22 + s, iron(seed));
      R.fill(e - s / 2, e + s / 2, 0, 0.6, -0.25, -0.25 + s, iron(seed));
    }
    for (let y = waterline - 0.7; y < 0; y += 0.3) R.fill(-0.28, 0.28, y, y + s, 0.22, 0.22 + s, iron(seed + 1));
  }
  return bundle([R.entry()]);
}

/** A cast mooring bollard on a stone foot, rope turned round it. */
export function buildBollard(seed = 1, turns = 3) {
  const s = 0.0625;
  const R = new Rig(s, -0.4, 0, -0.4, 0.4, 1, 0.4);
  R.fill(-0.32, 0.32, 0, 0.1, -0.32, 0.32, (x, y, z) => J(0xb2ac9d, x, y, z, seed, 0.06));
  R.post(0, 0, 0.1, 0.16, 0.27, iron(seed));
  R.post(0, 0, 0.16, 0.6, 0.18, iron(seed));
  R.post(0, 0, 0.6, 0.66, 0.24, iron(seed));
  R.post(0, 0, 0.66, 0.74, 0.29, (x, y, z) => J(0x4a4d55, x, y, z, seed, 0.08));
  R.post(0, 0, 0.74, 0.8, 0.2, (x, y, z) => J(0x6a6d75, x, y, z, seed, 0.08));
  for (let k = 0; k < turns * 2; k++) R.post(0, 0, 0.2 + k * s, 0.2 + (k + 1) * s, 0.24, (x, y, z) => ((x - R.X(0)) ** 2 + (z - R.Z(0)) ** 2 < 8 ? null : J(lay(x - z, k), x, y, z, seed, 0.05)));
  return bundle([R.entry()]);
}

/**
 * A harbour crane: a timber post on a cobbled footing, braced, with a slung jib reaching out over the water on +z,
 * the hand winch behind it and a crate hanging in the falls.
 */
export function buildHarborCrane(seed = 1) {
  const s = 0.125;
  const R = new Rig(s, -1.5, -1, -2.6, 1.5, 7.6, 5.4);
  const beam = wood(0x6a4526, seed), dark = wood(0x5a3b22, seed + 1);
  R.fill(-1.2, 1.2, 0, 0.3, -1.4, 1.2, (x, y, z) => J((x + z * 2) % 7 === 0 ? 0x8a8474 : COPING[flo(hash3(x >> 2, y, z >> 2, seed) * 4)], x, y, z, seed, 0.05));
  R.fill(-0.22, 0.22, 0.3, 6.2, -0.22, 0.22, beam);
  for (const y of [0.6, 2.2, 4.4, 5.8]) R.fill(-0.27, 0.27, y, y + s, -0.27, 0.27, iron(seed));
  for (const e of [-1, 1]) {
    R.line(e * 1.0, 0.3, 0, e * 0.15, 2.2, 0, dark, 2);
    R.line(0, 0.3, -1.2, 0, 2.4, -0.15, dark, 2);
  }
  // The jib, its strut and the stays from the masthead.
  for (const e of [-0.14, 0.14]) R.line(e, 4.4, 0, e, 6.2, 4.6, beam, 2);
  R.line(0, 2.6, 0.2, 0, 5.2, 2.2, dark, 2);
  R.rope(0, 6.3, 0, 0, 6.4, 4.5, 0.05);
  R.rope(0, 6.2, 0, 0, 1.4, -1.9, 0.05);
  R.post(0, 0, 6.2, 6.4, 0.32, iron(seed));
  // Sheave at the jib's end, the falls, the hook and the load.
  R.fill(-0.1, 0.1, 5.9, 6.2, 4.4, 4.7, iron(seed + 2));
  R.line(0, 5.9, 4.6, 0, 2.6, 4.6, lay(1));
  R.line(0, 5.8, 4.5, 0, 1.6, -1.2, lay(2));
  R.fill(-0.06, 0.06, 2.4, 2.65, 4.5, 4.7, iron(seed));
  for (const ex of [-0.45, 0.45]) for (const ez of [-0.45, 0.45]) R.line(0, 2.45, 4.6, ex, 1.75, 4.6 + ez, lay(0));
  R.fill(-0.5, 0.5, 0.85, 1.75, 4.1, 5.1, (x, y, z) => {
    const ex = x === R.X(-0.5) || x === R.X(0.5) - 1, ez = z === R.Z(4.1) || z === R.Z(5.1) - 1, ey = y === R.Y(0.85) || y === R.Y(1.75) - 1;
    return J(ex + ez + ey > 1 ? 0x6a4424 : y % 3 === 0 ? 0x86623a : 0x9a7446, x, y, z, seed + 3, 0.06);
  });
  // The winch: two cheeks, a drum with its turns of rope, crank handles.
  for (const e of [-0.6, 0.5]) R.fill(e, e + 0.12, 0.3, 1.5, -1.35, -0.95, dark);
  R.sparX(-0.5, 0.5, 1.25, -1.15, 0.24, (x, y, z) => (x === R.X(-0.5) || x === R.X(0.5) - 1 ? 0x5a3b22 : lay(y - z, x)));
  for (const e of [-1, 1]) {
    R.fill(e * 0.62, e * 0.9, 1.2, 1.3, -1.2, -1.1, iron(seed));
    R.fill(e * 0.86 - 0.05, e * 0.86 + 0.05, 1.25, 1.7, -1.2, -1.1, iron(seed));
  }
  return bundle([R.entry()]);
}

/* ------------------------------------------------------------------ */
/* Quay clutter                                                        */
/* ------------------------------------------------------------------ */

/** A stack of lobster pots, three along the bottom. */
export function buildPotStack(seed = 1) {
  const R = new Rig(0.0625, -0.7, 0, -1.3, 0.7, 1.5, 1.3);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) lobsterPot(R, (hash3(i, j, 0, seed) - 0.5) * 0.12, i * 0.4, -0.62 + j * 0.62 + i * 0.31, 0.85, seed + i * 3 + j, 'x');
  R.rope(0.3, 0.42, -0.9, 0.5, 0.02, -1.2, 0.05);
  R.ball(0.5, 0.1, -1.2, 0.1, 0.1, 0.1, 0xe07a2a);
  return bundle([R.entry()]);
}

/** Fish crates set down on the planks: two full of the catch, one empty on top, a bucket beside them. */
export function buildFishCrates(seed = 1) {
  const R = new Rig(0.0625, -0.9, 0, -0.9, 0.9, 1.2, 0.9);
  fishCrate(R, -0.2, 0, -0.35, 0.9, 0.62, seed);
  fishCrate(R, -0.15, 0, 0.36, 0.9, 0.62, seed + 1);
  fishCrate(R, -0.12, 0.36, 0.05, 0.9, 0.62, seed + 2, seed % 2 === 0);
  R.post(0.6, 0.4, 0, 0.3, 0.15, wood(0x7a5632, seed));
  R.post(0.6, 0.4, 0.24, 0.3, 0.1, 0x4f8fb0);
  R.post(0.6, 0.4, 0.12, 0.16, 0.16, iron(seed));
  return bundle([R.entry()]);
}

/** Half the width and half the depth of the fishing supplies stall's plank footing. */
export const TACKLE_STALL = { hw: 2.2, hd: 1.5 };

/**
 * Windward Haven's fishing supplies stall, facing +z on a plank footing half a metre deep: poles stood at the corner, a
 * net hung behind the keeper, reels, rope and a crab pot on the counter, lobster pots stacked at the side.
 */
export function buildTackleStall(seed = 1) {
  const R = new Rig(0.0625, -2.3, -0.6, -1.6, 2.3, 3.3, 1.7);
  const { hw, hd } = TACKLE_STALL;
  R.fill(-hw, hw, -0.14, 0, -hd, hd, (x, y, z) => J(shade(0x8f6c45, 0.9 + 0.2 * hash3(0, 0, z >> 2, seed)), x >> 2, y, z, seed, 0.07));
  for (const x of [-hw + 0.1, 0, hw - 0.1]) for (const z of [-hd + 0.1, hd - 0.1]) R.fill(x - 0.1, x + 0.1, -0.6, -0.14, z - 0.1, z + 0.1, wood(0x5a4228, seed));
  netSheet(R, -1.6, 2.35, -1.05, 1.6, 2.35, -1.05, 1.5, seed, 0x3f6f5a);
  // Poles against the left post, tips over the awning's edge.
  for (const [x, tx, z, c] of [[-2.05, -1.98, 1.3, 0xb08a52], [-2.08, -2.1, 1.12, 0x8a5a2e], [-2.02, -2.16, 0.94, 0xc49a5a]]) {
    R.line(x, 0, z, tx, 2.5, z - 0.25, c);
    R.ball(x, 0.62, z - 0.04, 0.09, 0.09, 0.09, 0x3e424a);
  }
  // On the counter: two reels of line, a coil of rope and a crab pot.
  for (const [x, r, c] of [[-1.2, 0.17, 0xe8dcc0], [-0.72, 0.23, 0x4f8fb0]]) {
    R.post(x, 0.72, 1.24, 1.3, r + 0.06, iron(seed));
    R.post(x, 0.72, 1.3, 1.5, r, c);
    R.post(x, 0.72, 1.5, 1.56, r + 0.06, iron(seed));
  }
  coil(R, -0.05, 1.24, 0.72, 0.28, seed);
  lobsterPot(R, 1.05, 1.24, 0.72, 0.85, seed + 2, 'x');
  // The board on the counter's front: a white fish on blue.
  R.fill(-0.85, 0.85, 0.3, 1.0, 1.12, 1.2, 0x2f5f6e);
  R.ball(-0.08, 0.65, 1.22, 0.42, 0.2, 0.06, 0xf2e9d0);
  for (let i = 0; i < 4; i++) R.fill(0.32 + i * 0.07, 0.4 + i * 0.07, 0.6 - i * 0.05, 0.7 + i * 0.05, 1.19, 1.27, 0xf2e9d0);
  R.fill(-0.36, -0.28, 0.68, 0.74, 1.25, 1.33, 0x22303a);
  lobsterPot(R, 1.98, 0, -0.55, 0.8, seed + 3, 'z');
  lobsterPot(R, 1.98, 0, 0.4, 0.8, seed + 4, 'z');
  lobsterPot(R, 1.98, 0.42, -0.08, 0.8, seed + 5, 'z');
  const stall = buildStall(seed, [0x2f6f86, 0xf2ead3], 'bare');
  return [...bundle([R.entry()]), ...stall];
}

/** A rack with nets hung out to dry and marker buoys leant against it. Long axis on x. */
export function buildNetRack(seed = 1) {
  const R = new Rig(0.0625, -2.6, 0, -0.9, 2.6, 2.6, 0.9);
  for (const x of [-2.2, 0, 2.2]) {
    R.fill(x - 0.06, x + 0.06, 0, 2.1, -0.06, 0.06, wood(0x6a4a2c, seed));
    for (const dz of [-0.6, 0.6]) R.line(x, 1.1, 0, x, 0, dz, 0x5a3b22);
  }
  R.fill(-2.4, 2.4, 2.04, 2.16, -0.05, 0.05, wood(0x7a5632, seed));
  netSheet(R, -2.15, 2.05, 0.08, -0.1, 2.05, 0.08, 1.5, seed + 1, 0x3f6f5a);
  netSheet(R, 0.15, 2.05, -0.08, 2.15, 2.05, -0.08, 1.3, seed + 2, 0x4a6a80);
  markerBuoy(R, -1.3, 0, 0.5, 0.12, 0xe07a2a, seed);
  markerBuoy(R, 1.2, 0, -0.5, -0.1, 0xc0392b, seed + 1);
  netHeap(R, 0.9, 0, 0.5, 0.5, 0.3, 0.35, seed + 3);
  return bundle([R.entry()]);
}

/** A coil of mooring rope with a pair of cork floats. */
export function buildRopeCoil(seed = 1) {
  const R = new Rig(0.0625, -0.6, 0, -0.6, 0.6, 0.5, 0.6);
  coil(R, 0, 0, 0, 0.42, seed);
  coil(R, 0.02, 0.12, 0.02, 0.34, seed + 1);
  R.ball(0.35, 0.12, -0.3, 0.12, 0.12, 0.12, 0xe07a2a);
  R.ball(0.42, 0.1, -0.1, 0.1, 0.1, 0.1, 0xf2e9d0);
  return bundle([R.entry()]);
}
