import assert from 'node:assert/strict';
import test from 'node:test';
import {
  accelerometerToMetersPerSecondSquared,
  averageAnglesDegrees,
  camberFromAccelerometer,
  DEG_TO_RAD,
  integrateGyroscope,
  isFlatEnough,
  normalizeAngleDegrees,
  quaternionFromAccelerometer,
  quaternionToEulerDegrees,
} from './angles';

function closeTo(actual: number, expected: number, tolerance = 0.0001): void {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);
}

test('angle normalization wraps across the compass boundary', () => {
  closeTo(normalizeAngleDegrees(190), -170);
  closeTo(normalizeAngleDegrees(-190), 170);
  const average = averageAnglesDegrees([179, -179]);
  assert.notEqual(average, null);
  closeTo(Math.abs(average!), 180);
});

test('gyroscope integration produces relative yaw and removes bias', () => {
  const acceleration = { x: 0, y: 0, z: 9.81 };
  const initial = quaternionFromAccelerometer(acceleration);
  const bias = { x: 0, y: 0, z: 0.01 };
  const rotated = integrateGyroscope(
    initial,
    { x: 0, y: 0, z: Math.PI / 2 + bias.z },
    1,
    bias,
  );
  closeTo(quaternionToEulerDegrees(rotated).yaw, 90, 0.001);
});

test('flatness distinguishes a flat bracket from an upright one', () => {
  assert.equal(isFlatEnough({ x: 0, y: 0, z: 9.81 }), true);
  assert.equal(isFlatEnough({ x: 9.81, y: 0, z: 0 }), false);
});

test('Expo g-force readings are converted for gravity validation', () => {
  const flat = accelerometerToMetersPerSecondSquared({ x: 0, y: 0, z: 1 });
  closeTo(flat.z, 9.81);
  assert.equal(isFlatEnough(flat), true);
  closeTo(camberFromAccelerometer(accelerometerToMetersPerSecondSquared({ x: 1, y: 0, z: 0 }))!, 0);
});

test('camber tilt is zero upright and positive for the test fixture', () => {
  closeTo(camberFromAccelerometer({ x: 9.81, y: 0, z: 0 })!, 0);
  const angle = 10 * DEG_TO_RAD;
  const tilted = { x: 9.81 * Math.cos(angle), y: 0, z: 9.81 * Math.sin(angle) };
  closeTo(camberFromAccelerometer(tilted)!, 10, 0.001);
});
