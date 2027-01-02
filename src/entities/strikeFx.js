import * as THREE from 'three';
import { blowTime, strokeOf, THROWERS } from './blow.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { S } from '../data/pirates.js';
import { leadOf, serverAnimState, strokesOf } from './serverAnim.js';

/**
 * What a monster's blow leaves in the air and on the ground, taken from where its weapon really is: a ribbon behind the
 * blade, the claws or the tail that is moving, a glint on it as it is about to fall, teeth shutting where the jaws are,
 * the ground breaking where the weapon comes down, and light and sparks drawn in to the hand of one that throws. It
 * also carries the body forward with the blow, and keeps the light of a windup from hiding the monster it is on.
 *
 * It runs once a frame after the monster has been posed (Monster.animate) on the blow World 1 told every screen of
 * (src/entities/blow.js), with dice every screen shares.
 */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (u) => u * u * (3 - 2 * u);

/** What each edge is made of: [the ribbon's colour, its heart, how long it lasts]. */
const EDGE = {
  steel: [0xc4d4e8, 0xffffff, 0.17], gold: [0xffc95a, 0xfff6d0, 0.2], holy: [0xffd97a, 0xffffff, 0.24], shadow: [0x7a48e0, 0xe8d8ff, 0.24], fel: [0x7be04a, 0xf0ffd0, 0.22],
  fire: [0xff6a1e, 0xfff0b0, 0.24], hell: [0xff3a1e, 0xffd890, 0.24], sun: [0xffc040, 0xfffbe0, 0.22], ghost: [0x3aff8a, 0xe0ffe8, 0.24], deep: [0x35c8f0, 0xe0fbff, 0.24],
  ice: [0x9adcff, 0xffffff, 0.22], storm: [0x7ab8ff, 0xffffff, 0.2], claw: [0xf2e6cf, 0xffffff, 0.15], blood: [0xd83a5a, 0xffe0e6, 0.2], bone: [0xe6dcc0, 0xffffff, 0.17],
  // The courts of Hollowmere and the Loomdeep.
  soul: [0x3ae0c8, 0xb8fff0, 0.24], amber: [0xffa82a, 0xffe08a, 0.22], petal: [0xf4b0c8, 0xffffff, 0.22], spore: [0xc06ad0, 0xf0b8ff, 0.22], silk: [0xc8d4ff, 0xffffff, 0.22],
  venom: [0xa8e04a, 0xf6ffd0, 0.2], bog: [0x9ac05a, 0xf0ffd0, 0.2], stone: [0xd9c9a8, 0xffffff, 0.18], water: [0x7ad0ee, 0xffffff, 0.2], hide: [0xd8cbb4, 0xffffff, 0.15],
  star: [0x9fd0ff, 0xffffff, 0.22], moon: [0xb8c8ff, 0xffffff, 0.22], silver: [0xdce4f4, 0xffffff, 0.18],
  // Wet, and with hardly any light in it.
  ink: [0x24305c, 0x54689c, 0.24],
};
const OF = {
  orcscout: 'steel', orcwarrior: 'steel', orcwarlock: 'fel', darkelfscout: 'shadow', darkelfrogue: 'shadow', darkelfmage: 'shadow', darkdwarfwarrior: 'steel', darkdwarfcannoneer: 'steel', darkdwarfhunter: 'steel',
  pirate: 'steel', corsair: 'steel', gunner: 'steel', firstmate: 'steel', cursedpirate: 'ghost', drownedpirate: 'deep', pirateking: 'ghost', darkelfblade: 'shadow', darkelfhexer: 'shadow', shadowguard: 'shadow', darkprince: 'shadow',
  darkdwarfaxe: 'steel', darkdwarfbolt: 'steel', slagmaster: 'fire', blackrockking: 'fire', cyclopsbrute: 'stone', cyclopshurler: 'stone', herdmaster: 'stone', stoneseer: 'stone', cyclopsking: 'stone',
  cinderthrall: 'fire', embercaster: 'fire', furnacewarden: 'fire', flamecaller: 'fire', magmalord: 'fire', hellbrute: 'hell', hellcaller: 'hell', chainwarden: 'hell', pittyrant: 'hell', lesserdemon: 'hell', greaterdemon: 'hell', demonhellcaster: 'hell', demonthroneguard: 'hell', hellmarshal: 'hell',
  tombjackal: 'sun', embalmer: 'sun', sunvizier: 'sun', greatsphinx: 'sun', demonknight: 'hell', holyknight: 'holy', keepwarden: 'steel', holythroneguard: 'holy', holylightbearer: 'holy', dawnmarshal: 'holy', holyjuggernaut: 'holy', shadowking: 'shadow',
  yetiking: 'ice', snowyeti: 'ice', giantsnowwolf: 'ice', oasiscroc: 'hide', trex: 'hide', sobekar: 'gold', sickleraptor: 'gold', darksycledragon: 'shadow', volcanum: 'fire', lavabudgedragon: 'fire', grandiose: 'water', sandworm: 'stone',
  scorpion: 'venom', velthra: 'blood', thornling: 'blood', skyrend: 'storm', stormfledgling: 'storm', quagmaw: 'bog', bogling: 'bog', grimthresh: 'fire', strawling: 'bone', varkarn: 'stone', tuskbeetle: 'stone', morrowgaunt: 'ghost', gloamhound: 'ghost',
  bellwarden: 'deep', shellscuttler: 'deep', wraith: 'shadow',
  gravewright: 'soul', grimmaul: 'claw', hask: 'blood', sercorvin: 'soul', countess: 'blood', vorgrath: 'stone', doctorthorne: 'venom', patchwork: 'storm', evaine: 'water', sunlessduke: 'blood',
  courtthrall: 'steel', bloodacolyte: 'blood', gravehusk: 'bone', khezzik: 'amber', siccara: 'petal', brannoch: 'spore', quillmarrow: 'amber', vesskir: 'venom', lumivane: 'moon', omm: 'bog', skolath: 'venom', oletha: 'silk', ysmera: 'shadow',
  silkling: 'shadow', hiveguard: 'amber', mothcaller: 'moon',
  // The Starfall Orrery's, then Castle Sangrave's.
  lanternmaiden: 'star', brassbull: 'gold', stararcher: 'star', twainblade: 'star', tidecrab: 'water', weigher: 'gold', midnightsting: 'shadow', clockworklion: 'gold', starwright: 'storm', sunwyrm: 'sun',
  brasssentinel: 'gold', starreader: 'star', springwinder: 'gold', clockhound: 'gold', cogmite: 'gold',
  bleedingknight: 'blood', moonbound: 'moon', larderthing: 'stone', redhuntress: 'blood', bloodabbess: 'blood', headsman: 'steel', maskedcount: 'silver', chandelierwidow: 'fire', belfryfiend: 'stone', undyinglord: 'blood',
  palefootman: 'steel', redhandmaid: 'blood', castlehalberd: 'steel', kennelhound: 'blood', candlecrawler: 'fire',
  // The Rimewake's.
  rimeraider: 'ice', rimesinger: 'ice', sigrunn: 'steel', brineback: 'water', rimejarl: 'ice',
  // The Dry Cistern's.
  dustviper: 'venom', fangcaster: 'venom', wellbreaker: 'stone', urnback: 'water', viperqueen: 'venom',
  // The Squibworks'.
  squibsapper: 'steel', squibgunner: 'fire', kegtusk: 'fire', madamsquib: 'fire', bangbottle: 'fire',
  // The Undercap's.
  capling: 'steel', glowgill: 'star', bolete: 'stone', amanita: 'silver', puffgut: 'stone',
  // The Midnight Carnival's.
  malletclown: 'gold', knifethrower: 'silver', strongman: 'steel', farrows: 'fire',
  dancingbear: 'claw', pennyseer: 'moon', dapplegrin: 'gold', ringmaster: 'moon',
  // The Unwritten Tale's.
  unfinished: 'silver', inkblot: 'shadow', cranewyrm: 'silver', joustsnail: 'steel',
  foldedknight: 'silver', paperqueen: 'gold', marginhare: 'steel', inkscribe: 'ink',
};
const THRONE = /^(throne|dusk|umbra|void|gloom|night|shade|shadow)/;
export const edgeOf = (type) => EDGE[OF[type] || (THRONE.test(type) ? 'shadow' : 'claw')];

