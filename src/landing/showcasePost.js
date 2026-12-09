/**
 * The landing tour's glow: the brightest things on screen (the Gate, spell effects, torches, fireworks) bleed a
 * little light, as a camera would see them. Only the tour draws through this; the game itself renders directly.
 * Loaded on demand. On the landing page's frame it runs on every device; in the game's own page, not on phones
 * or the low quality tier.
 */
import { Vector2 } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export function createTourPost(game) {
  const renderer = game.renderer;
  const size = renderer.getSize(new Vector2());
  const composer = new EffectComposer(renderer);
  composer.renderTarget1.samples = 4;
  composer.renderTarget2.samples = 4;
  composer.addPass(new RenderPass(game.scene, game.camera));
  const bloom = new UnrealBloomPass(new Vector2(size.x / 2, size.y / 2), 0.32, 0.55, 0.86);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let w = 0;
  let h = 0;
  let pr = 0;
  let broken = false;
  return {
    render() {
      if (broken) {
        renderer.render(game.scene, game.camera);
        return;
      }
      try {
        renderer.getSize(size);
        const r = renderer.getPixelRatio();
        if (size.x !== w || size.y !== h || r !== pr) {
          w = size.x;
          h = size.y;
          pr = r;
          composer.setPixelRatio(r);
          composer.setSize(w, h);
        }
        composer.render();
      } catch (err) {
        // A device that cannot run the pass keeps the plain picture.
        broken = true;
        console.warn('MG showcase glow off', err);
        renderer.render(game.scene, game.camera);
      }
    },
    dispose() {
      try {
        bloom.dispose?.();
        composer.dispose?.();
      } catch { /* already released */ }
    },
  };
}
