/**
 * The bosses of Casindora's two great instances, ten in each: nine lieutenants and a lord.
 *
 *   Castle Hollowmere   the court of Duke Valdric Corvane, who sold the morning
 *   The Loomdeep        the hive under the Temple of the Vine, and Ysmera who weaves it
 *
 * Their maps are in src/data/greatDens.js, and how each fights on its ground in src/data/greatKits.js. Shared by the
 * client (models, windups, the solo brain) and the World 1 server, which runs them. An attack is one of
 * the shapes of src/data/areaBoss.js and hits every hunter who stands in it. Beside the shape each names:
 *   part    the stroke the body makes (src/entities/areaBossAI.js, src/entities/crawlerAI.js)
 *   fx      what breaks out of the floor where it lands (src/entities/grandFx.js)
 *   label   its name, for the bestiary
 */

/** One attack. `at` is its shape and numbers. */
const sk = (label, part, fx, at) => ({ label, part, fx, ...at });
const blast = (off, r, dmg, knock, wind, strike, range, more) => ({ shape: 'blast', off, r, dmg, knock, wind, strike, range, ...more });
const line = (w, l, dmg, knock, wind, strike, range, more) => ({ shape: 'line', w, l, dmg, knock, wind, strike, range, ...more });
const fan = (arms, spread, w, l, dmg, knock, wind, strike, range, more) => ({ shape: 'fan', arms, spread, w, l, dmg, knock, wind, strike, range, ...more });
const cross = (arms, w, l, dmg, knock, wind, strike, range, more) => ({ shape: 'cross', arms, w, l, dmg, knock, wind, strike, range, ...more });
const rain = (n, out, r, dmg, knock, wind, strike, range, more) => ({ shape: 'rain', n, out, r, dmg, knock, wind, strike, range, ...more });
const ring = (r0, r, dmg, knock, wind, strike, range, more) => ({ shape: 'ring', r0, r, dmg, knock, wind, strike, range, ...more });

/** Seconds between attacks, calm and enraged; and how much shorter an enraged windup is. */
export const GRAND_COOLDOWN = { calm: [1.4, 2.3], enraged: [0.7, 1.25] };
export const GRAND_LORD_COOLDOWN = { calm: [1.25, 2.0], enraged: [0.55, 1.0] };
export const GRAND_RAGE = 1.3;

/**
 * `form`: 'man' stands on the swordsman's skeleton (src/entities/courtModel.js, broodModel.js), 'crawler' goes on as
 * many legs as it has (src/entities/crawlerModel.js). `humanoid` bosses leave finished gear; the others leave the
 * parts of themselves it is made from (src/data/grandGear.js).
 */