/** What flies up where its weapon meets the ground, and the light left in the cracks. */
const EARTH = { chips: [0x7a6a55, 0x5d5142, 0x94836a], dust: 0xa89c88, hot: 0 };
const HOT = { fire: 0xff6a1e, hell: 0xff3a1e, fel: 0x7be04a, ghost: 0x3aff8a, deep: 0x35c8f0, shadow: 0x8a5aff, holy: 0xffd060, sun: 0xffb830, storm: 0x7ab8ff, ice: 0x9adcff, soul: 0x3ae0c8, amber: 0xffa82a, spore: 0xc06ad0, star: 0x8ab8ff, moon: 0xb8c8ff };
const SOIL = { ice: { chips: [0xe8f6ff, 0xb8dcf0, 0x8fc0dc], dust: 0xdcecf6 }, fire: { chips: [0x2e2320, 0x4a2a1c, 0xff7a28], dust: 0x5a4a44 }, hell: { chips: [0x2a1614, 0x4a1c14, 0xff4a20], dust: 0x5a403c }, bog: { chips: [0x3a3a22, 0x55502c, 0x6a6a3a], dust: 0x6a6a4c }, water: { chips: [0x9adcf0, 0xd8f6ff, 0x5ab0d0], dust: 0xd0ecf6 }, sun: { chips: [0xd9b878, 0xb8925a, 0xf0d8a0], dust: 0xdcc490 } };
export const soilOf = (type) => ({ ...EARTH, ...SOIL[OF[type]], hot: HOT[OF[type]] || 0 });

const _v = new THREE.Vector3();
const _inv = new THREE.Matrix4();
const _m = new THREE.Matrix4();
const _box = new THREE.Box3();

