import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MmoSocial } from '../src/social/mmo.js';

function online() {
  const calls = [];
  const client = {
    onFrame() {},
    you: { id: 'p_elm', name: 'Elm', guest: false },
    partyAccept(id) { calls.push(['accept', id]); return { ok: true }; },
    partyDecline(id) { calls.push(['decline', id]); return { ok: true }; },
  };
  const mmo = new MmoSocial({ client });
  mmo.onFrame(JSON.stringify({ v: 1, type: 'welcome', features: ['friends', 'party'], you: { id: 'p_elm', name: 'Elm', user_id: 'u-elm' } }));
  mmo.detectFromClient(client);
  const invite = (id) => mmo.onFrame(JSON.stringify({ v: 1, type: 'party_invite', invite_id: id, from: { id: 'p_alm', name: 'Alm' }, expires_at: Date.now() + 60_000 }));
  return { mmo, calls, invite };
}

test('accepting a party invite takes the invite card off the screen', async () => {
  const { mmo, calls, invite } = online();
  invite('pinv_1');
  assert.equal(mmo.snapshot().invites.length, 1);
  const res = await mmo.act('party_accept', 'pinv_1');
  assert.equal(res.ok, true);
  assert.deepEqual(calls, [['accept', 'pinv_1']]);
  assert.equal(mmo.snapshot().invites.length, 0);
});

test('declining also clears it, and so does joining a party', async () => {
  const a = online();
  a.invite('pinv_2');
  await a.mmo.act('party_decline', 'pinv_2');
  assert.equal(a.mmo.snapshot().invites.length, 0);
  const b = online();
  b.invite('pinv_3');
  b.mmo.onFrame(JSON.stringify({ v: 1, type: 'party_state', party: { id: 'pty_1', leader: 'p_alm', members: [{ id: 'p_alm', name: 'Alm' }, { id: 'p_elm', name: 'Elm' }] } }));
  assert.equal(b.mmo.snapshot().invites.length, 0);
});

test('an invite never outlives its minute, whatever the server clock says', () => {
  const { mmo } = online();
  mmo.onFrame(JSON.stringify({ v: 1, type: 'party_invite', invite_id: 'pinv_4', from: { id: 'p_alm', name: 'Alm' }, expires_at: Date.now() + 86_400_000 }));
  assert.ok(mmo.snapshot().invites[0].expires_at <= Date.now() + 60_000);
});

test('audit: invite uses the remaining server duration and only a matching cancellation dismisses it', () => {
  const { mmo } = online();
  const start = Date.now();
  mmo.onFrame({type:'party_invite',from:{id:'a',name:'Ann'}, invite_id:'new',expires_at:90000,expires_in:55000});
  assert.ok(mmo.snapshot().invites[0].expires_at >= start + 55000);
  mmo.onFrame({type:'party_invite_cancelled',invite_id:'old'});
  assert.equal(mmo.snapshot().invites.length,1);
  mmo.onFrame({type:'party_invite_cancelled',invite_id:'new'});
  assert.equal(mmo.snapshot().invites.length,0);
});
