// What a spell in flight is made of: a burning comet, a lance of ice, a caged spark, a sphere of moving light, a hammer
// and a shield of gold, a crescent. Shapes and looks are made once and shared by every shot; one clock moves them all
// (tickBolts, on World 1's time), so a shot looks the same on every screen.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clock = { value: 0 };
/** Move the flames, currents and glints of every shot in the air to this moment. */
export function tickBolts(seconds) {
  clock.value = seconds % 600;
}

const made = new Map();
const once = (key, make) => {
  if (!made.has(key)) made.set(key, make());
  return made.get(key);
};

const NOISE = `
  float hash(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + 1.0), f.x), f.y), f.z); }`;

const RIM_VERT = `varying vec3 vN; varying vec3 vV; varying vec3 vP;
  void main(){ vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -m.xyz; vP = position; gl_Position = projectionMatrix * m; }`;

const ball = () => once('ball', () => new THREE.IcosahedronGeometry(1, 4));
/** A drop of fire: round ahead (+z, the way it flies) and drawn out to a tail behind. */
const comet = () => once('comet', () => {
  const g = new THREE.SphereGeometry(1, 28, 26).rotateX(Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    if (z >= 0) continue;
    const k = 1 - 0.55 * z * z;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, z * 2.6);
  }
  g.computeVertexNormals();
  return g;
});
/** A long six-sided crystal pointed at both ends, its long point ahead. */
const lance = () => once('lance', () => {
  const pts = [[0, -0.55], [0.5, -0.2], [0.62, 0.05], [0.42, 0.5], [0, 1.45]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 6).rotateX(Math.PI / 2).toNonIndexed();
  g.computeVertexNormals();
  return g;
});
const rough = () => once('rough', () => {
  const g = new THREE.DodecahedronGeometry(1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 0.9 + 0.14 * Math.sin(5 * x + 7 * y + 3 * z) + 0.06 * Math.sin(13 * z - 9 * x);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
});

/** Fire: a white heart, a body of its colour, and a torn dark-red skin blown back along the flight. */
const flameLook = (hot, col, gain = 1) => once(`flame${hot}:${col}:${gain}`, () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, premultipliedAlpha: true,
  uniforms: { uT: clock, uHot: { value: new THREE.Color(hot) }, uCol: { value: new THREE.Color(col) }, uGain: { value: gain } },
  vertexShader: RIM_VERT,
  fragmentShader: `uniform float uT; uniform vec3 uHot; uniform vec3 uCol; uniform float uGain; varying vec3 vN; varying vec3 vV; varying vec3 vP;
    ${NOISE}
    void main(){
      float f = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
      vec3 q = vec3(vP.xy * 2.6, vP.z * 1.5 + uT * 9.0);
      float n = noise(q) * 0.62 + noise(q * 2.3) * 0.38;
      float tail = smoothstep(0.35, -2.6, vP.z);
      float heat = f * 1.25 + (n - 0.5) * 1.1 - tail * 0.85;
      float a = smoothstep(0.12, 0.4, heat);
      if (a < 0.01) discard;
      vec3 deep = uCol * vec3(0.72, 0.3, 0.3);
      vec3 c = mix(deep, uCol, smoothstep(0.2, 0.55, heat));
      c = mix(c, uHot, smoothstep(0.6, 1.0, heat));
      gl_FragColor = vec4(c * a * uGain, a * 0.85);
      #include <colorspace_fragment>
    }`,
}));

