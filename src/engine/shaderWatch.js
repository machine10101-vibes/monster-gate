/**
 * Shaders: made ahead, kept, and checked without waiting.
 *
 * The graphics card makes the program for a kind of surface or effect the first time one is drawn, and the picture
 * stands still until it is done. `prepare` has them made while a loading page is up; `keep` stops three.js from
 * throwing a program away when the last effect that used it ends, which made the next one stutter all over again.
 */

/**
 * Record whether each shader compiled and each program linked. Asking the card makes everything wait for its answer,
 * so nothing is asked until somebody reads `errors` or `status` (tools/shader-compile-test.mjs). A program that fails
 * is reported at once all the same, by three.js (renderer.debug.onShaderError).
 */
export function watchShaders(gl) {
  const errors = [];
  const status = [];
  let unasked = [];
  const ask = () => {
    const list = unasked;
    unasked = [];
    for (const { program, shaders } of list) {
      // Thrown away since: three.js had its answer when it was first drawn with.
      if (!gl.isProgram(program)) continue;
      const linked = !!gl.getProgramParameter(program, gl.LINK_STATUS);
      for (const shader of shaders) {
        // three.js drops a shader once its program is linked, and a linked program's shaders did compile.
        const ok = linked || (gl.isShader(shader) && !!gl.getShaderParameter(shader, gl.COMPILE_STATUS));
        status.push({ kind: 'compile', ok });
        if (!ok) errors.push({ kind: 'compile', log: gl.isShader(shader) ? gl.getShaderInfoLog(shader) : '' });
      }
      status.push({ kind: 'link', ok: linked });
      if (!linked) errors.push({ kind: 'link', log: gl.getProgramInfoLog(program) });
    }
  };
  try {
    const parts = new WeakMap();
    const attach = gl.attachShader.bind(gl);
    const link = gl.linkProgram.bind(gl);
    gl.attachShader = (program, shader) => {
      attach(program, shader);
      if (!parts.has(program)) parts.set(program, []);
      parts.get(program).push(shader);
    };
    gl.linkProgram = (program) => {
      link(program);
      unasked.push({ program, shaders: parts.get(program) || [] });
    };
  } catch { /* some browsers do not let the card's functions be wrapped: the game goes on unwatched */ }
  return {
    /** One more thing that went wrong. */
    report: (error) => errors.push(error),
    get errors() {
      ask();
      return errors;
    },
    get status() {
      ask();
      return status;
    },
  };
}

const kept = new WeakSet();

/** Hold on to every program made so far, so the next effect of its kind finds it ready. */
export function keep(renderer) {
  for (const program of renderer.info.programs || []) {
    if (kept.has(program)) continue;
    kept.add(program);
    program.usedTimes++;
  }
}

/** Longest a loading page waits for the card, in ms; whatever is not ready then is made when it is first drawn. */
export const PATIENCE = 8000;

const IDS = new WeakMap();
let nextId = 1;
const idOf = (thing) => {
  if (!IDS.has(thing)) IDS.set(thing, nextId++);
  return IDS.get(thing);
};

/** One object of every kind under `roots`: thousands share a material and draw with the same program. */
export function kinds(roots) {
  const found = new Map();
  for (const root of roots) root?.traverse((o) => {
    if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return;
    const at = o.geometry?.attributes || {};
    const how = [o.type, !!o.isInstancedMesh, !!o.instanceColor, o.receiveShadow, Object.keys(at).map((k) => k + at[k].itemSize), Object.keys(o.geometry?.morphAttributes || {})].join();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      const key = `${idOf(m)}|${how}`;
      if (!found.has(key)) found.set(key, o);
    }
  });
  return [...new Set(found.values())];
}

const spares = new Map();

/**
 * three.js numbers a shader's source when a material brings it, and forgets it with the last such material: the next
 * effect of that kind gets a new number and finds none of the programs `keep` holds. So one spare material of every
 * source is made ready with the rest and never thrown away.
 */
function withSpare(o) {
  if (!o.material.isShaderMaterial) return [o];
  const source = `${o.material.vertexShader}\n${o.material.fragmentShader}`;
  if (spares.has(source)) return [o];
  const material = o.material.clone();
  spares.set(source, material);
  return [Object.create(o, { material: { value: material } }), o];
}

/** Make the programs for everything under `roots`, shown or not, in the light of `scene`. Resolves when they are ready. */
export async function prepare(renderer, roots, camera, scene, patience = PATIENCE) {
  let timer = 0;
  try {
    const some = kinds(roots).flatMap(withSpare);
    // three.js only walks what it is given.
    const ready = renderer.compileAsync({ traverse: (fn) => some.forEach(fn), traverseVisible() {} }, camera, scene);
    keep(renderer);
    await Promise.race([ready, new Promise((r) => { timer = setTimeout(r, patience); })]);
  } catch (err) {
    // It is only a head start: the game draws as it did without it.
    console.warn('shaders were not made ahead', err);
  } finally {
    clearTimeout(timer);
  }
}
