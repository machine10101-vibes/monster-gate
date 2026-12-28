/**
 * Classes. Each class has three talent paths and a trainer.
 *
 * Trainer skills are a class's actual abilities: the class trainers in Oakhollow, Gilantre and Falenstine teach them for gold
 * once the hunter's overall level reaches the skill's level. The talent tree (paths) is passive: four tiers of
 * talents (some take several ranks) and, at the end, one capstone skill, the best a path has. A tier opens once
 * enough points are spent in that path. Attributes and weapon masteries spend the same talent points.
 * `look` borrows existing art: [the skill whose pose and cast flourish it uses, an unused icon badge].
 * Every skill has its own icon (src/ui/skillIcons.js, src/ui/skillArt.js).
 */

export const RESOURCE_NAME = { fury: 'Fury', stamina: 'Stamina', mana: 'Spirit' };

/** Points that must be spent in a path before each tier opens: tier 1 at 0, tier 2 at 3, tier 3 at 5, tier 4 at 7, the capstone at 12. */
export const TIER_POINTS = { 1: 0, 2: 3, 3: 5, 4: 7, 5: 12 };

/** Gold for a trainer skill of a given level. */
export function trainerGold(level) {
  return 10 + level * level * 3;
}

const warrior = {
  id: 'warrior',
  name: 'Warrior',
  blurb: 'Steel, fury, and the willingness to be hit first.',
  resource: 'fury',
  color: '#e23b3b',
  /** Taught by the class trainers in Oakhollow, Gilantre and Falenstine, for gold, once the hunter is level enough. */
  trainer: [
    { id: 'shieldbash', name: 'Shield Bash', level: 1, gold: 13, kind: 'active', shape: 'bash', resource: 18, cd: 5, power: 9, reach: 2.3, dot: 0.35, knock: 8, stun: 0.9, desc: 'Slam the shield in a cone. Stuns and knocks foes back.' },
    { id: 'whirlwind', name: 'Whirlwind', level: 2, gold: 22, kind: 'active', shape: 'whirl', resource: 28, cd: 7, power: 11, radius: 2.6, desc: 'Spin and cut everything around you.' },
    { id: 'leap', name: 'Leap', level: 3, gold: 37, kind: 'active', shape: 'leap', resource: 22, cd: 7, power: 14, radius: 2.4, desc: 'Hurl yourself forward and slam the ground.' },
    { id: 'bulwark', name: 'Bulwark', level: 5, gold: 85, kind: 'special', shape: 'wall', resource: 30, cd: 12, dur: 4, desc: 'For 4 seconds almost nothing gets through. Stacks with Fortify.' },
    { id: 'execute', name: 'Execute', level: 6, gold: 118, kind: 'special', shape: 'execute', resource: 24, cd: 8, power: 8, reach: 2.5, dot: 0.4, desc: 'A heavy chop. Much harder, and a critical, on foes under 40% health.' },
    { id: 'warcry', name: 'War Cry', level: 8, gold: 202, kind: 'special', shape: 'cry', resource: 30, cd: 14, radius: 5, stun: 0.7, dur: 5, desc: 'Stun nearby foes and swing harder for 5 seconds.' },
    { id: 'ironcitadel', name: 'Iron Citadel', level: 10, gold: 310, kind: 'special', shape: 'wall', resource: 26, cd: 16, desc: 'For 6 seconds, the next three hits that land deal 1 damage.' },
    { id: 'charge', name: 'Charge', level: 12, gold: 442, kind: 'special', shape: 'leap', look: ['leap', 'arrow'], resource: 14, cd: 9, power: 10, radius: 1.8, stun: 0.8, desc: 'Rush forward and crash into the first foe in your way. It is stunned, and you gain Fury.' },
    { id: 'bloodstorm', name: 'Bloodstorm', level: 14, gold: 598, kind: 'special', shape: 'whirl', resource: 20, cd: 12, power: 8, desc: 'A storm around you. It hits harder the more Fury you are holding.' },
    { id: 'earthquake', name: 'Earthquake', level: 16, gold: 778, kind: 'special', shape: 'leap', resource: 28, cd: 12, power: 16, desc: 'Slam the ground where you stand. The shock stuns and throws foes back.' },
    { id: 'shieldslam', name: 'Shield Slam', level: 19, gold: 1093, kind: 'special', shape: 'bash', look: ['earthquake', 'bash'], resource: 24, cd: 11, power: 12, radius: 3, stun: 1.2, dur: 3, desc: 'Drive the shield into the ground. Foes around you are stunned, and for 3 seconds you shrug off a third of every blow.' },
    { id: 'cleave', name: 'Cleave', level: 22, gold: 1462, kind: 'special', shape: 'execute', look: ['execute', 'whirl'], resource: 18, cd: 6, power: 13, reach: 3.2, dot: -0.2, desc: 'A huge sweeping cut through everything in front of you. Each foe it hits gives back Fury.' },
    { id: 'hurlaxe', name: 'Hurl Axe', level: 25, gold: 1885, kind: 'special', shape: 'axe', look: ['savage', 'arrow'], resource: 20, cd: 7, power: 15, desc: 'Throw a spinning axe that cuts through every foe in its path.' },
    { id: 'rallyingcry', name: 'Rallying Cry', level: 28, gold: 2362, kind: 'special', shape: 'cry', look: ['warcry', 'heart'], resource: 20, cd: 20, power: 25, desc: 'A battle shout that mends a quarter of your health and fills your Fury.' },
  ],
  paths: [
    {
      id: 'tank',
      name: 'Tank',
      color: '#7ec8ff',
      skills: [
        { id: 'fortify', name: 'Fortify', tier: 1, max: 1, cost: 1, kind: 'passive', shape: 'shield', desc: 'Damage taken drops by 10%, or 22% while your shield is up. +100 health.' },
        { id: 'ironskin', name: "Iron Skin", tier: 1, max: 2, cost: 1, kind: 'passive', shape: 'shield', look: ['fortify', 'heart'], mods: { hp: 60, dr: 0.02 }, desc: "Each rank: +60 health and 2% less damage taken." },
        { id: 'brace', name: 'Brace', tier: 2, max: 1, cost: 1, kind: 'passive', shape: 'shield', desc: 'Shield Bash hits harder and stuns longer, and costs less Fury. +60 health.' },
        { id: 'stalwart', name: "Stalwart", tier: 2, max: 2, cost: 1, kind: 'passive', shape: 'shield', look: ['bulwark', 'shield'], mods: { blockDr: 0.04, hp: 40 }, desc: "Each rank: a raised shield sheds 4% more, and +40 health." },
        { id: 'unbreakable', name: 'Unbreakable', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'shield', look: ['fortify', 'heart'], desc: 'Below 35% health you take 25% less damage. +150 health.' },
        { id: 'retaliation', name: 'Retaliation', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'bash', look: ['shieldbash', 'execute'], desc: 'A blocked blow strikes back at the attacker. Shield Bash and Shield Slam cost less Fury and recover 30% faster.' },
        { id: 'bedrock', name: "Bedrock", tier: 4, max: 3, cost: 1, kind: 'passive', shape: 'wall', look: ['ironcitadel', 'shield'], mods: { dr: 0.02, hp: 50 }, desc: "Each rank: 2% less damage taken and +50 health." },
        { id: 'vengefulguard', name: "Vengeful Guard", tier: 4, max: 2, cost: 1, kind: 'passive', shape: 'bash', look: ['shieldbash', 'fire'], mods: { melee: 0.05, furyGain: 0.1 }, desc: "Each rank: melee +5% and Fury builds 10% faster." },
        { id: 'titansguard', name: "Titan's Guard", tier: 5, max: 1, cost: 1, capstone: true, kind: 'special', shape: 'wall', look: ['ironcitadel', 'heart'], resource: 30, cd: 40, power: 12, radius: 4, stun: 1.4, dur: 8, desc: 'Plant your feet and become a fortress. Foes around you are stunned, and for 8 seconds you take half damage and every blow you block heals you.' },
      ],
    },
    {
      id: 'fury',
      name: 'Fury',
      color: '#ff7a3a',
      skills: [
        { id: 'bloodlust', name: 'Bloodlust', tier: 1, max: 1, cost: 1, kind: 'passive', shape: 'drop', desc: 'Melee hits harder as Fury rises, and those hits build Fury faster.' },
        { id: 'keenedge', name: "Keen Edge", tier: 1, max: 2, cost: 1, kind: 'passive', shape: 'execute', look: ['execute', 'spark'], mods: { crit: 0.03 }, desc: "Each rank: +3% critical chance." },
        { id: 'rampage', name: 'Rampage', tier: 2, max: 1, cost: 1, kind: 'passive', shape: 'drop', desc: 'Whirlwind reaches farther. Execute catches foes under half health. Melee +10%, and those skills cost less Fury.' },
        { id: 'ferocity', name: "Ferocity", tier: 2, max: 2, cost: 1, kind: 'passive', shape: 'drop', look: ['bloodlust', 'fire'], mods: { melee: 0.05 }, desc: "Each rank: melee +5%." },
        { id: 'berserker', name: 'Berserker', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'drop', look: ['bloodlust', 'fire'], desc: 'Below half health your melee hits 20% harder and Fury builds on its own.' },
        { id: 'bloodthirst', name: 'Bloodthirst', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'drop', look: ['rampage', 'heart'], desc: 'Every melee hit that lands mends you for 1 health, 2 while Fury is above half.' },
        { id: 'unrelenting', name: "Unrelenting", tier: 4, max: 3, cost: 1, kind: 'passive', shape: 'whirl', look: ['whirlwind', 'spark'], mods: { haste: 0.04 }, desc: "Each rank: skills recover 4% faster." },
        { id: 'ragingblood', name: "Raging Blood", tier: 4, max: 2, cost: 1, kind: 'passive', shape: 'drop', look: ['bloodstorm', 'heart'], mods: { furyGain: 0.15, hp: 50 }, desc: "Each rank: Fury builds 15% faster and +50 health." },
        { id: 'avatarofrage', name: 'Avatar of Rage', tier: 5, max: 1, cost: 1, capstone: true, kind: 'special', shape: 'drop', look: ['bloodstorm', 'fire'], resource: 40, cd: 45, dur: 10, desc: 'Fury takes you. For 10 seconds your melee hits 60% harder, your skills recover twice as fast, and every hit mends you.' },
      ],
    },
    {
      id: 'barbarian',
      name: 'Barbarian',
      color: '#e23b4a',
      skills: [
        { id: 'savage', name: 'Savage', tier: 1, max: 1, cost: 1, kind: 'passive', shape: 'axe', desc: 'Melee damage +20% and +80 health.' },
        { id: 'brawn', name: "Brawn", tier: 1, max: 2, cost: 1, kind: 'passive', shape: 'axe', look: ['savage', 'heart'], mods: { hp: 80 }, desc: "Each rank: +80 health." },
        { id: 'thickhide', name: 'Thick Hide', tier: 2, max: 1, cost: 1, kind: 'passive', shape: 'axe', desc: '+120 health. Leap slams harder and wider.' },
        { id: 'crushingblows', name: "Crushing Blows", tier: 2, max: 2, cost: 1, kind: 'passive', shape: 'leap', look: ['earthquake', 'bash'], mods: { melee: 0.04, knock: 0.08 }, desc: "Each rank: melee +4% and foes are shoved 8% farther." },
        { id: 'warlord', name: 'Warlord', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'cry', look: ['warcry', 'axe'], desc: 'War Cry reaches farther and lasts 3 seconds longer. Leap and Earthquake recover 25% faster.' },
        { id: 'colossus', name: 'Colossus', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'axe', look: ['thickhide', 'shield'], desc: '+220 health and 6% less damage taken. Your melee shoves foes farther.' },
        { id: 'primal', name: "Primal Strength", tier: 4, max: 3, cost: 1, kind: 'passive', shape: 'axe', look: ['hurlaxe', 'fire'], mods: { melee: 0.04 }, desc: "Each rank: melee +4%." },
        { id: 'wartorn', name: "War-Torn", tier: 4, max: 2, cost: 1, kind: 'passive', shape: 'cry', look: ['warcry', 'shield'], mods: { dr: 0.03, hp: 60 }, desc: "Each rank: 3% less damage taken and +60 health." },
        { id: 'worldsplitter', name: 'Worldsplitter', tier: 5, max: 1, cost: 1, capstone: true, kind: 'special', shape: 'leap', look: ['earthquake', 'execute'], resource: 35, cd: 30, power: 34, radius: 5, stun: 1.6, desc: 'Leap high and split the ground on landing. Everything near you is crushed, stunned, and thrown back.' },
      ],
    },
  ],
};

