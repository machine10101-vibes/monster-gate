import { hash2 } from '../engine/voxel.js';
import { casindoraTownModels } from './casindoraTownModels.js';
import { spawnRealmFolk } from '../entities/ambient.js';

/**
 * The settlements of Casindora, dressed onto their pads (src/data/casindora.js, PADS entries with a `town`): the
 * dwarven outskirt towns round Mount Durnhal, the elven city of Sylvaranth and the forest towns, the orc village of
 * Gor'Thrak and the war camps, the cyclops camps, Saltmere the fishing village and Copperhold the mining town. Each
 * gets its buildings and props from the tile's own heights, and its folk, made one a frame once the tile is in the
 * world. The orc war camps are guarded by orcs and dark raiders in solo play (World 1 runs only server monsters).
 */

const TAU = Math.PI * 2;
const pick = (list, k) => (Array.isArray(list) && list.length ? (Array.isArray(list[0]) ? list[Math.abs(k) % list.length] : list) : null);

/* --------------------------------------------------------------- the folk --------------------------------------------------------------- */

const DWARF = (n, tunic, extra = {}) => ({
  skin: [0xe8b894, 0xd8a47c, 0xc89068, 0xf0c4a0][n % 4],
  hair: [0x8a3a1a, 0xc8782a, 0x3a2a1e, 0xb8b4ac, 0x5a3a22, 0xe0c890][n % 6],
  hairStyle: n % 2 ? 'long' : 'short',
  tunic,
  sleeve: 0x8a7a62,
  pants: 0x3a3028,
  boots: 0x241a12,
  belt: true,
  beard: true,
  seed: 1200 + n,
  ...extra,
});
const ELF = (n, tunic, extra = {}) => ({
  skin: [0xf0d8c4, 0xe6c8b0, 0xf4e0d0, 0xdcc0a4][n % 4],
  hair: [0xe8e8f0, 0xd8b04a, 0x2a2a3a, 0xc8d8e8, 0x8a5a2a][n % 5],
  hairStyle: 'short',
  hairLen: 10 + (n % 3) * 2,
  ears: 'elf',
  tunic,
  sleeve: [0xd8dde8, 0x2e6a3a, 0xe8e0c8][n % 3],
  pants: [0x1e3a5c, 0x3a3020, 0x2a4a2a][n % 3],
  boots: [0xc8ccd6, 0x5a4a30][n % 2],
  belt: true,
  seed: 1400 + n,
  ...extra,
});
const ORC = (n, tunic, extra = {}) => ({
  skin: [0x6a8a3a, 0x5a7a34, 0x7a9442, 0x587040][n % 4],
  hair: [0x1a1a14, 0x2a2018, 0x3a2a1a][n % 3],
  hairStyle: 'messy',
  tusks: true,
  eye: 0xc8a020,
  tunic,
  sleeve: [0x5a4030, 0x4a3a2a][n % 2],
  pants: 0x3a2a1e,
  boots: 0x2a1e14,
  belt: true,
  bracer: true,
  seed: 1600 + n,
  ...extra,
});
const CYCLOPS = (n, tunic, extra = {}) => ({
  skin: [0xb8a890, 0x9aa0a8, 0xc89a78][n % 3],
  hair: [0x2a2018, 0x4a3a2a, 0x1a1a1a][n % 3],
  hairStyle: 'bald',
  eyes: 'one',
  eye: 0xc83a1a,
  tunic,
  sleeve: [0x8a6a48, 0x7a5c3e][n % 2],
  pants: 0x5a4430,
  boots: 0x3a2a1e,
  belt: true,
  beard: n % 2 === 0,
  seed: 1800 + n,
  ...extra,
});
const HUMAN = (n, tunic, extra = {}) => ({
  skin: [0xe8c0a0, 0xd8a47c, 0xb8805a, 0xf0d0b8, 0x8a5a3a][n % 5],
  hair: [0x3a281c, 0x8a5a2a, 0x1a1410, 0xc8a050, 0x6a6a6a][n % 5],
  hairStyle: n % 3 === 0 ? 'messy' : 'short',
  tunic,
  sleeve: [0xd8ccb0, 0x8a7a62, 0x5a6a7a][n % 3],
  pants: [0x3a3028, 0x2a3a4a, 0x4a3a2a][n % 3],
  boots: 0x2a1e14,
  belt: true,
  seed: 2000 + n,
  ...extra,
});

/**
 * Who lives where: [key, name, title, dx, dz (cells from the pad's middle), look, lines, scale]. The look builders
 * above fill in the rest of each person's colouring.
 */
