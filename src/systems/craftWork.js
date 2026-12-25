import * as THREE from 'three';
import { SKILL_POSES } from '../entities/skillPoses.js';
import { buildHeld } from '../entities/humanoid.js';
import { COCK_FEATHER, buildArrowMesh } from './arrowMesh.js';
import { goodsMesh } from '../world/gatherModels.js';
import { METALS } from '../data/metals.js';
import { FURS, SHEEP } from '../data/weaving.js';
import { HIDES } from '../data/leather.js';

/**
 * Crafting done in the hunter's own hands: carving shafts from a log, fletching arrows, stringing bows, spinning wool,
 * weaving cloth, tanning hides and sewing. While the work's bar runs the hunter plays a looping pose (the timelines of those names in
 * src/entities/skillPoses.js) holding what they work on: a knife and a log stick shedding shavings, an arrow of the
 * metal being fletched with a feather laid along it, the bow being strung, a spindle turning under a hank of fleece, a
 * hand loom and its shuttle, a hide laced in a frame and a scraper, or a needle and the cloth or leather it is going through.
 *
 * The pose is the hunter's cast (castAnim / castT), so it reaches other screens with the hunter's act, as skill casts
 * do. What is worked rides after a dash in the name (carve-oak, fletch-iron, string-<bow id>) so every screen holds
 * the same thing. Game.startWork keeps castT topped up while the work runs and lets it run out when it stops; every
 * screen draws the props and shavings from its own copy of the hunter. Looks only.
 */

/** How long one top-up of the cast lasts. Under the 5 s the hunter act carries, topped up well before it runs out. */
export const WORK_HOLD_S = 4.5;
export const WORK_REFRESH_S = 2.2;
/** Fletching arrows: one bundle of up to this many per bar. */
export const ARROWS_PER_STEP = 10;
export const FLETCH_STEP_MS = 1800;
/** Weaving: how long one skein takes to spin and one bolt takes to weave. */
export const SPIN_STEP_MS = 1600;
export const WEAVE_STEP_MS = 2400;
/** One piece of leather tanned at the Leatherworking menu (src/ui/leatherworking.js). */
export const TAN_STEP_MS = 2000;

const NAME = /^(carve|fletch|string|spin|weave|sew|tan)(?:-([a-z0-9_]{1,17}))?$/;

/** The base pose of a work cast name ('carve', 'fletch', 'spin' and so on), or '' when it is not one. */
export function workBase(anim) {
  const m = NAME.exec(String(anim || ''));
  return m ? m[1] : '';
}

/** What a work cast works on (a wood, a metal, a bow id, a breed or a fur), or ''. */
export function workWhat(anim) {
  const m = NAME.exec(String(anim || ''));
  return (m && m[2]) || '';
}

export const isWorkAnim = (anim) => !!workBase(anim);

/** The cast name for a piece of work, kept within the act's 24 characters. */
export function workAnim(base, what = '') {
  const w = String(what || '').toLowerCase().replace(/[^a-z0-9_]/g, '');
  return w && w.length <= 17 ? `${base}-${w}` : base;
}

/** The log a shaft is carved from, by wood: bark outside, the shaved heart showing where the knife has been. */
const WOODS = {
  birch: { bark: 0xf3eee4, cut: 0xf6e7c0, heart: 0xe7c98a },
  oak: { bark: 0x6a4529, cut: 0xd9b27a, heart: 0xc49555 },
  maple: { bark: 0x6e3824, cut: 0xe2b070, heart: 0xc48448 },
};
const woodOf = (what) => WOODS[what] || WOODS.birch;
const metalOf = (what) => METALS.find((m) => m.id === what) || METALS.find((m) => m.id === 'iron') || METALS[0];

const lambert = (color) => new THREE.MeshLambertMaterial({ color });
const box = (w, h, d, x, y, z, mat) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
};

