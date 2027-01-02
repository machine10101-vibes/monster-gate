import { GREAT_MOBS } from '../data/greatMobs.js';
import { GRAND_BOSSES, GRAND_MOBS } from '../data/grandBosses.js';
import { THRONE_GUARDS } from '../data/throneLords.js';

/**
 * World 1 monsters that the server drives arrive with a generic attack lifecycle
 * (`chase`, `windup`, `attack`, `recover`, `idle`). Each monster type animates its own attack
 * states, so the generic `attack` matched nothing and the strike never played: the hunter lost
 * health to a monster that only stood and glowed. This maps the server state to the state the
 * type's animation understands.
 */
const KNIGHTS = new Set(['demonknight', 'holyknight', 'keepwarden', ...THRONE_GUARDS]);
const BITERS = new Set(['wraith', 'budgedragon', 'lavabudgedragon', 'darkelfscout', 'darkelfrogue', 'darkdwarfwarrior', 'orcscout', 'orcwarrior']);

/**
 * The strokes a monster has for World 1's one plain attack, its commonest first: [the state it winds up in, the state it
 * strikes in, how many seconds into that state it bites]. Which one it is this time comes from dice every screen shares
 * (strokeOf in src/entities/blow.js); the body is shown that much ahead, so that it bites as the blow lands.
 */
/** The same for those with a single stroke that take longer to bring it down than most. */
const LEADS = { wraith: 0, orcwarlock: 0, demonknight: 0.05, holyknight: 0.05, holythroneguard: 0.05, holylightbearer: 0, demonthroneguard: 0.05, demonhellcaster: 0, hellmarshal: 0, dawnmarshal: 0.05, keepwarden: 0.05 };

