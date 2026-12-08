/**
 * Live three.js Monster Gate hero. Particles and the ring follow pointer /
 * touch / tilt. Visual only: no sockets, saves, or auth.
 */

import * as THREE from 'three';

const DESKTOP_POINTS = 900;
const MOBILE_POINTS = 280;
const RING_RADIUS = 1.55;

function particleCount(coarse) {
  return coarse ? MOBILE_POINTS : DESKTOP_POINTS;
}

function fillSwarm(count) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const t = Math.random() * Math.PI * 2;
    const tube = Math.random() * 0.55;
    const along = (Math.random() - 0.5) * 3.2;
    const r = RING_RADIUS + Math.cos(t * 3) * 0.08;
    positions[i * 3] = Math.cos(t) * (r + tube * 0.22);
    positions[i * 3 + 1] = Math.sin(t) * (r + tube * 0.22) * 0.92;
    positions[i * 3 + 2] = along;
    const ember = Math.random();
    colors[i * 3] = 1;
    colors[i * 3 + 1] = 0.22 + ember * 0.55;
    colors[i * 3 + 2] = 0.08 + ember * 0.12;
    seeds[i] = Math.random() * Math.PI * 2;
  }
  return { positions, colors, seeds };
}

function makeRing() {
  const group = new THREE.Group();
  const outer = new THREE.Mesh(
    new THREE.TorusGeometry(RING_RADIUS, 0.11, 18, 96),
    new THREE.MeshStandardMaterial({
      color: 0x1a1214,
      metalness: 0.85,
      roughness: 0.35,
      emissive: 0x3a1408,
      emissiveIntensity: 0.55,
    }),
  );
  const gold = new THREE.Mesh(
    new THREE.TorusGeometry(RING_RADIUS + 0.02, 0.035, 12, 96),
    new THREE.MeshBasicMaterial({ color: 0xd2a756 }),
  );
  const inner = new THREE.Mesh(
    new THREE.TorusGeometry(RING_RADIUS - 0.22, 0.02, 10, 80),
    new THREE.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0.85 }),
  );
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(RING_RADIUS - 0.28, 48),
    new THREE.MeshBasicMaterial({
      color: 0xff2a12,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  group.add(outer, gold, inner, disc);
  return group;
}

function makeBeasts() {
  const beasts = [];
  const geo = new THREE.IcosahedronGeometry(0.16, 0);
  for (let i = 0; i < 7; i++) {
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: i % 2 ? 0x142810 : 0x2a1014,
        emissive: i % 2 ? 0x1f5a22 : 0x5a1208,
        emissiveIntensity: 0.8,
        roughness: 0.7,
      }),
    );
    mesh.userData.phase = Math.random() * Math.PI * 2;
    mesh.userData.speed = 0.35 + Math.random() * 0.45;
    mesh.userData.orbit = 0.15 + Math.random() * 0.35;
    mesh.scale.setScalar(0.7 + Math.random() * 1.1);
    beasts.push(mesh);
  }
  return beasts;
}

