import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { HUNTER_LEVEL_MAX, MOUNTS, MOUNT_ORDER, TOKEN_SUPPLY, isLimitedMount, isMountKind, mountBlock, mountProduct, normalizeMounts, productMount, rideLevelBlock } from '../src/data/mounts.js';
import { CREST, CREST_KINDS, CREST_LOOKS, GLOW, crestGeometry } from '../src/world/horseCrests.js';
import { HORSE_KINDS, horseKind, horseReady } from '../src/world/horseModels.js';
import { GIVE } from '../src/world/horseForm.js';
import { strikeLight } from '../src/world/horseLights.js';
import { Progress } from '../src/systems/progress.js';
import { captureAct, cleanAct } from '../src/net/hunterAct.js';
import { SPEED_MAX } from '../server/protocol.js';
import { blankState, sanitizeState } from '../server/persistence/schema.js';
import { productLabel } from '../supabase/functions/_shared/subscriptions.js';

/**
 * The token warhorses: Dash, Solana, Klever and Cronos. Each is the Alpha Warhorse's equal (size, level, pace) in
 * its token's colours, with the token's logo on a medallion at the centre of the chestplate. They are a limited run:
 * 100 of each, $10 apiece, sold only for the token the horse is named for, never for gold.
 */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const TOKENS = ['dash', 'solana', 'klever', 'cronos'];

test('the stable sells four token warhorses after the bay and the alpha: 100 of each, $10, in its own token only', () => {
  assert.deepEqual(MOUNT_ORDER, ['horse', 'alpha', ...TOKENS, 'battleraptor', 'battlebeetle']);
  assert.deepEqual(Object.keys(MOUNTS), MOUNT_ORDER, 'every mount is listed once');
  for (const id of TOKENS) {
    const m = MOUNTS[id];
    assert.equal(m.id, id);
    assert.ok(isMountKind(id));
    assert.equal(m.level, HUNTER_LEVEL_MAX, `${id} is an alpha-level mount`);
    assert.equal(m.level, MOUNTS.alpha.level);
    assert.equal(m.speed, MOUNTS.alpha.speed, `${id} runs at the alpha's pace`);
    assert.ok(m.speed < SPEED_MAX, `${id} stays under World 1's movement limit`);
    assert.equal(m.gold, null, `${id} is not sold for gold`);
    assert.equal(m.usd, 10, `${id} costs $10`);
    assert.equal(m.supply, 100, `${id} is a run of 100`);
    assert.ok(isLimitedMount(id));
    assert.match(m.name, /Alpha Warhorse$/);
    assert.ok(m.blurb.length > 40);
    assert.ok(existsSync(new URL(`../public/${m.logo}`, import.meta.url)), `${id}'s token logo file is in public/`);
  }
  assert.deepEqual(TOKENS.map((id) => MOUNTS[id].token), ['DASH', 'SOL', 'KLV', 'CRO']);
  assert.deepEqual(TOKENS.map((id) => MOUNTS[id].chain), ['dash', 'sol', 'klv', 'cro'], 'each is paid in the token it is named for');
  assert.equal(TOKEN_SUPPLY, 100);
  assert.ok(!isLimitedMount('horse') && !isLimitedMount('alpha') && !isLimitedMount('unicorn'));
  assert.deepEqual([MOUNTS.horse.gold, MOUNTS.horse.usd, MOUNTS.alpha.gold, MOUNTS.alpha.usd], [50000, 5, 200000, 15], 'the bay and the alpha keep their prices');
  for (const id of TOKENS) {
    assert.equal(MOUNTS[id].sparks.length, 3, `${id} strikes motes of three colours at a gallop`);
    for (const c of MOUNTS[id].sparks) assert.ok(Number.isInteger(c) && c >= 0 && c <= 0xffffff);
  }
  assert.equal(MOUNTS.horse.sparks, undefined);
  assert.equal(MOUNTS.alpha.sparks, undefined, 'the alpha is as it was');
  assert.equal(new Set(TOKENS.map((id) => MOUNTS[id].name)).size, 4);
});

