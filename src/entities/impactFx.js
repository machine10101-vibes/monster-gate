/**
 * What flies and what breaks when a monster's blow lands: rubble that tumbles, bounces and lies where it falls, embers
 * that burn out in the air, dust rolling out along the ground, and the ground itself cracked open. Every monster's
 * strikes throw their stone, earth, fire and light through here, so a blow looks as heavy as what it was struck with.
 *
 * The dice are the spot's own (src/engine/vfx.js), so every screen sees the same rubble.
 */
const chan = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];

/** Whether a colour gives light of its own (fire, lightning, fel, holy light) or is only a thing (stone, wood, bone). */
export function burns(color) {
  const [r, g, b] = chan(color);
  const hi = Math.max(r, g, b);
  const lo = Math.min(r, g, b);
  return hi > 150 && (hi - lo) / hi > 0.5 && hi + lo > 170;
}
const mixed = (a, b, k) => {
  const [p, q] = [chan(a), chan(b)];
  return p.reduce((out, v, i) => (out << 8) | Math.round(v + (q[i] - v) * k), 0);
};

/** A handful of whatever it struck, thrown up: things tumble and lie, light burns out. Takes what FX.burst takes. */
export function scatter(g, x, y, z, color, count = 10, speed = 3, size = 0.1, life = 0.6, gravity = 9, up = 1.5) {
  const colors = Array.isArray(color) ? color : [color];
  const light = colors.filter(burns);
  const pale = colors.filter((c) => !burns(c));
  const lit = light.length >= pale.length || gravity <= 3;
  if (!g.vfx?.sparks || !g.vfx.debris) return void g.fx.burst(x, y, z, color, count, speed, size, life, gravity, up);
  if (lit) return void g.vfx.sparks(x, y, z, light.length ? [...light, ...pale.slice(0, 1)] : colors, Math.round(count * 1.4), speed * 1.15, size * 0.85, life, gravity, up);
  g.vfx.debris(x, y, z, { color: pale, count: Math.max(2, Math.round(count * 0.55)), speed: speed * 0.72, size: [size * 0.45, size * 1.35], up: up * 0.85 + speed * 0.32, life: 0.9 + life * 1.3, spread: size * 2 });
  if (light.length) g.vfx.sparks(x, y, z, light, Math.round(count * 0.6), speed, size * 0.7, life, gravity * 0.6, up);
}

/** The front of a blow running out along the ground: a thin ring of force, dust rolling after it, the floor cracked. */
export function shock(g, x, y, z, color = 0xd9c9a0, radius = 2.2) {
  if (!g.vfx?.plume) return void g.fx.shockwave(x, y, z, color, radius);
  const hot = burns(color) ? color : 0;
  g.vfx.ring(x, y + 0.08, z, { color, r0: 0.3, r1: radius * 1.35, life: 0.4, thick: 0.14, gain: 0.55 });
  g.vfx.crack?.(x, z, Math.min(5.2, radius * 0.62), { hot, life: 2 + radius * 0.35 });
  g.vfx.plume(x, y + 0.1, z, { color: [mixed(0x9a9080, color, hot ? 0.12 : 0.4)], count: Math.round(6 + radius * 1.4), spread: radius * 0.4, out: 1.2 + radius * 0.6, up: 0.6, size: 0.4 + radius * 0.17, life: 0.9 + radius * 0.06, grow: 2.2, ring: true, alpha: 0.36, lift: 0.3, drag: 2.2 });
}

/** Spray thrown out flat all round a spot. */
export function spray(g, x, y, z, color, count = 14, speed = 3, size = 0.08, life = 0.5) {
  if (!g.vfx?.sparks) return void g.fx.ring(x, y, z, color, count, speed, size, life);
  g.vfx.ring(x, y, z, { color, r0: 0.2, r1: speed * life * 1.1, life: life * 0.9, thick: 0.16, gain: 0.5 });
  g.vfx.sparks(x, y, z, [color], count, speed, size * 0.8, life, 4, 0.4);
}

/** Run `fn` a little later, on the world's clock as this screen draws it. */
export function later(g, delay, fn) {
  if (!(delay > 0) || !g.vfx?.add) return void fn();
  g.vfx.add({
    update() {
      if (this.t < delay) return true;
      try {
        fn();
      } catch { /* the monster that struck may be gone */ }
      return false;
    },
    dispose() {},
  });
}

