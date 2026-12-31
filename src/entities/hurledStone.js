import { Group, MeshBasicMaterial, Vector3 } from 'three';
import { CYCLOPS_HURLER_SCALE, STONESEER_SCALE } from '../data/cyclopsKing.js';
import { GREAT_MOBS } from '../data/greatMobs.js';
import { EMBER_CASTER_SCALE, FLAMECALLER_SCALE } from '../data/magmaLord.js';
import { HELL_CALLER_SCALE } from '../data/pitTyrant.js';
import { EMBALMER_SCALE, SUN_VIZIER_SCALE } from '../data/greatSphinx.js';
import { GRAND_MOBS } from '../data/grandBosses.js';
import { CYC_U } from './cyclopsForm.js';
import { cyclopsHurlerForm } from './cyclopsHurlerForm.js';
import { embalmerForm } from './embalmerForm.js';
import { emberCasterForm } from './emberCasterForm.js';
import { flamecallerForm } from './flamecallerForm.js';
import { hangForm } from './formRig.js';
import { skaldForm } from './grand/skaldForm.js';
import { READER_U, starReaderForm } from './grand/starReaderForm.js';
import { CALLER_AT, CHAIN, CROWN, PIT_U, hellcallerForm } from './hellcallerForm.js';
import { MOTH_U, mothCallerForm } from './mothCallerForm.js';
import { SEER_AT, stoneSeerForm } from './stoneSeerForm.js';
import { vizierForm } from './sunVizierForm.js';
import { TOMB_U } from './tombForm.js';

