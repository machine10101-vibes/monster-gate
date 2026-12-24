/**
 * Contact sheet of what stands in the two great instances: every `build...` of a prop module on a plain stage, an Orc
 * Warrior's height marked beside it.
 *
 *   MOD=/src/world/hollowmereProps.js [ONLY=Pillar,Tomb] [ARGS='{"Pillar":[1,8,3]}'] node agent-logs/great-instances/props.mjs [out-dir]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { ROOT, stage } from '../throne-instances/stage.mjs';

const OUT = process.argv[2] || `${ROOT}agent-logs/great-instances/shots`;
mkdirSync(OUT, { recursive: true });
const MOD = process.env.MOD || '/src/world/hollowmereProps.js';
const { page, close } = await stage([MOD], OUT, '');
try {
  const shots = await page.evaluate(async ({ MOD, only, args, TW, COLS, ang }) => {
    const { KIT } = window;
    const THREE = KIT.three;
    const P = KIT[MOD];
    const names = Object.keys(P).filter((k) => k.startsWith('build') && (!only || only.includes(k.slice(5))));
    const canvas = document.createElement('canvas');
    const TH = TW;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(TW, TH, false);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x2a2e37);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 1.9));
    const key = new THREE.DirectionalLight(0xffffff, 1.7);
    key.position.set(2, 4, 3);
    scene.add(key);
    const man = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.9, 0.08), new THREE.MeshBasicMaterial({ color: 0xff40a0 }));
    scene.add(man);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
    const el = document.createElement('canvas');
    const rows = Math.ceil(names.length / COLS);
    el.width = COLS * TW; el.height = rows * TH;
    const ctx = el.getContext('2d');
    ctx.font = '13px sans-serif';
    const log = [];
    const mats = { solid: new THREE.MeshLambertMaterial({ vertexColors: true }), glow: new THREE.MeshBasicMaterial({ vertexColors: true }) };
    names.forEach((name, i) => {
      const t0 = performance.now();
      let parts;
      try { parts = P[name](...(args[name.slice(5)] || [1 + (i % 3)])); } catch (e) { log.push(`${name} FAILED ${e.message}`); return; }
      const ms = performance.now() - t0;
      const g = new THREE.Group();
      let tris = 0;
      for (const p of parts) { if (!p.geo) continue; g.add(new THREE.Mesh(p.geo, mats[p.kind])); tris += p.geo.index.count / 3; }
      const b = new THREE.Box3().setFromObject(g);
      const c = b.getCenter(new THREE.Vector3());
      const r = b.getSize(new THREE.Vector3()).length() / 2;
      scene.add(g);
      man.position.set(b.max.x + 0.3, 0.95 + Math.min(0, b.min.y), 0);
      const d = r / Math.sin((15 * Math.PI) / 180) * 0.92;
      cam.position.set(c.x + Math.sin(ang) * d * 0.94, c.y + d * 0.34, c.z + Math.cos(ang) * d * 0.94);
      cam.lookAt(c);
      renderer.render(scene, cam);
      scene.remove(g);
      ctx.drawImage(canvas, (i % COLS) * TW, Math.floor(i / COLS) * TH);
      ctx.fillStyle = '#fff';
      ctx.fillText(`${name.slice(5)} ${(tris / 1000).toFixed(1)}k ${Math.round(ms)}ms`, (i % COLS) * TW + 6, Math.floor(i / COLS) * TH + 15);
      log.push(`${name} ${Math.round(tris)} tris ${Math.round(ms)} ms  y ${b.min.y.toFixed(2)}..${b.max.y.toFixed(2)}`);
    });
    return { png: el.toDataURL('image/png'), log };
  }, { MOD, only: process.env.ONLY?.split(','), args: JSON.parse(process.env.ARGS || '{}'), TW: Number(process.env.TW || 300), COLS: Number(process.env.COLS || 6), ang: Number(process.env.ANG || 0.6) });
  for (const l of shots.log) console.log(l);
  writeFileSync(`${OUT}/props.png`, Buffer.from(shots.png.split(',')[1], 'base64'));
  console.log(`${OUT}/props.png`);
} finally {
  await close();
}
