/**
 * Hunter paths. Each path runs six skills deep, then ends in a choice of two capstones (skills with `choice` set to
 * the path id): a hunter may learn one or the other, not both. Attributes and weapon masteries spend the same
 * points. `look` borrows existing art: [the skill whose icon, pose and cast flourish it uses, an emblem shape].
 */

export const RESOURCE_NAME = { fury: 'Fury', stamina: 'Stamina', mana: 'Spirit' };

const warrior = {
  id: 'warrior',
  name: 'Warrior',
  blurb: 'Steel, fury, and the willingness to be hit first.',
  resource: 'fury',
  color: '#e23b3b',
  paths: [
    {
      id: 'tank',
      name: 'Tank',
      color: '#7ec8ff',
      skills: [
        { id: 'fortify', name: 'Fortify', kind: 'passive', cost: 1, shape: 'shield', desc: 'Damage taken drops by 10%, or 22% while your shield is up. +10 health.' },
        { id: 'shieldbash', name: 'Shield Bash', kind: 'active', cost: 1, shape: 'bash', resource: 18, cd: 5, power: 9, reach: 2.3, dot: 0.35, knock: 8, stun: 0.9, desc: 'Slam the shield in a cone. Stuns and knocks foes back.' },
        { id: 'bulwark', name: 'Bulwark', kind: 'special', cost: 2, shape: 'wall', resource: 30, cd: 12, dur: 4, desc: 'For 4 seconds almost nothing gets through. Stacks with Fortify.' },
        { id: 'brace', name: 'Brace', kind: 'passive', cost: 1, shape: 'shield', desc: 'Shield Bash hits harder and stuns longer, and costs less Fury. +6 health.' },
        { id: 'ironcitadel', name: 'Iron Citadel', kind: 'special', cost: 2, shape: 'wall', resource: 26, cd: 16, desc: 'For 6 seconds, the next three hits that land deal 1 damage.' },
        { id: 'shieldslam', name: 'Shield Slam', kind: 'special', cost: 2, shape: 'bash', look: ['earthquake', 'bash'], resource: 24, cd: 11, power: 12, radius: 3, stun: 1.2, dur: 3, desc: 'Drive the shield into the ground. Foes around you are stunned, and for 3 seconds you shrug off a third of every blow.' },
        { id: 'unbreakable', name: 'Unbreakable', kind: 'passive', cost: 2, shape: 'shield', look: ['fortify', 'heart'], choice: 'tank', desc: 'Choose one. Below 35% health you take 25% less damage. +15 health.' },
        { id: 'retaliation', name: 'Retaliation', kind: 'passive', cost: 2, shape: 'bash', look: ['shieldbash', 'execute'], choice: 'tank', desc: 'Choose one. A blocked blow strikes back at the attacker. Shield Bash and Shield Slam cost less Fury and recover 30% faster.' },
      ],
    },
    {
      id: 'fury',
      name: 'Fury',
      color: '#ff7a3a',
      skills: [
        { id: 'bloodlust', name: 'Bloodlust', kind: 'passive', cost: 1, shape: 'drop', desc: 'Melee hits harder as Fury rises, and those hits build Fury faster.' },
        { id: 'whirlwind', name: 'Whirlwind', kind: 'active', cost: 1, shape: 'whirl', resource: 28, cd: 7, power: 11, radius: 2.6, desc: 'Spin and cut everything around you.' },
        { id: 'execute', name: 'Execute', kind: 'special', cost: 2, shape: 'execute', resource: 24, cd: 8, power: 8, reach: 2.5, dot: 0.4, desc: 'A heavy chop. Much harder, and a critical, on foes under 40% health.' },
        { id: 'rampage', name: 'Rampage', kind: 'passive', cost: 1, shape: 'drop', desc: 'Whirlwind reaches farther. Execute catches foes under half health. Melee +10%, and those skills cost less Fury.' },
        { id: 'bloodstorm', name: 'Bloodstorm', kind: 'special', cost: 2, shape: 'whirl', resource: 20, cd: 12, desc: 'A storm around you. It hits harder the more Fury you are holding.' },
        { id: 'cleave', name: 'Cleave', kind: 'special', cost: 2, shape: 'execute', look: ['execute', 'whirl'], resource: 18, cd: 6, power: 13, reach: 3.2, dot: -0.2, desc: 'A huge sweeping cut through everything in front of you. Each foe it hits gives back Fury.' },
        { id: 'berserker', name: 'Berserker', kind: 'passive', cost: 2, shape: 'drop', look: ['bloodlust', 'fire'], choice: 'fury', desc: 'Choose one. Below half health your melee hits 20% harder and Fury builds on its own.' },
        { id: 'bloodthirst', name: 'Bloodthirst', kind: 'passive', cost: 2, shape: 'drop', look: ['rampage', 'heart'], choice: 'fury', desc: 'Choose one. Every melee hit that lands mends you for 1 health, 2 while Fury is above half.' },
      ],
    },
    {
      id: 'barbarian',
      name: 'Barbarian',
      color: '#e23b4a',
      skills: [
        { id: 'savage', name: 'Savage', kind: 'passive', cost: 1, shape: 'axe', desc: 'Melee damage +20% and +8 health.' },
        { id: 'leap', name: 'Leap', kind: 'active', cost: 1, shape: 'leap', resource: 22, cd: 7, power: 14, radius: 2.4, desc: 'Hurl yourself forward and slam the ground.' },
        { id: 'warcry', name: 'War Cry', kind: 'special', cost: 2, shape: 'cry', resource: 30, cd: 14, radius: 5, stun: 0.7, dur: 5, desc: 'Stun nearby foes and swing harder for 5 seconds.' },
        { id: 'thickhide', name: 'Thick Hide', kind: 'passive', cost: 1, shape: 'axe', desc: '+12 health. Leap slams harder and wider.' },
        { id: 'earthquake', name: 'Earthquake', kind: 'special', cost: 2, shape: 'leap', resource: 28, cd: 12, desc: 'Slam the ground where you stand. The shock stuns and throws foes back.' },
        { id: 'hurlaxe', name: 'Hurl Axe', kind: 'special', cost: 2, shape: 'axe', look: ['savage', 'arrow'], resource: 20, cd: 7, power: 15, desc: 'Throw a spinning axe that cuts through every foe in its path.' },
        { id: 'warlord', name: 'Warlord', kind: 'passive', cost: 2, shape: 'cry', look: ['warcry', 'axe'], choice: 'barbarian', desc: 'Choose one. War Cry reaches farther and lasts 3 seconds longer. Leap and Earthquake recover 25% faster.' },
        { id: 'colossus', name: 'Colossus', kind: 'passive', cost: 2, shape: 'axe', look: ['thickhide', 'shield'], choice: 'barbarian', desc: 'Choose one. +22 health and 6% less damage taken. Your melee shoves foes farther.' },
      ],
    },
  ],
};