const ranger = {
  id: 'ranger',
  name: 'Ranger',
  blurb: 'A pet at your side, a poisoned edge, or one careful shot.',
  resource: 'stamina',
  color: '#7dce4a',
  /** Taught by the class trainers in Oakhollow, Gilantre and Falenstine, for gold, once the hunter is level enough. */
  trainer: [
    { id: 'callwolf', name: 'Call Pet', level: 1, gold: 13, kind: 'active', shape: 'wolf', resource: 18, cd: 16, dur: 30, desc: 'Call your active pet for 30 seconds. It attacks whatever you are fighting. Choose your pet at the stable in Gilantre.' },
    { id: 'poisonvolley', name: 'Poison Volley', level: 2, gold: 22, kind: 'active', shape: 'arrow', resource: 14, cd: 6, power: 6, desc: 'Loose three poisoned arrows.' },
    { id: 'aimedshot', name: 'Aimed Shot', level: 3, gold: 37, kind: 'active', shape: 'shot', resource: 16, cd: 5, power: 18, desc: 'A heavy arrow that punches through.' },
    { id: 'packtactics', name: 'Pack Tactics', level: 5, gold: 85, kind: 'special', shape: 'pack', resource: 16, cd: 10, dur: 5, desc: 'You and your pet hit harder for 5 seconds. The pet lunges in.' },
    { id: 'toxiccloud', name: 'Toxic Cloud', level: 6, gold: 118, kind: 'special', shape: 'cloud', resource: 20, cd: 11, radius: 2.2, dur: 5, dps: 5, slow: 0.55, desc: 'Leave a poison mist ahead of you. It slows anything standing in it.' },
    { id: 'markedprey', name: 'Marked Prey', level: 8, gold: 202, kind: 'special', shape: 'mark', resource: 12, cd: 10, range: 16, dur: 6, amp: 0.4, desc: 'Mark the nearest foe. It takes 40% more damage for 6 seconds.' },
    { id: 'disengage', name: 'Disengage', level: 10, gold: 310, kind: 'special', shape: 'leap', look: ['leap', 'ice'], resource: 12, cd: 10, radius: 3, desc: 'Spring backward out of reach. Foes you leave behind are slowed.' },
    { id: 'howl', name: 'Howl', level: 12, gold: 442, kind: 'special', shape: 'cry', resource: 18, cd: 12, power: 8, desc: 'You and your pet cry out. Nearby foes take a hit, and you catch your breath.' },
    { id: 'plaguearrow', name: 'Plague Arrow', level: 14, gold: 598, kind: 'special', shape: 'arrow', resource: 16, cd: 8, power: 12, desc: 'One heavy arrow. It poisons much harder than a coated blade.' },
    { id: 'snipe', name: 'Snipe', level: 16, gold: 778, kind: 'special', shape: 'shot', resource: 18, cd: 8, power: 18, desc: 'A piercing shot that marks whatever it hits. Standing still makes it deadly.' },
    { id: 'callofthewild', name: 'Call of the Wild', level: 19, gold: 1093, kind: 'special', shape: 'wolf', look: ['callwolf', 'cry'], resource: 20, cd: 18, dur: 6, radius: 4.5, desc: 'Your pet answers at full strength and attacks twice as fast for 6 seconds. Nearby foes are slowed by the cry.' },
    { id: 'venomburst', name: 'Venom Burst', level: 22, gold: 1462, kind: 'special', shape: 'poison', look: ['toxiccloud', 'nova'], resource: 18, cd: 10, power: 10, range: 10, desc: 'Every poisoned foe near you bursts, taking a heavy hit that grows with the poison in it.' },
    { id: 'rainofarrows', name: 'Rain of Arrows', level: 25, gold: 1885, kind: 'special', shape: 'arrow', look: ['poisonvolley', 'cloud'], resource: 20, cd: 12, power: 7, radius: 3, dur: 2.4, range: 14, desc: 'A storm of arrows falls on the nearest foe and everything around it for a few seconds.' },
    { id: 'multishot', name: 'Multi-Shot', level: 28, gold: 2362, kind: 'special', shape: 'arrow', look: ['poisonvolley', 'shot'], resource: 16, cd: 6, power: 9, desc: 'Loose five arrows in a wide fan.' },
  ],
  paths: [
    {
      id: 'companion',
      name: 'Companion',
      color: '#d2b48c',
      skills: [
        { id: 'bond', name: 'Bond', tier: 1, max: 1, cost: 1, kind: 'passive', shape: 'heart', desc: 'Your pet bites harder, and each bite mends you a little.' },
        { id: 'beastlore', name: "Beast Lore", tier: 1, max: 2, cost: 1, kind: 'passive', shape: 'heart', look: ['bond', 'pack'], mods: { wolf: 0.1 }, desc: "Each rank: your pet bites 10% harder." },
        { id: 'alpha', name: 'Alpha', tier: 2, max: 1, cost: 1, kind: 'passive', shape: 'heart', desc: 'Your pet stays longer, hits harder, and mends you more with each bite.' },
        { id: 'thickfur', name: "Thick Coat", tier: 2, max: 2, cost: 1, kind: 'passive', shape: 'heart', look: ['alpha', 'shield'], mods: { wolfHeal: 0.5, hp: 50 }, desc: "Each rank: your pet mends you a little more with each bite, and +50 health." },
        { id: 'packleader', name: 'Pack Leader', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'pack', look: ['packtactics', 'mark'], desc: "Your pet's special attack recovers 40% faster and hits much harder." },
        { id: 'loyalcompanion', name: 'Loyal Companion', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'heart', look: ['bond', 'wolf'], desc: 'Call Pet lasts 90 seconds, and every bite mends you more.' },
        { id: 'feralbond', name: "Feral Bond", tier: 4, max: 3, cost: 1, kind: 'passive', shape: 'pack', look: ['packtactics', 'fire'], mods: { wolf: 0.08, melee: 0.03, ranged: 0.03 }, desc: "Each rank: your pet bites 8% harder and you hit 3% harder." },
        { id: 'kinship', name: "Kinship", tier: 4, max: 2, cost: 1, kind: 'passive', shape: 'heart', look: ['loyalcompanion', 'heart'], mods: { stamina: 8, dr: 0.02 }, desc: "Each rank: +8 stamina and 2% less damage taken." },
        { id: 'wildhunt', name: 'The Wild Hunt', tier: 5, max: 1, cost: 1, capstone: true, kind: 'special', shape: 'pack', look: ['callofthewild', 'heart'], resource: 30, cd: 45, power: 16, radius: 5, dur: 12, desc: 'Your pet answers at full strength and hunts in a frenzy for 12 seconds. The cry tears into nearby foes, and every bite mends you both.' },
      ],
    },
    {
      id: 'poison',
      name: 'Poison',
      color: '#7dff5a',
      skills: [
        { id: 'venom', name: 'Venom Coating', tier: 1, max: 1, cost: 1, kind: 'passive', shape: 'poison', desc: 'Weapon hits poison for 4 damage a second, for 4 seconds.' },
        { id: 'envenom', name: "Envenom", tier: 1, max: 2, cost: 1, kind: 'passive', shape: 'poison', look: ['venom', 'drop'], mods: { poisonBonus: 1 }, desc: "Each rank: poison deals 1 more damage a second." },
        { id: 'concentrated', name: 'Concentrated Venom', tier: 2, max: 1, cost: 1, kind: 'passive', shape: 'poison', desc: 'Every poison you apply lasts longer and deals 3 more damage a second.' },
        { id: 'noxious', name: "Noxious Fumes", tier: 2, max: 2, cost: 1, kind: 'passive', shape: 'cloud', look: ['toxiccloud', 'poison'], mods: { ranged: 0.04 }, desc: "Each rank: ranged +4%." },
        { id: 'virulence', name: 'Virulence', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'poison', look: ['concentrated', 'arrow'], desc: 'Poison deals 2 more damage a second, and Poison Volley looses five arrows.' },
        { id: 'paralytic', name: 'Paralytic Toxin', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'cloud', look: ['venom', 'ice'], desc: 'Every poison you apply also slows its victim hard.' },
        { id: 'pandemic', name: "Pandemic", tier: 4, max: 3, cost: 1, kind: 'passive', shape: 'poison', look: ['venomburst', 'spark'], mods: { poisonBonus: 1, haste: 0.03 }, desc: "Each rank: poison deals 1 more damage a second and skills recover 3% faster." },
        { id: 'antidote', name: "Antidote", tier: 4, max: 2, cost: 1, kind: 'passive', shape: 'heart', look: ['concentrated', 'heart'], mods: { hp: 60, stamina: 6 }, desc: "Each rank: +60 health and +6 stamina." },
        { id: 'blightstorm', name: 'Blightstorm', tier: 5, max: 1, cost: 1, capstone: true, kind: 'special', shape: 'cloud', look: ['toxiccloud', 'poison'], resource: 28, cd: 30, radius: 4.6, dur: 8, dps: 11, slow: 0.5, range: 14, desc: 'A great green storm settles on your foes for 8 seconds. It poisons everything inside and slows it hard.' },
      ],
    },
    {
      id: 'sniper',
      name: 'Sniper',
      color: '#e8d48a',
      skills: [
        { id: 'deadeye', name: 'Deadeye', tier: 1, max: 1, cost: 1, kind: 'passive', shape: 'eye', desc: 'Stand still a moment and your next ranged shot is aimed: a critical with extra damage.' },
        { id: 'steadyhand', name: "Steady Hand", tier: 1, max: 2, cost: 1, kind: 'passive', shape: 'eye', look: ['deadeye', 'mark'], mods: { ranged: 0.04 }, desc: "Each rank: ranged +4%." },
        { id: 'killshot', name: 'Kill Shot', tier: 2, max: 1, cost: 1, kind: 'passive', shape: 'mark', desc: 'Marks cut deeper, and your ranged shots hurt a marked foe even more.' },
        { id: 'sharpsight', name: "Sharp Sight", tier: 2, max: 2, cost: 1, kind: 'passive', shape: 'mark', look: ['markedprey', 'spark'], mods: { crit: 0.03 }, desc: "Each rank: +3% critical chance." },
        { id: 'eagleeye', name: 'Eagle Eye', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'eye', look: ['deadeye', 'mark'], desc: '+10% critical chance with ranged shots, and Deadeye takes aim twice as fast.' },
        { id: 'piercingshots', name: 'Piercing Shots', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'shot', look: ['aimedshot', 'chain'], desc: 'Every arrow punches through foes, and ranged damage +12%.' },
        { id: 'lethality', name: "Lethality", tier: 4, max: 3, cost: 1, kind: 'passive', shape: 'shot', look: ['snipe', 'execute'], mods: { ranged: 0.05 }, desc: "Each rank: ranged +5%." },
        { id: 'fieldcraft', name: "Fieldcraft", tier: 4, max: 2, cost: 1, kind: 'passive', shape: 'eye', look: ['aimedshot', 'heart'], mods: { stamina: 8, haste: 0.03 }, desc: "Each rank: +8 stamina and skills recover 3% faster." },
        { id: 'heartseeker', name: 'Heartseeker', tier: 5, max: 1, cost: 1, capstone: true, kind: 'special', shape: 'shot', look: ['snipe', 'mark'], resource: 26, cd: 24, power: 46, desc: 'One perfect arrow. It always lands a critical, punches through every foe in its line, and marks them.' },
      ],
    },
  ],
};

