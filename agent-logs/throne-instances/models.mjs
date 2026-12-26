/**
 * Contact sheets of the throne guards and the two lords, on a plain stage under one light: front, three-quarter, side,
 * back and the head close, with the Orc Warrior and the old knights beside them for the reference look.
 *
 *   node agent-logs/throne-instances/models.mjs [out-dir]   (ONLY=dawn,hell,lords,weapons,orc,posesdawn,poseshell,juggernaut,king,deaths)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { ROOT, stage } from './stage.mjs';

const OUT = process.argv[2] || `${ROOT}agent-logs/throne-instances/shots`;
mkdirSync(OUT, { recursive: true });
const MODS = ['/src/data/throneLords.js', '/src/entities/dawnMarshal.js', '/src/entities/hellguard.js', '/src/entities/hellcaster.js', '/src/entities/juggernaut.js', '/src/engine/materials.js', '/src/engine/voxel.js', '/src/entities/knightKit.js', '/src/entities/knights.js', '/src/entities/limbJoints.js', '/src/entities/mobFamilies.js', '/src/entities/monsters.js', '/src/entities/orc.js', '/src/entities/throneGuards.js', '/src/entities/throneLordModels.js', '/src/entities/weaponsThrone.js'];
const { page, close } = await stage(MODS, OUT, `only=${process.env.ONLY || 'dawn,hell'}&tw=${process.env.TW || ''}`);
try {
  const sheets = await page.evaluate(async () => {
    const { KIT } = window;
    const THREE = KIT.three;
    const G = KIT['/src/entities/throneGuards.js'];
    const KN = KIT['/src/entities/knights.js'];
    const ONLY = new URLSearchParams(location.search).get('only').split(',');
    const TW = Number(new URLSearchParams(location.search).get("tw")) || 380;
    const TH = Math.round(TW * 1.21);
    const canvas = document.createElement('canvas');
    canvas.width = TW;
    canvas.height = TH;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(TW, TH, false);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x23272f);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(2, 4, 3);
    scene.add(key);
    const grid = new THREE.GridHelper(16, 32, 0x8a8f99, 0x4a4f58);
    scene.add(grid);
    const cam = new THREE.PerspectiveCamera(30, TW / TH, 0.05, 100);
    const view = (obj, ang, { h = 4.4, look = 0.5, zoom = 1 } = {}) => {
      scene.add(obj);
      cam.position.set((Math.sin(ang) * h * 2.15) / zoom, h * (look + 0.1), (Math.cos(ang) * h * 2.15) / zoom);
      cam.lookAt(0, h * look, 0);
      renderer.render(scene, cam);
      scene.remove(obj);
      return canvas;
    };
    const sheet = (rows) => {
      const cols = Math.max(...rows.map((r) => r.length));
      const out = document.createElement('canvas');
      out.width = cols * TW;
      out.height = rows.length * TH;
      const ctx = out.getContext('2d');
      ctx.font = '16px sans-serif';
      rows.forEach((row, r) => row.forEach(([label, ...a], c) => {
        ctx.drawImage(view(...a), c * TW, r * TH);
        ctx.fillStyle = '#fff';
        ctx.fillText(label, c * TW + 8, r * TH + 20);
      }));
      return out.toDataURL('image/png');
    };
    const turn = (label, root, o = {}) => [
      [`${label} front`, root, 0, o], [`${label} 3/4`, root, 0.7, o], [`${label} side`, root, Math.PI / 2, o], [`${label} back`, root, Math.PI - 0.4, o],
      [`${label} head`, root, 0.4, { ...o, look: o.headAt || 0.78, zoom: 3 }],
    ];
    const out = {};
    if (ONLY.includes('dawn')) out.dawn = sheet([turn('Ser Aurelion', KIT['/src/entities/dawnMarshal.js'].buildDawnMarshal().root)]);
    if (ONLY.includes('hell')) out.hell = sheet([turn('Throneguard', KIT['/src/entities/hellguard.js'].buildHellguard().root), turn('Hellcaster', KIT['/src/entities/hellcaster.js'].buildHellcaster().root), turn('Malgrath', G.buildHellMarshal().root)]);
    if (ONLY.includes('lords')) {
      const T = KIT['/src/entities/throneLordModels.js'];
      out.lords = sheet([turn('Holy Juggernaut', KIT['/src/entities/juggernaut.js'].buildHolyJuggernaut().root, { h: 4.6, headAt: 0.8 }), turn('Shadow King', T.buildShadowKing().root, { h: 4.8, headAt: 0.8 })]);
    }
    if (ONLY.includes('posesdawn') || ONLY.includes('poseshell') || ONLY.includes('juggernaut') || ONLY.includes('king') || ONLY.includes('close') || ONLY.includes('deaths')) {
      // Every windup and blow, posed by the game's own animation (the effects go nowhere here).
      const T0 = performance.now();
      const { MONSTER_BUILDERS } = KIT['/src/entities/monsters.js'];
      console.log(`loaded in ${Math.round(performance.now() - T0)} ms`);
      const { FAMILY_BY_TYPE } = KIT['/src/entities/mobFamilies.js'];
      const { poseJoints } = KIT['/src/entities/limbJoints.js'];
      const { THRONE_SCALE, HOLY_JUGGERNAUT_SKILLS, SHADOW_KING_SKILLS } = KIT['/src/data/throneLords.js'];
      const sink = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : sink), apply: () => sink });
      const STUB = { fx: sink, vfx: sink, audio: sink, world: sink, hud: sink, shake() {}, punch() {}, player: null };
      const cam2 = new THREE.PerspectiveCamera(30, TW / TH, 0.1, 200);
      const pose = (type, atk, state, at2, ang, o = {}) => {
        const model = MONSTER_BUILDERS[type]();
        const obj = new THREE.Group();
        obj.add(model.root);
        const bs = THRONE_SCALE[type];
        obj.scale.setScalar(bs);
        scene.add(obj);
        const m = { type, id: type, model, obj, state: 'idle', atk, hp: 1, maxHp: 1, flash: 0, x: 0, y: 0, z: 0, yaw: 0, t: 0, baseScale: bs, puppet: true, game: STUB, warn() {}, clearWarn() {} };
        const fam = FAMILY_BY_TYPE.get(type);
        const run = (st, secs, spd = 0) => {
          m.state = st;
          m.t = 0;
          for (let t = 0; t < secs - 1e-6; t += 1 / 60) {
            m.t += 1 / 60;
            const r = fam.animate(m, 1 / 60, { spd, t: 3 + t, hk: 0, lookSm: 0, spawnS: 1, dist: 5, lat: 0, bank: 0 });
            model.root.position.y = poseJoints(m, 1 / 60, r?.rootY || 0);
            model.root.rotation.x = r?.rootX || 0;
          }
        };
        run('idle', 0.6);
        if (state === 'walk') run('chase', at2, 3.2);
        else if (state === 'dead') {
          const fl = {};
          for (let u = 0; u < at2; u += 1 / 60) fam.dead(m, 1 / 60, { u, dissolve: () => 0, ease: (k) => k * k * (3 - 2 * k), side: 1, bs, fl, floor: 0 });
        } else if (state.startsWith('>')) {
          const [w, s] = state.slice(1).split('|');
          run(w, o.wind || 1);
          run(s, at2);
        } else if (state !== 'idle') run(state, at2);
        const h = 4.2 * bs;
        cam2.position.set(Math.sin(ang) * h * 2.9, h * 0.75, Math.cos(ang) * h * 2.9);
        cam2.lookAt(0, h * 0.5, 0);
        renderer.render(scene, cam2);
        scene.remove(obj);
        return canvas;
      };
      const poses = (rows) => {
        const cols = Math.max(...rows.map((r) => r.length));
        const el = document.createElement('canvas');
        el.width = cols * TW;
        el.height = rows.length * TH;
        const ctx = el.getContext('2d');
        ctx.font = '16px sans-serif';
        rows.forEach((row, r) => row.forEach(([label, ...a], c) => {
          ctx.drawImage(pose(...a), c * TW, r * TH);
          ctx.fillStyle = '#fff';
          ctx.fillText(label, c * TW + 8, r * TH + 20);
        }));
        console.log(`drew at ${Math.round(performance.now() - T0)} ms`);
        return el.toDataURL('image/png');
      };
      const guard = (t, atk, wind) => [
        [`${t}`, t, atk, 'idle', 0, 0.5], [`${t} walk`, t, atk, 'walk', 0.55, 0.9], [`${atk} wind`, t, atk, 'wind', wind, 0.6],
        [`${atk} strike`, t, atk, '>wind|strike', 0.14, 0.6, { wind }], [`${atk} strike side`, t, atk, '>wind|strike', 0.2, Math.PI / 2, { wind }], [`${t} back`, t, atk, 'idle', 0, Math.PI - 0.5],
      ];
      if (ONLY.includes('posesdawn')) out.posesDawn = poses([guard('holythroneguard', 'smash', 0.55), guard('holylightbearer', 'bolt', 0.8), guard('dawnmarshal', 'smash', 0.55)]);
      if (ONLY.includes('poseshell')) out.posesHell = poses([guard('demonthroneguard', 'cleave', 0.55), guard('demonhellcaster', 'bolt', 0.8), guard('hellmarshal', 'cleave', 0.55)]);
      const lord = (t, skills) => poses([
        [[t, t, null, 'idle', 0, 0.5], ['walk', t, null, 'walk', 1.3, 0.8], ['walk side', t, null, 'walk', 0.9, Math.PI / 2], ['back', t, null, 'idle', 0, Math.PI - 0.5]],
        ...Object.entries(skills).map(([k, s]) => [
          [`${k} wind`, t, k, `${k}wind`, s.wind, 0.6], [`${k} wind side`, t, k, `${k}wind`, s.wind, Math.PI / 2],
          [`${k} end`, t, k, `>${k}wind|${k}`, s.strike, 0.6, { wind: s.wind }],
          [`${k} end side`, t, k, `>${k}wind|${k}`, s.strike, Math.PI / 2, { wind: s.wind }],
        ]),
      ]);
      if (ONLY.includes('juggernaut')) out.juggernaut = lord('holyjuggernaut', HOLY_JUGGERNAUT_SKILLS);
      if (ONLY.includes('king')) out.king = lord('shadowking', SHADOW_KING_SKILLS);
      if (ONLY.includes('close')) out.close = poses([['shadowking', 'eclipse', 'eclipsewind', 1.35, 0.6], ['shadowking', null, 'idle', 0, 0.2], ['shadowking', null, 'idle', 0, 0.6]].map((a) => [a[2], ...a]).reduce((row, a) => (row[0].push(a), row), [[]]));
      if (ONLY.includes('deaths')) out.deaths = poses(['holyjuggernaut', 'shadowking', 'holythroneguard', 'demonhellcaster'].map((t) => [0.4, 0.8, 1.2, 1.7, 2.2].map((u) => [`${t} ${u}`, t, null, 'dead', u, 0.7])));
    }
    if (ONLY.includes('weapons')) {
      const W = KIT['/src/entities/weaponsThrone.js'];
      const { meshVoxels } = KIT['/src/engine/voxel.js'];
      const { toonMaterial } = KIT['/src/engine/materials.js'];
      const { AtlasBaker } = KIT['/src/entities/knightKit.js'];
      const row = (label, fn) => {
        const b = new AtlasBaker();
        const r = fn();
        const p = b.add(r.M, 0.0075, r.ox, r.oy, r.oz);
        const map = b.bake(THREE);
        const g = new THREE.Group();
        const spin = new THREE.Group();
        for (const [geo, mat] of [[p.solid, toonMaterial({ map })], [p.glow, new THREE.MeshBasicMaterial({ vertexColors: true })]]) if (geo) spin.add(new THREE.Mesh(geo, mat));
        spin.rotation.x = -Math.PI / 2;
        g.add(spin);
        const box = new THREE.Box3().setFromObject(g);
        const len = box.max.y - box.min.y;
        g.children[0].position.y = -box.min.y + 0.1;
        const o = { h: len * 1.15, look: 0.5 };
        return [[label, g, 0, o], [`${label} 3/4`, g, 0.8, o], [`${label} side`, g, Math.PI / 2, o], [`${label} head`, g, 0.5, { ...o, look: 0.78, zoom: 2.6 }], [`${label} grip`, g, 0.5, { ...o, look: 0.2, zoom: 2.6 }]];
      };
      out.weapons = sheet([row('Dawnbreaker', W.dawnbreakerVoxels), row('Daystar', W.daystarVoxels)]);
      out.weapons2 = sheet([row('Nightfall', W.nightfallVoxels), row('Fang', W.malgrathFangVoxels)]);
    }
    if (ONLY.includes('orc')) {
      const { buildOrcWarrior } = KIT['/src/entities/orc.js'];
      out.orc = sheet([turn('Orc Warrior', buildOrcWarrior().root, { h: 2.6 }), turn('Holy Knight', KN.buildHolyKnight().root), turn('Demon Knight', KN.buildDemonKnight().root)]);
    }
    return out;
  });
  for (const [name, url] of Object.entries(sheets)) {
    writeFileSync(`${OUT}/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
    console.log('wrote', `${OUT}/${name}.png`);
  }
} finally {
  await close();
}
