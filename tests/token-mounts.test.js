import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { HUNTER_LEVEL_MAX, MOUNTS, MOUNT_ORDER, isMountKind, mountBlock, mountProduct, normalizeMounts, productMount, rideLevelBlock } from '../src/data/mounts.js';
import { CREST, CREST_KINDS, CREST_LOOKS, GLOW, crestGeometry } from '../src/world/horseCrests.js';
import { HORSE_KINDS, horseKind, horseReady } from '../src/world/horseModels.js';
import { Progress } from '../src/systems/progress.js';
import { captureAct, cleanAct } from '../src/net/hunterAct.js';
import { SPEED_MAX } from '../server/protocol.js';
import { blankState, sanitizeState } from '../server/persistence/schema.js';
import { productLabel } from '../supabase/functions/_shared/subscriptions.js';

/**
 * The token warhorses: Dash, Solana, Klever and Cronos. Each is the Alpha Warhorse's equal (size, level, pace,
 * price) in its token's colours, with the token's logo on a medallion at the centre of the chestplate.
 */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const TOKENS = ['dash', 'solana', 'klever', 'cronos'];

test('the stable sells four token warhorses after the bay and the alpha, on the alpha\'s terms', () => {
  assert.deepEqual(MOUNT_ORDER, ['horse', 'alpha', ...TOKENS]);
  assert.deepEqual(Object.keys(MOUNTS), MOUNT_ORDER, 'every mount is listed once');
  for (const id of TOKENS) {
    const m = MOUNTS[id];
    assert.equal(m.id, id);
    assert.ok(isMountKind(id));
    assert.equal(m.level, HUNTER_LEVEL_MAX, `${id} is an alpha-level mount`);
    assert.equal(m.level, MOUNTS.alpha.level);
    assert.equal(m.speed, MOUNTS.alpha.speed, `${id} runs at the alpha's pace`);
    assert.ok(m.speed < SPEED_MAX, `${id} stays under World 1's movement limit`);
    assert.equal(m.gold, MOUNTS.alpha.gold);
    assert.equal(m.usd, MOUNTS.alpha.usd);
    assert.match(m.name, /Alpha Warhorse$/);
    assert.ok(m.blurb.length > 40);
    assert.ok(existsSync(new URL(`../public/${m.logo}`, import.meta.url)), `${id}'s token logo file is in public/`);
  }
  assert.deepEqual(TOKENS.map((id) => MOUNTS[id].token), ['DASH', 'SOL', 'KLV', 'CRO']);
  for (const id of TOKENS) {
    assert.equal(MOUNTS[id].sparks.length, 3, `${id} strikes motes of three colours at a gallop`);
    for (const c of MOUNTS[id].sparks) assert.ok(Number.isInteger(c) && c >= 0 && c <= 0xffffff);
  }
  assert.equal(MOUNTS.horse.sparks, undefined);
  assert.equal(MOUNTS.alpha.sparks, undefined, 'the alpha is as it was');
  assert.equal(new Set(TOKENS.map((id) => MOUNTS[id].name)).size, 4);
});

test('a token warhorse is bought, kept and ridden like any other mount', () => {
  assert.equal(mountBlock('solana', { level: HUNTER_LEVEL_MAX - 1, gold: 1e9 }), `Requires level ${HUNTER_LEVEL_MAX}.`);
  assert.equal(mountBlock('solana', { level: HUNTER_LEVEL_MAX, gold: 199999 }), 'Costs 200,000 gold.');
  assert.equal(mountBlock('solana', { level: HUNTER_LEVEL_MAX, gold: 200000 }), null);
  assert.equal(mountBlock('klever', { level: HUNTER_LEVEL_MAX, gold: 0, crypto: true }), null, 'paid in crypto the purse does not matter');
  assert.equal(rideLevelBlock('dash', HUNTER_LEVEL_MAX - 1), `You need level ${HUNTER_LEVEL_MAX} to ride the Dash Alpha Warhorse.`);
  assert.equal(rideLevelBlock('dash', HUNTER_LEVEL_MAX), '');
  for (const id of TOKENS) {
    assert.equal(mountProduct(id), `mount_${id}`);
    assert.equal(productMount(`mount_${id}`), id);
  }
  // Saves keep them in the stable's order, and drop what the game does not know.
  assert.deepEqual(normalizeMounts({ owned: ['cronos', 'dash', 'unicorn', 'horse'], active: 'dash' }), { owned: ['horse', 'dash', 'cronos'], active: 'dash' });
  const kept = sanitizeState({ ...blankState('Ann'), mounts: { owned: ['alpha', 'klever', 'solana'], active: 'klever' } });
  assert.deepEqual(kept.mounts, { owned: ['alpha', 'solana', 'klever'], active: 'klever' }, 'World 1 keeps a token warhorse in the hunter\'s record');

  const p = new Progress(null);
  p.data.gold = 500000;
  Object.defineProperty(p, 'hunterLevel', { get: () => HUNTER_LEVEL_MAX });
  assert.equal(p.buyMount('cronos'), true);
  assert.equal(p.gold, 300000);
  assert.deepEqual(p.mounts, { owned: ['cronos'], active: 'cronos' });
  assert.equal(p.buyMount('cronos'), false, 'already owned');
  assert.equal(p.claimMounts(['dash', 'solana'], 'solana'), true, 'a mount paid for in crypto arrives on every hunter of the account');
  assert.deepEqual(p.mounts, { owned: ['dash', 'solana', 'cronos'], active: 'solana' });
  assert.equal(p.setActiveMount('dash'), true);
  assert.equal(p.activeMount, 'dash');
});

