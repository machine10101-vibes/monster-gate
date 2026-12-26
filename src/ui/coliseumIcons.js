import { ARENA_STATES, SHRINE_POWERS } from '../data/arenaSkills.js';

/**
 * The small signs of what a fighter is under and what a shrine holds, drawn pixel by pixel: `#` the sign's colour, `+`
 * its light, `-` its shade.
 */
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const POWER = Object.fromEntries(Object.entries(SHRINE_POWERS).map(([id, p]) => [id, hex(p.color)]));
const SWORD = ['.......++', '......+##', '.....+##.', '....+##..', '#..+##...', '##+##....', '.###.....', '.-##-....', '#-..#....'];
const SHIELD = ['#########', '#++++##-#', '#+###-#-#', '#+##--#-#', '#+###-#-#', '#+###-#-#', '.#+##-#-.', '..#+#--..', '...###...'];
const BOLT = ['....+##..', '...+##...', '..+##....', '.+#####..', '...+##...', '..+##....', '.+##.....', '.+#......', '.+.......'];
const HEART = ['.........', '.##...##.', '#++#.####', '#+#######', '########-', '.######-.', '..####-..', '...##-...', '....-....'];
const FLAME = ['....#....', '...##....', '...###.#.', '.#.####..', '.###+###.', '####++##.', '###+++##-', '.##+++#-.', '..#++#-..'];
const DROP = ['....+....', '....#....', '...+#....', '...+##...', '..+###...', '..+####..', '.+#####-.', '.+####--.', '..###--..'];
const FLAKE = ['....+....', '.+..#..+.', '..#.#.#..', '...###...', '+###+###+', '...###...', '..#.#.#..', '.+..#..+.', '....+....'];
const STAR = ['....+....', '....#....', '...+#....', '####+####', '.##+###-.', '..#####..', '..##.##..', '.##...#-.', '.#.....-.'];
const TARGET = ['...###...', '.##...##.', '.#..+..#.', '#...+...#', '#.++#++.#', '#...+...#', '.#..+..#.', '.##...##.', '...###...'];
const HOOD = ['...###...', '..#####..', '.##---##.', '.#-----#.', '##+-.-+##', '##-----##', '.##---##.', '.#######.', '####.####'];
const WINGS = ['.........', '#......#.', '+#....+#.', '++#..++#.', '.++#..++#', '++#..++#.', '+#....+#.', '#......#.', '.........'];
const THORN = ['....#....', '#...#...#', '.#..#..#.', '..#+++#..', '###+-+###', '..#+++#..', '.#..#..#.', '#...#...#', '....#....'];
const FLASK = ['...###...', '....-....', '...#.#...', '...#.#...', '..#...#..', '.#+###+#.', '.#+####-.', '.######-.', '..#####..'];
const FANG = ['##.....##', '#+#...#+#', '#+#...#+#', '.##...##.', '.##...##.', '..#...#..', '..-...-..', '.........', '....+....'];
const HELM = ['...###...', '..#++##..', '.#+####-.', '.#+####-.', '.#-----#.', '.##-#-##.', '.##-#-#-.', '.##-#-#-.', '..#...-..'];

const ARROW = ['......+##', '......-##', '.....#-.+', '....#+...', '...#+....', '#.#+.....', '##+......', '.##......', '###......'];
const PAW = ['.........', '..#...#..', '.+#...+#.', '.##.#.##.', '#..###..#', '+#+####+#', '..#####..', '..##-##..', '..-...-..'];
const EYE = ['.........', '...###...', '.##+++##.', '#++...++#', '#+..#..+#', '#++...++#', '.##+++##.', '...###...', '.........'];
const GLASS = ['#########', '.#+++++#.', '..#+++#..', '...#+#...', '....#....', '...#+#...', '..#.+.#..', '.#.+++.#.', '#########'];