/** The far end of what hangs on a joint, seen from the joint, and how wide it is there. */
function measure(node) {
  node.updateWorldMatrix(true, true);
  _inv.copy(node.matrixWorld).invert();
  const tip = new THREE.Vector3();
  let best = 0;
  const pts = [];
  node.traverse((o) => {
    const pos = o.isMesh && o.visible && o.geometry?.attributes?.position;
    if (!pos) return;
    _m.multiplyMatrices(_inv, o.matrixWorld);
    const step = Math.max(1, Math.floor(pos.count / 700));
    for (let i = 0; i < pos.count; i += step) {
      _v.fromBufferAttribute(pos, i).applyMatrix4(_m);
      const d = _v.lengthSq();
      pts.push(_v.x, _v.y, _v.z);
      // Of two as far as each other it is the first, on every screen: not whichever the rounding favours.
      if (d > best * 1.00001) {
        best = d;
        tip.copy(_v);
      }
    }
  });
  if (best <= 0) return null;
  const len = Math.sqrt(best);
  _box.makeEmpty();
  for (let i = 0; i < pts.length; i += 3) {
    _v.set(pts[i], pts[i + 1], pts[i + 2]);
    if (_v.dot(tip) > best * 0.45) _box.expandByPoint(_v);
  }
  return { tip, len, wide: Math.max(0.02, (_box.max.x - _box.min.x) * 0.42), mid: _box.getCenter(new THREE.Vector3()) };
}

const listOf = (v) => (Array.isArray(v) ? v : v ? [v] : []);

/** The parts of this body that strike: { node, kind: 'blade' | 'claw' | 'tail' }. */
function strikersOf(m) {
  const p = m.model?.parts || {};
  // A body may say for itself what it strikes with.
  if (p.strikers) return p.strikers;
  const out = [];
  const add = (node, kind) => node?.isObject3D && !out.some((s) => s.node === node) && out.push({ node, kind });
  // A body that says itself what it strikes with (src/entities/greatBossAI.js).
  if (p.strikers) {
    for (const s of p.strikers) add(s.node, s.kind);
    return out;
  }
  const quad = ['tiger', 'grizzly', 'timberwolf', 'giantsnowwolf'].includes(m.type);
  if (!THROWERS.has(m.type)) add(p.sword, 'blade');
  add(p.weapon, 'blade');
  for (const b of listOf(p.blades)) add(b, 'blade');
  if (!p.blades?.length && p.hand && !p.orb && !p.gun) add(p.hand, 'blade');
  add(p.scythe, 'blade');
  add(p.flail, 'blade');
  add(p.axe, 'blade');
  if (p.axe) add(p.wrists?.[0], 'claw');
  else for (const w of listOf(p.wrists)) add(w, 'claw');
  for (const a of listOf(p.arms)) {
    if (a.c) add(a.c, 'blade');
    else if (a.hand && m.type !== 'trex' && m.type !== 'raptor' && m.type !== 'sickleraptor') add(a.hand, 'claw');
  }
  for (const l of listOf(p.legs)) {
    if (l.paw && l.front && quad) add(l.paw, 'claw');
    else if (l.foot && ['sickleraptor', 'raptor', 'trex'].includes(m.type)) add(l.foot, 'claw');
  }
  for (const l of listOf(p.fore)) add(l.l, 'claw');
  for (const c of listOf(p.claws)) add(c.f || (c.isObject3D ? c : null), 'claw');
  if (m.model.kin && p.knees) for (const k of (p.paws || p.knees).slice(0, 2)) add(k, 'claw');
  if (p.sting) add(p.sting, 'tail');
  else if (Array.isArray(p.tail) && p.tail.length > 1) add(p.tail[p.tail.length - 1], 'tail');
  if (p.fluke) add(p.fluke, 'tail');
  return out;
}

const HEADED = new Set(['boar', 'tuskbeetle', 'thornling', 'varkarn']);

/** Measured the first time it strikes, and kept with its model. */
function rigOf(m) {
  if (m.strikeRig && m.strikeRig.model === m.model) return m.strikeRig;
  const edges = [];
  for (const s of strikersOf(m)) {
    const at = measure(s.node);
    if (at) edges.push({ ...s, ...at, was: new THREE.Vector3(), now: new THREE.Vector3(), base: new THREE.Vector3(), v: 0, seen: false, ribbon: null });
  }
  const p = m.model?.parts || {};
  const jaw = p.jaw?.isObject3D ? p.jaw : null;
  return (m.strikeRig = { model: m.model, edges, jaw: jaw && measure(jaw) ? { node: jaw, ...measure(jaw) } : null });
}