const mage = {
  id: 'mage',
  name: 'Mage',
  blurb: 'Fire, ice, or the crack of a storm.',
  resource: 'mana',
  color: '#4ec8ff',
  /** Taught by the class trainers in Oakhollow, Gilantre and Falenstine, for gold, once the hunter is level enough. */
  trainer: [
    { id: 'fireball', name: 'Fireball', level: 1, gold: 13, kind: 'active', shape: 'fire', resource: 12, cd: 4, power: 8, splash: 10, radius: 2.2, desc: 'A bolt that bursts on impact and burns nearby foes.' },
    { id: 'frostbolt', name: 'Frost Bolt', level: 2, gold: 22, kind: 'active', shape: 'ice', resource: 10, cd: 3, power: 9, desc: 'An ice bolt that chills hard.' },
    { id: 'spark', name: 'Spark', level: 3, gold: 37, kind: 'active', shape: 'spark', resource: 8, cd: 2, power: 7, desc: 'A quick, cheap bolt.' },
    { id: 'flamewave', name: 'Flame Wave', level: 5, gold: 85, kind: 'special', shape: 'wave', resource: 16, cd: 8, power: 12, reach: 3.3, dot: 0.25, desc: 'A cone of fire that burns.' },
    { id: 'icenova', name: 'Ice Nova', level: 6, gold: 118, kind: 'special', shape: 'nova', resource: 18, cd: 9, power: 9, radius: 3.2, desc: 'Frost bursts around you. Foes already chilled are frozen solid.' },
    { id: 'summonelemental', name: 'Summon Elemental', level: 7, gold: 157, kind: 'special', shape: 'nova', look: ['meteor', 'icenova'], resource: 24, cd: 60, dur: 30, desc: 'An elemental fights at your side for 30 seconds, with three skills of its own. Your deepest talent tree decides which one answers: magma for Fire, frost for Ice, storm for Lightning.' },
    { id: 'chainlightning', name: 'Chain Lightning', level: 8, gold: 202, kind: 'special', shape: 'chain', resource: 16, cd: 7, desc: 'Lightning jumps across up to four foes.' },
    { id: 'blink', name: 'Blink', level: 10, gold: 310, kind: 'special', shape: 'spark', look: ['spark', 'leap'], resource: 12, cd: 10, desc: 'Vanish and step a short way forward in a flash of light. Foes where you stood are chilled.' },
    { id: 'meteor', name: 'Meteor', level: 12, gold: 442, kind: 'special', shape: 'fire', resource: 22, cd: 10, power: 24, desc: 'Call down a slow, heavy fireball. The blast burns everything it catches.' },
    { id: 'glacier', name: 'Glacier', level: 14, gold: 598, kind: 'special', shape: 'ice', resource: 16, cd: 8, power: 11, desc: 'A wave of ice ahead of you. It damages and chills hard.' },
    { id: 'thunderclap', name: 'Thunderclap', level: 16, gold: 778, kind: 'special', shape: 'chain', resource: 18, cd: 9, power: 13, desc: 'Lightning bursts around you and staggers everything it touches.' },
    { id: 'inferno', name: 'Inferno', level: 19, gold: 1093, kind: 'special', shape: 'fire', look: ['flamewave', 'nova'], resource: 22, cd: 11, power: 14, radius: 3.8, desc: 'A ring of fire erupts around you, burning everything it touches.' },
    { id: 'blizzard', name: 'Blizzard', level: 22, gold: 1462, kind: 'special', shape: 'ice', look: ['icenova', 'cloud'], resource: 22, cd: 13, radius: 3.4, dur: 5, dps: 7, range: 12, desc: 'Ice storms down on the nearest foe for 5 seconds, hurting and slowing all inside.' },
    { id: 'stormcall', name: 'Storm Call', level: 25, gold: 1885, kind: 'special', shape: 'chain', look: ['chainlightning', 'cloud'], resource: 20, cd: 10, power: 12, range: 11, desc: 'Bolts fall from above on up to five foes around you.' },
    { id: 'arcanemissiles', name: 'Arcane Missiles', level: 28, gold: 2362, kind: 'special', shape: 'spark', look: ['chainlightning', 'arrow'], resource: 14, cd: 5, power: 8, desc: 'Three bolts of raw arcana streak at the foe ahead.' },
  ],
  paths: [
    {
      id: 'fire',
      name: 'Fire',
      color: '#ff6a2a',
      skills: [
        { id: 'kindle', name: 'Kindle', tier: 1, max: 1, cost: 1, kind: 'passive', shape: 'fire', desc: 'Your spells set foes burning. +10 spirit.' },
        { id: 'searing', name: "Searing Heat", tier: 1, max: 2, cost: 1, kind: 'passive', shape: 'fire', look: ['kindle', 'spark'], mods: { spell: 0.04 }, desc: "Each rank: spell damage +4%." },
        { id: 'immolate', name: 'Immolate', tier: 2, max: 1, cost: 1, kind: 'passive', shape: 'fire', desc: 'Burns deal more damage, and Fireball bursts wider and harder.' },
        { id: 'pyromania', name: "Pyromania", tier: 2, max: 2, cost: 1, kind: 'passive', shape: 'fire', look: ['fireball', 'drop'], mods: { burnDps: 1 }, desc: "Each rank: burns deal 1 more damage a second." },
        { id: 'combustion', name: 'Combustion', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'fire', look: ['immolate', 'spark'], desc: 'Burns deal 3 more damage a second, and Fireball and Meteor burst wider.' },
        { id: 'phoenixheart', name: 'Phoenix Heart', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'heart', look: ['kindle', 'heart'], desc: '+20 spirit and 8% more spell damage. Spirit flows back faster.' },
        { id: 'wildfire', name: "Wildfire", tier: 4, max: 3, cost: 1, kind: 'passive', shape: 'fire', look: ['inferno', 'nova'], mods: { spell: 0.04, crit: 0.03 }, desc: "Each rank: spell damage +4% and +3% critical chance." },
        { id: 'emberward', name: "Ember Ward", tier: 4, max: 2, cost: 1, kind: 'passive', shape: 'shield', look: ['phoenixheart', 'shield'], mods: { hp: 60, dr: 0.02 }, desc: "Each rank: +60 health and 2% less damage taken." },
        { id: 'cataclysm', name: 'Cataclysm', tier: 5, max: 1, cost: 1, capstone: true, kind: 'special', shape: 'fire', look: ['meteor', 'nova'], resource: 34, cd: 34, power: 18, radius: 2.6, range: 14, desc: 'Five meteors fall on your foes and the ground around them. Everything they touch burns.' },
      ],
    },
    {
      id: 'ice',
      name: 'Ice',
      color: '#8fd4ff',
      skills: [
        { id: 'hoarfrost', name: 'Hoarfrost', tier: 1, max: 1, cost: 1, kind: 'passive', shape: 'ice', desc: 'Your spells slow foes.' },
        { id: 'wintersbite', name: "Winter's Bite", tier: 1, max: 2, cost: 1, kind: 'passive', shape: 'ice', look: ['frostbolt', 'spark'], mods: { spell: 0.04 }, desc: "Each rank: spell damage +4%." },
        { id: 'deepfreeze', name: 'Deep Freeze', tier: 2, max: 1, cost: 1, kind: 'passive', shape: 'ice', desc: 'Your chills last longer and bite harder. Frozen foes stay locked a little longer.' },
        { id: 'frostfocus', name: "Frost Focus", tier: 2, max: 2, cost: 1, kind: 'passive', shape: 'ice', look: ['hoarfrost', 'drop'], mods: { manaCost: 0.04 }, desc: "Each rank: spells cost 4% less spirit." },
        { id: 'shatter', name: 'Shatter', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'ice', look: ['deepfreeze', 'execute'], desc: 'Spells hit frozen and chilled foes 25% harder.' },
        { id: 'icebarrier', name: 'Ice Barrier', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'shield', look: ['hoarfrost', 'shield'], desc: '+120 health and 10% less damage taken. Foes that strike you are chilled.' },
        { id: 'permafrost', name: "Permafrost", tier: 4, max: 3, cost: 1, kind: 'passive', shape: 'nova', look: ['blizzard', 'ice'], mods: { spell: 0.04, mana: 6 }, desc: "Each rank: spell damage +4% and +6 spirit." },
        { id: 'glacialskin', name: "Glacial Skin", tier: 4, max: 2, cost: 1, kind: 'passive', shape: 'shield', look: ['icebarrier', 'heart'], mods: { hp: 80, dr: 0.02 }, desc: "Each rank: +80 health and 2% less damage taken." },
        { id: 'absolutezero', name: 'Absolute Zero', tier: 5, max: 1, cost: 1, capstone: true, kind: 'special', shape: 'nova', look: ['icenova', 'shield'], resource: 32, cd: 32, power: 20, radius: 6, dur: 3, desc: 'All heat leaves the air. Every foe near you takes heavy frost damage and is frozen solid for 3 seconds.' },
      ],
    },
    {
      id: 'lightning',
      name: 'Lightning',
      color: '#d7e4ff',
      skills: [
        { id: 'static', name: 'Static', tier: 1, max: 1, cost: 1, kind: 'passive', shape: 'spark', desc: 'A spell hit sometimes arcs to a second foe for half damage.' },
        { id: 'quickcast', name: "Quickcast", tier: 1, max: 2, cost: 1, kind: 'passive', shape: 'spark', look: ['spark', 'leap'], mods: { haste: 0.04 }, desc: "Each rank: skills recover 4% faster." },
        { id: 'overcharge', name: 'Overcharge', tier: 2, max: 1, cost: 1, kind: 'passive', shape: 'spark', desc: 'Chain Lightning hits harder, and Static arcs more often.' },
        { id: 'voltage', name: "High Voltage", tier: 2, max: 2, cost: 1, kind: 'passive', shape: 'chain', look: ['chainlightning', 'spark'], mods: { spell: 0.04 }, desc: "Each rank: spell damage +4%." },
        { id: 'conductor', name: 'Conductor', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'spark', look: ['overcharge', 'chain'], desc: 'Chain Lightning leaps to six foes, and Static arcs half the time.' },
        { id: 'surge', name: 'Surge', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'spark', look: ['static', 'drop'], desc: 'Spells cost 15% less spirit and every skill recovers 12% faster.' },
        { id: 'stormborn', name: "Stormborn", tier: 4, max: 3, cost: 1, kind: 'passive', shape: 'chain', look: ['stormcall', 'fire'], mods: { spell: 0.04, crit: 0.03 }, desc: "Each rank: spell damage +4% and +3% critical chance." },
        { id: 'grounding', name: "Grounding", tier: 4, max: 2, cost: 1, kind: 'passive', shape: 'shield', look: ['thunderclap', 'shield'], mods: { hp: 60, mana: 8 }, desc: "Each rank: +60 health and +8 spirit." },
        { id: 'tempest', name: 'Tempest', tier: 5, max: 1, cost: 1, capstone: true, kind: 'special', shape: 'chain', look: ['stormcall', 'spark'], resource: 30, cd: 28, power: 22, range: 13, desc: 'Lightning falls on up to eight foes around you, then leaps between them again.' },
      ],
    },
  ],
};