/** Ice: deep blue within, white along every edge, a glint running down it. */
const iceLook = (col) => once(`ice${col}`, () => new THREE.ShaderMaterial({
  uniforms: { uT: clock, uCol: { value: new THREE.Color(col) } },
  vertexShader: RIM_VERT,
  fragmentShader: `uniform float uT; uniform vec3 uCol; varying vec3 vN; varying vec3 vV; varying vec3 vP;
    void main(){
      vec3 n = normalize(vN);
      float f = 1.0 - clamp(abs(dot(n, normalize(vV))), 0.0, 1.0);
      float face = 0.5 + 0.5 * dot(n, normalize(vec3(0.5, 0.75, 0.4)));
      float glint = exp(-abs(fract(vP.z * 0.45 - uT * 1.3) - 0.5) * 16.0);
      vec3 c = mix(uCol * vec3(0.1, 0.32, 0.62), uCol, face * 0.8 + f * 0.3);
      c = mix(c, vec3(1.0), clamp(pow(clamp(f, 0.0, 1.0), 2.2) * 0.9 + glint * 0.55 + smoothstep(0.7, 1.4, vP.z) * 0.5, 0.0, 1.0));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
}));

/** A sphere of power: bands of light swirling over a dark heart, or (veins 1) white cracks crawling over it. */
const orbLook = (hot, col, veins = 0) => once(`orb${hot}:${col}:${veins}`, () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, premultipliedAlpha: true,
  uniforms: { uT: clock, uHot: { value: new THREE.Color(hot) }, uCol: { value: new THREE.Color(col) }, uVeins: { value: veins } },
  vertexShader: RIM_VERT,
  fragmentShader: `uniform float uT; uniform vec3 uHot; uniform vec3 uCol; uniform float uVeins; varying vec3 vN; varying vec3 vV; varying vec3 vP;
    ${NOISE}
    void main(){
      float f = 1.0 - clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
      float s = sin(uT * 4.0 + vP.z * 3.0), c0 = cos(uT * 4.0 + vP.z * 3.0);
      vec3 q = vec3(vP.x * c0 - vP.y * s, vP.x * s + vP.y * c0, vP.z);
      float n = noise(q * 2.4 + uT) * 0.65 + noise(q * 5.5 - uT * 2.0) * 0.35;
      float band = smoothstep(0.42, 0.72, n);
      float vein = 1.0 - smoothstep(0.0, 0.07, abs(n - 0.5));
      float light = mix(band, vein * 1.2, uVeins);
      float rim = pow(clamp(f, 0.0, 1.0), 1.8);
      float a = clamp(0.55 + light * 0.5 + rim * 0.6, 0.0, 1.0);
      vec3 c = mix(uCol * 0.42, uCol, light) + uHot * (light * light * 0.75 + rim * 0.4) + uHot * (1.0 - smoothstep(0.0, 0.55, f)) * 0.35;
      gl_FragColor = vec4(c * a, a * 0.8);
      #include <colorspace_fragment>
    }`,
}));

/** Metal made of light: bright faces, brighter edges, a slow sheen. */
const goldLook = (col, hot, sheen = 1) => once(`gold${col}:${hot}:${sheen}`, () => new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: { uT: clock, uCol: { value: new THREE.Color(col) }, uHot: { value: new THREE.Color(hot) }, uSheen: { value: sheen } },
  vertexShader: RIM_VERT,
  fragmentShader: `uniform float uT; uniform vec3 uCol; uniform vec3 uHot; uniform float uSheen; varying vec3 vN; varying vec3 vV; varying vec3 vP;
    void main(){
      vec3 n = normalize(vN);
      float f = 1.0 - clamp(abs(dot(n, normalize(vV))), 0.0, 1.0);
      float face = 0.5 + 0.5 * dot(n, normalize(vec3(0.4, 0.8, 0.45)));
      float glint = exp(-abs(fract((vP.x + vP.y) * 0.9 - uT * 1.1) - 0.5) * 18.0) * uSheen;
      vec3 c = uCol * mix(0.45, 1.05, face);
      c = mix(c, uHot, clamp(face * face * 0.35 + pow(clamp(f, 0.0, 1.0), 2.0) * 0.9 + glint * 0.6, 0.0, 1.0));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
}));

const stoneLook = (col) => once(`stone${col}`, () => new THREE.MeshLambertMaterial({ color: col, flatShading: true }));
const mesh = (geo, mat, order = 7) => {
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = order;
  // Kept for the next shot when this one ends (main.js killProjectile).
  m.userData.sharedGeo = true;
  return m;
};

/** A comet of fire with an unburnt heart. */
export function fireBolt(g, s, hot, col) {
  const skin = mesh(comet(), flameLook(hot, col));
  skin.scale.setScalar(s * 0.95);
  const heart = mesh(ball(), flameLook(0xffffff, hot, 1.1), 8);
  heart.scale.setScalar(s * 0.5);
  heart.position.z = s * 0.12;
  g.add(skin, heart);
}

/** A lance of ice with splinters flying beside it; a big one is a boulder of it. */
export function iceBolt(g, s, col) {
  const body = mesh(lance(), iceLook(col), 0);
  body.name = 'roll';
  const big = s > 0.5;
  body.scale.set(s * (big ? 1.05 : 0.62), s * (big ? 1.05 : 0.62), s * (big ? 0.85 : 1.25));
  g.add(body);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const chip = mesh(lance(), iceLook(0xbfeaff), 0);
    const k = s * (0.2 + 0.07 * (i % 3));
    chip.position.set(Math.cos(a) * s * 0.95, Math.sin(a) * s * 0.95, -s * (0.35 + 0.3 * (i % 2)));
    chip.scale.set(k * 0.55, k * 0.55, k * 1.3);
    chip.rotation.set(Math.sin(a) * -0.25, Math.cos(a) * 0.25, 0);
    g.add(chip);
  }
}

