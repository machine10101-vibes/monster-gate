/**
 * Draw the mouse pointers: public/cursors/<kind>-<tier>-<32|64>.svg and the aiming crosshair. A pointer stands in when
 * the picture of the held weapon cannot be drawn. Every one is drawn with its tip on the hot spot (2, 2 of 32), which
 * src/ui/weaponCursor.js clicks with; the crosshair is centred. Run: node scripts/cursors.mjs
 */
import { writeFileSync } from 'node:fs';

const OUT = new URL('../public/cursors/', import.meta.url);
const TIERS = {
  base: { hi: '#ffffff', mid: '#c4cedb', lo: '#7e8a9b', trim: '#ffd873', trimLo: '#b07a24', wood: '#a8713c', woodLo: '#5f3a1c', glow: '#8fe0ff', glowLo: '#2a6fc0' },
  dusk: { hi: '#f4e2ff', mid: '#c27bff', lo: '#6a2fb0', trim: '#e6d0ff', trimLo: '#8a5ac8', wood: '#5a4a78', woodLo: '#2c2146', glow: '#ff9af4', glowLo: '#9a2ac0' },
};
const EDGE = '#070d16';
const dark = (d) => `<path d="${d}" fill="${EDGE}" stroke="${EDGE}" stroke-width="2.4" stroke-linejoin="round"/>`;
const fill = (d, c) => `<path d="${d}" fill="${c}"/>`;
/** Parts as [outline, colour]: all the edges first, so no part's edge lies over another. */
const parts = (list) => list.map(([d]) => dark(d)).join('') + list.map(([d, c]) => fill(d, c)).join('');
/** Turned so that what points up from (0, 0) points at the hot spot, up and to the left. */
const aim = (body, how = 'translate(2.4 2.4) rotate(-45)') => `<g transform="${how}">${body}</g>`;
const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;

const sword = (t, len = 23) => parts([
  [`M0 0L3.2 5.5L2.8 ${len}L-2.8 ${len}L-3.2 5.5Z`, t.mid],
  [`M-1.7 ${len + 3}H1.7V${len + 10}H-1.7Z`, t.wood],
  [`M-7 ${len}H7L6 ${len + 3.4}H-6Z`, t.trim],
  [circle(0, len + 11.5, 2.3), t.trim],
]) + fill(`M0 0L0 ${len}L-2.8 ${len}L-3.2 5.5Z`, t.hi) + fill(`M0 ${len}H7L6 ${len + 3.4}H0Z`, t.trimLo);
const haft = (y0, y1, w = 1.6) => `M${-w} ${y0}H${w}V${y1}H${-w}Z`;