const paladin = {
  id: 'paladin',
  name: 'Paladin',
  blurb: 'An oath of light. Heal the wounded, smite the wicked, and hold the line.',
  resource: 'mana',
  color: '#f0d48a',
  /** Taught by the class trainers in Oakhollow, Gilantre and Falenstine, for gold, once the hunter is level enough. */
  trainer: [
    { id: 'layhands', name: 'Lay on Hands', level: 1, gold: 13, kind: 'active', shape: 'heart', resource: 16, cd: 8, power: 22, desc: 'A burst of light mends you where you stand, or the hunter you have targeted.' },
    { id: 'crusader', name: 'Crusader Strike', level: 2, gold: 22, kind: 'active', shape: 'hammer', resource: 16, cd: 6, power: 14, reach: 2.7, dot: 0.15, knock: 6, desc: 'A wide holy cleave. A two-hander makes the arc hit harder.' },
    { id: 'faithshield', name: 'Shield of Faith', level: 3, gold: 37, kind: 'active', shape: 'wall', resource: 18, cd: 10, dur: 4, power: 8, desc: 'A golden barrier for 4 seconds, and a little mending as it rises.' },
    { id: 'smite', name: 'Smite', level: 5, gold: 85, kind: 'special', shape: 'spark', resource: 14, cd: 5, power: 16, desc: 'A bolt of holy light. It strikes one foe and mends you for part of the blow.' },
    { id: 'judgment', name: 'Judgment', level: 6, gold: 118, kind: 'special', shape: 'execute', resource: 20, cd: 8, power: 18, reach: 3.4, dot: 0.55, knock: 8, desc: 'An overhead smite in a tight line. A two-hander turns it into a finisher.' },
    { id: 'avengershield', name: "Avenger's Shield", level: 8, gold: 202, kind: 'special', shape: 'bash', resource: 16, cd: 7, power: 11, stun: 1.15, desc: 'Hurl a holy shield. It smites the first foe and stuns them.' },
    { id: 'hammerofjustice', name: 'Hammer of Justice', level: 10, gold: 310, kind: 'special', shape: 'hammer', look: ['judgment', 'bash'], resource: 14, cd: 12, power: 9, stun: 2, desc: 'Throw a small hammer of light that stuns its target for 2 seconds.' },
    { id: 'consecration', name: 'Consecration', level: 12, gold: 442, kind: 'special', shape: 'ring', resource: 24, cd: 14, radius: 3.4, dur: 6, dps: 6, heal: 4, desc: 'Holy ground under your feet. It burns foes and mends you while you stand in it.' },
    { id: 'divinestorm', name: 'Divine Storm', level: 14, gold: 598, kind: 'special', shape: 'whirl', resource: 26, cd: 12, power: 13, radius: 3.1, desc: 'Spin a ring of holy blades through everything around you.' },
    { id: 'divineprotection', name: 'Divine Protection', level: 16, gold: 778, kind: 'special', shape: 'wall', resource: 28, cd: 16, dur: 6, power: 3, desc: 'For 6 seconds incoming blows are blunted, and each one that lands mends you a little.' },
    { id: 'holynova', name: 'Holy Nova', level: 19, gold: 1093, kind: 'special', shape: 'nova', look: ['beacon', 'spark'], resource: 22, cd: 10, power: 12, radius: 3.6, heal: 14, desc: 'Light bursts out from you: it smites foes around you and mends you.' },
    { id: 'hammerofwrath', name: 'Hammer of Wrath', level: 22, gold: 1462, kind: 'special', shape: 'hammer', look: ['judgment', 'arrow'], resource: 22, cd: 9, power: 18, desc: 'Hurl a hammer of light. It strikes much harder on a foe under 35% health.' },
    { id: 'retribution', name: 'Retribution Aura', level: 25, gold: 1885, kind: 'special', shape: 'ring', look: ['divineprotection', 'spark'], resource: 20, cd: 16, dur: 8, power: 8, desc: 'For 8 seconds, any foe that strikes you is smitten in return.' },
    { id: 'blessingofmight', name: 'Blessing of Might', level: 28, gold: 2362, kind: 'special', shape: 'cross', look: ['devotion', 'fire'], resource: 18, cd: 24, dur: 10, desc: 'For 10 seconds your blows and your holy light are 20% stronger.' },
  ],
  paths: [
    {
      id: 'holy',
      name: 'Holy',
      color: '#ffe08a',
      skills: [
        { id: 'devotion', name: 'Devotion', tier: 1, max: 1, cost: 1, kind: 'passive', shape: 'cross', desc: 'Smite and holy healing are 12% stronger. +8 spirit and +40 health.' },
        { id: 'purity', name: "Purity", tier: 1, max: 2, cost: 1, kind: 'passive', shape: 'cross', look: ['devotion', 'spark'], mods: { spell: 0.04 }, desc: "Each rank: holy spells +4%." },
        { id: 'beacon', name: 'Beacon', tier: 2, max: 1, cost: 1, kind: 'passive', shape: 'nova', desc: 'Lay on Hands mends more. Smite returns more of the life it spends. Holy spells hit a little harder.' },
        { id: 'mercy', name: "Mercy", tier: 2, max: 2, cost: 1, kind: 'passive', shape: 'heart', look: ['layhands', 'heart'], mods: { healMul: 0.08 }, desc: "Each rank: healing +8%." },
        { id: 'radiance', name: 'Radiance', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'heart', look: ['layhands', 'nova'], desc: 'All your healing is 20% stronger, and Lay on Hands recovers faster.' },
        { id: 'wrathoflight', name: 'Wrath of Light', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'spark', look: ['smite', 'fire'], desc: 'Holy spells hit 12% harder, and Smite strikes with 6 more power.' },
        { id: 'sanctified', name: "Sanctified", tier: 4, max: 3, cost: 1, kind: 'passive', shape: 'nova', look: ['holynova', 'spark'], mods: { spell: 0.04, mana: 6 }, desc: "Each rank: holy spells +4% and +6 spirit." },
        { id: 'martyr', name: "Martyr", tier: 4, max: 2, cost: 1, kind: 'passive', shape: 'heart', look: ['radiance', 'shield'], mods: { hp: 80, healMul: 0.05 }, desc: "Each rank: +80 health and healing +5%." },
        { id: 'divineascension', name: 'Divine Ascension', tier: 5, max: 1, cost: 1, capstone: true, kind: 'special', shape: 'nova', look: ['holynova', 'heart'], resource: 32, cd: 45, power: 24, radius: 5, heal: 50, dur: 8, desc: 'Rise in light. You are mended by half your health, foes around you are smitten, and your holy power is 30% stronger for 8 seconds.' },
      ],
    },
    {
      id: 'juggernaut',
      name: 'Juggernaut',
      color: '#e0703a',
      skills: [
        { id: 'zeal', name: 'Zeal', tier: 1, max: 1, cost: 1, kind: 'passive', shape: 'axe', desc: 'Melee hits harder, and a drawn two-hander adds another 10%. +60 health.' },
        { id: 'heavyhand', name: "Heavy Hand", tier: 1, max: 2, cost: 1, kind: 'passive', shape: 'axe', look: ['zeal', 'bash'], mods: { melee: 0.04 }, desc: "Each rank: melee +4%." },
        { id: 'reckoning', name: 'Reckoning', tier: 2, max: 1, cost: 1, kind: 'passive', shape: 'drop', desc: 'Crusader Strike and Judgment hit harder and shove farther. Melee +10%.' },
        { id: 'crusade', name: "Crusade", tier: 2, max: 2, cost: 1, kind: 'passive', shape: 'hammer', look: ['crusader', 'fire'], mods: { crit: 0.03, hp: 40 }, desc: "Each rank: +3% critical chance and +40 health." },
        { id: 'righteousfury', name: 'Righteous Fury', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'axe', look: ['zeal', 'fire'], desc: 'Melee +12% and +100 health.' },
        { id: 'templar', name: 'Templar', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'hammer', look: ['crusader', 'whirl'], desc: 'Crusader Strike and Divine Storm cost less spirit and recover 25% faster.' },
        { id: 'vindication', name: "Vindication", tier: 4, max: 3, cost: 1, kind: 'passive', shape: 'hammer', look: ['hammerofwrath', 'execute'], mods: { melee: 0.04, spell: 0.03 }, desc: "Each rank: melee +4% and holy spells +3%." },
        { id: 'steadfast', name: "Steadfast", tier: 4, max: 2, cost: 1, kind: 'passive', shape: 'shield', look: ['templar', 'shield'], mods: { dr: 0.03 }, desc: "Each rank: 3% less damage taken." },
        { id: 'lightbringer', name: "Lightbringer's Verdict", tier: 5, max: 1, cost: 1, capstone: true, kind: 'special', shape: 'hammer', look: ['judgment', 'nova'], resource: 30, cd: 24, power: 36, reach: 4, dot: 0.1, knock: 10, desc: 'A towering blow of light across the foes in front of you. It strikes twice as hard on any foe under 35% health.' },
      ],
    },
    {
      id: 'defender',
      name: 'Defender',
      color: '#8ec8ff',
      skills: [
        { id: 'aegis', name: 'Aegis', tier: 1, max: 1, cost: 1, kind: 'passive', shape: 'shield', desc: 'Damage taken drops by 7%, or 16% with your shield up. Blocks shed more. +80 health.' },
        { id: 'plate', name: "Blessed Plate", tier: 1, max: 2, cost: 1, kind: 'passive', shape: 'shield', look: ['aegis', 'heart'], mods: { hp: 70 }, desc: "Each rank: +70 health." },
        { id: 'sanctuary', name: 'Sanctuary', tier: 2, max: 1, cost: 1, kind: 'passive', shape: 'shield', desc: 'A successful block mends you. Avenger\'s Shield stuns longer. +60 health.' },
        { id: 'ward', name: "Holy Ward", tier: 2, max: 2, cost: 1, kind: 'passive', shape: 'wall', look: ['faithshield', 'shield'], mods: { blockDr: 0.04 }, desc: "Each rank: a raised shield sheds 4% more." },
        { id: 'bastion', name: 'Bastion', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'shield', look: ['aegis', 'heart'], desc: '+120 health and 5% less damage taken.' },
        { id: 'lightsward', name: "Light's Ward", tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'wall', look: ['faithshield', 'nova'], desc: "Shield of Faith and Divine Protection last 2 seconds longer and mend more." },
        { id: 'bulwarkoffaith', name: "Bulwark of Faith", tier: 4, max: 3, cost: 1, kind: 'passive', shape: 'shield', look: ['divineprotection', 'heart'], mods: { dr: 0.02, hp: 50 }, desc: "Each rank: 2% less damage taken and +50 health." },
        { id: 'zealotsward', name: "Zealot's Ward", tier: 4, max: 2, cost: 1, kind: 'passive', shape: 'bash', look: ['avengershield', 'spark'], mods: { melee: 0.04, spell: 0.04 }, desc: "Each rank: melee +4% and holy spells +4%." },
        { id: 'guardianoflight', name: 'Guardian of Light', tier: 5, max: 1, cost: 1, capstone: true, kind: 'special', shape: 'wall', look: ['divineprotection', 'nova'], resource: 30, cd: 45, power: 10, dur: 8, desc: 'A winged guardian of light shields you for 8 seconds. You take 60% less damage, and every foe that strikes you is smitten.' },
      ],
    },
  ],
};

