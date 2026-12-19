import assert from 'node:assert/strict';
import test from 'node:test';
import type { AlignmentSession } from './sessionModel';
import {
  mergeSessions,
  parseCloudSessions,
  serializeSession,
} from './sessionSyncModel';

function session(id: string, createdAt: string, vehicle = '1976 Datsun'): AlignmentSession {
  return {
    id,
    vehicle,
    kind: 'camber',
    createdAt,
    updatedAt: createdAt,
    camber: { wheels: [], valid: true, message: null },
  };
}

test('merge keeps the newest version of a session', () => {
  const local = session('same', '2026-01-01T00:00:00Z', 'Local');
  const remote = session('same', '2026-01-02T00:00:00Z', 'Remote');
  assert.equal(mergeSessions([local], [remote])[0].vehicle, 'Remote');
  assert.equal(mergeSessions([remote], [local])[0].vehicle, 'Remote');
});

test('merge combines sessions and prefers local when versions tie', () => {
  const local = session('local', '2026-01-02T00:00:00Z', 'Local');
  const remote = session('remote', '2026-01-01T00:00:00Z', 'Remote');
  const tiedLocal = session('tied', '2026-01-03T00:00:00Z', 'Local tie');
  const tiedRemote = session('tied', '2026-01-03T00:00:00Z', 'Remote tie');
  const merged = mergeSessions([local, tiedLocal], [remote, tiedRemote]);
  assert.deepEqual(merged.map((item) => item.id), ['tied', 'local', 'remote']);
  assert.equal(merged[0].vehicle, 'Local tie');
});

test('cloud serialization removes undefined values and validates documents', () => {
  const value = serializeSession(session('one', '2026-01-01T00:00:00Z'));
  assert.equal('calibration' in value, false);
  assert.equal(parseCloudSessions([value, { id: 'invalid' }]).length, 1);
  assert.deepEqual(parseCloudSessions(null), []);
});