const DRAW = {
  sword: (t) => aim(sword(t)),
  dagger: (t) => aim(`<g transform="scale(1.1)">${sword(t, 12)}</g>`),
  dual: (t) => `<g transform="translate(29.6 2.4) rotate(45) scale(.86)">${sword(t)}</g>${aim(`<g transform="scale(.86)">${sword(t)}</g>`)}`,
  axe: (t) => aim(parts([[haft(4, 37), t.wood], ['M0 0L2.4 5H-2.4Z', t.trim], ['M1.6 7Q6 7.5 9.5 5Q14.5 13 9.5 21Q7 15 1.6 14.5Z', t.mid], ['M-1.6 8L-7 11L-1.6 14Z', t.lo], ['M-2.6 6H2.6V15.5H-2.6Z', t.trim]]) + fill('M9.5 5Q14.5 13 9.5 21L8.7 19Q12 13 8 6Z', t.hi) + fill('M0 15.5H1.6V37H0Z', t.woodLo)),
  hammer: (t) => aim(parts([[haft(10, 37, 1.8), t.wood], ['M0 0L2.6 5H-2.6Z', t.trim], ['M-6.5 5.5H6.5V14.5H-6.5Z', t.mid], ['M-10 7.2L-6.5 5V15L-10 14.5Z', t.lo], ['M10 7.2L6.5 5V15L10 14.5Z', t.lo]]) + fill('M-6.5 5.5H6.5V8.5H-6.5Z', t.hi) + fill('M0 7L3 10L0 13L-3 10Z', t.trim) + fill('M0 15H1.8V37H0Z', t.woodLo)),
  pick: (t) => aim(parts([[haft(4, 37, 1.8), t.wood], ['M-13.5 15.5Q-10 1.5 0 1Q10 1.5 13.5 15.5Q8 7.5 0 7Q-8 7.5 -13.5 15.5Z', t.mid], ['M-3 0H3V8.5H-3Z', t.trim]]) + fill('M-13.5 15.5Q-10 1.5 -3 1.2V3.5Q-9 5 -13.5 15.5Z', t.hi) + fill('M0 9H1.8V37H0Z', t.woodLo)),
  spear: (t) => aim(parts([[haft(12, 38, 1.5), t.wood], ['M0 0Q5.5 7 3 14H-3Q-5.5 7 0 0Z', t.mid], ['M-3 13.5H3V16.5H-3Z', t.trim]]) + fill('M0 0V14H-3Q-5.5 7 0 0Z', t.hi) + fill('M0 17H1.5V38H0Z', t.woodLo)),
  staff: (t) => aim(parts([[haft(9, 38), t.wood], ['M-2 12Q-9 9 -6.5 2Q-4.5 8 0 9Q4.5 8 6.5 2Q9 9 2 12Z', t.trim], [circle(0, 4.7, 4.6), t.glowLo]]) + `<circle cx="0" cy="4.7" r="4" fill="${t.glow}"/><circle cx="-1.3" cy="3.3" r="1.5" fill="#fff"/>` + fill('M0 12H1.6V38H0Z', t.woodLo)),
  wand: (t) => aim(parts([[haft(9, 30, 1.7), t.wood], ['M-2.6 22H2.6V25H-2.6Z', t.trim], ['M0 0L2.4 4.2L7.5 6L2.4 7.8L0 13L-2.4 7.8L-7.5 6L-2.4 4.2Z', t.glow]]) + fill('M0 3L1.2 5L3.5 6L1.2 7L0 9.5L-1.2 7L-3.5 6L-1.2 5Z', '#fff')),
  bow: (t) => aim(parts([['M-15 21Q-11 8.5 0 8Q11 8.5 15 21L12.5 20.5Q8.5 12 0 11.5Q-8.5 12 -12.5 20.5Z', t.wood], ['M-14 20.5L0 28L14 20.5L14 19.5L0 26.5L-14 19.5Z', '#f4ead0'], [haft(4, 32, 1.1), t.trim], ['M0 0L4 7.5L0 5.5L-4 7.5Z', t.mid], ['M0 29L3.5 31V37L0 34L-3.5 37V31Z', t.glowLo]]) + fill('M0 0V5.5L-4 7.5Z', t.hi)),
  crossbow: (t) => aim(parts([[haft(9, 36, 2.3), t.wood], ['M-13 20L0 26L13 20V19L0 24.5L-13 19Z', '#f4ead0'], ['M-14 21Q-11 10.5 0 10Q11 10.5 14 21L11.5 20Q8 14 0 13.5Q-8 14 -11.5 20Z', t.mid], ['M0 0L3.5 7H1.2V24H-1.2V7H-3.5Z', t.trim]]) + fill('M0 0V24H-1.2V7H-3.5Z', t.hi) + fill('M0 27H2.3V36H0Z', t.woodLo)),
  scythe: (t) => `<g transform="translate(2.4 2.4)">${parts([['M20 1L23.5 2.2L13 28L9.5 26.8Z', t.wood], ['M0 0Q15 -2.5 25 6L21.5 10Q14 2 0 0Z', t.mid], ['M19.5 .5L25 2.5L23.5 7L18.5 5Z', t.trim]])}${fill('M0 0Q15 -2.5 25 6L24 7Q14 0 0 0Z', t.hi)}</g>`,
  tome: (t) => `<g transform="translate(2.4 2.4)">${parts([['M2 21H22V25H3Q0 25 0 22Z', '#f4e6bc'], ['M0 0H22V22H3Q0 22 0 24Z', t.glowLo], ['M22 0V6L16 0Z', t.trim], ['M22 22V16L16 22Z', t.trim]])}${fill('M0 0H4V22H3Q0 22 0 24Z', t.woodLo)}${fill('M13 5L14.6 9.4L19 11L14.6 12.6L13 17L11.4 12.6L7 11L11.4 9.4Z', t.glow)}</g>`,
  default: (t) => `<g transform="translate(2.4 2)">${parts([['M0 0V22.5L5.6 17.4L9.2 25.8L13.3 24L9.7 15.8H17Z', t.mid]])}${fill('M0 0V22.5L5.6 17.4Z', t.hi)}${fill('M0 0L5.6 17.4L9.2 25.8L13.3 24L9.7 15.8H17Z', t.trim)}${fill('M5.6 17.4L9.2 25.8L13.3 24L9.7 15.8Z', t.trimLo)}</g>`,
};
const CROSS = 'M16 3.5V9M16 23V28.5M3.5 16H9M23 16H28.5';
const crosshair = `<g fill="none" stroke-linecap="round"><g stroke="#101820" stroke-width="3.4"><path id="mark" d="${CROSS}"/><path d="M10.2 10.2A8.2 8.2 0 0 1 21.8 10.2M21.8 21.8A8.2 8.2 0 0 1 10.2 21.8"/></g><path d="${CROSS}" stroke="#fff6d8" stroke-width="1.5"/><path d="M10.2 10.2A8.2 8.2 0 0 1 21.8 10.2M21.8 21.8A8.2 8.2 0 0 1 10.2 21.8" stroke="#ffc24a" stroke-width="1.5"/></g><circle cx="16" cy="16" r="2" fill="#101820"/><circle cx="16" cy="16" r="1.2" fill="#ff5a4a"/>`;

const file = (name, size, body) => writeFileSync(new URL(`${name}-${size}.svg`, OUT), `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">${body}</svg>\n`);
for (const size of [32, 64]) {
  for (const [kind, art] of Object.entries(DRAW)) for (const [tier, tones] of Object.entries(TIERS)) file(`${kind}-${tier}`, size, art(tones));
  file('aim-crosshair', size, crosshair);
}
