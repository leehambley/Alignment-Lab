import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AlignmentSession,
  parseSessions,
  removeSession,
  upsertSession,
} from './sessionModel';

const SESSIONS_KEY = 'alignment-lab:sessions:v1';
const DELETED_SESSIONS_KEY = 'alignment-lab:deleted-session-ids:v1';
let writeQueue: Promise<unknown> = Promise.resolve();
let migrationQueue: Promise<void> = Promise.resolve();

function enqueue<T>(operation: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(operation, operation);
  writeQueue = result.then(() => undefined, () => undefined);
  return result;
}

async function migrateLegacyKey(currentKey: string, suffix: string): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const legacyKey = keys.find((key) => key !== currentKey && key.endsWith(suffix));
  if (!legacyKey) return;
  const currentValue = await AsyncStorage.getItem(currentKey);
  if (currentValue === null) {
    const legacyValue = await AsyncStorage.getItem(legacyKey);
    if (legacyValue !== null) await AsyncStorage.setItem(currentKey, legacyValue);
  }
  await AsyncStorage.removeItem(legacyKey);
}

function ensureMigrated(): Promise<void> {
  const result = migrationQueue.then(async () => {
    // Migrate any prior app namespace with the same versioned suffix.
    await migrateLegacyKey(SESSIONS_KEY, ':sessions:v1');
    await migrateLegacyKey(DELETED_SESSIONS_KEY, ':deleted-session-ids:v1');
  });
  migrationQueue = result.then(() => undefined, () => undefined);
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

export async function loadSessions(): Promise<AlignmentSession[]> {
  await ensureMigrated();
  return parseSessions(await AsyncStorage.getItem(SESSIONS_KEY));
}

export async function loadDeletedSessionIds(): Promise<string[]> {
  await ensureMigrated();
  return parseDeletedSessionIds(await AsyncStorage.getItem(DELETED_SESSIONS_KEY));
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
  return enqueue(async () => {
    await ensureMigrated();
    await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
  });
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
  return enqueue(async () => {
    await ensureMigrated();
    await AsyncStorage.removeItem(SESSIONS_KEY);
  });
}
