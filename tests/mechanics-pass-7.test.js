import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

test('a Colosseum bow spends an arrow only after a legal shot', () => {
  const player = fs.readFileSync(new URL('../src/entities/player.js', import.meta.url), 'utf8');
  const swing = player.slice(player.indexOf('pvpMatchId && (item.kind'), player.indexOf('pvpMatchId && (item.kind') + 520);
  const shot = swing.indexOf('pvpAttackNearest(range)');
  const arrow = swing.indexOf('drawArrow()');
  assert.ok(shot > 0 && arrow > shot, 'the arrow is drawn after the arena accepts the shot');
});

test('Attack nearest uses bow range, and a later result does not move a hunter who already left', () => {
  const net = fs.readFileSync(new URL('../src/net/mmo.js', import.meta.url), 'utf8');
  assert.match(net, /const reach = maxRange \?\? \(held\?\.kind === 'ranged' \? 13 : 4\.5\)/);
  assert.match(net, /if \(wasIn\) this\.game\?\.leavePvpArenaFromServer\?\.\(msg\)/);
  assert.match(net, /You left the Colosseum\. Your team is still fighting\./);
});
