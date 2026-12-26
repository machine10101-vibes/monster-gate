import { F, finishOf, withFinish } from './armorSurface.js';
import { VOXEL_GLOW } from '../engine/voxel.js';
import { gearById, setById } from '../data/catalog.js';
import { STALKERS } from '../data/rogueSets.js';

/**
 * What each piece of armour is made of (`F` in armorSurface.js), told from whose it is and the colours it was painted in.
 * Painters may say it themselves (`withFinish`, `met`); this only fills in what they left plain.
 *
 * A thing is mostly its `body`; its `pale` bits (bone, teeth, ice), its `brown` ones (straps, hafts), its bright `grey`
 * ones and what is coloured (`tint`) can each be something else. Gold is metal wherever it is painted, but not in what
 * is `tawny` itself.
 */
const METAL = { body: F.PLATE, brown: F.LEATHER };
const HIDE = { body: F.LEATHER, pale: F.HORN };
const CLOTH = { body: F.CLOTH };
const FUR = { body: F.FUR, brown: F.LEATHER, tawny: true };
const PELT = { body: F.FUR, tawny: true };
const SCALES = { body: F.SCALE, pale: F.HORN, brown: F.LEATHER };
const CHITIN = { body: F.SHELL, tawny: true };
const PLUMES = { body: F.FEATHER, brown: F.LEATHER };
const TIMBER = { body: F.WOOD, pale: F.HORN };
const ROCK = { body: F.STONE };
const JEWEL = { body: F.PLATE, brown: F.WOOD, tint: F.GEM };
const BOOK = { body: F.LEATHER, pale: F.CLOTH, grey: F.PLATE };

const TIER = { metal: METAL, leather: HIDE, cloth: CLOTH };
const SLOT = { helm: METAL, shield: METAL, book: BOOK, cape: CLOTH, ring: JEWEL, neck: JEWEL, quiver: { ...HIDE, grey: F.PLATE } };

/** Sets and single pieces that are not what their weight of armour goes by. */
const OWN = {
  squiremail: { body: F.MAIL, pale: F.PLATE, brown: F.LEATHER },
  noviceleather: HIDE, footpad: HIDE, novicecloth: CLOTH,
  pirateset: { body: F.CLOTH, brown: F.LEATHER },
  budgeset: SCALES, darksyceset: SCALES, sobekarset: SCALES, rexset: SCALES, volcanumset: SCALES, quagmawset: SCALES,
  grandioseset: { body: F.SCALE, pale: F.SHELL },
  yetiset: { body: F.ICE, pale: F.FUR, brown: F.LEATHER },
  varkarnset: { body: F.PLATE, pale: F.HORN, brown: F.LEATHER },
  morrowgauntset: { ...HIDE, tawny: true },
  bellwardenset: CHITIN, khezzikset: CHITIN, skolathset: CHITIN, siccaraset: CHITIN, vesskirset: CHITIN,
  velthraset: TIMBER, grimthreshset: { ...TIMBER, tawny: true },
  skyrendset: PLUMES, skyrendleather: PLUMES,
  cyclopsset: { ...HIDE, tawny: true },
  magmaset: ROCK, belfryset: ROCK, gargoyleset: ROCK,
  hellset: { body: F.PLATE, pale: F.HORN, brown: F.HORN },
  tigerleather: FUR, yetileather: FUR, morrowgauntleather: { ...FUR, pale: F.HORN }, moonboundset: FUR, tigercloth: PELT,
  sphinxleather: { body: F.FUR, pale: F.CLOTH }, kennelset: { body: F.FUR, pale: F.HORN, tawny: true },
  raptorleather: SCALES, budgeleather: SCALES, darkleather: SCALES, sobekarleather: SCALES, rexleather: SCALES, volcanumleather: SCALES,
  varkarnleather: { body: F.LEATHER, pale: F.FUR }, bellwardenleather: { body: F.LEATHER, pale: F.SHELL },
  grimthreshleather: CLOTH, quillset: CLOTH, gravewrightset: { body: F.CLOTH, brown: F.LEATHER }, veyset: CLOTH,
  lumivaneset: PELT,
  wolfstrider: FUR, wolfprowler: FUR, crocstrider: SCALES, crocprowler: SCALES, rexstrider: SCALES, rexprowler: SCALES,
  tigerfurs: PELT, wolffurs: PELT, bearfurs: PELT, rimefurs: PELT, colossusfurs: PELT,

  tigerfurcape: PELT, wolffurcape: PELT, bearfurcape: PELT, rimefurcape: PELT, colossusfurcape: PELT, wolfcape: PELT, yeticape: PELT,
  urgothmantle: PELT, reguloncape: PELT, lumivanecape: PELT, varkarncape: { body: F.CLOTH, pale: F.FUR },
  budgecape: HIDE, duskcape: HIDE, volcanumcape: HIDE, corvincape: PLUMES,
};
for (const s of STALKERS) OWN[s.id] = OWN[s.base] ?? TIER[setById(s.base)?.tier] ?? HIDE;

/** What the piece `id` is made of: a set, or a thing of its own; `slot` where that is a shield or a book of a set. */
export function madeOf(id, slot) {
  if (slot === 'book') return BOOK;
  const own = OWN[id] ?? TIER[setById(id)?.tier] ?? SLOT[gearById(id)?.slot] ?? METAL;
  return slot === 'shield' && own.body === F.PLATE ? { ...own, brown: F.WOOD } : own;
}

/** What a voxel of this colour is, in a thing `made` so. `marked`: its painter has said himself which of it is metal. */
function finishFor(r, g, b, made, marked) {
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b);
  const body = marked && made.body === F.PLATE ? F.CLOTH : made.body;
  if (!marked && !made.tawny && r > 150 && r > b * 1.35 && g > b && g < r && g > r * (body === F.PLATE ? 0.55 : 0.64)) return F.TRIM;
  const dull = hi - lo < 0.24 * hi;
  if (lo > 150 && dull) return made.pale ?? (marked && made.body === F.PLATE ? F.HORN : body);
  if (dull && hi > 84) return made.grey ?? body;
  if (r >= g && g >= b && hi < 150 && hi > 40 && g > r * 0.5 && !dull) return made.brown ?? body;
  if (made.tint && hi - lo > 0.4 * hi && hi > 60) return made.tint;
  return body;
}

/** Marks what a painter changed in `M` since `before`, for the set `id`. */
export function dressFinish(M, before, id) {
  if (!id) return;
  const made = madeOf(id);
  const { data } = M;
  for (let i = 0; i < data.length; i++) {
    const v = data[i];
    if (!v || v === before[i] || finishOf(v)) continue;
    data[i] = withFinish(v, finishFor((v >> 16) & 255, (v >> 8) & 255, v & 255, made, false));
  }
}

/** Marks a sculpt that stands by itself, on a copy. `made` as `madeOf` tells it. */
export function sculptFinish(M, made = METAL) {
  const { sx, sy, sz } = M;
  const data = M.data.slice();
  const marked = data.some((v) => v && !(v & VOXEL_GLOW) && finishOf(v));
  for (let i = 0; i < data.length; i++) {
    const v = data[i];
    if (!v || v & VOXEL_GLOW || finishOf(v)) continue;
    data[i] = withFinish(v, finishFor((v >> 16) & 255, (v >> 8) & 255, v & 255, made, marked));
  }
  return { sx, sy, sz, data };
}
