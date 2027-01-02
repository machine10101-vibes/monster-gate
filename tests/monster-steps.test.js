import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';

/**
 * The monsters of the visuals checklist who walk with planted feet (src/entities/footfall.js): a foot that is down stays
 * where it is, on the ground, whatever they do; and none of them goes through the floor, alive or dead.
 * [who, walking, running (metres a second), how far under the floor a toe or a hem may dip, its other World 1 states]
 */
const WALKERS = [
  ['chicken', 0.95, 3.6, 0.07, ['peck', 'flee']],
  ['boar', 1.1, 3.6, 0.07, ['wander']],
  ['orcscout', 1.4, 3.6, 0.1, ['wander']],
  ['orcwarrior', 1.2, 3.2, 0.13, ['wander']],
  ['orcwarlock', 1.2, 3.2, 0.1, ['wander']],
  ['pirate', 1.4, 3.6, 0.07, ['wander']],
  ['cursedpirate', 1.4, 3.6, 0.07, ['wander']],
  ['tiger', 1.2, 4.6, 0.09, ['wander', 'roar']],
  ['cow', 0.75, 4.2, 0.09, ['graze', 'wander', 'flee']],
  ['raptor', 1.2, 5, 0.09, ['wander', 'circle', 'roar']],
  ['sickleraptor', 1.2, 5, 0.09, ['wander', 'recover']],
  ['timberwolf', 1.5, 5, 0.12, ['howl', 'roar']],
  ['giantsnowwolf', 1.4, 4.6, 0.16, ['howl', 'roar', 'circle']],
  ['gloamhound', 1.5, 5, 0.12, ['wander', 'howl', 'recover']],
  ['clockhound', 1.5, 5, 0.12, ['wander', 'recover']],
  ['kennelhound', 1.5, 4.8, 0.14, ['wander', 'recover']],
  ['brasssentinel', 1.4, 3.4, 0.15, ['wander']],
  ['palefootman', 1.2, 3.5, 0.15, ['wander'], null],
  ['redhandmaid', 1.2, 3.1, 0.15, ['wander'], null],
  ['castlehalberd', 1.2, 3, 0.15, ['wander'], null],
  ['rimeraider', 1.2, 3.2, 0.15, ['wander'], null],
  ['rimesinger', 1.2, 2.9, 0.15, ['wander'], null],
  ['sigrunn', 1.3, 3.5, 0.16, ['wander', 'palesweep'], null],
  ['rimejarl', 1.2, 3.2, 0.2, ['wander', 'oarsweep', 'frostwake'], null],
  // (His breast goes a hand's breadth into the floor as his tusks go up.)
  ['brineback', 1.2, 2.9, 0.23, ['wander', 'icecrack', 'recover'], null],
  // The Dry Cistern's.
  ['dustviper', 1.2, 3.8, 0.15, ['wander'], null],
  ['fangcaster', 1.2, 3, 0.15, ['wander'], null],
  // The Undercap's.
  ['capling', 1.2, 3.4, 0.15, ['wander'], null],
  ['glowgill', 1.2, 3, 0.15, ['wander'], null],
  ['puffgut', 1.1, 2.8, 0.24, ['wander', 'recover'], null],
  ['amanita', 1.3, 3.5, 0.16, ['wander', 'bridalwaltz'], null],
  ['bolete', 1.2, 3, 0.2, ['wander', 'hedgelayer'], null],
  // The Midnight Carnival's.
  ['dancingbear', 1.2, 2.9, 0.15, ['wander'], null],
  ['malletclown', 1.2, 3, 0.15, ['wander'], null],
  ['knifethrower', 1.2, 3, 0.15, ['wander'], null],
  ['strongman', 1.2, 3, 0.16, ['wander', 'giantswing', 'bullcharge', 'deadlift', 'recover'], null],
  ['farrows', 1.3, 3.4, 0.16, ['wander', 'pinwheel', 'somersault', 'tightrope', 'recover'], null],
  ['ringmaster', 1.2, 3.3, 0.16, ['wander', 'caneflourish', 'whipcrack', 'recover'], null],
  ['dapplegrin', 1.2, 3.9, 0.2, ['wander', 'fullgallop', 'splinterspray', 'calliope', 'recover'], null],
  ['pennyseer', 1.1, 2.8, 0.2, ['wander', 'cutthedeck', 'crystalgaze', 'recover'], null],
  // The Squibworks'.
  ['squibsapper', 1.2, 3.7, 0.15, ['wander'], null],
  ['squibgunner', 1.2, 3.1, 0.15, ['wander'], null],
  ['kegtusk', 1.2, 3.4, 0.2, ['wander', 'powderrush', 'fusespin', 'stampfire', 'recover'], null],
  ['madamsquib', 1.3, 3.6, 0.16, ['wander', 'catherinewheel', 'rocketride'], null],
  ['bangbottle', 1.2, 3.1, 0.2, ['wander', 'drillrush'], null],
  // The Unwritten Tale's.
  ['foldedknight', 1.3, 3.5, 0.2, ['wander', 'paperblade', 'papercuts', 'dogear', 'recover'], null],
  ['paperqueen', 1.2, 3, 0.2, ['wander', 'sceptre', 'pawnstorm', 'recover'], null],
  ['marginhare', 1.3, 4.1, 0.15, ['wander'], null],
  ['inkscribe', 1.2, 3.1, 0.15, ['wander'], null],
  ['inkblot', 1.2, 3, 0.2, ['wander', 'runoff', 'slurp', 'tendrils', 'recover'], null],
  ['cranewyrm', 1.4, 3.7, 0.25, ['wander', 'wingfold', 'whitebreath', 'confetti', 'recover'], null],
  ['unfinished', 1.2, 3.1, 0.2, ['wander', 'underline', 'strikeout', 'crumple', 'recover'], null],
  // (The stone goes into the floor when he drives it in, which is what 'windup' is: tests/wellbreaker-model.test.js.)
  ['wellbreaker', 1.2, 3, 0.7, ['wander', 'wellswing', 'cavein', 'brickrush', 'recover'], null],
  // (Weed hangs from the rim of his shell, and is under him when he lies on it.)
  ['urnback', 0.9, 2.2, 0.3, ['wander', 'snapjaw', 'shellspin', 'sluicejet', 'urnburst', 'aftershock', 'recover'], null],
  ['starreader', 1.2, 3, 0.1, ['wander'], null],
  ['springwinder', 1.2, 2.9, 0.1, ['wander'], null],
  ['lanternmaiden', 1.1, 3.2, 0.14, ['wander', 'snuff', 'moths', 'lampfall', 'longwick'], null],
  ['brassbull', 1.4, 3.5, 0.14, ['wander', 'gore', 'stamp', 'boiler', 'recover'], null],
  ['stararcher', 1.3, 3.6, 0.14, ['wander', 'threestars', 'farshot', 'starfall', 'pinning'], null],
  ['twainblade', 1.3, 3.6, 0.14, ['wander', 'crosscut', 'passing', 'twinwheel', 'bothhalves', 'bladetoss'], null],
  ['tidecrab', 1.2, 3, 0.18, ['wander', 'clamp', 'blowhole', 'bilgejet', 'recover'], null],
  ['weigher', 1.2, 3, 0.16, ['wander', 'verdict', 'scalestip', 'measure', 'balance', 'sentence'], null],
  // (Its sting goes into the floor, and it goes under it itself: tests/midnightsting-model.test.js sees to it that nothing else does.)
  ['midnightsting', 1.2, 3, 0.65, ['wander', 'pincers', 'venomfan', 'tailsweep', 'recover'], null],
  // (Struck from a stand, with no windup, his paws are 0.24 m into the floor for a frame. How he ends is in tests/clockworklion-model.test.js: he lies with his chin up on his paws.)
  ['clockworklion', 1.6, 4, 0.26, ['wander', 'ninthroar', 'manequills', 'sunmouth', 'recover'], null],
  ['starwright', 1.2, 3.2, 0.16, ['wander', 'gearorbit', 'loosegear', 'fallingsphere', 'sparkgap', 'unfinished'], null],
  // (His sword goes into the floor, and is meant to: tests/bleedingknight-model.test.js.)
  ['bleedingknight', 1.2, 3.2, 0.16, ['wander', 'redcleave', 'tilt', 'brokenoath', 'crescent'], null],
  // (So does the Headsman's axe when he lets it drop, which is what 'windup' is, and it stands in it while he has his hands full: tests/headsman-model.test.js sees to it that nothing else of him does.)
  ['headsman', 1.2, 3.2, 0.5, ['wander', 'fullround', 'gibbets', 'dragblock'], null],
  // (He goes up on the toes of the one foot for a waltz, with the other at his knee, and round on it.)
  ['maskedcount', 1.6, 4, 0.16, ['wander', 'compliment', 'everymask', 'lastbow', 'recover'], null],
  // (Her needles go into the floor when she comes down on them: tests/chandelierwidow-model.test.js sees to it that nothing else does.)
  ['chandelierwidow', 1.6, 4, 0.14, ['wander', 'castweb', 'chandelier', 'candlebrood', 'recover'], null],
  ['belfryfiend', 1.5, 4, 0.16, ['wander', 'belldive', 'toll', 'stonegale', 'masonry', 'recover'], null],
  ['undyinglord', 1.4, 3.5, 0.16, ['wander', 'courtesy', 'throughmist', 'longtable', 'letthemout', 'drink', 'recover'], null],
  ['moonbound', 1.4, 4.2, 0.16, ['wander', 'rake', 'moonleap', 'howl', 'frenzy', 'brokenchain', 'recover'], null],
  // (The cleaver goes into the floor when it chops, which is what 'windup' is, and has to be pulled out: tests/larderthing-model.test.js sees to it that nothing else does.)
  // (What she shoots stands in the floor by its point, and her hedge has roots: she herself, her bow and her coat are held to less in
  // tests/redhuntress-model.test.js, and so is how she ends: a bush of them has her.)
  ['redhuntress', 1.3, 3.7, 0.32, ['wander', 'bouquet', 'briarshot', 'roserain', 'thicket', 'callthepack'], null],
  ['larderthing', 1.1, 2.9, 0.85, ['wander', 'slabchop', 'meathook', 'retch', 'pantry', 'recover'], null],
  ['sunwyrm', 1.3, 3.4, 0.26, ['wander', 'sunbreath', 'tailwheel', 'wingbeat', 'fallingworks', 'recover'], null],
  ['grizzly', 1.4, 4.2, 0.12, ['roar']],
  ['trex', 1.6, 5, 0.2, ['roam', 'roar']],
  ['scorpion', 1.4, 4.2, 0.1, ['wander']],
  ['oasiscroc', 1.2, 4.6, 0.1, ['wander']],
  ['snowyeti', 1.3, 3.4, 0.2, ['wander', 'roar']],
  ['demonknight', 0.9, 3.7, 0.1, ['wander', 'dash']],
  ['holyknight', 0.8, 3, 0.1, ['wander']],
  ['keepwarden', 1, 3.05, 0.1, ['wander', 'dash']],
  ['lesserdemon', 0.8, 3.6, 0.1, ['wander', 'roar']],
  ['darkelfscout', 1.4, 3.8, 0.1, ['wander']],
  ['darkelfrogue', 1.4, 4.1, 0.1, ['wander']],
  ['darkelfmage', 0.95, 2.6, 0.1, ['wander']],
  ['darkdwarfwarrior', 0.9, 2.45, 0.1, ['wander']],
  ['darkdwarfcannoneer', 0.95, 2.1, 0.1, ['wander']],
  ['darkdwarfhunter', 0.95, 2.7, 0.1, ['wander']],
  ['greaterdemon', 1.15, 3.4, 0.15, ['wander', 'roar']],
  ['yetiking', 1.5, 3.4, 0.25, ['wander']],
  ['sobekar', 1.3, 3.9, 0.25, ['wander', 'recover']],
  ['corsair', 1.15, 3.6, 0.1, ['wander', 'dash']],
  ['gunner', 1.15, 3.3, 0.1, ['wander']],
  ['drownedpirate', 1.15, 3.3, 0.1, ['wander']],
  ['firstmate', 1.2, 3.4, 0.1, ['wander', 'dash']],
  ['pirateking', 1.2, 3.2, 0.1, ['wander']],
  ['darkelfblade', 1.3, 3.7, 0.1, ['wander', 'dash']],
  ['darkelfhexer', 0.95, 3.3, 0.1, ['wander']],
  ['shadowguard', 1, 3.5, 0.1, ['wander']],
  ['darkprince', 1.2, 3.4, 0.1, ['wander']],
  ['darkdwarfaxe', 0.95, 3.2, 0.1, ['wander', 'dash']],
  ['darkdwarfbolt', 0.95, 3.0, 0.1, ['wander']],
  ['slagmaster', 0.95, 3.1, 0.1, ['wander']],
  ['cyclopsbrute', 1, 3.3, 0.1, ['wander']],
  ['cyclopshurler', 1, 3.0, 0.1, ['wander']],
  ['herdmaster', 1.1, 3.4, 0.1, ['wander']],
  ['stoneseer', 0.9, 3.0, 0.1, ['wander']],
  ['cinderthrall', 1.1, 3.4, 0.1, ['wander']],
  ['embercaster', 0.9, 3.0, 0.1, ['wander']],
  ['furnacewarden', 1.1, 3.3, 0.1, ['wander']],
  ['flamecaller', 0.9, 3.0, 0.1, ['wander']],
  ['cyclopsking', 1.1, 3.1, 0.25, ['wander', 'clubfall', 'clubsweep', 'charge', 'stomp']],
  // (A stride of his is two metres long, and the tip of a stone toe scuffs the floor as he swings it through.)
  ['magmalord', 1.1, 3.1, 0.3, ['wander', 'maulfall', 'lavasweep', 'firestorm']],
  // (Struck from a stand, with no windup, the point of its cleaver goes by 0.12 m under the floor for a frame.)
  ['hellbrute', 1.1, 3.5, 0.15, ['wander']],
  ['hellcaller', 0.9, 3.0, 0.1, ['wander']],
  ['chainwarden', 1.1, 3.4, 0.15, ['wander']],
  // (How he falls is in tests/pit-tyrant-model.test.js: the floor opens, and he does not lie on it.)
  ['pittyrant', 1.1, 3.2, 0.3, ['wander', 'hellcleave', 'reaping', 'hoofquake', 'hellbreath'], null],
  ['tombjackal', 1.2, 3.9, 0.15, ['wander']],
  ['embalmer', 1.1, 3, 0.15, ['wander']],
  ['sunvizier', 1.3, 3.1, 0.15, ['wander']],
  // (Up from where she lay and off at a run in the same breath, the toes of one hind foot scuff the floor. How she ends is in tests/great-sphinx.test.js.)
  ['greatsphinx', 1.3, 3.4, 0.4, ['wander', 'pawfall', 'clawrend', 'sunstamp', 'sungaze'], null],
  ['courtthrall', 1, 3.4, 0.15, ['wander']],
  ['bloodacolyte', 1, 3, 0.15, ['wander']],
  ['gravehusk', 1.2, 4.1, 0.15, ['wander']],
  // (His spade goes into the floor. How he ends is in tests/gravewright-model.test.js: he is taken off his feet, and not to the floor.)
  ['gravewright', 1, 3.1, 0.2, ['wander', 'gravecleave', 'sodscythe', 'coffintoss', 'restlesshands', 'corpsecandle'], null],
  // (Landing from a leap with no windup before it, his toes are 0.29 m into the floor for a frame. How he ends is in tests/grimmaul-model.test.js: he lies down.)
  ['grimmaul', 1.05, 4.2, 0.3, ['wander', 'rend', 'moonleap', 'kennelrush', 'packhowl', 'frenzy'], null],
  // (His axe goes into the floor. How he ends is in tests/hask-model.test.js: he kneels to his own block.)
  ['hask', 0.9, 3, 0.7, ['wander', 'execution', 'wideswing', 'blockthrow', 'gallowsdrop', 'redwheel'], null],
  // (His sword goes into the floor. How he ends is in tests/ser-corvin-model.test.js: he kneels, and stays there.)
  ['sercorvin', 1.1, 3.6, 0.85, ['wander', 'riderthrust', 'skullfire', 'hollowcut', 'soulbrand', 'pyrecircle'], null],
  // (Her Mirror-Step does go through the floor, down into her bath, and there is only a gown of her left in the end: both are in tests/countess-model.test.js.)
  ['countess', 1.1, 3.4, 0.85, ['wander', 'bloodlash', 'crimsonrain', 'bathwave', 'thirst'], null],
  // (Of Vorgrath there is nothing left in the end but the stones, and his Stonefall is a leap: both are in tests/vorgrath-model.test.js.)
  ['vorgrath', 1.2, 3.2, 0.85, ['wander', 'wingbuffet', 'rainspout', 'shatterstep', 'gravelhail'], null],
  // (Doctor Thorne is not there in the end, and what is there is flowers: tests/doctor-thorne-model.test.js.)
  ['doctorthorne', 1.1, 3.3, 0.2, ['wander', 'blackflask', 'miasma', 'bonesaw', 'leechlance', 'cruelmedicine'], null],
  // (Nor is Old Patchwork: he sits down, and three of them get up. tests/patchwork-model.test.js.)
  ['patchwork', 1.1, 3.3, 0.2, ['wander', 'hamfist', 'haymaker', 'galvanic', 'tableturn', 'heartquake'], null],
  // (Lady Evaine takes no steps: tests/evaine-model.test.js. Nor does Abbess Marrowen: tests/bloodabbess-model.test.js.)
  // (His sword goes into the floor, and the moon does. For the Storm of Bats he is not on his feet, nor anywhere, and he ends on his knees: tests/valdric-model.test.js.)
  // (His sting goes into the floor as deep as the barb is long. How he ends is in tests/khezzik-model.test.js: what he spits comes up round him.)
  ['khezzik', 1.2, 3.4, 0.7, ['wander', 'stinglance', 'clawclamp', 'tailwheel', 'amberspit', 'sandburst'], null],
  ['siccara', 1.4, 4, 0.6, ['wander', 'scythefall', 'crossreap', 'blinkcut', 'windblades', 'reapingdance'], null],
  // (His point goes into the floor. What crawls out of him in the end, and how he sits, is in tests/brannoch-model.test.js.)
  ['brannoch', 1.2, 3.3, 0.2, ['wander', 'broodcleave', 'hollowcharge', 'sporeburst', 'tendrils', 'larvaltoss'], null],
  // (The last link of his smoker's chain hangs into the floor as he strides: 0.19 m before he walked as a man does, 0.22 m since.)
  ['quillmarrow', 1.2, 3.2, 0.23, ['wander', 'smokecenser', 'swarmsend', 'honeymire', 'stingrain', 'hivequake'], null],
  ['silkling', 1.6, 5, 0.1, ['wander'], 1.25],
  // (Its spear goes a hand's breadth into the floor. How it ends is in tests/hiveguard-model.test.js: it tries to fly.)
  ['hiveguard', 1.2, 3.6, 0.15, ['wander'], null],
  // (It goes after its lantern: tests/mothcaller-model.test.js.)
  ['mothcaller', 1.1, 3.1, 0.1, ['wander'], null],
  ['sunlessduke', 1.2, 3.6, 0.85, ['wander', 'duskfall', 'crimsonreap', 'impaling', 'eclipse', 'lastsunset'], null],
  ['blackrockking', 1, 3, 0.15, ['wander', 'hammerfall', 'sweep', 'rush', 'quake']],
  ['holythroneguard', 1, 3.3, 0.1, ['wander']],
  ['holylightbearer', 1, 3.0, 0.1, ['wander']],
  ['dawnmarshal', 1, 3.3, 0.1, ['wander']],
  ['demonthroneguard', 1, 3.4, 0.1, ['wander']],
  ['demonhellcaster', 1, 3.0, 0.1, ['wander']],
  ['hellmarshal', 1, 3.4, 0.1, ['wander']],
  ['holyjuggernaut', 1.2, 3.1, 0.2, ['wander']],
  ['shadowking', 1.2, 3.4, 0.1, ['wander']],
  // (Dead on its back it is propped on its horns, its legs folded over it: a little higher than it stood.)
  ['tuskbeetle', 1.2, 4, 0.1, ['wander'], 1.25],
  ['shellscuttler', 1.4, 4.2, 0.1, ['wander'], 1.3],
  ['varkarn', 1.2, 3.5, 0.25, ['wander'], 1.05],
  ['morrowgaunt', 1.2, 3.4, 0.2, ['wander']],
  // (The point of a nail is 0.16 m into the mud for a moment as it lunges, if it has a leg up as it begins.)
  ['bellwarden', 1.2, 2.8, 0.18, ['wander', 'lunge']],
  ['thornling', 1.3, 4.2, 0.1, ['wander']],
  ['stormfledgling', 1.2, 4.4, 0.1, ['wander']],
  ['velthra', 1.2, 3.6, 0.15, ['wander', 'pollen']],
  ['skyrend', 1.2, 3.6, 0.15, ['wander', 'gale']],
  ['bogling', 1.1, 3.8, 0.1, ['wander'], 1.3],
  ['quagmaw', 1, 3.3, 0.15, ['wander']],
  ['strawling', 1.1, 4.4, 0.1, ['wander']],
  ['grimthresh', 1.2, 3.4, 0.15, ['wander']],
];
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const field = (heightAt) => ({
  scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
  shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
  world: { heightAt, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
  player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
});
const DT = 1 / 60;
const V = () => new THREE.Vector3();
const stand = (type, heightAt = () => 0) => {
  const m = new Monster(field(heightAt), type, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'm1', stateN: 1 });
  run(m, 0.5);
  return m;
};
function run(m, seconds, { speed = 0, turn = 0, state = null, each = null } = {}) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    if (state && m.told !== state) {
      m.told = state;
      m.stateN++;
      m.applyServerAnimState(state);
    }
    m.yaw += turn * DT;
    m.x += Math.sin(m.yaw) * speed * DT;
    m.z += Math.cos(m.yaw) * speed * DT;
    m.y = m.game.world.heightAt(m.x, m.z);
    if (m.dead) m.deadAnim(DT);
    else {
      m.t += DT;
      m.animate(DT, 9);
    }
    m.obj.updateMatrixWorld(true);
    each?.();
  }
}
/** (What is on its way up out of the ground says so: Mogra's next stone.) */
const rising = (n) => !!n && (n.userData.rises || rising(n.parent));
function lowest(o) {
  const v = V();
  let low = Infinity;
  o.traverseVisible((n) => {
    const p = n.isMesh && !rising(n) && n.geometry.attributes.position;
    // Feathers are one piece drawn over and over.
    if (n.isInstancedMesh) {
      const one = new THREE.Matrix4();
      for (let k = 0; k < n.count; k++) {
        n.getMatrixAt(k, one);
        one.premultiply(n.matrixWorld);
        for (let i = 0; i < p.count; i += 30) low = Math.min(low, v.fromBufferAttribute(p, i).applyMatrix4(one).y);
      }
    } else if (p) for (let i = 0; i < p.count; i += 3) low = Math.min(low, v.fromBufferAttribute(p, i).applyMatrix4(n.matrixWorld).y);
  });
  return low;
}
/** The point of each foot it turns on, while that foot is down: how fast the worst of them slides and how far it is off the ground. */
function watch(m) {
  const last = m.model.walk.legs.map(() => null);
  const W = { slide: 0, off: 0, steps: 0 };
  W.each = () => m.model.walk.legs.forEach((L, i) => {
    const on = L.u === 1 && L.carried < 0.01 && m.model.walk.free === 0 ? (L.roll > 0 ? 'toe' : 'heel') : null;
    if (!on) W.steps += last[i] ? 1 : 0;
    // One that goes on its toes turns on the ball of them, which stays flat while the rest of the foot leans over it.
    const p = on && (L.toes ? V().set(0, -L.ball, 0).applyMatrix4(L.toes.matrixWorld)
      : V().set(0, -L.sole, on === 'toe' ? L.toe : -L.heel).applyMatrix4(L.foot.matrixWorld));
    if (on && last[i]?.on === on) W.slide = Math.max(W.slide, Math.hypot(p.x - last[i].p.x, p.z - last[i].p.z) / DT);
    if (on) W.off = Math.max(W.off, Math.abs(p.y - m.game.world.heightAt(p.x, p.z)));
    last[i] = on ? { on, p } : null;
  });
  return W;
}

