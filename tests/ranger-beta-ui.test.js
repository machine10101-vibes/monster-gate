import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PREVIEW_BOW_YAW, previewYaw } from '../src/world/camp.js';
import { LEGACY_AUTO_HOP } from '../src/systems/savebridge.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('World 1 retires roster orphans without touching their data, and revives them under the slot check', () => {
  const sql = src('../supabase/migrations/20261219160000_world1_retire_orphan_hunters.sql');
  assert.match(sql, /add column if not exists retired_at timestamptz/);
  assert.doesNotMatch(sql, /delete from public\.characters/i);
  assert.match(sql, /create or replace function public\.retire_world_characters\(p_user uuid, p_keep text\[\]\)/);
  assert.match(sql, /set retired_at = now\(\)/);
  // Counted and listed rows are live rows only.
  assert.equal((sql.match(/where c\.retired_at is null/g) || []).length, 3);
  // Both existing-row returns of create_character revive under the slot check.
  assert.equal((sql.match(/if v_existing\.retired_at is not null then/g) || []).length, 2);
  assert.equal((sql.match(/>= public\.character_slot_capacity\(p_user\)/g) || []).length, 2);
  assert.match(sql, /'rogue'/);
  assert.match(sql, /grant execute on function public\.retire_world_characters\(uuid, text\[\]\) to service_role/);
  assert.match(sql, /revoke all on function public\.retire_world_characters\(uuid, text\[\]\) from public, anon, authenticated/);
});

test('the creation preview turns a carried bow toward the camera; every other weapon stays face-on', () => {
  assert.equal(previewYaw('bow'), PREVIEW_BOW_YAW);
  assert.ok(Math.abs(PREVIEW_BOW_YAW) > 0.3 && Math.abs(PREVIEW_BOW_YAW) < 1.2);
  for (const carry of [null, 'staff', 'axe', 'scythe']) assert.equal(previewYaw(carry), 0);
});

test('camp polish: one-line Unlock Slot, no stray fold button on desktop, tutorial clear of the banner', () => {
  const cs = src('../src/ui/charselect.css');
  assert.match(cs, /#cs-create\.buy-slot \{\s*white-space: nowrap;/);
  assert.match(cs, /@media \(min-width: 900px\) and \(min-height: 560px\) and \(min-aspect-ratio: 21\/20\) \{\s*:root #charselect #cs-form-minimize \{ display: none; \}/);
  const css = src('../src/style.css');
  assert.match(css, /body:not\(\.touch\) #first-run \{ top: auto; bottom: /);
  assert.match(css, /body\.touch #first-run \{ top: calc\(env\(safe-area-inset-top, 0px\) \+ 18% \+ 64px\); \}/);
});

test('/play/ no longer probes the old save bridge on load, and preloads the pixel font', () => {
  assert.equal(LEGACY_AUTO_HOP, false);
  const html = src('../play/index.html');
  assert.match(html, /rel="preload" href="\/node_modules\/@fontsource\/press-start-2p\/files\/press-start-2p-latin-400-normal\.woff2" as="font" type="font\/woff2" crossorigin/);
});
