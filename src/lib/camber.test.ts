import assert from 'node:assert/strict';
import test from 'node:test';
import { CAMBER_SEQUENCE, CamberVisit, summarizeCamber } from './camber';

function visitsWithRepeatability(repeatability: number): CamberVisit[] {
  return CAMBER_SEQUENCE.map((wheel, index) => ({
    wheel,
    valueDeg: index < 4 ? 1 : 1 + repeatability,
    rawDeg: index < 4 ? 1 : 1 + repeatability,
    timestampMs: index * 1000,
  }));
}

test('camber pass averages repeat readings', () => {
  const result = summarizeCamber(visitsWithRepeatability(0.2));
  assert.ok(result);
  assert.equal(result.valid, true);
  assert.equal(result.wheels.length, 4);
  assert.ok(Math.abs(result.wheels[0].valueDeg - 1.1) < 0.0001);
  assert.ok(Math.abs(result.wheels[0].repeatabilityDeg - 0.2) < 0.0001);
});

test('camber pass rejects poor repeatability', () => {
  const result = summarizeCamber(visitsWithRepeatability(4));
  assert.ok(result);
  assert.equal(result.valid, false);
});
