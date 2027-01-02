import * as THREE from 'three';
import { graphicsRestored, onGraphicsRestored, watchCanvas } from '../engine/graphicsLoss.js';
import { PATTERNS, WEAVER, WOVEN_SETS, isLoomwork, isWovenGear, wovenOf } from '../data/weaving.js';
import { LEATHER_SETS, TANNER, isLeatherGear, isLeatherwork } from '../data/leather.js';
import { STALKERS, stalkerBlurb } from '../data/rogueSets.js';
import { missingParts, preference } from '../systems/huntPrep.js';
import { relicById } from '../data/instanceRelics.js';
import { relicSource } from '../data/instanceRelicLoot.js';
import { ALL_GEAR_DROPS as GEAR_DROPS, CORE_SLOTS, dropsOf, GEAR, MATERIALS, MATERIAL_ORDER, MONSTERS, SETS, SLOT_LABEL, TIER_LABEL, WEAPON_LABEL, armorPieces, gearById, monsterById, setById, weapons } from '../data/catalog.js';
import { MONSTER_BUILDERS, DEFS } from '../entities/monsters.js';
import { monsterHitDamage, monsterHp, monsterLevel } from '../data/combatStats.js';
import { bestiaryTuning } from '../data/instances.js';
import { buildHeld, buildHumanoid, meshArmor } from '../entities/humanoid.js';
import { madeOf } from '../entities/armorFinish.js';
import { BOW_CARRY_DIP, SCYTHE_CARRY_GRIP, STAFF_CARRY_GRIP, carryAxe, carryBow, carryScythe, carryStaff, haftSlide } from '../entities/hunterArms.js';
import { haftCarry, weaponFamily } from '../entities/weaponCombat.js';
import { TALL_KINDS, buildBookModel, buildNecklaceModel, buildCapeModel, buildQuiverModel, buildShieldModel, gripRoll } from '../entities/weaponModels.js';
import { toonMaterial } from '../engine/materials.js';
import { buildMaterialModel } from '../entities/gearModels.js';
import { buildRingModel } from '../entities/ringModels.js';
import { goodsMesh, goodsVoxels } from '../world/gatherModels.js';
import { isArrowPart } from '../world/arrowPartModels.js';
import { animateHorse, buildHorseModel, disposeHorseModel, layReins } from '../world/horseModels.js';
import { animatePet, buildPetModel } from '../world/petModels.js';
import { buildElementalModel, poseElemental } from '../world/elementalModels.js';
import { GOODS, HEADS_PER_BAR, isFishGood } from '../data/gathering.js';
import { headIdFor } from '../data/fletching.js';
import { craftSkillLabel, craftSkillOf, isFletchedBow } from '../data/bowyer.js';
import { METALS, setBlurb } from '../data/metals.js';
import { LEGEND_GROUP } from '../data/legendSwords.js';
import { COURT_DELVE_SETS } from '../data/courtDelveGear.js';
import { GREAT_SETS } from '../data/greatGear.js';
import { GRAND_SUITS } from '../data/grandGear.js';
import { THRONE_SCALE } from '../data/throneLords.js';
import { startSmithingQueue, smithingDurationMs } from './smithingQueue.js';
import { gearReqs, reqText, unmetReqs } from '../data/gearReq.js';
import { VALE_SOURCE, valeSeller } from '../data/valeGear.js';
import { valeGood } from '../data/valeGoods.js';
import { COMPANIES, FIELD_NAME, STANDINGS } from '../data/battlefield.js';

/** How a piece of a company's stores is come by: it is bought in the battlefield, never forged or dropped. */
function valeLine(g) {
  const price = valeGood(g.id);
  const cost = price ? ` for ${price.marks} Vale Marks${price.laurels ? ` and ${price.laurels} Laurels` : ''}, once you stand as ${STANDINGS[price.standing].name} with them` : '';
  return `Sold by ${valeSeller(g)} in ${FIELD_NAME}${cost}. It is not forged, and it cannot be traded.`;
}

/** Where a found (unforgeable) piece comes from, with the real drop chance. */
function dropLine(g, m) {
  const d = (GEAR_DROPS[g.monster] || []).find((x) => x.id === g.id);
  const pct = d ? `${Math.round(d.chance * 1000) / 10}%` : 'rarely';
  if (d?.instance) return `${m.name} · ${relicSource(d)} · ${pct} per kill. It cannot be forged.`;
  return `Only ${m.name} drops this, ${pct} of kills. It cannot be forged.`;
}

/* ------------------------------------------------------------------ */
/* Offscreen 3D stage: renders the same in-game models to 2D canvases   */
/* ------------------------------------------------------------------ */

const silhouetteMat = () => new THREE.MeshBasicMaterial({ color: 0x0d0f14, side: THREE.DoubleSide });

/**
 * Menus draw armor and hunters on the body hunters wear in the world: the realistic body (hunterReal.js) in a class
 * outfit, as Player.setArmor builds it. The old block body is gone from the game, so no picture may use it.
 */
const KITS = new Set(['warrior', 'ranger', 'mage', 'paladin', 'rogue', 'folk']);
const TIER_KIT = { metal: 'warrior', leather: 'ranger', cloth: 'mage' };
export const kitOf = (kit) => (KITS.has(kit) ? kit : 'warrior');
/** The class a set is made for, so a lone piece is shown as that class wears it. */
export const kitOfSet = (setId) => TIER_KIT[setById(setId)?.tier] || 'warrior';

function removePart(node) {
  node?.parent?.remove(node);
}

/** A ring, a necklace or a cape: the finely sculpted ones have metal that catches the light. */
const meshTrinket = (r, id) => meshArmor(r, { made: madeOf(id) });

/**
 * How a menu picture holds a staff, a scythe or a two-handed axe or hammer: in one hand at the side, by the middle
 * of the haft, as the hunter does in the world (Player.armRig). Slides the weapon through the fist now and returns
 * the arm pose, to run once the figure stands; null for every other weapon, whose pose stays as it is.
 */
/** What sits on the ground rather than being swung: shown on its base, from a little above. */
const SQUAT_KINDS = new Set(['lobster_pot', 'crab_pot', 'tinder']);

function haftHold(h, held, weapon) {
  const family = weaponFamily({ kind: 'melee' }, held);
  const kind = family === 'staff' || family === 'scythe' ? family : haftCarry(held);
  if (!kind) return null;
  const { min, max } = new THREE.Box3().setFromObject(weapon);
  weapon.name = 'haftHeld';
  weapon.position.z = kind === 'scythe' ? -SCYTHE_CARRY_GRIP * max.z
    : kind === 'staff' ? -(min.z + (max.z - min.z) * STAFF_CARRY_GRIP) : haftSlide(kind, min.z, max.z);
  // A head that spreads along X stands on its edge.
  const wide = max.x - min.x > max.y - min.y;
  return () => {
    h.root.updateMatrixWorld(true);
    if (kind === 'staff') carryStaff(h, gripRoll(held), 0, 1);
    else if (kind === 'scythe') carryScythe(h, 0, 1);
    else carryAxe(h, wide ? Math.PI / 2 : 0, 0, 1);
  };
}

