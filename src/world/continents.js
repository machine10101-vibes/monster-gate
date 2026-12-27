import { BIOMES, GRID, TILES } from './tiles.js';
import { REGION, REGION_TILES } from '../data/falenstineCountry.js';

/**
 * The world is a set of continents, each a grid of tiles in open ocean.
 *
 * Noreldin is the land the game is built on: the original 10 by 10 map (src/world/tiles.js).
 * Casindora is a second continent with twice as many tiles (20 by 10), surrounded by ocean. For now it is an
 * outline with its basic environments; nothing on it is built yet.
 */

/**
 * Which continent a place in the open world belongs to, by its x: Noreldin's grid ends at 864 and Casindora's begins at
 * 1152, with open sea between.
 */
export const SEAM_X = 1008;
export const continentAt = (x) => (x >= SEAM_X ? 'casindora' : 'noreldin');

/** Casindora, drawn in biome codes (see BIOMES in tiles.js). S is sea. North is up. */
const CASINDORA_CODES = [
  'SSSSSSSSSSSSSSSSSSSS',
  'SSSSSSVVPSSSSPIIISSS',
  'SSSSFVVVPPSSPPIIIISS',
  'SSSJJFVPPFLLPMIFFFCS',
  'SSJJJFFMMMRMMFFFMMCS',
  'SSJJFFMMMRMMMFWWWCSS',
  'SSSJFFMMHRHMWWEECSSS',
  'SSSSHHHOOCSSEEEECSSS',
  'SSSSSSHOOSSSSSECSSSS',
  'SSSSSSSSSSSSSSSSSSSS',
];

/** Names for generated tiles, by biome. The pick is fixed by position, so a tile always has the same name. */
const WORDS = {
  sea: ['Open Water', 'Whale Deep', 'Glass Water', 'Far Tide', 'Grey Swell', 'Kelp Deep', 'Silver Reach', 'Lantern Sea', 'Storm Water', 'Quiet Deep', 'Pale Current', 'Long Swell'],
  peaks: ['Stormcrown', 'Ironspine', 'Highfang', 'Greywatch', 'Skyhold', 'Thundertor', 'Crownfall', 'Frostspire'],
  arctic: ['Whitehaven', 'Rimegate', 'Glasswind', 'Snowmantle', 'Icebound', 'Pale Reach', 'Frostmere'],
  volcanic: ['Emberfall', 'Ashmaw', 'Cinderscar', 'Blackforge', 'Sulphur Rise', 'Smokehollow'],
  forest: ['Oldroot', 'Greenhallow', 'Thornwood', 'Mossgrove', 'Highleaf', 'Duskwood', 'Ferngate', 'Wyrmwood'],
  jungle: ['Vinehollow', 'Sunfern', 'Parrotmere', 'Lianawood', 'Mistcanopy', 'Tanglewild', 'Orchidreach', 'Rainspire'],
  meadow: ['Goldfield', 'Larkmead', 'Windgrass', 'Cloverdown', 'Honeyleas', 'Brightfold', 'Skylark', 'Amberlea'],
  river: ['Silverbend', 'Swiftwater', 'Reedfall', 'Twinfords', 'Heronrun'],
  lake: ['Mirrorlake', 'Heronmere', 'Stillwater'],
  waste: ['Dustmarch', 'Ironbarren', 'Redrock', 'Scarwaste'],
  desert: ['Sunscar', 'Saltdune', 'Goldsand', 'Mirage Flats', 'Bleachbone', 'Hotwind'],
  marsh: ['Mireholm', 'Bogwater', 'Reedmoor', 'Gloamfen', 'Toadmere'],
  coast: ['Pearl Strand', 'Driftwood Bay', 'Saltharbor', 'Seashell Reach', 'Gulltide', 'Tidemark'],
};

