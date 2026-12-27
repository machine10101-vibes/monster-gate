import { Group, MeshBasicMaterial, Vector3 } from 'three';
import { CYCLOPS_HURLER_SCALE, STONESEER_SCALE } from '../data/cyclopsKing.js';
import { EMBER_CASTER_SCALE, FLAMECALLER_SCALE } from '../data/magmaLord.js';
import { CYC_U } from './cyclopsForm.js';
import { cyclopsHurlerForm } from './cyclopsHurlerForm.js';
import { emberCasterForm } from './emberCasterForm.js';
import { flamecallerForm } from './flamecallerForm.js';
import { hangForm } from './formRig.js';
import { SEER_AT, stoneSeerForm } from './stoneSeerForm.js';

const rigs = {};
/** What is thrown at a hunter, in the air: the very thing that was in the hand, as big as it was there. A stone turns over as it flies (`turnBolt`). */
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
};
const UP = new Vector3(0, 1, 0);
const BACK = new Vector3();
export function hurledStone(g, whose, o = {}) {
  STONES[whose](g, o).name = 'tumbler';
}
