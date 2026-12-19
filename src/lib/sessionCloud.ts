import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  initializeFirestore,
  setDoc,
} from 'firebase/firestore';
import type { Firestore } from 'firebase/firestore';
import { Platform } from 'react-native';
import { getFirebaseApp } from './firebaseClient';
import type { AlignmentSession } from './sessionModel';
import { parseCloudSessions, serializeSession } from './sessionSyncModel';

const SESSIONS_COLLECTION = 'alignmentSessions';
let firestore: Firestore | undefined;

function isAlreadyInitializedError(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && error.code === 'firestore/already-initialized';
}

function getDb(): Firestore {
  if (firestore) return firestore;
  const app = getFirebaseApp();
  if (Platform.OS === 'web') {
    firestore = getFirestore(app);
    return firestore;
  }
  try {
    firestore = initializeFirestore(app, {
      experimentalForceLongPolling: true,
      ignoreUndefinedProperties: true,
    });
  } catch (error) {
    if (!isAlreadyInitializedError(error)) throw error;
    firestore = getFirestore(app);
  }
  return firestore;
}

function sessionDocument(uid: string, sessionId: string) {
  return doc(getDb(), 'users', uid, SESSIONS_COLLECTION, sessionId);
}

export async function uploadCloudSession(uid: string, session: AlignmentSession): Promise<void> {
  await setDoc(sessionDocument(uid, session.id), serializeSession(session));
}

export async function downloadCloudSessions(uid: string): Promise<AlignmentSession[]> {
  const snapshot = await getDocs(collection(getDb(), 'users', uid, SESSIONS_COLLECTION));
  return parseCloudSessions(snapshot.docs.map((document) => document.data()));
}

export async function deleteCloudSession(uid: string, sessionId: string): Promise<void> {
  await deleteDoc(sessionDocument(uid, sessionId));
}
