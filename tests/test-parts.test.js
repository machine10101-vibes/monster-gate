import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
/** The files the suite is made of, as `npm test` names them. */
const SUITE = JSON.parse(read('package.json')).scripts.test.replace(/^node --test /, '');

// A part that is asked for but never started would leave its tests out without a word.
for (const [file, gate] of [['verify-pr.yml', 'test-and-build'], ['verify-world1.yml', 'verify']]) {
  test(`${file} runs the whole suite, each part once, and ${gate} passes only if all of them did`, () => {
    const flow = read('.github/workflows/' + file);
    const parts = JSON.parse(flow.match(/^ {8}part: (\[.*\])$/m)[1]);
    assert.deepEqual(parts, parts.map((_, k) => k + 1), 'the parts are numbered from 1');
    const runs = flow.match(/node --test .*/g).filter((line) => line.includes('tests/'));
    // Node reads its options only before the file names: after them the split is ignored, and every part runs everything.
    assert.deepEqual(runs.filter((line) => !line.includes('`')), ['node --test --test-shard=${{ matrix.part }}/' + parts.length + ' ' + SUITE]);
    assert.ok(flow.includes(`of ${parts.length})`), 'the name says how many there are');
    const last = flow.slice(flow.indexOf(`\n  ${gate}:\n`));
    assert.match(last, /^\n.*\n {4}needs: tests\n/);
    assert.match(last, /\n {4}if: \$\{\{ !cancelled\(\) \}\}\n/, 'a skipped check would count as passed');
    assert.match(last, /run: test "\$\{\{ needs\.tests\.result \}\}" = success\n/);
  });
}
