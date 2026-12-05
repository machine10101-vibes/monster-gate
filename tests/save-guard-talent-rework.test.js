import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the save guard lets the talent rework reset pre-rework skills, and still guards everything else', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261205240000_save_guard_talent_rework.sql', import.meta.url), 'utf8');
  assert.match(sql, /coalesce\(old_hunt->'skills'->>'v', '1'\) = coalesce\(new_hunt->'skills'->>'v', '1'\)/);
  for (const kept of ["old_hunt->'xp'", "old_hunt->'kills'", "'rank'", "'classId'", "old_hunt->'portals'", 'removed_owned >= 3']) {
    assert.ok(sql.includes(kept), `still checks ${kept}`);
  }
});