/**
 * The ground split along a line, running out from `from` to `to` metres ahead of (x, z): cracks, rubble and dust, one
 * stretch after another. `soil` is what the monster's blows throw up (soilOf in src/entities/strikeFx.js).
 */
export function rupture(g, x, y, z, yaw, from, to, soil, { w = 2, secs = 0.16, up = 1 } = {}) {
  const n = Math.max(2, Math.round((to - from) / Math.max(2.4, w * 1.3)));
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  for (let i = 0; i < n; i++) {
    const d = from + ((i + 0.5) / n) * (to - from);
    later(g, (i / n) * secs, () => {
      const [px, pz] = [x + s * d, z + c * d];
      g.vfx.crack?.(px, pz, w * (0.95 - 0.25 * (i / n)), { hot: soil.hot, life: 3 });
      g.vfx.debris?.(px, y + 0.1, pz, { color: soil.chips, count: 5 + Math.round(w), speed: 2.4, size: [0.07, 0.16 + w * 0.05], up: (4 + w) * up, spread: w * 0.4, life: 1.9 });
      g.vfx.plume?.(px, y + 0.1, pz, { color: [soil.dust], count: 3, spread: w * 0.4, out: 0.9, up: 1.2 * up, size: 0.5 + w * 0.18, life: 1, grow: 2, alpha: 0.34, lift: 0.4, drag: 2, dir: { x: s, z: c } });
      if (soil.hot) g.vfx.sparks?.(px, y + 0.15, pz, [soil.hot, 0xffffff], 7, 3.4, 0.09, 0.6, 5, 3.4);
    });
  }
}

/** A great weight comes down over a circle `r` wide: the floor gives in the middle and heaves up at the rim. */
export function crater(g, x, y, z, r, soil) {
  g.vfx.crack?.(x, z, r * 0.95, { hot: soil.hot, life: 4.5 });
  g.vfx.debris?.(x, y + 0.15, z, { color: soil.chips, count: Math.round(12 + r * 3), speed: 2.6 + r * 0.8, size: [0.06, 0.13 + r * 0.05], up: 5 + r * 0.8, spread: r * 0.45, life: 2.4 });
  g.vfx.plume?.(x, y + 0.1, z, { color: [soil.dust], count: Math.round(8 + r * 1.6), spread: r * 0.5, out: 1.6 + r * 0.7, up: 0.8, size: 0.7 + r * 0.2, life: 1.2, grow: 2.2, ring: true, alpha: 0.42, lift: 0.35, drag: 2 });
  g.vfx.plume?.(x, y + 0.3, z, { color: [soil.dust], count: 5, spread: r * 0.25, out: 0.7, up: 2.6, size: 0.6 + r * 0.16, life: 1.3, grow: 1.9, alpha: 0.36, lift: 0.5, drag: 1.4 });
}

/** The floor heaving all round, between two circles. */
export function upheaval(g, x, y, z, r0, r1, soil, { n = 9, turn = 0.2, secs = 0.1 } = {}) {
  const mid = (r0 + r1) / 2;
  const w = Math.max(1.2, (r1 - r0) * 0.32);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + turn;
    const r = mid + (k % 2 ? w * 0.5 : -w * 0.5);
    later(g, ((r - r0) / Math.max(1, r1 - r0)) * secs, () => {
      const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
      if (k % 2 === 0) g.vfx.crack?.(px, pz, w, { hot: soil.hot, life: 3.4 });
      g.vfx.debris?.(px, y + 0.1, pz, { color: soil.chips, count: 7, speed: 2.8, size: [0.08, 0.3], up: 6.5, spread: w * 0.5, life: 2 });
      g.vfx.plume?.(px, y + 0.1, pz, { color: [soil.dust], count: 3, spread: w * 0.5, out: 1.1, up: 1.4, size: 0.9, life: 1.1, grow: 2, alpha: 0.36, lift: 0.3, drag: 2 });
      if (soil.hot) g.vfx.sparks?.(px, y + 0.2, pz, [soil.hot, 0xffffff], 7, 4, 0.1, 0.7, 5, 4);
    });
  }
}

