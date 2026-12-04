import { initializeApp, getApps } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import sheetsOAuthConfig from '../../sheets-oauth-config.json';

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) },
  firebaseConfig.firestoreDatabaseId
);
export const auth = getAuth(app);

const primaryGoogleProvider = new GoogleAuthProvider();

// Secondary Firebase app strictly for Google Sheets OAuth scope consent
const sheetsApp =
  getApps().find((a) => a.name === 'sheets-oauth') ??
  initializeApp(sheetsOAuthConfig, 'sheets-oauth');
const sheetsAuth = getAuth(sheetsApp);
const sheetsProvider = new GoogleAuthProvider();
sheetsProvider.addScope('https://www.googleapis.com/auth/spreadsheets');

// Strictly in-memory token cache (never localStorage or sessionStorage)
let cachedSheetsToken: string | null = null;
let cachedSheetsEmail: string | null = null;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration: client is offline.');
    }
  }
}

void testConnection();

export function subscribeAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedSheetsToken = null;
      cachedSheetsEmail = null;
    }
    callback(user);
  });
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, primaryGoogleProvider);
  return result.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  return result.user;
}

export async function registerWithEmail(
  email: string,
  password: string,
  displayName?: string
): Promise<User> {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName && displayName.trim()) {
    await updateProfile(result.user, { displayName: displayName.trim().slice(0, 100) });
  }
  await sendEmailVerification(result.user).catch(() => {});
  return result.user;
}

export async function resendVerificationEmail(): Promise<void> {
  if (auth.currentUser) {
    await sendEmailVerification(auth.currentUser);
  }
}

export async function signOutGoogle(): Promise<void> {
  cachedSheetsToken = null;
  cachedSheetsEmail = null;
  await Promise.all([signOut(auth), signOut(sheetsAuth).catch(() => {})]);
}

export async function connectGoogleSheetsOAuth(): Promise<{ accessToken: string; email: string | null }> {
  const result = await signInWithPopup(sheetsAuth, sheetsProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Failed to obtain Google Sheets OAuth access token.');
  }
  cachedSheetsToken = credential.accessToken;
  cachedSheetsEmail = result.user.email;
  return { accessToken: cachedSheetsToken, email: cachedSheetsEmail };
}

export function getSheetsToken(): string | null {
  return cachedSheetsToken;
}

export function getSheetsEmail(): string | null {
  return cachedSheetsEmail;
}

export function disconnectGoogleSheets(): void {
  cachedSheetsToken = null;
  cachedSheetsEmail = null;
  void signOut(sheetsAuth).catch(() => {});
}
