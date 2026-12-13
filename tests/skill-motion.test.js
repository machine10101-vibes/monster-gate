import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SKILLS } from '../src/data/skills.js';
import { SKILL_POSES, samplePose } from '../src/entities/skillPoses.js';
import { SKILLFX } from '../src/systems/skillfx.js';

test('every active skill can charge, move and release its visual actors', () => {
  for (const skill of Object.values(SKILLS)) {
    if (skill.kind === 'passive') continue;
    const scene = new THREE.Scene(), actors = [];
    const noop = () => {};
    const vfx = {
      scene, density: 1, add: actor => actors.push(actor),
      glow: noop, glowNow: noop, sparks: noop, ring: noop, spark: noop, flash: noop, prism: noop, n: count => count,
      trail: () => ({ add: noop, end: noop }),
    };
    const p = { model: {}, pos: new THREE.Vector3(), facing: {x: 0, z: 1}, castDur: .6 };
    SKILLFX.castFlourish({ vfx }, p, skill.id);
    assert.ok(scene.children.length, skill.id);
    p.pos.x += .3;
    for (const actor of actors) {
      actor.t = .16;
      actor.update(.016, actor);
    }
    for (const mesh of scene.children) {
      assert.ok(mesh.instanceMatrix.array.every(Number.isFinite), skill.id);
    }
    for (const actor of actors) {
      actor.t = 3;
      assert.equal(actor.update(.016, actor), false, skill.id);
      actor.dispose?.();
    }
    assert.equal(scene.children.length, 0, skill.id);
  }
});

test('pose interpolation respects each authored key and stays within adjacent values', () => {
  for (const [id, base] of Object.entries(SKILL_POSES)) {
    for (const pose of [base, base.staff, base.crossbow, base.heavy]) {
      if (!pose?.keys || pose.cycle) continue;
      const previous = new Map();
      for (const [u, key] of pose.keys) {
        const now = samplePose(pose,u).v;
        for (const [channel, value] of Object.entries(key)) {
          const old = previous.get(channel);
          if (old && old.u < u) {
            const middle = samplePose(pose,(old.u+u)/2).v[channel];
            assert.ok(middle >= Math.min(old.value,value)-1e-6 && middle <= Math.max(old.value,value)+1e-6, id+' '+channel);
          }
          assert.ok(Math.abs(now[channel]-value)<1e-6, id+' '+channel);
          previous.set(channel,{u,value});
        }
      }
    }
  }
});