const rogue = {
  id: 'rogue',
  name: 'Rogue',
  blurb: 'A blade in the back, a step too quick to follow, or no one there at all.',
  resource: 'stamina',
  color: '#a98bff',
  /** Every Rogue has this from the first day: it is the class, not a talent. */
  passive: { id: 'backstab', name: 'Backstab', desc: 'Your melee blows deal double damage when you strike a foe from behind.' },
  /** Taught by the class trainers in Oakhollow, Gilantre and Falenstine, for gold, once the hunter is level enough. */
  trainer: [
    { id: 'stealth', name: 'Stealth', level: 1, gold: 13, kind: 'active', shape: 'eye', look: ['blink', 'eye'], resource: 10, cd: 14, dur: 6, desc: 'Slip out of sight for 6 seconds. Monsters lose track of you, and your first blow from hiding lands as a backstab. Striking, or being struck, ends it. You cannot hide in the moment after a blow lands on you.' },
    { id: 'sinisterstrike', name: 'Sinister Strike', level: 2, gold: 22, kind: 'active', shape: 'execute', look: ['execute', 'spark'], resource: 12, cd: 4, power: 12, reach: 2.4, dot: 0.45, desc: 'A quick, vicious stab at the foe in front of you.' },
    { id: 'gouge', name: 'Gouge', level: 3, gold: 37, kind: 'active', shape: 'bash', look: ['shieldbash', 'eye'], resource: 14, cd: 10, power: 6, reach: 2.3, dot: 0.4, stun: 1.8, desc: 'Rake at the eyes of the foe in front of you. It is stunned long enough for you to get behind it.' },
    { id: 'ambush', name: 'Ambush', level: 5, gold: 85, kind: 'special', shape: 'execute', look: ['execute', 'eye'], resource: 20, cd: 8, power: 18, reach: 2.5, dot: 0.4, desc: 'A heavy blow. From hiding or from behind it lands half again as hard, and is always a critical.' },
    { id: 'evasion', name: 'Evasion', level: 6, gold: 118, kind: 'special', shape: 'wall', look: ['bulwark', 'leap'], resource: 16, cd: 16, dur: 4, desc: 'For 4 seconds you slip most of every blow: damage taken drops by half.' },
    { id: 'kidneyshot', name: 'Kidney Shot', level: 8, gold: 202, kind: 'special', shape: 'bash', look: ['shieldbash', 'execute'], resource: 18, cd: 12, power: 9, reach: 2.4, dot: 0.4, stun: 2.4, desc: 'A low, cruel blow that stuns the foe in front of you for more than 2 seconds.' },
    { id: 'shadowstep', name: 'Shadowstep', level: 10, gold: 310, kind: 'special', shape: 'leap', look: ['blink', 'leap'], resource: 14, cd: 10, range: 10, desc: 'Vanish and step out behind the nearest foe, facing its back.' },
    { id: 'fanofknives', name: 'Fan of Knives', level: 12, gold: 442, kind: 'special', shape: 'whirl', look: ['whirlwind', 'arrow'], resource: 22, cd: 8, power: 10, radius: 4.2, desc: 'Spin and throw a ring of knives into everything around you.' },
    { id: 'cripplingpoison', name: 'Crippling Poison', level: 14, gold: 598, kind: 'special', shape: 'poison', look: ['packtactics', 'poison'], resource: 16, cd: 18, dur: 10, dps: 5, slow: 0.6, desc: 'Coat your blades for 10 seconds. Every blow poisons its victim and slows it.' },
    { id: 'sprint', name: 'Sprint', level: 16, gold: 778, kind: 'special', shape: 'leap', look: ['warcry', 'leap'], resource: 12, cd: 18, dur: 5, desc: 'Run half again as fast for 5 seconds.' },
    { id: 'eviscerate', name: 'Eviscerate', level: 19, gold: 1093, kind: 'special', shape: 'execute', look: ['cleave', 'execute'], resource: 24, cd: 9, power: 20, reach: 2.5, dot: 0.35, desc: 'A finishing cut. Much harder, and a critical, on a foe that is stunned or under 35% health.' },
    { id: 'smokebomb', name: 'Smoke Bomb', level: 22, gold: 1462, kind: 'special', shape: 'cloud', look: ['toxiccloud', 'eye'], resource: 22, cd: 22, radius: 3.6, dur: 5, slow: 0.5, desc: 'Break a smoke bomb at your feet. Foes in the smoke are slowed, and you are hidden while you stay inside it. A blow you strike shows you for a moment before the smoke takes you again.' },
    { id: 'bladeflurry', name: 'Blade Flurry', level: 25, gold: 1885, kind: 'special', shape: 'whirl', look: ['warcry', 'whirl'], resource: 22, cd: 18, dur: 6, desc: 'For 6 seconds your blades swing a quarter faster, and each blow that lands also cuts a second foe beside the first.' },
    { id: 'vanish', name: 'Vanish', level: 28, gold: 2362, kind: 'special', shape: 'eye', look: ['blink', 'cloud'], resource: 18, cd: 30, dur: 5, desc: 'Disappear in the middle of a fight. Every foe forgets you for 5 seconds, and your next blow is a critical backstab.' },
  ],
  paths: [
    {
      id: 'assassin',
      name: 'Assassin',
      color: '#e2495f',
      skills: [
        { id: 'coldblood', name: 'Cold Blood', tier: 1, max: 1, cost: 1, kind: 'passive', shape: 'execute', look: ['execute', 'drop'], desc: 'Backstabs deal 20% more damage. +3% critical chance.' },
        { id: 'honededge', name: 'Honed Edge', tier: 1, max: 2, cost: 1, kind: 'passive', shape: 'execute', look: ['keenedge', 'spark'], mods: { melee: 0.04 }, desc: 'Each rank: melee +4%.' },
        { id: 'opportunist', name: 'Opportunist', tier: 2, max: 1, cost: 1, kind: 'passive', shape: 'bash', look: ['shieldbash', 'execute'], desc: 'Stunned and slowed foes take 15% more from your blades. Sinister Strike costs less stamina.' },
        { id: 'cutthroat', name: 'Cutthroat', tier: 2, max: 2, cost: 1, kind: 'passive', shape: 'execute', look: ['keenedge', 'drop'], mods: { crit: 0.03 }, desc: 'Each rank: +3% critical chance.' },
        { id: 'murderousintent', name: 'Murderous Intent', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'drop', look: ['execute', 'fire'], desc: 'Foes under 35% health take 20% more from your blades. +60 health.' },
        { id: 'sealfate', name: 'Seal Fate', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'execute', look: ['cleave', 'mark'], desc: 'Ambush and Eviscerate strike with 6 more power and recover 25% faster.' },
        { id: 'viletoxins', name: 'Vile Toxins', tier: 4, max: 3, cost: 1, kind: 'passive', shape: 'poison', look: ['pandemic', 'drop'], mods: { poisonBonus: 1, melee: 0.03 }, desc: 'Each rank: your poison deals 1 more damage a second and melee +3%.' },
        { id: 'ruthless', name: 'Ruthlessness', tier: 4, max: 2, cost: 1, kind: 'passive', shape: 'drop', look: ['ragingblood', 'spark'], mods: { crit: 0.03, stamina: 6 }, desc: 'Each rank: +3% critical chance and +6 stamina.' },
        { id: 'deathmark', name: 'Death Mark', tier: 5, max: 1, cost: 1, capstone: true, kind: 'special', shape: 'mark', look: ['execute', 'mark'], resource: 30, cd: 40, power: 28, range: 11, dur: 8, amp: 0.3, desc: 'Step out of nowhere behind the nearest foe and strike. For 8 seconds it is marked for death: it takes 30% more damage, and every blow you land on it counts as a backstab.' },
      ],
    },
    {
      id: 'swiftblade',
      name: 'Swiftblade',
      color: '#ffd866',
      skills: [
        { id: 'quickness', name: 'Quickness', tier: 1, max: 1, cost: 1, kind: 'passive', shape: 'leap', look: ['blink', 'leap'], desc: 'You run 8% faster and your blades swing 8% faster.' },
        { id: 'fleetfooted', name: 'Fleet Footed', tier: 1, max: 2, cost: 1, kind: 'passive', shape: 'leap', look: ['fieldcraft', 'leap'], mods: { stamina: 8 }, desc: 'Each rank: +8 stamina.' },
        { id: 'adrenaline', name: 'Adrenaline', tier: 2, max: 1, cost: 1, kind: 'passive', shape: 'heart', look: ['ragingblood', 'heart'], desc: 'Stamina returns 30% faster, and a dodge roll costs a third less.' },
        { id: 'nimble', name: 'Nimble Fingers', tier: 2, max: 2, cost: 1, kind: 'passive', shape: 'spark', look: ['quickcast', 'spark'], mods: { haste: 0.04 }, desc: 'Each rank: skills recover 4% faster.' },
        { id: 'relentless', name: 'Relentless Strikes', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'whirl', look: ['unrelenting', 'spark'], desc: 'Every third blow that lands gives back 8 stamina.' },
        { id: 'acrobat', name: 'Acrobat', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'leap', look: ['disengage', 'shield'], desc: 'Sprint lasts 3 seconds longer. Sprint and Shadowstep recover 25% faster, and you take 5% less damage.' },
        { id: 'lightningreflexes', name: 'Lightning Reflexes', tier: 4, max: 3, cost: 1, kind: 'passive', shape: 'spark', look: ['quickcast', 'chain'], mods: { haste: 0.03, crit: 0.02 }, desc: 'Each rank: skills recover 3% faster and +2% critical chance.' },
        { id: 'secondwind', name: 'Second Wind', tier: 4, max: 2, cost: 1, kind: 'passive', shape: 'heart', look: ['fieldcraft', 'heart'], mods: { hp: 50, stamina: 6 }, desc: 'Each rank: +50 health and +6 stamina.' },
        { id: 'thousandcuts', name: 'A Thousand Cuts', tier: 5, max: 1, cost: 1, capstone: true, kind: 'special', shape: 'whirl', look: ['bloodstorm', 'spark'], resource: 30, cd: 36, power: 9, radius: 3.2, dur: 3, desc: 'Become a blur. For 3 seconds you cut every foe near you again and again, and you move too fast to be struck.' },
      ],
    },
    {
      id: 'shadow',
      name: 'Shadow',
      color: '#8a7bd8',
      skills: [
        { id: 'shadowcloak', name: 'Cloak of Shadows', tier: 1, max: 1, cost: 1, kind: 'passive', shape: 'eye', look: ['blink', 'shield'], desc: 'Stealth lasts 3 seconds longer, and you move at full speed while hidden.' },
        { id: 'softstep', name: 'Soft Step', tier: 1, max: 2, cost: 1, kind: 'passive', shape: 'shield', look: ['fieldcraft', 'shield'], mods: { dr: 0.02, hp: 40 }, desc: 'Each rank: 2% less damage taken and +40 health.' },
        { id: 'premeditation', name: 'Premeditation', tier: 2, max: 1, cost: 1, kind: 'passive', shape: 'eye', look: ['markedprey', 'eye'], desc: 'Your first blow from hiding deals 30% more damage and gives back 10 stamina.' },
        { id: 'elusive', name: 'Elusive', tier: 2, max: 2, cost: 1, kind: 'passive', shape: 'eye', look: ['sharpsight', 'leap'], mods: { crit: 0.03 }, desc: 'Each rank: +3% critical chance.' },
        { id: 'nightstalker', name: 'Nightstalker', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'eye', look: ['blink', 'mark'], desc: 'Stealth and Vanish recover 30% faster.' },
        { id: 'cheatdeath', name: 'Cheat Death', tier: 3, max: 1, cost: 1, kind: 'passive', shape: 'heart', look: ['stalwart', 'heart'], desc: '+100 health. Below 30% health you take 20% less damage.' },
        { id: 'dirtytricks', name: 'Dirty Tricks', tier: 4, max: 3, cost: 1, kind: 'passive', shape: 'bash', look: ['retaliation', 'eye'], mods: { melee: 0.03, haste: 0.03 }, desc: 'Each rank: melee +3% and skills recover 3% faster.' },
        { id: 'shadowveil', name: 'Shadow Veil', tier: 4, max: 2, cost: 1, kind: 'passive', shape: 'shield', look: ['steadfast', 'eye'], mods: { dr: 0.03, stamina: 6 }, desc: 'Each rank: 3% less damage taken and +6 stamina.' },
        { id: 'shadowdance', name: 'Shadow Dance', tier: 5, max: 1, cost: 1, capstone: true, kind: 'special', shape: 'eye', look: ['blink', 'whirl'], resource: 30, cd: 45, dur: 8, desc: 'For 8 seconds you fight from the shadows: you stay hidden while you strike, and every blow lands as a backstab.' },
      ],
    },
  ],
};