export function buildSubject(spec, silhouette) {
  const tilt = new THREE.Group();
  let yaw = 0.6;
  let pitch = 0.26;

  let bustHead = null;
  let room = 1;
  let slanted = false;
  // Horses and pets share their geometry with every other copy in the game: a view of one frees only its own parts.
  let release = null;
  // A mount carried as gear (the bag, the Mount slot, the storage crate, the inspect window) is pictured as the
  // animal itself, in its tack.
  const mountPiece = spec.kind === 'armor' ? gearById(spec.id) : null;
  if (mountPiece?.slot === 'mount') spec = { ...spec, kind: 'mount', id: mountPiece.mount };
  if (spec.kind === 'monster' || spec.kind === 'monsterPortrait') {
    const built = MONSTER_BUILDERS[spec.id]();
    tilt.add(built.root);
    if (spec.kind === 'monsterPortrait') {
      bustHead = built.parts?.bust || built.head || built.headG || built.parts?.head || null;
      // A long-jawed beast is taken from the side of its face, near enough that the face fills the picture.
      yaw = built.parts?.bustYaw ?? 0.15;
      room = built.parts?.bustRoom ?? 1;
      pitch = 0.06;
    } else yaw = spec.id === 'wraith' ? 0.35 : 0.65;
  } else if (spec.kind === 'material') {
    const m = buildMaterialModel(spec.id);
    tilt.add(m);
    tilt.rotation.z = spec.id === 'budgefang' ? -0.35 : spec.id === 'duskclaw' ? -0.2 : 0;
    yaw = 0.55;
    pitch = 0.18;
  } else if (spec.kind === 'good') {
    tilt.add(goodsMesh(spec.id, toonMaterial({ vertexColors: true })));
    const fishy = isFishGood(spec.id);
    yaw = fishy ? 0.75 : 0.6;
    pitch = fishy ? 0.3 : 0.24;
    if (isArrowPart(spec.id)) {
      // Long and thin, or all in one plane: laid corner to corner, face on, so it fills its picture.
      tilt.rotation.z = 0.74;
      yaw = 0.32;
      pitch = 0.14;
      slanted = true;
    }
  } else if (spec.kind === 'weapon') {
    const g = gearById(spec.id);
    const held = buildHeld(g.held);
    if (SQUAT_KINDS.has(g.held)) {
      yaw = 0.62;
      pitch = 0.42;
    } else if (TALL_KINDS.has(g.held)) {
      yaw = 0.85;
      tilt.rotation.z = -0.32;
    } else if (g.wtype === 'crossbow') {
      held.rotation.z = Math.PI;
      const lay = new THREE.Group();
      lay.rotation.x = -Math.PI / 2;
      lay.add(held);
      tilt.rotation.z = -0.4;
      tilt.add(lay);
      yaw = 0.25;
      pitch = 0.1;
    } else {
      held.rotation.x = -Math.PI / 2;
      tilt.rotation.z = -0.55;
      yaw = 0.4;
      pitch = 0.12;
    }
    if (g.wtype !== 'crossbow') tilt.add(held);
  } else if (spec.kind === 'armor' && gearById(spec.id)?.slot === 'neck') {
    // A necklace laid out flat, the pendant facing the viewer.
    const nm = buildNecklaceModel(spec.id, false);
    if (nm) tilt.add(meshTrinket(nm, spec.id));
    yaw = 0.28;
    pitch = 0.08;
  } else if (spec.kind === 'armor' && gearById(spec.id)?.slot === 'cape') {
    // A cape seen from behind, hanging as it does when worn.
    const cm = buildCapeModel(spec.id);
    if (cm) {
      const mesh = meshArmor(cm, { soft: true, made: madeOf(spec.id) });
      mesh.rotation.y = Math.PI;
      mesh.position.y = 0.42;
      tilt.add(mesh);
    }
    yaw = 0.3;
    pitch = 0.06;
  } else if (spec.kind === 'armor' && gearById(spec.id)?.slot === 'ring') {
    // A ring stood upright, turned so the pearl and the dragon's head face the viewer.
    const rm = buildRingModel(spec.id);
    if (rm) tilt.add(meshTrinket(rm, spec.id));
    yaw = 0.45;
    pitch = 0.15;
  } else if (spec.kind === 'armor' && gearById(spec.id)?.slot === 'quiver') {
    // A quiver with a sculpt of its own (a rare drop) is shown as it is worn, its outer face to the viewer.
    const qm = spec.id !== 'quiver' ? buildQuiverModel(spec.id) : null;
    if (qm) {
      const mesh = meshArmor(qm, { made: madeOf(spec.id) });
      mesh.rotation.y = Math.PI;
      tilt.add(mesh);
    } else {
      const [M, size, ox, oy, oz] = goodsVoxels('quiver');
      tilt.add(meshArmor({ M, ox, oy, oz, size }, { made: madeOf('quiver') }));
    }
    yaw = 0.5;
    pitch = 0.2;
  } else if (spec.kind === 'armor' && (gearById(spec.id).slot === 'shield' || gearById(spec.id).slot === 'book')) {
    const g = gearById(spec.id);
    if (g.slot === 'shield') {
      const sm = buildShieldModel(g.set);
      const mesh = meshArmor(sm, { made: madeOf(g.set, 'shield') });
      mesh.rotation.x = Math.PI / 2;
      tilt.add(mesh);
      yaw = 0.5;
      pitch = 0.12;
    } else {
      const bm = buildBookModel(g.set);
      const mesh = meshArmor(bm, { made: madeOf(g.set, 'book') });
      mesh.rotation.x = Math.PI / 2;
      mesh.rotation.z = -0.3;
      tilt.add(mesh);
      yaw = 0.45;
      pitch = 0.1;
    }
  } else if (spec.kind === 'armor') {
    const g = gearById(spec.id);
    const keep = {
      helm: ['head'],
      chest: ['torso'],
      arms: ['armL', 'armR'],
      legs: ['legL', 'legR'],
      boots: ['legL', 'legR'],
    }[g.slot];
    const h = buildHumanoid({ armor: { [g.slot]: g.set }, parts: keep, ...(g.slot === 'helm' ? {} : { hero: false }), hd: true, style: 'real', kit: kitOfSet(g.set), empty: spec.empty });
    for (const part of ['head', 'torso', 'armL', 'armR', 'legL', 'legR']) if (!keep.includes(part)) removePart(h[part]);
    h.shieldG?.parent?.remove(h.shieldG);
    tilt.add(h.root);
    yaw = g.slot === 'arms' ? 0.5 : 0.55;
    pitch = g.slot === 'legs' || g.slot === 'boots' ? 0.12 : 0.2;
  } else if (spec.kind === 'held') {
    const id = spec.id;
    const held = buildHeld(id);
    if (SQUAT_KINDS.has(id)) {
      yaw = 0.62;
      pitch = 0.42;
      tilt.add(held);
    } else if (TALL_KINDS.has(id)) {
      yaw = 0.85;
      tilt.rotation.z = -0.32;
      tilt.add(held);
    } else if (String(id).includes('crossbow')) {
      held.rotation.z = Math.PI;
      const lay = new THREE.Group();
      lay.rotation.x = -Math.PI / 2;
      lay.add(held);
      tilt.rotation.z = -0.4;
      tilt.add(lay);
      yaw = 0.25;
      pitch = 0.1;
    } else {
      held.rotation.x = -Math.PI / 2;
      tilt.rotation.z = -0.55;
      yaw = 0.4;
      pitch = 0.12;
      tilt.add(held);
    }
  } else if (spec.kind === 'portrait') {
    const h = buildHumanoid({ ...spec.look, armor: spec.armor, parts: ['head', 'torso', 'armL', 'armR'], hd: true, style: 'real', kit: kitOf(spec.kit ?? spec.look?.cls) });
    tilt.add(h.root);
    bustHead = h.head;
    yaw = -0.24;
    pitch = 0.06;
  } else if (spec.kind === 'hunter') {
    const h = buildHumanoid({ ...(spec.look || {}), armor: spec.armor || {}, hd: true, style: 'real', kit: kitOf(spec.kit ?? spec.look?.cls) });
    if (spec.armor?.shield) {
      // Shown on the arm, so not on the back as well.
      h.shieldG.visible = true;
      if (h.shieldBack) h.shieldBack.visible = false;
      h.armL.rotation.set(-0.75, 0, 0.35);
    } else if (spec.armor?.book) {
      h.armL.rotation.set(-0.55, 0.15, 0.2);
    }
    const bowHeld = spec.held && weaponFamily({ kind: 'melee' }, spec.held) === 'bow';
    let hold = null;
    if (spec.held) {
      h.armR.rotation.x = bowHeld ? 0 : -0.85;
      h.heldSlot.rotation.z = gripRoll(spec.held);
      const weapon = buildHeld(spec.held);
      hold = haftHold(h, spec.held, weapon);
      h.heldSlot.add(weapon);
    }
    tilt.add(h.root);
    // A bow is carried as in the world and the character-select camp: in the bow hand at the side,
    // string up and facing the ground (carryBow), not held out like a sword.
    if (bowHeld) {
      h.root.updateMatrixWorld(true);
      carryBow(h, BOW_CARRY_DIP, 0, 1);
    }
    hold?.();
    yaw = 0.55;
    pitch = 0.16;
  } else if (spec.kind === 'mount') {
    // A riding mount standing still in its tack: a mount piece's picture (see above), and the admin Content tab.
    const horse = buildHorseModel(spec.id);
    animateHorse(horse, 2.2, 0, 0, { still: true });
    layReins(horse, null);
    tilt.add(horse.root);
    release = () => disposeHorseModel(horse);
    yaw = 0.95;
    pitch = 0.16;
  } else if (spec.kind === 'pet') {
    const pet = buildPetModel(spec.id);
    animatePet(pet, 0.6, { speed: 0 });
    tilt.add(pet.root);
    release = () => {};
    yaw = 0.9;
    pitch = 0.16;
  } else if (spec.kind === 'elemental') {
    // A Mage's elemental at rest, as it stands in the world: the admin Content tab.
    const el = buildElementalModel(spec.id);
    tilt.add(el.root);
    poseElemental(el, 2.4);
    release = () => el.dispose();
    yaw = 0.45;
    pitch = 0.12;
  } else if (spec.kind === 'set') {
    // A set shows the shield or the book that belongs to it; one with neither (a ruler's regalia) shows none.
    const tierExtra = setById(spec.id).tier === 'metal' ? 'shield' : setById(spec.id).tier === 'cloth' ? 'book' : null;
    const extra = tierExtra && (SHIELDLESS_SETS.has(spec.id) ? null : tierExtra);
    const h = buildHumanoid({ armor: Object.fromEntries([...CORE_SLOTS, ...(extra ? [extra] : [])].map((s) => [s, spec.id])), hd: true, style: 'real', kit: kitOfSet(spec.id) });
    h.armR.rotation.x = -0.9;
    h.heldSlot.rotation.z = gripRoll(SET_HELD[spec.id]);
    if (extra === 'shield') {
      h.shieldG.visible = true;
      if (h.shieldBack) h.shieldBack.visible = false;
      h.armL.rotation.set(-0.75, 0, 0.35);
    } else h.shieldG?.parent?.remove(h.shieldG);
    const weapon = buildHeld(SET_HELD[spec.id]);
    const hold = haftHold(h, SET_HELD[spec.id], weapon);
    h.heldSlot.add(weapon);
    tilt.add(h.root);
    hold?.();
    yaw = 0.5;
    pitch = 0.14;
  }

  const spin = new THREE.Group();
  spin.add(tilt);
  spin.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(spin);
  const headBox = bustHead ? new THREE.Box3().setFromObject(bustHead, true) : null;
  const bust = headBox && !headBox.isEmpty() ? headBox : box;
  const c = bust.getCenter(new THREE.Vector3());
  const size = bust.getSize(new THREE.Vector3());
  const isPortrait = spec.kind === 'portrait' || spec.kind === 'monsterPortrait';
  if (isPortrait && bust !== box) c.y -= size.y * 0.22;
  tilt.position.sub(c);
  spin.updateMatrixWorld(true);
  const sphere = new THREE.Box3().setFromObject(spin).getBoundingSphere(new THREE.Sphere());
  const across = yaw > 0.5 ? size.z * Math.sin(yaw) + size.x * Math.cos(yaw) : size.z;
  if (isPortrait) sphere.radius = Math.max(size.x, size.y, across) * (bust === box ? 0.61 : yaw > 0.5 ? 0.54 : 0.76) * room;

  if (silhouette) {
    const mat = silhouetteMat();
    spin.traverse((o) => {
      if (o.isMesh) {
        o.material = mat;
        o.castShadow = false;
      }
    });
  }
  // (A tall one with a bow over its head fills its sphere from top to bottom; most fill it across.)
  const fit = spec.kind === 'monster' ? (spec.id === 'stararcher' ? 0.98 : spec.id === 'volcanum' ? 0.64 : spec.id === 'giantbudgedragon' || spec.id === 'lavabudgedragon' ? 0.72 : spec.id === 'grandiose' ? 0.7 : spec.id === 'darksycledragon' ? 0.68 : spec.id === 'snowyeti' ? 0.74 : spec.id === 'yetiking' ? 0.67 : spec.id === 'trex' ? 0.5 : spec.id === 'oasiscroc' ? 0.78 : spec.id === 'tiger' || spec.id === 'raptor' ? 0.78 : spec.id === 'demonknight' || spec.id === 'holyknight' || THRONE_SCALE[spec.id] ? 0.7 : 0.82) : spec.kind === 'set' || spec.kind === 'hunter' ? 0.9 : spec.kind === 'mount' ? (spec.id === 'battleraptor' ? 0.82 : spec.id === 'battlebeetle' ? 0.88 : 0.72) : slanted ? 0.76 : 1;
  return { spin, radius: Math.max(0.1, sphere.radius * fit), yaw, pitch, release };
}