/** The carving knife: a short wrapped handle, a brass guard and a narrow blade. The blade points down +z. */
function buildKnife() {
  const g = new THREE.Group();
  g.add(box(0.035, 0.04, 0.12, 0, 0, -0.01, lambert(0x4a2e1a)));
  g.add(box(0.04, 0.045, 0.015, 0, 0, -0.03, lambert(0x2a1a10)));
  g.add(box(0.03, 0.07, 0.015, 0, 0, 0.055, lambert(0xc9a24a)));
  g.add(box(0.008, 0.045, 0.16, 0, 0.005, 0.14, lambert(0xdfe6ee)));
  g.add(box(0.01, 0.012, 0.15, 0, 0.026, 0.135, lambert(0xffffff)));
  return g;
}

const partMat = () => new THREE.MeshLambertMaterial({ vertexColors: true });

/** The shaft being shaved, the same as the one it goes into the bag as: bark at the far end, trimmed end by the hand. */
function buildStick(what) {
  const g = new THREE.Group();
  const id = `${WOODS[what] ? what : 'birch'}_shaft`;
  const shaft = goodsMesh(id, partMat());
  shaft.scale.setScalar(0.46);
  shaft.rotation.y = Math.PI / 2;
  g.add(shaft);
  return g;
}

/** The feather the right hand lays along the shaft: the one from the bag, held by the quill, its vane up and over the nock. */
function buildFeather() {
  const g = new THREE.Group();
  const feather = goodsMesh('feather', partMat());
  feather.scale.setScalar(0.36);
  feather.rotation.y = Math.PI / 2;
  feather.position.set(0, 0.02, -0.17);
  g.add(feather);
  return g;
}

/** The colours of what is being spun, woven or sewn: a breed's fleece and cloth, or a fur's. */
const textileOf = (what) => {
  const fur = FURS[what];
  if (fur) return { wool: fur.look.main, woolLo: fur.look.lo, cloth: fur.look.main, clothLo: fur.look.lo, trim: fur.look.tip };
  const hide = HIDES[what];
  if (hide) return { wool: hide.look.accent, woolLo: hide.look.lo, cloth: hide.look.main, clothLo: hide.look.lo, trim: hide.look.trim };
  return (SHEEP[what] || SHEEP.meadow).look;
};

/** A hank of fleece on a short distaff. */
function buildDistaff(look) {
  const g = new THREE.Group();
  g.add(box(0.026, 0.026, 0.34, 0, 0, 0.04, lambert(0x7a4e2c)));
  const wool = lambert(look.wool);
  const lo = lambert(look.woolLo);
  g.add(box(0.15, 0.14, 0.14, 0, 0, 0.17, wool));
  g.add(box(0.11, 0.17, 0.1, 0.01, 0, 0.18, lo));
  g.add(box(0.1, 0.1, 0.07, 0, 0, 0.27, wool));
  g.add(box(0.17, 0.08, 0.08, 0, 0.01, 0.14, lo));
  return g;
}

/** The spindle hanging from the drawn thread: thread, shaft, whorl and the cop of spun wool on it. */
function buildSpindle(look) {
  const g = new THREE.Group();
  const spun = lambert(look.woolLo);
  g.add(box(0.008, 0.3, 0.008, 0, 0.13, 0, lambert(look.wool)));
  const top = new THREE.Group();
  top.position.y = -0.14;
  top.add(box(0.02, 0.3, 0.02, 0, 0, 0, lambert(0x8a5a32)));
  top.add(box(0.13, 0.025, 0.13, 0, -0.1, 0, lambert(0xb98a4e)));
  top.add(box(0.1, 0.027, 0.16, 0, -0.1, 0, lambert(0x9a6c38)));
  top.add(box(0.07, 0.1, 0.07, 0, -0.03, 0, spun));
  g.add(top);
  g.userData.turn = top;
  return g;
}

/** A hand loom: a wooden frame, the warp strung in it and the finished cloth climbing from its foot. */
function buildLoom(look) {
  const g = new THREE.Group();
  const wood = lambert(0x8a5a32);
  for (const x of [-0.17, 0.17]) g.add(box(0.03, 0.035, 0.44, x, 0, 0.1, wood));
  for (const z of [-0.1, 0.3]) g.add(box(0.36, 0.03, 0.03, 0, 0.005, z, lambert(0x6e4424)));
  for (let i = 0; i < 9; i++) g.add(box(0.008, 0.008, 0.38, -0.132 + i * 0.033, 0.01, 0.1, lambert(look.wool)));
  for (let i = 0; i < 6; i++) g.add(box(0.29, 0.018, 0.034, 0, 0.012, -0.07 + i * 0.034, lambert(i % 3 === 2 ? look.trim : i % 2 ? look.clothLo : look.cloth)));
  return g;
}

