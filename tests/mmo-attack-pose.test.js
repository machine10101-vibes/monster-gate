import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WebSocket } from 'ws';
import { MmoClient } from '../src/net/mmo.js';
import { ANIM, SnapshotBuffer, normalizePlayer } from '../src/net/worldView.js';
import { collect, startWorld, waitUntil } from '../server/tests/lib/helpers.js';

function stubView() {
  const snapshots = [];
  const deltas = [];
  return {
    snapshots,
    deltas,
    applySnapshot(players, meta) { snapshots.push({ players, meta }); },
    applyDelta(patch) { deltas.push(patch); },
    removePlayer() {},
    pushChat() {},
    setStatus() {},
    setOnlineCount() {},
    onLocalMove(cb) { this._move = cb; },
    onChatSend() {},
    playRemoteSkill() {},
  };
}

function poseFields(row) {
  if (!row) return null;
  return { anim: row.anim, combo: row.combo, attack_u: row.attack_u };
}

test('two local clients: Ann\'s combo/attack_u pose reaches Bea', async () => {
  const srv = await startWorld({ tickMs: 25 });
  const viewA = stubView();
  const viewB = stubView();
  const a = new MmoClient({ character: { name: 'Ann' } }, viewA, {
    url: srv.url, WebSocket, token: 'ann', guest: false,
  });
  const b = new MmoClient({ character: { name: 'Bea' } }, viewB, {
    url: srv.url, WebSocket, token: 'bea', guest: false,
  });
  const fromA = [];
  const fromB = [];
  a.connect();
  b.connect();
  await waitUntil(() => a.ws?.readyState === 1 && b.ws?.readyState === 1);
  collect(a.ws, fromA);
  collect(b.ws, fromB);
  await waitUntil(() => a.you?.id && b.you?.id, 4000);

  const sent = a.sendMove({
    x: 72, y: 3.2, z: 72.5, yaw: 0.4,
    anim: ANIM.attack, move: 0, combo: 2, attack_u: 0.55, block: true,
    held: 'blade', zone: 'Oakhollow', hp: 20, max_hp: 20,
  });
  assert.equal(sent, true, 'the attack pose left Ann\'s client');
  assert.equal(fromA.some((m) => m.type === 'error' || m.code === 'protocol'), false, 'extra block field is tolerated');

  await waitUntil(() => {
    const rows = [
      ...viewB.snapshots.flatMap((s) => s.players || []),
      ...viewB.deltas.flatMap((d) => d.upsert || d.players || []),
      ...fromB.filter((m) => m.type === 'snapshot').flatMap((m) => m.players || []),
      ...fromB.filter((m) => m.type === 'delta').flatMap((m) => m.upsert || []),
    ];
    return rows.some((p) => p.id === a.you.id && Number(p.anim) === ANIM.attack && Number(p.combo) === 2 && Number(p.attack_u) > 0);
  }, 4000);

  const seen = [
    ...viewB.snapshots.flatMap((s) => s.players || []),
    ...viewB.deltas.flatMap((d) => d.upsert || []),
    ...fromB.filter((m) => m.type === 'snapshot').flatMap((m) => m.players || []),
    ...fromB.filter((m) => m.type === 'delta').flatMap((m) => m.upsert || []),
  ].find((p) => p.id === a.you.id && Number(p.anim) === ANIM.attack);

  const pose = poseFields(seen);
  assert.equal(pose.anim, ANIM.attack);
  assert.equal(pose.combo, 2);
  assert.ok(pose.attack_u > 0, `attack_u should be forwarded, got ${pose.attack_u}`);

  const buf = new SnapshotBuffer({ delay: 0 });
  buf.push(0, { x: 72, y: 3.2, z: 72.5, yaw: 0, move: 0, anim: ANIM.attack, combo: 2, attack_u: 0.55 });
  const sampled = buf.sample(0);
  assert.equal(sampled.combo, 2);
  assert.equal(sampled.attack_u, 0.55);
  const norm = normalizePlayer({ id: a.you.id, name: 'Ann', x: 72, z: 72.5, anim: 1, combo: 2, attack_u: 0.55 });
  assert.equal(norm.combo, 2);
  assert.equal(norm.attack_u, 0.55);

  a.dispose();
  b.dispose();
  await srv.close();
});