/** How far a blow carries the whole body forward, in the monster's own size: a bite and a thrust the most. */
const REACH = { tiger: 0.5, timberwolf: 0.5, giantsnowwolf: 0.42, gloamhound: 0.4, stormfledgling: 0.4, bogling: 0.4, budgedragon: 0.42, lavabudgedragon: 0.36, grizzly: 0.34, trex: 0.55, raptor: 0.45, sickleraptor: 0.4, oasiscroc: 0.5, boar: 0.5, wraith: 0.6, scorpion: 0.3, tuskbeetle: 0.55, thornling: 0.4, shellscuttler: 0.3, slime: 0.9, voidslime: 0.9, sandworm: 0, grandiose: 0, volcanum: 0.34, darksycledragon: 0.42 };
const NO_STEP = new Set(['lesserdemon']);
/** Blows that are thrown with all the feet set. */
const BRACED = { clockhound: 'snap', castlehalberd: 'strikeO' };

/** Blows that come down on the ground, and those that are only teeth or pincers. */
const SLAMS = /^(slam|stomp|maul|swipe3)$/;
const LIGHT = /^(bite|snap|peck|pinch|sting)/;

/** Those that spring: the whole body goes with it, from the moment it leaves the ground. */
const SPRING = /^(leap|lunge|pounce)/;

/** Forward shift of the body at this moment of the blow, in the model's own units. */
export function stepOf(m) {
  const s = blowTime(m);
  if (s == null || NO_STEP.has(m.type)) return 0;
  const b = m.blow;
  if (THROWERS.has(m.type)) {
    // A shot shoves the shooter back on its heels, and it comes up into its stance again.
    if (b.name !== 'attack' || s < 0) return 0;
    return -(GUNS[m.type]?.kick ?? 0.05) * clamp(s / 0.04, 0, 1) * Math.exp(-s * 6);
  }
  if (b.name !== 'attack') return 0;
  const n = strokesOf(m.type);
  const stroke = strokeOf(m, n);
  const way = serverAnimState(m.type, 'attack', stroke);
  if (BRACED[m.type] === way) return 0;
  const jump = SPRING.test(way);
  const A = (REACH[m.type] ?? 0.42 / Math.max(1, (m.baseScale || 1) * 0.8)) * (jump ? 1.7 : 1);
  const off = jump ? leadOf(m.type, stroke) : 0.16;
  const back = -0.3 * A;
  if (s < -off) return back * smooth(clamp((s + b.wind) / Math.max(0.05, b.wind - off), 0, 1));
  if (s < 0.02) return back + (A - back) * (1 - Math.pow(1 - (s + off) / (off + 0.02), jump ? 1.4 : 2));
  if (s < 0.2) return A;
  return A * (1 - smooth(clamp((s - 0.2) / 0.5, 0, 1)));
}

/** Those who shoot a gun or a bow: what the shot is made of, and how hard it kicks. */
const GUNS = {
  gunner: { powder: true, color: 0xffa030, hot: 0xfff0c0, size: 0.85, kick: 0.16 },
  darkdwarfcannoneer: { powder: true, color: 0xff8a24, hot: 0xffecb0, size: 1.25, kick: 0.26 },
  darkdwarfhunter: { color: 0x9cfc8a, hot: 0xf0ffe8, size: 0.9, kick: 0.1 },
  darkdwarfbolt: { color: 0xff8a30, hot: 0xffe8c0, size: 1, kick: 0.12 },
};

/** The point an attack gathers at: the orb or the muzzle it holds, or its open hand. */
function gatherAt(m, out) {
  const p = m.model.parts;
  const mouth = GUNS[m.type] && p.gun?.userData?.muzzle;
  if (mouth) {
    p.gun.updateWorldMatrix(true, false);
    out.set(mouth[0] * S, mouth[1] * S, mouth[2] * S).applyMatrix4(p.gun.matrixWorld);
    return true;
  }
  if (m.model.headAt != null && (m.model.focus || p.weapon)) {
    // The throne halls' casters throw from the head of the staff (throwBolt in src/entities/throneAI.js).
    const staff = m.model.focus || p.weapon;
    staff.updateWorldMatrix(true, false);
    staff.localToWorld(out.set(0, 0, m.model.headAt));
    return true;
  }
  const node = p.orb?.isObject3D ? p.orb : p.muzzle?.isObject3D ? p.muzzle : p.gun?.isObject3D ? p.gun : p.handL || p.hand || p.weapon;
  if (!node?.isObject3D) return false;
  node.getWorldPosition(out);
  return true;
}

const _tip = new THREE.Vector3();
const _base = new THREE.Vector3();

function ribbonFor(m, e) {
  if (e.ribbon?.owner === e) return e.ribbon;
  const [color, hot, life] = edgeOf(m.type);
  e.ribbon = m.game.vfx.ribbon?.(e, color, { hot, life, rake: e.kind === 'claw' ? 3 : 0 }) || null;
  return e.ribbon;
}