/** The shuttle: a pointed boat of pale wood with a bobbin of the thread in it. */
function buildShuttle(look) {
  const g = new THREE.Group();
  g.add(box(0.045, 0.03, 0.13, 0, 0, 0, lambert(0xd9b27a)));
  g.add(box(0.026, 0.024, 0.2, 0, 0, 0, lambert(0xc49555)));
  g.add(box(0.03, 0.02, 0.08, 0, 0.018, 0, lambert(look.trim)));
  return g;
}

/** The piece being sewn: a fold of cloth or fur hanging from the hand, its hem in the trim's colour. */
function buildPiece(look) {
  const g = new THREE.Group();
  g.add(box(0.022, 0.24, 0.3, 0, -0.1, 0.05, lambert(look.cloth)));
  g.add(box(0.034, 0.2, 0.06, 0, -0.09, 0.14, lambert(look.clothLo)));
  g.add(box(0.034, 0.22, 0.05, 0, -0.1, -0.04, lambert(look.clothLo)));
  g.add(box(0.03, 0.03, 0.31, 0, -0.22, 0.05, lambert(look.trim)));
  return g;
}

function buildNeedle(look) {
  const g = new THREE.Group();
  g.add(box(0.01, 0.01, 0.15, 0, 0, 0.05, lambert(0xf2f6fa)));
  g.add(box(0.016, 0.016, 0.02, 0, 0, -0.03, lambert(0xc9a24a)));
  g.add(box(0.007, 0.007, 0.16, 0, -0.01, -0.11, lambert(look.trim)));
  return g;
}

/** A hide laced into a wooden frame, flesh side out: the scraper has cleaned it from the top down. */
function buildHideFrame(look) {
  const g = new THREE.Group();
  const wood = lambert(0x8a5a32);
  const lace = lambert(0xe6d9ba);
  for (const x of [-0.25, 0.25]) g.add(box(0.035, 0.035, 0.66, x, 0, 0.12, wood));
  for (const z of [-0.18, 0.42]) g.add(box(0.56, 0.035, 0.035, 0, 0.004, z, lambert(0x6e4424)));
  g.add(box(0.38, 0.016, 0.44, 0, 0, 0.12, lambert(look.cloth)));
  g.add(box(0.3, 0.018, 0.5, 0, 0, 0.12, lambert(look.cloth)));
  g.add(box(0.34, 0.02, 0.24, 0, 0.002, 0.2, lambert(look.wool)));
  g.add(box(0.26, 0.021, 0.1, 0.02, 0.002, 0.05, lambert(look.wool)));
  for (let i = 0; i < 5; i++) {
    for (const s of [-1, 1]) g.add(box(0.07, 0.008, 0.008, s * 0.215, 0.006, -0.06 + i * 0.09, lace));
    if (i < 4) for (const z of [-0.155, 0.395]) g.add(box(0.008, 0.008, 0.06, -0.12 + i * 0.08, 0.006, z, lace));
  }
  return g;
}

/** The scraper: a half-moon blade across the end of a turned handle. */
function buildScraper() {
  const g = new THREE.Group();
  g.add(box(0.036, 0.036, 0.15, 0, 0, -0.01, lambert(0x6e4424)));
  g.add(box(0.044, 0.044, 0.02, 0, 0, 0.07, lambert(0xc9a24a)));
  g.add(box(0.14, 0.012, 0.045, 0, 0, 0.1, lambert(0xb9c2cc)));
  g.add(box(0.1, 0.012, 0.075, 0, 0, 0.105, lambert(0xb9c2cc)));
  g.add(box(0.1, 0.007, 0.018, 0, 0, 0.15, lambert(0xf4f8fc)));
  for (const s of [-1, 1]) g.add(box(0.03, 0.007, 0.018, s * 0.062, 0, 0.128, lambert(0xf4f8fc)));
  return g;
}

