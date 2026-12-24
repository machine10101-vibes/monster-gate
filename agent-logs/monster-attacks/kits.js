// What World 1 has each monster do (the tables server/world.js runs them by): { attack: { wind, strike, … } }.
const src = import.meta.glob('../../src/data/*.js', { eager: true });
const at = (file, name) => src[`../../src/data/${file}.js`]?.[name];
const lunge = (skills, by) => skills && Object.fromEntries(Object.entries(skills).map(([k, s]) => [k, { ...s, lunge: s.lunge || by?.[k] || 0 }]));
const KITS = {
  giantbudgedragon: at('giantBudge', 'GIANT_BUDGE_SKILLS'),
  varkarn: lunge(at('varkarn', 'VARKARN_SKILLS'), { charge: 12, gore: 1.6 }),
  morrowgaunt: lunge(at('morrowgaunt', 'MORROW_SKILLS'), at('morrowgaunt', 'MORROW_LUNGE')),
  bellwarden: lunge(at('bellwarden', 'BELLWARDEN_SKILLS'), at('bellwarden', 'BELLWARDEN_LUNGE')),
  velthra: at('velthra', 'VELTHRA_SKILLS'),
  skyrend: at('skyrend', 'SKYREND_SKILLS'),
  quagmaw: at('quagmaw', 'QUAGMAW_SKILLS'),
  grimthresh: at('grimthresh', 'GRIMTHRESH_SKILLS'),
  sobekar: at('sobekar', 'SOBEKAR_SKILLS'),
  pirateking: at('pirateKing', 'PIRATE_KING_SKILLS'),
  darkprince: at('darkPrince', 'DARK_PRINCE_SKILLS'),
  blackrockking: at('blackRock', 'BLACK_ROCK_SKILLS'),
  cyclopsking: at('cyclopsKing', 'CYCLOPS_KING_SKILLS'),
  magmalord: at('magmaLord', 'MAGMA_LORD_SKILLS'),
  pittyrant: at('pitTyrant', 'PIT_TYRANT_SKILLS'),
  greatsphinx: at('greatSphinx', 'GREAT_SPHINX_SKILLS'),
  holyjuggernaut: at('throneLords', 'HOLY_JUGGERNAUT_SKILLS'),
  shadowking: at('throneLords', 'SHADOW_KING_SKILLS'),
  // The twenty of Castle Hollowmere and the Loomdeep.
  ...Object.fromEntries(Object.entries(at('greatBosses', 'GREAT_BOSSES') || {}).map(([type, b]) => [type, b.skills])),
};
// The twenty of the Starfall Orrery and Castle Sangrave.
for (const [type, k] of Object.entries(at('grandBosses', 'GRAND_KITS') || {})) KITS[type] = k.kit.skills;
// The signature attack each instance boss was given on 2026-12-24.
for (const [type, sp] of Object.entries(at('bossSpecials', 'BOSS_SPECIALS') || {})) KITS[type] = { ...KITS[type], [sp.name]: { ...sp, special: true } };
export const pathOf = at('bossSpecials', 'specialPath');
export const of = (type) => KITS[type] || null;
/** They have the plain windup and attack as well as (or instead of) a kit. */
export const PLAIN = new Set(['darksycledragon', 'volcanum', 'yetiking', 'grandiose']);
export const SHOOTERS = new Set(['orcwarlock', 'gunner', 'darkelfhexer', 'darkdwarfbolt', 'cyclopshurler', 'stoneseer', 'embercaster', 'flamecaller', 'hellcaller', 'embalmer', 'sunvizier', 'holylightbearer', 'demonhellcaster', 'darkelfmage', 'darkdwarfcannoneer', 'darkdwarfhunter', ...(at('greatMobs', 'GREAT_CASTERS') || []), ...(at('grandBosses', 'GRAND_THROWERS') || [])]);
/** How many different plain attacks it has (each is a windup on another count of the server's). */
const later = Object.assign({}, ...Object.values(import.meta.glob(['../../src/entities/blow.js', '../../src/entities/serverAnim.js'], { eager: true })));
/** How many strokes a monster has for World 1's one plain attack (before this work, one each). */
export const variants = (type) => later.strokesOf?.(type) || 1;
/** Whether the blow that begins at this count of a monster's states is its `way`th stroke. */
export const isStroke = (serverId, type, n, way) => !later.strokeOf || later.strokeOf({ serverId, type, blow: { n } }, variants(type)) === way;
