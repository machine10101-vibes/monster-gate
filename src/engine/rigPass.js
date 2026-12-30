import { Group, Sphere } from 'three';
import { ShadowReach } from './shadowReach.js';

// Three updates the world matrix of every animated joint, even under an invisible group.
// Only skip the final render traversal. Posing, strikes and world-space queries during
// simulation always run, including on the first frame after a turn or teleport.
export class RigGroup extends Group {
  updateMatrixWorld(force) {
    if (!this.outOfFrame) super.updateMatrixWorld(force);
  }
}

// Small ground creatures only. Larger bosses, long chains, placed effects and flying
// creatures need individual bounds. Ten metres also covers the hunter's held equipment.
const compact = new Set(['slime', 'voidslime', 'boar', 'orcscout', 'orcwarrior', 'darkelfscout', 'darkdwarfwarrior']);

export class RigPass {
  constructor() {
    this.reach = new ShadowReach();
    this.ball = new Sphere(undefined, 10);
    this.hidden = [];
  }

  consider(rig, position, shadows) {
    if (!(rig instanceof RigGroup) || !rig.visible) return;
    this.ball.center.copy(position);
    if (shadows ? this.reach.reaches(this.ball) : this.reach.view.intersectsSphere(this.ball)) return;
    rig.visible = false;
    rig.outOfFrame = true;
    this.hidden.push(rig);
  }

  draw(game, render) {
    const { camera, scene, renderer, sky, remotes, monsters } = game;
    const sun = sky.sun;
    try {
      if (!game.showcase?.active && (remotes.size || monsters.length || game.ambient?.npcs?.length)) {
        // Use this picture's light and camera, before the renderer walks the scene.
        camera.updateWorldMatrix(true, false);
        sun.updateWorldMatrix(true, false);
        sun.target.updateWorldMatrix(true, false);
        this.reach.look(camera, sun);
        const shadows = renderer.shadowMap.enabled && sun.castShadow && sun.visible;
        for (const r of remotes.values()) {
          // Keep lights, mounts and their attachments independent of the body.
          if (r.obj?.parent === scene && !r.body?.mountModel) this.consider(r.pivot, r.obj.position, shadows);
        }
        // Townspeople still walk, pose and talk normally. Skip only the final joint
        // traversal when neither the body nor its shadow can reach this camera.
        for (const n of game.ambient?.npcs || []) {
          if (n.obj?.parent === scene && n.obj.scale.y <= 2) this.consider(n.obj, n.obj.position, shadows);
        }
        for (const m of monsters) {
          if (m.obj?.parent === scene && compact.has(m.type)) this.consider(m.obj, m.obj.position, shadows);
        }
      }
      render();
    } finally {
      for (const rig of this.hidden) {
        rig.outOfFrame = false;
        rig.visible = true;
      }
      this.hidden.length = 0;
    }
  }
}
