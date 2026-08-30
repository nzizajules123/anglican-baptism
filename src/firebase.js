import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword as fbSignInWithEmailAndPassword,
  createUserWithEmailAndPassword as fbCreateUserWithEmailAndPassword,
  signOut as fbSignOut,
  onAuthStateChanged as fbOnAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import {
  getDatabase,
  ref as rtdbRef,
  set as rtdbSet,
  push as rtdbPush,
  update as rtdbUpdate,
  remove as rtdbRemove,
  get as rtdbGet,
  onValue as rtdbOnValue,
} from 'firebase/database';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || 'https://anglican-baptism-default-rtdb.firebaseio.com',
};

// Initialize Firebase App
export const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const db = getFirestore(app);
export const rtdb = getDatabase(app);

const BAPTISM_COLLECTION = 'baptismRecords';
const STORAGE_KEY_FALLBACK = 'ear_baptism_dynamic_store_v3';

// Helper for local resilience mirror
function getLocalFallbackRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_FALLBACK);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalFallbackRecords(records) {
  try {
    localStorage.setItem(STORAGE_KEY_FALLBACK, JSON.stringify(records));
  } catch {}
}

/**
 * Real-time listener for baptism records.
 * Prioritizes Firestore, falls back to Realtime Database or local mirror if permissions are pending.
 */
export function subscribeToBaptismRecords(onRecordsChanged, onError) {
  let isUsingRtdb = false;
  let rtdbUnsub = null;

  const recordsRef = collection(db, BAPTISM_COLLECTION);
  let q;
  try {
    q = query(recordsRef, orderBy('createdAt', 'desc'));
  } catch {
    q = recordsRef;
  }

  // Attempt Firestore subscription
  const firestoreUnsub = onSnapshot(
    q,
    (snapshot) => {
      const records = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          ...data,
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : data.createdAt,
          updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : data.updatedAt,
          dateOfBirth: data.dateOfBirth?.toDate ? data.dateOfBirth.toDate().toISOString() : data.dateOfBirth,
          dateOfBaptism: data.dateOfBaptism?.toDate ? data.dateOfBaptism.toDate().toISOString() : data.dateOfBaptism,
        };
      });

      records.sort(
        (a, b) => new Date(b.dateOfBaptism || b.createdAt || 0) - new Date(a.dateOfBaptism || a.createdAt || 0)
      );

      saveLocalFallbackRecords(records);
      onRecordsChanged(records, 'firestore');
    },
    (err) => {
      console.warn('Firestore subscription permission notice:', err.message);

      // If Firestore has permission restriction, fallback gracefully to Realtime Database
      if (!isUsingRtdb) {
        isUsingRtdb = true;
        try {
          const dbRef = rtdbRef(rtdb, 'baptismRecords');
          rtdbUnsub = rtdbOnValue(
            dbRef,
            (snapshot) => {
              const val = snapshot.val() || {};
              const records = Object.keys(val).map((k) => ({
                id: k,
                ...val[k],
              }));
              records.sort(
                (a, b) => new Date(b.dateOfBaptism || b.createdAt || 0) - new Date(a.dateOfBaptism || a.createdAt || 0)
              );
              saveLocalFallbackRecords(records);
              onRecordsChanged(records, 'rtdb');
            },
            (rtdbErr) => {
              console.warn('RTDB subscription notice:', rtdbErr.message);
              // Fallback to local memory mirror so user can still operate seamlessly
              const fallback = getLocalFallbackRecords();
              onRecordsChanged(fallback, 'local');
              if (onError) onError(err);
            }
          );
        } catch {
          const fallback = getLocalFallbackRecords();
          onRecordsChanged(fallback, 'local');
          if (onError) onError(err);
        }
      }
    }
  );

  return () => {
    try {
      if (firestoreUnsub) firestoreUnsub();
    } catch {}
    try {
      if (rtdbUnsub) rtdbUnsub();
    } catch {}
  };
}

/**
 * Looks up a single baptism record by its unique access code.
 */