/** A caged spark: white cracks crawling over a ball, two hoops of light tumbling round it. */
export function zapBolt(g, s, hot, col) {
  const core = mesh(ball(), orbLook(hot, col, 1));
  core.scale.setScalar(s * 0.85);
  g.add(core);
  hoops(g, s * 1.25, hot, 2);
}

export function orbBolt(g, s, hot, col, rings = 1) {
  const core = mesh(ball(), orbLook(hot, col));
  core.scale.set(s * 0.85, s * 0.85, s * 1.05);
  g.add(core);
  hoops(g, s * 1.3, col, rings);
}

function hoops(g, r, col, n) {
  const geo = once('hoop', () => new THREE.TorusGeometry(1, 0.045, 5, 30, Math.PI * 1.45));
  const mat = once(`hoop${col}`, () => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
  for (let i = 0; i < n; i++) {
    const h = mesh(geo, mat, 8);
    h.name = 'hoop';
    h.scale.setScalar(r * (1 + i * 0.12));
    h.rotation.set(i * 1.3 + 0.5, i * 2.1, 0);
    g.add(h);
  }
}

export function rockBolt(g, s, col, vein = null) {
  const body = mesh(rough(), stoneLook(col), 0);
  body.name = 'tumbler';
  body.scale.setScalar(s * 0.62);
  g.add(body);
  if (vein != null) {
    const glow = mesh(rough(), orbLook(0xfff2b0, vein, 1), 7);
    glow.name = 'tumbler';
    glow.scale.setScalar(s * 0.645);
    g.add(glow);
  }
}

/** A war hammer of light, k its size: a wrapped haft, a banded head with chamfered faces, a pommel. */
export function hammerBolt(tumble, k, col) {
  const gold = goldLook(0xffc860, 0xfffbe6);
  const light = goldLook(col, 0xffffff);
  const haft = mesh(once('haft', () => new THREE.CylinderGeometry(0.03, 0.038, 0.66, 10)), goldLook(0xb07a34, 0xffe9b0, 0), 0);
  const grip = mesh(once('grip', () => {
    const pts = [];
    for (let i = 0; i <= 60; i++) { const a = i * 0.55; pts.push(new THREE.Vector3(Math.cos(a) * 0.041, -0.29 + i * 0.0048, Math.sin(a) * 0.041)); }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.007, 5);
  }), light, 0);
  const head = mesh(once('hammerhead', () => {
    // Turned about the striking line (z): flared faces, chamfered edges, a waist where the haft goes through.
    const pts = [[0, -0.27], [0.105, -0.27], [0.135, -0.24], [0.135, -0.17], [0.1, -0.13], [0.1, 0.13], [0.135, 0.17], [0.135, 0.24], [0.105, 0.27], [0, 0.27]].map(([r, y]) => new THREE.Vector2(r, y));
    const h = new THREE.LatheGeometry(pts, 8).rotateY(TAU / 16).rotateX(Math.PI / 2).toNonIndexed();
    h.computeVertexNormals();
    return h;
  }), light, 0);
  head.position.y = 0.36;
  const band = mesh(once('hammerband', () => new THREE.CylinderGeometry(0.125, 0.125, 0.075, 8).rotateY(TAU / 16).rotateX(Math.PI / 2)), gold, 0);
  band.position.y = 0.36;
  const crown = mesh(once('hammercrown', () => new THREE.ConeGeometry(0.05, 0.14, 8)), gold, 0);
  crown.position.y = 0.54;
  const pommel = mesh(once('pommel', () => new THREE.OctahedronGeometry(0.065)), gold, 0);
  pommel.position.y = -0.36;
  for (const m of [haft, grip, head, band, crown, pommel]) tumble.add(m);
  tumble.scale.setScalar(k * 1.08);
}

