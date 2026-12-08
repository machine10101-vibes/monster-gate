/** Base hotbar items shared by the client and authoritative combat. */
export const ITEMS = [
  { id: 'blade', icon: 'blade', name: 'Hunter Blade', kind: 'melee', style: 'swordshield', dmg: 9, reach: 2.4, arc: 2.0, dur: 0.4, hit: 0.17, stam: 9, knock: 4.5, held: 'blade', desc: 'Sword and shield. Hold Shift to block.' },
  { id: 'pick', icon: 'pick', name: 'Iron Pickaxe', kind: 'melee', dmg: 6, reach: 2.2, arc: 1.6, dur: 0.34, hit: 0.14, stam: 6, knock: 3, held: 'pick', desc: 'Quick swings, light damage.' },
  { id: 'axe', icon: 'axe', name: 'Woodcutter Axe', kind: 'melee', style: 'twohand', dmg: 8, reach: 2.3, arc: 1.8, dur: 0.44, hit: 0.2, stam: 9, knock: 4, held: 'axe', desc: 'Two-handed chops.' },
  { id: 'hammer', icon: 'hammer', name: 'Stone Hammer', kind: 'melee', style: 'twohand', dmg: 10, reach: 2.4, arc: 2.3, dur: 0.7, hit: 0.34, stam: 16, knock: 8, held: 'hammer', desc: 'A two-handed hammer. Slow, bone-shaking blows.' },
  { id: 'bow', icon: 'bow', name: 'Short Bow', kind: 'ranged', style: 'shortbow', dmg: 7, dur: 0.5, stam: 7, held: 'bow', desc: 'A short bow. Loose arrows at range.' },
  { id: 'stone', icon: 'stone', name: 'Throwing Stone', kind: 'throw', dmg: 4, dur: 0.38, stam: 4, count: 12, held: 'stone', desc: 'Pocket-sized pain.' },
  { id: 'potion', icon: 'potion', name: 'Small Health Potion', kind: 'use', count: 10, held: 'potion', heal: 20, desc: 'Restores 20% of your health (at least 20).' },
  { id: 'empty', icon: 'empty', name: 'Empty', kind: 'none' },
  { id: 'torch', icon: 'torch', name: 'Torch', kind: 'light', count: 18, held: 'torch', desc: 'Lights the way at night.' },
  { id: 'manapotion', icon: 'manapotion', name: 'Spirit Philter', kind: 'use', count: 2, held: 'manapotion', mana: 20, desc: 'Restores 20 spirit.' },
  { id: 'dual', icon: 'dual', name: 'Twin Blades', kind: 'melee', style: 'dual', dmg: 8, reach: 2.2, arc: 2.3, dur: 0.32, hit: 0.13, stam: 8, knock: 3.2, held: 'dual', desc: 'A blade in each hand.' },
  { id: 'crossbow', icon: 'crossbow', name: 'Hunter Crossbow', kind: 'ranged', style: 'crossbow', dmg: 11, dur: 0.64, stam: 9, held: 'crossbow', desc: 'A heavy bolt. Mastery lets it punch through.' },
  { id: 'wand', icon: 'wand', name: 'Ash Wand', kind: 'ranged', style: 'wand', spell: true, proj: 'bolt', dmg: 8, dur: 0.34, stam: 4, held: 'wand', desc: 'A quick focus for spells.' },
  { id: 'tome', icon: 'tome', name: 'Field Tome', kind: 'ranged', style: 'tome', spell: true, proj: 'bolt', dmg: 10, dur: 0.56, stam: 5, held: 'tome', desc: 'A traveling spell book.' },
];

/**
 * Starter tools no hunter actually owns: nothing in a save says they were ever earned, so the hotbar
 * leaves their slots empty. A hotbar slot is only linked to a real item: the equipped weapon (slot 0,
 * the plain Hunter Blade until one is worn), counted potions, or gear and goods pinned from the bag.
 */
export const UNOWNED_STARTER = new Set(['pick', 'axe', 'hammer', 'bow', 'stone', 'torch', 'dual', 'crossbow', 'wand', 'tome']);

/** The hotbar a hunter starts from: same length as ITEMS (saved layouts stay valid), unowned tools emptied. */
export function startingHotbar() {
  const empty = ITEMS.find((i) => i.id === 'empty');
  return ITEMS.map((i) => ({ ...(UNOWNED_STARTER.has(i.id) ? empty : i) }));
}