const rigs = {};
/** What is thrown at a hunter, in the air: the very thing that was in the hand, as big as it was there. A stone turns over as it flies (`turnBolt`), and nothing else does. */
const STONES = {
  boulder(g) {
    const stone = (rigs.boulder ||= hangForm(cyclopsHurlerForm(), 1)).joint(g, [0, 0, 0], 'rock');
    stone.scale.setScalar(CYCLOPS_HURLER_SCALE);
    return stone;
  },
  // Mogra's, with its eye open.
  seer(g) {
    if (!rigs.seer) {
      const fire = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
      rigs.seer = hangForm(stoneSeerForm(), 1, undefined, fire);
    }
    const stone = rigs.seer.joint(g, [0, 0, 0], 'stone');
    rigs.seer.joint(stone, SEER_AT.sight.map((v) => v * CYC_U), 'sight');
    stone.scale.setScalar(STONESEER_SCALE);
    return stone;
  },
  // The Ember Caster's fire: the ball turns, and its flames stream out behind.
  ember(g, { vx = 0, vy = 0, vz = 1 }) {
    if (!rigs.ember) rigs.ember = hangForm(emberCasterForm(), 1, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    const all = new Group();
    g.add(all);
    all.scale.setScalar(EMBER_CASTER_SCALE);
    all.quaternion.setFromUnitVectors(UP, BACK.set(-vx, -vy, -vz).normalize());
    const licks = rigs.ember.joint(all, [0, 0, 0], 'licks');
    licks.name = 'licks';
    licks.scale.set(1, 1.5, 1);
    return rigs.ember.joint(all, [0, 0, 0], 'orb');
  },
  // Ashara's sun, with all its rays, and a tail of fire to it.
  sun(g, { vx = 0, vy = 0, vz = 1 }) {
    if (!rigs.sun) rigs.sun = hangForm(flamecallerForm(), 1, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    const all = new Group();
    g.add(all);
    all.scale.setScalar(FLAMECALLER_SCALE);
    all.quaternion.setFromUnitVectors(UP, BACK.set(-vx, -vy, -vz).normalize());
    const tail = rigs.sun.joint(all, [0, 0, 0], 'torch');
    tail.name = 'licks';
    tail.scale.set(1.2, 1.7, 1.2);
    const ball = rigs.sun.joint(all, [0, 0, 0], 'sun');
    rigs.sun.joint(ball, [0, 0, 0], 'rays');
    return ball;
  },
  // The head the Hellcaller let go of, screaming, face first, with its fire and its chain after it.
  skull(g, { vx = 0, vy = 0, vz = 1 }) {
    if (!rigs.skull) rigs.skull = hangForm(hellcallerForm(), 1, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    const all = new Group();
    g.add(all);
    all.scale.setScalar(HELL_CALLER_SCALE);
    all.quaternion.setFromUnitVectors(UP, BACK.set(-vx, -vy, -vz).normalize());
    const licks = rigs.skull.joint(all, [0, 0, 0], 'crown');
    licks.name = 'licks';
    licks.scale.set(1.2, 1.7, 1.2);
    rigs.skull.joint(all, [0, (CROWN + CHAIN.link) * PIT_U, 0], 'link');
    const face = new Group();
    all.add(face);
    // Its crown is behind it: it looks where it is going.
    const head = rigs.skull.joint(face, [0, 0, 0], 'skull0');
    head.rotation.x = 0.9;
    rigs.skull.joint(head, CALLER_AT.chin.map((v) => v * PIT_U), 'chin0').rotation.x = 0.6;
    return face;
  },
  // Out of the Embalmer: seven of his scarabs on the wing, heads first and right side up, round and round each other (`turnBolt`).
  scarabs(g, { vx = 0, vy = 0, vz = 1 }) {
    if (!rigs.scarabs) rigs.scarabs = hangForm(embalmerForm(), 1, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    const all = new Group();
    g.add(all);
    all.scale.setScalar(EMBALMER_SCALE);
    all.rotation.set(-Math.atan2(vy, Math.hypot(vx, vz)), Math.atan2(vx, vz), 0, 'YXZ');
    const swarm = new Group();
    swarm.name = 'swarm';
    all.add(swarm);
    SWARM.forEach(([r, turn, z, size]) => rigs.scarabs.joint(swarm, [Math.sin(turn) * r * TOMB_U, Math.cos(turn) * r * TOMB_U, z * TOMB_U], 'flier').scale.setScalar(size));
    return null;
  },
  // From a Moth-Caller: all nine of them, one after another and none of them straight (`turnBolt`).
  moths(g, { vx = 0, vy = 0, vz = 1 }) {
    if (!rigs.moths) rigs.moths = hangForm(mothCallerForm(), 1, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    const all = new Group();
    g.add(all);
    all.scale.setScalar(GREAT_MOBS.mothcaller.scale);
    all.rotation.set(-Math.atan2(vy, Math.hypot(vx, vz)), Math.atan2(vx, vz), 0, 'YXZ');
    const flock = new Group();
    flock.name = 'flock';
    all.add(flock);
    FLOCK.forEach(([r, turn, z, size]) => {
      const one = new Group();
      one.userData.way = [r * MOTH_U, turn, z * MOTH_U];
      one.scale.setScalar(size);
      flock.add(one);
      for (const half of ['flitR', 'flitL']) rigs.moths.joint(one, [0, 0, 0], half);
    });
    return null;
  },
  // From Horemkhu: noon, as long as a man is tall, with a ring of gold going round it (`turnBolt`).
  noon(g, { vx = 0, vy = 0, vz = 1 }) {
    if (!rigs.noon) rigs.noon = hangForm(vizierForm(), 1, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    const all = new Group();
    g.add(all);
    all.scale.setScalar(SUN_VIZIER_SCALE);
    all.rotation.set(-Math.atan2(vy, Math.hypot(vx, vz)), Math.atan2(vx, vz), 0, 'YXZ');
    rigs.noon.joint(all, [0, 0, 0], 'spear');
    const ring = new Group();
    ring.name = 'roll';
    ring.position.z = 5 * TOMB_U;
    all.add(ring);
    rigs.noon.joint(ring, [0, 0, 0], 'halo');
    return null;
  },
  // From a Lost Star-Reader: the one it had read, and three small ones that would not be left, going round behind it (`turnBolt`).
  star(g, { vx = 0, vy = 0, vz = 1 }) {
    if (!rigs.star) rigs.star = hangForm(starReaderForm(), 1, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    const all = new Group();
    g.add(all);
    all.scale.setScalar(GRAND_MOBS.starreader.scale);
    all.rotation.set(-Math.atan2(vy, Math.hypot(vx, vz)), Math.atan2(vx, vz), 0, 'YXZ');
    const ring = new Group();
    ring.name = 'roll';
    all.add(ring);
    rigs.star.joint(ring, [0, 0, 0], 'pole').scale.setScalar(1.35);
    for (const [a, r, z, size] of AFTER) rigs.star.joint(ring, [Math.sin(a) * r * READER_U, Math.cos(a) * r * READER_U, z * READER_U], 'mote').scale.setScalar(size);
    return null;
  },
  // Off a Rimewake Skald's harp: his shard of ice, point first, and it spins (`turnBolt`).
  rime(g, { vx = 0, vy = 0, vz = 1 }) {
    if (!rigs.rime) rigs.rime = hangForm(skaldForm(), 1, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    const all = new Group();
    g.add(all);
    all.scale.setScalar(GRAND_MOBS.rimesinger.scale);
    all.rotation.set(-Math.atan2(vy, Math.hypot(vx, vz)), Math.atan2(vx, vz), 0, 'YXZ');
    const ring = new Group();
    ring.name = 'roll';
    all.add(ring);
    rigs.rime.joint(ring, [0, 0, 0], 'shard').rotation.x = Math.PI / 2;
    return null;
  },
};
/** Each of those: how far round, how far out, how far ahead, and how big. */
const AFTER = [[0.4, 2.2, -4, 1], [2.6, 2.6, -6.4, 0.8], [4.6, 2, -9, 0.62]];
/** Each of them: how far out, how far round, how far ahead, and how big. */
const SWARM = [[0, 0, 4.4, 0.74], [3, 0.4, 1.6, 0.6], [3.4, 2.5, 0.6, 0.66], [3.1, 4.5, 2.2, 0.56], [4, 1.4, -3, 0.6], [3.6, 3.5, -4, 0.52], [3.8, 5.6, -3.4, 0.6]];
const FLOCK = [[1, 0, 9, 0.9], [4, 0.6, 5, 0.75], [4.6, 2.7, 3, 0.8], [4.2, 4.7, 4, 0.7], [5.4, 1.5, -2, 0.75], [5, 3.7, -3.4, 0.65], [5.6, 5.7, -2.6, 0.75], [3.4, 2.1, -8, 0.6], [3.8, 5, -9.4, 0.65]];
const UP = new Vector3(0, 1, 0);
const BACK = new Vector3();
export function hurledStone(g, whose, o = {}) {
  const stone = STONES[whose](g, o);
  if (stone) stone.name = 'tumbler';
}