const heater = (w, h) => {
  const s = new THREE.Shape();
  s.moveTo(-w, h * 0.86);
  s.quadraticCurveTo(0, h * 1.12, w, h * 0.86);
  s.lineTo(w, h * 0.1);
  s.quadraticCurveTo(w * 0.92, -h * 0.62, 0, -h);
  s.quadraticCurveTo(-w * 0.92, -h * 0.62, -w, h * 0.1);
  s.closePath();
  return s;
};

/** A knight's shield of light, its face ahead: a raised gold rim, a flared cross and a boss. */
export function shieldBolt(g) {
  const plate = (key, w, h, depth, bevel) => once(key, () => new THREE.ExtrudeGeometry(heater(w, h), { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 12 }));
  const rim = mesh(plate('shieldrim', 0.35, 0.43, 0.03, 0.025), goldLook(0xffc04a, 0xfffbe6), 0);
  const face = mesh(plate('shieldface', 0.29, 0.36, 0.04, 0.02), goldLook(0xfff0b8, 0xffffff), 0);
  face.position.z = 0.035;
  const arm = (key, len, wide) => once(key, () => {
    const s = new THREE.Shape();
    s.moveTo(-0.022, 0); s.lineTo(-wide, len); s.lineTo(wide, len); s.lineTo(0.022, 0); s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 });
  });
  const cross = [[0, 0.28], [Math.PI / 2, 0.21], [Math.PI, 0.3], [-Math.PI / 2, 0.21]].map(([a, len]) => {
    const m = mesh(arm(`arm${len}`, len, 0.055), goldLook(0xffa52a, 0xfffbe6), 0);
    m.rotation.z = a;
    m.position.z = 0.1;
    return m;
  });
  const boss = mesh(ball(), goldLook(0xffffff, 0xffffff), 0);
  boss.scale.set(0.075, 0.075, 0.05);
  boss.position.z = 0.14;
  g.add(rim, face, ...cross, boss);
}

/** A thrown crescent, its horns trailing. */
export function crescentBolt(g) {
  const moon = (key, r, cut) => once(key, () => {
    const s = new THREE.Shape();
    s.absarc(0, 0, r, 0.18, Math.PI - 0.18, false);
    s.absarc(0, -cut, r * 0.985, Math.PI - 0.32, 0.32, true);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 26 }).rotateX(Math.PI / 2);
  });
  const edge = mesh(moon('moonedge', 0.74, 0.27), goldLook(0xb25cff, 0xf3eeff), 0);
  const heart = mesh(moon('moonheart', 0.7, 0.19), goldLook(0xf3eeff, 0xffffff), 0);
  heart.position.y = 0.012;
  heart.scale.y = 1.3;
  edge.position.z = heart.position.z = -0.35;
  g.add(edge, heart);
}

