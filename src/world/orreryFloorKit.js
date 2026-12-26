import * as THREE from 'three';
import { lin } from './denCraft.js';
import { SIGNS, TAU, offLine, romanStrokes, signOff, times } from './orreryKit.js';

/**
 * What is laid into the floors of the Starfall Orrery (starfallOrrery.js): each hall's own pattern in brass, enamel and
 * light, and the line of brass down either side of a way. It is worked out for every point of the screen, so an edge is as
 * sharp as the screen is, however near one stands.
 */
const f = (v) => (Number.isInteger(v) ? `${v}.0` : `${+v.toFixed(4)}`);
const vec = (...v) => `vec${v.length}(${v.map(f).join(', ')})`;
const list = (name, items) => `const ${/^\w+/.exec(items[0])[0]} ${name}[${items.length}] = ${/^\w+/.exec(items[0])[0]}[${items.length}](${items.join(', ')});`;
const dice = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

/** The kinds of floor there are, past the nine Houses' own (0 to 8). */
const KIND = { sun: 9, vestibule: 10, escapement: 11, mainspring: 12, shaft: 13, gallery: 14, works: 15 };
/** The colours of a look that are laid down, and the light that lies on it. */
const INKS = 6;
/** How far each point of a square 2.8 across is from the strokes of a House's sign, nine of them, and of the twelve hours. */
const SIDE = 64;
const REACH = 0.5;
function marks() {
  const n = SIGNS.length + 12;
  const data = new Uint8Array(SIDE * SIDE * n);
  times(n, (k) => {
    const hour = k < SIGNS.length ? null : romanStrokes(k - SIGNS.length + 1);
    times(SIDE * SIDE, (i) => {
      const [u, v] = [i % SIDE, Math.floor(i / SIDE)].map((c) => ((c + 0.5) / SIDE - 0.5) * 2.8);
      const d = hour ? hour.reduce((m, s) => Math.min(m, offLine(u, v, ...s)), 9) : signOff(k, u, v);
      data[(k * SIDE * SIDE) + i] = Math.round(Math.min(1, d / REACH) * 255);
    });
  });
  const tex = new THREE.DataTexture(data, SIDE, SIDE * n, THREE.RedFormat, THREE.UnsignedByteType);
  tex.unpackAlignment = 1;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * `rooms` and `runs` as the den has them ({ x, z, r, sides, look, id }, { ax, az, dx, dz, len, hw, look, A, B }), `houses`
 * the ids of the nine, `inks` for each look its six colours (the last of them light). `cellOf(x, z)` says what lies in a
 * cell: { room, run }, or null for bare stone. Gives { head, uniforms, draw } for a den's skin: `floorAt(at, heat)` in the
 * head leaves the colour of a point in `laid` and how much of the stone that hides in `over`.
 */
export function floorSkin({ rooms, runs, houses, inks, W, D }) {
  const uniforms = { uPlan: { value: null }, uInks: { value: null }, uMarks: { value: null } };
  const kindOf = (id) => (houses.includes(id) ? houses.indexOf(id) : KIND[id] ?? (id.startsWith('gallery') ? KIND.gallery : KIND.works));
  const sun = rooms.find((r) => r.id === 'sun');
  const star = times(10, (i) => { const t = (i / 9) * TAU + dice(i % 9, 2) * 0.4; const q = 8 + dice(i % 9, 5) * 4.2; return vec(Math.cos(t) * q, Math.sin(t) * q); });
  const work = times(7, (k) => { const t = k * 0.94 + 0.3; return vec(Math.cos(t) * 9.6, Math.sin(t) * 9.6, 1.2 + dice(k, 3) * 2); });
  const nine = houses.map((id) => { const h = rooms.find((r) => r.id === id); const t = Math.atan2(sun.z - h.z, h.x - sun.x); return vec(Math.cos(t) * 21.4, Math.sin(t) * 21.4); });
  const head = `
    ${list('ROOM', rooms.map((r) => vec(r.x, r.z, r.r, r.sides)))}
    ${list('WHAT', rooms.map((r) => vec(r.look, kindOf(r.id))))}
    ${list('RUN', runs.map((s) => vec(s.ax, s.az, s.dx, s.dz)))}
    ${list('LONG', runs.map((s) => vec(s.len, s.hw, s.look)))}
    ${list('FIGURE', star)}
    ${list('SUMS', work)}
    ${list('NINE', nine)}
    const float TAU = 6.2831853;
    const float BRASS = 0.0, BRIGHT = 1.0, ENAMEL = 2.0, PALE = 3.0, DEEP = 4.0, GLEAM = 5.0;
    float px, warm, slow, look;
    vec3 laid; float over;
    /* How much of a point is inside, by how far outside it is. */
    float on(float d){ return 1.0 - smoothstep(-px, px, d); }
    float rep(float x, float s){ return (fract(x / s + 0.5) - 0.5) * s; }
    /* How far round from the middle of its share, of n about the middle, the way (r out) a point is. */
    float turn(float a, float n, float r){ return (fract(a * n / TAU) - 0.5) * r * TAU / n; }
    void lay(float c, float k){
      vec4 ink = texture2D(uInks, vec2((c + 0.5) / ${f(INKS)}, (look + 0.5) / ${f(inks.length)}));
      vec3 lit = ink.rgb * mix(0.325 + warm * 0.62, 0.94 * slow, ink.a);
      laid = mix(laid, lit, k); over = mix(over, 0.94, k);
    }
    void groove(float d, float deep){ float k = on(d); laid *= 1.0 - k * deep; over = max(over, deep * k); }
    /* Metal let into the stone, a fine dark joint round it. */
    void set(float c, float d){ groove(d - 0.035, 0.6); lay(c, on(d)); }
    /* Slabs, laid in rings: some a shade darker than the rest. */
    void slabs(float q, float a, float width, float n, float luck){
      float ring = floor(q / width);
      float m = ring * width > 11.0 ? n : ring * width > 4.0 ? floor(n * 0.66 + 0.5) : floor(n * 0.3 + 0.5);
      float k = a * m / TAU + mod(ring, 2.0) * 0.5;
      float t = h21(vec2(ring + luck, mod(floor(k), m)));
      over = t > 0.78 ? 0.2 : t > 0.52 ? 0.1 : 0.0;
      groove(min(abs(rep(q, width)), abs(fract(k + 0.5) - 0.5) * q * TAU / m) - 0.035, 0.5);
    }
    float mark(float n, vec2 p){ vec2 q = clamp(p / 2.8 + 0.5, ${f(0.5 / SIDE)}, ${f(1 - 0.5 / SIDE)}); return texture2D(uMarks, vec2(q.x, (n + q.y) / ${f(SIGNS.length + 12)})).r * ${f(REACH)}; }
    /* What lies in the middle ground of a House, between its sign (6 m) and the edge of its ring (13.4 m): p from its middle, right and up. */
    void field(int k, float r, float a, vec2 p){
      if (k == 0) {
        /* Wings: rings that close in, as a moth does. */
        float bend = 4.8 * cos(a * 2.0) / r;
        set(BRASS, (abs(rep(r - abs(sin(a * 2.0)) * 2.4 - 0.2, 2.4)) - 0.2) / sqrt(1.0 + bend * bend));
      } else if (k == 1) {
        /* Hoof and plough: furrows of copper out from the middle, still hot in places. */
        float d = abs(turn(a, 24.0, r)) - 0.11;
        set(BRASS, d);
        lay(GLEAM, on(d + 0.04) * step(0.6, h21(vec2(floor(a * 24.0 / TAU), floor(r / 2.0)))));
      } else if (k == 2) {
        /* The figures she shoots at, star to star. */
        for (int i = 0; i < 9; i++) if (i % 4 != 3) {
          vec2 b = FIGURE[i + 1] - FIGURE[i], q = p - FIGURE[i];
          set(PALE, length(q - b * clamp(dot(q, b) / dot(b, b), 0.0, 1.0)) - 0.06);
        }
        for (int i = 0; i < 9; i++) {
          vec2 q = abs(p - FIGURE[i]);
          float d = (sqrt(q.x) + sqrt(q.y) - 1.28) * 0.7;
          groove(d - 0.05, 0.7); lay(GLEAM, on(d));
          lay(PALE, on(abs(length(q) - 1.05) - 0.03));
        }
      } else if (k == 3) {
        /* A seam down the middle, the sun's rays on one side of it and the moon's faces on the other. */
        if (p.x < 0.0) {
          float d = abs(turn(a, 16.0, r)) - 0.16 - (r - 6.0) * 0.04;
          set(BRASS, d);
        } else for (int i = -3; i < 4; i++) {
          float t = float(i) * TAU / 16.0;
          vec2 q = p - vec2(cos(t), sin(t)) * 9.8;
          float d = length(q) - 1.2;
          set(BRIGHT, d - 0.1); lay(DEEP, on(d));
          lay(PALE, on(d) * on(float(i) / 3.6 * sqrt(max(0.0, 1.44 - q.y * q.y)) - q.x));
        }
        set(BRIGHT, abs(p.x) - 0.2);
      } else if (k == 4) {
        /* Waves, and the rings they make going out. */
        float d = rep(r + sin(a * 12.0) * 0.36 - 0.24, 1.8);
        lay(DEEP, on(abs(d - 0.14) - 0.22));
        lay(PALE, on(abs(d) - 0.1));
        lay(DEEP, on(abs(d + 0.5) - 0.035) * 0.8);
      } else if (k == 5) {
        /* A board of light and dark, every square of it the same weight. */
        float n = floor((r - 6.0) / 1.85) + floor(a * 24.0 / TAU);
        float d = min(abs(rep(r - 6.0, 1.85)), abs(rep(a * r, r * TAU / 24.0)));
        lay(DEEP, mod(n, 2.0) > 0.5 ? on(-d) : 0.0);
        set(BRASS, d - 0.04);
      } else if (k == 6) {
        /* A tail that goes once about the room, a joint at a time, and the point of it. */
        float t = mod(a - 1.0, TAU) / TAU, c = 12.0 - t * 4.0;
        if (t > 0.94) { float d = abs(r - c) - (1.0 - t) * 18.0; groove(d - 0.08, 0.7); lay(GLEAM, on(d)); }
        else {
          float d = abs(r - c) - 0.9 + t * 0.4, j = abs(rep(t * 26.0 - 0.08, 1.0)) - 0.09;
          set(BRASS, d - 0.07); lay(DEEP, on(d)); lay(BRASS, on(d) * on(j * r * TAU / 26.0));
        }
      } else if (k == 7) {
        /* A mane. */
        float tip = 13.0 - (mod(floor(a * 18.0 / TAU), 2.0) > 0.5 ? 2.6 : 0.0);
        float d = abs(turn(a, 18.0, r)) - (tip - r) / (tip - 6.0) * 0.45 * r * TAU / 18.0;
        set(BRIGHT, d); lay(BRASS, on(d + 0.13)); lay(BRIGHT, on(abs(turn(a, 18.0, r)) - 0.035) * on(d + 0.2));
      } else {
        /* Workings: circles struck from here and there, and sums. */
        float line = floor(p.y / 0.8);
        float word = h21(vec2(floor(p.x * 2.4), line));
        if (word > 0.62) lay(PALE, on(abs(rep(p.y - 0.12 - sin(p.x * 21.0 + line) * 0.04, 0.8)) - 0.05) * on(abs(r - 10.0) - 2.4) * on(0.06 - fract(p.x * 2.4) / 2.4));
        for (int i = 0; i < 7; i++) {
          vec2 q = p - SUMS[i].xy; float d = length(q), R = SUMS[i].z;
          over *= 1.0 - on(d - R); laid *= 1.0 - on(d - R);
          set(PALE, abs(d - R) - 0.055);
          lay(PALE, on(d - R) * on((i % 2 == 1 ? min(abs(q.x), abs(q.y)) : abs(q.x)) - 0.035));
          lay(PALE, on(abs(d - R * 0.6) - 0.02));
          set(GLEAM, d - 0.22);
        }
      }
    }
    void hall(int n, vec2 at){
      vec4 r = ROOM[n]; int k = int(WHAT[n].y + 0.5); look = WHAT[n].x;
      vec2 p = vec2(at.x - r.x, r.y - at.y);
      float q = length(p), a = atan(p.y, p.x);
      if (k < 9) {
        slabs(q, a, 2.2, q > 13.5 ? 40.0 : 28.0, r.x);
        if (q > 5.6 && q < 13.7) field(k, q, a, p);
        set(BRIGHT, abs(q - 14.0) - 0.5); lay(DEEP, on(abs(q - 14.0) - 0.34));
        lay(BRIGHT, on(abs(q - 14.0) - 0.27) * on(abs(turn(a, 72.0, q)) - (abs(fract(a * 6.0 / TAU) - 0.5) < 0.5 / 12.0 ? 0.2 : 0.07)));
        set(BRIGHT, q - 5.8); lay(DEEP, on(q - 5.36)); lay(BRASS, on(q - 5.2)); lay(ENAMEL, on(q - 5.1));
        lay(BRASS, on(abs(q - 4.9) - 0.025));
        float d = (mark(float(k), p / 4.2) - 0.072) * 4.2;
        lay(BRASS, on(d - 0.09)); lay(GLEAM, on(d));
      } else if (k == ${KIND.sun}) {
        /* The sun itself, with the nine about it, each where its own House is. */
        slabs(q, a, 2.2, q > 27.0 ? 60.0 : 48.0, r.x);
        float n2 = floor(a * 18.0 / TAU);
        bool tall = mod(n2, 2.0) < 0.5;
        float tip = tall ? 17.4 : 12.6;
        float d = abs(turn(a + (tall ? 0.0 : sin(q * 0.9) * 0.16 * TAU / 18.0), 18.0, q)) - (tip - q) / (tip - 6.4) * 0.5 * q * TAU / 18.0;
        set(DEEP, d); lay(tall ? BRASS : BRIGHT, on(d + 0.12)); if (tall) lay(BRIGHT, on(abs(turn(a, 18.0, q)) - 0.05) * on(d + 0.2));
        set(BRASS, abs(q - 21.4) - 0.14);
        for (int i = 0; i < 9; i++) {
          vec2 w = p - NINE[i]; float e = length(w);
          if (e > 3.3) continue;
          set(BRIGHT, e - 3.1); lay(DEEP, on(e - 2.88)); lay(ENAMEL, on(e - 2.8));
          float s = (mark(float(i), w / 2.0) - 0.1) * 2.0;
          lay(BRASS, on(s - 0.07)); lay(GLEAM, on(s));
        }
        set(DEEP, abs(q - 27.0) - 0.5); lay(BRIGHT, on(abs(q - 27.0) - 0.3)); lay(DEEP, on(abs(q - 27.0) - 0.3) * on(abs(turn(a, 144.0, q)) - 0.12));
        set(DEEP, q - 6.4); lay(BRASS, on(q - 5.9)); lay(GLEAM, on(q - 5.4));
        /* Its face: calm, and asleep. */
        vec2 e = vec2(abs(p.x), p.y);
        float eye = max(abs(length(e - vec2(2.0, 1.6)) - 0.9) - 0.12, p.y - 1.6);
        float lash = max(abs(turn(atan(p.y - 1.6, e.x - 2.0), 14.0, 1.2)) - 0.05, max(abs(length(e - vec2(2.0, 1.6)) - 1.15) - 0.16, p.y - 1.5));
        float brow = max(abs(length(e - vec2(1.9, 1.5)) - 1.6) - 0.09, 2.5 - p.y);
        float lip = max(abs(length(p + vec2(0.0, 0.6)) - 2.2) - 0.15 * (1.0 - e.x * 0.3), p.y + 1.7);
        float nose = min(max(abs(e.x - 0.14 - (1.0 - p.y) * 0.1) - 0.06, abs(p.y - 0.1) - 0.9), max(abs(p.y + 0.8) - 0.09, e.x - 0.42));
        lay(DEEP, on(min(min(eye, lash), min(brow, min(lip, nose)))));
        lay(BRASS, on(length(e - vec2(3.3, -0.7)) - 0.6) * 0.5);
      } else if (k == ${KIND.vestibule}) {
        slabs(q, a, 2.0, 24.0, r.x);
        set(BRASS, abs(q - 3.6) - 0.2);
        float h = floor((TAU / 4.0 - a) / (TAU / 12.0) + 0.5), t = TAU / 4.0 - h * TAU / 12.0;
        vec2 w = p - vec2(cos(t), sin(t)) * 9.5;
        set(BRASS, length(w) - 1.66); lay(DEEP, on(length(w) - 1.6));
        /* The hours stand with their feet to the middle. */
        lay(GLEAM, on((mark(${f(SIGNS.length)} + mod(h + 11.0, 12.0), w / 2.0) - 0.075) * 2.0));
        set(BRIGHT, min(abs(q - 11.4), abs(q - 7.6)) - 0.14);
        set(BRASS, max(abs(q - 11.86) - 0.26, abs(turn(a + TAU / 120.0, 60.0, q)) - (mod(floor(a * 60.0 / TAU + 0.5), 5.0) < 0.5 ? 0.2 : 0.06)));
      } else if (k == ${KIND.escapement}) {
        /* The sweep of the pendulum, marked off in beats, and a tooth for each round the wheel. */
        slabs(q, a, 2.0, 20.0, r.x);
        set(BRASS, max(4.0 - q, abs(turn(a, 15.0, q)) - (1.0 - (q - 4.3) / 1.9) * 0.31 * q * TAU / 15.0));
        set(BRIGHT, abs(q - 4.15) - 0.15);
        set(BRIGHT, abs(abs(q - 9.2) - 0.62) - 0.07);
        set(BRIGHT, max(abs(q - 9.2) - 0.56, abs(turn(a, 60.0, q)) - (mod(floor(a * 60.0 / TAU), 5.0) < 0.5 ? 0.2 : 0.07)));
      } else if (k == ${KIND.mainspring}) {
        slabs(q, a, 2.0, 16.0, r.x);
        set(BRASS, abs(rep(q - a / TAU * 1.6, 1.6)) - 0.12);
      } else if (k == ${KIND.shaft}) {
        /* A star of eight points, where the light comes down. */
        slabs(q, a, 2.0, 16.0, r.x);
        float w = a * 8.0 / TAU, tip = mod(floor(w + 0.5), 2.0) > 0.5 ? 3.4 : 5.4, s = fract(w + 0.5) - 0.5;
        float d = abs(s) * q * TAU / 8.0 - (1.0 - q / tip) * 0.45 * q * TAU / 8.0;
        d = max(d, q - tip);
        set(BRASS, d); lay(GLEAM, on(d + 0.05) * on(s * q * TAU / 8.0));
        set(BRIGHT, abs(q - 5.8) - 0.13);
      } else if (k == ${KIND.gallery}) {
        slabs(q, a, 2.0, 18.0, r.x);
        set(BRIGHT, abs(q - 3.9) - 0.2); lay(DEEP, on(abs(q - 3.9) - 0.1) * on(abs(turn(a, 36.0, q)) - 0.16));
      } else {
        /* The works: a wheel drawn out on the floor to cut others by. */
        slabs(q, a, 2.0, 16.0, r.x);
        float w = fract(a * 20.0 / TAU), t = w < 0.5 ? 6.2 : 5.6;
        float side = max(min(abs(rep(a * q, q * TAU / 40.0)), 9.0), abs(q - 5.9) - 0.3);
        float arm = max(abs(turn(a, 5.0, q)), max(0.8 - q, q - 4.0));
        set(BRASS, min(min(abs(q - t), side), min(abs(q - 4.0), min(arm, abs(q - 0.8)))) - 0.07);
      }
    }
    /* A way's floor: a line of brass down either side of it and marks that point on, away from the way in. */
    void path(int n, vec2 at){
      vec4 s = RUN[n]; look = LONG[n].z;
      float len = LONG[n].x, along = dot(at - s.xy, s.zw), off = (at.x - s.x) * s.w - (at.y - s.y) * s.z;
      if (along < 0.0 || along > len) return;
      float mid = mod(along, 4.0) > 2.0 ? 0.9 : -0.9;
      float t = h21(vec2(floor(along / 2.0) + s.x, off > mid ? 1.0 : 0.0));
      over = t > 0.75 ? 0.2 : t > 0.5 ? 0.1 : 0.0;
      groove(min(abs(rep(along, 2.0)), abs(off - mid)) - 0.035, 0.5);
      set(BRIGHT, max(abs(rep(along + abs(off) * 0.9 - 0.15, 5.0)) * 0.743 - 0.12, abs(off) - 1.3));
      float edge = LONG[n].y - abs(off);
      set(BRASS, edge - 0.8); lay(DEEP, on(edge - 0.5));
    }
    void floorAt(vec2 at, float heat){
      px = max(0.002, 0.42 * (length(dFdx(at)) + length(dFdy(at))));
      warm = heat; laid = vec3(0.0); over = 0.0;
      slow = 0.9 + 0.1 * sin(uTime * 0.9 + at.x * 0.1 + at.y * 0.15);
      vec4 cell = floor(texture2D(uPlan, at / vec2(${f(W)}, ${f(D)})) * 255.0 + 0.5);
      int room = int(cell.r) - 1, run = int(cell.g) - 1;
      float far = 9.0;
      if (room >= 0) {
        vec2 p = at - ROOM[room].xy; float s = TAU / ROOM[room].w, a = atan(p.y, p.x);
        far = length(p) * cos(a - floor(a / s + 0.5) * s) / ROOM[room].z;
        if (far <= 1.0) {
          hall(room, at);
          float rim = (1.0 - far) * ROOM[room].z;
          set(BRASS, rim - 0.9); lay(DEEP, on(rim - 0.5));
          return;
        }
      }
      if (run >= 0) {
        vec4 s = RUN[run]; float along = clamp(dot(at - s.xy, s.zw), 0.0, LONG[run].x);
        if (room < 0 || length(at - s.xy - s.zw * along) < LONG[run].y) { path(run, at); return; }
      }
      if (room >= 0) { look = WHAT[room].x; lay(DEEP, 1.0); }
    }`;
  return {
    head,
    uniforms,
    /** Looks at every cell of the den: `cellOf(x, z)` says whose floor it is. */
    draw(cellOf) {
      const data = new Uint8Array(W * D * 4);
      for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
        const c = cellOf(x, z);
        if (c) data.set([c.room ? rooms.indexOf(c.room) + 1 : 0, c.run ? runs.indexOf(c.run) + 1 : 0, 0, 255], (z * W + x) * 4);
      }
      uniforms.uPlan.value = new THREE.DataTexture(data, W, D);
      uniforms.uPlan.value.needsUpdate = true;
      if (uniforms.uInks.value) return;
      const ink = new Float32Array(inks.length * INKS * 4);
      inks.forEach((of, k) => of.forEach((hex, c) => ink.set([...lin(hex).map((v) => (c === 5 ? v * 0.86 + 0.1 : c === 4 ? v * 0.85 : v)), c === 5 ? 1 : 0], (k * INKS + c) * 4)));
      uniforms.uInks.value = new THREE.DataTexture(ink, INKS, inks.length, THREE.RGBAFormat, THREE.FloatType);
      uniforms.uInks.value.needsUpdate = true;
      uniforms.uMarks.value = marks();
    },
  };
}