/**
 * How each prop is held, in the hunter's upper-body frame (+z ahead, +y up, +x the hunter's left): `z` is where the
 * prop's own +z points, `y` roughly where its +y points, `slide` how far along `z` the grip sits from its middle.
 * Aiming by the body rather than the wrist keeps the stick across the body and the bow upright through every stroke.
 */
export const PROP_AIM = {
  knife: { z: [0.55, -0.35, 0.75], y: [0, 1, 0], slide: 0.02 },
  stick: { z: [-0.6, 0.12, 0.78], y: [0, 1, 0], slide: 0.1 },
  arrow: { z: [1, 0.08, 0.3], y: [0, 1, 0], slide: -0.02 },
  feather: { z: [0.8, -0.62, -0.1], y: [0, 1, 0], slide: 0 },
  bow: { z: [0, 0, 1], y: [0, 1, -0.1], slide: 0 },
  distaff: { z: [-0.25, 0.95, 0.2], y: [0, 0, 1], slide: -0.02 },
  spindle: { z: [0, 0, 1], y: [0, 1, 0], slide: 0 },
  loom: { z: [-0.35, 0.62, 0.7], y: [0.1, 0.75, -0.65], slide: -0.1 },
  shuttle: { z: [1, 0, 0.12], y: [0, 1, 0], slide: 0 },
  cloth: { z: [-1, 0.05, 0.25], y: [0, 1, 0], slide: -0.1 },
  frame: { z: [-0.12, 0.86, 0.42], y: [0.12, 0.42, -0.9], slide: -0.16 },
  scraper: { z: [0.35, -0.72, 0.62], y: [0, 0.6, 0.7], slide: 0.02 },
  needle: { z: [0.9, -0.1, 0.35], y: [0, 1, 0], slide: 0.03 },
};

/** Make (once per hunter and piece of work) the props each hand holds for it. */
function propsFor(p, anim) {
  p._workProps ||= {};
  if (p._workProps[anim]) return p._workProps[anim];
  const base = workBase(anim);
  const what = workWhat(anim);
  const right = new THREE.Group();
  const left = new THREE.Group();
  const items = [];
  const hold = (group, obj, aim) => {
    const pivot = new THREE.Group();
    pivot.add(obj);
    group.add(pivot);
    items.push({ pivot, aim });
  };
  if (base === 'carve') {
    // The knife in the right fist, its edge working toward the stick held across the body in the left.
    hold(right, buildKnife(), 'knife');
    hold(left, buildStick(what), 'stick');
  } else if (base === 'fletch') {
    // An arrow of the metal being fletched, held level at its middle; the right hand lays a feather along it.
    const m = metalOf(what);
    const arrow = buildArrowMesh({ tip: m.theme.plateHi, flat: m.theme.plate, socket: m.theme.plateLo, fletch: COCK_FEATHER });
    arrow.scale.setScalar(0.85);
    hold(left, arrow, 'arrow');
    hold(right, buildFeather(), 'feather');
  } else if (base === 'string') {
    // The bow being made, held upright by its grip in the left hand.
    hold(left, buildHeld(what || 'budgeshortbow'), 'bow');
  } else if (base === 'spin') {
    const look = textileOf(what);
    hold(left, buildDistaff(look), 'distaff');
    const spindle = buildSpindle(look);
    hold(right, spindle, 'spindle');
    items[items.length - 1].turn = spindle.userData.turn;
  } else if (base === 'weave') {
    hold(left, buildLoom(textileOf(what)), 'loom');
    hold(right, buildShuttle(textileOf(what)), 'shuttle');
  } else if (base === 'tan') {
    hold(left, buildHideFrame(textileOf(what)), 'frame');
    hold(right, buildScraper(), 'scraper');
  } else if (base === 'sew') {
    hold(left, buildPiece(textileOf(what)), 'cloth');
    hold(right, buildNeedle(textileOf(what)), 'needle');
  }
  right.name = 'workR';
  left.name = 'workL';
  p._workProps[anim] = { right, left, items };
  return p._workProps[anim];
}

