/**
 * The landing tour's glow: the brightest things on screen (the Gate, spell effects, torches, fireworks) bleed a
 * little light, as a camera would see them. Only the tour draws through this; the game itself renders directly.
 * Loaded on demand, and never on phones or tablets (its full-screen buffers can cost them the WebGL context) or
 * the low quality tier.
 *
 * The bloom spreads every pixel over its blur levels, so one invalid pixel (NaN or infinity from a shader) became a
 * black square that flashed on screen. CLEAN_SHADER replaces such pixels and caps very bright ones before the
 * bloom sees them, whatever shader made them.
 */
import { Vector2 } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/** Brightest value a pixel may carry into the bloom; far above anything the tour draws on purpose. */
export const GLOW_MAX = 32.0;

export const CLEAN_SHADER = {
  name: 'MgCleanShader',
  uniforms: { tDiffuse: { value: null } },
  vertexShader: `varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      // NaN fails every comparison, and infinity fails the upper one: either way the pixel goes black alone.
      bool ok = c.r >= 0.0 && c.g >= 0.0 && c.b >= 0.0 && c.a >= 0.0
        && c.r <= 65000.0 && c.g <= 65000.0 && c.b <= 65000.0 && c.a <= 65000.0;
      gl_FragColor = ok ? min(c, vec4(${GLOW_MAX.toFixed(1)})) : vec4(0.0, 0.0, 0.0, 1.0);
    }`,
};

export function createTourPost(game) {
  const renderer = game.renderer;
  const size = renderer.getSize(new Vector2());
  const composer = new EffectComposer(renderer);
  composer.renderTarget1.samples = 4;
  composer.renderTarget2.samples = 4;
  composer.addPass(new RenderPass(game.scene, game.camera));
  composer.addPass(new ShaderPass(CLEAN_SHADER));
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
