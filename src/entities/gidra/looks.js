import { JADE, PRISM, REEF } from '../../data/gidraBosses.js';

/** What the attacks of Gidra's raids are made of: looks for the shapes of src/entities/grand/looks.js, which says what each entry is. */
const look = (stuff, hi, hue, deep, chips, dust, mark = 0) => ({ stuff, hi, hue, deep, chips, dust, mark });
const [P, J, R] = [PRISM, JADE, REEF];

export const GIDRA_LOOKS = {
  prism: look('light', P.white, P.glass, P.violet, [P.rose, P.amber, P.lime, P.aqua, P.blue, P.violet], P.dust),
  rose: look('light', P.glassHi, P.rose, P.violetDeep, [P.rose, P.glassHi, P.violet], P.dust),
  aqua: look('light', P.white, P.aqua, P.blue, [P.aqua, P.white, P.blue], P.dust),
  glass: look('spark', P.white, P.glass, P.glassDeep, [P.glassHi, P.glass, P.lilac, P.violet], P.dust, P.dark),
  geode: look('rock', P.glassHi, P.lilac, P.stoneDeep, [P.stone, P.stoneHi, P.violet, P.stoneDeep], P.dust, P.dark),
  burn: look('fire', P.white, P.amber, 0xff6a3a, [P.amber, P.white, P.rose], P.dust, 0x1c1020),
  wax: look('drip', P.white, P.amber, 0xc86a2a, [0xfff0d0, P.amber, P.rose], P.dust, 0x2a1810),
  silver: look('spark', P.white, P.silver, P.silverDeep, [P.silver, P.glassHi, P.silverDeep], P.dust, P.dark),
  dust: look('petals', P.white, P.rose, P.violet, [P.rose, P.aqua, P.amber, P.glassHi], P.glass),
  jade: look('light', J.glowHi, J.glow, J.jade, [J.glow, J.jadeHi, J.gold], J.cloud),
  jadestone: look('rock', J.jadeHi, J.jade, J.jadeDeep, [J.jade, J.jadeHi, J.jadeDeep, J.stone], J.stone, 0x0a1610),
  tile: look('rock', J.cloud, J.stone, J.stoneDeep, [J.stone, J.stoneDeep, J.red, J.gold], J.incense, 0x14120e),
  tea: look('steam', J.white, 0xe8e0d0, 0xb0a890, [J.bronze, J.bronzeHi, J.jade], 0xe8e4d8),
  lacquer: look('spark', J.goldHi, J.red, J.redDeep, [J.red, J.gold, J.redDeep], J.incense, 0x1c0806),
  gold: look('spark', J.white, J.gold, J.goldDeep, [J.gold, J.goldHi, J.red], J.incense, 0x181004),
  petal: look('petals', J.white, J.petal, 0xb04a6a, [J.petal, J.white, J.peach], J.cloud),
  feather: look('petals', J.white, J.cloud, J.ink, [J.white, J.cloud, J.ink, J.red], J.cloud),
  toll: look('sound', J.goldHi, J.bronzeHi, J.bronzeDeep, [J.bronze, J.bronzeHi, J.jade], J.incense, 0x14100a),
  river: look('water', J.white, J.sky, 0x2a6a9a, [J.white, J.sky, J.jadeHi], J.cloud, 0x0c2434),
  storm: look('shock', J.white, J.glow, J.jade, [J.glow, J.white, J.gold], J.cloud, 0x0c1a18),
  cloud: look('steam', J.white, J.cloud, J.sky, [J.cloud, J.white, J.sky], J.cloud),
  tide: look('water', R.foam, R.seaHi, R.sea, [R.foam, R.seaHi, R.glow], R.foam, R.seaDeep),
  coldlight: look('light', R.glowHi, R.glow, R.glowDeep, [R.glow, R.glowHi, R.sea], R.seaHi),
  bone: look('rock', R.boneHi, R.bone, R.boneDeep, [R.bone, R.boneHi, R.boneDeep, R.coral], R.bone, 0x14100a),
  coral: look('rock', R.coralHi, R.coral, R.coralDeep, [R.coral, R.coralHi, R.coralDeep, R.bone], R.pearl, 0x1c0c0c),
  rust: look('spark', 0xffd0a0, R.rust, 0x3a2014, [R.rust, R.brass, 0x3a2014], R.boneDeep, 0x120c08),
  ink: look('wings', R.violet, 0x3a3050, R.ink, [R.ink, 0x2a2440, R.violet], 0x1c2030, R.ink),
  hymn: look('sound', R.glowHi, R.glow, R.glowDeep, [R.boneHi, R.glow, R.brass], R.seaHi, R.seaDeep),
  sting: look('threads', R.white, 0xe0a8f0, R.violet, [0xe0a8f0, R.glowHi, R.pearl], R.pearl),
};