/** Its weapon comes down on the ground at (x, z): `power` is about how wide a hole it makes. */
export function breakGround(g, x, y, z, power, { chips, dust, hot } = EARTH) {
  const { vfx } = g;
  vfx.crack?.(x, z, 0.75 + power * 0.85, { hot, life: 2.4 + power * 0.8 });
  vfx.debris?.(x, y + 0.12, z, { color: chips, count: Math.round(6 + power * 7), speed: 2.2 + power * 1.3, size: [0.05 + power * 0.02, 0.12 + power * 0.07], up: 3.2 + power * 1.1, spread: power * 0.3, life: 1.6 });
  vfx.plume?.(x, y + 0.1, z, { color: [dust], count: Math.round(5 + power * 3), spread: 0.2 + power * 0.3, out: 1.3 + power * 0.9, up: 0.7, size: 0.45 + power * 0.28, life: 0.9 + power * 0.2, grow: 2.2, ring: true, alpha: 0.4, lift: 0.3, drag: 2.4 });
  if (hot) {
    vfx.sparks?.(x, y + 0.2, z, [hot, hot, 0xffffff], Math.round(7 + power * 4), 3 + power, 0.07 + power * 0.01, 0.5, 6, 2.6);
    vfx.flash?.(x, y + 0.7, z, hot, 1.6 + power * 0.7, 0.2, 7 + power * 2);
  }
}

/** Teeth shutting on what is before them. */
function snap(m, jaw) {
  const g = m.game;
  jaw.node.updateWorldMatrix(true, false);
  const at = _v.copy(jaw.mid).applyMatrix4(jaw.node.matrixWorld);
  const size = clamp(jaw.len * (m.baseScale || 1), 0.3, 2.4);
  const [color, hot] = edgeOf(m.type);
  const f = { x: Math.sin(m.yaw), z: Math.cos(m.yaw) };
  const x = at.x + f.x * size * 0.35;
  const z = at.z + f.z * size * 0.35;
  for (const up of [1, -1]) g.vfx.slashArc(x - f.x * size * 0.55, at.y + up * size * 0.12, z - f.z * size * 0.55, m.yaw, { radius: size * 1.05, thick: size * 0.3, sweep: 1.7, color, hot, tilt: 1.52, flip: up, life: 0.17, sweepT: 0.06, tail: 0.9 });
  const R = monsterDice(m, 'spit', m.blow?.n || 0);
  for (let i = 0; i < 9; i++) g.fx.emit(x + (R() - 0.5) * size * 0.6, at.y + (R() - 0.3) * size * 0.4, z + (R() - 0.5) * size * 0.6, f.x * (1 + R() * 2.4) + (R() - 0.5) * 2.6, 0.6 + R() * 2.2, f.z * (1 + R() * 2.4) + (R() - 0.5) * 2.6, i % 3 ? 0xeef2ee : color, 0.035 + size * 0.02 * R(), 0.3 + R() * 0.2, 9);
}

/** The same point into _tip, and remembered: a shot leaves from where the mouth was before the kick. */
function mouthAt(m) {
  if (!gatherAt(m, _tip)) return false;
  const was = (m.mouth ||= { at: new THREE.Vector3(), n: -1 });
  was.at.copy(_tip);
  was.n = m.blow.n;
  return true;
}

/** A gun or a bow about to go off: a fuse burning down to the powder, or the bolt's head heating on the string. */
function prime(m, s, gun) {
  const g = m.game;
  if (!mouthAt(m)) return;
  const u = clamp((s + m.blow.wind) / m.blow.wind, 0, 1);
  const k = gun.size * (m.baseScale || 1);
  const [fx, fz] = [Math.sin(m.yaw), Math.cos(m.yaw)];
  const flick = 1 + (0.1 + 0.16 * u) * Math.sin(s * 71) * Math.sin(s * 43);
  g.vfx.glowNow?.(_tip.x, _tip.y, _tip.z, gun.color, (0.35 + 1.25 * u * u) * k * flick, 0.45 + 0.55 * u);
  g.vfx.glowNow?.(_tip.x, _tip.y, _tip.z, gun.hot, (0.1 + 0.5 * u * u) * k * flick, 0.4 + 0.6 * u);
  // How far back along the weapon the fire or the charge has still to run before it is at the mouth.
  const left = (1 - u) * 0.75 * k;
  const [x, y, z] = [_tip.x - fx * left, _tip.y + 0.07 * k, _tip.z - fz * left];
  g.vfx.glowNow?.(x, y, z, gun.hot, (0.24 + 0.12 * u) * k * flick, 1);
  for (const { R } of monsterEvents(m, 'prime', gun.powder ? 46 : 34, u > 0.06)) {
    const a = R() * Math.PI * 2;
    const v = 0.5 + R() * 1.5;
    if (gun.powder) g.fx.emit(x, y, z, Math.cos(a) * v, 0.7 + R() * 1.7, Math.sin(a) * v, R() < 0.4 ? gun.hot : gun.color, 0.03 + R() * 0.035, 0.3 + R() * 0.2, 5);
    else {
      // Motes run in to the head of the bolt.
      const r = (0.45 + R() * 0.45) * k;
      const h = (R() - 0.5) * r * 1.6;
      g.fx.emit(_tip.x + Math.cos(a) * r, _tip.y + h, _tip.z + Math.sin(a) * r, (-Math.cos(a) * r) / 0.26, -h / 0.26, (-Math.sin(a) * r) / 0.26, R() < 0.35 ? gun.hot : gun.color, 0.035 + R() * 0.035, 0.26, 0);
    }
  }
  if (gun.powder) for (const { R } of monsterEvents(m, 'fuse', 9, u > 0.1)) g.vfx.puff?.(x, y + 0.06, z, (R() - 0.5) * 0.3, 0.55, (R() - 0.5) * 0.3, 0x8a8690, 0.14 * k, 0.6, { alpha: 0.4, grow: 2.4 });
}

