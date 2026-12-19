import assert from 'node:assert/strict';
import test from 'node:test';
import type { AlignmentResult } from './alignment';
import {
  createSession,
  parseSessions,
  removeSession,
  upsertSession,
} from './sessionModel';

const toeResult = {
  front: { left: 1, right: -1, totalToeDeg: 2, driftDegPerSecond: 0.1, repeatabilityDeg: 0.2, confidence: 'high' },
  rear: { left: 0.5, right: -0.5, totalToeDeg: 1, driftDegPerSecond: 0.1, repeatabilityDeg: 0.2, confidence: 'high' },
  frontLeftRelativeToRearDeg: 0.5,
  frontRightRelativeToRearDeg: -0.5,
  rearLeftRelativeToThrustDeg: 0.5,
  rearRightRelativeToThrustDeg: -0.5,
  valid: true,
  message: null,
} as AlignmentResult;

test('sessions round-trip through serialized storage', () => {
  const session = createSession('toe', toeResult, { id: 'session-1', now: new Date('2026-01-02T03:04:05Z') });
  const parsed = parseSessions(JSON.stringify([session]));
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].id, 'session-1');
  assert.equal(parsed[0].toe?.front.totalToeDeg, 2);
  assert.equal(parsed[0].vehicle, 'My vehicle');
});

test('invalid stored data is ignored', () => {
  assert.deepEqual(parseSessions(null), []);
  assert.deepEqual(parseSessions('{not json'), []);
  assert.deepEqual(parseSessions('{"not":"an array"}'), []);
});

test('upsert replaces the same session and sorts newest first', () => {
  const first = createSession('toe', toeResult, { id: 'first', now: new Date('2026-01-01T00:00:00Z') });
  const second = createSession('toe', toeResult, { id: 'second', now: new Date('2026-01-02T00:00:00Z') });
  const updated = { ...first, vehicle: 'Updated vehicle' };
  const sessions = upsertSession(upsertSession([], first), second);
  const replaced = upsertSession(sessions, updated);
  assert.equal(replaced.length, 2);
  assert.equal(replaced[0].id, 'second');
  assert.equal(replaced[1].vehicle, 'Updated vehicle');
  assert.deepEqual(removeSession(replaced, 'first').map((item) => item.id), ['second']);
});
