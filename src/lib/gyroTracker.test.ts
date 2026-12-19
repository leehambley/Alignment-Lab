import assert from 'node:assert/strict';
import test from 'node:test';
import { GyroTracker } from './gyroTracker';

const acceleration = { x: 0, y: 0, z: 9.81 };

function closeTo(actual: number, expected: number, tolerance = 0.001): void {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);
}

test('tracker integrates corrected gyro samples and becomes stable at rest', () => {
  const tracker = new GyroTracker();
  const bias = { x: 0, y: 0, z: 0.01 };
  tracker.reset(acceleration, 0, bias);
  for (let index = 1; index <= 10; index += 1) {
    tracker.update({ x: 0, y: 0, z: Math.PI / 2 + bias.z }, acceleration, index * 100);
  }
  closeTo(tracker.sample().yawDeg, 90);
  tracker.update(bias, acceleration, 1100);
  assert.equal(tracker.sample().stable, true);
});

test('tracker does not integrate a large gap after backgrounding', () => {
  const tracker = new GyroTracker();
  tracker.reset(acceleration, 0);
  tracker.update({ x: 0, y: 0, z: 0 }, acceleration, 100);
  const before = tracker.sample().yawDeg;
  tracker.update({ x: 0, y: 0, z: 10 }, acceleration, 5000);
  closeTo(tracker.sample().yawDeg, before);
});