test('every other hunter is told which token warhorse a rider is on', () => {
  for (const id of TOKENS) {
    const act = captureAct({ state: 'idle', stateT: 0, stateDur: 0, combo: 0, heldKind: null, mountKind: id });
    assert.equal(act.mt, id);
    assert.equal(cleanAct({ s: 'idle', mt: id }).mt, id, `World 1 passes ${id} on to the others`);
  }
  assert.equal(cleanAct({ s: 'idle', mt: 'bitcoin' }).mt, undefined);
});

test('every mount has its own horse, and only the token warhorses carry a medallion', () => {
  assert.deepEqual([...HORSE_KINDS].sort(), [...MOUNT_ORDER].sort(), 'no mount falls back to the riding horse\'s model');
  assert.deepEqual(CREST_KINDS, TOKENS);
  for (const id of TOKENS) {
    assert.ok(CREST_LOOKS[id].C && CREST_LOOKS[id].T, `${id} has a coat and a tack palette`);
    for (const key of ['steel', 'steelHi', 'steelDeep', 'trim', 'trim2', 'cloth', 'leather', 'brass', 'brassHi']) assert.equal(typeof CREST_LOOKS[id].T[key], 'number', `${id} tack ${key}`);
    for (const key of ['coat', 'coatHi', 'coatLo', 'coatDeep', 'mane', 'maneHi', 'iris', 'hoof']) assert.equal(typeof CREST_LOOKS[id].C[key], 'number', `${id} coat ${key}`);
  }
  const alpha = horseKind('alpha');
  assert.equal(alpha.crest, undefined, 'the alpha is unchanged: no medallion');
  assert.ok(horseReady('alpha') && !horseReady('dash'));
});

test('each token warhorse is sculpted with its logo at the centre of the chestplate', () => {
  const alpha = horseKind('alpha');
  const seen = new Set();
  for (const id of TOKENS) {
    const k = horseKind(id);
    assert.ok(horseReady(id));
    assert.ok(k.crest, `${id} carries a medallion`);
    const [x, y, z] = k.crest.at;
    assert.equal(Math.abs(x), 0, 'on the centre line');
    // Body space (the body's pivot is at 118 cm): the chestplate runs from about 94 to 140 cm.
    assert.ok(y > -0.2 && y < 0.05, `${id}: at chest height (${y})`);
    assert.ok(z > 0.82 && z < 1.0, `${id}: on the front of the chest (${z})`);
    assert.ok(k.crest.solid, 'the logo has a lit-by-the-sun face');
    assert.ok(k.crest.tris > 500 && k.crest.tris < 8000, `${id}: logo triangles ${k.crest.tris}`);
    assert.ok(k.tris > alpha.tris, 'more armour than the alpha');
    assert.ok(k.tris < alpha.tris * 1.2, `${id}: ${k.tris} triangles stays near the alpha's ${alpha.tris}`);
    assert.ok(k.geos.body.glow, `${id}: some of the harness is lit at night`);
    assert.ok(k.geos.head.solid && k.geos.lowFL.solid && k.geos.lowBR.solid);
    // The second logo lies on top of the croup, behind the saddle, where a camera behind the rider sees it.
    const croup = k.crest.croup;
    assert.ok(croup, `${id} carries a logo on the croup`);
    assert.equal(Math.abs(croup.at[0]), 0);
    assert.ok(croup.at[1] > 0.25 && croup.at[1] < 0.5, `${id}: on top of the quarters (${croup.at[1]})`);
    assert.ok(croup.at[2] < -0.3 && croup.at[2] > -0.7, `${id}: behind the saddle, ahead of the tail (${croup.at[2]})`);
    assert.ok(croup.scale > 0.6 && croup.scale < 1);
    const tri = (g) => (g?.solid ? g.solid.index.count / 3 : 0) + (g?.glow ? g.glow.index.count / 3 : 0);
    assert.ok(tri(k.geos.neck) > tri(alpha.geos.neck) + 400, `${id}: blades down the crinet`);
    assert.ok(k.geos.neck.glow && k.geos.head.glow && k.geos.footFL.glow, `${id}: lit blade edges, horn and shoes`);
    seen.add(k.tris);
  }
  assert.equal(seen.size, 4, 'four different horses');
  assert.equal(horseKind('dash'), horseKind('dash'), 'built once and shared');
  assert.equal(horseKind('unicorn'), horseKind('horse'), 'an unknown kind is the riding horse');
});

