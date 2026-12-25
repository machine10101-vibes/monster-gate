/**
 * Desktop weapon cursors. Touch / coarse pointers are unchanged.
 * Offline: equipped weapon from local gear. mmo=1 with a socket client:
 * worldView.localHeld from snapshot/delta for the local id.
 */
import { GEAR, WEAPON_ORDER, gearById } from '../data/catalog.js';
import { renderThumbNow } from './catalog.js';

export const CURSOR_KEY = 'mg-weapon-cursor';
export const CURSOR_KINDS = [
  'sword', 'axe', 'hammer', 'spear', 'bow', 'crossbow', 'staff', 'wand', 'tome',
  'dagger', 'dual', 'scythe', 'pick', 'default',
];

const WTYPE_TO_KIND = {
  onesword: 'sword',
  dagger: 'dagger',
  twosword: 'sword',
  dual: 'dual',
  hammer: 'hammer',
  twohammer: 'hammer',
  twoaxe: 'hammer',
  spear: 'spear',
  staff: 'staff',
  wand: 'wand',
  shortbow: 'bow',
  longbow: 'bow',
  crossbow: 'crossbow',
  scythe: 'scythe',
  pickaxe: 'hammer',
  hatchet: 'axe',
};

const HELD_TO_KIND = {
  blade: 'sword',
  orcblade: 'sword',
  ironsword: 'sword',
  axe: 'axe',
  hammer: 'hammer',
  bow: 'bow',
  dual: 'dual',
  crossbow: 'crossbow',
  wand: 'wand',
  tome: 'tome',
  pick: 'pick',
  staff: 'staff',
  spear: 'spear',
};

const AIM_KINDS = new Set(['bow', 'crossbow', 'staff']);

/** Where the site publishes public/. Not the page's own folder: the game's page is /play/. */
const siteRoot = () => new URL((import.meta.env && import.meta.env.BASE_URL) || '/', document.baseURI);

export function aimCursorCss(kind, dpr = 1, base = siteRoot()) {
  if (!AIM_KINDS.has(kind)) return null;
  const size = dpr >= 1.5 ? 64 : 32;
  const center = size / 2;
  const url = new URL(`cursors/aim-crosshair-${size}.svg`, base);
  return `url("${url}") ${center} ${center}, crosshair`;
}

const HOT = { x: 2, y: 2 };

function gearForHeld(held) {
  const id = String(held || '');
  return gearById(id) || GEAR.find((g) => g.type === 'weapon' && (g.held === id || g.item?.held === id)) || null;
}

/** Exact renderer spec for the equipped item, not its broad weapon family. */
export function cursorSpecForHeld(held) {
  if (!held) return null;
  const id = String(held);
  const gear = gearForHeld(id);
  // Issued starter gear reuses base held models; render those directly.
  if (gear?.type === 'weapon' && (!gear.starter || gear.id === id)) return { kind: 'weapon', id: gear.id };
  return { kind: 'held', id };
}

/**
 * What is drawn in a weapon's picture, once it is turned to point up and to the left as a pointer does:
 * the part of the picture to keep (as it stands before the turn), and the tip, which is where a click lands.
 */
export function pointerCut(rgba, w, h) {
  let left = w;
  let top = h;
  let right = -1;
  let bottom = -1;
  let tip = null;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const alpha = rgba[(y * w + x) * 4 + 3];
      if (!alpha) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      if (alpha > 128 && (!tip || y - x < tip.y - tip.x)) tip = { x, y };
    }
  }
  if (!tip) return null;
  return { left, top, width: right - left + 1, height: bottom - top + 1, x: right - tip.x, y: tip.y - top };
}

const weaponCursorImages = new Map();

