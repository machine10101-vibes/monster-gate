import { relicById } from '../data/instanceRelics.js';
import { onGraphicsRestored } from '../engine/graphicsLoss.js';
import { buildRelicModel } from '../entities/relicModels.js';
import { LEGEND_SWORDS } from '../data/legendSwords.js';
import { COURT_DELVE_ICONS } from './iconsCourtDelve.js';
import { PIT_SPHINX_ICONS } from './iconsPitSphinx.js';
import { GREAT_ICONS } from './iconsGreat.js';
import { GRAND_ICONS } from './iconsGrand.js';
import { THRONE_ICONS } from './iconsThrone.js';

const PAL = {
  k: '#15120f', w: '#ffffff', l: '#e4e8ef', g: '#a4a9b4', G: '#646973', d: '#3a3e48',
  b: '#9a6334', B: '#5f3b1e', y: '#f4c542', Y: '#b88a1e', r: '#ff4d6a', R: '#b8203a',
  o: '#ff8f1f', O: '#c9570a', e: '#52d06a', E: '#2a8f48', c: '#6fd6ff', C: '#2f8fc0',
  p: '#c27bff', P: '#7a45c8', s: '#9aa0a8', S: '#6c727c', t: '#f2dfb0', h: '#ffe9a0',
  v: '#8a7ad0', V: '#4b3f8c', m: '#b25cff', n: '#2b2450', q: '#f0c8ff',
  i: '#dff4ff', I: '#8fd0ff', j: '#4f8fc8', J: '#2d5a8c', u: '#f6fbff', f: '#b4d0e6', F: '#7fa6c8',
  U: '#f08a22', a: '#c9b27a', A: '#7d8438', x: '#555c26', X: '#efe4c8', z: '#2c3a66', Z: '#1b2444',
  1: '#2e5f5a', 2: '#1a3936', 3: '#e0623a',
  D: '#4cf08a', K: '#a82424', M: '#6a1616', Q: '#8c6c52', W: '#5a3d28', N: '#d2a22c', H: '#ffd95a', L: '#c6ccd6', T: '#8d939c',
};

function make(rows) {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d');
  const grid = Array.from({ length: 16 }, () => Array(16).fill(null));
  rows.forEach((row, y) => {
    for (let x = 0; x < 16; x++) {
      const ch = row[x];
      if (ch && ch !== '.') grid[y][x] = PAL[ch];
    }
  });
  const colored = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && grid[y][x];
  const out = grid.map((r) => r.slice());
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      if (!grid[y][x] && (colored(x - 1, y) || colored(x + 1, y) || colored(x, y - 1) || colored(x, y + 1))) out[y][x] = PAL.k;
    }
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      if (out[y][x]) {
        ctx.fillStyle = out[y][x];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  return c;
}

