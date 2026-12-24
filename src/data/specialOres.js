/**
 * Special mineable ores that are gathered directly and are not metal equipment tiers.
 * Client visuals, skill requirements, World 1 rewards, and persistence all use these IDs.
 */
export const SPECIAL_ORES = {
  rune: {
    id: 'rune',
    name: 'Rune',
    rockName: 'Rune rock',
    ore: 'rune_ore',
    level: 70,
    xp: 200,
    base: 0.28,
    respawn: 50,
    price: 76,
    color: 0x7652d6,
    spark: [0xc7b8ff, 0x7652d6, 0x64e8ff],
    look: { vein: 0x7652d6, hi: 0xc7b8ff, lo: 0x35225f, patina: 0x64e8ff, spark: 0xe8e1ff },
    desc: 'Ancient violet ore threaded with cool blue runes, mined outside Silverleaf Village.',
  },
  dragonite: {
    id: 'dragonite',
    name: 'Dragonite',
    rockName: 'Dragonite rock',
    ore: 'dragonite_ore',
    level: 95,
    xp: 1570,
    base: 0.18,
    // World 1 holds a mined dragonite rock for 3 to 5 minutes, picked fresh each time.
    respawn: 180,
    respawnMax: 300,
    price: 210,
    color: 0xc83b28,
    spark: [0xffd166, 0xff6a2a, 0xfff0b0],
    look: { vein: 0xc83b28, hi: 0xffd166, lo: 0x54140f, patina: 0xff6a2a, spark: 0xfff0b0 },
    desc: 'Rare heat-forged ore found in scattered volcanic seams around Cinderfall.',
  },
};

export const SPECIAL_ORE_LIST = Object.values(SPECIAL_ORES);

export function specialRock(ore) {
  return {
    id: ore.id,
    name: ore.rockName,
    ore: ore.ore,
    level: ore.level,
    xp: ore.xp,
    base: ore.base,
    respawn: ore.respawn,
    ...(ore.respawnMax ? { respawnMax: ore.respawnMax } : {}),
    color: ore.color,
    spark: ore.spark,
  };
}

export function specialOreGood(ore) {
  return { id: ore.ore, name: `${ore.name} ore`, desc: ore.desc, price: ore.price, kind: 'ore' };
}

/**
 * Local tile coordinates. The irregular spacing is intentional.
 * Silverleaf is tile 32 (tx=1,tz=3); its village is 25 round (72, 70) and its east shore runs near local x 100.
 * The pit lies south-east of the village, beside the path, on dry ground.
 */
export const SPECIAL_ORE_SITES = [
  {
    kind: 'silverleaf',
    type: 'rune',
    name: 'Silverleaf Rune Pit',
    center: [86, 110],
    pit: true,
    spots: [[82.5, 106.5], [86.5, 104.5], [90.5, 108.5], [89, 113], [84, 114.5]],
  },
  {
    kind: 'cinderfall',
    type: 'dragonite',
    name: 'Cinderfall Dragonite Seams',
    center: [82, 72],
    pit: false,
    spots: [[70.5, 61], [78.5, 55.5], [89, 60], [96, 70.5], [90.5, 82], [77, 88.5]],
  },
];
