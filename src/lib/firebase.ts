import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  inMemoryPersistence,
  setPersistence,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { IncidentRecord, UserPreferences } from '../types/incident';
import { formatFirebaseAuthError, isFirebaseAuthConfigValid } from '../utils/authErrors';
import {
  normalizeFirestoreIncidentDoc,
  parseTimestampMs,
  sanitizeFirestorePayload,
  sanitizeFirestoreUpdatePayload,
  sanitizeUserPreferencesInput,
  type EditableIncidentFields,
} from '../utils/incidentLogic';

export const firebaseConfigReady = isFirebaseAuthConfigValid(firebaseConfig);
if (!firebaseConfigReady) {
  console.error('Firebase client configuration is incomplete or contains placeholder values.');
}

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('profile');
googleProvider.addScope('email');
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Ensure auth session persistence is explicitly configured before login
export const authPersistenceReady: Promise<void> = (async () => {
  try {
    await setPersistence(auth, browserLocalPersistence);
  } catch (localErr) {
    console.warn('Local auth persistence unavailable, falling back to session persistence:', localErr);
    try {
      await setPersistence(auth, browserSessionPersistence);
    } catch {
      await setPersistence(auth, inMemoryPersistence).catch(() => undefined);
    }
  }
})();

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
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

let pendingSignIn: Promise<User> | null = null;

export async function signInWithGooglePopup(): Promise<User> {
  if (!firebaseConfigReady) {
    throw new Error(
      'Firebase configuration is incomplete. Verify firebase-applet-config.json before signing in.'
    );
  }

  if (pendingSignIn) {
    return pendingSignIn;
  }

  pendingSignIn = (async () => {
    try {
      await authPersistenceReady;
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (err) {
      const friendlyMessage = formatFirebaseAuthError(err);
      const wrapped = new Error(friendlyMessage);
      if (err && typeof err === 'object' && 'code' in err) {
        (wrapped as Error & { code?: unknown }).code = (err as { code?: unknown }).code;
      }
      throw wrapped;
    } finally {
      pendingSignIn = null;
    }
  })();

  return pendingSignIn;
}

export async function signOutUser(): Promise<void> {
  try {
    await signOut(auth);
  } catch (err) {
    throw new Error(formatFirebaseAuthError(err));
  }
}

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (
    val &&
    typeof val === 'object' &&
    'toDate' in val &&
    typeof (val as { toDate: unknown }).toDate === 'function'
  ) {
    const dt = (val as { toDate: () => Date }).toDate();
    if (dt instanceof Date && Number.isFinite(dt.getTime())) {
      return dt.toISOString();
    }
  }
  const ms = parseTimestampMs(val);
  if (Number.isFinite(ms)) {
    return new Date(ms).toISOString();
  }
  return new Date().toISOString();
}

export function subscribeUserIncidents(
  uid: string,
  onData: (incidents: IncidentRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'incidents';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const records: IncidentRecord[] = snapshot.docs.map((docSnap) =>
        normalizeFirestoreIncidentDoc(
          docSnap.id,
          docSnap.data() as Record<string, unknown>,
          uid,
          timestampToIso
        )
      );
      onData(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createFirestoreIncident(
  record: IncidentRecord,
  uid: string
): Promise<void> {
  const path = `incidents/${record.id}`;
  try {
    const payload = sanitizeFirestorePayload(record, uid);
    await setDoc(doc(db, 'incidents', record.id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFirestoreIncident(
  incidentId: string,
  updates: EditableIncidentFields
): Promise<void> {
  const path = `incidents/${incidentId}`;
  try {
    const sanitized = sanitizeFirestoreUpdatePayload(incidentId, updates);
    const cleanUpdates: Record<string, unknown> = {
      ...sanitized,
      updatedAt: serverTimestamp(),
    };
    if (updates.hasCoordinates === false) {
      cleanUpdates.latitude = deleteField();
      cleanUpdates.longitude = deleteField();
    }
    await updateDoc(doc(db, 'incidents', incidentId), cleanUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFirestoreIncident(incidentId: string): Promise<void> {
  const path = `incidents/${incidentId}`;
  try {
    await deleteDoc(doc(db, 'incidents', incidentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadOrCreateUserPreferences(
  user: User,
  defaults: UserPreferences
): Promise<UserPreferences> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      return {
        displayName: String(d.displayName ?? defaults.displayName),
        defaultRegion: String(d.defaultRegion ?? defaults.defaultRegion),
        showDemoData: typeof d.showDemoData === 'boolean' ? d.showDemoData : defaults.showDemoData,
        highlightUncertainties:
          typeof d.highlightUncertainties === 'boolean'
            ? d.highlightUncertainties
            : defaults.highlightUncertainties,
      };
    }

    const initial = sanitizeUserPreferencesInput({
      displayName: user.displayName || defaults.displayName,
      defaultRegion: defaults.defaultRegion,
      showDemoData: defaults.showDemoData,
      highlightUncertainties: defaults.highlightUncertainties,
    });

    await setDoc(ref, {
      uid: user.uid,
      ...initial,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return initial;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserPreferences(
  uid: string,
  prefs: UserPreferences
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const sanitized = sanitizeUserPreferencesInput(prefs);
    const ref = doc(db, 'users', uid);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        uid,
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
