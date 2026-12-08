import * as THREE from 'three';
import { createRuneGateVisual } from '../world/runeGate.js';
import { buildBoar, buildSlime, buildWraith } from '../entities/creatures.js';
import { pickHeroQuality } from './quality.js';

export { pickHeroQuality };

function reducedMotion() {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function makeEmbers(count) {
  const n = Math.max(0, count | 0);
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    seed[i] = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    if (seed[i] < 0) seed[i] += 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffc56a,
    size: 0.08,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  return { points: new THREE.Points(geo, mat), pos, seed, geo, n };
}

function tickEmbers(sys, t) {
  const { pos, seed, geo, n } = sys;
  for (let i = 0; i < n; i++) {
    const life = (t * (0.12 + seed[i] * 0.18) + seed[i]) % 1;
    const a = seed[i] * Math.PI * 2;
    const r = 0.4 + life * 5.8;
    pos[i * 3] = Math.cos(a + t * 0.15) * r * (0.35 + seed[i]);
    pos[i * 3 + 1] = 0.4 + life * 7.2;
    pos[i * 3 + 2] = 1.1 + Math.sin(a * 1.3 + t * 0.4) * (0.6 + life);
  }
  geo.attributes.position.needsUpdate = true;
}

function placeCreature(built, x, z, scale, yaw) {
  const root = built.root;
  root.scale.setScalar(scale);
  root.position.set(x, 0, z);
  root.rotation.y = yaw;
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.material = obj.material.clone();
      if (obj.material.color) obj.material.color.multiplyScalar(0.18);
      if (obj.material.emissive) obj.material.emissive.setHex(0x140206);
    }
  });
  return { root, baseX: x, baseZ: z, phase: Math.random() * Math.PI * 2 };
}