test('a token warhorse is bought only in its token, kept and ridden like any other mount', () => {
  assert.equal(mountBlock('solana', { level: HUNTER_LEVEL_MAX - 1, gold: 1e9, crypto: true }), `Requires level ${HUNTER_LEVEL_MAX}.`);
  assert.equal(mountBlock('solana', { level: HUNTER_LEVEL_MAX, gold: 1e9 }), 'Sold only for SOL.', 'no amount of gold buys one');
  assert.equal(mountBlock('cronos', { level: HUNTER_LEVEL_MAX, gold: 1e9 }), 'Sold only for CRO.');
  assert.equal(mountBlock('klever', { level: HUNTER_LEVEL_MAX, gold: 0, crypto: true }), null, 'paid in its token the purse does not matter');
  assert.equal(mountBlock('klever', { level: HUNTER_LEVEL_MAX, crypto: true, left: 3 }), null);
  assert.equal(mountBlock('klever', { level: HUNTER_LEVEL_MAX, crypto: true, left: 0 }), 'Sold out.', 'none left: the stable says so');
  assert.equal(mountBlock('klever', { level: HUNTER_LEVEL_MAX, crypto: true, left: undefined }), null, 'a count not yet known does not block (the server decides)');
  assert.equal(mountBlock('klever', { level: 1, crypto: true, left: 0, owned: ['klever'] }), 'Already yours.');
  assert.equal(mountBlock('alpha', { level: HUNTER_LEVEL_MAX, gold: 0, crypto: true, left: 0 }), null, 'the alpha is not a limited run');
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
  assert.equal(p.buyMount('cronos'), false, 'gold does not buy a token warhorse');
  assert.equal(p.gold, 500000, 'and none is spent trying');
  assert.equal(p.buyMountBlock('cronos'), 'Sold only for CRO.');
  assert.equal(p.buyMountBlock('cronos', { crypto: true }), null);
  assert.equal(p.buyMountBlock('cronos', { crypto: true, left: 0 }), 'Sold out.');
  assert.equal(p.claimMounts(['dash', 'solana', 'cronos'], 'solana'), true, 'a mount paid for in its token arrives on every hunter of the account');
  assert.deepEqual(p.mounts, { owned: ['dash', 'solana', 'cronos'], active: 'solana' });
  assert.equal(p.buyMountBlock('cronos', { crypto: true }), 'Already yours.');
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
    // It goes with the croup, whose joint is at the loins.
    const [up, back] = [croup.at[1] + GIVE[1] / 100, croup.at[2] + GIVE[2] / 100];
    assert.ok(up > 1.43 && up < 1.68, `${id}: on top of the quarters (${up})`);
    assert.ok(back < -0.38 && back > -0.78, `${id}: behind the saddle, ahead of the tail (${back})`);
    assert.ok(croup.scale > 0.6 && croup.scale < 1);
    const tri = (g) => (g?.solid ? g.solid.index.count / 3 : 0) + (g?.glow ? g.glow.index.count / 3 : 0);
    // A ridge down the crinet, or, on the Solana horse, whose mane is loose over it, a crown on the poll.
    const [part, more] = id === 'solana' ? ['head', 'rays'] : ['neck', 'blades'];
    assert.ok(tri(k.geos[part]) > tri(alpha.geos[part]) + 400, `${id}: ${more}`);
    assert.ok(k.geos.neck.glow && k.geos.head.glow && k.geos.hoofFL.glow, `${id}: lit blade edges, horn and shoes`);
    seen.add(k.tris);
  }
  assert.equal(seen.size, 4, 'four different horses');
  assert.equal(horseKind('dash'), horseKind('dash'), 'built once and shared');
  assert.equal(horseKind('unicorn'), horseKind('horse'), 'an unknown kind is the riding horse');
});