const ranger = {
  id: 'ranger',
  name: 'Ranger',
  blurb: 'A wolf, a poisoned edge, or one careful shot.',
  resource: 'stamina',
  color: '#7dce4a',
  paths: [
    {
      id: 'companion',
      name: 'Companion',
      color: '#d2b48c',
      skills: [
        { id: 'bond', name: 'Bond', kind: 'passive', cost: 1, shape: 'heart', desc: 'Your wolf bites harder, and each bite mends you a little.' },
        { id: 'callwolf', name: 'Call Wolf', kind: 'active', cost: 1, shape: 'wolf', resource: 18, cd: 16, dur: 30, desc: 'Summon a wolf for 30 seconds. It bites whatever you are fighting.' },
        { id: 'packtactics', name: 'Pack Tactics', kind: 'special', cost: 2, shape: 'pack', resource: 16, cd: 10, dur: 5, desc: 'You and your wolf hit harder for 5 seconds. The wolf lunges in.' },
        { id: 'alpha', name: 'Alpha', kind: 'passive', cost: 1, shape: 'heart', desc: 'The wolf stays longer, bites harder, and mends you more with each bite.' },
        { id: 'howl', name: 'Howl', kind: 'special', cost: 2, shape: 'cry', resource: 18, cd: 12, desc: 'You and the wolf cry out. Nearby foes take a hit, and you catch your breath.' },
        { id: 'callofthewild', name: 'Call of the Wild', kind: 'special', cost: 2, shape: 'wolf', look: ['callwolf', 'cry'], resource: 20, cd: 18, dur: 6, radius: 4.5, desc: 'Your wolf answers at full strength and bites twice as fast for 6 seconds. Nearby foes are slowed by the cry.' },
        { id: 'packleader', name: 'Pack Leader', kind: 'passive', cost: 2, shape: 'pack', look: ['packtactics', 'mark'], choice: 'companion', desc: "Choose one. Your wolf's Pounce recovers 40% faster and hits much harder." },
        { id: 'loyalcompanion', name: 'Loyal Companion', kind: 'passive', cost: 2, shape: 'heart', look: ['bond', 'wolf'], choice: 'companion', desc: 'Choose one. Call Wolf lasts 90 seconds, and every bite mends you more.' },
      ],
    },
    {
      id: 'poison',
      name: 'Poison',
      color: '#7dff5a',
      skills: [
        { id: 'venom', name: 'Venom Coating', kind: 'passive', cost: 1, shape: 'poison', desc: 'Weapon hits poison for 4 damage a second, for 4 seconds.' },
        { id: 'poisonvolley', name: 'Poison Volley', kind: 'active', cost: 1, shape: 'arrow', resource: 14, cd: 6, power: 6, desc: 'Loose three poisoned arrows.' },
        { id: 'toxiccloud', name: 'Toxic Cloud', kind: 'special', cost: 2, shape: 'cloud', resource: 20, cd: 11, radius: 2.2, dur: 5, dps: 5, slow: 0.55, desc: 'Leave a poison mist ahead of you. It slows anything standing in it.' },
        { id: 'concentrated', name: 'Concentrated Venom', kind: 'passive', cost: 1, shape: 'poison', desc: 'Every poison you apply lasts longer and deals 3 more damage a second.' },
        { id: 'plaguearrow', name: 'Plague Arrow', kind: 'special', cost: 2, shape: 'arrow', resource: 16, cd: 8, power: 12, desc: 'One heavy arrow. It poisons much harder than a coated blade.' },
        { id: 'venomburst', name: 'Venom Burst', kind: 'special', cost: 2, shape: 'poison', look: ['toxiccloud', 'nova'], resource: 18, cd: 10, power: 10, range: 10, desc: 'Every poisoned foe near you bursts, taking a heavy hit that grows with the poison in it.' },
        { id: 'virulence', name: 'Virulence', kind: 'passive', cost: 2, shape: 'poison', look: ['concentrated', 'arrow'], choice: 'poison', desc: 'Choose one. Poison deals 2 more damage a second, and Poison Volley looses five arrows.' },
        { id: 'paralytic', name: 'Paralytic Toxin', kind: 'passive', cost: 2, shape: 'cloud', look: ['venom', 'ice'], choice: 'poison', desc: 'Choose one. Every poison you apply also slows its victim hard.' },
      ],
    },
    {
      id: 'sniper',
      name: 'Sniper',
      color: '#e8d48a',
      skills: [
        { id: 'deadeye', name: 'Deadeye', kind: 'passive', cost: 1, shape: 'eye', desc: 'Stand still a moment and your next ranged shot is aimed: a critical with extra damage.' },
        { id: 'aimedshot', name: 'Aimed Shot', kind: 'active', cost: 1, shape: 'shot', resource: 16, cd: 5, power: 18, desc: 'A heavy arrow that punches through.' },
        { id: 'markedprey', name: 'Marked Prey', kind: 'special', cost: 2, shape: 'mark', resource: 12, cd: 10, range: 16, dur: 6, amp: 0.4, desc: 'Mark the nearest foe. It takes 40% more damage for 6 seconds.' },
        { id: 'killshot', name: 'Kill Shot', kind: 'passive', cost: 1, shape: 'mark', desc: 'Marks cut deeper, and your ranged shots hurt a marked foe even more.' },
        { id: 'snipe', name: 'Snipe', kind: 'special', cost: 2, shape: 'shot', resource: 18, cd: 8, desc: 'A piercing shot that marks whatever it hits. Standing still makes it deadly.' },
        { id: 'rainofarrows', name: 'Rain of Arrows', kind: 'special', cost: 2, shape: 'arrow', look: ['poisonvolley', 'cloud'], resource: 20, cd: 12, power: 7, radius: 3, dur: 2.4, range: 14, desc: 'A storm of arrows falls on the nearest foe and everything around it for a few seconds.' },
        { id: 'eagleeye', name: 'Eagle Eye', kind: 'passive', cost: 2, shape: 'eye', look: ['deadeye', 'mark'], choice: 'sniper', desc: 'Choose one. +10% critical chance with ranged shots, and Deadeye takes aim twice as fast.' },
        { id: 'piercingshots', name: 'Piercing Shots', kind: 'passive', cost: 2, shape: 'shot', look: ['aimedshot', 'chain'], choice: 'sniper', desc: 'Choose one. Every arrow punches through foes, and ranged damage +12%.' },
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
  paths: [
    {
      id: 'fire',
      name: 'Fire',
      color: '#ff6a2a',
      skills: [
        { id: 'kindle', name: 'Kindle', kind: 'passive', cost: 1, shape: 'fire', desc: 'Your spells set foes burning. +10 spirit.' },
        { id: 'fireball', name: 'Fireball', kind: 'active', cost: 1, shape: 'fire', resource: 12, cd: 4, power: 8, splash: 10, radius: 2.2, desc: 'A bolt that bursts on impact and burns nearby foes.' },
        { id: 'flamewave', name: 'Flame Wave', kind: 'special', cost: 2, shape: 'wave', resource: 16, cd: 8, power: 12, reach: 3.3, dot: 0.25, desc: 'A cone of fire that burns.' },
        { id: 'immolate', name: 'Immolate', kind: 'passive', cost: 1, shape: 'fire', desc: 'Burns deal more damage, and Fireball bursts wider and harder.' },
        { id: 'meteor', name: 'Meteor', kind: 'special', cost: 2, shape: 'fire', resource: 22, cd: 10, desc: 'Call down a slow, heavy fireball. The blast burns everything it catches.' },
        { id: 'inferno', name: 'Inferno', kind: 'special', cost: 2, shape: 'fire', look: ['flamewave', 'nova'], resource: 22, cd: 11, power: 14, radius: 3.8, desc: 'A ring of fire erupts around you, burning everything it touches.' },
        { id: 'combustion', name: 'Combustion', kind: 'passive', cost: 2, shape: 'fire', look: ['immolate', 'spark'], choice: 'fire', desc: 'Choose one. Burns deal 3 more damage a second, and Fireball and Meteor burst wider.' },
        { id: 'phoenixheart', name: 'Phoenix Heart', kind: 'passive', cost: 2, shape: 'heart', look: ['kindle', 'heart'], choice: 'fire', desc: 'Choose one. +20 spirit and 8% more spell damage. Spirit flows back faster.' },
      ],
    },
    {
      id: 'ice',
      name: 'Ice',
      color: '#8fd4ff',
      skills: [
        { id: 'hoarfrost', name: 'Hoarfrost', kind: 'passive', cost: 1, shape: 'ice', desc: 'Your spells slow foes.' },
        { id: 'frostbolt', name: 'Frost Bolt', kind: 'active', cost: 1, shape: 'ice', resource: 10, cd: 3, power: 9, desc: 'An ice bolt that chills hard.' },
        { id: 'icenova', name: 'Ice Nova', kind: 'special', cost: 2, shape: 'nova', resource: 18, cd: 9, power: 9, radius: 3.2, desc: 'Frost bursts around you. Foes already chilled are frozen solid.' },
        { id: 'deepfreeze', name: 'Deep Freeze', kind: 'passive', cost: 1, shape: 'ice', desc: 'Your chills last longer and bite harder. Frozen foes stay locked a little longer.' },
        { id: 'glacier', name: 'Glacier', kind: 'special', cost: 2, shape: 'ice', resource: 16, cd: 8, desc: 'A wave of ice ahead of you. It damages and chills hard.' },
        { id: 'blizzard', name: 'Blizzard', kind: 'special', cost: 2, shape: 'ice', look: ['icenova', 'cloud'], resource: 22, cd: 13, radius: 3.4, dur: 5, dps: 7, range: 12, desc: 'Ice storms down on the nearest foe for 5 seconds, hurting and slowing all inside.' },
        { id: 'shatter', name: 'Shatter', kind: 'passive', cost: 2, shape: 'ice', look: ['deepfreeze', 'execute'], choice: 'ice', desc: 'Choose one. Spells hit frozen and chilled foes 25% harder.' },
        { id: 'icebarrier', name: 'Ice Barrier', kind: 'passive', cost: 2, shape: 'shield', look: ['hoarfrost', 'shield'], choice: 'ice', desc: 'Choose one. +12 health and 10% less damage taken. Foes that strike you are chilled.' },
      ],
    },
    {
      id: 'lightning',
      name: 'Lightning',
      color: '#d7e4ff',
      skills: [
        { id: 'static', name: 'Static', kind: 'passive', cost: 1, shape: 'spark', desc: 'A spell hit sometimes arcs to a second foe for half damage.' },
        { id: 'spark', name: 'Spark', kind: 'active', cost: 1, shape: 'spark', resource: 8, cd: 2, power: 7, desc: 'A quick, cheap bolt.' },
        { id: 'chainlightning', name: 'Chain Lightning', kind: 'special', cost: 2, shape: 'chain', resource: 16, cd: 7, desc: 'Lightning jumps across up to four foes.' },
        { id: 'overcharge', name: 'Overcharge', kind: 'passive', cost: 1, shape: 'spark', desc: 'Chain Lightning hits harder, and Static arcs more often.' },
        { id: 'thunderclap', name: 'Thunderclap', kind: 'special', cost: 2, shape: 'chain', resource: 18, cd: 9, desc: 'Lightning bursts around you and staggers everything it touches.' },
        { id: 'stormcall', name: 'Storm Call', kind: 'special', cost: 2, shape: 'chain', look: ['chainlightning', 'cloud'], resource: 20, cd: 10, power: 12, range: 11, desc: 'Bolts fall from above on up to five foes around you.' },
        { id: 'conductor', name: 'Conductor', kind: 'passive', cost: 2, shape: 'spark', look: ['overcharge', 'chain'], choice: 'lightning', desc: 'Choose one. Chain Lightning leaps to six foes, and Static arcs half the time.' },
        { id: 'surge', name: 'Surge', kind: 'passive', cost: 2, shape: 'spark', look: ['static', 'drop'], choice: 'lightning', desc: 'Choose one. Spells cost 15% less spirit and every skill recovers 12% faster.' },
      ],
    },
  ],
};

warrior.attributes = [
  { id: 'vitality', name: 'Vitality', max: 3, blurb: '+4 health each rank.', rankText: (n) => `+${n * 4} health` },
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

const paladin = {
  id: 'paladin',
  name: 'Paladin',
  blurb: 'An oath of light. Heal the wounded, smite the wicked, and hold the line.',
  resource: 'mana',
  color: '#f0d48a',
  paths: [
    {
      id: 'holy',
      name: 'Holy',
      color: '#ffe08a',
      skills: [
        { id: 'devotion', name: 'Devotion', kind: 'passive', cost: 1, shape: 'cross', desc: 'Smite and holy healing are 12% stronger. +8 spirit and +4 health.' },
        { id: 'layhands', name: 'Lay on Hands', kind: 'active', cost: 1, shape: 'heart', resource: 16, cd: 8, power: 22, desc: 'A burst of light mends you where you stand, or the hunter you have targeted.' },
        { id: 'smite', name: 'Smite', kind: 'special', cost: 2, shape: 'spark', resource: 14, cd: 5, power: 16, desc: 'A bolt of holy light. It strikes one foe and mends you for part of the blow.' },
        { id: 'beacon', name: 'Beacon', kind: 'passive', cost: 1, shape: 'nova', desc: 'Lay on Hands mends more. Smite returns more of the life it spends. Holy spells hit a little harder.' },
        { id: 'consecration', name: 'Consecration', kind: 'special', cost: 2, shape: 'ring', resource: 24, cd: 14, radius: 3.4, dur: 6, dps: 6, heal: 4, desc: 'Holy ground under your feet. It burns foes and mends you while you stand in it.' },
        { id: 'holynova', name: 'Holy Nova', kind: 'special', cost: 2, shape: 'nova', look: ['beacon', 'spark'], resource: 22, cd: 10, power: 12, radius: 3.6, heal: 14, desc: 'Light bursts out from you: it smites foes around you and mends you.' },
        { id: 'radiance', name: 'Radiance', kind: 'passive', cost: 2, shape: 'heart', look: ['layhands', 'nova'], choice: 'holy', desc: 'Choose one. All your healing is 20% stronger, and Lay on Hands recovers faster.' },
        { id: 'wrathoflight', name: 'Wrath of Light', kind: 'passive', cost: 2, shape: 'spark', look: ['smite', 'fire'], choice: 'holy', desc: 'Choose one. Holy spells hit 12% harder, and Smite strikes with 6 more power.' },
      ],
    },
    {
      id: 'juggernaut',
      name: 'Juggernaut',
      color: '#e0703a',
      skills: [
        { id: 'zeal', name: 'Zeal', kind: 'passive', cost: 1, shape: 'axe', desc: 'Melee hits harder, and a drawn two-hander adds another 10%. +6 health.' },
        { id: 'crusader', name: 'Crusader Strike', kind: 'active', cost: 1, shape: 'hammer', resource: 16, cd: 6, power: 14, reach: 2.7, dot: 0.15, knock: 6, desc: 'A wide holy cleave. A two-hander makes the arc hit harder.' },
        { id: 'judgment', name: 'Judgment', kind: 'special', cost: 2, shape: 'execute', resource: 20, cd: 8, power: 18, reach: 3.4, dot: 0.55, knock: 8, desc: 'An overhead smite in a tight line. A two-hander turns it into a finisher.' },
        { id: 'reckoning', name: 'Reckoning', kind: 'passive', cost: 1, shape: 'drop', desc: 'Crusader Strike and Judgment hit harder and shove farther. Melee +10%.' },
        { id: 'divinestorm', name: 'Divine Storm', kind: 'special', cost: 2, shape: 'whirl', resource: 26, cd: 12, power: 13, radius: 3.1, desc: 'Spin a ring of holy blades through everything around you.' },
        { id: 'hammerofwrath', name: 'Hammer of Wrath', kind: 'special', cost: 2, shape: 'hammer', look: ['judgment', 'arrow'], resource: 22, cd: 9, power: 18, desc: 'Hurl a hammer of light. It strikes much harder on a foe under 35% health.' },
        { id: 'righteousfury', name: 'Righteous Fury', kind: 'passive', cost: 2, shape: 'axe', look: ['zeal', 'fire'], choice: 'juggernaut', desc: 'Choose one. Melee +12% and +10 health.' },
        { id: 'templar', name: 'Templar', kind: 'passive', cost: 2, shape: 'hammer', look: ['crusader', 'whirl'], choice: 'juggernaut', desc: 'Choose one. Crusader Strike and Divine Storm cost less spirit and recover 25% faster.' },
      ],
    },
    {
      id: 'defender',
      name: 'Defender',
      color: '#8ec8ff',
      skills: [
        { id: 'aegis', name: 'Aegis', kind: 'passive', cost: 1, shape: 'shield', desc: 'Damage taken drops by 7%, or 16% with your shield up. Blocks shed more. +8 health.' },
        { id: 'faithshield', name: 'Shield of Faith', kind: 'active', cost: 1, shape: 'wall', resource: 18, cd: 10, dur: 4, power: 8, desc: 'A golden barrier for 4 seconds, and a little mending as it rises.' },
        { id: 'avengershield', name: "Avenger's Shield", kind: 'special', cost: 2, shape: 'bash', resource: 16, cd: 7, power: 11, stun: 1.15, desc: 'Hurl a holy shield. It smites the first foe and stuns them.' },
        { id: 'sanctuary', name: 'Sanctuary', kind: 'passive', cost: 1, shape: 'shield', desc: 'A successful block mends you. Avenger\'s Shield stuns longer. +6 health.' },
        { id: 'divineprotection', name: 'Divine Protection', kind: 'special', cost: 2, shape: 'wall', resource: 28, cd: 16, dur: 6, power: 3, desc: 'For 6 seconds incoming blows are blunted, and each one that lands mends you a little.' },
        { id: 'retribution', name: 'Retribution Aura', kind: 'special', cost: 2, shape: 'ring', look: ['divineprotection', 'spark'], resource: 20, cd: 16, dur: 8, power: 8, desc: 'For 8 seconds, any foe that strikes you is smitten in return.' },
        { id: 'bastion', name: 'Bastion', kind: 'passive', cost: 2, shape: 'shield', look: ['aegis', 'heart'], choice: 'defender', desc: 'Choose one. +12 health and 5% less damage taken.' },
        { id: 'lightsward', name: "Light's Ward", kind: 'passive', cost: 2, shape: 'wall', look: ['faithshield', 'nova'], choice: 'defender', desc: "Choose one. Shield of Faith and Divine Protection last 2 seconds longer and mend more." },
      ],
    },
  ],
};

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

export const CLASSES = { warrior, ranger, mage, paladin };

export function attrDef(classId, id) {
  return (CLASSES[classId]?.attributes || []).find((a) => a.id === id) || null;
}

export function weaponDef(classId, id) {
  return (CLASSES[classId]?.weapons || []).find((w) => w.id === id) || null;
}

export const SKILLS = {};
export const PATHS = {};

for (const cls of Object.values(CLASSES)) {
  for (const path of cls.paths) {
    PATHS[path.id] = { ...path, classId: cls.id };
    let prev = null;
    let trunk = null;
    for (const skill of path.skills) {
      // Both capstones hang off the last skill before them; the trunk runs one after another.
      const req = skill.choice ? trunk : prev;
      SKILLS[skill.id] = {
        ...skill,
        classId: cls.id,
        pathId: path.id,
        pathName: path.name,
        color: path.color,
        req,
        res: cls.resource,
      };
      if (!skill.choice) trunk = skill.id;
      prev = skill.id;
    }
  }
}

export const CLASS_LIST = [warrior, ranger, mage, paladin];

/** The other capstone of a choice: learning one locks the other. */
export function rivalOf(id) {
  const sk = SKILLS[id];
  if (!sk?.choice) return null;
  return Object.values(SKILLS).find((o) => o.id !== id && o.choice === sk.choice && o.classId === sk.classId)?.id || null;
}
