import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AlignmentSession,
  parseSessions,
  removeSession,
  upsertSession,
} from './sessionModel';

const SESSIONS_KEY = 'datsun-alignment:sessions:v1';
const DELETED_SESSIONS_KEY = 'datsun-alignment:deleted-session-ids:v1';
let writeQueue: Promise<unknown> = Promise.resolve();

function enqueue<T>(operation: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(operation, operation);
  writeQueue = result.then(() => undefined, () => undefined);
  return result;
}

function parseDeletedSessionIds(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string');
  } catch {
    return [];
  }
}

export function loadSessions(): Promise<AlignmentSession[]> {
  return AsyncStorage.getItem(SESSIONS_KEY).then(parseSessions);
}

export function loadDeletedSessionIds(): Promise<string[]> {
  return AsyncStorage.getItem(DELETED_SESSIONS_KEY).then(parseDeletedSessionIds);
}

export function saveSession(session: AlignmentSession): Promise<AlignmentSession[]> {
  return enqueue(async () => {
    const sessions = await loadSessions();
    const next = upsertSession(sessions, session);
    await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(next));
    return next;
  });
}

export function replaceSessions(sessions: AlignmentSession[]): Promise<void> {
  return enqueue(() => AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions)));
}

export function deleteSession(id: string): Promise<AlignmentSession[]> {
  return enqueue(async () => {
    const sessions = await loadSessions();
    const next = removeSession(sessions, id);
    const deleted = await loadDeletedSessionIds();
    await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(next));
    await AsyncStorage.setItem(
      DELETED_SESSIONS_KEY,
      JSON.stringify(Array.from(new Set([...deleted, id]))),
    );
    return next;
  });
}

export function clearDeletedSessionIds(ids: string[]): Promise<void> {
  if (ids.length === 0) return Promise.resolve();
  return enqueue(async () => {
    const deleted = await loadDeletedSessionIds();
    const removed = new Set(ids);
    await AsyncStorage.setItem(
      DELETED_SESSIONS_KEY,
      JSON.stringify(deleted.filter((id) => !removed.has(id))),
    );
  });
}

export function clearSessions(): Promise<void> {
  return enqueue(() => AsyncStorage.removeItem(SESSIONS_KEY));
}