/** The shot goes off: the flame or the snap of it at the mouth, what it throws ahead, and the dust under the shooter. */
function letFly(m) {
  const g = m.game;
  const gun = GUNS[m.type];
  const b = m.blow;
  // From where the mouth was as it went off: by now the kick has thrown it up.
  if (m.mouth?.n === b.n) _tip.copy(m.mouth.at);
  else if (!gatherAt(m, _tip)) return;
  const k = (gun?.size ?? 1) * (m.baseScale || 1);
  const [x, y, z] = [_tip.x, _tip.y, _tip.z];
  const [fx, fz] = [Math.sin(m.yaw), Math.cos(m.yaw)];
  // Down the line it was shot along, if it is known.
  const slope = m.shotAt ? clamp((m.shotAt[1] - y) / Math.max(1, Math.hypot(m.shotAt[0] - x, m.shotAt[2] - z)), -1, 1) : 0;
  const axis = { x: fx, y: slope, z: fz };
  const steel = OF[m.type] === 'steel' || OF[m.type] === 'stone';
  const [color, hot] = gun ? [gun.color, gun.hot] : steel ? [0xd9c9a8, 0xffffff] : edgeOf(m.type);
  const R = monsterDice(m, 'letFly', b.n);
  const line = (len, wide, side, up, tint, life) => g.vfx.streak?.({ x, y, z }, { x: x + (fx * (1 - Math.abs(side)) + fz * side) * len, y: y + (up + slope) * len, z: z + (fz * (1 - Math.abs(side)) - fx * side) * len }, { color: tint, width: wide, life });
  if (gun?.powder) {
    // A tongue of flame straight ahead, a star of shorter ones round it, and the smoke rolling out after.
    g.vfx.glow?.(x + fx * 0.25 * k, y, z + fz * 0.25 * k, color, 2.3 * k, 0.16, { grow: 0.5 });
    g.vfx.glow?.(x + fx * 0.15 * k, y, z + fz * 0.15 * k, hot, 1.1 * k, 0.1, { grow: 0.4 });
    line(1.7 * k, 0.42 * k, 0, 0, color, 0.15);
    line(1.2 * k, 0.24 * k, 0, 0, hot, 0.12);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + R();
      line((0.5 + R() * 0.45) * k, 0.13 * k, Math.cos(a) * 0.62, Math.sin(a) * 0.62, i % 2 ? color : hot, 0.13);
    }
    g.vfx.ring?.(x + fx * 0.3 * k, y, z + fz * 0.3 * k, { color, r0: 0.12, r1: 0.7 * k, life: 0.18, thick: 0.34, gain: 0.5, axis });
    g.vfx.plume?.(x + fx * 0.4 * k, y, z + fz * 0.4 * k, { color: [0x8a868c, 0x6a6670, 0xa8a4a8], count: 9, spread: 0.16 * k, out: 0.7, up: 0.35, size: 0.34 * k, life: 1.3, grow: 2.6, dir: { x: fx * 2.6, z: fz * 2.6 }, alpha: 0.55, lift: 0.5, drag: 2.4, hot: 0.2 });
    for (let i = 0; i < 16; i++) {
      const v = 3.5 + R() * 6;
      g.fx.emit(x, y, z, fx * v + (R() - 0.5) * 3, 0.4 + R() * 2.6, fz * v + (R() - 0.5) * 3, R() < 0.4 ? hot : color, 0.035 + R() * 0.05, 0.3 + R() * 0.35, 7);
    }
  } else if (gun) {
    // The string cracks: a ring of air pushed open by the bolt, its wake, and splinters of light off both limbs.
    g.vfx.glow?.(x, y, z, color, 1.5 * k, 0.14, { grow: 0.6 });
    line(2.2 * k, 0.17 * k, 0, 0, color, 0.18);
    line(1.6 * k, 0.07 * k, 0, 0, hot, 0.16);
    for (let i = 0; i < 2; i++) g.vfx.ring?.(x + fx * (0.1 + i * 0.5) * k, y, z + fz * (0.1 + i * 0.5) * k, { color: i ? hot : color, r0: 0.1, r1: (0.68 - i * 0.26) * k, life: 0.2 + i * 0.05, thick: 0.24, gain: 0.5, axis });
    for (const side of [-1, 1]) {
      line(0.7 * k, 0.09 * k, side * 0.9, 0.12, hot, 0.13);
      for (let i = 0; i < 6; i++) g.fx.emit(x - fx * 0.2 * k + fz * side * 0.35 * k, y, z - fz * 0.2 * k - fx * side * 0.35 * k, fz * side * (1 + R() * 2.4) + fx * R() * 2, 0.4 + R() * 1.6, -fx * side * (1 + R() * 2.4) + fz * R() * 2, R() < 0.4 ? hot : color, 0.03 + R() * 0.03, 0.26 + R() * 0.2, 7);
    }
  } else {
    // A spell or a stone leaves the hand: the air it opens, and what is dragged along behind it.
    if (!steel) {
      g.vfx.ring?.(x + fx * 0.2 * k, y, z + fz * 0.2 * k, { color, r0: 0.12, r1: 0.55 * k, life: 0.2, thick: 0.3, gain: 0.45, axis });
      line(1.3 * k, 0.17 * k, 0, 0, color, 0.15);
    }
    for (let i = 0; i < 9; i++) {
      const v = 2 + R() * 4;
      g.fx.emit(x, y, z, fx * v + (R() - 0.5) * 2.4, slope * v + (R() - 0.3) * 2.4, fz * v + (R() - 0.5) * 2.4, R() < 0.35 ? hot : color, 0.04 + R() * 0.045, 0.28 + R() * 0.25, steel ? 7 : 1);
    }
  }
  // It is shoved back on its heels, and the ground gives a little under them.
  const kick = gun ? gun.kick * 5 : 0.4;
  g.vfx.plume?.(m.x - fx * 0.25, m.y + 0.06, m.z - fz * 0.25, { color: [soilOf(m.type).dust], count: 4, spread: 0.2 * k, out: 0.6 + kick, up: 0.35, size: 0.22 + 0.12 * kick, life: 0.65, grow: 2.1, dir: { x: -fx * kick, z: -fz * kick }, alpha: 0.3, lift: 0.2, drag: 2.6 });
}