const O = ['windO', 'strikeO'];
const S = ['windS', 'strikeS'];
const L = ['windL', 'dash'];
const P = ['windP', 'strikeP'];
const POUNCE = ['pouncewind', 'pounce', 0.26];
const BITE = ['bitewind', 'bite', 0.1];
/** How the lesser creatures of the Starfall Orrery and Castle Sangrave go about it (src/data/grandBosses.js GRAND_MOBS). */
const HOW = { puppet: [BITE, POUNCE], side: [S, L, O], overhead: [O, S], four: [POUNCE, BITE], many: [BITE, POUNCE], cogmite: [BITE, POUNCE, ['leapwind', 'leap', 0.24]], candlecrawler: [BITE, POUNCE, ['leapwind', 'leap', 0.2]], clockhound: [POUNCE, BITE, ['snapwind', 'snap', 0.1]], kennelhound: [POUNCE, BITE, ['snapwind', 'snap', 0.1]], springwinder: [O, S, L], castlehalberd: [O, S, L], dancingbear: [O, S, L], joustsnail: [O, S, L] };
const GRAND = Object.fromEntries(Object.entries(GRAND_MOBS).filter(([, g]) => !g.thrower).map(([type, g]) => [type, HOW[type] || HOW[g.stroke] || HOW[g.rig]]));
/** One that keeps the blow's own time through every stroke of it (src/entities/fighterMoves.js). */
const TIMED = ['windup', 'bite', 0];
/** The same for one who throws. */
const THROWN = ['windup', 'cast', 0];
/** The dragons read the blow for themselves (src/entities/dragonBlow.js). */
const DRAGON = [['windup', 'windup', 0], ['windup', 'windup', 0], ['windup', 'windup', 0]];
const KNIGHTLY = ['wind', 'strike', 0];
const STROKES = {
  demonknight: [KNIGHTLY, KNIGHTLY, KNIGHTLY],
  holyknight: [KNIGHTLY, KNIGHTLY, KNIGHTLY],
  keepwarden: [KNIGHTLY, KNIGHTLY, KNIGHTLY],
  holythroneguard: [KNIGHTLY, KNIGHTLY, KNIGHTLY],
  holylightbearer: [KNIGHTLY],
  dawnmarshal: [KNIGHTLY, KNIGHTLY, KNIGHTLY],
  demonthroneguard: [KNIGHTLY, KNIGHTLY, KNIGHTLY],
  demonhellcaster: [KNIGHTLY],
  hellmarshal: [KNIGHTLY, KNIGHTLY, KNIGHTLY],
  orcscout: [TIMED, TIMED, TIMED], orcwarrior: [TIMED, TIMED], darkelfscout: [TIMED, TIMED, TIMED], darkelfrogue: [TIMED, TIMED, TIMED], darkelfmage: [THROWN, THROWN], darkdwarfwarrior: [TIMED, TIMED, TIMED], darkdwarfcannoneer: [THROWN, THROWN], darkdwarfhunter: [THROWN, THROWN],
  pirate: [O, S, L], corsair: [S, L, O], firstmate: [O, S, L], cursedpirate: [['windC', 'strikeC1'], ['windG', 'strikeG']], drownedpirate: [['windG', 'strikeG'], ['windC', 'strikeC1']],
  // The beasts: jaws, claws and the whole weight of them, each as it hunts.
  darksycledragon: DRAGON, volcanum: DRAGON, budgedragon: [TIMED, TIMED, TIMED], lavabudgedragon: [TIMED, TIMED, TIMED, TIMED],
  trex: [['bitewind', 'bite', 0.13], ['stompwind', 'stomp', 0.14], ['tailwind', 'tail', 0.26]],
  timberwolf: [['snapwind', 'snap', 0.1], ['lungewind', 'lunge', 0.24], ['snapwind', 'snap', 0.12]], giantsnowwolf: [['snapwind', 'snap', 0.1], ['lungewind', 'lunge', 0.24], ['snapwind', 'snap', 0.1], ['snapwind', 'snap', 0.1]],
  snowyeti: [['rakewind', 'rake1', 0.14], ['rakewind', 'rake1', 0.13], ['rakewind', 'rake1', 0.14]],
  lesserdemon: [['clawwind', 'claw', 0], ['clawwind', 'claw', 0], ['clawwind', 'claw', 0]], // down over its shoulder, both hands across, the chain
  yetiking: [['rakewind', 'rake1', 0.14], ['rakewind', 'rake1', 0.14], ['rakewind', 'rake1', 0.14], ['rakewind', 'rake1', 0.14]], // the axe down, across, his fist, the axe back
  greaterdemon: [['slamwind', 'slam', 0], ['slamwind', 'slam', 0], ['slamwind', 'slam', 0], ['slamwind', 'slam', 0]], // both fists, the chain either way, a hoof
  grandiose: [['bitewind', 'bite', 0], ['bitewind', 'bite', 0], ['bitewind', 'bite', 0], ['bitewind', 'bite', 0]], // his jaws, his crown, all of him, the lake out of his throat
  grizzly: [['maulwind', 'maul', 0.13], ['maulwind', 'maul', 0.12], ['maulwind', 'maul', 0.1]],
  oasiscroc: [['bitewind', 'bite', 0.12], ['lungewind', 'lunge', 0.2], ['bitewind', 'bite', 0.12]], sandworm: [['bitewind', 'bite', 0.12], ['slamwind', 'slam', 0.2], ['sweepwind', 'sweep', 0.16]],
  scorpion: [['stingwind', 'sting', 0.12], ['windup', 'snap', 0.1], ['windup', 'snap', 0.12]],
  // The Tusk Beetle gores, hooks with one tusk, or rams with its wings going.
  tuskbeetle: [['tuskwind', 'tusk', 0.12], ['tuskwind', 'tusk', 0.12], ['tuskwind', 'tusk', 0.12]],
  // The Shellscuttler snaps, claps, or ducks into its shell and shoots out of it.
  shellscuttler: [['pinchwind', 'pinch', 0.12], ['pinchwind', 'pinch', 0.12], ['pinchwind', 'pinch', 0.1]],
  // The Thornling snaps, reaps with both scythes, or lets fly out of its rose.
  thornling: [['bitewind', 'bite', 0], ['bitewind', 'bite', 0], ['bitewind', 'bite', 0]],
  // The Stormfledgling pecks, rears and rakes, beats up a gust, or lets go of what is crackling in it.
  stormfledgling: Array(4).fill(['peckwind', 'peck', 0]),
  // The Strawling scissors, whirls, flops over, or dashes a burning handful of itself.
  strawling: Array(4).fill(['slashwind', 'slash', 0]),
  tiger: [['swipewind', 'swipe1', 0.08], ['windup', 'leap', 0.32], ['swipewind', 'swipe3', 0.36]],
  raptor: [['bitewind', 'bite', 0.09], ['windup', 'leap', 0.26]],
  // The Bogling bites, shoots out its tongue, throws itself down on its belly, or spits.
  bogling: Array(4).fill(['bitewind', 'bite', 0]),
  // The Silkling comes down off her hind legs with both claws, stabs with one and then the other, or takes hold and bites.
  silkling: Array(3).fill(['windup', 'attack', 0]),
  gloamhound: [['pouncewind', 'pounce', 0.28], ['bitewind', 'bite', 0.1], ['lashwind', 'lash', 0.1]], sickleraptor: [['pouncewind', 'pounce', 0.2], ['pouncewind', 'pounce', 0.2], ['pouncewind', 'pounce', 0.2]], // both feet, one foot, its jaws
  darkelfblade: [S, L, O], shadowguard: [O, S], darkdwarfaxe: [S, O, L], darkdwarfbolt: [P, P], slagmaster: [O, S], cyclopsbrute: [S, O], cyclopshurler: [P, P], herdmaster: [O, S], stoneseer: [P, P], cinderthrall: [S, O], embercaster: [P, P], flamecaller: [P, P], furnacewarden: [O, S], hellbrute: [S, O, L], hellcaller: [P, P], embalmer: [P, P], sunvizier: [P, P], chainwarden: [O, S, L], tombjackal: [S, L, O],
  courtthrall: [S, O], bloodacolyte: [P, P], gravehusk: [S, O], hiveguard: [S, L, O], mothcaller: [P, P],
  ...GRAND,
};
export const strokesOf = (type) => STROKES[type]?.length || 1;
/** How long before the blow lands a body is shown striking, in seconds. */
export const leadOf = (type, stroke = 0) => STROKES[type]?.[stroke]?.[2] ?? LEADS[type] ?? 0.1;