export async function getBaptismRecordByCode(code) {
  const formattedCode = (code || '').trim().toUpperCase();
  if (!formattedCode) {
    throw new Error('A valid record code is required.');
  }

  // 1. Try Firestore
  try {
    const q = query(collection(db, BAPTISM_COLLECTION), where('accessCode', '==', formattedCode));
    const snapshot = await getDocs(q);

    if (!snapshot.empty) {
      const docSnap = snapshot.docs[0];
      const data = docSnap.data();
      return {
        id: docSnap.id,
        ...data,
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : data.createdAt,
        updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : data.updatedAt,
        dateOfBirth: data.dateOfBirth?.toDate ? data.dateOfBirth.toDate().toISOString() : data.dateOfBirth,
        dateOfBaptism: data.dateOfBaptism?.toDate ? data.dateOfBaptism.toDate().toISOString() : data.dateOfBaptism,
      };
    }
  } catch (firestoreErr) {
    console.warn('Firestore code lookup bypassed:', firestoreErr.message);
  }

  // 2. Try Realtime Database
  try {
    const snapshot = await rtdbGet(rtdbRef(rtdb, 'baptismRecords'));
    if (snapshot.exists()) {
      const val = snapshot.val();
      const matchKey = Object.keys(val).find((k) => val[k].accessCode?.toUpperCase() === formattedCode);
      if (matchKey) {
        return { id: matchKey, ...val[matchKey] };
      }
    }
  } catch (rtdbErr) {
    console.warn('RTDB code lookup bypassed:', rtdbErr.message);
  }

  // 3. Try local mirror
  const localList = getLocalFallbackRecords();
  const match = localList.find((r) => r.accessCode?.toUpperCase() === formattedCode);
  if (match) {
    return match;
  }

  const error = new Error('No baptism record found with this code.');
  error.code = 'not-found';
  throw error;
}

/**
 * Generates the next sequential unique baptism record code (EAR-XXXX).
 */
export async function generateBaptismCode() {
  let existingCodes = new Set();

  try {
    const snapshot = await getDocs(collection(db, BAPTISM_COLLECTION));
    snapshot.docs.forEach((d) => existingCodes.add(d.data().accessCode));
  } catch {
    try {
      const rtdbSnap = await rtdbGet(rtdbRef(rtdb, 'baptismRecords'));
      if (rtdbSnap.exists()) {
        const val = rtdbSnap.val();
        Object.values(val).forEach((item) => existingCodes.add(item.accessCode));
      }
    } catch {
      const localList = getLocalFallbackRecords();
      localList.forEach((item) => existingCodes.add(item.accessCode));
    }
  }

  let counter = existingCodes.size + 1;
  let code = `EAR-${String(counter).padStart(4, '0')}`;

  while (existingCodes.has(code)) {
    counter++;
    code = `EAR-${String(counter).padStart(4, '0')}`;
  }

  return { code };
}

/**
 * Creates a new baptism record across Firestore, RTDB, and local mirror.
 */
export async function createBaptismRecord(data) {
  const accessCode = (data.accessCode || '').trim().toUpperCase();
  const fullName = (data.fullName || '').trim();
  const dateOfBaptism = data.dateOfBaptism;

  if (!accessCode || !fullName || !dateOfBaptism) {
    throw new Error('Record code, full name, and date of baptism are required.');
  }

  const newRecord = {
    accessCode,
    fullName,
    dateOfBirth: data.dateOfBirth || null,
    placeOfBirth: (data.placeOfBirth || '').trim(),
    dateOfBaptism: data.dateOfBaptism || null,
    placeOfBaptism: (data.placeOfBaptism || '').trim(),
    fatherName: (data.fatherName || '').trim(),
    motherName: (data.motherName || '').trim(),
    officiant: (data.officiant || '').trim(),
    registryNumber: (data.registryNumber || '').trim(),
    isArchived: Boolean(data.isArchived),
    createdAt: new Date().toISOString(),
  };

  let savedId = null;

  // 1. Try Firestore
  try {
    const docData = {
      ...newRecord,
      dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
      dateOfBaptism: new Date(dateOfBaptism),
      createdAt: serverTimestamp(),
    };
    const docRef = await addDoc(collection(db, BAPTISM_COLLECTION), docData);
    savedId = docRef.id;
  } catch (fsErr) {
    console.warn('Firestore write notice:', fsErr.message);
  }

  // 2. Try Realtime Database
  try {
    const newRef = rtdbPush(rtdbRef(rtdb, 'baptismRecords'));
    await rtdbSet(newRef, newRecord);
    if (!savedId) savedId = newRef.key;
  } catch (rtdbErr) {
    console.warn('RTDB write notice:', rtdbErr.message);
  }

  // 3. Update local fallback mirror
  const current = getLocalFallbackRecords();
  const id = savedId || 'rec-' + Date.now();
  const fullRecord = { id, ...newRecord };
  saveLocalFallbackRecords([fullRecord, ...current]);

  return { id };
}