/** Light and motes drawn in to a hand that is about to throw. */
function gather(m, s) {
  const b = m.blow;
  const g = m.game;
  if (!mouthAt(m)) return;
  const u = clamp((s + b.wind) / b.wind, 0, 1);
  const steel = OF[m.type] === 'steel' || OF[m.type] === 'stone';
  const [color, hot] = steel ? [0xffb040, 0xffe6a8] : edgeOf(m.type);
  const k = m.baseScale || 1;
  const quiver = 1 + 0.12 * Math.sin(s * 61);
  if (!steel) {
    g.vfx.glowNow?.(_tip.x, _tip.y, _tip.z, color, (0.5 + 1.5 * smooth(u)) * k * quiver, 0.4 + 0.6 * u);
    g.vfx.glowNow?.(_tip.x, _tip.y, _tip.z, hot, (0.16 + 0.55 * u * u) * k * quiver, 0.4 + 0.6 * u);
  }
  for (const { R } of monsterEvents(m, 'gatherHand', steel ? 14 : 34, u > 0.12)) {
    const a = R() * Math.PI * 2;
    const h = (R() - 0.4) * 1.7;
    const r = (0.7 + R() * 0.7) * k;
    const T = 0.32;
    if (steel) g.fx.emit(_tip.x, _tip.y, _tip.z, Math.cos(a) * 0.5, 0.9 + R(), Math.sin(a) * 0.5, R() < 0.5 ? color : 0x8a8a92, 0.035 + R() * 0.03, 0.4, 1);
    else g.fx.emit(_tip.x + Math.cos(a) * r, _tip.y + h * k, _tip.z + Math.sin(a) * r, (-Math.cos(a) * r) / T, (-h * k) / T, (-Math.sin(a) * r) / T, R() < 0.35 ? hot : color, 0.05 + R() * 0.05, T, 0);
  }
}