warrior.attributes = [
  { id: 'vitality', name: 'Vitality', max: 3, blurb: '+40 health each rank.', rankText: (n) => `+${n * 40} health` },
  { id: 'might', name: 'Might', max: 3, blurb: '+6% melee damage each rank.', rankText: (n) => `+${n * 6}% melee damage` },
  { id: 'guard', name: 'Guard', max: 3, blurb: '+3% damage reduction each rank.', rankText: (n) => `+${n * 3}% damage reduction` },
  { id: 'wrath', name: 'Wrath', max: 3, blurb: 'Fury builds faster each rank.', rankText: (n) => `+${n * 10}% Fury from hits` },
];
ranger.attributes = [
  { id: 'endurance', name: 'Endurance', max: 3, blurb: '+8 stamina each rank.', rankText: (n) => `+${n * 8} stamina` },
  { id: 'precision', name: 'Precision', max: 3, blurb: '+6% ranged damage each rank.', rankText: (n) => `+${n * 6}% ranged damage` },
  { id: 'agility', name: 'Agility', max: 3, blurb: '+3% critical chance each rank.', rankText: (n) => `+${n * 3}% critical chance` },
  { id: 'toxin', name: 'Toxin', max: 3, blurb: '+1 poison damage a second each rank.', rankText: (n) => `Poison +${n} damage a second` },
];
mage.attributes = [
  { id: 'spiritwell', name: 'Spirit', max: 3, blurb: '+6 spirit each rank.', rankText: (n) => `+${n * 6} spirit` },
  { id: 'arcana', name: 'Arcana', max: 3, blurb: '+6% spell damage each rank.', rankText: (n) => `+${n * 6}% spell damage` },
  { id: 'focus', name: 'Focus', max: 3, blurb: 'Spells cost 6% less spirit each rank.', rankText: (n) => `Spell cost -${n * 6}%` },
  { id: 'potency', name: 'Potency', max: 3, blurb: 'Burns, chills, and arcs grow stronger each rank.', rankText: (n) => `Burn +${n}, harder chills, more arcs` },
];