export const GRAND_BOSSES = {
  /* ------------------------------------------------------------ Castle Hollowmere ------------------------------------------------------------ */
  gravewright: {
    den: 'hollowmere', room: 'lychyard', name: 'Mortimer Vane, the Gravewright', short: 'Mortimer Vane', humanoid: true, form: 'man',
    level: 155, hp: 3300, dmg: 14, speed: 3.1, scale: 3.1, radius: 1.7, gold: [850, 1150], rage: 'The Earth Gives Them Back!',
    skills: {
      gravecleave: sk('Grave Cleave', 'slam', 'grave', blast(5.8, 4.7, 16, 12, 1.0, 0.55, 9.5)),
      sodscythe: sk('Sod Scythe', 'sweep', 'grave', line(12.5, 7.8, 14, 13, 0.9, 0.6, 7.4)),
      coffintoss: sk('Coffin Toss', 'throw', 'coffin', blast(12.5, 4.9, 15, 11, 1.25, 0.6, 16, { min: 8 })),
      restlesshands: sk('Restless Hands', 'raise', 'bone', rain(6, 7.4, 3.0, 14, 8, 1.2, 0.75, 11)),
      corpsecandle: sk('Corpse-Candle', 'lash', 'candle', fan(3, 0.44, 3.4, 15, 15, 9, 1.15, 0.8, 13.5)),
    },
  },
  grimmaul: {
    den: 'hollowmere', room: 'kennels', name: 'Grimmaul, the Kennel Beast', short: 'Grimmaul', humanoid: false, form: 'man',
    level: 160, hp: 3400, dmg: 15, speed: 4.2, scale: 3.0, radius: 1.8, gold: [860, 1160], rage: 'The Beast Slips Its Chain!',
    skills: {
      rend: sk('Rend', 'rake', 'claw', line(11, 7.4, 15, 12, 0.75, 0.55, 7.2)),
      moonleap: sk('Moonleap', 'leap', 'earth', blast(9.5, 5.2, 17, 14, 1.05, 0.65, 14.5, { min: 6, lunge: 8 })),
      kennelrush: sk('Kennel Rush', 'rush', 'claw', line(5, 16, 15, 16, 0.95, 0.6, 15, { min: 7, lunge: 11 })),
      packhowl: sk('Howl of the Pack', 'scream', 'howl', ring(4.2, 12.5, 14, 14, 1.25, 0.8, 12)),
      frenzy: sk('Frenzy', 'whirl', 'claw', blast(0, 7.6, 15, 13, 0.95, 0.75, 7)),
    },
  },
  headsman: {
    den: 'hollowmere', room: 'gallows', name: 'Hask, the Red Headsman', short: 'Hask', humanoid: true, form: 'man',
    level: 162, hp: 3600, dmg: 15, speed: 3.0, scale: 3.25, radius: 1.8, gold: [870, 1170], rage: 'Heads Will Roll!',
    skills: {
      execution: sk('Execution', 'slam', 'blood', blast(6.2, 5.0, 18, 13, 1.1, 0.6, 10)),
      wideswing: sk('Wide Swing', 'sweep', 'blood', line(13.5, 8.2, 15, 14, 0.95, 0.6, 7.8)),
      blockthrow: sk('Throw the Block', 'throw', 'stone', blast(13, 5.0, 16, 13, 1.3, 0.6, 17, { min: 8 })),
      gallowsdrop: sk('Gallows Drop', 'raise', 'chain', cross(4, 3.6, 13, 15, 10, 1.25, 0.75, 12)),
      redwheel: sk('The Red Wheel', 'whirl', 'blood', blast(0, 8.2, 16, 14, 1.05, 0.85, 7.6)),
    },
  },
  sercorvin: {
    den: 'hollowmere', room: 'hall', name: 'Ser Corvin, the Headless', short: 'Ser Corvin', humanoid: true, form: 'man',
    level: 166, hp: 3700, dmg: 15, speed: 3.6, scale: 3.15, radius: 1.7, gold: [890, 1200], rage: 'He Has Found His Voice!',
    skills: {
      riderthrust: sk("Rider's Thrust", 'thrust', 'soul', line(4.4, 16, 16, 14, 0.9, 0.55, 14.5, { lunge: 9 })),
      skullfire: sk('Skullfire', 'hurl', 'soul', blast(13, 5.2, 16, 11, 1.2, 0.6, 17, { min: 7 })),
      hollowcut: sk('Hollow Cut', 'sweep', 'soul', line(12.5, 7.8, 14, 13, 0.85, 0.6, 7.4)),
      soulbrand: sk('Soulbrand', 'fan', 'soul', fan(3, 0.42, 3.2, 16, 15, 10, 1.15, 0.8, 14)),
      pyrecircle: sk('Pyre Circle', 'stomp', 'soul', ring(4.6, 12.5, 15, 13, 1.2, 0.7, 12)),
    },
  },
  countess: {
    den: 'hollowmere', room: 'baths', name: 'Countess Isaura, the Red Bath', short: 'Countess Isaura', humanoid: true, form: 'man',
    level: 170, hp: 3300, dmg: 16, speed: 3.4, scale: 2.9, radius: 1.4, gold: [920, 1240], rage: 'The Bath Overflows!',
    skills: {
      bloodlash: sk('Bloodlash', 'lash', 'blood', line(5, 15, 15, 11, 0.85, 0.6, 14)),
      crimsonrain: sk('Crimson Rain', 'raise', 'bloodfall', rain(6, 8.2, 3.2, 15, 8, 1.2, 0.8, 12)),
      bathwave: sk('The Red Tide', 'cast', 'bloodwave', fan(5, 0.32, 3.4, 13.5, 15, 14, 1.15, 0.8, 12.5)),
      thirst: sk('Thirst', 'scream', 'blood', blast(0, 8.4, 16, 9, 1.15, 0.8, 7.8)),
      mirrorstep: sk('Mirror-Step', 'rush', 'bloodwave', line(4.8, 15, 14, 13, 0.85, 0.55, 14, { min: 6, lunge: 10 })),
    },
  },
  vorgrath: {
    den: 'hollowmere', room: 'parapet', name: 'Vorgrath, the Weeping Gargoyle', short: 'Vorgrath', humanoid: false, form: 'man',
    level: 172, hp: 3900, dmg: 15, speed: 3.2, scale: 3.3, radius: 2.0, gold: [930, 1250], rage: 'The Stone Wakes!',
    skills: {
      stonefall: sk('Stonefall', 'leap', 'stone', blast(9, 5.6, 18, 15, 1.15, 0.65, 14, { min: 5, lunge: 7 })),
      wingbuffet: sk('Wing Buffet', 'sweep', 'gale', line(15, 8.6, 14, 17, 0.9, 0.6, 8)),
      rainspout: sk('Rainspout', 'breath', 'water', fan(3, 0.4, 3.8, 17, 15, 13, 1.2, 0.85, 15)),
      shatterstep: sk('Shatterstep', 'stomp', 'stone', ring(4.8, 13, 15, 13, 1.25, 0.7, 12.5)),
      gravelhail: sk('Gravel Hail', 'raise', 'rubble', rain(7, 8.6, 2.9, 14, 9, 1.25, 0.8, 12.5)),
    },
  },
  doctorthorne: {
    den: 'hollowmere', room: 'infirmary', name: 'Doctor Malachai Thorne, the Plague Physician', short: 'Doctor Thorne', humanoid: true, form: 'man',
    level: 168, hp: 3200, dmg: 16, speed: 3.3, scale: 2.95, radius: 1.4, gold: [910, 1230], rage: 'The Patient Is Not Improving!',
    skills: {
      blackflask: sk('Black Flask', 'hurl', 'gas', blast(12.5, 5.4, 15, 8, 1.15, 0.6, 17, { min: 6 })),
      miasma: sk('Miasma', 'cast', 'gas', ring(3.6, 11.5, 14, 7, 1.2, 0.8, 11)),
      bonesaw: sk('Bonesaw', 'rake', 'blood', line(10.5, 6.8, 15, 10, 0.75, 0.55, 6.8)),
      leechlance: sk('Leech Lance', 'thrust', 'gas', line(4, 16, 16, 11, 0.9, 0.55, 15, { lunge: 6 })),
      cruelmedicine: sk('Cruel Medicine', 'volley', 'gas', rain(5, 7.8, 3.3, 14, 8, 1.2, 0.75, 12)),
    },
  },
  patchwork: {
    den: 'hollowmere', room: 'stitchery', name: 'Old Patchwork, the Stitched Giant', short: 'Old Patchwork', humanoid: false, form: 'man',
    level: 174, hp: 4100, dmg: 16, speed: 2.9, scale: 3.5, radius: 2.1, gold: [940, 1270], rage: 'The Stitches Burst!',
    skills: {
      hamfist: sk('Hamfist', 'slam', 'spark', blast(5.8, 5.2, 18, 15, 1.1, 0.6, 9.6)),
      haymaker: sk('Haymaker', 'rake', 'spark', line(13, 8.2, 16, 16, 1.0, 0.65, 7.8)),
      galvanic: sk('Galvanic Burst', 'scream', 'lightning', cross(6, 2.9, 14, 15, 10, 1.3, 0.85, 13)),
      tableturn: sk('Turn the Table', 'throw', 'stone', blast(12.5, 5.1, 16, 13, 1.3, 0.6, 16.5, { min: 8 })),
      heartquake: sk('Heartquake', 'stomp', 'lightning', ring(4.8, 13.2, 15, 14, 1.25, 0.7, 12.5)),
    },
  },
  evaine: {
    den: 'hollowmere', room: 'chapel', name: 'Lady Evaine, the Drowned Bride', short: 'Lady Evaine', humanoid: true, form: 'man',
    level: 178, hp: 3600, dmg: 16, speed: 3.5, scale: 3.0, radius: 1.4, gold: [960, 1300], rage: 'I Do. I Do. I Do.',
    skills: {
      wail: sk('The Wail', 'scream', 'wail', fan(5, 0.34, 3.6, 15.5, 16, 13, 1.25, 0.9, 14)),
      trainsweep: sk('Sweep of the Train', 'whirl', 'water', blast(0, 7.8, 14, 13, 0.95, 0.75, 7.2)),
      undertow: sk('Undertow', 'raise', 'water', ring(4.4, 12.8, 15, 14, 1.2, 0.8, 12.2)),
      drownedhands: sk('Drowned Hands', 'cast', 'hands', rain(6, 7.8, 3.1, 15, 7, 1.2, 0.8, 12)),
      weddingmarch: sk('Wedding March', 'rush', 'water', line(5, 16, 15, 14, 0.9, 0.6, 15, { min: 6, lunge: 11 })),
    },
  },
  sunlessduke: {
    den: 'hollowmere', room: 'throne', name: 'Duke Valdric Corvane, the Sunless', short: 'Duke Valdric', humanoid: true, form: 'man', lord: true,
    level: 255, hp: 6600, dmg: 19, speed: 3.6, scale: 4.3, radius: 2.1, gold: [2600, 3400], rage: 'The Sun Will Not Rise!',
    skills: {
      duskfall: sk('Duskfall', 'slam', 'blood', blast(6.8, 5.6, 20, 13, 0.95, 0.55, 11)),
      crimsonreap: sk('Crimson Reaping', 'sweep', 'blood', line(15.5, 9.4, 17, 15, 0.85, 0.6, 8.8)),
      batstorm: sk('Storm of Bats', 'rush', 'bats', line(6, 19, 18, 16, 0.95, 0.65, 18, { min: 8, lunge: 13 })),
      bloodmoon: sk('Blood Moon', 'hurl', 'bloodfall', blast(15, 6.0, 19, 12, 1.2, 0.6, 20, { min: 9 })),
      impaling: sk('The Impaling', 'raise', 'spikes', rain(8, 9.4, 3.3, 18, 10, 1.2, 0.85, 14)),
      eclipse: sk('Eclipse', 'scream', 'night', ring(5.2, 14.5, 18, 14, 1.25, 0.8, 14)),
      lastsunset: sk('The Last Sunset', 'beam', 'dusk', fan(5, 0.36, 3.6, 21, 21, 12, 1.4, 1.0, 19, { rage: true })),
    },
  },

  /* ------------------------------------------------------------ The Loomdeep ------------------------------------------------------------ */
  khezzik: {
    den: 'loomdeep', room: 'amberpit', name: 'Khezzik, the Amber Sting', short: 'Khezzik', humanoid: false, form: 'crawler',
    level: 162, hp: 3700, dmg: 15, speed: 3.4, scale: 2.5, radius: 2.2, gold: [880, 1180], rage: 'The Amber Cracks!',
    skills: {
      stinglance: sk('Sting Lance', 'sting', 'amber', line(4.2, 14, 17, 11, 0.9, 0.55, 13.5)),
      clawclamp: sk('Claw Clamp', 'clamp', 'chitin', blast(6, 4.8, 16, 12, 0.95, 0.55, 9.5)),
      tailwheel: sk('Tail Wheel', 'spin', 'earth', blast(0, 8.4, 15, 15, 1.0, 0.75, 7.8)),
      amberspit: sk('Amber Spit', 'spit', 'amber', rain(5, 9, 3.4, 14, 8, 1.2, 0.7, 13)),
      sandburst: sk('Sandburst', 'stomp', 'earth', ring(4.8, 12.8, 15, 13, 1.2, 0.7, 12.2)),
    },
  },
  siccara: {
    den: 'loomdeep', room: 'reapinghall', name: 'Siccara, the Pale Reaper', short: 'Siccara', humanoid: false, form: 'crawler',
    level: 164, hp: 3500, dmg: 16, speed: 4.0, scale: 2.6, radius: 1.9, gold: [890, 1190], rage: 'She Unfolds!',
    skills: {
      scythefall: sk('Scythefall', 'slam', 'petal', blast(6.4, 5.0, 18, 11, 0.9, 0.5, 10.5)),
      crossreap: sk('Cross-Reaping', 'sweep', 'petal', line(14, 8.4, 15, 12, 0.8, 0.55, 8)),
      blinkcut: sk('Blinkcut', 'rush', 'petal', line(4.8, 17, 16, 14, 0.8, 0.5, 16, { min: 7, lunge: 12 })),
      windblades: sk('Wind Blades', 'fan', 'gale', fan(5, 0.32, 2.8, 16, 15, 9, 1.1, 0.75, 14.5)),
      reapingdance: sk('Reaping Dance', 'spin', 'petal', blast(0, 8.0, 16, 12, 0.95, 0.75, 7.4)),
    },
  },
  brannoch: {
    den: 'loomdeep', room: 'span', name: 'Ser Brannoch, the Hollowed Knight', short: 'Ser Brannoch', humanoid: true, form: 'man',
    level: 168, hp: 3800, dmg: 15, speed: 3.3, scale: 3.2, radius: 1.8, gold: [900, 1210], rage: 'Something Else Is Steering!',
    skills: {
      broodcleave: sk('Brood Cleave', 'slam', 'spore', blast(6, 4.8, 17, 12, 1.0, 0.55, 9.8)),
      hollowcharge: sk('Hollow Charge', 'rush', 'spore', line(5.2, 14, 16, 16, 0.95, 0.6, 13.5, { min: 6, lunge: 9 })),
      sporeburst: sk('Sporeburst', 'scream', 'spore', ring(4, 11.8, 14, 9, 1.2, 0.8, 11.4)),
      tendrils: sk('Tendrils', 'lash', 'vine', fan(3, 0.46, 3.4, 14, 15, 10, 1.05, 0.75, 13)),
      larvaltoss: sk('Larval Toss', 'hurl', 'acid', blast(11, 4.8, 15, 9, 1.15, 0.6, 14.5, { min: 6 })),
    },
  },
  quillmarrow: {
    den: 'loomdeep', room: 'apiary', name: 'Quill Marrow, the Beekeeper', short: 'Quill Marrow', humanoid: true, form: 'man',
    level: 166, hp: 3400, dmg: 15, speed: 3.2, scale: 3.05, radius: 1.6, gold: [900, 1210], rage: 'Now You Have Upset Them!',
    skills: {
      smokecenser: sk('Smoke Censer', 'whirl', 'smoke', blast(0, 8.0, 14, 11, 1.0, 0.8, 7.4)),
      swarmsend: sk('Send the Swarm', 'cast', 'bees', line(5.6, 17, 16, 8, 1.0, 0.8, 16)),
      honeymire: sk('Honey Mire', 'hurl', 'honey', blast(12, 5.4, 15, 6, 1.15, 0.6, 16, { min: 6 })),
      stingrain: sk('Rain of Stings', 'raise', 'bees', rain(6, 8, 3.1, 15, 8, 1.2, 0.8, 12)),
      hivequake: sk('Hivequake', 'stomp', 'honey', ring(4.6, 12.4, 15, 13, 1.25, 0.7, 12)),
    },
  },
  vesskir: {
    den: 'loomdeep', room: 'combs', name: 'Vess-Kir, the Hornet Matriarch', short: 'Vess-Kir', humanoid: false, form: 'crawler',
    level: 172, hp: 3500, dmg: 16, speed: 4.2, scale: 2.5, radius: 2.0, gold: [930, 1250], rage: 'The Drone Rises!',
    skills: {
      diveskewer: sk('Dive and Skewer', 'rush', 'venom', line(4.8, 17, 17, 14, 0.9, 0.55, 16, { min: 7, lunge: 12 })),
      wingdrone: sk('Wingdrone', 'scream', 'gale', ring(4.4, 13, 14, 15, 1.2, 0.8, 12.5)),
      venomrain: sk('Venom Rain', 'spit', 'venom', rain(6, 8.6, 3.2, 15, 7, 1.2, 0.75, 13)),
      barbvolley: sk('Barb Volley', 'fan', 'chitin', fan(5, 0.3, 2.8, 16, 15, 9, 1.1, 0.75, 15)),
      combdrop: sk('Comb Drop', 'slam', 'honey', blast(6.4, 5.2, 16, 12, 1.0, 0.6, 10.5)),
    },
  },
  lumivane: {
    den: 'loomdeep', room: 'grotto', name: 'Lumivane, the Gloammoth', short: 'Lumivane', humanoid: false, form: 'crawler',
    level: 170, hp: 3300, dmg: 16, speed: 3.6, scale: 2.5, radius: 2.0, gold: [920, 1240], rage: 'The Lamp Goes Out!',
    skills: {
      dustveil: sk('Dustveil', 'spin', 'moondust', blast(0, 8.4, 14, 10, 1.05, 0.8, 7.8)),
      moonbeam: sk('Moonbeam', 'breath', 'moon', line(4.6, 20, 17, 10, 1.15, 0.85, 18)),
      scaleshower: sk('Shower of Scales', 'spit', 'moondust', rain(7, 8.6, 3.0, 14, 7, 1.2, 0.8, 12.8)),
      gustwings: sk('Gustwings', 'sweep', 'gale', line(15, 9, 14, 17, 0.9, 0.6, 8.4)),
      lanternburst: sk('Lanternburst', 'stomp', 'moon', ring(4.8, 13.2, 15, 12, 1.25, 0.75, 12.8)),
    },
  },
  omm: {
    den: 'loomdeep', room: 'larder', name: 'Omm, the Unhatched', short: 'Omm', humanoid: false, form: 'crawler',
    level: 174, hp: 4300, dmg: 16, speed: 2.5, scale: 2.7, radius: 2.6, gold: [940, 1270], rage: 'It Is Hatching!',
    skills: {
      bellyflop: sk('Bellyflop', 'slam', 'acid', blast(6.2, 5.6, 18, 15, 1.1, 0.6, 10)),
      acidbelch: sk('Acid Belch', 'breath', 'acid', fan(3, 0.46, 4, 15.5, 16, 9, 1.2, 0.9, 14)),
      rollover: sk('Rollover', 'rush', 'earth', line(7.4, 15, 17, 17, 1.05, 0.65, 14, { min: 5, lunge: 10 })),
      spitpools: sk('Spit Pools', 'spit', 'acid', rain(6, 8.6, 3.4, 14, 6, 1.2, 0.75, 13)),
      quiver: sk('The Quiver', 'stomp', 'earth', ring(5, 13.4, 15, 14, 1.25, 0.8, 13)),
    },
  },
  skolath: {
    den: 'loomdeep', room: 'tangle', name: 'Skolath, the Hundredfold', short: 'Skolath', humanoid: false, form: 'crawler',
    level: 176, hp: 3900, dmg: 16, speed: 3.9, scale: 2.6, radius: 2.1, gold: [950, 1290], rage: 'Every Leg At Once!',
    skills: {
      mandiblesnap: sk('Mandible Snap', 'slam', 'venom', blast(6.4, 5.0, 18, 11, 0.9, 0.5, 10.4)),
      coilcrush: sk('Coil and Crush', 'spin', 'chitin', blast(0, 8.8, 16, 14, 1.05, 0.8, 8.2)),
      trample: sk('Trample', 'rush', 'earth', line(6, 18, 16, 16, 0.95, 0.6, 17, { min: 7, lunge: 12 })),
      legstorm: sk('Legstorm', 'stomp', 'chitin', ring(4.8, 13, 15, 13, 1.2, 0.7, 12.6)),
      venomarc: sk('Venom Arc', 'breath', 'venom', fan(5, 0.32, 3.2, 15.5, 16, 8, 1.2, 0.85, 14.2)),
    },
  },
  oletha: {
    den: 'loomdeep', room: 'cloister', name: 'Mother Oletha, the Silk Abbess', short: 'Mother Oletha', humanoid: true, form: 'man',
    level: 180, hp: 3600, dmg: 16, speed: 3.4, scale: 3.05, radius: 1.5, gold: [970, 1310], rage: 'She Answers In Her Voice!',
    skills: {
      silklance: sk('Silk Lance', 'thrust', 'web', line(4.2, 17, 16, 12, 0.9, 0.55, 15.5, { lunge: 6 })),
      webfall: sk('Webfall', 'raise', 'web', rain(6, 8.4, 3.3, 15, 6, 1.2, 0.8, 12.5)),
      bindingring: sk('The Binding Ring', 'cast', 'web', ring(4.2, 12.4, 15, 8, 1.2, 0.8, 12)),
      needlefan: sk('Fan of Needles', 'volley', 'needle', fan(5, 0.3, 2.8, 16.5, 15, 9, 1.05, 0.7, 15)),
      loomstep: sk('Loomstep', 'rush', 'web', line(4.8, 15, 14, 13, 0.85, 0.55, 14, { min: 6, lunge: 10 })),
    },
  },
  ysmera: {
    den: 'loomdeep', room: 'loom', name: 'Ysmera, the Loom-Mother', short: 'Ysmera', humanoid: false, form: 'crawler', lord: true,
    level: 270, hp: 7000, dmg: 20, speed: 3.7, scale: 3.4, radius: 3.0, gold: [2800, 3650], rage: 'The Pattern Is Finished!',
    skills: {
      fangstrike: sk('Fangstrike', 'slam', 'venom', blast(7.4, 5.8, 21, 13, 0.95, 0.55, 12)),
      legscythe: sk('Legscythe', 'sweep', 'silver', line(16.5, 10, 18, 15, 0.85, 0.6, 9.4)),
      skitter: sk('Skitter', 'rush', 'web', line(7.4, 19, 18, 17, 0.95, 0.6, 18, { min: 8, lunge: 13 })),
      webcannon: sk('Web Cannon', 'spit', 'web', blast(15, 6.2, 18, 8, 1.15, 0.6, 20, { min: 9 })),
      threadsnare: sk('Threadsnare', 'raise', 'silver', cross(6, 3.0, 17, 18, 10, 1.25, 0.8, 16)),
      broodburst: sk('Broodburst', 'stomp', 'brood', ring(5.6, 15, 18, 13, 1.25, 0.8, 14.5)),
      loomsong: sk('Loomsong', 'breath', 'silver', fan(5, 0.36, 3.6, 21, 21, 11, 1.4, 1.0, 19, { rage: true })),
    },
  },
};

export const GRAND_TYPES = Object.keys(GRAND_BOSSES);
export const isGrandBoss = (type) => GRAND_TYPES.includes(type);
/** The ten of one instance, its lord last. */
export const grandBossesOf = (den) => GRAND_TYPES.filter((t) => GRAND_BOSSES[t].den === den);