const qRef = new THREE.Quaternion();
const qHand = new THREE.Quaternion();
const vz = new THREE.Vector3();
const vy = new THREE.Vector3();
const vx = new THREE.Vector3();
const basis = new THREE.Matrix4();
const qAim = new THREE.Quaternion();

/** Turn each held prop so it lies as PROP_AIM says in the hunter's upper-body frame, whatever the wrist is doing. */
function aimProps(p, props) {
  const ref = p.model?.upper || p.obj;
  if (!ref?.getWorldQuaternion) return;
  ref.getWorldQuaternion(qRef);
  for (const it of props.items) {
    // The spindle never stops turning while the work runs.
    if (it.turn) it.turn.rotation.y = (p._workT || 0) * 14;
    const a = PROP_AIM[it.aim];
    const hand = it.pivot.parent?.parent;
    if (!a || !hand?.getWorldQuaternion) continue;
    hand.getWorldQuaternion(qHand).invert();
    vz.fromArray(a.z).normalize();
    vy.fromArray(a.y);
    vx.crossVectors(vy, vz).normalize();
    vy.crossVectors(vz, vx).normalize();
    basis.makeBasis(vx, vy, vz);
    qAim.setFromRotationMatrix(basis);
    // Into the hand's own frame: hand^-1 * body * aim.
    it.pivot.quaternion.copy(qHand).multiply(qRef).multiply(qAim);
    it.pivot.position.copy(vz).multiplyScalar(-(a.slide || 0)).applyQuaternion(qRef).applyQuaternion(qHand);
  }
}

/** The hunter's right and left hands as attach points: the right fist, and a matching point on the left wrist. */
function handsOf(p) {
  const m = p.model;
  if (!m?.hand || !m.wristL) return null;
  if (!m._workL) {
    m._workL = new THREE.Group();
    m._workL.position.copy(m.offhand?.position || m.hand.position);
    m.wristL.add(m._workL);
  }
  return { r: m.hand, l: m._workL };
}

/** Re-aim the props in the hunter's hands after the body is posed for the frame. */
export function aimWork(p) {
  const props = p?._workHeld && p._workProps?.[p._workHeld];
  if (props) aimProps(p, props);
}

/** Put the props for `anim` in the hunter's hands, or (anim '') take whatever is there away again. */
function holdProps(p, anim) {
  const hands = handsOf(p);
  if (!hands) return;
  const m = p.model;
  const cur = p._workHeld || '';
  if (cur && cur !== anim) {
    const old = p._workProps?.[cur];
    old?.right.removeFromParent();
    old?.left.removeFromParent();
    p._workHeld = '';
    if (!anim) {
      // The weapon, shield and book come back as they were.
      if (m.heldSlot) m.heldSlot.visible = true;
      p.syncSheath?.();
    }
  }
  if (!anim) return;
  const props = propsFor(p, anim);
  if (props.right.parent !== hands.r) hands.r.add(props.right);
  if (props.left.parent !== hands.l) hands.l.add(props.left);
  p._workHeld = anim;
  aimProps(p, props);
  // Both hands are busy: the weapon and anything on the left arm are put out of the way while the work runs.
  if (m.heldSlot) m.heldSlot.visible = false;
  if (m.offhand) m.offhand.visible = false;
  if (m.shieldG) m.shieldG.visible = false;
  if (m.bookG) m.bookG.visible = false;
}

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();

/** Where an attach point is in the world (falls back to in front of the hunter). */
function worldOf(obj, p, fwd = 0.4, up = 0.85) {
  if (obj?.getWorldPosition) {
    obj.updateWorldMatrix?.(true, false);
    return obj.getWorldPosition(tmp);
  }
  const yaw = Number(p.yaw) || 0;
  return tmp.set(p.pos.x + Math.sin(yaw) * fwd, p.pos.y + up, p.pos.z + Math.cos(yaw) * fwd);
}

