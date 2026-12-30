import assert from 'node:assert/strict';
import test from 'node:test';
import { GEAR } from '../src/data/catalog.js';
import { Player } from '../src/entities/player.js';
import { MmoClient, encode } from '../src/net/mmo.js';
import { ArenaCombat } from '../src/systems/arenaCombat.js';

/** An archer in a Colosseum match, as the page has them: whether there is anybody to shoot at is up to `foe`. */
function archer(foe, arrows = 5) {
  const log = [];
  const item = { ...GEAR.find((g) => g.wtype === 'longbow'), kind: 'ranged' };
  const mmo = {
    pvpMatchId: 'm', sendPvp: (type, msg) => { log.push([type, msg.target_id]); return true; },
    pvpAttackNearest(reach) { return MmoClient.prototype.pvpAttackNearest.call(this, reach); },
  };
  const game = { mmo, items: [item], sel: 0, hud: { toast: () => log.push(['told']) }, progress: { data: { armor: { quiver: {} } }, hasArrow: () => arrows > 0, drawArrow: () => { log.push(['arrow']); arrows--; return true; } } };
  const player = {
    game, pos: { x: 0, y: 0, z: 0 }, state: 'idle', stamina: 100, combo: 0, comboT: 0,
    beginAttack: () => log.push(['loosed']), tellNoFoe: Player.prototype.tellNoFoe,
  };
  game.player = player;
  mmo.game = game;
  mmo.coliseum = { match: { id: 'm', craft: true }, me: 'me', game, skills: { hurry: 0 }, foe: (reach) => (foe.away <= reach ? foe : null) };
  mmo.coliseum.combat = new ArenaCombat(mmo.coliseum);
  return { log, player, item, mmo };
}

test('a Colosseum bow shoots only what World 1 accepts, and never costs the archer an arrow of their own', () => {
  const none = archer({ id: 'foe', away: 30 });
  assert.equal(Player.prototype.tryAttack.call(none.player, none.item), false);
  assert.deepEqual(none.log, [['told']], 'nobody in reach: nothing is sent');
  const one = archer({ id: 'foe', away: 12 });
  assert.equal(Player.prototype.tryAttack.call(one.player, one.item), true);
  assert.deepEqual(one.log, [['pvp_attack', 'foe'], ['loosed']], 'the arrow is not the archer\'s own');
  one.player.state = 'idle';
  assert.equal(Player.prototype.tryAttack.call(one.player, one.item), false);
  assert.equal(one.log.length, 2, 'too soon after the last: nothing is sent');
  const out = archer({ id: 'foe', away: 12 }, 0);
  assert.equal(Player.prototype.tryAttack.call(out.player, out.item), true);
  assert.deepEqual(out.log, [['pvp_attack', 'foe'], ['loosed']], 'an empty quiver leaves nobody unarmed on the sand');
  // Out in the world nothing has changed: no arrows, no shot.
  const hunt = archer({ id: 'foe', away: 12 }, 0);
  hunt.mmo.pvpMatchId = null;
  assert.equal(Player.prototype.tryAttack.call(hunt.player, hunt.item), false);
  assert.deepEqual(hunt.log, [['told']]);
});

test('Attack nearest uses bow range, and a later result does not move a hunter who already left', () => {
  const { mmo, log } = archer({ id: 'foe', away: 12.5 });
  assert.equal(mmo.pvpAttackNearest(), true, 'a longbow reaches that far');
  assert.deepEqual(log, [['pvp_attack', 'foe']]);
  const sword = archer({ id: 'foe', away: 12.5 });
  sword.mmo.game.items[0] = { ...GEAR.find((g) => g.wtype === 'onesword'), kind: 'melee' };
  assert.equal(sword.mmo.pvpAttackNearest(), false, 'a sword does not');
  const exits = [];
  const notices = [];
  const client = new MmoClient({
    player: { hp: 20 }, remotes: new Map(), progress: {},
    hud: { toast: (text) => notices.push(text) },
    leavePvpArenaFromServer: (msg) => exits.push(msg.match_id),
  }, null);
  client.pvpMatchId = 'm';
  client.coliseum.match = { id: 'm' };
  client.onFrame(encode('pvp_match_end', { match_id: 'm', reason: 'left' }));
  assert.deepEqual(exits, ['m']);
  assert.equal(client.pvpMatchId, null);
  assert.ok(notices.includes('You left the Colosseum. Your team is still fighting.'));
  client.onFrame(encode('pvp_match_end', { match_id: 'm', won: true }));
  assert.deepEqual(exits, ['m'], 'the late score cannot send the hunter home twice');
  assert.ok(notices.includes('Your team won in the Colosseum.'));
});
