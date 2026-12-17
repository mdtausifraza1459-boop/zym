import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  sendEmailVerification,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
  type FirestoreSettings,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { UserRole } from '../types';

export const SUPER_ADMIN_EMAIL = 'mdtausifraza1459@gmail.com';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

function createDb() {
  if (typeof window === 'undefined') {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
  try {
    const settings = {
      experimentalForceLongPolling: true,
      useFetchStreams: false,
    } as FirestoreSettings;
    return initializeFirestore(app, settings, firebaseConfig.firestoreDatabaseId);
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createDb();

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
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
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
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (Firestore client offline).');
    }
  }
}

export function isValidFirestoreId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export function sanitizeField(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export interface FirestoreUserProfile {
  uid: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  mustChangePassword: boolean;
  linkedMemberId?: string;
  linkedTrainerId?: string;
}

export async function syncVerifiedUserToFirestore(
  firebaseUser: FirebaseUser,
  extra?: { fullName?: string; phone?: string }
): Promise<FirestoreUserProfile | null> {
  if (!firebaseUser.emailVerified || !firebaseUser.email) {
    return null;
  }

  const uid = firebaseUser.uid;
  if (!isValidFirestoreId(uid)) {
    throw new Error('Invalid Firebase UID format.');
  }

  const email = sanitizeField(firebaseUser.email.toLowerCase(), 160);
  const isOwnerEmail = email === SUPER_ADMIN_EMAIL;
  const userDocRef = doc(db, 'users', uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(userDocRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  if (existingSnap.exists()) {
    const data = existingSnap.data();
    // Preserve existing Super Admin or user profile; never recreate duplicates
    if (isOwnerEmail) {
      const adminRef = doc(db, 'admins', uid);
      try {
        const adminSnap = await getDoc(adminRef);
        if (!adminSnap.exists()) {
          await setDoc(adminRef, {
            uid,
            email,
            fullName: sanitizeField(String(data.fullName || firebaseUser.displayName || 'Gym Owner'), 120),
            role: 'SUPER_ADMIN',
            isActive: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `admins/${uid}`);
      }
    }

    return {
      uid,
      fullName: String(data.fullName || firebaseUser.displayName || 'Member'),
      email: String(data.email || email),
      role: (data.role as UserRole) || (isOwnerEmail ? 'SUPER_ADMIN' : 'MEMBER'),
      isActive: data.isActive !== false,
      mustChangePassword: Boolean(data.mustChangePassword),
      linkedMemberId: data.linkedMemberId ? String(data.linkedMemberId) : undefined,
      linkedTrainerId: data.linkedTrainerId ? String(data.linkedTrainerId) : undefined,
    };
  }

  const displayName = sanitizeField(
    extra?.fullName || firebaseUser.displayName || email.split('@')[0] || 'Member',
    120
  );
  const isPasswordProvider = firebaseUser.providerData.some((p) => p.providerId === 'password');

  if (isOwnerEmail) {
    const adminRef = doc(db, 'admins', uid);
    try {
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists()) {
        await setDoc(adminRef, {
          uid,
          email,
          fullName: displayName,
          role: 'SUPER_ADMIN',
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `admins/${uid}`);
    }

    const mustChangePassword = isPasswordProvider;
    try {
      await setDoc(userDocRef, {
        uid,
        fullName: displayName,
        email,
        role: 'SUPER_ADMIN',
        isActive: true,
        mustChangePassword,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
    }

    return {
      uid,
      fullName: displayName,
      email,
      role: 'SUPER_ADMIN',
      isActive: true,
      mustChangePassword,
    };
  }

  // Standard public self-registration: ALWAYS MEMBER role, NEVER privileged
  try {
    await setDoc(userDocRef, {
      uid,
      fullName: displayName,
      email,
      role: 'MEMBER',
      isActive: true,
      mustChangePassword: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
  }

  if (extra?.phone) {
    try {
      await setDoc(doc(db, 'users', uid, 'private', 'info'), {
        uid,
        phone: sanitizeField(extra.phone, 40),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}/private/info`);
    }
  }

  return {
    uid,
    fullName: displayName,
    email,
    role: 'MEMBER',
    isActive: true,
    mustChangePassword: false,
  };
}

export async function clearMustChangePasswordInFirestore(uid: string): Promise<void> {
  if (!isValidFirestoreId(uid)) return;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        mustChangePassword: false,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function provisionStaffFirebaseAccount(params: {
  email: string;
  password: string;
  fullName: string;
  role: UserRole;
}): Promise<{ uid: string | null; warning?: string }> {
  const cleanEmail = sanitizeField(params.email.toLowerCase(), 160);
  const cleanName = sanitizeField(params.fullName, 120);

  // Use a secondary Firebase App instance so the Super Admin stays signed in
  const provisionerName = 'vortex-staff-provisioner';
  const secondaryApp = getApps().find((a) => a.name === provisionerName) || initializeApp(firebaseConfig, provisionerName);
  const secondaryAuth = getAuth(secondaryApp);

  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, params.password);
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Verification email send is best-effort
    }
    const newUid = cred.user.uid;
    await firebaseSignOut(secondaryAuth);

    // Sync user and admin registry documents in Firestore as active SUPER_ADMIN
    if (auth.currentUser?.emailVerified && isValidFirestoreId(newUid)) {
      await setDoc(doc(db, 'users', newUid), {
        uid: newUid,
        fullName: cleanName,
        email: cleanEmail,
        role: params.role,
        isActive: true,
        mustChangePassword: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (params.role === 'ADMIN' || params.role === 'SUPER_ADMIN') {
        await setDoc(doc(db, 'admins', newUid), {
          uid: newUid,
          email: cleanEmail,
          fullName: cleanName,
          role: params.role,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    return { uid: newUid };
  } catch (err: unknown) {
    const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: string }).code) : '';
    if (code === 'auth/email-already-in-use') {
      return {
        uid: null,
        warning: 'Email already exists in Firebase Authentication; role assignment saved in club registry.',
      };
    }
    if (code === 'auth/operation-not-allowed') {
      return {
        uid: null,
        warning:
          'Role saved in club registry. Enable Email/Password in Firebase Console to allow password sign-in, or let this user sign in via Google.',
      };
    }
    throw err;
  }
}

export async function syncAdminUpdateInFirestore(params: {
  uid?: string;
  email: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
}): Promise<void> {
  if (!params.uid || !isValidFirestoreId(params.uid) || !auth.currentUser?.emailVerified) return;

  const userRef = doc(db, 'users', params.uid);
  const adminRef = doc(db, 'admins', params.uid);

  try {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      await updateDoc(userRef, {
        fullName: sanitizeField(params.fullName, 120),
        role: params.role,
        isActive: params.isActive,
        updatedAt: serverTimestamp(),
      });
    }

    const adminSnap = await getDoc(adminRef);
    if (params.role === 'ADMIN' || params.role === 'SUPER_ADMIN') {
      if (adminSnap.exists()) {
        await updateDoc(adminRef, {
          fullName: sanitizeField(params.fullName, 120),
          role: params.role,
          isActive: params.isActive,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(adminRef, {
          uid: params.uid,
          email: sanitizeField(params.email.toLowerCase(), 160),
          fullName: sanitizeField(params.fullName, 120),
          role: params.role,
          isActive: params.isActive,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else if (adminSnap.exists() && params.uid !== auth.currentUser.uid) {
      await deleteDoc(adminRef);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function removeAdminInFirestore(uid?: string): Promise<void> {
  if (!uid || !isValidFirestoreId(uid) || !auth.currentUser?.emailVerified || uid === auth.currentUser.uid) {
    return;
  }
  try {
    const adminRef = doc(db, 'admins', uid);
    const adminSnap = await getDoc(adminRef);
    if (adminSnap.exists()) {
      await deleteDoc(adminRef);
    }
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      await deleteDoc(userRef);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
  }
}
