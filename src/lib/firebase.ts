import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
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
import { sanitizeFirestorePayload } from '../utils/incidentLogic';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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

export async function signInWithGooglePopup(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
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
      const records: IncidentRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id ?? docSnap.id),
          ownerId: String(d.ownerId ?? uid),
          title: String(d.title ?? 'Untitled Incident'),
          description: String(d.description ?? ''),
          category: d.category,
          priority: d.priority,
          priorityExplanation: String(d.priorityExplanation ?? ''),
          status: d.status,
          locationText: String(d.locationText ?? ''),
          hasCoordinates: Boolean(d.hasCoordinates),
          ...(typeof d.latitude === 'number' ? { latitude: d.latitude } : {}),
          ...(typeof d.longitude === 'number' ? { longitude: d.longitude } : {}),
          incidentType: String(d.incidentType ?? ''),
          summary: String(d.summary ?? ''),
          potentialHazards: Array.isArray(d.potentialHazards) ? d.potentialHazards : [],
          availableEvidence: Array.isArray(d.availableEvidence) ? d.availableEvidence : [],
          missingInformation: Array.isArray(d.missingInformation) ? d.missingInformation : [],
          uncertainties: Array.isArray(d.uncertainties) ? d.uncertainties : [],
          recommendedActions: Array.isArray(d.recommendedActions) ? d.recommendedActions : [],
          officialResources: Array.isArray(d.officialResources) ? d.officialResources : [],
          coordinatorNotes: String(d.coordinatorNotes ?? ''),
          ...(typeof d.audioTranscript === 'string' ? { audioTranscript: d.audioTranscript } : {}),
          hasImageAttachment: Boolean(d.hasImageAttachment),
          isDemo: false,
          createdAt: timestampToIso(d.createdAt),
          updatedAt: timestampToIso(d.updatedAt),
        };
      });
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
  updates: Partial<
    Pick<
      IncidentRecord,
      | 'title'
      | 'description'
      | 'category'
      | 'locationText'
      | 'hasCoordinates'
      | 'latitude'
      | 'longitude'
      | 'coordinatorNotes'
      | 'status'
      | 'priority'
      | 'priorityExplanation'
    >
  >
): Promise<void> {
  const path = `incidents/${incidentId}`;
  try {
    const cleanUpdates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    for (const [key, val] of Object.entries(updates)) {
      if (val !== undefined) {
        cleanUpdates[key] = val;
      }
    }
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

    const initial: UserPreferences = {
      displayName: (user.displayName || defaults.displayName).slice(0, 100),
      defaultRegion: defaults.defaultRegion,
      showDemoData: defaults.showDemoData,
      highlightUncertainties: defaults.highlightUncertainties,
    };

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
    await updateDoc(doc(db, 'users', uid), {
      displayName: prefs.displayName.slice(0, 100) || 'Coordinator',
      defaultRegion: prefs.defaultRegion.slice(0, 80) || 'United States',
      showDemoData: Boolean(prefs.showDemoData),
      highlightUncertainties: Boolean(prefs.highlightUncertainties),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