export async function mountHero(canvas, { quality: forced } = {}) {
  if (!canvas) return { stop() {}, quality: { mode: 'static' } };
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  let quality = forced || pickHeroQuality({
    innerWidth: typeof window !== 'undefined' ? window.innerWidth : 1280,
    cores: nav.hardwareConcurrency || 8,
    saveData: !!nav.connection?.saveData,
    reduced: reducedMotion(),
    coarse: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches,
  });
  if (quality.mode === 'static') return { stop() {}, quality };

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: quality.mode === 'full',
    alpha: false,
    powerPreference: quality.mode === 'full' ? 'high-performance' : 'default',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x070308, 1);
  renderer.shadowMap.enabled = quality.shadows;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x070308, 0.045);
  scene.background = new THREE.Color(0x070308);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
  const camBase = new THREE.Vector3(0, 3.35, 12.4);
  camera.position.copy(camBase);
  camera.lookAt(0, 2.6, 0);

  scene.add(new THREE.HemisphereLight(0x6a4a58, 0x08060a, 0.55));
  const moon = new THREE.DirectionalLight(0xc9d4ff, 0.35);
  moon.position.set(-8, 14, 6);
  scene.add(moon);
  const rim = new THREE.PointLight(0xff5a2a, 3.2, 22, 1.6);
  rim.position.set(0, 3.2, 2.4);
  scene.add(rim);
  const gold = new THREE.PointLight(0xffc56a, 1.1, 16, 2);
  gold.position.set(0, 6.2, 0.4);
  scene.add(gold);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(28, 48),
    new THREE.MeshStandardMaterial({ color: 0x12080b, roughness: 0.95, metalness: 0.02 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = quality.shadows;
  scene.add(ground);

  const gate = createRuneGateVisual({
    name: 'landing-gate',
    glow: quality.mode === 'full' ? 1.25 : 0.9,
    shadows: quality.shadows,
    smokeCount: Math.min(90, Math.round(quality.particles * 0.22) || 24),
  });
  scene.add(gate.group);

  const embers = makeEmbers(quality.particles);
  scene.add(embers.points);

  const silhouettes = [];
  if (quality.silhouettes) {
    silhouettes.push(
      placeCreature(buildWraith(), -1.1, 2.2, 1.15, 0.15),
      placeCreature(buildSlime('green'), 1.35, 2.6, 1.35, -0.2),
      placeCreature(buildBoar(), 0.15, 3.4, 0.85, 3.05),
    );
    for (const s of silhouettes) scene.add(s.root);
  }

  const volume = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.55, 5.2, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xff2a14,
      transparent: true,
      opacity: 0.07,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  volume.position.set(0, 2.7, 0.15);
  scene.add(volume);

  let composer = null;
  if (quality.bloom) {
    try {
      const { EffectComposer } = await import('three/addons/postprocessing/EffectComposer.js');
      const { RenderPass } = await import('three/addons/postprocessing/RenderPass.js');
      const { UnrealBloomPass } = await import('three/addons/postprocessing/UnrealBloomPass.js');
      const { OutputPass } = await import('three/addons/postprocessing/OutputPass.js');
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.7, 0.42);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      composer._bloom = bloom;
    } catch {
      quality = { ...quality, bloom: false };
    }
  }

  const pointer = { x: 0, y: 0, tx: 0, ty: 0, scroll: 0 };
  const onPointer = (event) => {
    const src = event.touches?.[0] || event;
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    pointer.tx = (src.clientX / w) * 2 - 1;
    pointer.ty = (src.clientY / h) * 2 - 1;
  };
  const onScroll = () => {
    const max = Math.max(1, (document.documentElement.scrollHeight || 1) - window.innerHeight);
    pointer.scroll = Math.min(1, Math.max(0, window.scrollY / max));
  };
  const onGyro = (event) => {
    if (event.gamma == null || event.beta == null) return;
    pointer.tx = Math.max(-1, Math.min(1, event.gamma / 35));
    pointer.ty = Math.max(-1, Math.min(1, (event.beta - 45) / 40));
  };

  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('touchmove', onPointer, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('deviceorientation', onGyro, { passive: true });

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth || 1;
    const h = canvas.clientHeight || window.innerHeight || 1;
    const dpr = Math.min(quality.dpr, window.devicePixelRatio || 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    composer?.setSize(w, h);
    composer?._bloom?.resolution.set(w, h);
  };
  resize();
  window.addEventListener('resize', resize);

  let raf = 0;
  let running = true;
  let last = performance.now();
  let fpsEma = 60;
  let degradeAt = 0;

  const frame = (now) => {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const fps = dt > 0 ? 1 / dt : 60;
    fpsEma = fpsEma * 0.9 + fps * 0.1;
    if (quality.bloom && fpsEma < 38) {
      degradeAt += dt;
      if (degradeAt > 1.6) {
        quality = { ...quality, bloom: false };
        composer = null;
      }
    } else degradeAt = 0;

    const t = now / 1000;
    pointer.x += (pointer.tx - pointer.x) * 0.06;
    pointer.y += (pointer.ty - pointer.y) * 0.06;
    const dolly = pointer.scroll * 1.8;
    camera.position.set(
      camBase.x + pointer.x * 0.85,
      camBase.y + 0.12 + pointer.y * -0.35 + pointer.scroll * 0.4,
      camBase.z - dolly,
    );
    camera.lookAt(pointer.x * 0.4, 2.55 - pointer.scroll * 0.3, 0);
    gate.tick(t);
    tickEmbers(embers, t);
    volume.material.opacity = 0.05 + 0.04 * (0.5 + 0.5 * Math.sin(t * 1.4));
    rim.intensity = 2.6 + Math.sin(t * 2.1) * 0.7;
    for (const s of silhouettes) {
      const walk = (t * 0.35 + s.phase) % 6;
      s.root.position.z = s.baseZ + Math.min(2.4, walk * 0.55);
      s.root.position.y = Math.abs(Math.sin(t * 2.4 + s.phase)) * 0.08;
      s.root.rotation.y = Math.atan2(0.15, 1) + Math.sin(t * 0.7 + s.phase) * 0.08;
    }
    if (composer && quality.bloom) composer.render();
    else renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    quality,
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('touchmove', onPointer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('deviceorientation', onGyro);
      window.removeEventListener('resize', resize);
      gate.dispose();
      embers.geo.dispose();
      embers.points.material.dispose();
      renderer.dispose();
    },
  };
}