/** Dust driven out along the arc of a wide cut, to `reach` metres before (x, z). */
export function gust(g, x, y, z, yaw, reach, soil, { wide = 0.8, flip = 1, secs = 0.14 } = {}) {
  for (let k = 0; k < 6; k++) {
    const a = yaw + flip * (k / 5 - 0.5) * 2 * wide;
    later(g, (k / 5) * secs, () => {
      const [s, c] = [Math.sin(a), Math.cos(a)];
      g.vfx.plume?.(x + s * reach * 0.72, y + 0.12, z + c * reach * 0.72, { color: [soil.dust], count: 3, spread: 0.5, out: 0.8, up: 0.8, size: 0.65 + reach * 0.03, life: 0.8, grow: 2.2, alpha: 0.32, lift: 0.2, drag: 2.4, dir: { x: s * 2.4 + c * flip * 3, z: c * 2.4 - s * flip * 3 } });
      g.vfx.debris?.(x + s * reach * 0.7, y + 0.1, z + c * reach * 0.7, { color: soil.chips, count: 3, speed: 3, size: [0.05, 0.14], up: 2.6, life: 1.3, dir: { x: c * flip + s * 0.5, z: -s * flip + c * 0.5 } });
      if (soil.hot && k % 2) g.vfx.sparks?.(x + s * reach * 0.7, y + 0.3, z + c * reach * 0.7, [soil.hot, 0xffffff], 5, 3.6, 0.08, 0.5, 4, 1.8);
    });
  }
}

/** A wall of water run out along the ground from `from` to `to` metres ahead: spray over its crest, foam behind it. */
export function wave(g, x, y, z, yaw, from, to, { w = 4, color = 0x5ab0d0, foam = 0xe8fbff, secs = 0.3, tall = 1 } = {}) {
  const n = Math.max(2, Math.round((to - from) / 2.2));
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  for (let i = 0; i < n; i++) {
    const d = from + ((i + 0.5) / n) * (to - from);
    later(g, (i / n) * secs, () => {
      const [px, pz] = [x + s * d, z + c * d];
      const crest = tall * (1 - 0.35 * (i / n));
      g.vfx.plume?.(px, y + 0.4 * crest, pz, { color: [color, mixed(color, foam, 0.45), foam], count: 7, spread: w * 0.42, out: 1.2, up: 3.4 * crest, size: 0.7 + w * 0.12, life: 0.7, grow: 1.7, alpha: 0.55, lift: -2.6, drag: 1.4, dir: { x: s * 4, z: c * 4 } });
      for (const side of [-1, 1]) g.vfx.sparks?.(px + c * side * w * 0.34, y + 0.5, pz - s * side * w * 0.34, [foam, color], 7, 3.2, 0.12, 0.7, 11, 5.4 * crest);
      if (i % 2 === 0) g.vfx.ring?.(px, y + 0.08, pz, { color: foam, r0: w * 0.2, r1: w * 0.62, life: 0.6, thick: 0.2, gain: 0.35 });
    });
  }
}

/** A column of water thrown straight up, falling back in drops. */
export function geyser(g, x, y, z, r, { color = 0x5ab0d0, foam = 0xe8fbff, tall = 1 } = {}) {
  g.vfx.plume?.(x, y + 0.3, z, { color: [color, mixed(color, foam, 0.5), foam], count: 9, spread: r * 0.3, out: 0.8, up: 8 * tall, size: 0.6 + r * 0.24, life: 0.95, grow: 1.8, alpha: 0.6, lift: -6, drag: 0.7, tall: 3 });
  g.vfx.sparks?.(x, y + 0.6, z, [foam, color, foam], 22, 2.2 + r * 0.7, 0.13, 1, 11, 8.5 * tall);
  g.vfx.ring?.(x, y + 0.1, z, { color: foam, r0: 0.3, r1: r * 1.25, life: 0.6, thick: 0.24, gain: 0.55 });
}

/** Tongues of fire standing up out of the ground in a ring, `r` metres out: the flame first, then its smoke. */
export function blaze(g, x, y, z, r, [core, flame, smoke = 0x2a2422], { n = 12, turn = 0, tall = 1, size = 1 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + turn;
    const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
    g.vfx.plume?.(px, y + 0.3, pz, { color: [flame, core], count: 2, spread: 0.35 * size, out: 0.6, up: 4.4 * tall, size: 0.85 * size, life: 0.55, grow: 1.5, alpha: 0.85, lift: 2.6, drag: 1.1, hot: 1 });
    if (i % 2 === 0) g.vfx.plume?.(px, y + 1.4 * tall, pz, { color: [smoke], count: 1, spread: 0.4, out: 0.4, up: 2.6, size: 0.9 * size, life: 1.3, grow: 2.2, alpha: 0.34, lift: 1.4, stagger: 0.15 });
    g.vfx.sparks?.(px, y + 0.4, pz, [core, flame], 4, 1.6, 0.1, 0.8, -2, 4.5 * tall);
  }
}
