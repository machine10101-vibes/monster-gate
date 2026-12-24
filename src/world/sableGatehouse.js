import {
  buildBriar, buildCandles, buildFallen, buildLanternPost, buildLeafHeap, buildLeafRow, buildStatue, buildSunkFront, buildSunkTower,
} from './castleProps.js';

/**
 * The Sable Gatehouse in the eastern woods, round the gate down to Castle Sangrave (pads in src/data/casindora.js). All
 * that shows of the castle is the top of its own gatehouse: two towers sunk to their windows, the front between them with
 * its portcullis down in the earth, briars, and a path that somebody still sweeps.
 */
let models = null;
const M = () => (models ||= {
  towers: [buildSunkTower(1, 0.9, -0.5, 1), buildSunkTower(2, 1.3, 0.5)],
  front: buildSunkFront(1),
  briars: [buildBriar(4, 2.4, 2.6), buildBriar(1)],
  fallen: [buildFallen(1, 1.7), buildFallen(2, 1.4)],
  lamp: buildLanternPost(1),
  heap: buildLeafHeap(1, 1.9),
  rows: [buildLeafRow(1), buildLeafRow(2)],
  hounds: buildStatue(3),
  candles: buildCandles(1, 7, 0.6),
});

export function dressSableGatehouse({ lx, lz, solid, put, yAt, ctx, WX, WZ, claim }) {
  const m = M();
  // The gate stands five metres south of the middle of the pad, before the arch, and looks south.
  const gz = lz + 5;
  const fz = lz + 1;
  const base = yAt(lx, gz);
  put(m.front, lx, fz, 0, 1, { y: base - 0.2 });
  for (let x = -4; x <= 4; x += 1.6) ctx.circle(WX + lx + x, WZ + fz, 1.5);
  claim(lx, fz, 5);
  // Each leans its own way out from the front.
  solid(m.towers[0], lx - 7.2, fz + 0.4, Math.PI, 1, 3.7, { y: base - 0.5 });
  solid(m.towers[1], lx + 7.2, fz + 0.2, 0, 1, 3.7, { y: base - 0.9 });
  for (const [dx, dz, k, s] of [[-11.4, 1.6, 0, 1], [11.6, 2.2, 0, 1.1], [-4.7, 3.6, 1, 0.9], [4.9, 3.8, 1, 0.9], [-12.6, -3.4, 1, 1.2], [12.2, -3, 0, 1], [-3.4, -3.6, 0, 1.1], [3.6, -3.8, 0, 1]]) solid(m.briars[k], lx + dx, lz + dz, dx * 1.3, s, 1);
  for (const [dx, dz, k] of [[-13.6, 6.4, 0], [10.4, 8.6, 1], [14.4, 4.6, 0], [-8.6, -5.4, 1], [7.4, -5.8, 0]]) solid(m.fallen[k], lx + dx, lz + dz, dx, 1.1, 1.3);
  for (const s of [-1, 1]) {
    solid(m.hounds, lx + s * 5.6, gz + 4.2, 0, 1, 1);
    solid(m.lamp, lx + s * 3.6, gz + 8.6, s * -Math.PI / 2, 1, 0.4);
    put(m.candles, lx + s * 4.4, gz + 1.2, s, 0.9);
    // The path down from the wood is swept every morning, whoever does it: its leaves lie along either side.
    for (let k = 0; k < 6; k++) put(m.rows[k & 1], lx + s * (2.7 + (k % 3) * 0.12), gz + 5 + k * 1.9, k * 0.05, 1);
  }
  solid(m.heap, lx + 6.8, gz + 8, 0.4, 1.15, 1.7);
}
