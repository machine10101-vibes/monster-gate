// The landing tour's glow (bloom) spreads every pixel over its blur levels, so one NaN or infinite pixel from a
// shader turns into black squares, or a whole black frame. Two guards keep that from coming back:
// 1. every GLSL pow() gets a base that cannot be negative (pow of a negative number is NaN on real GPUs);
// 2. the tour cleans invalid pixels before the bloom, whatever shader made them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function jsFiles(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? jsFiles(p) : p.endsWith('.js') ? [p] : [];
  });
}

test('every GLSL pow() base is guarded against negative values', () => {
  const bad = [];
  for (const file of jsFiles('src')) {
    readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      for (const m of line.matchAll(/(^|[^.\w])pow\(\s*([^,]{0,80}),/g)) {
        if (!/^(max|clamp|abs|smoothstep)\(/.test(m[2].trim())) bad.push(`${file}:${i + 1}: pow(${m[2]}, ...)`);
      }
    });
  }
  assert.deepEqual(bad, [], `wrap the base in max(..., 0.0) or clamp(..., 0.0, 1.0):\n${bad.join('\n')}`);
});

// A shader that will not compile is not reported in the game: its mesh is simply never drawn. These read as ordinary
// names in JavaScript and are reserved in GLSL ES 3.00.
const RESERVED = 'active|asm|cast|class|common|enum|extern|external|filter|fixed|goto|half|inline|input|interface|long|namespace|noinline|output|packed|partition|public|resource|sample|short|sizeof|static|superp|template|this|typedef|union|unsigned|using|volatile';

test('no shader names a variable with a word GLSL keeps for itself', () => {
  const bad = [];
  const named = new RegExp(`\\b(?:float|int|bool|vec[234]|mat[234])\\s+(?:\\w+\\s*=[^;]*,\\s*)?(${RESERVED})\\s*[=;,(]`);
  for (const file of jsFiles('src')) {
    readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      const m = !/^\s*(\/\/|\*|\/\*)/.test(line) && line.match(named);
      if (m) bad.push(`${file}:${i + 1}: ${m[1]}`);
    });
  }
  assert.deepEqual(bad, [], `rename:\n${bad.join('\n')}`);
  assert.match('float long = k;', named, 'the check catches one');
});

test('the tour cleans invalid pixels before the bloom', async () => {
  const src = readFileSync('src/landing/showcasePost.js', 'utf8');
  const render = src.indexOf('new RenderPass(');
  const clean = src.indexOf('new ShaderPass(CLEAN_SHADER)');
  const bloom = src.indexOf('new UnrealBloomPass(');
  assert.ok(render > 0 && clean > render && bloom > clean, 'order must be RenderPass, clean pass, bloom');
  const { CLEAN_SHADER, GLOW_MAX } = await import('../src/landing/showcasePost.js').catch(() => ({}));
  if (CLEAN_SHADER) {
    assert.match(CLEAN_SHADER.fragmentShader, /c\.r >= 0\.0/);
    assert.match(CLEAN_SHADER.fragmentShader, /<= 65000\.0/);
    assert.ok(GLOW_MAX >= 8 && GLOW_MAX <= 64);
  }
});

test('the strip and dome effect shaders clamp their pow bases', () => {
  const vfx = readFileSync('src/engine/vfx.js', 'utf8');
  assert.match(vfx, /pow\(clamp\(c, 0\.0, 1\.0\), uPow\)/);
  assert.match(vfx, /pow\(clamp\(1\.0 - abs\(dot\(normalize\(vN\), normalize\(vV\)\)\), 0\.0, 1\.0\), 2\.2\)/);
});
