import { getCurrentFirebaseUser } from './firebaseClient';
import {
  deleteCloudSession,
  downloadCloudSessions,
  uploadCloudSession,
} from './sessionCloud';
import type { AlignmentSession } from './sessionModel';
import {
  clearDeletedSessionIds,
  deleteSession,
  loadDeletedSessionIds,
  loadSessions,
  replaceSessions,
  saveSession,
} from './sessionStorage';
import { mergeSessions } from './sessionSyncModel';

export type SessionWriteResult = {
  sessions: AlignmentSession[];
  cloudSynced: boolean | null;
};

export type SessionSyncResult = {
  sessions: AlignmentSession[];
  pending: number;
};

function currentUid(): string | null {
  try {
    return getCurrentFirebaseUser()?.uid ?? null;
  } catch {
    return null;
  }
}

export async function saveSessionWithOptionalSync(session: AlignmentSession): Promise<SessionWriteResult> {
  const sessions = await saveSession(session);
  const uid = currentUid();
  if (!uid) return { sessions, cloudSynced: null };
  try {
    await uploadCloudSession(uid, session);
    return { sessions, cloudSynced: true };
  } catch {
    return { sessions, cloudSynced: false };
  }
}

export async function deleteSessionWithOptionalSync(id: string): Promise<SessionWriteResult> {
  const sessions = await deleteSession(id);
  const uid = currentUid();
  if (!uid) return { sessions, cloudSynced: null };
  try {
    await deleteCloudSession(uid, id);
    await clearDeletedSessionIds([id]);
    return { sessions, cloudSynced: true };
  } catch {
    return { sessions, cloudSynced: false };
  }
}

export async function syncSessionsWithCloud(uid: string): Promise<SessionSyncResult> {
  const [local, remote, deletedIds] = await Promise.all([
    loadSessions(),
    downloadCloudSessions(uid),
    loadDeletedSessionIds(),
  ]);
  const deleted = new Set(deletedIds);
  const merged = mergeSessions(
    local,
    remote.filter((session) => !deleted.has(session.id)),
  );
  await replaceSessions(merged);

  const deleteResults = await Promise.allSettled(
    deletedIds.map((id) => deleteCloudSession(uid, id)),
  );
  const uploadResults = await Promise.allSettled(
    merged.map((session) => uploadCloudSession(uid, session)),
  );
  const successfulDeletes = deletedIds.filter((_, index) => deleteResults[index].status === 'fulfilled');
  await clearDeletedSessionIds(successfulDeletes);

  const pending = deleteResults.filter((result) => result.status === 'rejected').length
    + uploadResults.filter((result) => result.status === 'rejected').length;
  return { sessions: merged, pending };
}
