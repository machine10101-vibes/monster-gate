import test from 'node:test';
import assert from 'node:assert/strict';
import { METAL_ORDER } from '../src/data/metals.js';
import { VoxelModel } from '../src/engine/voxel.js';
import { PAINTER_SETS, painterFor } from '../src/entities/armorSets.js';
import { buildHumanoid } from '../src/entities/humanoid.js';
import { buildShieldModel } from '../src/entities/weaponModels.js';

const tiers = ['steel', 'mithril'];

class Grid extends VoxelModel {
  set(x, y, z, color, glow) {
    assert.ok(this.inside(x, y, z), `clipped cell at ${x},${y},${z}`);
    assert.ok(color & 0xffffff, 'missing plate color');
    super.set(x, y, z, color, glow);
  }
}

function paint(id) {
  const p = painterFor(id);
  const helm = new Grid(20, 24, 20);
  const chest = new Grid(26, 56, 18);
  const arms = new Grid(14, 30, 14);
  const legs = new Grid(14, 30, 16);
  const boots = new Grid(14, 30, 16);
  p.paintHelm(helm, y => y + 1);
  p.paintChest(chest, y => y + 16);
  p.paintArm(arms, arms.set.bind(arms));
  p.paintLeg(legs.set.bind(legs), { legs: true });
  p.paintLeg(boots.set.bind(boots), { boots: true });
  const { M, ox, oy, oz, size } = buildShieldModel(id);
  assert.deepEqual([M.sx, M.sy, M.sz, ox, oy, oz, size], [46, 10, 48, 23, 3, 24, 0.015]);
  return { helm, chest, arms, legs, boots, shield: M };
}

// No body beneath the gear to hide detached cells. Count only face neighbors.
function connected(m) {
  const i = m.data.findIndex(Boolean);
  if (i === -1) return false;
  const seen = new Set([i]);
  for (const k of seen) {
    const x = k % m.sx, y = Math.floor(k / m.sx) % m.sy, z = Math.floor(k / (m.sx * m.sy));
    for (const d of [-1, 1]) {
      if (m.has(x + d, y, z)) seen.add(m.idx(x + d, y, z));
      if (m.has(x, y + d, z)) seen.add(m.idx(x, y + d, z));
      if (m.has(x, y, z + d)) seen.add(m.idx(x, y, z + d));
    }
  }
  return m.count() === seen.size;
}

test('steel and mithril each have six connected pieces with different silhouettes', () => {
  const steel = paint('steel'), mithril = paint('mithril');
  for (const slot of Object.keys(steel)) {
    assert.ok(connected(steel[slot]), `steel ${slot}`);
    assert.ok(connected(mithril[slot]), `mithril ${slot}`);
    const diff = steel[slot].data.reduce((n, v, i) => n + (!!v !== !!mithril[slot].data[i]), 0);
    assert.ok(diff >= 20, `${slot} differs by only ${diff} cells`);
  }
});

test('the chest plates fit the original animation envelope', () => {
  for (const hd of [false, true]) for (const chest of tiers) {
    const { torsoBounds } = buildHumanoid({ hd, style: 'real', parts: ['torso'], armor: { chest } });
    const [left, ...rest] = [...torsoBounds.min.toArray(), ...torsoBounds.max.toArray()].map(v => Math.round(v * 100));
    const [right] = rest.splice(2, 1);
    assert.deepEqual(rest, [-9, -21, 69, 21], chest);
    // The fitted plate (hd) may sit closer to the ribs than the block it was painted on, never wider, and is even.
    assert.ok(right <= 24 && right >= (hd ? 22 : 24) && left === -right, `${chest}: ${left}..${right}`);
  }
});

test('mixed steel or mithril legs and boots preserve all metal tiers at the row 10 seam', () => {
  function lower(legs, boots) {
    const grid = new Grid(14, 30, 16);
    const set = grid.set.bind(grid);
    for (const id of PAINTER_SETS) {
      if (id === legs || id === boots) painterFor(id).paintLeg(set, { legs: id === legs, boots: id === boots });
    }
    return grid;
  }
  const full = Object.fromEntries(METAL_ORDER.map(id => [id, lower(id, id)]));
  for (const legs of METAL_ORDER) for (const boots of METAL_ORDER) {
    if (!tiers.includes(legs) && !tiers.includes(boots)) continue;
    const m = lower(legs, boots);
    assert.ok(m.has(6, 9, 10) && m.has(6, 10, 10), `missing seam on ${legs}/${boots}`);
    const mismatch = m.data.findIndex((cell, i) => {
      const y = Math.floor(i / m.sx) % m.sy;
      return cell !== full[y < 10 ? boots : legs].data[i];
    });
    assert.equal(mismatch, -1, `unexpected cell ${mismatch} on ${legs}/${boots}`);
  }
});