export function mountHero3d(canvas, opts = {}) {
  if (!canvas?.getContext) return { ok: false, stop() {} };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !opts.coarse,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return { ok: false, stop() {} };
  }
  if (!renderer.getContext()) {
    renderer.dispose();
    return { ok: false, stop() {} };
  }

  renderer.setPixelRatio(Math.min(opts.devicePixelRatio || (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1, opts.coarse ? 1.25 : 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x070308, 0.18);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 40);
  camera.position.set(0, 0.08, 4.15);

  scene.add(new THREE.AmbientLight(0x3a2030, 0.55));
  const ember = new THREE.PointLight(0xff4a1a, 18, 12);
  ember.position.set(0, 0, 0.2);
  scene.add(ember);
  const gold = new THREE.PointLight(0xedc874, 10, 10);
  gold.position.set(1.4, 0.8, 1.6);
  scene.add(gold);

  const ring = makeRing();
  scene.add(ring);

  const count = particleCount(!!opts.coarse);
  const swarm = fillSwarm(count);
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(swarm.positions, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(swarm.colors, 3));
  const points = new THREE.Points(
    geom,
    new THREE.PointsMaterial({
      size: opts.coarse ? 0.035 : 0.028,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  scene.add(points);

  const beasts = makeBeasts();
  for (const b of beasts) scene.add(b);

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointer = (event) => {
    const src = event.touches?.[0] || event;
    const w = opts.widthFn?.() || canvas.clientWidth || 1;
    const h = opts.heightFn?.() || canvas.clientHeight || 1;
    pointer.tx = (src.clientX / w) * 2 - 1;
    pointer.ty = (src.clientY / h) * 2 - 1;
  };
  const onTilt = (event) => {
    const g = Number(event.gamma);
    const b = Number(event.beta);
    if (Number.isFinite(g)) pointer.tx = Math.max(-1, Math.min(1, g / 35));
    if (Number.isFinite(b)) pointer.ty = Math.max(-1, Math.min(1, (b - 45) / 35));
  };

  const target = opts.target || (typeof window !== 'undefined' ? window : null);
  target?.addEventListener?.('pointermove', onPointer, { passive: true });
  target?.addEventListener?.('touchmove', onPointer, { passive: true });
  target?.addEventListener?.('deviceorientation', onTilt, { passive: true });

  let w = 0;
  let h = 0;
  const resize = () => {
    w = Math.max(1, Math.floor(opts.widthFn?.() || canvas.clientWidth || canvas.parentElement?.clientWidth || 1));
    h = Math.max(1, Math.floor(opts.heightFn?.() || canvas.clientHeight || canvas.parentElement?.clientHeight || 1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  target?.addEventListener?.('resize', resize);

  const clock = new THREE.Clock();
  let raf = 0;
  let running = true;
  const pos = geom.getAttribute('position');
  let lastT = 0;

  const tick = () => {
    if (!running) return;
    const t = clock.getElapsedTime();
    const dt = Math.min(0.05, lastT ? t - lastT : 0.016);
    lastT = t;
    pointer.x += (pointer.tx - pointer.x) * 0.08;
    pointer.y += (pointer.ty - pointer.y) * 0.08;

    ring.rotation.z = t * 0.12;
    ring.rotation.y = pointer.x * 0.28;
    ring.rotation.x = -pointer.y * 0.18;
    camera.position.x = pointer.x * 0.45;
    camera.position.y = 0.08 + pointer.y * -0.28;
    camera.lookAt(0, 0, 0);
    ember.intensity = 16 + Math.sin(t * 2.4) * 4;

    for (let i = 0; i < count; i++) {
      const seed = swarm.seeds[i];
      let z = pos.getZ(i) + dt * (0.55 + (seed % 1) * 0.9);
      if (z > 2.4) z = -2.6;
      const swirl = t * 0.7 + seed;
      pos.setX(i, pos.getX(i) + Math.sin(swirl) * 0.002 + pointer.x * 0.004);
      pos.setY(i, pos.getY(i) + Math.cos(swirl * 1.1) * 0.002 - pointer.y * 0.003);
      pos.setZ(i, z);
    }
    pos.needsUpdate = true;

    for (const beast of beasts) {
      const phase = beast.userData.phase + t * beast.userData.speed;
      const z = ((phase * 0.7) % 4.2) - 2.4;
      const orbit = beast.userData.orbit;
      beast.position.set(Math.sin(phase) * orbit, Math.cos(phase * 0.8) * orbit * 0.6, z);
      beast.rotation.x += dt * 0.8;
      beast.rotation.y += dt * 1.1;
    }

    renderer.render(scene, camera);
    raf = (opts.requestAnimationFrame || globalThis.requestAnimationFrame)(tick);
  };
  tick();

  const stop = () => {
    running = false;
    (opts.cancelAnimationFrame || globalThis.cancelAnimationFrame)?.(raf);
    target?.removeEventListener?.('pointermove', onPointer);
    target?.removeEventListener?.('touchmove', onPointer);
    target?.removeEventListener?.('deviceorientation', onTilt);
    target?.removeEventListener?.('resize', resize);
    geom.dispose();
    points.material.dispose();
    ring.traverse((obj) => {
      obj.geometry?.dispose?.();
      obj.material?.dispose?.();
    });
    for (const beast of beasts) {
      beast.geometry?.dispose?.();
      beast.material?.dispose?.();
    }
    renderer.dispose();
  };

  return { ok: true, stop, renderer };
}