export function serverAnimState(type, state, stroke = 0) {
  const s = String(state || 'idle');
  const way = (s === 'windup' || s === 'attack') && STROKES[type]?.[stroke];
  if (way) return way[s === 'windup' ? 0 : 1];
  if (KNIGHTS.has(type)) return s === 'windup' ? 'wind' : s === 'attack' ? 'strike' : s;
  if (type === 'boar') return s === 'attack' ? 'charge' : s;
  if (BITERS.has(type)) return s === 'attack' ? 'bite' : s;
  // The Orc Warlock's strike is a thrown fel bolt: it gathers the fire (windup) and throws it (cast).
  if (type === 'orcwarlock' || type === 'darkelfmage' || type === 'darkdwarfcannoneer' || type === 'darkdwarfhunter') return s === 'attack' ? 'cast' : s;
  if (type === 'darksycledragon' || type === 'volcanum') return s === 'attack' ? 'windup' : s;
  // The Frozen Throne: the wolves snap, the Yeti King rakes with his axe hand.
  if (type === 'giantsnowwolf') return s === 'windup' ? 'snapwind' : s === 'attack' ? 'snap' : s === 'chase' ? 'circle' : s;
  if (type === 'yetiking') return s === 'windup' ? 'rakewind' : s === 'attack' ? 'rake1' : s;
  // The Budge Nest: the server sends the Giant's own attack states; a plain windup/attack plays the slam.
  if (type === 'giantbudgedragon') return s === 'windup' ? 'slamwind' : s === 'attack' ? 'slam' : s;
  // The Ironhide Hollow: the server sends Varkarn's own attack states; a plain windup/attack plays the gore.
  // The Tusk Beetles brace and rush.
  if (type === 'varkarn') return s === 'windup' ? 'gorewind' : s === 'attack' ? 'gore' : s;
  if (type === 'tuskbeetle') return s === 'windup' ? 'tuskwind' : s === 'attack' ? 'tusk' : s;
  // The Antlered Barrow: Morrowgaunt's own attack states come from the server; a plain windup/attack plays the
  // antler sweep. The Gloamhounds crouch and pounce.
  if (type === 'morrowgaunt') return s === 'windup' ? 'sweepwind' : s === 'attack' ? 'sweep' : s;
  if (type === 'gloamhound') return s === 'windup' ? 'pouncewind' : s === 'attack' ? 'pounce' : s;
  // The Sunken Belfry: the server sends Bellwarden's own attack states; a plain windup/attack plays the crush.
  // The Shellscuttlers rear and pinch.
  if (type === 'bellwarden') return s === 'windup' ? 'crushwind' : s === 'attack' ? 'crush' : s;
  if (type === 'shellscuttler') return s === 'windup' ? 'pinchwind' : s === 'attack' ? 'pinch' : s;
  // The Briarheart Hollow: the server sends Velthra's own attack states; a plain windup/attack plays the flurry.
  // The Thornlings snap.
  if (type === 'velthra') return s === 'windup' ? 'flurrywind' : s === 'attack' ? 'flurry' : s;
  if (type === 'thornling') return s === 'windup' ? 'bitewind' : s === 'attack' ? 'bite' : s;
  // The Thunderhold Aerie: Skyrend's own attack states; a plain windup/attack plays the rake. The Stormfledglings peck.
  if (type === 'skyrend') return s === 'windup' ? 'rakewind' : s === 'attack' ? 'rake' : s;
  if (type === 'stormfledgling') return s === 'windup' ? 'peckwind' : s === 'attack' ? 'peck' : s;
  // The Drowned Fen: the server sends Quagmaw's own attack states; a plain windup/attack plays the triple bite.
  // The Boglings bite.
  if (type === 'quagmaw') return s === 'windup' ? 'bitewind' : s === 'attack' ? 'bite' : s;
  if (type === 'bogling') return s === 'windup' ? 'bitewind' : s === 'attack' ? 'bite' : s;
  // The Last Sheaf: the server sends Grimthresh's own attack states; a plain windup/attack plays the reap.
  // The Strawlings slash.
  if (type === 'grimthresh') return s === 'windup' ? 'reapwind' : s === 'attack' ? 'reap' : s;
  if (type === 'strawling') return s === 'windup' ? 'slashwind' : s === 'attack' ? 'slash' : s;
  // The throne instances: each lord's own attack states come from the server; a plain windup/attack plays his arc or
  // his blow.
  if (type === 'holyjuggernaut') return s === 'windup' ? 'judgmentwind' : s === 'attack' ? 'judgment' : s;
  if (type === 'shadowking') return s === 'windup' ? 'reapingwind' : s === 'attack' ? 'reaping' : s;
  // The Primeval Basin: the server sends Sobekar's own attack states; a plain windup/attack plays the snap.
  // The Sickleclaw Raptors pounce.
  if (type === 'sobekar') return s === 'windup' ? 'snapwind' : s === 'attack' ? 'snap' : s;
  if (type === 'sickleraptor') return s === 'windup' ? 'pouncewind' : s === 'attack' ? 'pounce' : s;
  // Pirates: the server's plain windup/attack plays one of their own strokes. The Pirate chops overhead and the
  // Blacktide Corsair slashes across; the Cursed Pirate slashes and the Drowned Deckhand brings its blade down in
  // both hands. The Pirate King's own attack states come from the server; a plain windup/attack plays the cleave.
  if (type === 'pirate') return s === 'windup' ? 'windO' : s === 'attack' ? 'strikeO' : s;
  if (type === 'corsair') return s === 'windup' ? 'windS' : s === 'attack' ? 'strikeS' : s;
  // The Blacktide Gunner levels its pistol and fires; First Mate Ironjaw chops overhead.
  if (type === 'gunner') return s === 'windup' ? 'windP' : s === 'attack' ? 'strikeP' : s;
  if (type === 'firstmate') return s === 'windup' ? 'windO' : s === 'attack' ? 'strikeO' : s;
  if (type === 'cursedpirate') return s === 'windup' ? 'windC' : s === 'attack' ? 'strikeC1' : s;
  if (type === 'drownedpirate') return s === 'windup' ? 'windG' : s === 'attack' ? 'strikeG' : s;
  if (type === 'pirateking') return s === 'windup' ? 'cleavewind' : s === 'attack' ? 'cleave' : s;
  // The Sunless Court: the Sunless Blade slashes across and the Shadowguard chops overhead; the Sunless Hexer
  // lifts its left hand and throws a bolt of shadow. The Dark Prince's own attack states come from the server; a
  // plain windup/attack plays the rend.
  if (type === 'darkelfblade') return s === 'windup' ? 'windS' : s === 'attack' ? 'strikeS' : s;
  if (type === 'darkelfhexer') return s === 'windup' ? 'windP' : s === 'attack' ? 'strikeP' : s;
  if (type === 'shadowguard') return s === 'windup' ? 'windO' : s === 'attack' ? 'strikeO' : s;
  if (type === 'darkprince') return s === 'windup' ? 'rendwind' : s === 'attack' ? 'rend' : s;
  // The Blackrock Delve: the Ironbreaker hews across and the Slagmaster chops overhead; the Arbalest levels its
  // crossbow and looses. King Black Rock's own attack states come from the server; a plain windup/attack plays
  // the hammerfall.
  if (type === 'darkdwarfaxe') return s === 'windup' ? 'windS' : s === 'attack' ? 'strikeS' : s;
  if (type === 'darkdwarfbolt') return s === 'windup' ? 'windP' : s === 'attack' ? 'strikeP' : s;
  if (type === 'slagmaster') return s === 'windup' ? 'windO' : s === 'attack' ? 'strikeO' : s;
  if (type === 'blackrockking') return s === 'windup' ? 'hammerfallwind' : s === 'attack' ? 'hammerfall' : s;
  // The Titan's Fold and the Emberdeep: the Brute and the Thrall hew across, the Herdmaster and the Furnace Warden
  // chop overhead, and the Hurler, the Ember Caster and the Flamecaller mark a line and throw down
  // it. The bosses' own attack states come from the server; a plain windup/attack plays the first of them.
  if (type === 'cyclopsbrute' || type === 'cinderthrall') return s === 'windup' ? 'windS' : s === 'attack' ? 'strikeS' : s;
  if (type === 'embercaster' || type === 'flamecaller') return s === 'windup' ? 'windP' : s === 'attack' ? 'strikeP' : s;
  if (type === 'herdmaster' || type === 'furnacewarden') return s === 'windup' ? 'windO' : s === 'attack' ? 'strikeO' : s;
  if (type === 'cyclopsking') return s === 'windup' ? 'clubfallwind' : s === 'attack' ? 'clubfall' : s;
  if (type === 'magmalord') return s === 'windup' ? 'maulfallwind' : s === 'attack' ? 'maulfall' : s;
  // Hellmaw and the Tomb of Riddles: the Ravager and the Jackal hew across, the Chain-Warden chops overhead, and the
  // Hellcaller, the Embalmer and the Sun-Vizier mark a line and throw down it. The bosses' own states come from the server.
  if (type === 'hellbrute' || type === 'tombjackal') return s === 'windup' ? 'windS' : s === 'attack' ? 'strikeS' : s;
  if (type === 'hellcaller' || type === 'embalmer' || type === 'sunvizier') return s === 'windup' ? 'windP' : s === 'attack' ? 'strikeP' : s;
  if (type === 'chainwarden') return s === 'windup' ? 'windO' : s === 'attack' ? 'strikeO' : s;
  if (type === 'giantrat') return s === 'windup' ? 'gnashwind' : s === 'attack' ? 'gnash' : s;
  if (type === 'pittyrant') return s === 'windup' ? 'hellcleavewind' : s === 'attack' ? 'hellcleave' : s;
  if (type === 'greatsphinx') return s === 'windup' ? 'pawfallwind' : s === 'attack' ? 'pawfall' : s;
  // Castle Hollowmere and the Loomdeep: those who strike hew across, those who cast throw down a marked line, and a
  // Silkling keeps the server's names. The twenty bosses' own states come from the server.
  if (GREAT_MOBS[type]?.kind === 'melee') return s === 'windup' ? 'windS' : s === 'attack' ? 'strikeS' : s;
  if (GREAT_MOBS[type]?.kind === 'caster') return s === 'windup' ? 'windP' : s === 'attack' ? 'strikeP' : s;
  // The Starfall Orrery and Castle Sangrave: the readers and handmaids mark a line and throw down it, the rest have
  // strokes above. The bosses' own states come from the server; a plain windup plays the first of each one's attacks.
  if (GRAND_MOBS[type]?.thrower) return s === 'windup' ? 'windP' : s === 'attack' ? 'strikeP' : s;
  if (GRAND_BOSSES[type] && (s === 'windup' || s === 'attack')) return Object.keys(GRAND_BOSSES[type].skills)[0] + (s === 'windup' ? 'wind' : '');
  // The Drowned Grotto: Grandiose rears and bites from the water.
  if (type === 'grandiose') return s === 'windup' ? 'bitewind' : s === 'attack' ? 'bite' : s === 'chase' ? 'swim' : s;
  // The deep woods: the Grizzly Bear rears up on its hind legs and brings a paw down.
  if (type === 'grizzly') return s === 'windup' ? 'maulwind' : s === 'attack' ? 'maul' : s;
  // The volcanic wastes: the Lesser Demon rakes with one clawed hand, the Greater Demon brings both arms down.
  if (type === 'lesserdemon') return s === 'windup' ? 'clawwind' : s === 'attack' ? 'claw' : s;
  if (type === 'greaterdemon') return s === 'windup' ? 'slamwind' : s === 'attack' ? 'slam' : s;
  // Slimes keep the server names; the hop itself is played by Monster.applyServerAnimState.
  return s;
}

/** True for types whose attack is a hop rather than a pose. */
export function hopsToAttack(type) {
  return type === 'slime' || type === 'voidslime';
}

/** Height of the visual attack hop at progress u (0..1). */
export function hopHeight(u) {
  if (!(u > 0) || u >= 1) return 0;
  return Math.sin(Math.PI * u) * 1.1;
}
