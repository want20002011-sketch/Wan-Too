import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampToArena,
  computeDamage,
  computeDeflectDirection,
  evaluateParryWindow,
  isPointInMeleeArc,
} from './combatMath';

test('clampToArena keeps entities inside playable radius', () => {
  const inside = clampToArena({ x: 5, z: -4 }, 28, 1.2);
  assert.equal(inside.x, 5);
  assert.equal(inside.z, -4);

  const outside = clampToArena({ x: 40, z: 0 }, 28, 1.2);
  assert.ok(Math.abs(outside.x - 26.8) < 0.001);
  assert.equal(outside.z, 0);
});

test('isPointInMeleeArc respects distance and forward cone', () => {
  const origin = { x: 0, z: 0 };
  const forward = { x: 0, z: 1 };

  assert.equal(isPointInMeleeArc(origin, forward, { x: 0.5, z: 2.5 }, 4, 0.2), true);
  assert.equal(isPointInMeleeArc(origin, forward, { x: 0, z: -2.0 }, 4, 0.2), false);
  assert.equal(isPointInMeleeArc(origin, forward, { x: 0, z: 5.5 }, 4, 0.2), false);
});

test('computeDamage applies combo, heavy, and Black Form multipliers', () => {
  const normal = computeDamage(30, false, 0, false);
  const combo3 = computeDamage(30, false, 2, false);
  const heavyBlack = computeDamage(30, true, 0, true);

  assert.equal(normal, 30);
  assert.ok(combo3 > normal);
  assert.ok(heavyBlack > combo3 * 2);
});

test('parry window and deflection direction reflect back toward caster', () => {
  assert.equal(evaluateParryWindow(0.2, 2.5, 3.4), true);
  assert.equal(evaluateParryWindow(0, 2.5, 3.4), false);
  assert.equal(evaluateParryWindow(0.2, 4.5, 3.4), false);

  const dir = computeDeflectDirection({ x: 0, z: 0 }, { x: 0, z: -10 }, { x: 1, z: 0 });
  assert.equal(dir.x, 0);
  assert.equal(dir.z, -1);
});
