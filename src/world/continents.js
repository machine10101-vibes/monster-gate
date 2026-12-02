import { BIOMES, GRID, TILES } from './tiles.js';

/**
 * The world is a set of continents, each a grid of tiles in open ocean.
 *
 * Noreldin is the land the game is built on: the original 10 by 10 map (src/world/tiles.js).
 * Casindora is a second continent with twice as many tiles (20 by 10), surrounded by ocean. For now it is an
 * outline with its basic environments; nothing on it is built yet.
 */

/** Casindora, drawn in biome codes (see BIOMES in tiles.js). S is sea. North is up. */
const CASINDORA_CODES = [
  'SSSSSSSSSSSSSSSSSSSS',
  'SSSSSSVVPSSSSPIIISSS',
  'SSSSFVVVPPSSPPIIIISS',
  'SSSJJFVPPFLLPMIFFFCS',
  'SSJJJFFMMMRMMFFFMMCS',
  'SSJJFFMMMRMMMFWWWCSS',
  'SSSJFFMMHRHMWWEECSSS',
  'SSSSHHHHHCSSEEEECSSS',
  'SSSSSSHCCSSSSSECSSSS',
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

export const CONTINENTS = [noreldin, casindora];
export const DEFAULT_CONTINENT = noreldin.id;

export function continentById(id) {
  return CONTINENTS.find((c) => c.id === id) || noreldin;
}

/** Tiles that are land (not open sea). */
export const landTiles = (continent) => continent.tiles.filter((t) => t.biome !== 'sea');
