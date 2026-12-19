import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateAlignment, TOE_SEQUENCE, WheelVisit } from './alignment';

function closeTo(actual: number, expected: number, tolerance = 0.0001): void {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);
}

function driftFixture(): WheelVisit[] {
  const headings = { RL: 10, RR: 12, FR: 20, FL: 18 };
  return TOE_SEQUENCE.map((wheel, index) => ({
    wheel,
    yawDeg: headings[wheel] + index * 10 * 0.1,
    timestampMs: index * 10_000,
  }));
}

test('a complete lap removes drift using one shared time origin', () => {
  const result = calculateAlignment(driftFixture());
  assert.ok(result);
  assert.equal(result.valid, true);
  closeTo(result.rear.left, 10);
  closeTo(result.rear.right, 12);
  closeTo(result.front.left, 18);
  closeTo(result.front.right, 20);
  closeTo(result.front.totalToeDeg, 2);
  closeTo(result.rear.totalToeDeg, 2);
  closeTo(result.frontLeftRelativeToRearDeg, 7);
  closeTo(result.frontRightRelativeToRearDeg, 9);
  closeTo(result.front.driftDegPerSecond, 0.1);
});

test('a wheel mounted differently makes the lap invalid', () => {
  const visits = driftFixture();
  visits[2].yawDeg = 20;
  const result = calculateAlignment(visits);
  assert.ok(result);
  assert.equal(result.valid, false);
  assert.match(result.message ?? '', /did not close/i);
});

test('an incomplete lap produces no result', () => {
  assert.equal(calculateAlignment(driftFixture().slice(0, 7)), null);
});