/** A small pointer drawn from the actual weapon model, with the spot in it that clicks; cached by its held item ID. */
export function cursorImageForHeld(held, px = 64) {
  const spec = cursorSpecForHeld(held);
  if (!spec) return null;
  const key = spec.kind + ':' + spec.id + ':' + px;
  if (weaponCursorImages.has(key)) return weaponCursorImages.get(key);
  try {
    const thumb = renderThumbNow(spec, px);
    const cut = pointerCut(thumb.getContext('2d').getImageData(0, 0, px, px).data, px, px);
    if (!cut) return null;
    const pointer = document.createElement('canvas');
    pointer.width = cut.width;
    pointer.height = cut.height;
    const ctx = pointer.getContext('2d');
    ctx.translate(cut.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(thumb, cut.left, cut.top, cut.width, cut.height, 0, 0, cut.width, cut.height);
    const image = { src: pointer.toDataURL('image/png'), x: cut.x, y: cut.y };
    weaponCursorImages.set(key, image);
    return image;
  } catch {
    return null;
  }
}

export function cursorKindForHeld(held) {
  if (!held) return 'default';
  const id = String(held);
  const gear = gearForHeld(id);
  if (gear?.wtype && WTYPE_TO_KIND[gear.wtype]) return WTYPE_TO_KIND[gear.wtype];
  if (HELD_TO_KIND[id]) return HELD_TO_KIND[id];
  if (/scythe/.test(id)) return 'scythe';
  if (/crossbow/.test(id)) return 'crossbow';
  if (/bow/.test(id)) return 'bow';
  if (/staff/.test(id)) return 'staff';
  if (/wand/.test(id)) return 'wand';
  if (/tome|book/.test(id)) return 'tome';
  if (/spear|lance/.test(id)) return 'spear';
  if (/hammer|maul/.test(id)) return 'hammer';
  if (/axe/.test(id)) return 'axe';
  if (/pick/.test(id)) return 'pick';
  if (/dual|twin|dagger|knife/.test(id)) return /dual|twin/.test(id) ? 'dual' : 'dagger';
  if (/sword|blade|saber|brand/.test(id)) return 'sword';
  if (id === 'stone' || id === 'torch' || id === 'potion' || id === 'manapotion' || id === 'fishrod' || id === 'fishnet' || id === 'tinder') {
    return 'default';
  }
  return 'default';
}

export function cursorTierForHeld(held) {
  const gear = gearForHeld(held);
  const id = String(held || '');
  if (gear?.monster === 'darksycledragon' || id.startsWith('dark') || id === 'darkhammer') return 'dusk';
  return 'base';
}

export function cursorUrl(kind, tier, dpr = 1) {
  const k = CURSOR_KINDS.includes(kind) ? kind : 'default';
  const t = tier === 'dusk' ? 'dusk' : 'base';
  const size = dpr >= 1.5 ? 64 : 32;
  return new URL(`../../public/cursors/${k}-${t}-${size}.svg`, import.meta.url).href;
}

/** Public-path URL that Vite copies from public/. */
export function cursorPublicUrl(kind, tier, dpr = 1) {
  const k = CURSOR_KINDS.includes(kind) ? kind : 'default';
  const t = tier === 'dusk' ? 'dusk' : 'base';
  const size = dpr >= 1.5 ? 64 : 32;
  return new URL(`cursors/${k}-${t}-${size}.svg`, siteRoot()).href;
}

export function cursorCss(kind, tier, dpr = 1) {
  const size = dpr >= 1.5 ? 64 : 32;
  const hx = dpr >= 1.5 ? HOT.x * 2 : HOT.x;
  const hy = dpr >= 1.5 ? HOT.y * 2 : HOT.y;
  return `url("${cursorPublicUrl(kind, tier, dpr)}") ${hx} ${hy}, auto`;
}

export function weaponCursorEnabled() {
  try {
    const raw = localStorage.getItem(CURSOR_KEY);
    if (raw == null || raw === '') return true;
    return raw !== '0' && raw !== 'false';
  } catch {
    return true;
  }
}

export function setWeaponCursorEnabled(on) {
  try {
    localStorage.setItem(CURSOR_KEY, on ? '1' : '0');
  } catch {
    /* private mode */
  }
}

export function finePointer() {
  try {
    return typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
  } catch {
    return false;
  }
}

/** Equipped held id. Server snapshot wins while an MMO client is attached. */
export function equippedHeldKind(game) {
  if (game?.mmo) {
    const held = game.worldView?.localHeld;
    if (held != null && held !== '') return held;
    return game?.player?.heldKind || game?.player?.sheathKind || null;
  }
  return game?.progress?.weaponItem?.held || game?.player?.sheathKind || null;
}

export function applyWeaponCursor(game) {
  const canvas = game?.canvas || game?.renderer?.domElement || document.getElementById('game');
  if (!canvas || typeof document === 'undefined') return;
  const on = weaponCursorEnabled() && finePointer();
  document.body.classList.toggle('weapon-cursor-on', on);
  if (!on) {
    canvas.style.cursor = '';
    return;
  }
  const held = equippedHeldKind(game);
  if (!held) {
    // Empty hands: the game's own arrow (style.css).
    canvas.style.cursor = '';
    return;
  }
  const kind = cursorKindForHeld(held);
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const aim = aimCursorCss(kind, dpr);
  if (aim) {
    canvas.style.cursor = aim;
    return;
  }
  const tier = cursorTierForHeld(held);
  const image = cursorImageForHeld(held, 64);
  canvas.style.cursor = image
    ? `url("${image.src}") ${image.x} ${image.y}, ${cursorCss(kind, tier, dpr)}`
    : cursorCss(kind, tier, dpr);
}

export function everyWeaponCursorKind() {
  const out = new Map();
  out.set(null, 'default');
  for (const [held, kind] of Object.entries(HELD_TO_KIND)) out.set(held, kind);
  for (const g of GEAR.filter((x) => x.type === 'weapon')) {
    out.set(g.held || g.id, cursorKindForHeld(g.held || g.id));
  }
  return out;
}

export { WEAPON_ORDER, WTYPE_TO_KIND };