test('every triangle of every mount joins points of its own part, all of them used', () => {
  // Two pieces drawn as one mesh can pass 65,535 points, more than a sixteen-bit index counts to.
  for (const id of HORSE_KINDS) {
    for (const [joint, part] of Object.entries(horseKind(id).geos)) {
      for (const g of [part.solid, part.glow]) {
        if (!g) continue;
        const [index, count] = [g.getIndex(), g.getAttribute('position').count];
        const used = new Uint8Array(count);
        for (let n = 0; n < index.count; n++) used[index.getX(n)] = 1;
        assert.equal(used.reduce((sum, u) => sum + u, 0), count, `${id} ${joint}`);
      }
    }
  }
});

test('a horse built while the browser is idle comes a piece at a time, and whoever needs it sooner finishes it', async () => {
  // Under node there is no idle callback: a timer stands in for it.
  const M = await import('../src/world/horseModels.js?warm');
  let done = 0;
  M.warmHorse('horse', () => done++);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(M.horseReady('horse'), false, 'one piece is not a horse');
  const k = M.horseKind('horse');
  assert.ok(M.horseReady('horse') && k.geos.body.solid && k.geos.tail3.solid);
  assert.equal(k.tris, horseKind('horse').tris, 'the same horse either way');
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(done, 1, 'and whoever was waiting is told once');

  // A device that is never idle: every piece waits out its limit, and only the first may wait long.
  const limits = [];
  globalThis.requestIdleCallback = (fn, { timeout }) => { limits.push(timeout); setTimeout(fn, 0); };
  try {
    await new Promise((r) => M.warmHorse('alpha', r, 4000));
  } finally {
    delete globalThis.requestIdleCallback;
  }
  assert.ok(M.horseReady('alpha'));
  assert.equal(limits[0], 4000);
  assert.ok(limits.length > 10 && limits.slice(1).reduce((a, b) => a + b, 0) <= 2000, `waits ${limits}`);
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
  assert.match(src('../src/world/horseForm.js'), /\['body', \(\) => trunk\(F\)\], \['body', \(\) => \(tack = saddle\(F, look\)\)\.M\]/, 'the medallions\' drums are carved with the tack, over the plates, or the crupper covers the croup one');
  const player = src('../src/entities/player.js');
  assert.match(player, /const sparks = MOUNTS\[this\.mountKind\]\?\.sparks;/);
  assert.match(player, /if \(sparks && this\.speed > 5\) \{/);
  assert.match(player, /strikeLight\(this\.mountKind, g\.fx, \{ x, y, z \}, this\.yaw, this\.hoofN, sparks\);/);
  // What a hoof strikes is told by where it came down and which way the horse runs, so it is the same on every screen.
  for (const id of TOKENS) {
    const strike = () => {
      const seen = [];
      const fx = { emit: (...a) => seen.push(['emit', ...a]), dust: (...a) => seen.push(['dust', ...a]) };
      strikeLight(id, fx, { x: 3, y: 1, z: -7 }, 0.6, 1, MOUNTS[id].sparks);
      return seen;
    };
    const one = strike();
    assert.ok(one.length && one.length < 14, `${id}: ${one.length} motes to a hoof`);
    assert.deepEqual(strike(), one, id);
    assert.ok(one.flat(2).includes(MOUNTS[id].sparks[1]), `${id}: in its own colours`);
    for (const [how, x, y, z] of one) assert.ok(Math.hypot(x - 3, z + 7) < 1 && y >= 1 && y < 1.4, `${id} ${how} at ${x}, ${y}, ${z}: where the hoof came down`);
  }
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

test('the payment side sells each token warhorse at $10, in its own token, 100 of each, and keeps what was there', () => {
  const fn = src('../supabase/functions/membership/index.ts');
  for (const [id, chain] of [['dash', 'dash'], ['solana', 'sol'], ['klever', 'klv'], ['cronos', 'cro']]) assert.match(fn, new RegExp(`"mount_${id}":\\{days:0,usd:10,chain:"${chain}",supply:100\\}`));
  assert.match(fn, /"mount_horse":\{days:0,usd:5\},"mount_alpha":\{days:0,usd:15\}/, 'the bay and the alpha keep their prices and every token');
  assert.match(fn, /if\(plan\.chain&&plan\.chain!==chain\)return out\(\{error:`This mount is sold for/, 'a quote in another token is refused');
  assert.match(fn, /if\(!\(Number\(stock\[product\.slice\(6\)\]\)>0\)\)return out\(\{error:"Every one of these warhorses has been sold\.",soldOut:true/);
  assert.match(fn, /const refused=await productRefusal\(db,id,product,chain\)/, 'CRO and SOL quotes pass their chain');
  assert.match(fn, /const refused=await productRefusal\(db,id,product,"dash"\)/);
  assert.match(fn, /const refused=await productRefusal\(db,id,product,"klv"\)/);
  assert.equal((fn.match(/return quoteFailed\(error\)/g) || []).length, 3, 'all three quote paths read a sold-out refusal from the database');
  assert.match(fn, /if\(m\.includes\("mount_sold_out"\)\)return out\(\{error:"Every one of these warhorses has been sold\.",soldOut:true\},409\)/);
  assert.match(fn, /if\(b\.op==="mount-stock"\)\{const stock=await mountStock\(db,null\)/);
  const files = readdirSync(new URL('../supabase/migrations/', import.meta.url)).filter((n) => /^\d{14}_token_warhorses\.sql$/.test(n));
  assert.equal(files.length, 1, 'one token_warhorses migration');
  assert.ok(files[0] > '20261213024508_mount_purchases.sql', 'it runs after the migration it builds on');
  const sql = src(`../supabase/migrations/${files[0]}`);
  const products = "'gatepass','slot','mount_horse','mount_alpha','mount_dash','mount_solana','mount_klever','mount_cronos'";
  assert.equal(sql.split(`check (product in (${products}))`).length, 3, 'quotes and payments both take the new products');
  assert.match(sql, /or \(product in \('mount_dash','mount_solana','mount_klever','mount_cronos'\) and duration_days = 0 and usd_amount = 10\.00\)\);/);
  assert.match(sql, /or \(product = 'mount_alpha' and duration_days = 0 and usd_amount = 15\.00\)/);
  assert.match(sql, /product = 'mount_horse' and duration_days = 0 and usd_amount = 5\.00/);
  assert.match(sql, /usd_amount in \(3\.00, 5\.00\)/, 'slot quotes keep their prices');
  assert.match(sql, /\(product <> 'mount_dash' or chain = 'dash'\)\s+and \(product <> 'mount_solana' or chain = 'sol'\)\s+and \(product <> 'mount_klever' or chain = 'klv'\)\s+and \(product <> 'mount_cronos' or chain = 'cro'\)/);
  assert.match(sql, /select case when p_mount in \('dash','solana','klever','cronos'\) then greatest\(0, 100/, 'a run of 100');
  assert.match(sql, /q\.expires_at > now\(\) - interval '30 minutes'/, 'a lapsed quote holds its horse for half an hour while a payment is confirmed');
  assert.match(sql, /perform pg_advisory_xact_lock\(hashtext\('mount_supply:' \|\| v_mount\)\);/, 'two buyers of the last one are served one at a time');
  assert.match(sql, /raise exception 'mount_sold_out';/);
  assert.match(sql, /raise exception 'mount_wrong_chain';/);
  assert.doesNotMatch(sql, /if [^;]*case [^;]* then [^;]* end then/i, 'no CASE inside an IF condition: plpgsql ends the condition at its first THEN');
  assert.match(sql, /create trigger membership_quotes_mount_supply before insert on public\.membership_quotes\s+for each row execute function public\.guard_mount_quote\(\);/);
  for (const f of ['mount_left\\(text, uuid\\)', 'mount_stock\\(uuid\\)']) {
    assert.match(sql, new RegExp(`revoke all on function public\\.${f} from public, anon, authenticated;`));
    assert.match(sql, new RegExp(`grant execute on function public\\.${f} to service_role;`));
  }
  assert.match(sql, /check \(mount in \('horse','alpha','dash','solana','klever','cronos'\)\)/);
  assert.match(sql, /elsif q\.product in \('mount_horse','mount_alpha','mount_dash','mount_solana','mount_klever','mount_cronos'\) then/);
  assert.match(sql, /values \(p_user_id, substr\(q\.product, 7\), p_tx_hash\)/);
  assert.match(sql, /on conflict \(user_id, mount\) do nothing/);
  assert.match(sql, /v_reward := floor\(v_quoted \* 5 \/ 100\)/, 'the referrer gets the same 5%');
  assert.doesNotMatch(sql, /drop table|delete from|truncate|update public\.account_mounts/i, 'nothing existing is removed or rewritten');
  // The activation function is the mount_purchases one with the longer product list, and nothing else.
  const before = src('../supabase/migrations/20261213024508_mount_purchases.sql');
  const body = (text) => text.slice(text.indexOf('create or replace function public.activate_membership_payment('));
  assert.equal(body(sql), body(before).replace("('mount_horse','mount_alpha')", "('mount_horse','mount_alpha','mount_dash','mount_solana','mount_klever','mount_cronos')"));
  for (const id of TOKENS) assert.equal(productLabel(`mount_${id}`, 0), `Mount · ${MOUNTS[id].name}`);
  const pay = src('../src/wallet/membership.js');
  assert.match(pay, /const onlyChain = mount\?\.chain && CHAIN_UI\[mount\.chain\] \? mount\.chain : null;/);
  assert.match(pay, /for \(const id of onlyChain \? \[onlyChain\] : \['klv', 'cro', 'sol', 'dash'\]\)/, 'the pay window offers only the horse\'s own token');
  assert.match(pay, /\(onlyChain && id !== onlyChain\)\) return;/);
});

test('the stable panel shows each token warhorse with its logo and draws new portraits without a freeze', () => {
  const ui = src('../src/ui/ridingStable.js');
  assert.match(ui, /for \(const id of MOUNT_ORDER\)/, 'every mount gets a card');
  assert.match(ui, /if \(m\.token\) \{/);
  assert.match(ui, /mountLogoSrc\(m\)/);
  assert.doesNotMatch(ui, /from '\.\/tokenLogos/, 'the panel must not pull in a stylesheet: the HUD tests load it under node');
  assert.match(ui, /if \(portraits\.has\(`\$\{kind\}:\$\{w\}x\$\{h\}`\) \|\| horseReady\(kind\)\) \{/, 'a horse already built is drawn at once');
  assert.match(ui, /whenIdle\(nextPortrait\)/, 'a horse not built yet waits for an idle moment');
  assert.match(ui, /warmHorse\(job\.kind, /, 'and is sculpted a piece at a time');
  const css = src('../src/style.css');
  for (const id of TOKENS) assert.match(css, new RegExp(`\\.rs-horse\\.rs-kind-${id}\\{`));
  assert.match(css, /\.rs-badge\.rs-token\{/);
  assert.match(ui, /const price = m\.supply \? `\$\$\{m\.usd\} in \$\{m\.token\} only · \$\{run\}`/, 'the card names the one token and the count left');
  assert.match(ui, /`\$\{left\} of \$\{m\.supply\} left`/);
  assert.match(ui, /if \(owned \|\| m\.gold != null\) card\.appendChild\(btn\);/, 'no gold button on a token warhorse');
  assert.match(ui, /pr\.buyMountBlock\(id, \{ crypto: true, left \}\)/);
  const main = src('../src/main.js');
  assert.match(main, /refreshMountStock\(\) \{/);
  assert.match(main, /this\.progress\.buyMountBlock\(id, \{ crypto: true, left: this\.mountStock\?\.\[id\] \}\)/);
});