function buildContinent({ id, name, codes, blurb, tileId, seedBase }) {
  const rows = codes.length;
  const cols = codes[0].length;
  const tiles = [];
  const used = new Set();
  const at = (tx, tz) => (tx < 0 || tz < 0 || tx >= cols || tz >= rows ? null : tiles[tz * cols + tx]);
  for (let tz = 0; tz < rows; tz++) {
    if (codes[tz].length !== cols) throw new Error(`${name} row ${tz} is not ${cols} tiles`);
    for (let tx = 0; tx < cols; tx++) {
      const code = codes[tz][tx];
      const biome = BIOMES[code];
      if (!biome) throw new Error(`Unknown biome ${code} in ${name}`);
      const list = WORDS[biome.id] || WORDS.sea;
      let label = '';
      for (let k = 0; k < list.length; k++) {
        const cand = list[(tx * 5 + tz * 3 + k) % list.length];
        if (!used.has(cand)) {
          label = cand;
          break;
        }
      }
      if (!label) label = `${list[(tx + tz) % list.length]} ${tx + 1}-${tz + 1}`;
      used.add(label);
      tiles.push({
        id: tileId(tx, tz),
        continent: id,
        tx,
        tz,
        n: tz * cols + tx + 1,
        code,
        biome: biome.id,
        biomeName: biome.name,
        color: biome.color,
        name: label,
        blurb: `${biome.blurb} Mapped, not built yet.`,
        built: false,
        painted: true,
        kind: 'planned',
        seed: seedBase + tz * 17 + tx * 13,
        at,
      });
    }
  }
  return { id, name, cols, rows, tiles, blurb, at };
}

const noreldin = {
  id: 'noreldin',
  name: 'Noreldin',
  cols: GRID,
  rows: GRID,
  tiles: TILES,
  blurb: 'The continent the game is built on: Oakhollow, Gilantre, the Northern Jungle, the peaks, the deserts and the shores around them.',
};

const casindora = buildContinent({
  id: 'casindora',
  name: 'Casindora',
  codes: CASINDORA_CODES,
  seedBase: 9000,
  tileId: (tx, tz) => `c${tx}-${tz}`,
  blurb: 'A second continent, twice the size of Noreldin. Volcanic highlands in the northwest, an arctic cape in the northeast, jungle in the west, central meadows and forest around a river and lake, badlands and desert in the southeast, and marsh in the southwest, all in open ocean.',
});

/**
 * Casindora sits east of Noreldin in the one world: its tile (cx, cz) is world tile (CASINDORA_TX0 + cx, cz), so
 * its tiles have their own corners in the open world (see falenstineLand.js).
 */
export const CASINDORA_TX0 = 12;

/** Falenstine fills Casindora's tiles (7, 7) to (8, 8) on the south coast, with country on the tiles around it. */
const FALENSTINE_TILES = [
  [7, 7, 'Castle Falenstine', 'The royal castle, its ward and the avenue to the market. Falenstine stands on Casindora\'s south coast, around a harbor inlet.'],
  [8, 7, 'Falenstine East', 'The barracks yard, the temple quarter and the guild hall, behind the city wall.'],
  [7, 8, 'Falenstine Harbor', 'The craft quarter and the west quay of the royal harbor, with the harbor fort across the channel.'],
  [8, 8, 'Falenstine Docks', 'The east quay where the royal galleon moors, the customs house and the lighthouse on the east arm.'],
];
for (const [cx, cz, name, blurb] of FALENSTINE_TILES) {
  const t = casindora.at(cx, cz);
  Object.assign(t, { name, blurb, built: true, painted: false, kind: 'falenstine', biome: 'town', biomeName: 'Town', color: '#e6c36a' });
}
// The country around the city: the King's Road north to the downs, the farms, the woods and Saltwick on the west shore.
REGION_TILES.forEach((names, row) => {
  names.forEach((name, col) => {
    const t = casindora.at(REGION.cx0 + col, REGION.cz0 + row);
    if (t.kind === 'falenstine') return;
    Object.assign(t, {
      name,
      blurb: `Country around Falenstine: roads, farms, woods and the sea. Part of the Falenstine Marches.`,
      built: true,
      painted: false,
      kind: 'falenstine',
      biome: 'meadow',
      biomeName: 'Marches',
      color: '#9fbf6a',
    });
  });
});
for (const t of casindora.tiles) {
  t.gx = CASINDORA_TX0 + t.tx;
  t.gz = t.tz;
}

export const CONTINENTS = [noreldin, casindora];
export const DEFAULT_CONTINENT = noreldin.id;

export function continentById(id) {
  return CONTINENTS.find((c) => c.id === id) || noreldin;
}

/** Tiles that are land (not open sea). */
export const landTiles = (continent) => continent.tiles.filter((t) => t.biome !== 'sea');