/** What flies off the work at the moment of each stroke. */
function strokeFx(game, p, base, what) {
  const v = game?.vfx;
  if (!v?.spark) return;
  const yaw = Number(p.yaw) || 0;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  if (base === 'carve') {
    // Curls of shaved wood peel off where the knife leaves the stick and drop to the ground.
    const w = woodOf(what);
    const at = worldOf(p.model?.hand, p).clone();
    for (let i = 0; i < 4; i++) {
      const side = (i % 2 ? 1 : -1) * (0.4 + Math.random() * 0.6);
      v.spark(at.x, at.y, at.z, fx * (0.6 + Math.random() * 0.6) + fz * side, 0.6 + Math.random() * 0.8, fz * (0.6 + Math.random() * 0.6) - fx * side, i % 3 ? w.cut : w.heart, 0.045, 0.7, -6, 0.6);
    }
  } else if (base === 'fletch') {
    // A wisp of down rises from the feather as it is pressed home.
    const at = worldOf(p.model?.hand, p);
    for (let i = 0; i < 2; i++) v.spark(at.x, at.y + 0.03, at.z, (Math.random() - 0.5) * 0.3, 0.25 + Math.random() * 0.2, (Math.random() - 0.5) * 0.3, 0xfffaf0, 0.03, 0.9, 0.1, 1.5);
  } else if (base === 'tan') {
    // Scrapings curl off the blade at the foot of the stroke and fall.
    const look = textileOf(what);
    const at = worldOf(p.model?.hand, p);
    for (let i = 0; i < 4; i++) v.spark(at.x, at.y, at.z, fx * 0.3 + (Math.random() - 0.5) * 0.7, 0.2 + Math.random() * 0.4, fz * 0.3 + (Math.random() - 0.5) * 0.7, i % 2 ? look.wool : look.clothLo, 0.04, 0.6, -5, 0.6);
  } else if (base === 'spin' || base === 'weave' || base === 'sew') {
    // Lint: a few fine hairs of the wool drift up off the work.
    const look = textileOf(what);
    const at = worldOf(p.model?.hand, p);
    for (let i = 0; i < 3; i++) v.spark(at.x, at.y + 0.04, at.z, (Math.random() - 0.5) * 0.5, 0.2 + Math.random() * 0.3, (Math.random() - 0.5) * 0.5, i % 2 ? look.trim : look.wool, 0.026, 0.9, 0.05, 1.6);
  } else if (base === 'string') {
    // The string seats and the bow springs back: a little puff of dust and a flick of light along the limb.
    const at = worldOf(p.model?._workL, p, 0.35, 0.6);
    tmp2.copy(at);
    v.flash?.(tmp2.x, tmp2.y + 0.35, tmp2.z, 0xfff1c8, 0.8, 0.12);
    for (let i = 0; i < 3; i++) v.spark(p.pos.x + fx * 0.3, p.pos.y + 0.05, p.pos.z + fz * 0.3, (Math.random() - 0.5) * 0.8, 0.4, (Math.random() - 0.5) * 0.8, 0xc8b89a, 0.04, 0.5, -2, 1);
  }
}

/** The stroke moment within each cycle, as a fraction of it. */
const STROKE_U = { carve: 0.45, fletch: 0.5, string: 0.6, spin: 0.55, weave: 0.78, sew: 0.62, tan: 0.54 };

/**
 * One frame of crafting work on `p` (the local hunter or another hunter's figure): runs its own clock through the
 * looping pose, keeps the props in its hands and throws the shavings at each stroke. Clears up once the work ends.
 */
export function tickWorkFx(game, p, dt) {
  if (!p) return;
  const base = p.castT > 0 ? workBase(p.castAnim) : '';
  if (!base || p.dead) {
    p._workT = 0;
    if (p._workHeld) holdProps(p, '');
    return;
  }
  if (p._workAnim !== p.castAnim) {
    p._workAnim = p.castAnim;
    p._workT = 0;
  }
  const cycle = SKILL_POSES[base].cycle;
  const before = (p._workT || 0) / cycle;
  p._workT = (p._workT || 0) + Math.max(0, dt || 0);
  const after = p._workT / cycle;
  holdProps(p, p.castAnim);
  const s = STROKE_U[base];
  if (Math.floor(after - s) > Math.floor(before - s) && p.castT > 0.35) strokeFx(game, p, base, workWhat(p.castAnim));
}
