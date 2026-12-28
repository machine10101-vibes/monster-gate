/**
 * Class crests: a mark for each class, so a Ranger and a Rogue are told apart at a glance instead of by the letter R.
 * Drawn as vector shapes in a 32 by 32 frame, sharp at any size, each with a dark edge, a lit side and a shaded one.
 */

/** One letter a tone, taken from the class colour where it can be. */
const TONES = {
  w: '#ffffff', // steel, light
  m: '#b4bccb', // steel, shade
  l: 'color-mix(in srgb, var(--c, #aeb6c8) 35%, #ffffff)',
  c: 'color-mix(in srgb, var(--c, #aeb6c8) 82%, #ffffff)',
  s: 'color-mix(in srgb, var(--c, #aeb6c8) 58%, #140b1c)',
  g: '#ffd873', // brass, light
  y: '#b9812c', // brass, shade
  b: '#a8713c', // wood and leather
  d: '#15101c', // dark
};
const p = (tone, d, edge = 0) => `<path style="fill:${TONES[tone]}" d="${d}"${edge ? ` stroke="#120b18" stroke-width="${edge}" stroke-linejoin="round" paint-order="stroke"` : ''}/>`;
const line = (tone, d, w) => `<path style="stroke:${TONES[tone]}" fill="none" stroke-width="${w}" stroke-linecap="round" d="${d}"/>`;
const put = (how, body) => `<g transform="${how}">${body}</g>`;

/** A sword, tip up, about the middle of the frame. */
const SWORD = p('m', 'M0 -18L3 -13L2.6 7L-2.6 7L-3 -13Z', 2.4) + p('w', 'M0 -18L0 7L-2.6 7L-3 -13Z')
  + p('b', 'M-1.7 9L1.7 9L1.5 15L-1.5 15Z', 2.2) + p('g', 'M-7 6L7 6L6 9.6L-6 9.6Z', 2.2) + p('y', 'M0 6L7 6L6 9.6L0 9.6Z') + p('g', 'M-2.4 15L2.4 15L2 18.4L-2 18.4Z', 2);

const ART = {
  // Crossed swords.
  warrior: put('translate(16 16.4) rotate(45) scale(.92)', SWORD) + put('translate(16 16.4) rotate(-45) scale(.92)', SWORD),
  // A drawn bow, arrow on the string.
  ranger: line('d', 'M8 3L4.5 16L8 29', 3) + line('w', 'M8 3L4.5 16L8 29', 1.2)
    + p('c', 'M7 1.5Q25 5 25 16Q25 27 7 30.5L7.5 27Q20 23.5 20 16Q20 8.5 7.5 5Z', 2.4) + p('l', 'M7 1.5Q25 5 25 16L22.5 16Q22 7 7.3 3.2Z')
    + p('g', 'M3 14.7L24 14.7L24 17.3L3 17.3Z', 2) + p('w', 'M22.5 10.5L31 16L22.5 21.5L24.5 16Z', 2.2) + p('m', 'M24.5 16L31 16L22.5 21.5Z')
    + p('l', 'M1 11.5L5 11.5L8 16L5 20.5L1 20.5L3.5 16Z', 1.8),
  // A living flame.
  mage: p('s', 'M16 31Q4 30 4 19Q4 12 9 7Q9 12 12 13Q11 6 18 1Q18 8 23 12Q25 10 24.5 7Q29 13 28 20Q27 30 16 31Z', 2.4)
    + p('c', 'M15 30Q5.5 29 5.5 19.5Q5.5 14 8.5 10.5Q10 15 13.5 15.5Q12.5 9 17 4.5Q18 11 22.5 15Q25 18 24 22Q22 30 15 30Z')
    + p('l', 'M15.5 29Q9 28 9 21.5Q9 18.5 11 16.5Q12 19 14.5 19Q14.5 14 17 11Q18 16 20.5 19Q22 28 15.5 29Z')
    + p('w', 'M15.5 28.5Q11.5 27.5 12 23.5Q14.5 24 16 18.5Q19.5 23 19 25.5Q18.5 28.5 15.5 28.5Z'),
  // A shield with the cross on it.
  paladin: p('y', 'M2.5 2.5L29.5 2.5L29.5 14Q28.5 25 16 31Q3.5 25 2.5 14Z', 2.4) + p('g', 'M2.5 2.5L29.5 2.5L27 5L5 5L5 14Q6 23.5 16 28.5L16 31Q3.5 25 2.5 14Z')
    + p('s', 'M5.5 5.5L26.5 5.5L26.5 14Q25.5 23 16 28Q6.5 23 5.5 14Z') + p('c', 'M5.5 5.5L16 5.5L16 28Q6.5 23 5.5 14Z')
    + p('w', 'M13.4 6.5L18.6 6.5L18.6 11.5L24.5 11.5L24.5 16.5L18.6 16.5L18.6 25L16 26.5L13.4 25L13.4 16.5L7.5 16.5L7.5 11.5L13.4 11.5Z', 1.6)
    + p('m', 'M16 6.5L18.6 6.5L18.6 11.5L24.5 11.5L24.5 16.5L18.6 16.5L18.6 25L16 26.5Z'),
  // A hood with eyes in it.
  rogue: p('s', 'M16 1Q27 5 26 18Q31 22 31 31L1 31Q1 22 6 18Q5 5 16 1Z', 2.4) + p('c', 'M16 1Q12 5 11 9Q7 14 9 20Q5 24 5 31L1 31Q1 22 6 18Q5 5 16 1Z')
    + p('l', 'M16 1Q9 4 7.5 11Q7 6 16 1Z') + p('d', 'M16 6Q23 9 22.5 17Q21.5 24 16 26Q10.5 24 9.5 17Q9 9 16 6Z', 1.2)
    + p('w', 'M10.8 14L15 16.2L14.5 18.2Q11.5 18 10.8 14Z') + p('w', 'M21.2 14L17 16.2L17.5 18.2Q20.5 18 21.2 14Z')
    + p('g', 'M16 25L18.6 28L16 31L13.4 28Z', 1.6),
};
const STAR = p('c', 'M16 1.5L19.5 12.5L30.5 16L19.5 19.5L16 30.5L12.5 19.5L1.5 16L12.5 12.5Z', 2.4) + p('l', 'M16 1.5L16 16L12.5 12.5ZM30.5 16L16 16L19.5 12.5ZM16 30.5L16 16L19.5 19.5ZM1.5 16L16 16L12.5 19.5Z');

/** The crest as SVG text; an unsworn hunter's (or an unknown class's) is a plain compass star. */
export const classCrestSvg = (classId) => `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">${Object.keys(ART).includes(classId) ? ART[classId] : STAR}</svg>`;

/** The crest in an element of its own, ready to place. */
export function classCrest(classId, cls = 'cs-crest') {
  const n = document.createElement('span');
  n.className = cls;
  n.innerHTML = classCrestSvg(classId);
  return n;
}
