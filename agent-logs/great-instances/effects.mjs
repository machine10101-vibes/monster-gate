/**
 * The rare effects and staff bolts of the two great instances, on a plain floor, moment by moment:
 *
 *   ONLY=sunlessduke,ysmera [AT=0.12,0.3,0.55,0.9] node agent-logs/great-instances/effects.mjs procs [out-dir] [tag]
 *   node agent-logs/great-instances/effects.mjs bolts [out-dir] [tag]         in flight, and the moment after they land
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { ROOT, stage } from '../throne-instances/stage.mjs';

const WHAT = process.argv[2] || 'procs';
const OUT = process.argv[3] || `${ROOT}agent-logs/great-instances/shots`;
const TAG = process.argv[4] || 'now';
mkdirSync(OUT, { recursive: true });
const { page, close } = await stage(['/src/engine/vfx.js', '/src/engine/fx.js', '/src/systems/rareProcs.js', '/src/systems/skillfx.js', '/src/systems/grandBolts.js', '/src/data/grandBosses.js', '/src/entities/humanoid.js', '/src/engine/materials.js'], OUT, '');
try {
  const url = await page.evaluate(async ({ WHAT, only, AT, W, H }) => {
    const { KIT } = window, THREE = KIT.three;
    const { VFX } = KIT['/src/engine/vfx.js'], FX = KIT['/src/engine/fx.js'], P = KIT['/src/systems/rareProcs.js'], S = KIT['/src/systems/skillfx.js'], B = KIT['/src/systems/grandBolts.js'];
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(W, H, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1c2028);
    scene.add(new THREE.HemisphereLight(0xb8c8e0, 0x484038, 1.6));
    const sun = new THREE.DirectionalLight(0xfff0d8, 2); sun.position.set(4, 9, 6); scene.add(sun);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x5a5c58 })); scene.add(floor);
    const dummy = (x, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.7, 0.5), new THREE.MeshLambertMaterial({ color: c })); m.position.set(x, 0.85, z); scene.add(m); };
    dummy(0, 0, 0x7a6a5a); dummy(2.4, -1.2, 0x5a5048); dummy(-2.2, -1.6, 0x5a5048); dummy(0.6, 4.2, 0x3a5a7a);
    const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 100);
    camera.position.set(5.4, 5.2, 8.2); camera.lookAt(0, 1.2, 0.4); camera.updateMatrixWorld();
    const mon = (x, z) => ({ x, y: 0, z, afflict() {}, dead: false });
    const m = mon(0, 0);
    const game = { scene, camera, renderer, world: { heightAt: () => 0 }, monsters: [m, mon(2.4, -1.2), mon(-2.2, -1.6)], player: { pos: { x: 0.6, y: 0, z: 4.2 }, maxHp: 1, heal() {} }, strikeMonster() {}, screenOf: () => [0, 0], fx: null, later: [], net: null };
    game.fx = new FX.FX(scene, { motes: 20, density: 1, particles: 400 });
    game.vfx = new VFX(game);
    const tick = (n) => { for (let i = 0; i < n; i++) { game.vfx.update(1 / 60, camera); game.fx.update(1 / 60, 0, game.player.pos, 1, 0, 0); } };
    const all = WHAT === 'bolts' ? Object.keys(B.GRAND_STYLES) : Object.keys(KIT['/src/data/grandBosses.js'].GRAND_BOSSES);
    const names = all.filter((n) => !only || only.includes(n));
    const cells = [];
    for (const name of names) {
      const row = [];
      const shot = (label) => { renderer.render(scene, camera); const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(canvas, 0, 0); g.fillStyle = '#fff'; g.font = '13px sans-serif'; g.fillText(label, 6, 15); row.push(c); };
      if (WHAT === 'bolts') {
        const mesh = S.buildProjectileMesh({ kind: name }); mesh.position.set(-3, 1.5, 0); mesh.rotation.y = Math.PI / 2; scene.add(mesh);
        const p = { kind: name, mesh, age: 0, vx: 16, vy: 0, vz: 0, x: -3, y: 1.5, z: 0 };
        S.initProjectile(game, p);
        for (let i = 0; i < 9; i++) { p.age += 1 / 60; mesh.position.x += 16 / 60; S.tickProjectile(game, p, 1 / 60); tick(1); }
        camera.position.set(-1, 2.2, 4.2); camera.lookAt(-1, 1.4, 0); camera.updateMatrixWorld();
        shot(name);
        mesh.position.x = -0.5; S.endProjectile(game, p, true); scene.remove(mesh); tick(5); shot('lands'); tick(200);
      } else {
        if (!P.fireRareProc(game, name, m, 100)) row.push(document.createElement('canvas'));
        let t = 0;
        for (const at of AT) { tick(Math.round((at - t) * 60)); t = at; shot(`${name} ${at}s`); }
        tick(260);
      }
      cells.push(row);
    }
    const COLS = WHAT === 'bolts' ? 3 : 1, rows = Math.ceil(cells.length / COLS), n = Math.max(...cells.map((r) => r.length));
    const sheet = document.createElement('canvas'); sheet.width = W * n * COLS; sheet.height = H * rows;
    const g = sheet.getContext('2d');
    cells.forEach((r, i) => r.forEach((c, j) => g.drawImage(c, ((i % COLS) * n + j) * W, Math.floor(i / COLS) * H)));
    return sheet.toDataURL('image/jpeg', 0.9);
  }, { WHAT, only: process.env.ONLY?.split(','), AT: (process.env.AT || '0.12,0.3,0.55,0.9').split(',').map(Number), W: Number(process.env.W || 400), H: Number(process.env.H || 260) });
  writeFileSync(`${OUT}/${WHAT}-${TAG}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`${OUT}/${WHAT}-${TAG}.jpg`);
} finally { await close(); }