export const SETTLEMENT_FOLK = {
  kragmor: [
    ['halvar', 'Halvar Ironbrow', 'Reeve of Kragmor', 0, 4, DWARF(0, 0x6a3a2a, { hat: 'cap', hatColor: 0x8a6a2a }), [
      'Kragmor feeds the Hold. Grain up the King\'s Road, stone down it, and ale both ways.',
      'The Highland Road runs east to the ice from here. Mind the wolves past Glasmere.',
    ]],
    ['bera', 'Bera Quarryhand', 'Stonecutter', -8, -2, DWARF(1, 0x4a4a52, { apron: 0x2a2420 }), [
      'Every block of the Durnhal Gate came out of the hills round Kragmor. My great-grandmother cut the lintel.',
    ]],
    ['tofi', 'Tofi Barleybeard', 'Brewer', 8, -1, DWARF(2, 0x7a4a2a, { apron: 0xd8c8b0 }), [
      'Highmead barley, Skymere water, Kragmor patience. That is the whole secret.',
    ]],
    ['oskar', 'Oskar Shieldwall', 'Town Guard', -3, 9, DWARF(3, 0x4a4c52, { bracer: true }), [
      'Orcs from the ash country raid the far farms some summers. They do not raid Kragmor twice.',
    ]],
  ],
  grimhollow: [
    ['ulfa', 'Ulfa Coalbreath', 'Smelter', 0, 3, DWARF(4, 0x3e3a38, { apron: 0x2a2420, bracer: true }), [
      'Grimhollow smelts what the Deepdelve digs. You can taste the smoke from the King\'s Road.',
      'They say the King has opened the Deep Road under the Gate. Brave hunters only. Or foolish ones.',
    ]],
    ['bodvar', 'Bodvar Grimm', 'Elder', -7, -2, DWARF(5, 0x2a3a6a, { hat: 'hood', hatColor: 0x2a3a6a }), [
      'The Deeps under Durnhal go down further than any map. My grandfather walked them for forty years and never saw the bottom.',
    ]],
    ['runa', 'Runa Ashkettle', 'Cook', 7, -3, DWARF(6, 0x7a5a3a, { apron: 0xd8c8b0 }), [
      'Mushroom stew from the glowcaps of the Deeps. Do not ask which ones. Just eat.',
    ]],
  ],
  ironhearth: [
    ['dagny', 'Dagny Ironhearth', 'Master Smith', -4, 4, DWARF(7, 0x3e3a38, { apron: 0x2a2420, bracer: true }), [
      'This forge was lit with a coal from the Great Forge of Durnhal. It has the same fire in it.',
      'Glasmere water quenches true. That is why Ironhearth stands where it does.',
    ]],
    ['keld', 'Keld Lakewatcher', 'Ferryman', 6, 2, DWARF(8, 0x2a4a6a, { hat: 'cap', hatColor: 0x2a4a6a }), [
      'Dwarves do not swim. Dwarves row. There is a difference, and it is dignity.',
    ]],
    ['sif', 'Sif Delvestone', 'Prospector', 0, -6, DWARF(9, 0x4a5a3a), [
      'The Deepdelve canyon runs right past us to the Hold. Iron in the benches, and worse things in the adits.',
    ]],
  ],
  sylvaranth: [
    ['aerendil', 'Lord Aerendil', 'Lord of Sylvaranth', 0, -8, ELF(0, 0x2a5a8a, { hat: 'crown', hatColor: 0xc8d8e8 }), [
      'Sylvaranth was old when the dwarves first knocked on the mountain. We remember the first snow on the Frostvein.',
      'Walk softly under our trees, hunter. They listen.',
    ]],
    ['lirien', 'Lirien Moonwhisper', 'Keeper of the Moonwell', 3, 2, ELF(1, 0xd8dde8), [
      'The moonwell shows what the stars see. Tonight it shows you, standing a little too close.',
    ]],
    ['faelar', 'Faelar Swiftbow', 'Warden', -10, 5, ELF(2, 0x2e6a3a, { bracer: true }), [
      'Cyclopes camp on the ice to the north. They throw boulders the size of your house. Keep your distance.',
    ]],
    ['ilyra', 'Ilyra Silverleaf', 'Weaver', 9, 4, ELF(3, 0x6a3a8a), [
      'This cloth is spun from moon-moth silk. It keeps the rain off and the sorrow out.',
    ]],
    ['thaon', 'Thaon Starglass', 'Scholar', 7, -5, ELF(4, 0x2a3a6a, { hat: 'hood', hatColor: 0x2a3a6a }), [
      'The dwarves dig down for treasure. We look up for it. Both of us are usually disappointed.',
    ]],
    ['naeris', 'Naeris Dawnpetal', 'Gardener', -6, -3, ELF(5, 0x4a7a3a, { apron: 0x7a9a5a }), [
      'Every flower in Sylvaranth was planted by hand. Some of them by my hand, three hundred years ago.',
    ]],
  ],
  elandor: [
    ['caelith', 'Caelith Fernsong', 'Elder of Elandor', 0, 3, ELF(6, 0x2e6a3a, { hat: 'hood', hatColor: 0x2e6a3a }), [
      'Elandor watches the western forest for the city. Nothing walks the Greenway that we do not see.',
    ]],
    ['miravel', 'Miravel Thornbriar', 'Herbalist', -5, -2, ELF(7, 0x6a8a3a), [
      'The Temple of the Vine lies west of here, deep in the jungle. The vines there are older than the temple.',
    ]],
    ['eolan', 'Eolan Greenshade', 'Ranger', 5, -3, ELF(8, 0x3a5a2a, { bracer: true }), [
      'Orcs on the ash plain to the north. Their war camps grow every season.',
    ]],
  ],
  thalindel: [
    ['saelis', 'Saelis Brookmantle', 'Elder of Thalindel', 0, 3, ELF(9, 0x2a5a8a), [
      'Thalindel is the last town before the marsh. The Mirewater carries our songs to the sea.',
    ]],
    ['ondrel', 'Ondrel Leafwhistle', 'Bowyer', -5, -2, ELF(10, 0x5a4a2a, { apron: 0x7a6a4a }), [
      'Yew from the forest edge, string from the moon-moths. A Thalindel bow never warps.',
    ]],
    ['yaviel', 'Yaviel Softstep', 'Scout', 5, -2, ELF(11, 0x2e4a3a), [
      'The Westway runs south to Falenstine. The humans there have built a sewer under their city. We do not ask why.',
    ]],
  ],
  gorthrak: [
    ['grommash', 'Grukk Ironjaw', "Chieftain of Gor'Thrak", 0, -6, ORC(0, 0x5a2a1a, { hat: 'crown', hatColor: 0x8a8a8a }), [
      "Gor'Thrak trades with the dwarves. The war camps on the ash plain do not. Their fight is not ours.",
      'You hunt monsters? Good. Orcs respect a hunter. Do not hunt orcs, and we will get along.',
    ]],
    ['zugra', 'Zugra Bonereader', 'Shaman', -7, 2, ORC(1, 0x3a4a2a, { hat: 'hood', hatColor: 0x3a2a1a }), [
      'The bones say the deep places under the mountain are waking. The bones are rarely wrong. The dwarves always are.',
    ]],
    ['brakka', 'Brakka Anvilfist', 'Smith', 7, 2, ORC(2, 0x3e3a38, { apron: 0x2a2420 }), [
      'Copper from the Bluff, iron from the dwarves, sweat from me. Orc steel.',
    ]],
    ['muzga', 'Muzga Stewpot', 'Cook', 3, 6, ORC(3, 0x7a5a3a, { apron: 0xb8a888 }), [
      'Sandworm tail stew. Chewy. Good for the tusks.',
    ]],
    ['krag', 'Krag Two-Axes', 'Warrior', -4, 8, ORC(4, 0x4a3a2a), [
      'The cyclopes on the mesa think they own the dunes. One day we show them otherwise.',
    ]],
  ],
  frostgaze: [
    ['hrimgar', 'Hrimgar', 'Cyclops Chief', -6, -2, CYCLOPS(1, 0x6a7a8a), [
      'SMALL ONE. Why you come to Frostgaze? Ice is ours. Lake is ours. Fish is ours.',
      'You not afraid? ...Good. Hrimgar like that. Sit. Not on Hrimgar\'s rock.',
    ]],
    ['skadda', 'Skadda', 'Boulder-Thrower', 6, -1, CYCLOPS(0, 0x5a6a7a), [
      'Skadda throw rock across whole lake. Skadda show you. ...No? Small ones never want to see.',
    ]],
  ],
  cindereye: [
    ['brontes', 'Brontes', 'Cyclops Forgemaster', 5, 8, CYCLOPS(2, 0x4a2a1a, { apron: 0x2a2420 }), [
      'Brontes forge in mountain-fire. Dwarves forge in little fire. Brontes\' hammer is bigger than dwarf.',
      'One eye see better than two. Two eyes argue.',
    ]],
    ['ashka', 'Ashka', 'Fire-Watcher', -6, -1, CYCLOPS(0, 0x6a3a2a), [
      'Ashka watch the burning river. When it runs fast, mountain is angry. Today mountain is only grumpy.',
    ]],
  ],
  oneye: [
    ['gorm', 'Old Gorm', 'Cyclops Elder', 5, 8, CYCLOPS(1, 0x8a6a48), [
      'Gorm remember when the orcs were small. Now orcs are... still small. But louder.',
      'Sand gets in eye. Only one eye. Very bad.',
    ]],
    ['tharra', 'Tharra', 'Hunter', -6, -1, CYCLOPS(2, 0x7a5c3e, { bracer: true }), [
      'Tharra hunt sandworm with bare hands. Small one hunt with little sword? Brave. Or silly.',
    ]],
  ],
  saltmere: [
    ['wenna', 'Wenna Saltmere', 'Harbourmistress', 0, 3, HUMAN(0, 0x2a4a6a, { hat: 'cap', hatColor: 0x2a4a6a }), [
      'Saltmere sends fish up the East Way to Falenstine every morning. Every morning, rain or storm.',
    ]],
    ['gil', 'Old Gil', 'Net-Mender', -6, -1, HUMAN(1, 0x8a7a5a, { hat: 'straw' }), [
      'Forty years mending nets. The fish never thank me, but the fishers sometimes do.',
    ]],
    ['tamsin', 'Tamsin Reedwater', 'Fisher', 6, -2, HUMAN(2, 0x5a7a8a), [
      'The tuna run past the point in autumn. Biggest you ever saw. My father caught one taller than him.',
    ]],
    ['corwin', 'Corwin Tidewell', 'Boatwright', 3, -6, HUMAN(3, 0x6a5a3a, { apron: 0x8a7a5a }), [
      'A good boat is built twice: once on the slip, and once in your head the winter before.',
    ]],
  ],
  copperhold: [
    ['berric', 'Foreman Berric', 'Mine Foreman', 0, -6, HUMAN(4, 0x5a4a2a, { hat: 'cap', hatColor: 0xd0a040 }), [
      'The Copperhold Deep Mine goes down under the Bluff. Copper and iron near the top, mithril and adamite below.',
      'Below that? Titanium, platinum, rune, even dragonite in the Motherlode. And the beetles that guard it.',
    ]],
    ['hesta', 'Hesta Coalbright', 'Assayer', -7, 2, HUMAN(0, 0x3a4a5a, { hat: 'hood', hatColor: 0x3a4a5a }), [
      'Bring me any ore and I can tell you where in the Deep Mine it came from. Every gallery has its own colour.',
    ]],
    ['dunstan', 'Dunstan Hammerfall', 'Smith', 7, 2, HUMAN(1, 0x3e3a38, { apron: 0x2a2420, bracer: true }), [
      'Copperhold picks are the best on Casindora. Dwarves say otherwise, but dwarves say a lot of things.',
    ]],
    ['molly', 'Molly Lampwick', 'Lamp-Keeper', 3, 5, HUMAN(2, 0x7a3a2a), [
      'Never go into the Deep Mine without a lamp. Never. The dark down there is hungry.',
    ]],
    ['pike', 'Pike', 'Mine Guard', -3, 7, HUMAN(3, 0x4a4c52, { bracer: true }), [
      "Orcs from Gor'Thrak trade with us, mostly. The war camps don't. We keep the gate watched.",
    ]],
  ],
};

