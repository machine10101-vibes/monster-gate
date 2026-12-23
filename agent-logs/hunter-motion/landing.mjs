// node agent-logs/hunter-motion/landing.mjs [weapon,...] [step]  Where the fist and the weapon's tip are from contact on (ahead, up; metres).
import { THREE, make, chain } from './sim.js';
const [names = 'sword,onehammer,greatsword,axe,hammer,scythe,dual,claws,dagger', only = '3'] = process.argv.slice(2);
for (const n of names.split(',')) {
  const p = make(n); const v = new THREE.Vector3(); const out = [];
  const at = () => `${((v.x - p.pos.x) * Math.sin(p.yaw) + (v.z - p.pos.z) * Math.cos(p.yaw)).toFixed(2)},${v.y.toFixed(2)}`;
  chain(p, (c, tt, step) => {
    if (c !== only - 1 || tt < step.hit - 0.06 || tt > step.hit + 0.3) return;
    p.model.hand.getWorldPosition(v); const h = at();
    p.model.heldSlot.localToWorld(v.set(0, 0, p.heldTipZ || 1)); out.push(`${tt.toFixed(2)} ${h}>${at()}`);
  }, { cut: false });
  console.log(n.padEnd(10), out.filter((_, i) => i % 2 === 0).join(' | '));
}
process.exit(0);