/**
 * Updates an existing baptism record.
 */
export async function updateBaptismRecord(id, data) {
  if (!id) {
    throw new Error('A record ID is required to update.');
  }

  const updates = {
    fullName: data.fullName !== undefined ? data.fullName.trim() : undefined,
    dateOfBirth: data.dateOfBirth || null,
    placeOfBirth: data.placeOfBirth !== undefined ? data.placeOfBirth.trim() : undefined,
    dateOfBaptism: data.dateOfBaptism || undefined,
    placeOfBaptism: data.placeOfBaptism !== undefined ? data.placeOfBaptism.trim() : undefined,
    fatherName: data.fatherName !== undefined ? data.fatherName.trim() : undefined,
    motherName: data.motherName !== undefined ? data.motherName.trim() : undefined,
    officiant: data.officiant !== undefined ? data.officiant.trim() : undefined,
    registryNumber: data.registryNumber !== undefined ? data.registryNumber.trim() : undefined,
    isArchived: Boolean(data.isArchived),
    updatedAt: new Date().toISOString(),
  };

  Object.keys(updates).forEach((k) => updates[k] === undefined && delete updates[k]);

  // Firestore update
  try {
    const docRef = doc(db, BAPTISM_COLLECTION, id);
    await updateDoc(docRef, updates);
  } catch (fsErr) {
    console.warn('Firestore update notice:', fsErr.message);
  }

  // RTDB update
  try {
    await rtdbUpdate(rtdbRef(rtdb, `baptismRecords/${id}`), updates);
  } catch (rtdbErr) {
    console.warn('RTDB update notice:', rtdbErr.message);
  }

  // Local mirror update
  const current = getLocalFallbackRecords();
  const updatedList = current.map((r) => (r.id === id ? { ...r, ...updates } : r));
  saveLocalFallbackRecords(updatedList);

  return { id };
}

/**
 * Deletes a baptism record.
 */
export async function deleteBaptismRecord(id) {
  if (!id) {
    throw new Error('A record ID is required to delete.');
  }

  try {
    await deleteDoc(doc(db, BAPTISM_COLLECTION, id));
  } catch (fsErr) {
    console.warn('Firestore delete notice:', fsErr.message);
  }

  try {
    await rtdbRemove(rtdbRef(rtdb, `baptismRecords/${id}`));
  } catch (rtdbErr) {
    console.warn('RTDB delete notice:', rtdbErr.message);
  }

  const current = getLocalFallbackRecords();
  const filtered = current.filter((r) => r.id !== id);
  saveLocalFallbackRecords(filtered);

  return { id, success: true };
}

// ==========================================
// Authentication Helpers
// ==========================================

export function onAuthStateChanged(authInstance, callback) {
  return fbOnAuthStateChanged(authInstance || auth, callback);
}

export async function signInWithEmailAndPassword(authInstance, email, password) {
  return fbSignInWithEmailAndPassword(authInstance || auth, email, password);
}

export async function createUserWithEmailAndPassword(authInstance, email, password) {
  return fbCreateUserWithEmailAndPassword(authInstance || auth, email, password);
}

export async function signOut(authInstance) {
  return fbSignOut(authInstance || auth);
}