/** NPC scale by people. */
const SCALE = { dwarf: 0.74, elf: 1.04, 'elf-city': 1.04, 'orc-village': 1.1, cyclops: 2.5, fishing: 1, mining: 1 };

/* --------------------------------------------------------------- dressing --------------------------------------------------------------- */

/**
 * Dress one settlement pad. `o` is the tile's dressing context from casindoraDress.js (tile-local positions; `lx, lz`
 * is the pad's middle, `hw, hd` its half sizes in cells).
 */
export function dressTown(p, o) {
  const T = casindoraTownModels();
  const { lx, lz, hw, hd, C, M, solid, put, data, idx } = o;
  const free = (x, z) => {
    if (!o.inTile(x, z)) return false;
    const i = idx(x, z);
    return !data.pathMask[i] && data.nearRoad[i] > 2.5 && !data.kind[i];
  };
  const spotFree = (x, z, r) => free(x, z) && free(x - r, z - r) && free(x + r, z - r) && free(x - r, z + r) && free(x + r, z + r);
  const face = (x, z) => Math.atan2(lx - x, lz - z);
  /** Points round an ellipse, each tried in turn; fn(x, z, a, k) places something there. */
  const ring = (n, rx, rz, r, fn, a0 = 0) => {
    let made = 0;
    for (let k = 0; k < n; k++) {
      const a = a0 + (k / n) * TAU;
      const x = lx + Math.cos(a) * rx;
      const z = lz + Math.sin(a) * rz;
      if (spotFree(x, z, r) && fn(x, z, a, k) !== false) made++;
    }
    return made;
  };
  const place = (parts, x, z, rot, scale, r, opts) => {
    if (!parts || !spotFree(x, z, Math.max(0.5, r * 0.7))) return false;
    solid(parts, x, z, rot, scale, r, opts);
    return true;
  };
  const folk = [];
  const kind = p.town;

  switch (kind) {
    case 'dwarf': {
      // A square with a well or a forge, stone houses facing it from the north and south, braziers and rune stones.
      if (p.id === 'ironhearth') {
        solid(C.greatForge, lx, lz - 3, 0, 1, 0);
        o.ctx.box(o.WX + lx, o.WZ + lz - 3, 5.5, 4);
        o.claim(lx, lz - 3, 7);
      } else if (p.id === 'kragmor') {
        solid(C.dwarfKing, lx, lz, 0, 0.42, 1.6);
      } else solid(M.well, lx, lz, 0, 1, 1.2);
      let v = p.id.length;
      for (const row of [-1, 1]) {
        for (let x = lx - hw + 6; x <= lx + hw - 6; x += 9.5) {
          const z = row < 0 ? lz - hd + 4.5 : lz + hd - 4.5;
          if (!spotFree(x, z, 3.6)) continue;
          if (p.id === 'ironhearth' && row < 0 && Math.abs(x - lx) < 9) continue;
          put(C.dwarfHouses[v++ % C.dwarfHouses.length], x, z, row < 0 ? 0 : Math.PI, 1);
          o.ctx.box(o.WX + x, o.WZ + z, 3.6, 2.8);
          o.claim(x, z, 5);
        }
      }
      for (const [dx, dz] of [[-hw + 3, 0], [hw - 3, 0], [-6, -4], [6, 4]]) place(C.brazier, lx + dx, lz + dz, 0, 1, 0.5);
      for (const [dx, dz, s] of [[-hw + 4, -5, 0], [hw - 4, 5, 1]]) place(C.runeStones[s], lx + dx, lz + dz, 0, 1, 0.8);
      for (const [dx, dz, k] of [[-9, 3, 0], [-10, 5, 1], [10, -3, 2], [11, -1, 3]]) place([M.barrel[0], M.crate[0], C.timber, C.blocks][k], lx + dx, lz + dz, k, 1, 0.6);
      if (p.id === 'kragmor') place(C.crane, lx + hw - 4, lz - 6, 0.6, 1, 1.4);
      // The working corners of a dwarf town: an ore cart and its heap, the smith's anvil and quench cask, dressed
      // stone and timber stacked for building, crocks by a door, a signpost where the lane comes in.
      for (const [parts, dx, dz, rot, r] of [
        [C.carts[p.id.length % C.carts.length], -hw + 5, 6.5, 0.4, 0.9],
        [C.orePiles[p.id.length % C.orePiles.length], -hw + 7.6, 7.6, 1.2, 0.8],
        [M.anvil, 4.2, -5.2, 0, 0.5],
        [M.barrel[1], 5.7, -5.8, 0, 0.5],
        [C.blocks, hw - 5, -7.2, 0.3, 1.1],
        [C.timber, -hw + 6, -7.6, Math.PI / 2, 1.1],
        [M.crate[1], hw - 7, 6.6, 0.8, 0.6],
        [M.barrel[0], hw - 5.6, 7.2, 0, 0.5],
        [M.pots[0], -4.6, 5.6, 0, 0.35],
        [M.pots[2], -5.6, 6.3, 0, 0.35],
        [M.cauldron, 7.4, 1.2, 0, 0.6],
        [M.sign, 3.2, hd - 1.6, 0, 0.3],
      ]) place(parts, lx + dx, lz + dz, rot, 1, r);
      break;
    }
    case 'elf-city':
    case 'elf': {
      const J = M.jungle || {};
      const city = kind === 'elf-city';
      const R = Math.min(hw, hd);
      // The moonwell at the heart, with lanterns round it.
      solid(pick(J.elvenMoonwell, 0), lx, lz, 0, 1, 2.6);
      o.claim(lx, lz, 4);
      ring(4, 5.6, 5.6, 0.4, (x, z, a) => solid(pick(J.elvenLantern, 0), x, z, a, 1, 0.2), Math.PI / 4);
      if (city) {
        // The hall on the far side from the road, towers at its shoulders, statues flanking its steps.
        const hz = lz - hd + 6;
        if (spotFree(lx, hz, 4)) {
          put(pick(J.elvenHall, 0), lx, hz, 0, 1);
          for (const s of [-3.2, 0, 3.2]) o.ctx.circle(o.WX + lx + s, o.WZ + hz, 3);
          o.claim(lx, hz, 8);
        }
        for (const s of [-1, 1]) {
          place(pick(J.elvenStatue, s > 0 ? 0 : 1), lx + s * 4.6, hz + 6.8, 0, 1, 0.6);
          place(pick(J.elvenTower, 0), lx + s * (hw - 4), lz - hd + 5, face(lx + s * (hw - 4), lz - hd + 5), 1, 1.9);
        }
        ring(9, R - 4, R - 4, 3, (x, z, a, k) => {
          if (Math.sin(a) < -0.55) return false;
          return place(pick(J.elvenHouse, k), x, z, face(x, z), 0.95 + (k % 2) * 0.06, 2.5);
        }, 0.3);
        ring(12, R - 9, R - 9, 0.6, (x, z, a, k) => (k % 3 === 0 ? place(pick(J.elvenBench, 0), x, z, face(x, z), 1, 0.5) : k % 3 === 1 ? place(pick(J.elvenPlanter, k), x, z, face(x, z), 1, 0.5) : false), 0.1);
        // A low white wall round the city, gated where the road comes in.
        ring(30, hw - 0.5, hd - 0.5, 1, (x, z, a) => place(pick(J.elvenWall, 0), x, z, -a - Math.PI / 2, 1, 0.9));
      } else {
        ring(6, R - 3.6, R - 3.6, 3, (x, z, a, k) => place(pick(J.elvenHouse, k), x, z, face(x, z), 0.95, 2.5), 0.5);
        ring(6, R - 8, R - 8, 0.5, (x, z, a, k) => (k % 2 ? place(pick(J.elvenPlanter, k), x, z, face(x, z), 1, 0.5) : place(pick(J.elvenBench, 0), x, z, face(x, z), 1, 0.5)), 0.2);
      }
      // Flowers along the edge.
      const flowers = [J.orchids, J.heliconia, J.ferns, J.hibiscus];
      ring(city ? 28 : 16, hw - 2, hd - 2, 0.4, (x, z, a, k) => {
        const parts = pick(flowers[k % 4], k);
        if (parts) put(parts, x, z, k * 1.3, 0.8, { cover: true, detail: true });
      }, 0.05);
      break;
    }
    case 'orc-village':
    case 'orc-camp': {
      const village = kind === 'orc-village';
      // A palisade of sharpened stakes round the edge, gapped where a road comes through.
      const stakes = village ? 34 : 18;
      ring(stakes, hw - 1, hd - 1, 0.6, (x, z, a, k) => place(pick(M.orcSpikes, k), x, z, a, 1, 0.6));
      // Huts facing the fire.
      const R = Math.min(hw, hd);
      ring(village ? 6 : 2, R * 0.58, R * 0.58, 2.2, (x, z, a, k) => place(pick(M.orcHuts, k + (village ? 0 : 1)), x, z, face(x, z), 1, 1.8), village ? 0.4 : 1.2);
      solid(M.orcFire, lx, lz, 0, 1, 0.9);
      place(M.orcTotem, lx + 3.5, lz - 2.5, face(lx + 3.5, lz - 2.5), 1, 0.7);
      place(M.orcRack, lx - 4, lz + 3, 0.6, 1, 0.8);
      place(M.orcHide, lx + 4, lz + 3.5, -0.5, 1, 0.8);
      place(pick(M.orcBones, 0), lx - 3, lz - 4, 1.1, 1, 0.6);
      if (village) {
        place(M.orcBanner, lx - 6, lz - 6, 0, 1, 0.4);
        place(M.orcBanner, lx + 6, lz - 6, 0, 1, 0.4);
        place(M.orcCross, lx, lz - R * 0.8, 0, 1, 0.8);
        place(pick(M.orcBones, 1), lx + 7, lz + 6, 0.4, 1, 0.6);
        place(M.forge, lx + 8, lz - 1, -Math.PI / 2, 1, 1.2);
        place(M.anvil, lx + 6.5, lz + 1.5, 0, 1, 0.5);
      } else {
        // A war camp shows its colours: banners at the gap in the stakes, a lean-to and the plunder against the
        // palisade, torches round it. All of it stands at the edge, clear of the posts the raiders keep.
        for (const s of [-1, 1]) place(M.orcBanner, lx + s * 2.6, lz + hd - 2, 0, 1, 0.4);
        ring(4, hw - 2.6, hd - 2.6, 0.4, (x, z) => place(M.torch, x, z, 0, 1, 0.25), Math.PI / 4);
        place(pick(M.orcHuts, 3), lx + hw - 3.4, lz - 0.5, face(lx + hw - 3.4, lz - 0.5), 1, 1.5);
        place(M.crate[0], lx - hw + 3, lz - 0.8, 0.3, 1, 0.6);
        place(M.barrel[1], lx - hw + 3.2, lz + 0.9, 0, 1, 0.5);
        place(M.crate[1], lx - hw + 4.6, lz + 0.2, 1.1, 1, 0.6);
        place(pick(M.orcBones, 1), lx + 1.5, lz - hd + 2.4, 0.4, 1, 0.6);
        // Keep one regional guard alongside the four raiders and the orcs
        // (solo play only: World 1 runs only server monsters).
        const guard = p.id === 'emberjaw' ? 'darkelfmage' : 'darkdwarfwarrior';
        const posts = [[-3, 2, 'darkelfscout'], [3, -2, 'darkelfrogue'], [0, 5, 'darkdwarfhunter'], [-5, -3, 'darkdwarfcannoneer'], [4, 4, 'orcwarrior'], [-4, 5, 'orcwarlock'], [0, -5, guard]].map(([dx, dz, type = 'orcscout']) => ({ x: o.WX + lx + dx, z: o.WZ + lz + dz, type }));
        const id = p.id;
        o.after.push((game) => {
          if (!game.spawner || (game.mmo?.ws?.readyState === 1 && game.mmo.you?.guest === false)) return;
          const occupied = new Set(game.monsters.filter((m) => m.casCamp === id && !m.dead && !m.remove).map(m => m.casPost));
          for (let k = 0; k < posts.length; k++) {
            if (occupied.has(k)) continue;
            const m = game.spawner.spawn(posts[k].type, posts[k].x, posts[k].z, false);
            m.casCamp = id;
            m.casPost = k;
            m.region = 'casindora';
          }
        });
      }
      break;
    }
    case 'cyclops': {
      // Two great hide huts, the eye totem between them, a whole beast on the spit, a bone arch, heaped boulders.
      for (const s of [-1, 1]) {
        const x = lx + s * (hw - 5.5);
        const z = lz - hd + 6;
        if (spotFree(x, z, 3)) {
          put(pick(T.cyclopsHuts, s > 0 ? 1 : 0), x, z, face(x, z), 1);
          o.ctx.circle(o.WX + x, o.WZ + z, 4.2);
          o.claim(x, z, 5.5);
        }
      }
      place(T.eyeTotem, lx, lz - hd + 5, 0, 1, 1.4);
      const sz = lz + 2.5;
      place(T.spit, lx, sz, 0, 1, 0);
      o.ctx.circle(o.WX + lx - 4.5, o.WZ + sz, 0.6);
      o.ctx.circle(o.WX + lx + 4.5, o.WZ + sz, 0.6);
      o.claim(lx, sz, 3);
      place(T.boneArch, lx + hw - 4.5, lz + 5, Math.PI / 2, 1, 0);
      place(pick(T.boulders, 0), lx - hw + 4, lz + 3, 0.4, 1, 2.2);
      place(pick(T.boulders, 1), lx - 3, lz + hd - 3.5, 1.3, 1, 2.2);
      break;
    }
    case 'fishing': {
      // Huts round a drying yard, racks and barrels, and docks out over the sea with boats tied up.
      const huts = [];
      ring(5, hw - 4.5, hd - 4, 3, (x, z, a, k) => place(pick(T.fishHuts, k), x, z, face(x, z), 1, 2.8) && huts.push([x, z]), 0.9);
      place(T.fishRack, lx - 3, lz, 0.2, 1, 1.2);
      place(T.fishRack, lx + 3, lz + 2, -0.3, 1, 1.2);
      for (const [dx, dz, k] of [[-1, -4, 0], [1, -4.5, 1], [5, -3, 2], [-6, 4, 3]]) place([M.barrel[0], M.crate[0], M.barrel[1], M.crate[1]][k], lx + dx, lz + dz, k, 1, 0.5);
      // Which way is the sea?
      let best = null;
      for (let k = 0; k < 24 && !best; k++) {
        const a = (k / 24) * TAU;
        for (let d = Math.min(hw, hd); d < Math.max(hw, hd) + 40; d += 2) {
          const x = lx + Math.cos(a) * d;
          const z = lz + Math.sin(a) * d;
          if (!o.inTile(x, z)) break;
          const kk = data.kind[idx(x, z)];
          if (kk === 1 || kk === 2) {
            best = { x, z, a, w: data.water[idx(x, z)] };
            break;
          }
        }
      }
      if (best) {
        const ux = Math.cos(best.a);
        const uz = Math.sin(best.a);
        const rot = Math.atan2(ux, uz);
        for (const s of [-6, 6]) {
          const x = best.x - ux * 4 - uz * s;
          const z = best.z - uz * 4 + ux * s;
          put(C.dock, x, z, rot, 1, { y: best.w + 0.45 });
          // A rowboat tied alongside the end of each dock, afloat.
          const bx = x + ux * 9 + uz * 3.2;
          const bz = z + uz * 9 - ux * 3.2;
          if (o.inTile(bx, bz) && data.kind[idx(bx, bz)]) put(pick(T.rowboats, s > 0 ? 1 : 0), bx, bz, rot, 1, { y: best.w - 0.1 });
        }
        // Two more boats pulled up on the shore.
        for (const s of [-1, 1]) {
          const x = best.x - ux * 9 - uz * s * 13;
          const z = best.z - uz * 9 + ux * s * 13;
          if (spotFree(x, z, 1) && huts.every(([hx, hz]) => Math.hypot(hx - x, hz - z) > 6)) solid(pick(T.rowboats, s > 0 ? 0 : 1), x, z, rot + 0.3 * s, 1, 1.2);
        }
      }
      break;
    }
    case 'mining': {
      // The mine at the back, the headframe over the old shaft beside it, houses down both sides of the street.
      const mz = lz - hd + 2.2;
      put(C.mineEntrance, lx, mz, 0, 1.3);
      o.ctx.box(o.WX + lx, o.WZ + mz - 2.2, 4.6, 1.8);
      o.ctx.circle(o.WX + lx - 3.4, o.WZ + mz, 0.6);
      o.ctx.circle(o.WX + lx + 3.4, o.WZ + mz, 0.6);
      o.claim(lx, mz, 5);
      for (let z = mz + 6; z < lz + hd - 3; z += 8) put(C.rails, lx, z, 0, 1, { y: o.yAt(lx, z) + 0.02 });
      put(T.headframe, lx + hw - 6, lz - hd + 6, 0, 1);
      o.ctx.box(o.WX + lx + hw - 6, o.WZ + lz - hd + 6, 3.8, 3.8);
      o.claim(lx + hw - 6, lz - hd + 6, 5);
      let v = 0;
      for (const side of [-1, 1]) {
        for (let z = lz - hd + 10; z <= lz + hd - 4; z += 10) {
          const x = lx + side * (hw - 5);
          if (!spotFree(x, z, 3.5)) continue;
          put(T.minerHouses[v++ % T.minerHouses.length], x, z, side < 0 ? Math.PI / 2 : -Math.PI / 2, 1);
          o.ctx.box(o.WX + x, o.WZ + z, 3.2, 4);
          o.claim(x, z, 5);
        }
      }
      place(C.carts[0], lx + 2.4, lz - hd + 7, 0, 1, 0.9);
      place(C.carts[3], lx - 2.6, lz - hd + 9, 0.1, 1, 0.9);
      place(C.orePiles[0], lx - 5, lz - hd + 5, 0.4, 1, 1.4);
      place(C.orePiles[3], lx + 5, lz - hd + 9, 1.2, 1, 1.4);
      place(C.crane, lx - hw + 4, lz - hd + 4, 0.8, 1, 1.4);
      place(C.timber, lx - 4, lz + 2, 0, 1, 1);
      place(C.blocks, lx + 4.5, lz + 3, 1.5, 1, 1);
      place(C.brazier, lx - 3, lz - 2, 0, 1, 0.5);
      place(C.brazier, lx + 3, lz - 2, 0, 1, 0.5);
      place(M.anvil, lx + 6, lz - 1, 0, 1, 0.5);
      break;
    }
    default:
      return;
  }

  // The folk, made once each, one a frame, when the hunter first comes near.
  const people = SETTLEMENT_FOLK[p.id];
  if (!people) return;
  const scale = SCALE[kind] ?? 1;
  for (const [key, name, title, dx, dz, look, lines] of people) {
    let x = lx + dx;
    let z = lz + dz;
    for (let k = 0; k < 8 && !spotFree(x, z, scale > 1.5 ? 1.2 : 0.6); k++) {
      x = lx + dx + (hash2(k, dx, 7) - 0.5) * 4;
      z = lz + dz + (hash2(k, dz, 8) - 0.5) * 4;
    }
    folk.push({ key, name, title, x: o.WX + x, z: o.WZ + z, look, lines, yaw: face(x, z) });
  }
  const id = p.id;
  o.after.push((game) => {
    const w = game.world;
    const done = (w.__casFolk ||= new Set());
    if (done.has(id)) return;
    done.add(id);
    const queue = (w.casFolkQueue ||= []);
    for (const f of folk) {
      queue.push((g) => {
        const spot = `cas-${id}-${f.key}`;
        g.world.npcSpots[spot] = { x: f.x, z: f.z };
        const made = spawnRealmFolk(g, [{ id: `cas_${id}_${f.key}`, name: f.name, title: f.title, spot, yaw: f.yaw, scale, lines: f.lines, roam: null, look: f.look }]);
        (g.world.casindoraFolk ||= []).push(...made);
      });
    }
  });
}
