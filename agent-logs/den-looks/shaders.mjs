// node agent-logs/den-looks/shaders.mjs : builds each den in a browser and compiles every shader in it, printing what fails.
// The game's own renderer does not report a shader that will not compile: the mesh is simply not drawn.
import { createRequire } from 'node:module';
const ROOT = new URL('../../', import.meta.url).pathname;
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = 5500 + Math.floor(Math.random() * 90);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', cacheDir: `${process.env.TMPDIR || '/tmp'}/mg-den-shaders`, server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage();
  const seen = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') seen.push(m.text()); });
  page.on('pageerror', (e) => seen.push('PAGE ' + e.message));
  await page.goto(`http://127.0.0.1:${port}/src/data/varkarn.js`);
  const names = await page.evaluate(async () => {
    const three = (await (await fetch('/src/entities/monsters.js')).text()).match(/from "([^"]*three\.js[^"]*)"/)[1];
    const THREE = await import(three);
    const r = new THREE.WebGLRenderer(); r.setSize(16, 16);
    const mats = Object.fromEntries(['terrain', 'solid', 'glow', 'window'].map((k) => [k, new THREE.MeshBasicMaterial()]));
    const model = [{ geo: new THREE.BoxGeometry(), kind: 'solid' }];
    const models = new Proxy({}, { get: () => new Proxy([model, model, model, model], { get: (t, k) => (k in t ? t[k] : model) }) });
    const world = { mats, models, circle() {}, lightSpots: [], putAt() {}, heightAt: () => 0, putGroup() {}, scene: new THREE.Scene(), group: new THREE.Group() };
    const out = [];
    const { buildCasDen } = await import('/src/world/casindoraDens.js');
    for (const [f, b] of [['varkarnDen', 'buildVarkarnDen'], ['tideDen', 'buildTideDen'], ['morrowgauntDen', 'buildMorrowDen'], ['bellwardenDen', 'buildBellwardenDen'], ['hellmaw', 'buildHellmaw'], ['riddleTomb', 'buildRiddleTomb'], ['titanFold', 'buildTitanFold'], ['emberdeep', 'buildEmberdeep'], ['blackrockDelve', 'buildBlackrockDelve'], ['hollowmere', 'buildHollowmere'], ['loomdeep', 'buildLoomdeep'], ['starfallOrrery', 'buildStarfallOrrery'], ['castleSangrave', 'buildCastleSangrave'], ['volcanoDen', 'buildVolcanoDen'], ['budgeNest', 'buildBudgeNest']]) {
      const den = (await import(`/src/world/${f}.js`))[b](world, buildCasDen); den.prepare(); den.group.visible = true;
      const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
      const s = new THREE.Scene(); s.fog = new THREE.Fog(0, 1, 50); s.add(new THREE.HemisphereLight());
      const once = new Set();
      den.group.traverse((o) => { if (o.material?.isShaderMaterial && !once.has(o.material)) { once.add(o.material); const m = o.isPoints ? new THREE.Points(o.geometry, o.material) : new THREE.Mesh(o.geometry, o.material); m.frustumCulled = false; m.name = o.name; s.add(m); } });
      console.warn(`== ${f} ${once.size} shaders`);
      r.render(s, cam); out.push([f, once.size]);
    }
    return out;
  });
  console.log(JSON.stringify(names));
  for (const t of seen) if (/^==/.test(t)) console.log(t); else console.log(t.split('\n').filter((l) => /ERROR|Material Name|PAGE|> /.test(l)).slice(0, 8).join('\n') || t.slice(0, 200));
} finally { await browser.close(); await vite.close(); }