const ART = {
  blade: [
    '................',
    '..............ll',
    '.............lgl',
    '............lggd',
    '...........lggd.',
    '..........lggd..',
    '.........lggd...',
    '........lggd....',
    '..y.....ggd.....',
    '..yy...lgd......',
    '...yyylgd.......',
    '....yyyd........',
    '...bbyy.........',
    '..bbb.yy........',
    '.yb.............',
    '.y..............',
  ],
  axe: [
    '................',
    '.........lll....',
    '........lgggl...',
    '.......lggggg...',
    '......bglggggd..',
    '.....bbglgggd...',
    '....bb.gggdd....',
    '...bb...ddd.....',
    '..bb............',
    '.bb.............',
    '.bb.............',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  pick: [
    '................',
    '..sssllllss.....',
    '.slgggggggls....',
    'sg.....bbggls...',
    's.....bb..sgs...',
    '.....bb....ss...',
    '....bb..........',
    '...bb...........',
    '..bb............',
    '.bb.............',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  hammer: [
    '................',
    '....sssssss.....',
    '....slllllgS....',
    '....slgggggS....',
    '....sggggddS....',
    '.....SSSSSS.....',
    '......bb........',
    '.....bb.........',
    '....bb..........',
    '...bb...........',
    '..bb............',
    '.bb.............',
    '................',
    '................',
    '................',
    '................',
  ],
  bow: [
    '................',
    '.......bb.......',
    '.......bbb......',
    '......b..bt.....',
    '.....b....bt....',
    '.....b.....bt...',
    '.....b.....bt...',
    '.....b.....t....',
    '.....b.....bt...',
    '.....b....bt....',
    '......b..bt.....',
    '.......bbb......',
    '.......bb.......',
    '................',
    '................',
    '................',
  ],
  stone: [
    '................',
    '................',
    '..sssssssssss...',
    '.slllllllllgsS..',
    '.slggggggggggS..',
    '.slgdgggggdggS..',
    '.sgggggggggggS..',
    '.sggggdgggggdS..',
    '.sgdgggggggggS..',
    '.sgggggggdgggS..',
    '.sggggggggggdS..',
    '..SSSSSSSSSSS...',
    '................',
    '................',
    '................',
    '................',
  ],
  potion: [
    '................',
    '.......BB.......',
    '......BbbB......',
    '......bbbb......',
    '.....LlllLL.....',
    '......atta......',
    '......ufFI......',
    '.....uffffI.....',
    '....uwrrrrRI....',
    '...iwrrrwrrRI...',
    '...iwrrrrrrRI...',
    '...irrrrrrRRI...',
    '...IrrrrrRRKI...',
    '....IRRRRKKI....',
    '.....IIIIII.....',
    '................',
  ],
  manapotion: [
    '.......BB.......',
    '......jBBj......',
    '......jjjj......',
    '.....LlllLL.....',
    '......ufFI......',
    '......ufFI......',
    '.....iwccCI.....',
    '.....iwccCI.....',
    '....iwcccccI....',
    '....iwccwcCI....',
    '...iwcccccCCI...',
    '...iwcccccCCI...',
    '...IccccccCJI...',
    '....ICCCCJJI....',
    '.....IIIIII.....',
    '................',
  ],
  torch: [
    '................',
    '.......y........',
    '......yoy.......',
    '.....yohoy......',
    '.....yoooy......',
    '......ooo.......',
    '......ddd.......',
    '......bBb.......',
    '......bBb.......',
    '......bBb.......',
    '......bBb.......',
    '......bBb.......',
    '......bBb.......',
    '................',
    '................',
    '................',
  ],
  empty: Array(16).fill('................'),

  map: [
    '................',
    '..tttttttttttt..',
    '.tGtGGtggtgeett.',
    '.tGGtgggtgeeett.',
    '.tgGggtgggeeett.',
    '.ttgggggtgeeett.',
    '.tgggcctggeeett.',
    '.tggccccggeeett.',
    '.tgggcctgggeett.',
    '.ttgggggggggett.',
    '.tggggtggggett..',
    '..tttttttttttt..',
    '................',
    '................',
    '................',
    '................',
  ],
  rot: [
    '................',
    '....gggggg......',
    '...gl....lg.....',
    '..gl......lg....',
    '..g........g..w.',
    '..g.......wwww..',
    '..gl.......ww...',
    '...gl...........',
    '....gl......lg..',
    '.....gl....lg...',
    '......ggllgg....',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  dots: [
    '................',
    '................',
    '................',
    '...ll.ll.ll.....',
    '...ll.ll.ll.....',
    '................',
    '...ll.ll.ll.....',
    '...ll.ll.ll.....',
    '................',
    '...ll.ll.ll.....',
    '...ll.ll.ll.....',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  gear: [
    '................',
    '......ll........',
    '....lllllll.....',
    '...llgggggll....',
    '..lggg..gggl....',
    '..lggg..gggl....',
    '..lggg..gggl....',
    '..llgggggggl....',
    '...lllgggll.....',
    '....ll.GG.ll....',
    '....l..GG..l....',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  bag: [
    '................',
    '......bbbb......',
    '.....bB..Bb.....',
    '....bbbbbbbb....',
    '...bbbbbbbbbb...',
    '..bbbbbyybbbbb..',
    '..bbbbbyybbbbb..',
    '..bbbbbbbbbbbb..',
    '..bbbbbbbbbbbb..',
    '..BBbbbbbbbbBB..',
    '...BBBBBBBBBB...',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  quest: [
    '................',
    '..ttttttttt.....',
    '.tt.......tt....',
    '.t.bbbbbb..t....',
    '.t.........t....',
    '.t.bbbbbbb.t....',
    '.t.........t....',
    '.t.bbbbb...t....',
    '.t.........t....',
    '.tt.......tt....',
    '..tttttttt......',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  friends: [
    '................',
    '....ll..........',
    '...lttl.........',
    '...lttl....ll...',
    '...lbbl...lttl..',
    '....bb....lttl..',
    '...bbbb...lbbl..',
    '..bbbbbb...bb...',
    '..bbbbbb..bbbb..',
    '..b....b.bbbbbb.',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  cog: [
    '................',
    '.......ll.......',
    '...l..llll..l...',
    '..lllllllllll...',
    '...llggggggll...',
    '..llgg....ggll..',
    '.llggg....gggll.',
    '..llgg....ggll..',
    '...llggggggll...',
    '..lllllllllll...',
    '...l..llll..l...',
    '.......ll.......',
    '................',
    '................',
    '................',
    '................',
  ],
  sun: [
    '................',
    '.......y........',
    '..y....y....y...',
    '...y..yyy..y....',
    '....yyyyyyy.....',
    '.yy.yyhyyyy.yy..',
    '....yyyyyyy.....',
    '...y..yyy..y....',
    '..y....y....y...',
    '.......y........',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  moon: [
    '................',
    '.....lll........',
    '....ll..........',
    '...ll...........',
    '...l............',
    '...l............',
    '...ll.......l...',
    '....ll....ll....',
    '.....llllll.....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  fs: [
    '................',
    '..ll.......ll...',
    '..l.........l...',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '..l.........l...',
    '..ll.......ll...',
    '................',
    '................',
    '................',
    '................',
  ],
  snd: [
    '................',
    '.....l..........',
    '....ll....l.....',
    '..llll.....l....',
    '..llll..l..l....',
    '..llll..l..l....',
    '..llll..l..l....',
    '..llll.....l....',
    '....ll....l.....',
    '.....l..........',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  shield: [
    '................',
    '...llllllllll...',
    '...lggggggggl...',
    '...lgggyygggl...',
    '...lgggyygggl...',
    '...lgyyyyyygl...',
    '...lgggyygggl...',
    '....lgggyggl....',
    '.....lggggl.....',
    '......lggl......',
    '.......ll.......',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  dash: [
    '................',
    '................',
    '.....ll...ll....',
    '......ll...ll...',
    '.......ll...ll..',
    '..llllllll...ll.',
    '..llllllll...ll.',
    '.......ll...ll..',
    '......ll...ll...',
    '.....ll...ll....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  bolt: [
    '................',
    '.....cc.........',
    '...cccwcc.......',
    '..ccwwwwcc......',
    '.cccwwwwwcc.....',
    '..ccwwwwcc......',
    '...cccwcc.......',
    '.....cc.........',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  fury: [
    '................',
    '......o.........',
    '.....oo.........',
    '....ooyo........',
    '...ooyyoo.o.....',
    '...ooyyyoo......',
    '..ooyyhyyoo.....',
    '..ooyhhhyoo.....',
    '..ooyyhyyoo.....',
    '...ooyyyoo......',
    '....oooooo......',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  tome: [
    '................',
    '................',
    '..kkkkkkkkkk....',
    '..kyyyyyyyyyk...',
    '..kywwwwwwyyk...',
    '..kywwwwwwyyk...',
    '..kywwwwwwyyk...',
    '..kywwwmwwwyk...',
    '..kywwwwwwyyk...',
    '..kywwwwwwyyk...',
    '..kyyyyyyyyyk...',
    '..kkkkkkkkkkk...',
    '....bbbbbbb.....',
    '................',
    '................',
    '................',
  ],
  talk: [
    '................',
    '..wwwwwwwwwwww..',
    '.wwllllllllllww.',
    '.wll.l.l.l.llww.',
    '.wllllllllllllw.',
    '.wwllllllllllww.',
    '..wwwwwwlwwwww..',
    '.......wl.......',
    '........w.......',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  horseshoe: [
    '................',
    '.....SSSSSS.....',
    '....SssssssS....',
    '...SskssssksS...',
    '..SsssllllsssS..',
    '.Ssssl....lsssS.',
    '.Sskl......lksS.',
    '.Sssl......lssS.',
    '.Sssl......lssS.',
    '.Sssl......lssS.',
    '.Sksl......lskS.',
    '.Sssl......lssS.',
    '.Sssl......lssS.',
    '.Sksl......lskS.',
    '.Sssl......lssS.',
    '................',
  ],
};

const recolor = (rows, map) => rows.map((r) => [...r].map((ch) => map[ch] || ch).join(''));

ART.book = [
  '................',
  '..EEEEEEEEEEE...',
  '.EeeeeeeeeeeEk..',
  '.EeyyeeeeeeeEk..',
  '.EeyyyeeeeeeEk..',
  '.EeeyyyeeeeeEk..',
  '.EeeeyeeeeeeEk..',
  '.EeeeeeeeeeeEk..',
  '.EttttttttteEk..',
  '.EtttttttttEEk..',
  '.EttttttttEEk...',
  '..EEEEEEEEE.....',
  '................',
  '................',
  '................',
  '................',
];
ART.budgeblade = recolor(ART.blade, { l: 'h', g: 't', d: 'Y', y: 'e', b: 'E' });
ART.orcblade = recolor(ART.blade, { l: 's', g: 'S', d: 'k', y: 't', b: 'B' });
ART.demonsword = recolor(ART.blade, { l: 'G', g: 'd', d: 'k', y: 'R', b: 'B' });
ART.holyhammer = recolor(ART.hammer, { s: 'y', S: 'Y', l: 'g', g: 'G', d: 'c' });
ART.budgebow = recolor(ART.bow, { b: 't', t: 'h' });
ART.budgemaul = [
  '................',
  '..t.........t...',
  '..tt.eeeee.tt...',
  '...teeEeeEet....',
  '....eEeeEeEe....',
  '....eeEeeEee....',
  '.....EEEEEE.....',
  '......bb........',
  '.....bb..h......',
  '....bb..........',
  '...bb...........',
  '..bb............',
  '.bb.............',
  '................',
  '................',
  '................',
];
ART.darkbow = recolor(ART.bow, { b: 'V', t: 'l', h: 'q' });
ART.darkscythe = [
  '................',
  '....lllll.......',
  '..llgGGGGgl.....',
  '.lgG....GGgl....',
  '.lG.......lgl...',
  '.l.........Vl...',
  '.....m...V.l....',
  '..........Vn....',
  '.........Vn.....',
  '........Vn......',
  '.......Vn.......',
  '......Vn........',
  '.....Vn.........',
  '....vn..........',
  '...nn...........',
  '................',
];
ART.darkstaff = [
  '..l..........l..',
  '..lg........gl..',
  '..lgg..qq..ggl..',
  '...lgqmmmmqgl...',
  '....gmmqqmmg....',
  '....gmmqqmmg....',
  '.....qmmmmq.....',
  '......vVVv......',
  '.......Vn.......',
  '......Vn........',
  '.....Vn.........',
  '....Vn..........',
  '...Vn...........',
  '..vn............',
  '.nn.............',
  '................',
];

ART.dual = [
  '................',
  '...........ll...',
  '..........lgl...',
  '.........lggd...',
  '........lggd....',
  '...ll..lggd.....',
  '..lgl.lggd......',
  '.lggdlggd.......',
  'lggd.ggd........',
  'ggd.lgd.........',
  'gd.lgd..........',
  'd.yy............',
  '..yy............',
  '.bb.............',
  'bb..............',
  '................',
];
ART.crossbow = [
  '................',
  '......ll........',
  '.....l..l.......',
  '....l....l......',
  '...l..bb..l.....',
  '..l...bb...l....',
  '.l....bb....l...',
  'llllllbbllllll..',
  '......bb........',
  '......bb........',
  '......bb........',
  '......yy........',
  '......yy........',
  '................',
  '................',
  '................',
];
ART.wand = [
  '................',
  '.............cc.',
  '............chc.',
  '...........ccc..',
  '..........b.....',
  '.........b......',
  '........b.......',
  '.......b........',
  '......b.........',
  '.....b..........',
  '....b...........',
  '...y............',
  '..y.............',
  '................',
  '................',
  '................',
];
ART.warp = [
  '................',
  '..bbbbbbbbbb....',
  '.bwwwwwwwwwwb...',
  '.bwcccwwcccwb...',
  '.bwccwwwwccwb...',
  '.bwcwwwwwwcwb...',
  '.bwwcccwwwcwb...',
  '.bwwwwcccwcwb...',
  '.bwwwwwwcccwb...',
  '.bbbbbbbbbbbb...',
  '..iiiiiiiiii....',
  '................',
  '................',
  '................',
  '................',
  '................',
];
ART.tome = [
  '................',
  '..bbbbbbbbbb....',
  '.bttttttttttb...',
  '.btbbbbbbbbtb...',
  '.bttttttttttb...',
  '.btbbbbbbbbtb...',
  '.bttttttttttb...',
  '.btbbbbbbbbtb...',
  '.bttttttttttb...',
  '.bbbbbbbbbbbb...',
  '..yyyyyyyyyy....',
  '................',
  '................',
  '................',
  '................',
  '................',
];

const cache = {};
// The browser wipes these pictures when it loses its graphics for a moment: make them again when asked.
onGraphicsRestored(() => {
  for (const name of Object.keys(cache)) delete cache[name];
}, 0);

function draw(fn) {
  const g = Array.from({ length: 16 }, () => Array(16).fill('.'));
  const p = (x, y, c) => {
    if (x >= 0 && y >= 0 && x < 16 && y < 16) g[y][x] = c;
  };
  const line = (x0, y0, x1, y1, c) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) p(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
  };
  fn(p, line);
  return g.map((r) => r.join(''));
}

const greatsword = (body, edge, guard, wood) =>
  draw((p, line) => {
    line(5, 10, 14, 1, body);
    line(6, 10, 15, 1, edge);
    line(5, 9, 13, 1, body);
    line(2, 9, 6, 13, guard);
    line(3, 9, 7, 13, guard);
    line(3, 12, 1, 14, wood);
    p(0, 15, guard);
  });

const spear = (body, edge, guard, wood, barb) =>
  draw((p, line) => {
    line(1, 14, 10, 5, wood);
    line(2, 14, 11, 5, wood);
    line(9, 6, 11, 4, guard);
    line(10, 6, 12, 4, guard);
    line(11, 4, 14, 1, body);
    line(12, 4, 15, 1, edge);
    line(11, 3, 13, 1, body);
    if (barb) {
      p(9, 3, barb);
      p(8, 4, barb);
      p(13, 7, barb);
      p(12, 8, barb);
    }
  });

const shortbow = (limb, grip, string, shaft, tip) =>
  draw((p, line) => {
    for (let y = 2; y <= 13; y++) {
      const u = (y - 7.5) / 5.5;
      const x = Math.round(3 + u * u * 4.5);
      p(x, y, Math.abs(y - 7.5) < 1.6 ? grip : limb);
    }
    line(7, 2, 7, 13, string);
    line(3, 8, 14, 8, shaft);
    p(15, 8, tip);
    p(14, 7, tip);
    p(14, 9, tip);
  });

ART.budgegreatsword = greatsword('t', 'h', 'y', 'e');
ART.darkgreatsword = greatsword('g', 'q', 'v', 'V');
ART.darksword = recolor(ART.blade, { l: 'q', g: 'v', d: 'V', y: 'm', b: 'n' });
ART.budgedual = recolor(ART.dual, { l: 'h', g: 't', d: 'Y', y: 'e', b: 'E' });
ART.darkdual = recolor(ART.dual, { l: 'q', g: 'v', d: 'V', y: 'm', b: 'n' });
ART.darkhammer = recolor(ART.budgemaul, { t: 'm', e: 'v', E: 'V', b: 'n', h: 'q' });
ART.budgespear = spear('t', 'h', 'y', 'B', 'h');
ART.darkspear = spear('l', 'q', 'v', 'n', 'm');
ART.budgestaff = recolor(ART.darkstaff, { l: 'h', g: 't', q: 'y', m: 'o', v: 'e', V: 'E', n: 'B' });
ART.budgewand = recolor(ART.wand, { c: 'o', h: 'y', b: 'e', y: 'Y' });
ART.darkwand = recolor(ART.wand, { c: 'm', h: 'q', b: 'V', y: 'v' });
ART.budgeshortbow = shortbow('t', 'e', 'w', 'B', 'h');
ART.darkshortbow = shortbow('v', 'n', 'm', 'V', 'q');
ART.budgecrossbow = recolor(ART.crossbow, { l: 'h', b: 'E', y: 'y' });
ART.darkcrossbow = recolor(ART.crossbow, { l: 'q', b: 'V', y: 'm' });
const LAVA_ICON = { q: 'h', v: 'o', V: 'O', m: 'U', n: 'd', l: 'h', g: 'o', G: 'O', y: 'U', b: 'd', e: 'o', E: 'O', t: 'h' };
ART.volcsword = recolor(ART.darksword, LAVA_ICON);
ART.volcgreatsword = recolor(ART.darkgreatsword, LAVA_ICON);
ART.volcdual = recolor(ART.darkdual, LAVA_ICON);
ART.volchammer = recolor(ART.darkhammer, LAVA_ICON);
ART.volcspear = recolor(ART.darkspear, LAVA_ICON);
ART.volcscythe = recolor(ART.darkscythe, LAVA_ICON);
ART.volcstaff = recolor(ART.darkstaff, LAVA_ICON);
ART.volcwand = recolor(ART.darkwand, LAVA_ICON);
ART.volcshortbow = recolor(ART.darkshortbow, LAVA_ICON);
ART.volcbow = recolor(ART.darkbow, LAVA_ICON);
ART.volccrossbow = recolor(ART.darkcrossbow, LAVA_ICON);
// Grandiose: teal tide scale, silver, nacre and coral.
const TIDE_ICON = { q: 'i', v: 'c', V: 'C', m: 'I', n: 'J', l: 'L', g: 'c', G: 'C', y: 'r', b: 'z', e: 'c', E: 'C', t: 'X', h: 'X', o: 'c', O: 'C' };
ART.grandsword = recolor(ART.darksword, TIDE_ICON);
ART.grandgreatsword = recolor(ART.darkgreatsword, TIDE_ICON);
ART.granddual = recolor(ART.darkdual, TIDE_ICON);
ART.grandhammer = recolor(ART.darkhammer, TIDE_ICON);
ART.grandspear = recolor(ART.darkspear, TIDE_ICON);
ART.grandscythe = recolor(ART.darkscythe, TIDE_ICON);
ART.grandstaff = recolor(ART.darkstaff, TIDE_ICON);
ART.grandwand = recolor(ART.darkwand, TIDE_ICON);
ART.grandshortbow = recolor(ART.darkshortbow, TIDE_ICON);
ART.grandbow = recolor(ART.darkbow, TIDE_ICON);
ART.grandcrossbow = recolor(ART.darkcrossbow, TIDE_ICON);
ART.grandiosestaff = recolor(ART.darkstaff, { ...TIDE_ICON, m: 'w', v: 'i', V: 'c' });
// Varkarn: maroon chitin, old gold, ivory tusk and amber crystal.
const VARK_ICON = { q: 'X', v: 'K', V: 'M', m: 'U', n: 'M', l: 'X', g: 'K', G: 'M', y: 'N', b: 'N', e: 'K', E: 'M', t: 'X', h: 'X', o: 'U', O: 'O' };
ART.varksword = recolor(ART.darksword, VARK_ICON);
ART.varkgreatsword = recolor(ART.darkgreatsword, VARK_ICON);
ART.varkdual = recolor(ART.darkdual, VARK_ICON);
ART.varkhammer = recolor(ART.darkhammer, VARK_ICON);
ART.varkarnhammer = recolor(ART.darkhammer, { ...VARK_ICON, m: 'O', n: 'O' });
ART.varkspear = recolor(ART.darkspear, VARK_ICON);
ART.varkscythe = recolor(ART.darkscythe, VARK_ICON);
ART.varkstaff = recolor(ART.darkstaff, VARK_ICON);
ART.varkwand = recolor(ART.darkwand, VARK_ICON);
ART.varkshortbow = recolor(ART.darkshortbow, VARK_ICON);
ART.varkbow = recolor(ART.darkbow, VARK_ICON);
ART.varkcrossbow = recolor(ART.darkcrossbow, VARK_ICON);
// Morrowgaunt: old bone and antler, peat-black hide, barrow bronze and grave-green fire.
const MORROW_ICON = { q: 'X', l: 'X', t: 'X', g: 'a', G: 'Q', v: 'd', V: 'k', n: 'k', m: 'D', h: 'D', o: 'D', e: 'D', E: 'E', O: 'E', y: 'Y', b: 'B' };
ART.morrowsword = recolor(ART.darksword, MORROW_ICON);
ART.morrowgreatsword = recolor(ART.darkgreatsword, MORROW_ICON);
ART.morrowdual = recolor(ART.darkdual, MORROW_ICON);
ART.morrowhammer = recolor(ART.darkhammer, MORROW_ICON);
ART.morrowspear = recolor(ART.darkspear, MORROW_ICON);
ART.morrowscythe = recolor(ART.darkscythe, MORROW_ICON);
ART.morrowstaff = recolor(ART.darkstaff, MORROW_ICON);
ART.morrowwand = recolor(ART.darkwand, MORROW_ICON);
ART.morrowshortbow = recolor(ART.darkshortbow, MORROW_ICON);
ART.morrowbow = recolor(ART.darkbow, MORROW_ICON);
ART.morrowcrossbow = recolor(ART.darkcrossbow, MORROW_ICON);
ART.morrowgauntscythe = recolor(ART.darkscythe, { ...MORROW_ICON, l: 'D', q: 'w', m: 'w' });
// Bellwarden: coral-red claw, bone-white edges, verdigris bronze and sea-green window light.
const BELL_ICON = { q: 'X', v: 'K', V: 'M', m: 'c', n: 'M', l: 'X', g: 'E', G: 'E', y: 'e', b: 'A', e: 'c', E: 'C', t: 'X', h: 'X', o: 'c', O: 'C' };
ART.bellsword = recolor(ART.darksword, BELL_ICON);
ART.bellgreatsword = recolor(ART.darkgreatsword, BELL_ICON);
ART.belldual = recolor(ART.darkdual, BELL_ICON);
ART.bellhammer = recolor(ART.darkhammer, BELL_ICON);
ART.bellspear = recolor(ART.darkspear, BELL_ICON);
ART.bellscythe = recolor(ART.darkscythe, BELL_ICON);
ART.bellstaff = recolor(ART.darkstaff, BELL_ICON);
ART.bellwand = recolor(ART.darkwand, BELL_ICON);
ART.bellshortbow = recolor(ART.darkshortbow, BELL_ICON);
ART.bellbow = recolor(ART.darkbow, BELL_ICON);
ART.bellcrossbow = recolor(ART.darkcrossbow, BELL_ICON);
ART.bellwardenclaw = recolor(ART.darkgreatsword, { ...BELL_ICON, l: 'X', g: 'K', G: 'M' });
// Knell of Bellwarden: a verdigris bell with sea-green light in its mouth, on a chain of bronze and sea glass.
ART.bellwardenknell = [
  '...N.c..c.N.....',
  '..N..........N..',
  '.c............c.',
  '.N............N.',
  '..N....NN....N..',
  '...N..N..N..N...',
  '......EeeE......',
  '.....EeeeeE.....',
  '.....EeXeeE.....',
  '....EeeeeeeE....',
  '....EeeeeeXE....',
  '...EEeeeeeeEE...',
  '...NNNNNNNNNN...',
  '.....cCwwCc.....',
  '.......cc.......',
  '................',
];
// Velthra: blackthorn edged in rose red, elm bark, moss and glowing amber sap.
const VELTH_ICON = { q: 'h', l: 'r', g: 'd', G: 'k', v: 'Q', V: 'W', m: 'U', n: 'W', y: 'R', b: 'Q', e: 'e', E: 'E', t: 'e', h: 'h', o: 'r', O: 'R' };
ART.velthsword = recolor(ART.darksword, VELTH_ICON);
ART.velthgreatsword = recolor(ART.darkgreatsword, VELTH_ICON);
ART.velthdual = recolor(ART.darkdual, VELTH_ICON);
ART.velthhammer = recolor(ART.darkhammer, VELTH_ICON);
ART.velthspear = recolor(ART.darkspear, VELTH_ICON);
ART.velthscythe = recolor(ART.darkscythe, VELTH_ICON);
ART.velthstaff = recolor(ART.darkstaff, VELTH_ICON);
ART.velthwand = recolor(ART.darkwand, VELTH_ICON);
ART.velthshortbow = recolor(ART.darkshortbow, VELTH_ICON);
ART.velthbow = recolor(ART.darkbow, VELTH_ICON);
ART.velthcrossbow = recolor(ART.darkcrossbow, VELTH_ICON);
// The Briar Queen's own scythe: a great hooked blackthorn blade, red along the edge, on a briar haft with a rose.
ART.velthrascythe = [
  '................',
  '...rrrrr........',
  '.rRkkkkkRr......',
  'rRkd....kkRr....',
  'rk.......dkr....',
  'r.........Qrr...',
  '.........RQW....',
  '........QW......',
  '.......QW.......',
  '......QWe.......',
  '.....QW.........',
  '....QWE.........',
  '...QW...........',
  '..QW............',
  '.WW.............',
  '................',
];
// Bloom of the Briar Queen: a crimson rose round a bead of sap, cupped in thorns on a briar chain.
ART.velthrabloom = [
  '...W.d..d.W.....',
  '..W..........W..',
  '.W............W.',
  '.d............d.',
  '..W..........W..',
  '...W..eEEe..W...',
  '....WkeEEekW....',
  '....kRrrrrRk....',
  '...RrRUhhURrR...',
  '..rRrUhwwhUrRr..',
  '..rRrUhwwhUrRr..',
  '...RrRUhhURrR...',
  '....kRrrrrRk....',
  '.....kdRRdk.....',
  '.......kk.......',
  '................',
];
// Skyrend: talon gold, slate pinions barred in white, copper quills and blue-white lightning.
const SKYR_ICON = { q: 'H', l: 'y', g: 'N', G: 'Y', v: 'j', V: 'J', m: 'c', n: 'z', y: 'U', b: 'z', e: 'c', E: 'C', t: 'u', h: 'H', o: 'U', O: 'O' };
ART.skyrsword = recolor(ART.darksword, SKYR_ICON);
ART.skyrgreatsword = recolor(ART.darkgreatsword, SKYR_ICON);
ART.skyrdual = recolor(ART.darkdual, SKYR_ICON);
ART.skyrhammer = recolor(ART.darkhammer, SKYR_ICON);
ART.skyrspear = recolor(ART.darkspear, SKYR_ICON);
ART.skyrscythe = recolor(ART.darkscythe, SKYR_ICON);
ART.skyrstaff = recolor(ART.darkstaff, SKYR_ICON);
ART.skyrwand = recolor(ART.darkwand, SKYR_ICON);
ART.skyrshortbow = recolor(ART.darkshortbow, SKYR_ICON);
ART.skyrbow = recolor(ART.darkbow, SKYR_ICON);
ART.skyrcrossbow = recolor(ART.darkcrossbow, SKYR_ICON);
// Pinionbolt: a great pinion for a blade, edged in gold with lightning in its shaft, on a long copper-banded haft.
ART.skyrendglaive = [
  '..........yyN...',
  '.........yuzNy..',
  '........yuzcjN..',
  '.......yuzcjzN..',
  '.......yzcjzN...',
  '......yuzcjN....',
  '......Nzcj......',
  '.....HNcN.......',
  '....YUU.y.......',
  '....zU..........',
  '...zz...........',
  '..Uz............',
  '..zz............',
  '.zz.............',
  'YU..............',
  '................',
];
// The Eye of the Tempest: a storm-gold eye lit from inside, in a copper ring and a sunburst of feathers, on a chain.
ART.skyrendeye = [
  '...U.O..O.U.....',
  '..U..........U..',
  '.U............U.',
  '.O............O.',
  '..U..u.jj.u.U...',
  '...Uj.uzzu.jU...',
  '....jzUUUUzj....',
  '...uzUyHHyUzu...',
  '..jzUyHccHyUzj..',
  '..jzUyHccHyUzj..',
  '...uzUyHHyUzu...',
  '....jzUUUUzj....',
  '.....jNzzNj.....',
  '......N..N......',
  '................',
  '................',
];
// Quagmaw: moss-slick olive hide, yellowed teeth, peat and glowing wisp-green marsh gas.
const QUAG_ICON = { q: 'X', l: 'X', g: 'A', G: 'x', v: 'A', V: 'x', m: 'D', n: 'W', y: 'a', b: 'W', e: 'D', E: 'E', t: 'X', h: 'h', o: 'D', O: 'E' };
ART.quagsword = recolor(ART.darksword, QUAG_ICON);
ART.quaggreatsword = recolor(ART.darkgreatsword, QUAG_ICON);
ART.quagdual = recolor(ART.darkdual, QUAG_ICON);
ART.quaghammer = recolor(ART.darkhammer, QUAG_ICON);
ART.quagspear = recolor(ART.darkspear, QUAG_ICON);
ART.quagscythe = recolor(ART.darkscythe, QUAG_ICON);
ART.quagstaff = recolor(ART.darkstaff, QUAG_ICON);
ART.quagwand = recolor(ART.darkwand, QUAG_ICON);
ART.quagshortbow = recolor(ART.darkshortbow, QUAG_ICON);
ART.quagbow = recolor(ART.darkbow, QUAG_ICON);
ART.quagcrossbow = recolor(ART.darkcrossbow, QUAG_ICON);
// The Jawspear of the Mire Hydra: the gator head's own lower jaw, toothed and glowing, on a haft of neck bones.
ART.quagmawspear = [
  '..............AX',
  '.............ADx',
  '...........XADx.',
  '...........ADxX.',
  '.........XADx...',
  '.........AExX...',
  '.......XAxx.....',
  '........Wx......',
  '.......Q..k.....',
  '......X...O.....',
  '.....Q...OhO....',
  '....W.....k.....',
  '...X............',
  '..W.............',
  '.Q..............',
  'X...............',
];
// Wisp-Lantern of the Mire: a rusted iron cage round a flame of wisp-light on a cord strung with teeth.
ART.quagmawlantern = [
  '..X..........X..',
  '...a........a...',
  '....D......D....',
  '.....a....a.....',
  '......X..X......',
  '.......kk.......',
  '.....OkOkOk.....',
  '.....kDDDDk.....',
  '.....ODccDO.....',
  '.....kDuuDk.....',
  '.....ODccDO.....',
  '.....kDDDDk.....',
  '.....OkOkOk.....',
  '.......XX.......',
  '........X.......',
  '........t.......',
];
// Grimthresh: rusted iron honed pale, ash wood, twine and straw, and the glow of his coals.
const GRIM_ICON = { q: 'X', l: 'L', g: 'T', G: 'W', v: 'Q', V: 'W', m: 'o', n: 'O', y: 'N', b: 'b', e: 'o', E: 'O', t: 'a', h: 'h', o: 'o', O: 'O' };
ART.grimsword = recolor(ART.darksword, GRIM_ICON);
ART.grimgreatsword = recolor(ART.darkgreatsword, GRIM_ICON);
ART.grimdual = recolor(ART.darkdual, GRIM_ICON);
ART.grimhammer = recolor(ART.darkhammer, GRIM_ICON);
ART.grimspear = recolor(ART.darkspear, GRIM_ICON);
ART.grimscythe = recolor(ART.darkscythe, GRIM_ICON);
ART.grimstaff = recolor(ART.darkstaff, GRIM_ICON);
ART.grimwand = recolor(ART.darkwand, GRIM_ICON);
ART.grimshortbow = recolor(ART.darkshortbow, GRIM_ICON);
ART.grimbow = recolor(ART.darkbow, GRIM_ICON);
ART.grimcrossbow = recolor(ART.darkcrossbow, GRIM_ICON);
// Sobekar: pale spine bone and fangs, slate river hide, and the orange and navy of his sail.
const SOBEK_ICON = { q: 'X', l: 'X', g: 'a', G: 'Q', v: '1', V: '2', m: '3', n: '2', y: 'N', b: '1', e: '3', E: 'O', t: 'X', h: 'h', o: '3', O: 'O' };
for (const t of ['sword', 'greatsword', 'dual', 'hammer', 'spear', 'scythe', 'staff', 'wand', 'shortbow', 'bow', 'crossbow']) ART['sobek' + t] = recolor(ART['dark' + t], SOBEK_ICON);
// Sailcrest Aegis: the river king's sail fanned open over a boss of his hide, an amber eye in the middle.
ART.sobekaraegis = [
  '.......X........',
  '...X..X3X..X....',
  '..X3X.X3X.X3X...',
  '.X33zX3z3Xz33X..',
  '.X3zz3XzX3zz3X..',
  'X33z33X3X33z33X.',
  'X3zz3zX3Xz3zz3X.',
  'X33z33X3X33z33X.',
  '.X33z3XXX3z33X..',
  '.X333X111X333X..',
  '..XXX1NkN1XXX...',
  '....21NkN12.....',
  '....2111112.....',
  '.....22222......',
  '................',
  '................',
];
// Riverfang: one long tooth of the river king with water running down its flat, his sail on its back and his
// jaws thrown wide for a guard.
ART.sobekarfangdagger = [
  '..............c.',
  '.............Xc.',
  '............XcX.',
  '...........XcX..',
  '......3...XcX...',
  '.....3z3.XcX....',
  '.....z33XcX.....',
  '......3XcXa.....',
  '..11..XXXa......',
  '...1NKKXa.11....',
  '....1KK11N1.....',
  '....121..X......',
  '...121..........',
  '..121...........',
  '.N2.............',
  '................',
];
// Spinebow of the River King: two sail spines for limbs, the sail still stretched between them.
ART.sobekarbow = [
  '.......Xa.......',
  '......X3aL......',
  '.....X3z.L......',
  '....X3z3.L......',
  '....Xz3..L......',
  '...X3z...L......',
  '...1N....L......',
  '...1N....L......',
  '...12....L......',
  '...X3z...L......',
  '....Xz3..L......',
  '....X3z3.L......',
  '.....X3z.L......',
  '......X3aL......',
  '.......Xa.......',
  '................',
];
// Riptide Quiver: a tube of river hide ringed with fangs, a strip of sail down its side, water in the mouth.
ART.sobekarquiver = [
  '.....3.c.3......',
  '....3c3c3c......',
  '....cIcIcI......',
  '...XXXXXXXX.....',
  '...X.X.X.X.3....',
  '....111112.33...',
  '....NNNNNN.3z...',
  '....111112.33...',
  '....121112.3z...',
  '....111212.33...',
  '....NNNNNN.3....',
  '....111112......',
  '....XXXXXX......',
  '.....2222.......',
  '......aa........',
  '......a.........',
];
// The legendary greatswords: one slab cleaver (back S, body B, channel C, edge E, guard U, grip W), drawn in
// each sword's own colours (src/data/legendSwords.js).
const CLEAVER_ICON = [
  '..............SE',
  '............SBBE',
  '...........SBCBE',
  '..........SBCBEE',
  '.........SBCBEE.',
  '........SBCBEE..',
  '.......SBCBEE...',
  '......SBCBEE....',
  '..U..SBCBEE.....',
  '..UU.SBBEE......',
  '...UUUBEE.......',
  '....UUUU........',
  '...WW.UUU.......',
  '..WW....U.......',
  '.WW.............',
  'UU..............',
];
for (const w of LEGEND_SWORDS) ART[w.id] = recolor(CLEAVER_ICON, w.icon);
// The Wicker Harvester's own scythe: a great crescent of rusted iron, bright along the edge, coals in its spine.
ART.grimthreshscythe = [
  '................',
  '....LLLLLL......',
  '..LLXTTTTTLo....',
  '.LXT....oTTL....',
  '.XT.......TLb...',
  '.X.........ob...',
  '..........bW....',
  '..........bW....',
  '.........bWa....',
  '........bW......',
  '.......bW.......',
  '......bWa.......',
  '.....bW.........',
  '....bW..........',
  '...WW...........',
  '................',
];
// Lantern of the Last Sheaf: a carved gourd burning in a wicker cage on a twine cord, crow feathers under it.
ART.grimthreshlantern = [
  '....a......a....',
  '...a........a...',
  '..a..........a..',
  '..a..........a..',
  '...a...E....a...',
  '......bEbb......',
  '.....bUUUUb.....',
  '....bUhUUhUb....',
  '....UhhUUhhU....',
  '....bUUUUUUb....',
  '....UhhhhhhU....',
  '....bUhUhUUb....',
  '.....bUUUUb.....',
  '......bbbb......',
  '.....d....d.....',
  '....d......d....',
];
// The Titan's Fold: ivory tusk and knucklebone, sun-browned hide, copper and the amber of the one eye.
const CYC_ICON = { q: 'X', l: 'X', g: 'a', G: 'Q', v: 'b', V: 'B', m: 'y', n: 'O', y: 'U', b: 'b', e: 'y', E: 'O', t: 'X', h: 'h', o: 'y', O: 'O' };
// The Emberdeep: black basalt crust, the orange of molten rock in its seams, a little gold.
const MAGMA_ICON = { q: 'h', l: 'S', g: 'G', G: 'd', v: 'G', V: 'd', m: 'o', n: 'K', y: 'N', b: 'd', e: 'o', E: 'O', t: 'G', h: 'h', o: 'o', O: 'O' };
// The forged weapons of the two dens, each drawn as its own model is sculpted (weaponsGiant.js, weaponsMagma.js).
// Tuskcleaver: a king's tusk ground to an edge, his eye painted on the flat, in a collar of copper on a grip of hide.
ART.cycsword = [
  '..............XX',
  '.............XXa',
  '............XXa.',
  '...........XXXa.',
  '..........XXXa..',
  '.........XXXXa..',
  '........XXyXa...',
  '.......XXykXa...',
  '.......XXXya....',
  '..X...XXXXa.....',
  '..XX.OOXXa......',
  '...XUUOa........',
  '....bUUX........',
  '...bQb.XX.......',
  '..XbQ...........',
  '.XX.............',
];
// The Knucklebone Maul: a giant's knucklebone lashed crosswise in a band of copper, an eye painted on each lobe, a tusk through its crown.
ART.cychammer = [
  '.......X........',
  '.......XX.......',
  '..XXXX.UU.XXXX..',
  '.XXaXXXUUXXXaXX.',
  '.XXykXXUOXXykXX.',
  '.XXyyXaUOaXyyXX.',
  '.aXXXXaUOaXXXXa.',
  '..aaaa.UO.aaaa..',
  '.......WW.......',
  '......WW........',
  '.....UU.........',
  '....WW..........',
  '...bQ...........',
  '..bQ............',
  '.XX.............',
  '................',
];
// The Hearthwatch Staff: two tusks cradle an amber eye over a collar of copper.
ART.cycstaff = [
  '...X........X...',
  '...XX......XX...',
  '...XXa.XX.aXX...',
  '....XXyyyyXX....',
  '....XyyhkyyX....',
  '....XyyhkyyX....',
  '....aXyyyyXa....',
  '.....aXUUXa.....',
  '......bUUb......',
  '.......WQ.......',
  '......WQ........',
  '.....UU.........',
  '....bQ..........',
  '...bQ...........',
  '..WQ............',
  '.XX.............',
];
// The Tuskhorn Longbow: two tusks joined root to root, banded in copper, strung with sinew.
ART.cycbow = [
  '................',
  '......aXX.......',
  '.....a..XXX.....',
  '....a....XXa....',
  '....a.....UX....',
  '....a.....XXa...',
  '....a......bX...',
  '....a......bQ...',
  '....a......bX...',
  '....a.....XXa...',
  '....a.....UX....',
  '....a....XXa....',
  '.....a..XXX.....',
  '......aXX.......',
  '................',
  '................',
];
// Slagbrand: a basalt blade edged in black glass, a seam of molten rock down its length, an ember at each end of the guard.
ART.magmasword = [
  '..............vq',
  '.............vhd',
  '............vhdv',
  '...........vodv.',
  '..........vhdv..',
  '.........vodv...',
  '........vhdv....',
  '.......vodv.....',
  '..o...vhdv......',
  '..dd.vodv.......',
  '...dNhdv........',
  '....NNd.........',
  '...dNNdd........',
  '..dNd..o........',
  '.od.............',
  '.o..............',
];
// The Basalt Breaker: a block of column basalt hooped in gold, both faces open on the melt, crowned in black glass.
ART.magmahammer = [
  '.......v........',
  '.v.....v.....v..',
  '..dddNdddNddd...',
  '.vohdNdodNdhov..',
  '..ohdNdddNdho...',
  '.vohdNdodNdhov..',
  '..dddNdddNddd...',
  '.v....dd.....v..',
  '......dd........',
  '.....od.........',
  '....NN..........',
  '...dd...........',
  '..dN............',
  '.dd.............',
  '.o..............',
  '................',
];
// The Crucible Staff: prongs of basalt open round a ball of molten rock.
ART.magmastaff = [
  '..v....o.....v..',
  '..d....h.....d..',
  '..dd..oooo..dd..',
  '...d.ohhhho.d...',
  '...dohhwwhhod...',
  '...dohhwwhhod...',
  '....dohhhhod....',
  '.....ddoodd.....',
  '......NNNN......',
  '.......dd.......',
  '......od........',
  '.....dd.........',
  '....NN..........',
  '...dd...........',
  '..dd............',
  '.v..............',
];
// The Emberstring Longbow: black basalt limbs banded in gold, a seam of fire down each, a string that glows.
ART.magmabow = [
  '.......v........',
  '......vdd.......',
  '.....h..ddd.....',
  '....h....dod....',
  '....h.....NN....',
  '....h.....dod...',
  '....h......dd...',
  '....h......Nd...',
  '....h......dd...',
  '....h.....dod...',
  '....h.....NN....',
  '....h....dod....',
  '.....h..ddd.....',
  '......vdd.......',
  '.......v........',
  '................',
];
// The two-handed mauls share the picture of the one-handed ones.
// The two-handed mauls: a bigger head on a long haft, held low.
ART.cychammer_twohand = [
  '..X....XX....X..',
  '.XXXXX.UU.XXXXX.',
  'XXXaXXXUUXXXaXXX',
  'XXykXXXUOXXXykXX',
  'XXyyXXaUOaXXyyXX',
  'aXXXXXaUOaXXXXXa',
  '.aaaaa.UO.aaaaa.',
  '.......WW.Q.....',
  '.......WW.Q.....',
  '......UU........',
  '......WW........',
  '.....bQ.........',
  '....bQ..........',
  '...bQ...........',
  '..XX............',
  '.XX.............',
];
ART.magmahammer_twohand = [
  'v......vv......v',
  '.v.dddNddNddd.v.',
  'vohddNddddNddhov',
  '.ohhdNdoodNdhho.',
  '.ohhdNdoodNdhho.',
  'vohddNddddNddhov',
  '.v.dddNddNddd.v.',
  'v..o...dd...o..v',
  '...h...dd...h...',
  '......NN........',
  '......od........',
  '.....dN.........',
  '....dN..........',
  '...dd...........',
  '..NN............',
  '.oh.............',
];
// Hearth-Oak: the butt of an oak with the bark on, banded in copper, a tusk driven through it.
ART.urgothmaul = [
  '............BB..',
  '...........BWWB.',
  '.........XBWWWWX',
  '.........UWWWWB.',
  '.........WUWWB..',
  '........WWWUB...',
  '.......XWWWW....',
  '.......WWWB.....',
  '......UUWB......',
  '.....bWW........',
  '....bQ..........',
  '...bQ...........',
  '..bQ............',
  '.bQ.............',
  'XQ..............',
  '................',
];
// Eye of the Cyclops King: the amber eye in a claw of copper between two tusks, on a thong of hide.
ART.urgotheye = [
  '....b......b....',
  '...b........b...',
  '..b..........b..',
  '..b..........b..',
  '...b........b...',
  '....b..UU..b....',
  '.....UUUUUU.....',
  '..X.UNyyyyNU.X..',
  '..XUNyykkyyNUX..',
  '..XUNyhkkyyNUX..',
  '..XUNyykkyyNUX..',
  '...XUNyyyyNUX...',
  '...X.UUUUUU.X...',
  '....X..UU..X....',
  '................',
  '................',
];
// Mantle of the Herd King: squares of giant's hide stitched with sinew, his eye burned into the back.
ART.urgothmantle = [
  '....QWWWWWWQ....',
  '...XWWWWWWWWX...',
  '...bbbQbbbQbb...',
  '...bbbQbbbQbb...',
  '...bbbQyyyQbb...',
  '...QQQykkyQQQ...',
  '...bbbQyyyQbb...',
  '...bbbQbbbQbb...',
  '..bbbbQbbbQbbb..',
  '..QQQQQQQQQQQQ..',
  '..bbbbQbbbQbbb..',
  '..bbbbQbbbQbbb..',
  '..bbbbQbbbQbbb..',
  '..b.bbQb.bQb.b..',
  '..b..b.b..b..b..',
  '................',
];
// Brakk's Herding Hook: an ash pole with a great iron hook, a herd-bell hung under it.
ART.brakkscythe = [
  '.......TTTT.....',
  '.....TTLLLLT....',
  '....TL....TLT...',
  '....T......TT...',
  '...........TT...',
  '..........aT....',
  '....U....aa.....',
  '...UUU..a.......',
  '.......a........',
  '......a.........',
  '.....a..........',
  '....b...........',
  '...b............',
  '..a.............',
  '.a..............',
  '................',
];
// Mogra's Seeing-Stone: a standing stone bound to a pole, an eye cut into it in rings that glow.
ART.mograstaff = [
  '......QQQQ......',
  '.....QaaaaQ.....',
  '....QaNNNNaQ....',
  '....QNyhhyNQ....',
  '....QNyhhyNQ....',
  '....QaNNNNaQ....',
  '....QaaaaaaQ....',
  '.....bQQQQb.....',
  '.......WW.......',
  '.......WW.......',
  '.......bb.......',
  '.......bb.......',
  '.......WW.......',
  '.......WW.......',
  '.......WW.......',
  '................',
];
// Mountainbreaker: a boulder of black crust cracked open on the melt, bristling with black glass.
ART.kharzulmaul = [
  '.........L.d.L..',
  '........dddodd..',
  '.......LdohddodL',
  '.......dodddohd.',
  '........dhodod..',
  '.......LddoddL..',
  '......Nd.L.d....',
  '.....dN.........',
  '....dd..........',
  '...Nd...........',
  '..dN............',
  '.dd.............',
  'od..............',
  '................',
  '................',
  '................',
];
// Heart of the Mountain: molten rock under plates of its own crust, on a chain of basalt and embers.
ART.mountainheart = [
  '....d......d....',
  '...d........d...',
  '..o..........o..',
  '..d..........d..',
  '...d........d...',
  '....o......o....',
  '.....d....d.....',
  '...Ldod..dodL...',
  '...dohhddhhod...',
  '...dohhoohhod...',
  '...ddhhhhhhdd...',
  '....dohhhhod....',
  '..L..dohhod..L..',
  '......dood......',
  '.......dd.......',
  '................',
];
// Caldera Signet: a band of basalt with a seam of fire round it, a little caldera for a stone.
ART.kharzulring = [
  '.....L.L.L......',
  '.....dLdLd......',
  '....ddohodd.....',
  '...dohdddhod....',
  '....dddddddd....',
  '...dN......Nd...',
  '..dN........Nd..',
  '..do........od..',
  '..do........od..',
  '..do........od..',
  '..dN........Nd..',
  '...dN......Nd...',
  '....dNddddNd....',
  '.....dddddd.....',
  '................',
  '................',
];
// The Furnace Door: black iron and basalt, the fire still behind the bars of its grate.
ART.skorrshield = [
  '.....dddddd.....',
  '...ddGGGGGGdd...',
  '..dGGddddddGGd..',
  '..dGdhohhohdGd..',
  '.dGGdohhohhdGGd.',
  '.dTTTTTTTTTTTTd.',
  '.dGGdhdodhdoGGd.',
  '.dGGdodhdodhGGd.',
  '.dGGdhdodhdoGGd.',
  '.dGGdodhdodhGGd.',
  '.dGGdhdodhdNNGd.',
  '.dTTTTTTTTTNTNd.',
  '.dGGGGGGGGGNNGd.',
  '.dGGGGGGGGGGGGd.',
  '.dddddddddddddd.',
  '................',
];
// Ashara's Black-Glass Brand: a shard of black glass with a thread of fire down its heart.
ART.asharawand = [
  '.............h..',
  '............oh..',
  '...........oo...',
  '..........nv....',
  '.........nvq....',
  '........nvn.....',
  '.......nvn......',
  '......nvn.......',
  '.....nvn........',
  '....Nnn.........',
  '...dN...........',
  '..dN............',
  '.dd.............',
  'od..............',
  '................',
  '................',
];
ART.yetisword = recolor(ART.blade, { l: 'u', g: 'i', d: 'j', y: 'I', b: 'F' });
ART.yetigreatsword = greatsword('i', 'u', 'j', 'F');
ART.yetidual = recolor(ART.dual, { l: 'u', g: 'i', d: 'j', y: 'I', b: 'F' });
ART.yetihammer = recolor(ART.budgemaul, { t: 'u', e: 'i', E: 'I', b: 'F', h: 'j' });
ART.yetispear = spear('i', 'u', 'j', 'F', 'I');
ART.yetistaff = recolor(ART.darkstaff, { l: 'i', g: 'I', q: 'u', m: 'i', v: 'f', V: 'F', n: 'j' });
ART.yetiwand = recolor(ART.wand, { c: 'I', h: 'u', b: 'F', y: 'j' });
ART.yetishortbow = shortbow('i', 'F', 'I', 'F', 'u');
ART.yetilongbow = recolor(ART.bow, { b: 'F', t: 'u', h: 'I' });
ART.yeticrossbow = recolor(ART.crossbow, { l: 'i', b: 'F', y: 'I' });
// The Yeti King's greataxe: a double head of glacier ice on a long dark haft, the edges white.
ART.yetikingaxe = [
  '........uu......',
  '...u...uIiu..u..',
  '..uIi.uIjjIuuiu.',
  '..uijIIjJJjIjiu.',
  '..uIjjjJddJjjIu.',
  '...uIijJddJjIu..',
  '....uuIIddIIu...',
  '.......dd.uu....',
  '......dd........',
  '.....dd.........',
  '....dd..........',
  '...ff...........',
  '..ff............',
  '.ff.............',
  'uf..............',
  '................',
];
// The orc warband's rare drops: a one-bitted iron great axe, and a ram-skull staff burning with fel fire.
ART.orcgreataxe = [
  '................',
  '.........l......',
  '.....GsslLl.....',
  '....GsSsslLl....',
  '...GsSSssBlLl...',
  '...GsSSsbBsll...',
  '....GsSsbB.Gs...',
  '.....Gsbb...G...',
  '......bb........',
  '.....bb.........',
  '....bb..........',
  '...WW...........',
  '..WW............',
  '.WW.............',
  'GW..............',
  '................',
];
ART.felskullstaff = [
  '.......DD.......',
  '......DeDD......',
  '..a..DeDDe..a...',
  '.aQ...DeD..Qa...',
  '.aQQtXXXXtQQa...',
  '..aQXkXXkXQa....',
  '...tXDXXDXt.....',
  '....tXXXXt......',
  '.....tkkt.......',
  '......yY........',
  '.....dn.........',
  '....dn..........',
  '...WW...........',
  '..WW............',
  '.dn.............',
  'G...............',
];
// Volcanum Wing: two dragon wings of purple membrane with molten edges, an obsidian haft, a gold-banded grip.
ART.volcanumwing = [
  '..w....HH....w..',
  '..do.w.oo.w.od..',
  '.HmPdgdNNdgdPmH.',
  'woPndgOddOgdnPow',
  '.hmdnkhoohkndmh.',
  'wOPmPdGkkGdPmPOw',
  '..hPmdkwwkdmPh..',
  '...HoddNNddoH...',
  '...w..dOd...w...',
  '.....Ndd........',
  '.....do.........',
  '....Ndk.........',
  '...dPd..........',
  '..Ndk...........',
  '.wOw............',
  '.Hk.............',
];
// Heart of Volcanum: a molten heart in black talons on a gold-and-ember chain.
ART.volcanumheart = [
  '...N.o..o.N.....',
  '..N..........N..',
  '.N............N.',
  '.o............o.',
  '..N..........N..',
  '...N..dPPd..N...',
  '....NdHddHdN....',
  '.....kddddk.....',
  '....dUhHHhUd....',
  '...dUhHwwHhUd...',
  '...dUhHwwHhUd...',
  '....dUhHHhUd....',
  '.....dUhhUd.....',
  '......dUUd......',
  '.......dd.......',
  '................',
];
ART.yetiscythe = recolor(ART.darkscythe, { l: 'u', g: 'i', G: 'I', V: 'j', n: 'J', m: 'I', v: 'F' });

const arc = (p, x0, y0, cx, cy, x1, y1, fn, steps = 24) => {
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
    const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    p(Math.round(x), Math.round(y), fn(i, t));
  }
};

/** Curved blade of tapering width, with a bright edge, a guard bar and a short grip. */
const sabre = (p, line, x0, y0, cx, cy, x1, y1, o) => {
  const { body, edge, back, guard, grip, pommel, band = null, w0 = 3, w1 = 1, wcut = 0 } = o;
  const dl = Math.hypot(cx - x0, cy - y0) || 1;
  const dx = (cx - x0) / dl;
  const dy = (cy - y0) / dl;
  const steps = 30;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
    const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    const ax = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx);
    const ay = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy);
    const al = Math.hypot(ax, ay) || 1;
    const nx = -ay / al;
    const ny = ax / al;
    const w = Math.max(w1, w0 * (1 - t ** 1.4) + w1 * t);
    const n = Math.max(1, Math.round(w));
    for (let k = 0; k < n; k++) {
      const u = n === 1 ? 0 : k / (n - 1);
      const off = (u - 0.5) * (n - 1) + wcut * t;
      const col = band ? band(i, t, k, n) : k === 0 ? edge : k === n - 1 ? back : body;
      p(Math.round(x + nx * off), Math.round(y + ny * off), col);
    }
  }
  const nx = -dy;
  const ny = dx;
  for (let k = -2; k <= 2; k++) p(Math.round(x0 + nx * k), Math.round(y0 + ny * k), Math.abs(k) === 2 ? pommel : guard);
  for (let k = 1; k <= 3; k++) p(Math.round(x0 - dx * (k + 1)), Math.round(y0 - dy * (k + 1)), grip);
  p(Math.round(x0 - dx * 5), Math.round(y0 - dy * 5), pommel);
};

const restripe = (rows, from, to, fn) => rows.map((r, y) => [...r].map((ch, x) => (ch === from && fn(x, y) ? to : ch)).join(''));

ART.tigerclaws = draw((p, line) => {
  const band = (i, t, k, n) => (i % 8 < 4 ? (k === 0 ? 'X' : 'U') : k === 0 ? 'X' : 'k');
  sabre(p, line, 2, 14, 3, 7, 9, 1, { band, guard: 'k', grip: 'U', pommel: 'k', w0: 4, w1: 1 });
  sabre(p, line, 8, 15, 10, 9, 15, 4, { band, guard: 'k', grip: 'U', pommel: 'k', w0: 4, w1: 1 });
});
ART.tigershortbow = restripe(shortbow('U', 'k', 'X', 'B', 'X'), 'U', 'k', (x, y) => y % 3 === 0);
ART.tigerspear = restripe(spear('X', 'w', 'k', 'U', 'w'), 'U', 'k', (x, y) => (x + y) % 3 === 0);

ART.raptorsaber = draw((p, line) => {
  const band = (i, t, k, n) => (t < 0.22 ? (k === 0 ? 'a' : 'x') : k === 0 ? 'w' : k === n - 1 ? 'a' : 'X');
  sabre(p, line, 3, 13, 9, 12, 14, 1, { band, guard: 'G', grip: 'A', pommel: 'x', w0: 5, w1: 1 });
});
ART.raptorcrossbow = recolor(ART.crossbow, { l: 'X', b: 'A', y: 'a' });
ART.raptorscythe = recolor(ART.darkscythe, { l: 'w', g: 'X', G: 'a', V: 'x', n: 'x', m: 'U', v: 'A' });
const REX_ICON = { q: 'w', v: 'X', V: 'a', m: 'U', n: 'x', l: 'w', g: 'X', G: 'a', y: 'U', b: 'x', e: 'o', E: 'O', t: 'w' };
ART.rexblade = recolor(ART.darksword, REX_ICON);
ART.rexgreatsword = recolor(ART.darkgreatsword, REX_ICON);
ART.rexhammer = recolor(ART.darkhammer, REX_ICON);
ART.rexspear = recolor(ART.darkspear, REX_ICON);
ART.rexbow = recolor(ART.darkbow, REX_ICON);
ART.rexcrossbow = recolor(ART.darkcrossbow, REX_ICON);
ART.rexstaff = recolor(ART.darkstaff, REX_ICON);

ART.piratecutlass = draw((p, line) => {
  sabre(p, line, 4, 12, 9, 11, 14, 1, { body: 'L', edge: 'w', back: 'T', guard: 'H', grip: 'B', pommel: 'y', w0: 3, w1: 1 });
  line(3, 10, 3, 14, 'H');
});
ART.piratedual = draw((p, line) => {
  sabre(p, line, 2, 13, 5, 10, 8, 1, { body: 'L', edge: 'w', back: 'T', guard: 'H', grip: 'B', pommel: 'y', w0: 3, w1: 1 });
  sabre(p, line, 13, 13, 11, 10, 6, 1, { body: 'L', edge: 'T', back: 'w', guard: 'H', grip: 'B', pommel: 'y', w0: 3, w1: 1 });
});
ART.piratecleaver = draw((p, line) => {
  sabre(p, line, 4, 12, 10, 12, 14, 0, { body: 'L', edge: 'w', back: 'T', guard: 'H', grip: 'R', pommel: 'y', w0: 5, w1: 1 });
  line(3, 9, 3, 15, 'H');
  line(4, 9, 4, 15, 'y');
});
ART.buccaneergun = draw((p, line) => {
  line(2, 6, 13, 6, 'L');
  line(7, 4, 7, 9, 'H');
  line(1, 7, 9, 7, 'b');
  line(1, 8, 9, 8, 'B');
  line(8, 7, 8, 12, 'b');
  line(3, 7, 3, 8, 'H');
  line(5, 7, 5, 8, 'H');
  line(10, 7, 14, 4, 'L');
  line(11, 8, 15, 5, 'w');
  line(10, 5, 10, 8, 'H');
  line(3, 3, 3, 10, 'g');
  line(12, 3, 12, 6, 'g');
});
ART.cursedblade = draw((p, line) => {
  const band = (i, t, k, n) => (k === 1 && i % 5 === 2 ? 'D' : k === 0 ? 'Q' : k === n - 1 ? 'W' : i % 7 === 3 ? 'M' : 'Q');
  sabre(p, line, 4, 12, 9, 11, 14, 1, { band, guard: 'X', grip: 'X', pommel: 'X', w0: 4, w1: 1 });
});
ART.bonestaff = [
  '.....D..........',
  '....DD.D........',
  '..X.XXXXX.X.....',
  '...XXXXXXXX.....',
  '....XkXXkX......',
  '....XDXXDX......',
  '.....XXXX.......',
  '......HH........',
  '.....HH.........',
  '....Xa..........',
  '...Xa...........',
  '..Xa............',
  '.Xa.............',
  '.MM.............',
  'MM..............',
  '................',
];

ART.stats = draw((p, line) => {
  for (let y = 11; y <= 13; y++) for (let x = 2; x <= 4; x++) p(x, y, y === 11 ? 'h' : 'y');
  for (let y = 7; y <= 13; y++) for (let x = 6; x <= 8; x++) p(x, y, y === 7 ? 'q' : 'p');
  for (let y = 3; y <= 13; y++) for (let x = 10; x <= 12; x++) p(x, y, y === 3 ? 'h' : 'e');
  line(1, 14, 14, 14, 'g');
});

ART.strength = draw((p, line) => {
  line(3, 12, 12, 3, 'B');
  line(4, 12, 12, 4, 'b');
  for (const [x, y] of [[2, 10], [3, 10], [2, 11], [3, 11], [4, 13], [5, 13], [4, 14], [5, 14]]) p(x, y, 'r');
  for (const [x, y] of [[10, 2], [11, 2], [10, 3], [11, 3], [12, 4], [13, 4], [12, 5], [13, 5]]) p(x, y, 'r');
  p(2, 10, 'R');
  p(12, 5, 'R');
  p(10, 2, 'o');
  p(4, 13, 'o');
});

ART.agility = draw((p, line) => {
  for (let y = 4; y <= 10; y++) for (let x = 7; x <= 11; x++) p(x, y, x === 7 ? 'E' : 'e');
  for (let y = 10; y <= 12; y++) for (let x = 7; x <= 14; x++) p(x, y, y === 12 ? 'B' : 'e');
  line(7, 4, 11, 4, 'E');
  line(7, 5, 11, 5, 'h');
  line(7, 13, 14, 13, 'B');
  line(13, 10, 14, 11, 'E');
  line(1, 3, 6, 6, 'w');
  line(2, 5, 6, 7, 'l');
  line(3, 7, 6, 8, 'g');
  line(0, 1, 5, 4, 'l');
});

ART.stamina = draw((p, line) => {
  line(9, 1, 4, 8, 'y');
  line(10, 1, 5, 8, 'h');
  line(4, 8, 10, 8, 'y');
  line(5, 9, 10, 9, 'Y');
  line(10, 8, 6, 15, 'y');
  line(11, 9, 7, 14, 'h');
  line(9, 1, 11, 1, 'h');
});

ART.attack = draw((p, line) => {
  // A target: two rings and a bullseye.
  for (let a = 0; a < 32; a++) {
    const t = (a / 32) * Math.PI * 2;
    p(Math.round(7.5 + Math.cos(t) * 6), Math.round(7.5 + Math.sin(t) * 6), 'r');
    p(Math.round(7.5 + Math.cos(t) * 3.5), Math.round(7.5 + Math.sin(t) * 3.5), 'w');
  }
  for (let y = 6; y <= 9; y++) for (let x = 6; x <= 9; x++) p(x, y, 'R');
  line(7, 0, 7, 3, 'h');
  line(7, 12, 7, 15, 'h');
});

ART.defense = draw((p, line) => {
  // A heater shield.
  for (let y = 2; y <= 13; y++) {
    const half = y < 9 ? 5 : 5 - (y - 8);
    for (let x = 8 - half; x <= 7 + half; x++) p(x, y, x === 8 - half || x === 7 + half ? 'B' : y === 2 ? 'h' : 'e');
  }
  line(7, 3, 7, 11, 'h');
  line(4, 6, 11, 6, 'h');
});

ART.spirit = draw((p, line) => {
  // A spirit wisp: a teardrop flame with a bright core.
  const widths = [1, 2, 3, 4, 5, 6, 6, 6, 5, 4, 3, 2];
  widths.forEach((w, i) => {
    const y = 2 + i;
    const half = w / 2;
    for (let x = Math.round(8 - half); x < Math.round(8 + half); x++) p(x, y, i < 3 ? 'i' : i > 9 ? 'C' : 'c');
  });
  line(7, 6, 7, 10, 'w');
  line(8, 7, 8, 9, 'w');
  p(7, 3, 'w');
});

ART.smithing = draw((p, line) => {
  for (let y = 10; y <= 14; y++) for (let x = 2; x <= 13; x++) p(x, y, y === 10 ? 's' : 'S');
  line(6, 4, 6, 10, 's');
  line(9, 4, 9, 10, 'S');
  line(4, 3, 11, 3, 'l');
  line(3, 4, 12, 4, 's');
  p(5, 2, 'h');
  p(10, 2, 'y');
  p(7, 1, 'w');
  p(8, 5, 'L');
  p(7, 6, 'T');
});

ART.enchanting = draw((p, line) => {
  // A rune-etched blade with a violet spark.
  line(3, 13, 11, 5, 'l');
  line(4, 13, 12, 5, 'g');
  line(2, 11, 6, 15, 'Y');
  p(2, 14, 'B');
  p(1, 15, 'B');
  p(7, 10, 'm');
  p(9, 8, 'm');
  p(12, 2, 'q');
  line(11, 2, 13, 2, 'm');
  line(12, 1, 12, 3, 'm');
  p(14, 6, 'p');
  p(5, 4, 'p');
  p(13, 9, 'q');
});

ART.weaving = draw((p, line) => {
  // A ball of rose wool, its loose end trailing, and a needle through it.
  for (let y = 4; y <= 12; y++) {
    const w = [2, 3, 4, 4, 4, 4, 4, 3, 2][y - 4];
    line(7 - w, y, 7 + w, y, 'r');
  }
  line(4, 6, 9, 11, 'w');
  line(6, 5, 10, 9, 'w');
  line(3, 8, 6, 12, 'w');
  line(4, 5, 7, 4, 'w');
  line(9, 12, 13, 14, 'r');
  p(14, 13, 'r');
  line(9, 7, 14, 2, 'l');
  p(14, 1, 'g');
  p(15, 1, 'y');
});

ART.leatherworking = draw((p, line) => {
  // A tanned hide, legs and all, with an awl laid across it.
  line(3, 3, 12, 3, 'B');
  for (let y = 4; y <= 12; y++) {
    const w = [6, 5, 4, 4, 4, 4, 5, 6, 6][y - 4];
    line(8 - w, y, 7 + w, y, 'b');
  }
  line(2, 13, 4, 13, 'B');
  line(11, 13, 13, 13, 'B');
  line(6, 4, 9, 4, 'y');
  line(5, 12, 10, 12, 'B');
  line(4, 6, 4, 10, 'B');
  line(11, 6, 11, 10, 'B');
  line(4, 14, 10, 8, 'l');
  line(11, 7, 13, 5, 'r');
  line(12, 7, 14, 5, 'r');
  p(10, 8, 'y');
});

ART.fletching = draw((p, line) => {
  line(3, 13, 11, 5, 'B');
  line(4, 12, 12, 4, 'b');
  p(12, 3, 'l');
  p(13, 2, 'l');
  line(12, 3, 14, 6, 'g');
  line(11, 4, 15, 4, 'y');
  line(11, 3, 9, 6, 'r');
  p(2, 13, 'w');
  p(2, 14, 'l');
});

ART.mining = draw((p, line) => {
  line(3, 13, 11, 5, 'B');
  line(4, 13, 12, 5, 'b');
  line(2, 5, 6, 2, 's');
  line(6, 2, 11, 2, 's');
  line(11, 2, 14, 5, 's');
  line(2, 6, 5, 3, 'l');
  line(7, 3, 10, 3, 'l');
  line(10, 3, 13, 5, 'g');
  line(12, 4, 14, 6, 'S');
  line(2, 5, 3, 7, 'S');
  p(7, 4, 'S');
  p(8, 4, 'S');
  p(9, 4, 'S');
});

ART.fishing = draw((p, line) => {
  for (let y = 5; y <= 11; y++) {
    const half = 3 - Math.abs(y - 8) * 0.9;
    for (let x = 3; x <= 11; x++) {
      const u = (x - 7) / 5;
      const r = 3.4 * Math.sqrt(Math.max(0, 1 - u * u));
      if (Math.abs(y - 8) <= r) p(x, y, y >= 9 ? 'C' : 'c');
    }
    void half;
  }
  line(12, 8, 14, 5, 'c');
  line(12, 8, 14, 11, 'C');
  line(13, 6, 13, 10, 'c');
  p(5, 7, 'k');
  p(4, 7, 'w');
  line(5, 9, 10, 9, 'w');
  line(7, 5, 9, 4, 'C');
});

ART.woodcutting = draw((p, line) => {
  line(2, 14, 8, 8, 'B');
  line(3, 14, 9, 8, 'b');
  line(8, 8, 13, 3, 'l');
  line(9, 8, 14, 3, 'g');
  p(12, 2, 'w');
  p(13, 2, 'w');
  p(14, 3, 's');
  for (let y = 1; y <= 6; y++) for (let x = 1; x <= 6; x++) if ((x - 3) * (x - 3) + (y - 3) * (y - 3) < 8) p(x, y, y < 3 ? 'e' : 'E');
  p(3, 2, 'y');
  line(4, 6, 4, 14, 'B');
  line(5, 7, 5, 14, 'b');
});

ART.cooking = draw((p, line) => {
  line(1, 8, 5, 8, 'B');
  line(1, 9, 5, 9, 'b');
  line(5, 6, 14, 6, 's');
  line(5, 11, 14, 11, 'S');
  line(5, 6, 5, 11, 's');
  line(14, 6, 14, 11, 'S');
  for (let y = 7; y <= 10; y++) for (let x = 6; x <= 13; x++) p(x, y, 'G');
  line(7, 8, 12, 8, 'o');
  line(7, 9, 12, 9, 'O');
  p(12, 8, 'y');
  p(8, 2, 'h');
  p(9, 2, 'w');
  p(10, 2, 'h');
  p(7, 3, 'y');
  p(8, 3, 'o');
  p(9, 3, 'h');
  p(10, 3, 'y');
  p(11, 3, 'o');
  p(8, 4, 'O');
  p(9, 4, 'y');
  p(10, 4, 'O');
});

ART.firemaking = draw((p, line) => {
  line(2, 13, 13, 10, 'B');
  line(2, 14, 13, 11, 'b');
  line(3, 11, 12, 14, 'b');
  line(3, 12, 12, 15, 'B');
  for (let y = 2; y <= 10; y++) {
    const half = y < 6 ? 2 + (y - 2) : 5 - (y - 6);
    for (let x = 8 - half; x <= 8 + half; x++) p(x, y, y < 5 ? 'h' : y < 8 ? 'y' : 'o');
  }
  p(8, 3, 'w');
  p(8, 4, 'h');
  p(7, 6, 'Y');
  p(9, 7, 'O');
});

/** The larger health potions each have their own bottle, matching the 3D ones (src/world/potionModels.js). */
ART.potion_medium = [
  '................',
  '.......BB.......',
  '......BbbB......',
  '.....LlllLL.....',
  '......KKKK......',
  '......ufFI......',
  '....uuffffII....',
  '...uwoooooOOI...',
  '..iwooowoooOOI..',
  '..iwooooooooOI..',
  '..iwoooooooOOI..',
  '..IoooooooOOWI..',
  '...IOOOOOOWWI...',
  '....IIIIIIII....',
  '................',
  '................',
];
ART.potion_large = [
  '.......BB.......',
  '......BbbB......',
  '.....LlllLL.....',
  '......atta......',
  '......ufFI......',
  '....iuffffFI....',
  '...iuffffffFI...',
  '...iwppppppPI...',
  '...iwppwpppPI...',
  '...iwttttttPI...',
  '...iwtPPPPtPI...',
  '...iwttttttPI...',
  '...ipppppPPnI...',
  '...IPPPPPPnnI...',
  '...IIIIIIIIII...',
  '................',
];
ART.potion_great = [
  '..h....KK.......',
  '......KbbK......',
  '.....LlllLL.....',
  '.....NhHhHN.....',
  '......ufFI......',
  '....uuffffIIw...',
  '...uwyyyyyyYI...',
  '..iwyyhyyyyyYI..',
  '..iwyyNccNyyYI..',
  '..iwyyNcuNyyYI..',
  '..iwyyyNNyyyYI..',
  '..IyyyyyyyYYNI..',
  '...IYYYYYYNNI...',
  '....IIIIIIII....',
  '................',
  '................',
];

/** Daggers: one short blade on a stub guard, in each line's colours. */
ART.dagger = [
  '................',
  '................',
  '.............l..',
  '............ld..',
  '...........lgd..',
  '..........lggd..',
  '.........lggd...',
  '.........ggd....',
  '....y...lgd.....',
  '....yyylgd......',
  '.....yyyd.......',
  '....bbyy........',
  '...bbb.y........',
  '..yb............',
  '..y.............',
  '................',
];
// A line whose sword is the Darksycle blade recoloured gives its dagger the same colours.
const duskDagger = (m) => ({ l: m.q || 'q', g: m.v || 'v', d: m.V || 'V', y: m.m || 'm', b: m.n || 'n' });
const DAGGER_ICONS = {
  copperdagger: { l: 'U', g: 'O', d: 'W' },
  irondagger: {},
  steeldagger: { l: 'w', g: 'l', d: 'g' },
  mithrildagger: { l: 'i', g: 'I', d: 'j', y: 'C' },
  adamitedagger: { l: 'e', g: 'E', d: 'x', y: 'E' },
  titaniumdagger: { l: 'w', g: 'L', d: 'T', y: 'S' },
  platinumdagger: { l: 'u', g: 't', d: 'a', y: 'Y' },
  runedagger: { l: 'q', g: 'v', d: 'V', y: 'c' },
  dragonitedagger: { l: 'o', g: 'K', d: 'M', y: 'N' },
  orcdagger: { l: 's', g: 'S', d: 'k', y: 't', b: 'B' },
  budgedagger: { l: 'h', g: 't', d: 'Y', y: 'e', b: 'E' },
  darkdagger: duskDagger({}),
  yetidagger: { l: 'u', g: 'i', d: 'j', y: 'I', b: 'F' },
  volcdagger: duskDagger(LAVA_ICON),
  granddagger: duskDagger(TIDE_ICON),
  varkdagger: duskDagger(VARK_ICON),
  morrowdagger: duskDagger(MORROW_ICON),
  belldagger: duskDagger(BELL_ICON),
  velthdagger: duskDagger(VELTH_ICON),
  skyrdagger: duskDagger(SKYR_ICON),
  quagdagger: duskDagger(QUAG_ICON),
  grimdagger: duskDagger(GRIM_ICON),
  sobekdagger: duskDagger(SOBEK_ICON),
  cycdagger: duskDagger(CYC_ICON),
  magmadagger: duskDagger(MAGMA_ICON),
  tigerdagger: { l: 'w', g: 'X', d: 'a', y: 'U', b: 'W' },
  raptordagger: { l: 'X', g: 'a', d: 'Q', y: 'A', b: 'x' },
  piratedagger: { l: 'l', g: 'L', d: 'T', y: 'N', b: 'Q' },
  curseddagger: { l: 'D', g: 'Q', d: 'W', y: 'X', b: 'a' },
  sandwormdagger: { l: 'h', g: 'a', d: 'Q', y: 'T', b: 'a' },
  scorpiondagger: { l: 'Q', g: 'W', d: 'k', y: 'N', b: 'Y' },
  demondagger: { l: 'G', g: 'd', d: 'k', y: 'R', b: 'B' },
  wardendagger: { l: 'c', g: 'l', d: 'd', y: 'N', b: 'G' },
  rexdagger: { l: 'l', g: 'T', d: 'G', y: 'X', b: 'A' },
  holydagger: { l: 'w', g: 'l', d: 'c', y: 'y', b: 'Y' },
};
for (const [id, map] of Object.entries(DAGGER_ICONS)) ART[id] = recolor(ART.dagger, map);
// The two giant dens' daggers are drawn as they are sculpted: the Runt's Tusk is a short curved tusk in a copper
// collar; the Slagtooth is a leaf of black glass with a thread of molten rock down its heart.
ART.cycdagger = [
  '............XX..',
  '...........XXX..',
  '..........XXXa..',
  '.........XXXa...',
  '........XXXa....',
  '.......XXXa.....',
  '......XyXa......',
  '.....XOXa.......',
  '....UUUa........',
  '...UOUU.........',
  '...bQU..........',
  '..bQ............',
  '.bQ.............',
  'XX..............',
  'X.a.............',
  '................',
];
ART.magmadagger = [
  '.............v..',
  '............vv..',
  '...........vdv..',
  '..........vohv..',
  '.........vohdv..',
  '........vohdv...',
  '.......vohdv....',
  '......vohdv.....',
  '...v.vddv.......',
  '....NNNv........',
  '...dNdN.v.......',
  '..dNd...........',
  '.dNd............',
  '.oo.............',
  'oho.............',
  '................',
];
// The rare weapons of the Sunless Court and the Blackrock Delve, each drawn by hand (src/ui/iconsCourtDelve.js).
Object.assign(ART, COURT_DELVE_ICONS);
// And those of the two throne instances (src/ui/iconsThrone.js).
Object.assign(ART, THRONE_ICONS);

// Project the actual item once per icon. Bows stand vertically and capes face away.
function relicIcon(g) {
  const { M } = buildRelicModel(g.id, false, 1.2);
  const bow = g.wtype === 'longbow';
  const weapon = g.type === 'weapon' && !bow;
  const back = g.slot === 'cape';
  const w = bow ? M.sz : M.sx;
  const h = weapon ? M.sz : M.sy;
  const side = Math.max(w, h);
  const c = document.createElement('canvas');
  c.width = c.height = side;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(side, side);
  for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
    const depth = bow ? M.sx : weapon ? M.sy : M.sz;
    for (let i = 0; i < depth; i++) {
      const color = bow ? M.get(i,v,u) : weapon ? M.get(u,i,v) : back ? M.get(w-u-1,v,i) : M.get(u,v,depth-i-1);
      if (!color) continue;
      const p = ((h-1-v + Math.floor((side-h)/2))*side + u + Math.floor((side-w)/2))*4;
      img.data.set([color>>16 & 255, color>>8 & 255, color & 255, 255], p);
      break;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** An icon taken from the sculpt it stands for (src/ui/iconsPitSphinx.js, src/ui/iconsGrand.js), with the dark outline of the drawn ones. */
function sculptIcon({ pal, rows }) {
  const lines = rows.split('/'), side = lines.length, code = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const ink = (x, y) => { const ch = x < 0 || y < 0 ? '' : lines[y]?.[x]; return ch && ch !== '.' ? `#${pal.substr(code.indexOf(ch) * 6, 6)}` : null; };
  const c = document.createElement('canvas');
  c.width = c.height = side;
  const ctx = c.getContext('2d');
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const fill = ink(x, y) || (ink(x - 1, y) || ink(x + 1, y) || ink(x, y - 1) || ink(x, y + 1) ? PAL.k : null);
    if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, 1, 1); }
  }
  return c;
}

const SCULPT_ICONS = { ...PIT_SPHINX_ICONS, ...GRAND_ICONS, ...GREAT_ICONS };

export function iconCanvas(name) {
  if (!cache[name] && relicById(name)) cache[name] = relicIcon(relicById(name));
  if (!cache[name] && Object.prototype.hasOwnProperty.call(SCULPT_ICONS, name)) cache[name] = sculptIcon(SCULPT_ICONS[name]);
  if (!cache[name]) cache[name] = make(ART[name] || ART.empty);
  return cache[name];
}
export function iconURL(name) {
  return iconCanvas(name).toDataURL();
}

/**
 * Menu and HUD control icons, drawn for the Runestone skin: bronze and gold
 * metal, bone parchment and rune red, matching the brand gate art.
 */
const UI_ART = {
  bag: [
    '................',
    '......YYYY......',
    '.....Y....Y.....',
    '.....YyyyyY.....',
    '....BbbbbbbB....',
    '...BbQQQQQQbB...',
    '..BbQbbbbbbQbB..',
    '..BbbbNHHNbbbB..',
    '..BbbbHrRHbbbB..',
    '..BbbbNHHNbbbB..',
    '..BbbbbbbbbbbB..',
    '..BQbbbbbbbbQB..',
    '..BBQQQQQQQQBB..',
    '...BBBBBBBBBB...',
    '................',
    '................',
  ],
  gear: [
    '................',
    '.....GgggG......',
    '....GglllgG.....',
    '...GgllllllgG...',
    '...GgRrrrRggG...',
    '...GgkRrRkggG...',
    '...GGgggggGGG...',
    '..YyGGgggGGyY...',
    '.YyyyGgggGyyyY..',
    '.YyhyGgrgGyhyY..',
    '..YyyGgggGyyY...',
    '....GGgggGG.....',
    '....GgggggG.....',
    '....GG...GG.....',
    '................',
    '................',
  ],
  stats: [
    '................',
    '................',
    '............RR..',
    '...........RrR..',
    '........NN.RrR..',
    '........NH.RrR..',
    '....yy..NH.RrR..',
    '....yh..NH.RrR..',
    '.YY.yh..NH.RrR..',
    '.Yh.yh..NH.RrR..',
    '.Yh.yh..NH.RrR..',
    '.Yh.yh..NH.RrR..',
    'BBBBBBBBBBBBBBBB',
    'bbbbbbbbbbbbbbbb',
    '................',
    '................',
  ],
  tome: [
    '................',
    '..MMMMMMMMMMM...',
    '..MKKKKKKKKKMt..',
    '..MKyyyyyyyKMt..',
    '..MKyKKrKKyKMt..',
    '..MKyKrrrKyKMt..',
    '..MKyrrhrryKMt..',
    '..MKyKrrrKyKMt..',
    '..MKyKKrKKyKMt..',
    '..MKyyyyyyyKMt..',
    '..MKKKKKKKKKMt..',
    '..MMMMMMMMMMMt..',
    '...tttttttttt...',
    '................',
    '................',
    '................',
  ],
  book: [
    '................',
    '.BBBBBBB.BBBBBB.',
    '.BtttttB.BttttB.',
    '.BtGGGtB.BtRRtB.',
    '.BtGlGtB.BtRrtB.',
    '.BtGGGtB.BtRRtB.',
    '.BtttttB.BttttB.',
    '.BtQQQtB.BtQQtB.',
    '.BtttttB.BttttB.',
    '.BtQQQtB.BtQQtB.',
    '.BtttttBBBttttB.',
    '.BBBBBBByBBBBBB.',
    '........y.......',
    '................',
    '................',
    '................',
  ],
  quest: [
    '................',
    '..QQQQQQQQQQ....',
    '.QtttttttttQQ...',
    '..QtQQQQQQtQ....',
    '..QttttttttQ....',
    '..QtQQQQQtQQ....',
    '..QttttttttQ....',
    '..QtQQQQttRRR...',
    '..QttttttRrhrR..',
    '..QtQQQttRrrrR..',
    '..QttttttRRrRR..',
    '.QQQQQQQQQRRR...',
    'QtttttttttQ.....',
    '.QQQQQQQQQ......',
    '................',
    '................',
  ],
  map: [
    '................',
    '..QQQ..QQQ..QQQ.',
    '.QtttQQtttQQtttQ',
    '.QtetQtttQtttQtQ',
    '.QeetQtQtQRtRQtQ',
    '.QtetQttQtQRQttQ',
    '.QttQtttQtRtRttQ',
    '.QtQtttQtttttQtQ',
    '.QQttQQtttQQtttQ',
    '.QtttQQtQQtQQttQ',
    '.QQQQ..QQQ..QQQQ',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  friends: [
    '................',
    '...BBB....RRR...',
    '..BbbbB..RrrrR..',
    '..BtttB..RtttR..',
    '..BtktB..RtktR..',
    '..BtttB..RtttR..',
    '...BB......RR...',
    '..BbbbB..RrrrR..',
    '.BbbbbbBRrrrrrR.',
    '.BbNbbbBRrrNrrR.',
    '.BbbbbbBRrrrrrR.',
    '.BBBBBBBRRRRRRR.',
    '................',
    '................',
    '................',
    '................',
  ],
  rot: [
    '................',
    '.....yyyyy......',
    '...yyhhhhhyy....',
    '..yhy.....yhy...',
    '..yy.......YY.Y.',
    '.yy.........YYY.',
    '.yy........YYYY.',
    '.yy.............',
    '.............RR.',
    '.RRRR........RR.',
    '.RRR.........RR.',
    '.R.RR.......RR..',
    '....RRr...rRR...',
    '.....RRrrrRR....',
    '.......RRR......',
    '................',
  ],
  cog: [
    '................',
    '.......YY.......',
    '...YY.YhhY.YY...',
    '...YhYyyyyYhY...',
    '....YyyyyyyY....',
    '..YYyyYYYYyyYY..',
    '.YhyyY....YyyhY.',
    '..YyyY.Rr.YyyY..',
    '..YyyY.RR.YyyY..',
    '.YhyyY....YyyhY.',
    '..YYyyYYYYyyYY..',
    '....YyyyyyyY....',
    '...YhYyyyyYhY...',
    '...YY.YhhY.YY...',
    '.......YY.......',
    '................',
  ],
  fs: [
    '................',
    '.yyyy......yyyy.',
    '.yhy........yhy.',
    '.yy..........yy.',
    '.y............y.',
    '................',
    '.....RRRRRR.....',
    '.....R....R.....',
    '.....R....R.....',
    '.....RRRRRR.....',
    '................',
    '.y............y.',
    '.yy..........yy.',
    '.yhy........yhy.',
    '.yyyy......yyyy.',
    '................',
  ],
  snd: [
    '................',
    '................',
    '..........R.....',
    '.....YY....R....',
    '....YhY..R..R...',
    '..YYyyY...R.R...',
    '.YhyyyY.R..R.R..',
    '.YyyyyY..R.R.R..',
    '.YyyyyY..R.R.R..',
    '.YyyyyY.R..R.R..',
    '..YYyyY...R.R...',
    '....YyY..R..R...',
    '.....YY....R....',
    '..........R.....',
    '................',
    '................',
  ],
};

const uiCache = {};
/** A menu / HUD control icon from the Runestone set, falling back to the item art. */
export function uiIconURL(name) {
  if (!UI_ART[name]) return iconURL(name);
  if (!uiCache[name]) uiCache[name] = make(UI_ART[name]).toDataURL();
  return uiCache[name];
}

export function heartCanvas(kind) {
  const c = document.createElement('canvas');
  c.width = 13;
  c.height = 10;
  const ctx = c.getContext('2d');
  const shape = [
    '..kkk...kkk..',
    '.kRRRk.kRRRk.',
    'kRrrrrkrrrRRk',
    'kRrwrrrrrrrRk',
    'kRrrrrrrrrrRk',
    '.kRrrrrrrrRk.',
    '..kRrrrrrRk..',
    '...kRrrrRk...',
    '....kRrRk....',
    '.....kRk.....',
  ];
  const empty = {
    k: '#15120f', R: '#2a1b1f', r: '#3a2429', w: '#4a2e34',
  };
  const full = { k: '#15120f', R: '#a8182e', r: '#ff3e5c', w: '#ffc2cc' };
  shape.forEach((row, y) => {
    for (let x = 0; x < 13; x++) {
      const ch = row[x];
      if (!ch || ch === '.') continue;
      let col;
      if (kind === 'full') col = full[ch];
      else if (kind === 'empty') col = empty[ch];
      else col = x < 6.5 ? full[ch] : empty[ch];
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  });
  return c;
}