/** A two-bitted throwing axe, spinning end over end about its haft's middle, its edges hot with the throw. */
export function axeBolt(g) {
  const spin = new THREE.Group();
  spin.name = 'flip';
  const haft = mesh(once('axehaft', () => new THREE.CylinderGeometry(0.028, 0.036, 0.98, 10)), goldLook(0x8a5a30, 0xffd9a0, 0), 0);
  const bit = (key, grow, depth) => once(key, () => {
    // One bit seen from its flat: a narrow neck at the haft flaring to a long curved edge.
    const s = new THREE.Shape();
    s.moveTo(0, -0.07);
    s.quadraticCurveTo(0.14, -0.08, 0.25 + grow, -0.27 - grow);
    s.quadraticCurveTo(0.42 + grow * 1.6, 0, 0.25 + grow, 0.27 + grow);
    s.quadraticCurveTo(0.14, 0.08, 0, 0.07);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.014, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, -depth / 2).rotateY(-Math.PI / 2);
  });
  spin.add(haft);
  for (const side of [0, Math.PI]) {
    const steel = mesh(bit('axebit', 0, 0.045), goldLook(0x5f7488, 0xe8f2ff), 0);
    const edge = mesh(bit('axeedge', 0.03, 0.012), goldLook(0xff8a2a, 0xfff2c0), 0);
    for (const m of [steel, edge]) {
      m.rotation.y = side;
      m.position.y = 0.33;
      spin.add(m);
    }
  }
  const spike = mesh(once('axespike', () => new THREE.ConeGeometry(0.035, 0.16, 8)), goldLook(0x5f7488, 0xe8f2ff), 0);
  spike.position.y = 0.56;
  const knob = mesh(once('axeknob', () => new THREE.OctahedronGeometry(0.055)), goldLook(0xffc860, 0xfffbe6), 0);
  knob.position.y = -0.5;
  spin.add(spike, knob);
  g.add(spin);
}

/** Turn what turns on a shot of this age: the splinters round a lance, the hoops round a spark, a tumbling stone, a swarm, a flock. */
export function turnBolt(m, age) {
  for (const c of m.children) {
    // A sculpted body (greatBolts.js) hangs on an arm of its own, so that several can go round together.
    if (c.isGroup && !c.name) turnBolt(c, age + c.position.x * 0.4);
    if (c.name === 'roll') c.rotation.z = age * 9;
    else if (c.name === 'hoop') c.rotation.set(age * 11 + m.children.indexOf(c) * 1.9, age * 7, 0);
    else if (c.name === 'flip') c.rotation.x = age * 19;
    else if (c.name === 'tumbler') c.rotation.set(age * 7, age * 4, 0);
    else if (c.name === 'swarm') {
      c.rotation.z = age * 6;
      // Each keeps its feet under it as they go round, and shakes with the beat of its wings.
      c.children.forEach((o, i) => (o.rotation.z = 0.34 * Math.sin(age * 47 + i * 2.1) - age * 6));
    } else if (c.name === 'flock') {
      // Moths: each goes its own way round, up and down, and beats its two halves.
      c.children.forEach((o, i) => {
        const [r, turn, z] = o.userData.way;
        const a = turn + age * 5;
        o.position.set(Math.sin(a) * r, Math.cos(a) * r * 0.8 + r * 0.2 * Math.sin(age * 17 + i * 2.3), z + r * 0.3 * Math.sin(age * 11 + i));
        o.rotation.set(0.3 * Math.sin(age * 13 + i), 0.3 * Math.cos(a), 0);
        const beat = 0.46 + 0.98 * Math.sin(age * 31 + i * 2.1);
        o.children[0].rotation.z = beat;
        o.children[1].rotation.z = -beat;
      });
    }
  }
}