function disposeSubject(s) {
  if (s.release) {
    s.release();
    return;
  }
  s.spin.traverse((o) => {
    if (o.isMesh && o.geometry) o.geometry.dispose();
  });
}

/** The side every item picture is drawn at. */
const DRAWN = 192;

/**
 * How many pixels a picture `px` wide on the page needs to be sharp on this screen (a phone packs two or three into
 * each), up to all the pixels it is drawn with. The page must give the picture its size (`data-px` in style.css).
 */
export const sharp = (px) => Math.min(Math.max(DRAWN, px), Math.round(px * Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1))));

class Stage {
  constructor() {
    this.makeRenderer();
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(28, 1, 0.05, 200);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a96ad, 1.25));
    const key = new THREE.DirectionalLight(0xfff2dc, 2.6);
    key.position.set(3, 5, 4);
    const fill = new THREE.DirectionalLight(0xb8d0ff, 0.9);
    fill.position.set(-4, 2, -3);
    this.scene.add(key, fill);
    this.cache = new Map();
    this.queue = [];
    this.pumping = false;
    // When the browser loses its graphics, every picture kept here is wiped (engine/graphicsLoss.js): forget them
    // before anything is painted from them again.
    onGraphicsRestored(() => this.cache.clear(), 0);
  }

  /**
   * The renderer the pictures are drawn with. A browser that has lost this renderer's graphics and given them back
   * can go on handing out blank copies of its canvas, though the picture is drawn on it (Chromium, after its
   * graphics process restarts: drawImage, toDataURL and createImageBitmap all come back empty, readPixels does
   * not). So a renderer that has lost its graphics is spent, and a new one is made for the next picture (draw).
   */
  makeRenderer() {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.addEventListener('webglcontextlost', () => {
      if (this.renderer !== renderer) return;
      this.spent = true;
      this.lostAt = performance.now();
    });
    // Its graphics coming back is when the game paints its pictures again.
    watchCanvas(renderer.domElement, 'thumbs');
    this.renderer = renderer;
    this.spent = false;
    return renderer;
  }

  /** Swap a spent renderer for a new one, once its graphics are back (or have stayed away too long to wait for). */
  renew() {
    const now = performance.now();
    if (this.lost() && now - this.lostAt < 3000) return;
    // Where the browser will not give a new one either, do not ask at every picture.
    if (now - (this.renewAt || -1e9) < 1000) return;
    this.renewAt = now;
    const old = this.renderer;
    this.makeRenderer();
    try {
      old.dispose();
      old.forceContextLoss();
    } catch {
      /* it is gone already */
    }
  }

  /**
   * A picture was drawn without graphics, so it is blank. The browser saying the graphics are back has everything
   * painted again; where it never says so, ask anyway, a few times, by when renew() gives up waiting and makes a
   * new renderer.
   */
  askAgain() {
    if (this.asking || (this.asked || 0) >= 5) return;
    this.asked = (this.asked || 0) + 1;
    this.asking = setTimeout(() => {
      this.asking = 0;
      graphicsRestored('thumbs-late');
    }, 3500);
  }

  /** This renderer has no graphics just now: whatever it draws is blank, and must not be kept as a picture. */
  lost() {
    try {
      return !!this.renderer.getContext()?.isContextLost?.();
    } catch {
      return false;
    }
  }

  draw(subject, yaw, ctx, w, h) {
    if (this.spent) this.renew();
    const r = this.renderer;
    if (r.domElement.width !== w || r.domElement.height !== h) r.setSize(w, h, false);
    const cam = this.camera;
    cam.aspect = w / h;
    const vf = (cam.fov * Math.PI) / 180;
    const hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
    const dist = (subject.radius / Math.sin(Math.min(vf, hf) / 2)) * 1.04;
    const cp = Math.cos(subject.pitch);
    cam.position.set(0, Math.sin(subject.pitch) * dist, cp * dist);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    subject.spin.rotation.y = yaw;
    this.scene.add(subject.spin);
    r.render(this.scene, cam);
    this.scene.remove(subject.spin);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.drawImage(r.domElement, 0, 0, ctx.canvas.width, ctx.canvas.height);
    if (this.lost()) this.askAgain();
    else this.asked = 0;
  }

  thumb(spec, silhouette, px = 192) {
    const key = `${spec.kind}:${spec.id || ''}:${silhouette ? 1 : 0}`;
    const cv = document.createElement('canvas');
    const side = sharp(px);
    cv.width = side;
    cv.height = side;
    // As wide on the page as it was asked for, wherever no rule there says otherwise.
    cv.dataset.px = px;
    cv.style.setProperty('--px', `${px}px`);
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    const done = this.cache.get(key);
    if (done) ctx.drawImage(done, 0, 0, side, side);
    else this.queue.push({ key, spec, silhouette, ctx, px: side });
    return cv;
  }

  /** Render one thumbnail immediately, without draining the shared UI queue. */
  thumbNow(spec, px = 64) {
    const key = `${spec.kind}:${spec.id || ''}:0`;
    let src = this.cache.get(key);
    if (!src) {
      const subject = buildSubject(spec, false);
      src = document.createElement('canvas');
      src.width = DRAWN;
      src.height = DRAWN;
      this.draw(subject, subject.yaw, src.getContext('2d'), DRAWN, DRAWN);
      disposeSubject(subject);
      if (!this.lost()) this.cache.set(key, src);
    }
    const cv = document.createElement('canvas');
    cv.width = px;
    cv.height = px;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, px, px);
    return cv;
  }


  /** Drop thumbs for a catalog view that has been replaced. */
  cancel() {
    this.queue.length = 0;
  }

  pending() {
    return this.queue.length > 0;
  }

  run(job) {
    try {
      let src = this.cache.get(job.key);
      if (!src) {
        const subject = buildSubject(job.spec, job.silhouette);
        const tmp = document.createElement('canvas');
        tmp.width = DRAWN;
        tmp.height = DRAWN;
        this.draw(subject, subject.yaw, tmp.getContext('2d'), DRAWN, DRAWN);
        disposeSubject(subject);
        if (!this.lost()) this.cache.set(job.key, tmp);
        src = tmp;
      }
      if (job.ctx) {
        job.ctx.clearRect(0, 0, job.px, job.px);
        job.ctx.drawImage(src, 0, 0, job.px, job.px);
      }
    } catch (err) {
      console.warn('catalog thumb failed', job.key, err);
    }
  }

  /**
   * Paint queued thumbnails. The open tab is flushed immediately so its
   * pictures are on screen before the browser paints the empty cards.
   */
  flush(budget = 14) {
    const t0 = performance.now();
    let n = 0;
    while (this.queue.length && (n < 1 || performance.now() - t0 < budget)) {
      this.run(this.queue.shift());
      n++;
    }
    if (this.queue.length && !this.pumping) {
      this.pumping = true;
      requestAnimationFrame(() => {
        this.pumping = false;
        this.flush();
      });
    }
  }
}

