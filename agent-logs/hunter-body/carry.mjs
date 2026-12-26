// node carry.mjs <checkout> <held,...>: how a carried weapon, the arms and the head ride over a stride at a walk, run and sprint.
const root = process.argv[2];
const helds = (process.argv[3] || 'blade').split(',');
const THREE = await import(`${root}/node_modules/three/build/three.module.js`);
const { Player } = await import(`${root}/src/entities/player.js`);
const { GEAR } = await import(`${root}/src/data/catalog.js`);
const { ITEMS } = await import(`${root}/src/data/items.js`);
const noop = new Proxy({}, { get: () => () => {} });
const DT = 1 / 60;
function tick(p, v = 0) {
  p.game.time += DT;
  const was = p.mvz;
  p.mvx = 0;
  p.mvz += (v - p.mvz) * Math.min(1, DT * (v ? 15 : 12));
  p.speed = Math.abs(p.mvz);
  p.accSm += ((p.mvz - was) / DT - p.accSm) * Math.min(1, DT * 9);
  p.pos.z += p.mvz * DT;
  p.yawRate += (0 - p.yawRate) * Math.min(1, DT * 8);
  p.castT = Math.max(0, p.castT - DT);
  p.stateT += DT;
  p.stride(DT); p.tickStow(DT); p.pose(DT); p.syncObj();
  p.obj.updateMatrixWorld(true);
}
for (const held of helds) {
  const out = [held];
  for (const v of [1.9, 4.7, 6.4]) {
    const p = new Player({ scene: new THREE.Scene(), monsters: [], time: 0, fx: noop, audio: noop, gather: { train() {} }, progress: { classId: 'warrior', data: {} } });
    p.pos.set(0, 0, 0); p.setLook({}); p.setArmor({}); p.setSheath(held); p.setHeld(held); p.drawWeapon();
    p.item = GEAR.find((g) => g.item?.held === held)?.item || ITEMS.find((i) => i.held === held);
    p.mvx = p.mvz = p.accSm = p.yawRate = 0;
    for (let i = 0; i < 60; i++) tick(p);
    for (let k = 0; k < 120; k++) tick(p, v);
    const m = p.model; const c0 = p.cycle; const rows = [];
    for (let k = 0; k < 400 && p.cycle - c0 < Math.PI * 2; k++) {
      tick(p, v);
      const e = new THREE.Euler().setFromQuaternion(m.head.getWorldQuaternion(new THREE.Quaternion()), 'YXZ');
      rows.push({ pitch: Math.asin(new THREE.Vector3(0, 0, 1).transformDirection(m.heldSlot.matrixWorld).y), armR: m.armR.rotation.x, armL: m.armL.rotation.x, yaw: e.y - p.yaw });
    }
    const span = (k) => (Math.max(...rows.map((r) => r[k])) - Math.min(...rows.map((r) => r[k]))).toFixed(2);
    const range = (k) => `${Math.min(...rows.map((r) => r[k])).toFixed(2)}..${Math.max(...rows.map((r) => r[k])).toFixed(2)}`;
    out.push(`${v} m/s (${rows.length} frames): weapon ${span('pitch')} about ${(rows.reduce((a, r) => a + r.pitch, 0) / rows.length).toFixed(2)}  armR ${range('armR')}  armL ${range('armL')}  head ${span('yaw')}`);
  }
  console.log(out.join('\n  '));
}
