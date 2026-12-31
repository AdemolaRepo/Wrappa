import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { OutputFormat, QuietWrappedRecap } from '../types/quietwrapped';
import { OperationType, db, handleFirestoreError } from './firebase';
import {
  buildFirestoreFeedbackPayload,
  buildFirestoreUserPayload,
  buildFirestoreWrapPayload,
  generateSafeDocId,
  isValidFirestoreId,
  type SavedWrapRecord,
} from './firebaseSanitize';

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

/**
 * Sync the authenticated Google user's private profile into /users/{uid}.
 * Skips no-op writes to conserve Firestore daily write units.
 */
export async function syncUserProfile(user: User): Promise<void> {
  if (!user.uid || !user.email || !user.emailVerified) return;

  const docPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const payload = buildFirestoreUserPayload({
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
  });

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }

  if (!existingSnap.exists()) {
    try {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
    return;
  }

  const prev = existingSnap.data();
  const changed =
    prev.displayName !== payload.displayName ||
    prev.email !== payload.email ||
    (prev.photoURL ?? undefined) !== payload.photoURL;

  if (!changed) return;

  const patch: Record<string, unknown> = {
    displayName: payload.displayName,
    email: payload.email,
    updatedAt: serverTimestamp(),
  };
  if (payload.photoURL) {
    patch.photoURL = payload.photoURL;
  }

  try {
    await updateDoc(ref, patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

/**
 * Fetch up to 25 saved wraps belonging strictly to the signed-in owner.
 */
export async function listUserWraps(uid: string): Promise<SavedWrapRecord[]> {
  if (!isValidFirestoreId(uid)) return [];
  const path = 'wraps';

  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(25));
    const snap = await getDocs(q);
    const items: SavedWrapRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: typeof data.id === 'string' ? data.id : d.id,
        ownerId: String(data.ownerId ?? uid),
        title: String(data.title ?? 'Untitled Wrap'),
        scopeLabel: String(data.scopeLabel ?? 'WRAPPA'),
        sourcesLabel: String(data.sourcesLabel ?? 'Saved Wrap'),
        outputFormat: (data.outputFormat as OutputFormat) || 'slides',
        profile: data.profile as SavedWrapRecord['profile'],
        metrics: data.metrics as SavedWrapRecord['metrics'],
        slides: Array.isArray(data.slides) ? (data.slides as SavedWrapRecord['slides']) : [],
        standout_post: String(data.standout_post ?? ''),
        createdAtMs: timestampToMs(data.createdAt),
        updatedAtMs: timestampToMs(data.updatedAt),
      };
    });

    items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Create or update a user's saved wrap in Cloud Firestore (base64 slide images are stripped).
 */
export async function saveWrapToCloud(params: {
  existingWrapId?: string | null;
  ownerId: string;
  recap: QuietWrappedRecap;
  sourcesLabel: string;
  outputFormat: OutputFormat;
}): Promise<SavedWrapRecord> {
  const isUpdate = Boolean(params.existingWrapId && isValidFirestoreId(params.existingWrapId));
  const wrapId = isUpdate ? (params.existingWrapId as string) : generateSafeDocId('wrap');
  const docPath = `wraps/${wrapId}`;
  const ref = doc(db, 'wraps', wrapId);

  const sanitized = buildFirestoreWrapPayload({
    id: wrapId,
    ownerId: params.ownerId,
    recap: params.recap,
    sourcesLabel: params.sourcesLabel,
    outputFormat: params.outputFormat,
  });

  if (isUpdate) {
    try {
      await updateDoc(ref, {
        title: sanitized.title,
        scopeLabel: sanitized.scopeLabel,
        sourcesLabel: sanitized.sourcesLabel,
        outputFormat: sanitized.outputFormat,
        profile: sanitized.profile,
        metrics: sanitized.metrics,
        slides: sanitized.slides,
        standout_post: sanitized.standout_post,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
  } else {
    try {
      await setDoc(ref, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
  }

  const now = Date.now();
  return {
    ...sanitized,
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export async function deleteWrapFromCloud(wrapId: string): Promise<void> {
  if (!isValidFirestoreId(wrapId)) return;
  const docPath = `wraps/${wrapId}`;
  try {
    await deleteDoc(doc(db, 'wraps', wrapId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function saveFeedbackToCloud(params: {
  ownerId: string;
  rating: number;
  comment: string;
  scopeLabel: string;
}): Promise<void> {
  const feedbackId = generateSafeDocId('fb');
  const docPath = `feedback/${feedbackId}`;
  const sanitized = buildFirestoreFeedbackPayload(params);

  try {
    await setDoc(doc(db, 'feedback', feedbackId), {
      ...sanitized,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}