/** Two blades crossed: a blow through an opening. */
const CLAWS = ['+#.....#+', '##+...+##', '.##+.+##.', '..##+##..', '...###...', '..##+##..', '.##+.+##.', '-#+...+#-', '--.....--'];
const CROWN = ['.........', '#...+...#', '#...#...#', '##.+##.##', '#+#+##+##', '#++####-#', '.#+###--.', '.#######.', '.-------.'];

const CUP = ['.+######.', '##+####-#', '#.+####-#', '##+####-#', '..+###-..', '...###...', '....#....', '...+#-...', '..+###-..'];

const SIGNS = {
  might: [SWORD, POWER.might], ward: [SHIELD, POWER.ward], guard: [SHIELD, POWER.ward], haste: [WINGS, '#ffe08a'], rush: [BOLT, POWER.haste], mend: [HEART, POWER.mend], renew: [HEART, POWER.mend],
  stun: [STAR, '#ffd84a'], slow: [FLAKE, '#8fd8ff'], mark: [TARGET, '#ff6a5a'], burn: [FLAME, '#ff8a2a'], poison: [DROP, '#7fdc4a'], iron: [HELM, '#c8d0dc'], hide: [HOOD, '#a48cff'], dance: [HOOD, '#a48cff'],
  edge: [CLAWS, '#ffd23f'], bleed: [DROP, '#ff5a5a'],
  swift: [SWORD, '#d8e4ff'], thorns: [THORN, '#9adf5a'], drink: [FLASK, '#5fe0b0'], venom: [FANG, '#9af05a'],
};
/** A shrine's sign, which goes by the power's own name where a state of the same name means something else. */
const SHRINE = { might: SIGNS.might, ward: SIGNS.ward, haste: SIGNS.rush, mend: SIGNS.mend };

const drawn = new Map();
function draw([rows, color]) {
  const key = rows.join('') + color;
  if (drawn.has(key)) return drawn.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 11;
  const ctx = c.getContext?.('2d');
  let url = '';
  if (ctx) {
    const cells = [];
    rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') cells.push([x + 1, y + 1, ch]); }));
    // A dark edge all round, so a sign reads on any ground.
    ctx.fillStyle = '#0b0810';
    for (const [x, y] of cells) ctx.fillRect(x - 1, y - 1, 3, 3);
    for (const [x, y, ch] of cells) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
      if (ch === '#') continue;
      ctx.fillStyle = ch === '+' ? 'rgba(255,255,255,0.62)' : 'rgba(0,0,0,0.42)';
      ctx.fillRect(x, y, 1, 1);
    }
    url = c.toDataURL?.() || '';
  }
  drawn.set(key, url);
  return url;
}
const image = (sign, cls) => `<img class="col-ic${cls ? ` ${cls}` : ''}" src="${draw(sign)}" alt="" draggable="false">`;
/** What a wound came of, where it was no skill (server/pvp.js sourceOf). */
const WOUNDS = { weapon: [SWORD, '#e2dccb'], shot: [ARROW, '#e8c98a'], pet: [PAW, '#d8a468'], sudden: [GLASS, '#ff8a5c'] };
export const woundIcon = (k, cls = '') => (WOUNDS[k] ? image(WOUNDS[k], cls) : '');
/** Somebody is watching. */
export const eyeIcon = () => image([EYE, '#ffe9b8'], 'col-eye');
/** The Colosseum Cup. */
export const cupIcon = (cls = '') => image([CUP, '#ffcf4a'], `col-cup${cls ? ` ${cls}` : ''}`);
/** By a champion's name, so nobody takes them for another hunter. */
export const championMark = (f) => (f?.champion ? image([CROWN, '#ffcf4a'], 'col-champ').replace('alt=""', 'alt="Champion" title="One of the Colosseum\'s champions"') : '');
export const stateIcon = (kind, cls = '') => (SIGNS[kind] ? image(SIGNS[kind], cls) : '');
export const powerIcon = (power, cls = '') => (SHRINE[power] ? image(SHRINE[power], cls) : '');
export const powerColor = (power) => POWER[power] || '#ffffff';
export const stateName = (kind) => ARENA_STATES[kind]?.name || '';
