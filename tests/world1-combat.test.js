import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const mmoSrc = readFileSync(new URL('../src/net/mmo.js', import.meta.url), 'utf8');
const monSrc = readFileSync(new URL('../src/entities/monsters.js', import.meta.url), 'utf8');
const castSrc = readFileSync(new URL('../src/systems/skillcast.js', import.meta.url), 'utf8');
const playerSrc = readFileSync(new URL('../src/entities/player.js', import.meta.url), 'utf8');

test('World 1 hits carry the damage the client worked out exactly as in solo', () => {
  assert.match(mainSrc, /strikeMonster\(m, dmg, dx, dz, knock, crit = false, kind = 'melee'\)/);
  assert.match(mainSrc, /const raw = Math\.max\(1, Math\.round\(\(Number\(dmg\) \|\| 1\) \* marked\)\);/);
  assert.match(mainSrc, /const hit = \{ damage: kind === 'dot' \? raw : armoredDamage\(raw, m\.level \|\| 1\), kind, crit: !!crit \};/, 'armor applies as in solo; damage-over-time ignores it as in solo');
  assert.match(mainSrc, /this\.mmo\.attackMonster\(m\.serverId, this\.player\?\.combo \|\| 0, hit\)/);
  assert.match(mmoSrc, /const extra = hit \? \{ damage: hit\.damage, kind: hit\.kind, crit: hit\.crit === true \} : \{\};/);
});

test('a mark amplifies World 1 hits but not damage-over-time ticks, as in solo', () => {
  assert.match(mainSrc, /const marked = kind !== 'dot' && m\.markT > 0 \? 1 \+ \(m\.markAmp \|\| 0\.4\) : 1;/);
});

test('every skill and projectile hit names its kind', () => {
  const calls = [...castSrc.matchAll(/strikeMonster\(([^;]*)\);/g)].map((m) => m[1]);
  assert.ok(calls.length >= 7);
  for (const c of calls) {
    const melee = /scaleDmg\(game, raw, 'melee'\)/.test(c);
    assert.ok(melee || /'spell'|'ranged'|'melee'/.test(c), `kind given: ${c}`);
  }
  assert.match(mainSrc, /crit, p\.spell \? 'spell' : 'ranged'\);/, 'projectiles');
  assert.match(playerSrc, /g\.strikeMonster\(m, dmgOut,/, 'melee swings use the solo roll');
});

test('poison and burn tick on server monsters and are sent as damage-over-time hits', () => {
  assert.match(monSrc, /tickServerStatus\(dt\) \{/);
  assert.match(monSrc, /this\.game\.strikeMonster\(this, whole, 0, 0, 0, false, 'dot'\);/);
  assert.match(monSrc, /statusFx\(g, this, dt\);\s*this\.tickServerStatus\(dt\);/);
});

test('stuns and slows on a server monster are sent to the server', () => {
  assert.match(monSrc, /\(kind === 'stun' \|\| kind === 'slow'\) && this\.serverAuthoritative && this\.serverId/);
  assert.match(mmoSrc, /encode\('monster_status', \{ monster_id: String\(monsterId\), kind, time:/);
});

test('one faulty monster, remote hunter or system cannot freeze the frame or blank the screen', () => {
  assert.match(mainSrc, /for \(const r of this\.remotes\.values\(\)\) \{\s*try \{\s*r\.update\(dt\);\s*\} catch \(err\) \{\s*this\.reportFault\(err\);/);
  assert.match(mainSrc, /m\.update\(dt\);\s*if \(m\.serverAuthoritative\) this\.mmo\?\.updateMonster\?\.\(m\);\s*\} catch \(err\) \{\s*this\.reportFault\(err\);/);
  assert.match(mainSrc, /try \{\s*(?:\/\/[^\n]*\s*)?const held = this\.worldHold\.sync\(\);\s*(?:\/\/[^\n]*\s*)?if \(!this\.crossing\?\.sync\(\) && !held\) this\.step\(dt, rawMs \/ 1000\);\s*\} catch \(err\) \{[\s\S]{0,120}this\.reportFault\(err\);\s*\}/);
  const hudSrc = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
  assert.match(hudSrc, /if \(!mapSrc\) return;/);
});

test('starting a hunt never leaves the camp class that hides damage numbers', () => {
  assert.match(mainSrc, /document\.body\.classList\.add\('hunting'\);[\s\S]{0,200}if \(!this\.charSelect\?\.active\) document\.body\.classList\.remove\('selecting'\);/);
});