warrior.weapons = [
  { id: 'swordshield', name: 'Sword & Shield', max: 3, blurb: 'Swords hit 8% harder each rank. A raised shield sheds 4% more.', rankText: (n) => `+${n * 8}% sword damage, +${n * 4}% while blocking` },
  { id: 'twohand', name: 'Two-Handed', max: 3, blurb: 'Axes, hammers, mauls, and scythes hit 10% harder and shove farther each rank.', rankText: (n) => `+${n * 10}% damage, +${n * 12}% knockback` },
  { id: 'dual', name: 'Dual Wield', max: 3, blurb: 'Twin blades hit 6% harder, swing 7% faster, and crit 3% more each rank.', rankText: (n) => `+${n * 6}% damage, +${n * 7}% speed, +${n * 3}% crit` },
];
ranger.weapons = [
  { id: 'shortbow', name: 'Short Bow', max: 3, blurb: 'Short bows hit 6% harder and loose 7% faster each rank.', rankText: (n) => `+${n * 6}% damage, +${n * 7}% speed` },
  { id: 'longbow', name: 'Longbow', max: 3, blurb: 'Longbows hit 10% harder and crit 4% more each rank.', rankText: (n) => `+${n * 10}% damage, +${n * 4}% crit` },
  { id: 'crossbow', name: 'Crossbow', max: 3, blurb: 'Bolts hit 8% harder, punch through, and gain 2 damage each rank.', rankText: (n) => `+${n * 8}% damage, +${n * 2} bolt damage, pierce` },
];
mage.weapons = [
  { id: 'staff', name: 'Staff', max: 3, blurb: 'Staves add 8% spell damage and 4 spirit each rank.', rankText: (n) => `+${n * 8}% spell damage, +${n * 4} spirit` },
  { id: 'wand', name: 'Wand', max: 3, blurb: 'Wands add 5% spell damage and cut spirit costs 5% each rank.', rankText: (n) => `+${n * 5}% spell damage, spirit cost -${n * 5}%` },
  { id: 'tome', name: 'Spell Book', max: 3, blurb: 'Spell books add 7% spell damage, 6 spirit, and 3% crit each rank.', rankText: (n) => `+${n * 7}% spell damage, +${n * 6} spirit, +${n * 3}% crit` },
];

