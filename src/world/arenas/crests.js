/**
 * The two teams' beasts, for banners, gates and the ground before them: Crimson's lion, Azure's eagle. Each is asked at
 * (u, v), from -1 to 1 with v up, and answers 0 for nothing, 1 for gold, 2 for gold in shade, 3 for ink.
 */
export function lion(u, v) {
  const x = Math.abs(u);
  const r = Math.hypot(u, v);
  if (Math.hypot(x - 0.46, v - 0.5) < 0.2) return Math.hypot(x - 0.46, v - 0.5) < 0.1 ? 3 : 1;
  const a = Math.atan2(v, x);
  const lock = Math.abs(((a * 3.5 + 20) % 1) - 0.5) * 2;
  if (r > 0.74 + lock * 0.24) return 0;
  const face = Math.hypot(x / 0.5, (v + 0.08) / 0.62);
  if (face > 1) return face < 1.1 ? 3 : lock > 0.45 ? 1 : 2;
  if (x > 0.12 && x < 0.38 && v > 0.04 + (x - 0.12) * 0.35 && v < 0.2 + (x - 0.12) * 0.3) return 3;
  if (v < 0.02 && v > -0.2 && x < 0.05 + (v + 0.2) * 0.62) return v > -0.04 ? 2 : 3;
  if (x < 0.035 && v < -0.18 && v > -0.34) return 3;
  if (v < -0.32 && v > -0.52 && x < 0.27 - Math.abs(v + 0.4) * 0.5) return x > 0.12 && x < 0.2 && v > -0.44 ? 1 : 3;
  return v > 0.22 && x < 0.06 ? 2 : x > 0.38 || v < -0.56 ? 2 : 1;
}

export function eagle(u, v) {
  const x = Math.abs(u);
  // Head turned to one side, beak out.
  if (Math.hypot(u, v - 0.62) < 0.17) return Math.hypot(u - 0.05, v - 0.66) < 0.045 ? 3 : 1;
  if (u > 0.1 && u < 0.36 && Math.abs(v - 0.6 + (u - 0.1) * 0.3) < 0.09 - (u - 0.1) * 0.3) return 2;
  if (x < 0.1 && v > 0.3 && v < 0.56) return 1;
  const body = Math.hypot(u / 0.24, (v - 0.02) / 0.46);
  if (body < 1) return (Math.floor(v * 11 + 40) + Math.floor(x * 11)) % 2 ? 1 : 2;
  // Wings: a long leading edge, and feathers hanging from it like fingers.
  if (x > 0.16) {
    const top = 0.26 + Math.sin(Math.min(1, (x - 0.16) / 0.66) * 2.1) * 0.46;
    const n = (x - 0.16) / 0.12;
    const f = n - Math.floor(n);
    const low = -0.34 + Math.floor(n) * 0.075 + Math.abs(f - 0.5) * 0.14;
    if (x < 0.94 && v < top && v > low) return v > top - 0.12 ? 1 : v > top - 0.17 ? 3 : f < 0.14 ? 3 : v > (top + low) / 2 ? 2 : 1;
  }
  if (v < -0.34 && v > -0.9 && x < 0.1 + (-0.34 - v) * 0.5) return Math.abs(((x * 9) % 1) - 0.5) < 0.12 ? 3 : v < -0.76 ? 2 : 1;
  if (v < -0.36 && v > -0.6 && Math.abs(x - 0.3 - (-0.36 - v) * 0.4) < 0.05) return 1;
  return 0;
}

export const crestOf = (crimson) => (crimson ? lion : eagle);
