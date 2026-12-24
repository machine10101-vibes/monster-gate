/**
 * Contact sheets of the monsters of Castle Hollowmere and the Loomdeep, on a plain stage under one light with the Orc
 * Warrior beside them: each from the front, three quarters, side and back; or every attack, wound up and struck, posed
 * by the game's own animation.
 *
 *   TYPES=khezzik,siccara node agent-logs/great-instances/models.mjs [out-dir]    (MODE=turn|poses|dead, TW=tile width,
 *   ONLY=skill,skill for the poses of those alone)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { ROOT, stage } from '../throne-instances/stage.mjs';

const OUT = process.argv[2] || `${ROOT}agent-logs/great-instances/shots`;
mkdirSync(OUT, { recursive: true });
const RAW = process.env.RAW === '1';
const MODS = ['/src/entities/crawlerModel.js', '/src/data/grandBosses.js', '/src/data/grandMobs.js', '/src/entities/orc.js', ...(RAW ? [] : ['/src/entities/mobFamilies.js', '/src/entities/monsters.js', '/src/entities/limbJoints.js'])];
const { page, close } = await stage(MODS, OUT, `types=${process.env.TYPES || 'khezzik'}&mode=${process.env.MODE || 'turn'}&tw=${process.env.TW || 420}${process.env.ONLY ? `&only=${process.env.ONLY}` : ''}`);
try {
  const shots = await page.evaluate(async () => {
    const { KIT } = window;
    const THREE = KIT.three;
    const q = new URLSearchParams(location.search);
    const types = q.get('types').split(',');
    const mode = q.get('mode');
    const ONLY = q.get('only')?.split(',');
    const TW = Number(q.get('tw'));
    const TH = Math.round(TW * (mode === 'turn' ? 0.9 : 0.8));
    const canvas = document.createElement('canvas');
    canvas.width = TW; canvas.height = TH;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(TW, TH, false);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x2a2e37);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(2, 4, 3);
    scene.add(key, new THREE.GridHelper(40, 40, 0x8a8f99, 0x4a4f58));
    const cam = new THREE.PerspectiveCamera(30, TW / TH, 0.1, 400);
    const { GRAND_BOSSES } = KIT['/src/data/grandBosses.js'];
    const { GRAND_MOBS } = KIT['/src/data/grandMobs.js'];
    const C = KIT['/src/entities/crawlerModel.js'];
    const MON = KIT['/src/entities/monsters.js'];
    const build = (t) => (C.CRAWLERS.includes(t) ? C.buildCrawler(t) : MON.MONSTER_BUILDERS[t]());
    const scaleOf = (t) => (GRAND_BOSSES[t] || GRAND_MOBS[t]).scale;
    const orc = KIT['/src/entities/orc.js'].buildOrcWarrior?.();
    const log = [];
    const shoot = (obj, ang, size, look = 0.45, zoom = 1) => {
      scene.add(obj);
      cam.position.set((Math.sin(ang) * size * 2) / zoom, size * (look + 0.35 / zoom), (Math.cos(ang) * size * 2) / zoom);
      cam.lookAt(0, size * look, 0);
      renderer.render(scene, cam);
      scene.remove(obj);
      return canvas;
    };
    const sheet = (rows) => {
      const el = document.createElement('canvas');
      el.width = Math.max(...rows.map((r) => r.length)) * TW;
      el.height = rows.length * TH;
      const ctx = el.getContext('2d');
      ctx.font = '15px sans-serif';
      rows.forEach((row, r) => row.forEach(([label, draw], c) => { ctx.drawImage(draw(), c * TW, r * TH); ctx.fillStyle = '#fff'; ctx.fillText(label, c * TW + 8, r * TH + 18); }));
      return el.toDataURL('image/png');
    };
    const sizeOf = (o) => { o.updateMatrixWorld(true); const b = new THREE.Box3(); o.traverse((c) => { if (c.isMesh && c.visible) b.expandByObject(c); }); return b; };
    const sink = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? undefined : sink), apply: () => sink });
    const STUB = { fx: sink, vfx: sink, audio: sink, world: sink, hud: sink, shake() {}, punch() {}, player: null };
    const posed = (type, plan) => {
      const model = build(type);
      const obj = new THREE.Group();
      obj.add(model.root);
      const bs = scaleOf(type);
      obj.scale.setScalar(bs);
      const m = { type, id: type, model, obj, state: 'idle', hp: 1, maxHp: 1, flash: 0, x: GRAND_BOSSES[type]?.ring?.x || 0, y: 0, z: GRAND_BOSSES[type]?.ring?.z || 0, yaw: 0, t: 0, baseScale: bs, puppet: true, game: STUB, warn() {}, clearWarn() {} };
      const fam = KIT['/src/entities/mobFamilies.js'].FAMILY_BY_TYPE.get(type);
      const { poseJoints } = KIT['/src/entities/limbJoints.js'];
      for (const [st, secs, spd = 0] of plan) {
        if (st === 'dead') { const fl = {}; for (let u = 0; u < secs; u += 1 / 60) fam.dead(m, 1 / 60, { u, dissolve: () => 0, ease: (k) => k * k * (3 - 2 * k), side: 1, bs, fl, floor: 0 }); continue; }
        m.state = st;
        if (!/^(idle|chase|recover)$/.test(st)) m.atk = st.replace(/wind$/, '');
        m.t = 0;
        for (let t = 0; t < secs - 1e-6; t += 1 / 60) {
          m.t += 1 / 60;
          const r = fam.animate(m, 1 / 60, { spd, t: 3 + t, hk: 0, lookSm: 0, spawnS: 1, dist: 5, lat: 0, bank: 0 });
          model.root.position.y = poseJoints(m, 1 / 60, r?.rootY || 0);
          model.root.rotation.x = r?.rootX || 0;
        }
      }
      return obj;
    };
    const out = {};
    if (mode === 'turn') {
      for (const t of types) {
        const model = build(t);
        const obj = KIT['/src/entities/mobFamilies.js'] ? posed(t, [['idle', 0.5]]) : new THREE.Group().add(model.root);
        if (!KIT['/src/entities/mobFamilies.js']) obj.scale.setScalar(scaleOf(t));
        const b = sizeOf(obj);
        const size = Math.max(b.max.y, (b.max.x - b.min.x) * 0.55, (b.max.z - b.min.z) * 0.55);
        let tris = 0; let meshes = 0;
        obj.traverse((o) => { if (o.isMesh && o.visible && o.geometry) { tris += (o.geometry.index?.count || 0) / 3; meshes++; } });
        log.push(`${t} ${Math.round(tris)} tris ${meshes} meshes, ${(b.max.x - b.min.x).toFixed(1)} x ${b.max.y.toFixed(1)} x ${(b.max.z - b.min.z).toFixed(1)} m, floor ${b.min.y.toFixed(2)}`);
        if (orc) { const g = new THREE.Group(); g.add(orc.root); g.scale.setScalar(1.16); g.position.set(b.max.x + 1.2, 0, 0); const all = new THREE.Group(); all.add(obj, g); out[t] = sheet([[[`${t} front`, () => shoot(all, 0, size)], ['3/4', () => shoot(obj, 0.7, size)], ['side', () => shoot(obj, Math.PI / 2, size)], ['back', () => shoot(obj, Math.PI - 0.5, size)], ['close', () => shoot(obj, 0.45, size, 0.62, 2.2)]]]); }
        else out[t] = sheet([[[`${t} front`, () => shoot(obj, 0, size)], ['3/4', () => shoot(obj, 0.7, size)], ['side', () => shoot(obj, Math.PI / 2, size)], ['back', () => shoot(obj, Math.PI - 0.5, size)], ['close', () => shoot(obj, 0.45, size, 0.62, 2.2)]]]);
      }
    } else {
      for (const t of types) {
        const size = GRAND_BOSSES[t]?.form === 'crawler' ? scaleOf(t) * 3 : scaleOf(t) * 2.9;
        const far = (s) => size * (s.part === 'leap' ? 1.7 : 1);
        const rows = [];
        if (mode === 'dead') rows.push([0.4, 0.9, 1.5, 2.2, 3].map((u) => [`${t} dead ${u}`, () => shoot(posed(t, [['idle', 0.3], ['dead', u]]), 0.7, size)]));
        else {
          rows.push([[`${t} idle`, () => shoot(posed(t, [['idle', 0.6]]), 0.6, size)], ['walk', () => shoot(posed(t, [['chase', 0.7, 3]]), 0.9, size)], ['walk 2', () => shoot(posed(t, [['chase', 1.0, 3]]), 0.9, size)], ['walk side', () => shoot(posed(t, [['chase', 1.3, 3]]), Math.PI / 2, size)]]);
          for (const [k, s] of Object.entries(GRAND_BOSSES[t]?.skills || {}).filter(([k]) => !ONLY || ONLY.includes(k))) rows.push([[`${k} (${s.part}) wind`, () => shoot(posed(t, [['idle', 0.2], [`${k}wind`, s.wind]]), 0.6, far(s))], ['wind side', () => shoot(posed(t, [['idle', 0.2], [`${k}wind`, s.wind]]), Math.PI / 2, far(s))], ['strike', () => shoot(posed(t, [['idle', 0.2], [`${k}wind`, s.wind], [k, s.strike * 0.45]]), 0.6, far(s))], ['end side', () => shoot(posed(t, [['idle', 0.2], [`${k}wind`, s.wind], [k, s.strike]]), Math.PI / 2, far(s))]]);
        }
        out[`${t}-${mode}`] = sheet(rows);
      }
    }
    return { out, log };
  });
  for (const l of shots.log) console.log(l);
  for (const [k, v] of Object.entries(shots.out)) writeFileSync(`${OUT}/${k}.png`, Buffer.from(v.split(',')[1], 'base64'));
  console.log(`${Object.keys(shots.out).length} sheets in ${OUT}`);
} finally {
  await close();
}
