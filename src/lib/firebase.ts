import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  sanitizeReportForFirestore,
  type VerificationReport,
} from './verificationTypes';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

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
  path: string | null,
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

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration: client is offline.');
    }
  }
}

void testConnection();

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogleAccount(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function saveVerificationReportToCloud(
  report: VerificationReport,
  uid: string,
): Promise<void> {
  const docId = report.id.replace(/[^a-zA-Z0-9_\-]/g, '-');
  const path = `verifications/${docId}`;
  try {
    const sanitized = sanitizeReportForFirestore(report, uid);
    await setDoc(doc(db, 'verifications', docId), {
      ...sanitized,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadVerificationHistoryFromCloud(uid: string): Promise<VerificationReport[]> {
  const path = 'verifications';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50),
    );
    const snapshot = await getDocs(q);
    const reports: VerificationReport[] = [];

    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      reports.push({
        id: docSnap.id,
        inputType: data.inputType,
        submittedInput: data.submittedInput,
        sourceUrl: data.sourceUrl,
        imageMimeType: data.imageMimeType,
        verdict: data.verdict,
        confidenceLevel: data.confidenceLevel,
        confidencePercentage: data.confidencePercentage,
        summaryExplanation: data.summaryExplanation,
        contextSummary: data.contextSummary,
        extractedClaims: Array.isArray(data.extractedClaims) ? data.extractedClaims : [],
        entities: data.entities ?? { names: [], organizations: [], locations: [], dates: [] },
        supportingEvidence: Array.isArray(data.supportingEvidence) ? data.supportingEvidence : [],
        contradictingEvidence: Array.isArray(data.contradictingEvidence) ? data.contradictingEvidence : [],
        missingEvidence: Array.isArray(data.missingEvidence) ? data.missingEvidence : [],
        sources: Array.isArray(data.sources) ? data.sources : [],
        imageFindings: data.imageFindings,
        verifiedAt: data.verifiedAt,
        ownerId: data.ownerId,
      });
    });

    reports.sort((a, b) => new Date(b.verifiedAt).getTime() - new Date(a.verifiedAt).getTime());
    return reports;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteVerificationReportFromCloud(reportId: string): Promise<void> {
  const docId = reportId.replace(/[^a-zA-Z0-9_\-]/g, '-');
  const path = `verifications/${docId}`;
  try {
    await deleteDoc(doc(db, 'verifications', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
