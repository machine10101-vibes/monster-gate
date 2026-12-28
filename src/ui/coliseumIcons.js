import { ARENA_STATES, SHRINE_POWERS } from '../data/arenaSkills.js';
import {
  arrow, boot, C, crosshair, crown, dagger, disc, draw, drop, eye, fang, flame, flask, GILT, glow, greathelm, heart, hood, hourglass, INK, paw, rad, ring, shades, shield, skull, slash, snowflake, star, stroke, sword, tone, turn, wing, withXf,
} from './iconPaint.js';

/**
 * The small signs of what a fighter is under and what a shrine holds, painted with the icons' brush. Each is a painter
 * and the sign's own colour, which it is told by.
 */
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const POWER = Object.fromEntries(Object.entries(SHRINE_POWERS).map(([id, p]) => [id, hex(p.color)]));
const fill = (x, col) => tone(x, shades(col));

const might = (x, col) => { glow(x, C, C, 22, col, 0.6); sword(x, C, C, 0.78, 1.36, shades(col).map((c, i) => [i / 2, c])); };
const ward = (x, col) => { shield(x, C, C, 1.36, [shades(col)[0], shades(col)[1]], [[0, '#ffffff'], [0.5, col], [1, shades(col)[2]]]); };
const guard = (x, col) => { shield(x, C - 2, C + 2, 1.24, [shades(col)[0], shades(col)[1]]); star(x, 37, 11, 11, '#ffffff'); };
const haste = (x) => { wing(x, 21, 20, 1.02, -1); withXf(x, C + 4, C + 2, -0.08, 1.1, () => boot(x, 0, 0)); };
const rush = (x, col) => { glow(x, C, C, 22, col, 0.6); draw(x, 'M30 2L8 27L21 27L16 46L40 19L27 19Z', fill(x, col), INK, 2.4); };
const mend = (x, col) => { glow(x, C, C, 21, col, 0.5); heart(x, C, C, 1.62, shades(col)[0], shades(col)[1]); draw(x, 'M21 13L27 13L27 19L33 19L33 25L27 25L27 31L21 31L21 25L15 25L15 19L21 19Z', '#ffffff', INK, 1.8); };
const renew = (x, col) => { turn(x, C, C, 18.5, -0.5, Math.PI * 0.8, col, 4); turn(x, C, C, 18.5, Math.PI - 0.5, Math.PI * 1.8, col, 4); heart(x, C, C, 0.98, shades(col)[0], shades(col)[1]); };
const stun = (x, col) => {
  glow(x, C, C, 22, col, 0.6);
  draw(x, 'M24 2L30 16L45.5 17L33.5 27L37.5 42.5L24 34L10.5 42.5L14.5 27L2.5 17L18 16Z', fill(x, col), INK, 2.4);
  for (const f of [-1, 1]) for (const k of [-1, 1]) stroke(x, [[C + f * 5 - 2.2, C - k * 2.2], [C + f * 5 + 2.2, C + k * 2.2]], '#5a2c04', 2);
};
const slow = (x, col) => { glow(x, C, C, 22, col, 0.6); snowflake(x, C, C, 20.5, shades(col)[0]); };
const mark = (x, col) => { glow(x, C, C, 20, col, 0.5); crosshair(x, C, C, 14.5, col); disc(x, C, C, 4.4, col, INK, 1.6); };
const burn = (x, col) => { glow(x, C, C, 22, col, 0.6); flame(x, C, C + 3, 1.42, true); };
const poison = (x, col) => { drop(x, C, C, 1.42, shades(col)[0], col); skull(x, C, C + 7, 0.72, '#dcf4c0'); };
const bleed = (x, col) => { drop(x, C - 5, C + 1, 1.3, shades(col)[0], col); drop(x, 39, 34, 0.62, shades(col)[0], col); };
const iron = (x) => greathelm(x, C, C, 1.36, { eyes: '#ff8a5a' });
const hide = (x, col) => hood(x, C, C + 2, 1.24, shades(col).slice(1), '#fff2b0');
const dance = (x, col) => { for (const a of [0.2, Math.PI + 0.2]) slash(x, C, C, 21, a, a + 2.1, 5, ['#ffffff', col]); dagger(x, C - 6, C, 0.5, 0.92); dagger(x, C + 6, C, 0.5 + Math.PI, 0.92); };
const edge = (x, col) => { for (const r of [0.78, -0.78]) sword(x, C, C, r, 1.3, shades(col).map((c, i) => [i / 2, c])); star(x, C, 19, 7, '#ffffff'); };
const swift = (x, col) => { for (const [y, l] of [[12, 14], [23, 10], [34, 14]]) { stroke(x, [[4, y], [4 + l, y]], INK, 5); stroke(x, [[4, y], [4 + l, y]], col, 2.6); } sword(x, C + 5, C, 1.1, 1.2); };
const thorns = (x, col) => {
  for (let i = 0; i < 8; i++) withXf(x, C, C, (i / 8) * Math.PI * 2, 1, () => draw(x, i % 2 ? 'M-4 -9L0 -17L4 -9Z' : 'M-4.5 -9L0 -22L4.5 -9Z', fill(x, col), INK, 1.8));
  disc(x, C, C, 11, rad(x, 20, 19, 17, [[0, '#ffffff'], [0.4, col], [1, shades(col)[2]]]), INK, 2);
};
const drink = (x, col) => flask(x, C, C + 2, 1.1, shades(col), { fill: 0.7 });
const venom = (x, col) => { for (const f of [-1, 1]) fang(x, C + f * 11, 19, 1.24, f * -0.12); drop(x, C, 36, 0.66, shades(col)[0], col); };
const shot = (x) => arrow(x, 8, 40, 38, 10, '#ffffff', '#d8402e', 1.7);
const pet = (x, col) => paw(x, C, C + 2, 2.5, col);
const blow = (x) => sword(x, C, C, 0.78, 1.4);
const glass = (x) => hourglass(x, C, C, 1.24, ['#ffd0a0', '#ff6a3a']);
const watch = (x) => eye(x, C, C, 1.46, '#ffb03a');
const cup = (x) => {
  glow(x, C, 18, 22, '#ffd86a', 0.45);
  for (const f of [-1, 1]) { ring(x, C + f * 14, 15, 5.5, '#f0b83a', 2.8); }
  draw(x, 'M10 5L38 5Q39 25 27 29L27 35L33 38L33 43L15 43L15 38L21 35L21 29Q9 25 10 5Z', tone(x, GILT, 46), INK, 2.4);
  draw(x, 'M14 9L19 9Q19 20 22 25Q14 21 14 9Z', 'rgba(255,255,255,0.65)', null);
  star(x, C + 1, 16, 7, '#fff8d8');
};
const champion = (x) => { glow(x, C, C, 20, '#ffd86a', 0.4); crown(x, C, C + 2, 1.42); };

