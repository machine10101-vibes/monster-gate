import { lookFrom } from '../entities/remote.js';
import { el } from './coliseumBits.js';
import { paintHunterPortrait } from './hunterPortrait.js';

/** The marks of the three roles, and a few small things every part of the Group Finder's screen uses. */
/** Drawn in the role's own colour, with a dark edge, a lit side (white) and a shaded one (black). */
const svg = (body) => `<svg viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`;
const base = (d) => `<path d="${d}" stroke="#0d0812" stroke-width="2.6" stroke-linejoin="round" paint-order="stroke"/>`;
const light = (d, o = 0.45) => `<path d="${d}" fill="#fff" fill-opacity="${o}"/>`;
const shade = (d, o = 0.38) => `<path d="${d}" fill="#0a0612" fill-opacity="${o}"/>`;
const blade = (turn) => `<g transform="translate(16 16) rotate(${turn})">${base('M0 -15L2.6 -11L2.2 5L-2.2 5L-2.6 -11ZM-6 5L6 5L5 8.4L-5 8.4ZM-1.5 8.4L1.5 8.4L1.5 14L-1.5 14Z')}${light('M0 -15L0 5L-2.2 5L-2.6 -11Z', 0.65)}${shade('M-6 5L6 5L5 8.4L-5 8.4Z', 0.3)}</g>`;
const MARK = {
  tank: svg(base('M16 2L28 6V15Q27.5 25 16 30.5Q4.5 25 4 15V6Z') + shade('M16 6L24.5 8.8V15Q24 23 16 27Z') + light('M16 6L7.5 8.8V15Q8 23 16 27Z', 0.25) + light('M16 9.5L18 14L22.5 14.5L19 17.6L20 22.5L16 19.9L12 22.5L13 17.6L9.5 14.5L14 14Z', 0.95)),
  healer: svg(base('M11.5 2.5H20.5V11.5H29.5V20.5H20.5V29.5H11.5V20.5H2.5V11.5H11.5Z') + light('M11.5 2.5H20.5L18 5H14V14H5V18L2.5 20.5V11.5H11.5Z', 0.55) + shade('M20.5 11.5H29.5V20.5H20.5V29.5H11.5L14 27H18V18H27V14Z', 0.3) + light('M16 21.5Q9.5 17 11.5 13.5Q14 11 16 14Q18 11 20.5 13.5Q22.5 17 16 21.5Z', 0.95)),
  dps: svg(blade(45) + blade(-45)),
  mark: svg('<circle cx="16" cy="16" r="13.5" stroke="#0d0812" stroke-width="2.6" paint-order="stroke"/><circle cx="16" cy="16" r="10" fill="#0d0812" fill-opacity=".7"/><circle cx="16" cy="16" r="7"/><circle cx="16" cy="16" r="3.2" fill="#fff"/>' + light('M16 2.5A13.5 13.5 0 0 0 2.5 16H6A10 10 0 0 1 16 6Z', 0.5) + base('M14.6 .5H17.4V6H14.6ZM14.6 26H17.4V31.5H14.6ZM.5 14.6H6V17.4H.5ZM26 14.6H31.5V17.4H26Z')),
  any: svg(base('M3 30Q3 19 12 18H20Q29 19 29 30Z') + shade('M16 18H20Q29 19 29 30H16Z', 0.3) + base('M16 2.5Q23 2.5 23 10Q22.5 17.5 16 18.5Q9.5 17.5 9 10Q9 2.5 16 2.5Z') + light('M16 4Q10.5 4 10.5 10Q11 16 15 17Q12.5 10 16 4Z', 0.5)),
};
export const icon = (role) => `<i class="gf-icon ${role}">${MARK[role] || MARK.any}</i>`;
export const button = (cls, html, on) => {
  const b = el(cls, html, 'button');
  b.type = 'button';
  b.addEventListener('click', on);
  return b;
};
/** The face of a hunter for hire (src/data/hirelings.js). */
export const hireFace = (element, h) => paintHunterPortrait(element, h.name, lookFrom(h.id, { ...h.look, cls: h.cls }));
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