for (const [type, slow, fast, dip, states, lies = 0.85] of WALKERS) {
  test(`${type}: a foot that is down stays down, walking, running, turning and standing`, () => {
    for (const [what, seconds, how] of [['walks', 3, { speed: slow, state: 'chase' }], ['runs', 2, { speed: fast, state: 'chase' }], ['turns', 2.5, { speed: slow, turn: 1.4, state: 'chase' }], ['turns on the spot', 2, { turn: 2, state: 'idle' }]]) {
      const m = stand(type);
      run(m, 0.6, how);
      const W = watch(m);
      run(m, seconds, { ...how, each: W.each });
      const high = m.model.walk.hipHigh * m.baseScale;
      assert.ok(W.steps >= 2, `it steps as it ${what}: ${W.steps}`);
      assert.ok(W.slide < 0.35 + 0.12 * Math.max(slow, how.speed || 0), `it ${what}: a planted foot slides at ${W.slide.toFixed(2)} m/s`);
      assert.ok(W.off < 0.05 * high + 0.02, `it ${what}: a planted foot is ${W.off.toFixed(3)} m off the ground`);
    }
  });

  test(`${type}: on a slope its feet are on the ground, and nothing goes through the floor`, () => {
    const hill = (x, z) => 0.16 * z;
    const up = stand(type, hill);
    const W = watch(up);
    run(up, 2, { speed: slow, state: 'chase', each: W.each });
    assert.ok(W.off < 0.12 * up.model.walk.hipHigh * up.baseScale + 0.03, `${W.off.toFixed(3)} m off a slope`);
    for (const state of ['idle', 'chase', 'windup', 'attack', 'recover', ...states]) {
      const m = stand(type);
      let low = 0;
      run(m, 0.7, { speed: state === 'chase' || state === 'flee' ? fast : 0, state, each: () => { low = Math.min(low, lowest(m.obj)); } });
      assert.ok(low > -dip, `${state}: ${low.toFixed(3)} m`);
    }
  });

  if (lies) test(`${type}: it falls and lies on the ground, not in it`, () => {
    const m = stand(type);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [1] });
    run(m, 2.4);
    const low = lowest(m.obj);
    const box = new THREE.Box3().setFromObject(m.obj, true);
    assert.ok(low > -dip - 0.04 && low < 0.12, `it lies at ${low.toFixed(3)} m`);
    // (What lies on its belly all day is no lower dead, on its back.)
    assert.ok(box.max.y < Math.max(0.8, lies * (m.standing ??= new THREE.Box3().setFromObject(stand(type).obj, true).max.y)), `it lies ${box.max.y.toFixed(2)} m high`);
  });
}