test('the looks carry the horn, the blades, the shoes and the plume, and a gallop strikes the token\'s colours', () => {
  for (const id of TOKENS) {
    const { C, T } = CREST_LOOKS[id];
    assert.equal(typeof T.horn, 'function');
    assert.ok(T.horn(1) & GLOW, `${id}: the horn's tip is lit`);
    assert.ok(T.fin & GLOW && T.shoe & GLOW);
    assert.equal(typeof T.plume, 'function');
    assert.equal(typeof T.motif, 'function');
    assert.equal(C.forelock, false, 'the horn and plume stand where the forelock would');
    assert.ok(C.iris & GLOW, `${id}: the eyes are lit`);
  }
  const model = src('../src/world/horseModels.js');
  assert.match(model, /new THREE\.Matrix4\(\)\.makeBasis\(new THREE\.Vector3\(-1, 0, 0\), new THREE\.Vector3\(0, 0, 1\), new THREE\.Vector3\(0, 1, 0\)\)/, 'the croup logo faces up with its top toward the head');
  assert.match(model, /if \(look\.crest\) medallion\(R, T\);\n\}/, 'the medallions go on after the plates, or the crupper covers the croup one');
  const player = src('../src/entities/player.js');
  assert.match(player, /const sparks = MOUNTS\[this\.mountKind\]\?\.sparks;/);
  assert.match(player, /if \(sparks && this\.speed > 9\) \{/);
  assert.match(player, /g\.fx\.dust\([^;]*sparks\[this\.hoofN\]\);/, 'FX.dust draws the same motes on every screen');
});

test('the medallion is a round logo, one voxel per cell, the right way round', () => {
  assert.equal(GLOW, 0x1000000, 'the painter flag sits above the colour');
  assert.ok(CREST.r * 2 < 30 && CREST.r * 2 > 20, 'about a quarter metre across');
  for (const id of TOKENS) {
    const g = crestGeometry(id);
    assert.equal(g, crestGeometry(id), 'built once');
    assert.ok(g.solid || g.glow);
    const geo = g.solid || g.glow;
    geo.computeBoundingBox();
    const b = geo.boundingBox;
    const half = CREST.r * 0.01;
    assert.ok(Math.abs(b.min.x + half) < 0.004 && Math.abs(b.max.x - half) < 0.004, `${id}: centred across (${b.min.x}..${b.max.x})`);
    assert.ok(Math.abs(b.min.y + half) < 0.004 && Math.abs(b.max.y - half) < 0.004, `${id}: centred up and down`);
    assert.ok(b.max.z - b.min.z < 0.02, 'a thin face');
  }
  assert.equal(crestGeometry('alpha'), null);
  const code = src('../src/world/horseCrests.js');
  // The Dash mark opens to the left: its top stroke sits right of centre in the first rows that hold it.
  const dash = code.slice(code.indexOf('  dash: {\n    pal:'), code.indexOf('  solana: {\n    pal:'));
  const rows = [...dash.matchAll(/'([a-z.]{32})'/g)].map((m) => m[1]);
  assert.equal(rows.length, 32);
  const top = rows[7];
  assert.ok(top.indexOf('a') > 8 && top.lastIndexOf('a') > 20, 'the D\'s top stroke runs to the right');
  assert.match(code, /M\.set\(c, n - 1 - r, 1, col, lit\);/, 'columns are not mirrored: +x is the viewer\'s right from in front');
});

