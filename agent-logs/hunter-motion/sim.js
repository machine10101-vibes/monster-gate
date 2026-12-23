// Drives the real Player through moves without the game around it: used by strips.mjs (pictures) and measure.mjs (numbers).
import * as THREE from 'three';
import { Player } from '../../src/entities/player.js';
import { GEAR } from '../../src/data/catalog.js';
import { gaitRate } from '../../src/entities/hunterGait.js';
import { comboStep, stepLunge } from '../../src/entities/attackCombos.js';

export const DT = 1 / 60;
/** One weapon for every way of fighting, with the class that carries it. */
export const WEAPONS = {
  sword: ['ironsword', 'warrior'], onehammer: ['irononehammer', 'paladin'], greatsword: ['irongreatsword', 'paladin'],
  axe: ['yetikingaxe', 'warrior'], hammer: ['ironhammer', 'paladin'], spear: ['yetispear', 'warrior'], scythe: ['raptorscythe', 'warrior'],
  dual: ['darkdual', 'warrior'], claws: ['tigerclaws', 'rogue'], dagger: ['irondagger', 'rogue'], longbow: ['darkbow', 'ranger'],
  shortbow: ['darkshortbow', 'ranger'], crossbow: ['darkcrossbow', 'ranger'], staff: ['darkstaff', 'mage'], wand: ['darkwand', 'mage'],
};
const noop = new Proxy({}, { get: () => () => {} });
export function make(name) {
  const [held, classId] = WEAPONS[name];
  const item = GEAR.find((g) => g.item?.held === held)?.item;
  if (!item) throw new Error(`no item ${held}`);
  const scene = new THREE.Scene();
  const p = new Player({ scene, monsters: [], time: 0, fx: noop, audio: noop, gather: { train() {} }, progress: { classId, data: {} } });
  p.pos.set(0, 0, 0);
  p.setLook({ skin: 1, hair: 2, style: 0, tunic: 1 });
  p.setArmor({});
  p.setSheath(held);
  p.setHeld(held);
  p.drawWeapon();
  p.item = item;
  p.mvx = 0;
  p.mvz = 0;
  for (let i = 0; i < 90; i++) tick(p);
  return p;
}
/** One frame: wanted travel vx, vz (world) and yaw. */
export function tick(p, vx = 0, vz = 0, yaw = p.yaw) {
  p.game.time += DT;
  const wasX = p.mvx;
  const wasZ = p.mvz;
  const rate = p.state === 'attack' ? 26 : vx || vz ? 15 : 12;
  p.mvx += (vx - p.mvx) * Math.min(1, DT * rate);
  p.mvz += (vz - p.mvz) * Math.min(1, DT * rate);
  p.speed = Math.hypot(p.mvx, p.mvz);
  const along = (x, z) => x * Math.sin(p.yaw) + z * Math.cos(p.yaw);
  p.accSm += ((along(p.mvx, p.mvz) - along(wasX, wasZ)) / DT - p.accSm) * Math.min(1, DT * 9);
  p.pos.x += p.mvx * DT;
  p.pos.z += p.mvz * DT;
  let d = (yaw - p.yaw) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  const turn = p.state === 'attack' ? 0 : d * Math.min(1, DT * 16);
  p.yaw += turn;
  p.yawRate += (turn / DT - p.yawRate) * Math.min(1, DT * 8);
  p.castT = Math.max(0, p.castT - DT);
  p.stateT += DT;
  p.stride(DT);
  p.tickStow(DT);
  p.pose(DT);
  p.syncObj();
  p.obj.updateMatrixWorld(true);
}
export function beginStep(p, combo) {
  p.attackItem = p.item;
  p.combo = combo;
  p.attackHit = true;
  const step = comboStep(p.item, p.heldKind, combo);
  p.attackStep = step;
  p.attackHitFrac = step.hit;
  p.setState('attack', p.item.dur * step.dur);
  return step;
}
/** The three-step chain, each step cut short at its cancel point as a held button does. each(step, tt) after every frame. */
export function chain(p, each, { cut = true, rest = 0.6 } = {}) {
  for (let c = 0; c < 3; c++) {
    const step = beginStep(p, c);
    const end = cut && c < 2 ? step.cancel : 1;
    while (p.stateT / p.stateDur < end) {
      const v = stepLunge(step, p.stateT / p.stateDur);
      tick(p, Math.sin(p.yaw) * v, Math.cos(p.yaw) * v);
      each(c, Math.min(1, p.stateT / p.stateDur), step);
    }
  }
  p.setState('idle');
  for (let t = 0; t < rest; t += DT) { tick(p); each(3, t, null); }
}
export { THREE, gaitRate };