paladin.attributes = [
  { id: 'faith', name: 'Faith', max: 3, blurb: '+6 spirit each rank.', rankText: (n) => `+${n * 6} spirit` },
  { id: 'grace', name: 'Grace', max: 3, blurb: '+6% smite and holy healing each rank.', rankText: (n) => `+${n * 6}% holy power` },
  { id: 'valor', name: 'Valor', max: 3, blurb: '+6% melee damage each rank.', rankText: (n) => `+${n * 6}% melee damage` },
  { id: 'resolve', name: 'Resolve', max: 3, blurb: 'Damage taken drops 3% each rank.', rankText: (n) => `${n * 3}% less damage taken` },
];

paladin.weapons = [
  { id: 'swordshield', name: 'Sword & Shield', max: 3, blurb: 'One-hand blades hit 8% harder each rank. A raised shield sheds 4% more.', rankText: (n) => `+${n * 8}% sword damage, +${n * 4}% while blocking` },
  { id: 'twohand', name: 'Two-Handed', max: 3, blurb: 'Greatswords, hammers, and mauls hit 10% harder and shove farther each rank.', rankText: (n) => `+${n * 10}% damage, +${n * 12}% knockback` },
  { id: 'smitearm', name: 'Smite', max: 3, blurb: 'Smite, Judgment, and holy healing grow 8% stronger each rank.', rankText: (n) => `+${n * 8}% holy power` },
];

// A Rogue's attributes are ones the other classes already train (same ids, same effect), in a Rogue's order.
rogue.attributes = [
  { id: 'might', name: 'Might', max: 3, blurb: '+6% melee damage each rank.', rankText: (n) => `+${n * 6}% melee damage` },
  { id: 'agility', name: 'Agility', max: 3, blurb: '+3% critical chance each rank.', rankText: (n) => `+${n * 3}% critical chance` },
  { id: 'endurance', name: 'Endurance', max: 3, blurb: '+8 stamina each rank.', rankText: (n) => `+${n * 8} stamina` },
  { id: 'vitality', name: 'Vitality', max: 3, blurb: '+40 health each rank.', rankText: (n) => `+${n * 40} health` },
];

// A Rogue's masteries go by the kind of one-handed weapon in the hand (ROGUE_MASTERY_WTYPE), not by fighting style.
rogue.weapons = [
  { id: 'daggers', name: 'Daggers', max: 3, blurb: 'Daggers hit 8% harder and crit 4% more each rank.', rankText: (n) => `+${n * 8}% dagger damage, +${n * 4}% crit` },
  { id: 'blades', name: 'Swords', max: 3, blurb: 'One-handed swords hit 8% harder and swing 5% faster each rank.', rankText: (n) => `+${n * 8}% sword damage, +${n * 5}% speed` },
  { id: 'maces', name: 'Maces', max: 3, blurb: 'One-handed maces and hammers hit 9% harder and shove farther each rank.', rankText: (n) => `+${n * 9}% mace damage, +${n * 10}% knockback` },
];

/** The catalog weapon type (gear.wtype) each Rogue mastery trains. */
export const ROGUE_MASTERY_WTYPE = { daggers: 'dagger', blades: 'onesword', maces: 'hammer' };

export const STYLE_LABEL = {
  swordshield: 'Sword & Shield',
  twohand: 'Two-Handed',
  dual: 'Dual Wield',
  shortbow: 'Short Bow',
  longbow: 'Longbow',
  crossbow: 'Crossbow',
  staff: 'Staff',
  wand: 'Wand',
  tome: 'Spell Book',
};

export const CLASSES = { warrior, ranger, mage, paladin, rogue };

export function attrDef(classId, id) {
  return (CLASSES[classId]?.attributes || []).find((a) => a.id === id) || null;
}

export function weaponDef(classId, id) {
  return (CLASSES[classId]?.weapons || []).find((w) => w.id === id) || null;
}

export const SKILLS = {};
export const PATHS = {};

for (const cls of Object.values(CLASSES)) {
  for (const skill of cls.trainer) {
    SKILLS[skill.id] = { ...skill, cost: 0, source: 'trainer', classId: cls.id, pathId: null, pathName: 'Trainer', color: cls.color, req: null, res: cls.resource };
  }
  for (const path of cls.paths) {
    PATHS[path.id] = { ...path, classId: cls.id };
    for (const skill of path.skills) {
      SKILLS[skill.id] = {
        ...skill,
        source: skill.capstone ? 'capstone' : 'talent',
        max: skill.max || 1,
        classId: cls.id,
        pathId: path.id,
        pathName: path.name,
        color: path.color,
        req: null,
        res: cls.resource,
      };
    }
  }
}

export const CLASS_LIST = [warrior, ranger, mage, paladin, rogue];

/** Talents and capstones no longer exclude each other; kept for older callers. */
export function rivalOf() {
  return null;
}

/** Skills a class trainer teaches, in level order. */
export function trainerSkills(classId) {
  return (CLASSES[classId]?.trainer || []).map((s) => SKILLS[s.id]);
}

/** True for a skill learned by spending talent points (talents and capstones), false for trainer skills. */
export function isTalent(id) {
  const s = SKILLS[id];
  return !!s && s.source !== 'trainer';
}