test('the payment side sells the four token warhorses at $15 and keeps what was there', () => {
  const fn = src('../supabase/functions/membership/index.ts');
  for (const id of TOKENS) assert.match(fn, new RegExp(`"mount_${id}":\\{days:0,usd:15\\}`));
  assert.match(fn, /"mount_horse":\{days:0,usd:5\},"mount_alpha":\{days:0,usd:15\}/);
  // The file's version prefix is the time the migration was applied to the live project, so it is found by name.
  const files = readdirSync(new URL('../supabase/migrations/', import.meta.url)).filter((n) => /^\d{14}_token_warhorses\.sql$/.test(n));
  assert.equal(files.length, 1, 'one token_warhorses migration');
  assert.ok(files[0] > '20261213024508_mount_purchases.sql', 'it runs after the migration it builds on');
  const sql = src(`../supabase/migrations/${files[0]}`);
  const products = "'gatepass','slot','mount_horse','mount_alpha','mount_dash','mount_solana','mount_klever','mount_cronos'";
  assert.equal(sql.split(`check (product in (${products}))`).length, 3, 'quotes and payments both take the new products');
  assert.match(sql, /product in \('mount_alpha','mount_dash','mount_solana','mount_klever','mount_cronos'\)\s+and duration_days = 0 and usd_amount = 15\.00/);
  assert.match(sql, /product = 'mount_horse' and duration_days = 0 and usd_amount = 5\.00/);
  assert.match(sql, /usd_amount in \(3\.00, 5\.00\)/, 'slot quotes keep their prices');
  assert.match(sql, /check \(mount in \('horse','alpha','dash','solana','klever','cronos'\)\)/);
  assert.match(sql, /elsif q\.product in \('mount_horse','mount_alpha','mount_dash','mount_solana','mount_klever','mount_cronos'\) then/);
  assert.match(sql, /values \(p_user_id, substr\(q\.product, 7\), p_tx_hash\)/);
  assert.match(sql, /on conflict \(user_id, mount\) do nothing/);
  assert.match(sql, /v_reward := floor\(v_quoted \* 5 \/ 100\)/, 'the referrer gets the same 5%');
  assert.match(sql, /revoke all on function public\.activate_membership_payment\(uuid, uuid, text, text, text, text, numeric\) from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.account_mounts_for\(uuid\) to service_role/);
  assert.doesNotMatch(sql, /drop table|delete from|truncate|update public\.account_mounts/i, 'nothing existing is removed or rewritten');
  // The activation function is the mount_purchases one with the longer product list, and nothing else.
  const before = src('../supabase/migrations/20261213024508_mount_purchases.sql');
  const body = (text) => text.slice(text.indexOf('create or replace function public.activate_membership_payment('));
  assert.equal(body(sql), body(before).replace("('mount_horse','mount_alpha')", "('mount_horse','mount_alpha','mount_dash','mount_solana','mount_klever','mount_cronos')"));
  for (const id of TOKENS) assert.equal(productLabel(`mount_${id}`, 0), `Mount · ${MOUNTS[id].name}`);
});

test('the stable panel shows each token warhorse with its logo and draws new portraits without a freeze', () => {
  const ui = src('../src/ui/ridingStable.js');
  assert.match(ui, /for \(const id of MOUNT_ORDER\)/, 'every mount gets a card');
  assert.match(ui, /if \(m\.token\) \{/);
  assert.match(ui, /tokenLogoSrc\(TOKEN_CHAIN\[m\.token\]\)/);
  assert.match(ui, /const TOKEN_CHAIN = \{ DASH: 'dash', SOL: 'sol', KLV: 'klv', CRO: 'cro' \};/);
  assert.match(ui, /if \(portraits\.has\(`\$\{kind\}:\$\{w\}x\$\{h\}`\) \|\| horseReady\(kind\)\) \{/, 'a horse already built is drawn at once');
  assert.match(ui, /whenIdle\(nextPortrait\)/, 'a horse not built yet waits for an idle moment');
  const css = src('../src/style.css');
  for (const id of TOKENS) assert.match(css, new RegExp(`\\.rs-horse\\.rs-kind-${id}\\{`));
  assert.match(css, /\.rs-badge\.rs-token\{/);
});
