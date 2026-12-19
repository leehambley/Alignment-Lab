import AsyncStorage from '@react-native-async-storage/async-storage';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { getApp, getApps, initializeApp } from 'firebase/app';
import type { FirebaseApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  initializeAuth,
  onAuthStateChanged,
  signInWithCredential,
  signOut,
} from 'firebase/auth';
import type { Auth, Persistence, User } from 'firebase/auth';
import { Platform } from 'react-native';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey
  && firebaseConfig.authDomain
  && firebaseConfig.projectId
  && firebaseConfig.storageBucket
  && firebaseConfig.messagingSenderId
  && firebaseConfig.appId,
);

export const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
export const isGoogleSignInConfigured = isFirebaseConfigured && Boolean(googleWebClientId);

let firebaseApp: FirebaseApp | undefined;
let firebaseAuth: Auth | undefined;

export function getFirebaseApp(): FirebaseApp {
  if (!isFirebaseConfigured) throw new Error('Firebase is not configured.');
  if (!firebaseApp) {
    firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  return firebaseApp;
}

type ReactNativeAuthModule = {
  getReactNativePersistence: (storage: typeof AsyncStorage) => Persistence;
};

function getReactNativePersistence(): Persistence {
  const module = FirebaseAuth as unknown as ReactNativeAuthModule;
  if (typeof module.getReactNativePersistence !== 'function') {
    throw new Error('React Native authentication persistence is unavailable.');
  }
  return module.getReactNativePersistence(AsyncStorage);
}

function isAlreadyInitializedError(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && error.code === 'auth/already-initialized';
}

export function getFirebaseAuth(): Auth {
  if (firebaseAuth) return firebaseAuth;
  const app = getFirebaseApp();
  try {
    firebaseAuth = Platform.OS === 'web'
      ? initializeAuth(app, { persistence: browserLocalPersistence })
      : initializeAuth(app, { persistence: getReactNativePersistence() });
  } catch (error) {
    if (!isAlreadyInitializedError(error)) throw error;
    firebaseAuth = getAuth(app);
  }
  return firebaseAuth;
}

export function getCurrentFirebaseUser(): User | null {
  return isFirebaseConfigured ? getFirebaseAuth().currentUser : null;
}

export function subscribeToFirebaseAuth(callback: (user: User | null) => void): () => void {
  if (!isFirebaseConfigured) return () => undefined;
  return onAuthStateChanged(getFirebaseAuth(), callback);
}

type GoogleSignInResult = {
  type?: 'success' | 'cancelled';
  data?: { idToken?: string | null } | null;
  idToken?: string | null;
};

export async function signInWithGoogle(): Promise<void> {
  if (!isGoogleSignInConfigured || !googleWebClientId) {
    throw new Error('Google sign-in is not configured.');
  }
  GoogleSignin.configure({ webClientId: googleWebClientId });
  if (Platform.OS === 'android') {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  }
  const result = await GoogleSignin.signIn() as unknown as GoogleSignInResult;
  const idToken = result.type === 'cancelled'
    ? null
    : result.type === 'success'
      ? result.data?.idToken
      : result.idToken ?? result.data?.idToken;
  if (!idToken) throw new Error('Google sign-in did not return an ID token.');
  const credential = GoogleAuthProvider.credential(idToken);
  await signInWithCredential(getFirebaseAuth(), credential);
}

export async function signOutWithGoogle(): Promise<void> {
  try {
    await GoogleSignin.signOut();
  } finally {
    if (isFirebaseConfigured) await signOut(getFirebaseAuth());
  }
}