let stage = null;
const getStage = () => stage || (stage = new Stage());


/**
 * A slowly turning 3D view of any item on a canvas, drag to rotate. Returns a stop function that frees it.
 * Used by the Forge, Fletching and Smithy menus to show what a recipe makes.
 */
export function spinViewer(cv, spec, silhouette = false, controls = null) {
  const stg = getStage();
  const subject = buildSubject(spec, silhouette);
  const state = { yaw: subject.yaw, drag: false, lastX: 0, raf: 0, dead: false };
  // Optional inspection controls for the staff catalog. Existing game viewers keep turning as before.
  const radius = subject.radius;
  let dirty = true;
  if (controls) {
    controls.update = ({ paused, zoom, reset }) => {
      controls.paused = paused;
      subject.radius = radius / zoom;
      if (reset) state.yaw = subject.yaw;
      dirty = true;
    };
  }
  const ctx = cv.getContext('2d');
  const down = (e) => {
    state.drag = true;
    state.lastX = e.clientX;
    cv.setPointerCapture?.(e.pointerId);
  };
  const move = (e) => {
    if (!state.drag) return;
    dirty = true;
    state.yaw += (e.clientX - state.lastX) * 0.012;
    state.lastX = e.clientX;
  };
  const end = () => (state.drag = false);
  cv.addEventListener('pointerdown', down);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  let last = performance.now();
  const tick = (now) => {
    if (state.dead) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const r = cv.getBoundingClientRect();
    if (controls && (!r.width || !r.height || r.bottom < 0 || r.top > window.innerHeight)) {
      state.raf = requestAnimationFrame(tick);
      return;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(64, Math.round(r.width * dpr));
    const h = Math.max(64, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) {
      dirty = true;
      cv.width = w;
      cv.height = h;
    }
    if (!state.drag && !controls?.paused) state.yaw += dt * 0.7;
    if (controls ? dirty || !controls.paused : !stg.pending()) {
      stg.draw(subject, state.yaw, ctx, w, h);
      dirty = false;
    }
    state.raf = requestAnimationFrame(tick);
  };
  state.raf = requestAnimationFrame(tick);
  return () => {
    state.dead = true;
    cancelAnimationFrame(state.raf);
    cv.removeEventListener('pointerdown', down);
    cv.removeEventListener('pointermove', move);
    cv.removeEventListener('pointerup', end);
    cv.removeEventListener('pointercancel', end);
    disposeSubject(subject);
  };
}

/** Renders a gear or monster to a small canvas (used for the hotbar). */
export function renderThumb(spec, px = 64, hidden = false) {
  return getStage().thumb(spec, hidden, px);
}

/** Synchronous single-item render for UI elements that need the image immediately. */
export function renderThumbNow(spec, px = 64, cacheLimit = Infinity) {
  const stage = getStage();
  const canvas = stage.thumbNow(spec, px);
  while (stage.cache.size > Math.max(1, cacheLimit)) stage.cache.delete(stage.cache.keys().next().value);
  return canvas;
}

/** Paint any thumbnails queued by renderThumb. */
export function flushThumbs(budget = 80) {
  getStage().flush(budget);
}

/* ------------------------------------------------------------------ */
/* Catalog UI                                                           */
/* ------------------------------------------------------------------ */

const RATE_CLASS = { Common: 'common', Uncommon: 'uncommon', Rare: 'rare' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function el(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html !== undefined) n.innerHTML = html;
  return n;
}

/** Sets that come without the shield or the book of their kind. */
const SHIELDLESS_SETS = new Set([...COURT_DELVE_SETS, ...GREAT_SETS, ...GRAND_SUITS.filter((s) => !s.shield)].map((s) => s.id));

const SET_HELD = {
  budgeset: 'budgeblade', darksyceset: 'darkscythe', budgeleather: 'budgecrossbow', darkleather: 'darkcrossbow', budgecloth: 'budgestaff', darkcloth: 'darkstaff',
  yetiset: 'yetigreatsword', yetileather: 'yeticrossbow', yeticloth: 'yetistaff',
  tigerleather: 'tigerspear', tigercloth: 'tigerclaws', raptorleather: 'raptorcrossbow', raptorcloth: 'raptorsaber',
  pirateset: 'piratecutlass', piratecloth: 'bonestaff',
  rexset: 'rexgreatsword', rexleather: 'rexcrossbow', rexcloth: 'rexstaff',
  demonset: 'demonsword', holyset: 'holyhammer',
  hellset: 'hellsword', hellleather: 'hellbow', hellcloth: 'hellstaff', sphinxset: 'sphinxsword', sphinxleather: 'sphinxbow', sphinxcloth: 'sphinxstaff',
  noctyrset: 'noctyrgreatsword', blackrockset: 'blackrockmaul',
  lanternset: 'ilvanestaff', farshotset: 'serethabow', twainset: 'vaelisdual', weigherset: 'oramundhammer', starwrightset: 'orsolenstaff',
  brassbullset: 'korvausmaul', ninthlionset: 'wyrmbow', sunwyrmset: 'wyrmsword',
  vaneset: 'vanehammer', thorneset: 'thornebow', marrowset: 'marrowstaff', headsmanset: 'mordrakemaul', veyset: 'veydual', sangraveset: 'sangravegreatsword',
  moonboundset: 'lupharrdagger', widowset: 'veshkarastaff', belfryset: 'noctharyxmaul',
  rimejarlset: 'hrodvargreatsword', viperqueenset: 'nazrethbow',
  boleteset: 'boletestaff', bangbottleset: 'bangbottlegreatsword',
  pennyseerset: 'pennyseerstaff', ringmasterset: 'farrowsbow', gallopset: 'gallopspear', foldedset: 'foldedsword', unfinishedset: 'unfinishedstaff', craneset: 'cranewyrmbow',
  vaelithset: 'vaelithstaff', glasswingset: 'glasswingbow', oruyenset: 'koibow', ninefoldset: 'ninefoldspear', sisterveilset: 'lurestaff', karthoumset: 'karthoumgreatsword',
  ...Object.fromEntries(METALS.map((m) => [m.setId, `${m.id}sword`])),
  ...Object.fromEntries(GREAT_SETS.map((s) => [s.id, s.id.replace(/set2?$/, { metal: 'sword', leather: 'bow', cloth: 'staff' }[s.tier])])),
};
// A Stalker set is shown with its monster's dagger, or with whatever the set it is cut from is shown with.
for (const s of STALKERS) {
  const dagger = GEAR.find((g) => g.type === 'weapon' && g.wtype === 'dagger' && g.monster === s.monster && !g.found);
  const held = dagger?.id || SET_HELD[s.base];
  if (held) SET_HELD[s.id] = held;
}

const SET_BLURB = {
  hellset: 'Black iron bolted over red demon hide: a fanged helm with two great horns and fire in its eyes, a horned skull burning on the breast, skulls for pauldrons, a mouth of teeth for each knee and cloven sabatons, with the Fiendmask Shield. The warrior set.',
  hellleather: 'Branded demon hide laced with chain: a horned cowl with a half mask of iron teeth, black claws standing along the shoulders and knuckles, a claw bound over each knee and two-clawed boots. The ranger and rogue set.',
  hellcloth: 'Black cloth that reddens as it falls and ends in tongues of flame: a deep hood ringed in horns with one flame over it, a stole of brands under a burning skull, and sleeves alight at the cuff. The mage set.',
  sphinxset: 'Gold plate under a striped headcloth: a mask with sunlight behind its eyes, a winged sun on the breast, lapis feathers and a gold falcon on each shoulder, a pleated kilt, sun-disc knees and lion\'s paw sabatons, with the Winged Sun Aegis. The warrior set.',
  sphinxleather: 'Black jackal hide, gold and tomb linen: a jackal\'s head for a hood with the ears still pricked, a collar of gold and turquoise, linen bracers with gold claws, and a painted eye on each knee. The ranger and rogue set.',
  sphinxcloth: 'White pleated linen under a wide collar of lapis and gold: a tall crown with a sun between two plumes, a riddle written down the front in blue, wide banded sleeves and gold sandals. The mage set.',
  demonset: 'Jagged black plate lit by cracks of red: a spike-crowned helm with burning eyes, a shard-layered cuirass with a row of spikes across the back, spiked gauntlets under huge pauldrons, spiked greaves and sabatons, with a demon-faced bulwark. Dropped whole, and rarely, by the Demon Knight. The warrior set.',
  holyset: 'White plate trimmed in gold and marked with glowing blue crosses: a horned, gold-crested helm, a cross-bearing cuirass, gold-rimmed gauntlets, diamond-framed greaves and large sabatons. Dropped whole, and rarely, by the Holy Knight. The warrior set.',
  ...Object.fromEntries(METALS.map((m) => [m.setId, setBlurb(m)])),
  ...Object.fromEntries(COURT_DELVE_SETS.map((s) => [s.id, s.blurb])),
  ...Object.fromEntries(GREAT_SETS.map((s) => [s.id, s.blurb])),
  ...Object.fromEntries(GRAND_SUITS.map((s) => [s.id, s.blurb])),
  ...Object.fromEntries(WOVEN_SETS.map((s) => [s.id, s.blurb])),
  ...Object.fromEntries(LEATHER_SETS.map((s) => [s.id, s.blurb])),
  ...Object.fromEntries(STALKERS.map((s) => [s.id, stalkerBlurb(s, setById(s.base)?.name || 'set')])),
  rexset: 'Olive-green scale plate raked with dark red stripes and trimmed in fang cream: a rex-skull helm with a fanged visor and amber eye studs, a scute-ridged cuirass, claw-knuckled gauntlets, fang-capped greaves and three-toed sabatons. The warrior set.',
  rexleather: 'Striped rex hide over a tan belly panel: a fang-templed cowl, sinew-laced jerkin, claw-bracer gloves, strapped leggings and three-toed boots. The ranger set.',
  rexcloth: 'Robes woven in olive and red stripes with fang-cream trim: a banded hood, fang-collared robe, wide cuffs, tied trousers and claw-toed slippers, plus an amber-eyed grimoire. The mage set.',
  budgeset: 'Dragon-scale plate: a horned helm, gilded cuirass, clawed gauntlets, banded greaves and talon boots, with a horn-bossed shield. The warrior set.',
  darksyceset: 'Five pieces of indigo scale lit from within by gloom: a sickle-horned helm, a core-burning cuirass, scythe-pauldron gauntlets, rune greaves and silent talon boots, with a gloom-gem shield. The warrior set.',
  budgeleather: 'Laced hide in budge green with bone-stud trim: a horn-stud cap, jerkin, bracer gloves, strapped leggings and claw-toed boots. Light and quiet. The ranger set.',
  budgecloth: 'Wing-silk robes in budge green and gold: a pointed hood, sashed robe, flared cuffs, tied trousers and curled slippers, plus a fang-clasped grimoire. The mage set.',
  darkleather: 'Indigo hide stitched with violet thread: a finned cowl, jerkin, talon bracers, strapped leggings and talon-capped boots. Built for shadows. The ranger set.',
  darkcloth: 'Dusk-silk robes with glowing hems: a gem-browed hood, core-clasped robe, flared cuffs, sashed trousers and silent slippers, plus a humming grimoire. The mage set.',
  yetiset: 'Frost-shard plate under rime fur and brown leather straps: a crystal-crested yeti helm with glowing eyes, a frostheart cuirass, claw-knuckled gauntlets, heavy greaves and ice-clawed boots, with a glacier shield. The warrior set.',
  yetileather: 'Frost-stiff yeti hide with shaggy collars and crossed straps: a fur hood, jerkin, claw-bracer gloves, banded leggings and deep-furred boots. Built for the long cold. The ranger set.',
  tigerleather: 'Orange hide banded in black: a tiger-eared cowl, a striped jerkin with a white fur ruff, claw-bracer gloves, banded leggings and white paw-toed boots. Quiet, quick and unmistakable. The ranger set.',
  tigercloth: 'Orange robes striped in black with a white collar: an eared hood, claw-clasped robe, pale-edged cuffs, striped trousers and white-toed slippers, plus a grimoire with a watchful yellow eye. The mage set.',
  raptorleather: 'Olive and tan mosaic hide with grey spike ridges: a crested cowl, a laced jerkin with spiked shoulders, sickle-claw gloves, scaled leggings and three-toed boots. Built for the pack hunt. The ranger set.',
  raptorcloth: 'Robes woven in an olive and tan scale mosaic with grey spiked collars: a small-crested hood, flared cuffs, mosaic trousers and scaled slippers, plus a claw-clasped grimoire with an orange eye. The mage set.',
  pirateset: 'Navy plate cut like a captain\'s coat: a gold-trimmed tricorn over a red bandana, a gold-buttoned coat with a buckled belt, gold-cuffed gauntlets, strapped greaves and gold-buckled boots, with a round skull-boss buckler. The warrior set.',
  piratecloth: 'A black and red coat robe with bone buttons and bone-and-gold trim: a knotted bandana hood, flared red cuffs, bone-toggled trousers and black slippers, plus a logbook with a glowing green skull clasp. The mage set.',
  yeticloth: 'Layered rime-fur robes with frost-silk sashes and a hem of icicles: a shard-browed hood, frostheart-clasped robe, flared cuffs, sashed trousers and silent slippers, plus a frost-rimed grimoire. The mage set.',
};

export function bonusText(b) {
  const out = [];
  if (b.mana) out.push(`+${b.mana} spirit`);
  if (b.spell) out.push(`+${Math.round(b.spell * 1000) / 10}% spell`);
  if (b.hp) out.push(`+${b.hp} health`);
  if (b.stamina) out.push(`+${b.stamina} stamina`);
  for (const [k, label] of [['melee', 'melee'], ['ranged', 'ranged'], ['crit', 'crit']]) if (b[k]) out.push(`+${Math.round(b[k] * 1000) / 10}% ${label}`);
  return out.join(', ');
}

export class Catalog {
  constructor(game) {
    this.game = game;
    this.tab = 'monsters';
    this.view = null;
    this.body = null;
    this.viewer = null;
    this.smithingCancel = null;
  }

  get progress() {
    return this.game.progress;
  }

  snapshot(spec, px = 768, yaw = null, pitch = null) {
    const subject = buildSubject(spec, false);
    if (pitch !== null) subject.pitch = pitch;
    const cv = document.createElement('canvas');
    cv.width = px;
    cv.height = px;
    getStage().draw(subject, yaw ?? subject.yaw, cv.getContext('2d'), px, px);
    disposeSubject(subject);
    return cv.toDataURL('image/png');
  }

  mount(body, opts = {}) {
    this.body = body;
    this.forge = !!opts.forge;
    if (this.forge && this.tab === 'monsters') this.tab = 'weapons';
    this.view = null;
    this.render();
    return () => this.unmount();
  }

  unmount() {
    this.smithingCancel?.();
    this.smithingCancel = null;
    this.stopViewer();
    this.body = null;
  }

  stopViewer() {
    if (this.viewer) {
      cancelAnimationFrame(this.viewer.raf);
      disposeSubject(this.viewer.subject);
      this.viewer = null;
    }
  }

  goto(view, tab) {
    if (tab) this.tab = tab;
    this.view = view;
    this.render();
    this.body?.parentElement?.scrollTo?.(0, 0);
  }

  render() {
    if (!this.body) return;
    this.smithingCancel?.();
    this.smithingCancel = null;
    this.stopViewer();
    getStage().cancel();
    this.body.innerHTML = '';
    this.game.hud.el.panelTitle.textContent = this.forge ? 'The Forge' : 'Hunter Catalog';
    if (this.view) this.renderDetail(this.view);
    else this.renderGrid();
    getStage().flush(120);
  }

  /* ----------------------------- grid ------------------------------ */

  pinned(kind) {
    const key = this.progress?.address;
    if (!key) return null;
    if (this.pinOwner !== key) {
      this.pinOwner = key;
      this.pins = { recipe: gearById(preference(this.progress, 'recipe')), relic: relicById(preference(this.progress, 'relic')) };
      this.pinLine = '';
    }
    return this.pins[kind];
  }

  recipeLine(g) {
    const need = missingParts(this.progress, g, id => MATERIALS[id]?.name || GOODS[id]?.name || id);
    return g.name + ' · ' + (need.length ? need.join(', ') + ' left' : 'All materials collected');
  }

  checkPin() {
    const g = this.pinned('recipe');
    if (!g?.recipe || g.found) return;
    const line = this.recipeLine(g);
    if (this.pinLine && this.pinLine !== line && !this.game.hud.panelOpen) this.game.hud.toast(line, 2500);
    this.pinLine = line;
  }

  pinButton(g, kind) {
    const button = el('button', 'cat-btn');
    button.type = 'button';
    const paint = () => { button.textContent = (this.pinned(kind)?.id === g.id ? 'Unpin ' : 'Pin ') + kind; };
    paint();
    button.onclick = () => {
      const item = this.pinned(kind)?.id === g.id ? null : g;
      if (!preference(this.progress, kind, item?.id || null)) return this.game.hud.toast('Device storage unavailable.');
      this.pins[kind] = item;
      if (kind === 'recipe') this.pinLine = item ? this.recipeLine(item) : '';
      paint();
      if (item) this.game.hud.toast(kind === 'recipe' ? this.pinLine : 'Pinned to your catalog and Group Finder.');
    };
    return button;
  }

  renderGrid() {
    const pr = this.progress;
    const root = el('div', 'cat');
    const seen = MONSTERS.filter((m) => pr.seen(m.id)).length;
    const tabs = el('div', 'cat-tabs');
    const defs = [
      ['monsters', 'Monsters', `${seen}/${MONSTERS.length}`],
      ['weapons', 'Weapons', `${weapons().filter((g) => pr.crafted(g.id)).length}/${weapons().length}`],
      ['armor', 'Armor', `${armorPieces().filter((g) => pr.crafted(g.id)).length}/${armorPieces().length}`],
    ];
    for (const [id, label, count] of defs) {
      const b = el('button', 'cat-tab' + (this.tab === id ? ' on' : ''), `${label}<small>${count}</small>`);
      b.type = 'button';
      b.onclick = () => {
        this.tab = id;
        this.render();
      };
      tabs.appendChild(b);
    }
    root.appendChild(tabs);
    for (const kind of ['recipe', 'relic']) {
      const g = this.pinned(kind);
      if (!g || !pr.smithKnown(g) || !pr.gearSeen(g)) continue;
      const shortcut = el('button', 'cat-btn');
      shortcut.type = 'button';
      shortcut.style.cssText = 'white-space:normal;height:auto;text-align:left';
      shortcut.textContent = kind === 'recipe' ? this.recipeLine(g)
        : g.name + ' · ' + (pr.crafted(g.id) ? 'Collected' : relicSource(g));
      shortcut.onclick = () => this.goto({ type: 'gear', id: g.id });
      root.appendChild(shortcut);
    }
    if (this.forge) {
      root.appendChild(el('div', 'cat-forge', `<b>Bram the Blacksmith</b> Bars from the smithy become armor and weapons of that metal, plus arrowheads of every metal. Each piece wants a Smithing level. Fletch the arrows at the Fletching menu, then wear a quiver. The carving knife is already in your bag.`));
      root.appendChild(this.forgeBench());
    }

    const grid = el('div', 'cat-grid');
    const s = getStage();
    if (this.tab === 'monsters') {
      for (const m of MONSTERS) {
        const known = pr.seen(m.id);
        const card = this.card(s.thumb({ kind: 'monster', id: m.id }, !known), known ? m.name : '???', known ? `Lv ${bestiaryTuning(m.id)?.level ?? m.level}  -  ${pr.kills(m.id)} slain` : 'Undiscovered', known ? '' : 'locked');
        card.onclick = () => this.goto({ type: 'monster', id: m.id });
        grid.appendChild(card);
      }
    } else if (this.tab === 'weapons') {
      const smithW = weapons('smith');
      for (const metal of METALS) {
        const list = smithW.filter((g) => g.metal === metal.id);
        if (!list.length) continue;
        grid.appendChild(this.heading(`${metal.name} smithing`));
        for (const g of list) grid.appendChild(this.gearCard(g));
      }
      for (const m of MONSTERS) {
        const list = weapons(m.id);
        if (!list.length) continue;
        grid.appendChild(this.heading(this.forge || pr.seen(m.id) ? m.name : '???'));
        for (const g of list) grid.appendChild(this.gearCard(g));
      }
      // The legendary greatswords, each forged of several bosses.
      const legends = weapons(LEGEND_GROUP.id).sort((a, b) => a.reqSmith - b.reqSmith);
      if (legends.length) grid.appendChild(this.heading(LEGEND_GROUP.name));
      for (const g of legends) grid.appendChild(this.gearCard(g));
      this.valeShelves(grid, weapons(VALE_SOURCE));
    } else {
      for (const set of SETS) {
        const pieces = armorPieces(set.id);
        const done = pieces.filter((g) => pr.crafted(g.id)).length;
        const smith = set.monster === 'smith';
        const woven = set.monster === WEAVER;
        const tanned = set.monster === TANNER;
        const known = smith || woven || tanned || pr.seen(set.monster);
        const complete = pr.setComplete(set.id);
        const who = smith ? (set.name.replace(/ Plate$/, '') + ' smithing') : woven ? set.name.replace(/ Robes$/, '') + ' weaving' : tanned ? set.name + ' leatherworking' : monsterById(set.monster).name;
        grid.appendChild(this.heading(known ? `${who} - ${TIER_LABEL[set.tier]} (${set.role})` : '???'));
        const card = this.card(s.thumb({ kind: 'set', id: set.id }, !known), known ? set.name : '???', known ? `${done}/${pieces.length} pieces${complete ? '  -  Complete' : ''}` : 'Undiscovered', (known ? 'set' : 'locked') + (complete ? ' worn' : ''));
        card.onclick = () => this.goto({ type: 'set', id: set.id });
        grid.appendChild(card);
        for (const g of pieces) grid.appendChild(this.gearCard(g));
        // The cloak cut from the same cloth is no part of the set, but this is where a hunter would look for it.
        if (woven) for (const g of GEAR) if (g.monster === WEAVER && !g.set && pieces.some((p) => p.pattern === g.pattern)) grid.appendChild(this.gearCard(g));
      }
      // Fur gloves, hats and capes, by the beast whose pelt they are.
      for (const p of PATTERNS) {
        if (p.kind !== 'fur') continue;
        grid.appendChild(this.heading(p.name));
        for (const g of wovenOf(p.id)) grid.appendChild(this.gearCard(g));
      }
      this.valeShelves(grid, GEAR.filter((g) => g.type === 'armor' && g.vale != null));
    }
    root.appendChild(grid);
    root.appendChild(el('p', 'cat-foot', 'Defeat monsters to discover them and collect parts. Bring parts and metal bars to the Forge in Oakhollow to craft weapons and armor you can wear into the field.'));
    this.body.appendChild(root);
  }

  heading(text) {
    return el('h4', 'cat-sub', esc(text));
  }

  /** What the two companies' quartermasters sell in the battlefield, a shelf for each company. */
  valeShelves(grid, list) {
    COMPANIES.forEach((c, i) => {
      const mine = list.filter((g) => g.vale === i);
      if (!mine.length) return;
      grid.appendChild(this.heading(`${FIELD_NAME} - ${c.short} quartermaster`));
      for (const g of mine) grid.appendChild(this.gearCard(g));
    });
  }

  card(canvas, name, sub, cls = '', badge = '') {
    const b = el('button', 'cat-card ' + cls);
    b.type = 'button';
    const holder = el('div', 'cat-thumb');
    holder.appendChild(canvas);
    b.appendChild(holder);
    b.appendChild(el('b', null, esc(name)));
    b.appendChild(el('small', null, esc(sub)));
    if (badge) b.appendChild(el('span', 'cat-badge', badge));
    return b;
  }

  gearCard(g) {
    const pr = this.progress;
    // A piece above the hunter's Smithing stays hidden, the same as at the forge.
    const smithOk = pr.smithKnown(g);
    const known = smithOk && (pr.gearSeen(g) || (this.forge && ['hammer', 'twohammer', 'dagger'].includes(g.wtype)));
    const crafted = pr.crafted(g.id);
    let badge = '';
    let cls = known ? '' : 'locked';
    if (pr.worn(g.id)) {
      badge = 'Equipped';
      cls += ' worn';
    } else if (crafted) badge = 'Crafted';
    else if (known && pr.canCraft(g)) {
      badge = 'Craftable';
      cls += ' ready';
    }
    const sub = !smithOk ? `${craftSkillLabel(g)} ${g.reqSmith}` : !known ? 'Undiscovered' : g.type === 'weapon' ? `${WEAPON_LABEL[g.wtype]}  -  Dmg ${g.item.dmg}` : `${SLOT_LABEL[g.slot]}  -  Def ${g.def}`;
    const spec = { kind: g.type === 'weapon' ? 'weapon' : 'armor', id: g.id };
    const card = this.card(getStage().thumb(spec, !known), known ? g.name : '???', sub, cls, badge);
    card.onclick = () => this.goto({ type: 'gear', id: g.id });
    return card;
  }

  /* ---------------------------- details ---------------------------- */

  renderDetail(view) {
    const pr = this.progress;
    const root = el('div', 'cat');
    const back = el('button', 'cat-back', '&lt; Back to catalog');
    back.type = 'button';
    back.onclick = () => this.goto(null);
    root.appendChild(back);

    const wrap = el('div', 'cat-detail');
    const vwrap = el('div', 'cat-viewer');
    const cv = document.createElement('canvas');
    vwrap.appendChild(cv);
    vwrap.appendChild(el('span', 'cat-hint', 'Drag to rotate'));
    const info = el('div', 'cat-info');
    wrap.append(vwrap, info);
    root.appendChild(wrap);
    this.body.appendChild(root);

    let spec;
    let known;
    if (view.type === 'monster') {
      const m = monsterById(view.id);
      known = pr.seen(m.id);
      spec = { kind: 'monster', id: m.id };
      this.fillMonster(info, m, known);
    } else if (view.type === 'set') {
      const set = setById(view.id);
      known = set.monster === 'smith' || set.monster === WEAVER || set.monster === TANNER || pr.seen(set.monster);
      spec = { kind: 'set', id: set.id };
      this.fillSet(info, set, known);
    } else {
      const g = gearById(view.id);
      known = pr.smithKnown(g) && (pr.gearSeen(g) || (this.forge && ['hammer', 'twohammer', 'dagger'].includes(g.wtype)));
      spec = { kind: g.type === 'weapon' ? 'weapon' : 'armor', id: g.id };
      this.fillGear(info, g, known);
    }
    this.startViewer(cv, spec, !known);
  }

  fillMonster(info, m, known) {
    const pr = this.progress;
    if (!known) {
      info.innerHTML = `<h3>???</h3><p class="cat-muted">You have not encountered this creature yet. Keep hunting around Goldenmeadow and the forest edge.</p>`;
      return;
    }
    const st = DEFS[m.id];
    // A monster of one instance alone follows the overall level the guild master gave that instance.
    const t = bestiaryTuning(m.id);
    info.innerHTML = `<h3>${esc(m.name)}</h3>
      <div class="cat-tags"><span>Lv ${t?.level ?? m.level}</span><span>${esc(m.temper)}</span><span>${esc(m.style)}</span><span>${pr.kills(m.id)} slain</span></div>
      <p>${esc(m.desc)}</p>
      <div class="cat-stats"><div><small>Health</small><b>${monsterHp(t?.hp ?? st.hp)}</b></div><div><small>Attack</small><b>${monsterHitDamage(t?.dmg ?? st.dmg, t?.level ?? monsterLevel(m.id))}</b></div><div><small>Speed</small><b>${st.speed}</b></div></div>
      <p class="cat-muted">Habitat: ${esc(m.habitat)}</p>`;
    if (m.lore) info.appendChild(el('p', 'cat-muted', esc(m.lore)));
    const gearDrops = GEAR_DROPS[m.id];
    if (gearDrops) {
      info.appendChild(el('h4', null, 'Drops (whole pieces only, no parts)'));
      const mk = el('div', 'cat-made');
      for (const d of gearDrops) {
        const g = gearById(d.id);
        const c = el('button', 'cat-mini' + (pr.crafted(g.id) ? ' done' : ''));
        c.type = 'button';
        c.appendChild(getStage().thumb({ kind: g.type === 'weapon' ? 'weapon' : 'armor', id: g.id }, false, 96));
        c.appendChild(el('span', null, `${esc(g.name)} <small>${Math.round(d.chance * 1000) / 10}%${d.instance ? " · " + esc(relicSource(d)) : ""}</small>`));
        c.onclick = () => this.goto({ type: 'gear', id: g.id }, g.type === 'weapon' ? 'weapons' : 'armor');
        mk.appendChild(c);
      }
      info.appendChild(mk);
    }
    const drops = dropsOf(m.id);
    if (drops.length) {
      info.appendChild(el('h4', null, 'Drops'));
      const row = el('div', 'cat-parts');
      for (const d of drops) {
        if (MATERIALS[d.id]) row.appendChild(this.partChip(d.id, `${d.rate}`, RATE_CLASS[d.rate], true));
        else {
          const chip = this.goodChip(d.id, d.rate);
          chip.appendChild(el('em', null, `x${pr.good(d.id)}`));
          row.appendChild(chip);
        }
      }
      info.appendChild(row);
      const made = GEAR.filter((x) => x.monster === m.id);
      if (!made.length) return;
      info.appendChild(el('h4', null, 'Can be crafted into'));
      const mk = el('div', 'cat-made');
      for (const g of made) {
        const c = el('button', 'cat-mini' + (pr.crafted(g.id) ? ' done' : ''));
        c.type = 'button';
        c.appendChild(getStage().thumb({ kind: g.type === 'weapon' ? 'weapon' : 'armor', id: g.id }, false, 96));
        c.appendChild(el('span', null, esc(g.name)));
        c.onclick = () => this.goto({ type: 'gear', id: g.id }, g.type === 'weapon' ? 'weapons' : 'armor');
        mk.appendChild(c);
      }
      info.appendChild(mk);
    }
  }

  partChip(id, label, cls, owned) {
    const pr = this.progress;
    const chip = el('div', 'cat-part');
    chip.title = MATERIALS[id].desc;
    chip.appendChild(getStage().thumb({ kind: 'material', id }, false, 96));
    const t = el('div');
    t.innerHTML = `<b>${esc(MATERIALS[id].name)}</b><small class="${cls || ''}">${esc(label)}</small>`;
    chip.appendChild(t);
    if (owned) chip.appendChild(el('em', null, `x${pr.count(id)}`));
    return chip;
  }

  recipeChips(g) {
    const pr = this.progress;
    const row = el('div', 'cat-parts');
    const ids = [...MATERIAL_ORDER.filter((id) => g.recipe[id]), ...Object.keys(g.recipe).filter((id) => !MATERIALS[id])];
    for (const id of ids) {
      const need = g.recipe[id];
      const have = pr.stockOf(id);
      const chip = MATERIALS[id] ? this.partChip(id, `Need ${need}`, '', false) : this.goodChip(id, `Need ${need}`);
      chip.appendChild(el('em', have >= need ? 'ok' : 'short', `${have}/${need}`));
      row.appendChild(chip);
    }
    return row;
  }

  goodChip(id, label) {
    const chip = el('div', 'cat-part');
    chip.title = GOODS[id]?.desc || id;
    chip.appendChild(getStage().thumb({ kind: 'good', id }, false, 96));
    const t = el('div');
    t.innerHTML = `<b>${esc(GOODS[id]?.name || id)}</b><small>${esc(label)}</small>`;
    chip.appendChild(t);
    return chip;
  }

  queueSmithing(container, label, count, units, buttons, processOne, onDone) {
    if (this.game.player?.dead || this.smithingCancel || !count) return;
    const controls = [...this.body.querySelectorAll('.smith-acts button, .cat-actions button')];
    this.smithingCancel = startSmithingQueue({
      container,
      label,
      count,
      durationMs: smithingDurationMs(units),
      buttons: controls.length ? controls : buttons,
      processOne,
      onStep: () => this.sparkForge(),
      onDone: (done) => {
        this.smithingCancel = null;
        if (done) onDone?.(done);
        else {
          this.game.hud.toast('Forging could not finish. Check materials, Smithing level and inventory space.', 3200);
          this.render();
        }
      },
    });
  }

  forgeBench() {
    const pr = this.progress;
    const box = el('div', 'smith-bench');
    const row = (title, sub, buttons) => {
      const r = el('div', 'smith-row');
      const info = el('div');
      info.innerHTML = `<b>${esc(title)}</b><small>${esc(sub)}</small>`;
      r.appendChild(info);
      const acts = el('div', 'smith-acts');
      for (const b of buttons) {
        const btn = el('button', 'cat-btn' + (b.on ? ' go' : ''), esc(b.label));
        btn.type = 'button';
        btn.disabled = !b.on;
        btn.onclick = () => b.run(acts, [...acts.querySelectorAll('button'), btn]);
        acts.appendChild(btn);
      }
      r.appendChild(acts);
      return r;
    };
    for (const metal of METALS) {
      const bars = pr.good(metal.barId);
      const heads = pr.good(headIdFor(metal.id));
      const locked = pr.level('smithing') < metal.smith;
      box.appendChild(row(
        `${metal.name} arrowheads`,
        locked
          ? `Need Smithing ${metal.smith}. Arrowheads come from ${metal.name.toLowerCase()} bars.`
          : `1 ${metal.name.toLowerCase()} bar makes ${HEADS_PER_BAR}. You have ${bars} ${bars === 1 ? 'bar' : 'bars'} and ${heads} heads.`,
        [
          { label: `Forge ${HEADS_PER_BAR}`, on: !locked && bars >= 1, run: (container, buttons) => this.madeHeads(metal.id, false, container, buttons) },
          { label: 'Forge all', on: !locked && bars >= 1, run: (container, buttons) => this.madeHeads(metal.id, true, container, buttons) },
        ],
      ));
    }
    const note = el('p', 'cat-muted', 'Arrows are fletched at the Fletching menu: click Fletching in the Skill Tree.');
    box.appendChild(note);
    return box;
  }

  madeHeads(metalId, all, container, buttons) {
    const pr = this.progress;
    const metal = METALS.find((m) => m.id === metalId);
    if (!metal) return;
    const count = all ? pr.good(metal.barId) : Math.min(1, pr.good(metal.barId));
    this.queueSmithing(container, `Forging ${metal.name.toLowerCase()} arrowheads`, count, 1, buttons, () => pr.forgeHeads(metalId, false), (done) => {
      this.game.audio.quest();
      this.game.hud.toast(`Forged ${done} ${metal.name.toLowerCase()} arrowheads`, 1600);
      this.render();
    });
  }

  sparkForge() {
    const f = this.game._forgeSpot || this.game.world.forge;
    if (!f) return;
    this.game.fx.burst(f.x + 0.4, f.y + 1.1, f.z, [0xff8a1e, 0xffd27a, 0xffffff], 16, 3.5, 0.09, 0.8, 6, 2);
  }

  fillGear(info, g, known) {
    const pr = this.progress;
    if (!known) {
      const m = monsterById(g.monster);
      info.innerHTML = !pr.smithKnown(g)
        ? `<h3>???</h3><p class="cat-muted">A piece you will learn to ${isFletchedBow(g) ? 'fletch' : isLoomwork(g) ? 'sew' : isLeatherwork(g) ? 'make' : 'forge'} at ${craftSkillLabel(g)} ${g.reqSmith | 0}. Your ${craftSkillLabel(g)} is ${pr.level(craftSkillOf(g))}.</p>`
        : g.bosses
          ? `<h3>???</h3><p class="cat-muted">A legendary two-hand sword forged from the parts of ${g.bosses.length} bosses. You have met ${g.bosses.filter((id) => pr.seen(id)).length} of them.</p>`
          : `<h3>???</h3><p class="cat-muted">A weapon or armor piece forged from the parts of a monster you have not discovered yet.</p>`;
      void m;
      return;
    }
    const smith = g.monster === 'smith';
    const metalName = g.metal ? `${g.metal} bars` : 'bars';
    const woven = isWovenGear(g);
    const sewn = isLoomwork(g);
    const tanned = isLeatherwork(g);
    const m = smith ? { name: metalName } : woven ? { name: 'the loom' } : isLeatherGear(g) ? { name: 'the tannery' } : g.vale != null ? { name: valeSeller(g) } : g.starter ? { name: 'the Hunter Guild' } : g.bosses ? { name: g.bosses.map((id) => monsterById(id)?.name || id).join(', ') } : monsterById(g.monster);
    const set = g.set ? setById(g.set) : null;
    const stats =
      g.type === 'weapon'
        ? [...g.stats, ...(g.item?.stam ? [['Stamina per attack', g.item.stam]] : [])].map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')
        : `<div><small>Slot</small><b>${SLOT_LABEL[g.slot]}</b></div><div><small>Defense</small><b>+${g.def}</b></div>${g.bonus ? `<div><small>Bonus</small><b>${bonusText(g.bonus)}</b></div>` : ''}`;
    const kindTag = g.type === 'weapon' ? WEAPON_LABEL[g.wtype] : `${set ? TIER_LABEL[set.tier] + ' ' : ''}${SLOT_LABEL[g.slot]}`;
    const reqTag = [
      ...gearReqs(g).map((r) => `<span>${r.label} ${r.level}</span>`),
      g.reqSmith ? `<span>${craftSkillLabel(g)} ${g.reqSmith}</span>` : '',
    ].join('');
    info.innerHTML = `<h3>${esc(g.name)}</h3>
      <div class="cat-tags"><span>${kindTag}</span><span>From ${esc(m.name)}</span>${reqTag}</div>
      <p>${esc(g.desc)}</p>
      <div class="cat-stats">${stats}</div>`;
    if (g.found) info.appendChild(el('p', 'cat-muted', g.vale != null ? valeLine(g) : g.starter ? 'Issued by the Hunter Guild to new hunters of this class. It is not forged at the smithy.' : g.monster === 'orcscout' ? 'Orc Scouts drop this. It is not forged at the smithy.' : `${dropLine(g, m)}`));
    else {
      info.appendChild(el('h4', null, g.monster === 'smith' ? 'Bars needed' : woven ? 'Cloth and fur needed' : sewn ? 'Parts and cloth needed' : tanned ? `${isLeatherGear(g) ? 'Leather' : 'Parts, leather'} and plates needed` : 'Parts and bars needed'));
      info.appendChild(this.recipeChips(g));
    }
    if (!g.found && Object.keys(g.recipe || {}).length) info.appendChild(this.pinButton(g, 'recipe'));
    if (relicById(g.id)) info.appendChild(this.pinButton(g, 'relic'));
    const actions = el('div', 'cat-actions');
    if (!pr.crafted(g.id)) {
      if (g.found) {
        info.appendChild(actions);
        return;
      }
      const lock = pr.craftLock(g);
      // Bows are made at the Fletching menu in the Skill Tree, not at the forge.
      const bow = isFletchedBow(g);
      const can = this.forge && !lock && !bow && !sewn && !tanned;
      const label = bow
        ? 'Make at the Fletching menu'
        : sewn
        ? 'Sew at the Weaving menu'
        : tanned
        ? 'Craft at the Leatherworking menu'
        : !this.forge
        ? 'Forge at the smithy'
        : lock.startsWith('smith:')
          ? `Need Smithing ${lock.slice(6)}`
          : lock === 'parts'
            ? 'Missing parts'
            : lock === 'full'
              ? 'No inventory space'
              : 'Forge it';
      const b = el('button', 'cat-btn' + (can ? ' go' : ''), label);
      b.type = 'button';
      b.disabled = !can;
      b.onclick = () => {
        if (!this.forge || this.smithingCancel) return;
        const before = pr.level('smithing');
        const bars = Object.values(g.recipe || {}).reduce((n, amount) => n + (amount | 0), 0);
        this.queueSmithing(actions, `Forging ${g.name}`, 1, bars, [b], () => pr.craft(g.id), (done) => {
          if (!done) return;
          this.game.applyGear();
          if (g.type === 'weapon') this.game.selectSlot(this.game.sel, true);
          this.game.audio.quest();
          this.game.hud.toast(`Forged ${g.name}`, 1800);
          const after = pr.level('smithing');
          if (after > before) this.game.gather?.levelUp('smithing', after);
          const f = this.game._forgeSpot || this.game.world.forge;
          if (f) this.game.fx.ring(f.x + 0.6, f.y + 0.6, f.z, 0xffb347, 14, 2.5, 0.09, 0.5);
          this.render();
        });
      };
      actions.appendChild(b);
      if (woven) actions.appendChild(el('p', 'cat-muted', 'Cloth and fur are sewn at the Weaving menu, from the Weaving tile on your Stats page. Wilhelmina Weftwood in Oakhollow teaches the patterns.'));
      else if (sewn) actions.appendChild(el('p', 'cat-muted', 'Cloth armor is sewn at the Weaving menu, from the Weaving tile on your Stats page. Monster sets need no pattern, only the parts and the cloth.'));
      else if (tanned) actions.appendChild(el('p', 'cat-muted', isLeatherGear(g)
        ? 'Leather armor is made at the Leatherworking menu, from the Leatherworking tile on your Stats page. Haldor Tawney in Oakhollow teaches the blueprints.'
        : 'Leather armor is made at the Leatherworking menu, from the Leatherworking tile on your Stats page. Monster sets need no blueprint. Hammer the metal plates from bars at any forge.'));
      else if (!this.forge) actions.appendChild(el('p', 'cat-muted', 'Weapons and armor are smithed on an anvil, in the smithy beside Greyrock Pit just outside Oakhollow or in any city smithy.'));
    } else {
      const worn = pr.worn(g.id);
      const missing = worn ? [] : unmetReqs(g, (stat) => pr.level(stat));
      const locked = missing.length > 0;
      const b = el('button', 'cat-btn go', worn ? 'Unequip' : locked ? `Need ${reqText(g, missing)}` : g.type === 'weapon' ? 'Equip' : 'Wear');
      b.type = 'button';
      b.disabled = !!locked;
      b.onclick = () => {
        this.game.wearPiece(g.id);
        this.render();
      };
      actions.appendChild(b);
    }
    info.appendChild(actions);
    if (g.type === 'armor' && set) {
      info.appendChild(el('p', 'cat-muted', CORE_SLOTS.includes(g.slot) ? `${esc(set.name)}. ${esc(set.bonus)}` : `${esc(set.name)} extra. Worn alongside any set${g.slot === 'book' ? '; it also lets Spell Book mastery apply to staffs and wands' : g.slot === 'quiver' ? '. It fills from the arrows in your bag, 99 at a time' : ''}.`));
    }
  }

  fillSet(info, set, known) {
    const pr = this.progress;
    const m = set.monster === 'smith' ? { name: 'the smithy' } : set.monster === WEAVER ? { name: 'the loom' } : set.monster === TANNER ? { name: 'the tannery' } : monsterById(set.monster);
    if (!known) {
      info.innerHTML = `<h3>???</h3><p class="cat-muted">Discover the ${esc(m.name)} to reveal this armor set.</p>`;
      return;
    }
    const complete = pr.setComplete(set.id);
    info.innerHTML = `<h3>${esc(set.name)}</h3>
      <div class="cat-tags"><span>${TIER_LABEL[set.tier]} set</span><span>${set.role}</span><span>From ${esc(m.name)}</span><span>${pr.defense} defense worn</span></div>
      <p>${esc(SET_BLURB[set.id])}</p>
      <p class="${complete ? 'cat-ok' : 'cat-muted'}">${esc(set.bonus)}${complete ? ' (active)' : ''}</p>`;
    const list = el('div', 'cat-made');
    for (const g of armorPieces(set.id)) {
      const c = el('button', 'cat-mini' + (pr.crafted(g.id) ? ' done' : ''));
      c.type = 'button';
      c.appendChild(getStage().thumb({ kind: 'armor', id: g.id }, false, 96));
      c.appendChild(el('span', null, `${esc(SLOT_LABEL[g.slot])}${pr.worn(g.id) ? ' (worn)' : pr.crafted(g.id) ? '' : ' - not crafted'}`));
      c.onclick = () => this.goto({ type: 'gear', id: g.id });
      list.appendChild(c);
    }
    info.appendChild(list);
  }

  /* ----------------------------- viewer ---------------------------- */

  startViewer(cv, spec, silhouette) {
    const stage = getStage();
    const subject = buildSubject(spec, silhouette);
    const state = { subject, yaw: subject.yaw, drag: false, lastX: 0, raf: 0 };
    this.viewer = state;
    const ctx = cv.getContext('2d');
    cv.addEventListener('pointerdown', (e) => {
      state.drag = true;
      state.lastX = e.clientX;
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', (e) => {
      if (!state.drag) return;
      state.yaw += (e.clientX - state.lastX) * 0.012;
      state.lastX = e.clientX;
    });
    const end = () => (state.drag = false);
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    let last = performance.now();
    const tick = (now) => {
      if (this.viewer !== state) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const r = cv.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(64, Math.round(r.width * dpr));
      const h = Math.max(64, Math.round(r.height * dpr));
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      if (!state.drag) state.yaw += dt * 0.7;
      if (stage.pending()) {
        state.raf = requestAnimationFrame(tick);
        return;
      }
      stage.draw(subject, state.yaw, ctx, w, h);
      state.raf = requestAnimationFrame(tick);
    };
    state.raf = requestAnimationFrame(tick);
  }
}
