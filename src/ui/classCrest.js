/**
 * Class crests: a pixel mark for each class, so a Ranger and a Rogue are told apart at a glance instead of by the
 * letter R. Drawn as vector squares, sharp at any size.
 */

/** One letter a tone, taken from the class colour where it can be. */
const TONES = {
  w: '#ffffff', // steel, light
  l: 'color-mix(in srgb, var(--c, #aeb6c8) 35%, #ffffff)',
  c: 'color-mix(in srgb, var(--c, #aeb6c8) 82%, #ffffff)',
  m: '#b4bccb', // steel, shade
  g: '#f2c65a', // brass
  b: '#a8713c', // wood and leather
  d: '#15101c', // dark
};

const ART = {
  // Crossed swords.
  warrior: [
    'ww............ww',
    'wmw..........wmw',
    '.wmw........wmw.',
    '..wmw......wmw..',
    '...wmw....wmw...',
    '....wmw..wmw....',
    '.....wmwwmw.....',
    '......wmmw......',
    '......wmmw......',
    '.g...wmwwmw...g.',
    '.gg.wmw..wmw.gg.',
    '..gggw....wggg..',
    '...gg......gg...',
    '..bbgg....ggbb..',
    '.bb..g....g..bb.',
    'gg............gg',
  ],
  // A drawn bow, arrow on the string.
  ranger: [
    '................',
    '....ccc.........',
    '....wccc........',
    '....w..ccc......',
    '....w....cc.....',
    '....w.....cc....',
    '...w......cc.w..',
    'c.cw.......c.ww.',
    '.ccggggggggggwww',
    'c.cw.......c.ww.',
    '...w......cc.w..',
    '....w.....cc....',
    '....w....cc.....',
    '....w..ccc......',
    '....wccc........',
    '....ccc.........',
  ],
  // A living flame.
  mage: [
    '........c.......',
    '.......cc.......',
    '.......ccc......',
    '..c...cclcc.....',
    '..cc.ccllcc..c..',
    '...c.cclllcc.cc.',
    '..cccclllllcccc.',
    '..cclllwllllccc.',
    '.ccllwwwwlllccc.',
    '.cclwwwwwwllcc..',
    '.cclwwwwwwllcc..',
    '.cclwwwwwwllcc..',
    '..cclwwwwllcc...',
    '...ccllllccc....',
    '....cccccc......',
    '................',
  ],
  // A shield with the cross on it.
  paladin: [
    '.gggggggggggggg.',
    '.gccccwwwwccccg.',
    '.gccccwwwwccccg.',
    '.gccccwwwwccccg.',
    '.gwwwwwwwwwwwwg.',
    '.gwwwwwwwwwwwwg.',
    '.gwwwwwwwwwwwwg.',
    '.gccccwwwwccccg.',
    '.gccccwwwwccccg.',
    '..gcccwwwwcccg..',
    '..gcccwwwwcccg..',
    '...gccwwwwccg...',
    '....gcwwwwcg....',
    '.....gwwwwg.....',
    '......gwwg......',
    '.......gg.......',
  ],
  // A hood with eyes in it.
  rogue: [
    '......cccc......',
    '....cccccccc....',
    '...cccllllccc...',
    '..cclddddddlcc..',
    '..ccddddddddcc..',
    '.ccdddddddddccc.',
    '.ccdwwddddwwdcc.',
    '.ccddwwddwwddcc.',
    '.ccddddddddddcc.',
    '.cccddddddddccc.',
    '..cclddddddlcc..',
    '..ccclddddlccc..',
    '...ccclllccc....',
    '..cccccgcccccc..',
    '.ccccccggcccccc.',
    'cccccccggccccccc',
  ],
};

/** The crest as SVG text; an unsworn hunter's (or an unknown class's) is a plain compass star. */
export function classCrestSvg(classId) {
  const art = ART[classId];
  const runs = {};
  (art || []).forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const tone = row[x];
      let n = 1;
      while (row[x + n] === tone) n++;
      if (TONES[tone]) (runs[tone] ||= []).push(`M${x} ${y}h${n}v1h-${n}z`);
      x += n;
    }
  });
  const body = art
    ? Object.entries(runs).map(([tone, d]) => `<path style="fill:${TONES[tone]}" d="${d.join('')}"/>`).join('')
    : `<path style="fill:${TONES.l}" d="M8 1l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>`;
  return `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true" focusable="false">${body}</svg>`;
}

/** The crest in an element of its own, ready to place. */
export function classCrest(classId, cls = 'cs-crest') {
  const n = document.createElement('span');
  n.className = cls;
  n.innerHTML = classCrestSvg(classId);
  return n;
}
