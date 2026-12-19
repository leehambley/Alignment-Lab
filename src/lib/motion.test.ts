import assert from 'node:assert/strict';
import test from 'node:test';
import {
  motionDegreesPerSecond,
  motionLevel,
} from './motion';

test('motion level handles still, moving, and invalid samples', () => {
  assert.equal(motionLevel(0), 0);
  assert.equal(motionLevel(-1), 0);
  assert.equal(motionLevel(Number.NaN), 0);
  assert.equal(motionLevel(0.25), 0.5);
  assert.equal(motionLevel(1), 1);
});

test('motion degrees per second uses the gyroscope radians unit', () => {
  assert.ok(Math.abs(motionDegreesPerSecond(0.5) - 28.6479) < 0.001);
  assert.equal(motionDegreesPerSecond(Number.NaN), 0);
});