const SIGNS = {
  might: [might, POWER.might], ward: [ward, POWER.ward], guard: [guard, POWER.ward], haste: [haste, '#ffe08a'], rush: [rush, POWER.haste], mend: [mend, POWER.mend], renew: [renew, POWER.mend],
  stun: [stun, '#ffd84a'], slow: [slow, '#8fd8ff'], mark: [mark, '#ff6a5a'], burn: [burn, '#ff8a2a'], poison: [poison, '#7fdc4a'], iron: [iron, '#c8d0dc'], hide: [hide, '#a48cff'], dance: [dance, '#a48cff'],
  edge: [edge, '#ffd23f'], bleed: [bleed, '#ff5a5a'],
  swift: [swift, '#d8e4ff'], thorns: [thorns, '#9adf5a'], drink: [drink, '#5fe0b0'], venom: [venom, '#9af05a'],
};
/** A shrine's sign, which goes by the power's own name where a state of the same name means something else. */
const SHRINE = { might: SIGNS.might, ward: SIGNS.ward, haste: SIGNS.rush, mend: SIGNS.mend };

/** Each painter's pictures, by colour. */
const drawn = new Map();
function drawSign([paint, color]) {
  if (!drawn.has(paint)) drawn.set(paint, {});
  const made = drawn.get(paint);
  if (color in made) return made[color];
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const ctx = c.getContext?.('2d');
  let url = '';
  if (ctx?.scale) {
    ctx.scale(2, 2);
    paint(ctx, color);
    url = c.toDataURL?.() || '';
  }
  made[color] = url;
  return url;
}
const image = (sign, cls) => `<img class="col-ic${cls ? ` ${cls}` : ''}" src="${drawSign(sign)}" alt="" draggable="false">`;
/** What a wound came of, where it was no skill (server/pvp.js sourceOf). */
const WOUNDS = { weapon: [blow, '#e2dccb'], shot: [shot, '#e8c98a'], pet: [pet, '#d8a468'], sudden: [glass, '#ff8a5c'] };
export const woundIcon = (k, cls = '') => (WOUNDS[k] ? image(WOUNDS[k], cls) : '');
/** Somebody is watching. */
export const eyeIcon = () => image([watch, '#ffe9b8'], 'col-eye');
/** The Colosseum Cup. */
export const cupIcon = (cls = '') => image([cup, '#ffcf4a'], `col-cup${cls ? ` ${cls}` : ''}`);
/** By a champion's name, so nobody takes them for another hunter. */
export const championMark = (f) => (f?.champion ? image([champion, '#ffcf4a'], 'col-champ').replace('alt=""', 'alt="Champion" title="One of the Colosseum\'s champions"') : '');
export const stateIcon = (kind, cls = '') => (SIGNS[kind] ? image(SIGNS[kind], cls) : '');
export const powerIcon = (power, cls = '') => (SHRINE[power] ? image(SHRINE[power], cls) : '');
export const powerColor = (power) => POWER[power] || '#ffffff';
export const stateName = (kind) => ARENA_STATES[kind]?.name || '';