/** Once a frame, after the pose is set. */
export function tickStrike(m, dt) {
  const s = blowTime(m);
  if (s == null || m.dead || !m.game?.vfx || !m.model?.root) return;
  const b = m.blow;
  try {
    if (THROWERS.has(m.type) && b.name === 'attack') {
      const gun = GUNS[m.type];
      if (b.phase === 'wind') (gun ? prime : gather)(m, s, gun);
      else if (!b.landed) {
        b.landed = true;
        if (s < 0.2) letFly(m);
      }
      // The barrel goes on smoking.
      if (gun?.powder) for (const { R } of monsterEvents(m, 'barrel', 13, s > 0.05 && s < 0.75)) if (gatherAt(m, _tip)) m.game.vfx.puff?.(_tip.x, _tip.y, _tip.z, (R() - 0.5) * 0.3, 0.6 + R() * 0.4, (R() - 0.5) * 0.3, 0x8a8690, 0.15 * gun.size, 0.8, { alpha: 0.42, grow: 2.6 });
      return;
    }
    // Before the weapon starts down nothing is drawn: only the swing itself is followed.
    if (s < -0.34 || s > b.strike + 0.12) return;
    const g = m.game;
    const rig = rigOf(m);
    const bs = m.baseScale || 1;
    const tall = (m.model.height || 1.6) * bs;
    let fast = null;
    for (const e of rig.edges) {
      e.node.updateWorldMatrix(true, false);
      const mat = e.node.matrixWorld;
      if (e.kind === 'claw') {
        _base.set(e.tip.x - e.wide, e.tip.y, e.tip.z).applyMatrix4(mat);
        _tip.set(e.tip.x + e.wide, e.tip.y, e.tip.z).applyMatrix4(mat);
      } else {
        _tip.copy(e.tip).applyMatrix4(mat);
        _base.copy(e.tip).multiplyScalar(e.kind === 'tail' ? 0.1 : e.len * bs > 1.6 ? 0.5 : 0.36).applyMatrix4(mat);
      }
      const v = e.seen === b.n + 1 && dt > 0 ? e.now.distanceTo(_tip) / dt : 0;
      e.v += (v - e.v) * 0.6;
      e.was.copy(e.now);
      e.now.copy(_tip);
      e.base.copy(_base);
      e.seen = b.n + 1;
      // How fast it is going for a body of this size.
      const pace = e.v / Math.max(1, tall * 0.55);
      const power = clamp((pace - 3.2) / 7, 0, 1);
      if (power > 0.02 || e.ribbon?.owner === e) {
        const r = power > 0.02 || e.ribbon?.owner === e ? ribbonFor(m, e) : null;
        r?.trail.add(_base, _tip, power);
      }
      e.pace = pace;
      // (Two feet that come down together are as fast as each other: it is the first of them on every screen, not whichever the rounding favours.)
      if (!fast || pace > fast.pace + 1e-3) fast = e;
    }
    const [color, hot] = edgeOf(m.type);
    if (!b.glint && s > -0.27 && s < 0) {
      b.glint = true;
      // A blade catches the light at the top of its swing.
      for (const e of rig.edges) {
        if (e.kind !== 'blade') continue;
        const size = clamp(e.len * bs * 0.4, 0.3, 1.3);
        g.vfx.glow(e.now.x, e.now.y, e.now.z, color, size, 0.16, { grow: -0.6, gain: 0.55 });
        g.vfx.streak({ x: e.base.x, y: e.base.y, z: e.base.z }, { x: e.now.x, y: e.now.y, z: e.now.z }, { color, width: 0.05 * size, life: 0.14 });
        break;
      }
    }
    // The ground breaks the moment the weapon is on it, and only if it is.
    const act = b.name === 'attack' ? serverAnimState(m.type, 'attack', strokeOf(m, strokesOf(m.type))) : b.name === 'local' ? m.state.replace(/wind$/, '') : b.name;
    const down = SLAMS.test(act);
    if (!b.ground && down && fast && s >= -0.02 && s < 0.25) {
      // A blow that is meant for the ground always finds it: under whatever of it is lowest.
      let low = fast;
      for (const e of rig.edges) if (e.kind !== 'tail' && e.now.y < low.now.y) low = e;
      b.ground = true;
      breakGround(g, low.now.x, m.y, low.now.z, clamp(bs * 0.75, 0.6, 3), soilOf(m.type));
    }
    if (!b.ground && !(LIGHT.test(act) && !m.model.fighter) && !m.running && !(b.lunge > 4) && fast && s > -0.05 && s < Math.min(b.strike, 0.42) && fast.kind !== 'tail' && fast.now.y - m.y < 0.1 * tall && fast.was.y > fast.now.y - 1e-3 && fast.pace > 1.2) {
      b.ground = true;
      const heavy = clamp(bs * (fast.kind === 'blade' ? 0.62 : 0.5) - 0.12, 0.3, 2.6);
      breakGround(g, fast.now.x, m.y, fast.now.z, heavy, soilOf(m.type));
    }
    if (!b.landed && s >= 0) {
      b.landed = true;
      const bite = rig.jaw && /bite|snap|peck|pounce|lunge|crunch/.test(act);
      if (bite) snap(m, rig.jaw);
      if (HEADED.has(m.type) || bite || b.name === 'attack') {
        const f = { x: Math.sin(m.yaw), z: Math.cos(m.yaw) };
        g.vfx.plume?.(m.x + f.x * 0.45 * bs, m.y + 0.08, m.z + f.z * 0.45 * bs, { color: [soilOf(m.type).dust], count: 4, spread: 0.25 * bs, out: 0.9 + 0.5 * bs, up: 0.45, size: 0.3 + 0.16 * bs, life: 0.7, grow: 2, dir: { x: f.x * 1.2, z: f.z * 1.2 }, alpha: 0.32, lift: 0.2, drag: 2.6 });
      }
    }
  } catch (e) {
    // A monster must go on fighting if an effect of its blow fails: the tests look here.
    m.strikeFailed = e;
  }
}

/** How much of a windup's glow is left on the body: enough to see it coming, not so much that it hides the monster. */
export function calmGlow(m) {
  const b = m.blow;
  if (!b || b.phase === 'rest' || m.flash > 0) return;
  m.model?.mat?.emissive?.multiplyScalar(0.16);
}
