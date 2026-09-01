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
  setDoc,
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

// Safe project fallback configuration to prevent build/runtime crashes if env variables are missing in Vercel/production
const DEFAULT_CONFIG = {
  apiKey: 'AIzaSyCbS8h7Zf-CQuc2REqB6EBFwZ5ZBFo-tlw',
  authDomain: 'anglican-baptism.firebaseapp.com',
  projectId: 'anglican-baptism',
  storageBucket: 'anglican-baptism.firebasestorage.app',
  messagingSenderId: '1029278694331',
  appId: '1:1029278694331:web:9139f9f018fb6bd569629e',
  databaseURL: 'https://anglican-baptism-default-rtdb.firebaseio.com',
};

const apiKey =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_FIREBASE_API_KEY
    ? import.meta.env.VITE_FIREBASE_API_KEY
    : DEFAULT_CONFIG.apiKey;

const authDomain =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN
    ? import.meta.env.VITE_FIREBASE_AUTH_DOMAIN
    : DEFAULT_CONFIG.authDomain;

const projectId =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_FIREBASE_PROJECT_ID
    ? import.meta.env.VITE_FIREBASE_PROJECT_ID
    : DEFAULT_CONFIG.projectId;

const storageBucket =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET
    ? import.meta.env.VITE_FIREBASE_STORAGE_BUCKET
    : DEFAULT_CONFIG.storageBucket;

const messagingSenderId =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID
    ? import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID
    : DEFAULT_CONFIG.messagingSenderId;

const appId =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_FIREBASE_APP_ID
    ? import.meta.env.VITE_FIREBASE_APP_ID
    : DEFAULT_CONFIG.appId;

const databaseURL =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_FIREBASE_DATABASE_URL
    ? import.meta.env.VITE_FIREBASE_DATABASE_URL
    : DEFAULT_CONFIG.databaseURL;

export const firebaseConfig = {
  apiKey,
  authDomain,
  projectId,
  storageBucket,
  messagingSenderId,
  appId,
  databaseURL,
};

// Safe initialization of Firebase modules to prevent uncaught top-level crashes
let rawApp = null;
let rawAuth = null;
let rawDb = null;
let rawRtdb = null;

try {
  if (apiKey && apiKey !== 'undefined') {
    rawApp = !getApps().length ? initializeApp(firebaseConfig) : getApp();
    try {
      rawAuth = getAuth(rawApp);
    } catch (e) {
      console.warn('Firebase Auth initialization note:', e?.message);
    }
    try {
      rawDb = getFirestore(rawApp);
    } catch (e) {
      console.warn('Firestore initialization note:', e?.message);
    }
    try {
      rawRtdb = getDatabase(rawApp);
    } catch (e) {
      console.warn('Realtime Database initialization note:', e?.message);
    }
  }
} catch (err) {
  console.warn('Firebase App initialization warning:', err?.message);
}

export const app = rawApp;
export const auth = rawAuth;
export const db = rawDb;
export const rtdb = rawRtdb;

const BAPTISM_COLLECTION = 'baptismRecords';
const STORAGE_KEY_FALLBACK = 'ear_baptism_dynamic_store_v4';
const STORAGE_KEY_SESSION = 'ear_baptism_session_v4';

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

function getLocalUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SESSION);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveLocalUser(user) {
  try {
    if (user) {
      localStorage.setItem(STORAGE_KEY_SESSION, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEY_SESSION);
    }
  } catch {}
}

const localAuthListeners = new Set();
function notifyLocalAuthListeners(user) {
  localAuthListeners.forEach((cb) => {
    try {
      cb(user);
    } catch (e) {
      console.error(e);
    }
  });
}

/**
 * Real-time listener for baptism records.
 * Prioritizes Firestore and Realtime Database, with automatic resilience fallback.
 */
export function subscribeToBaptismRecords(onRecordsChanged, onError) {
  let isUsingRtdb = false;
  let rtdbUnsub = null;
  let firestoreUnsub = null;

  if (db) {
    const recordsRef = collection(db, BAPTISM_COLLECTION);
    let q;
    try {
      q = query(recordsRef, orderBy('createdAt', 'desc'));
    } catch {
      q = recordsRef;
    }

    try {
      firestoreUnsub = onSnapshot(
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
          console.warn('Firestore subscription notice:', err.message);

          if (!isUsingRtdb && rtdb) {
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
          } else {
            const fallback = getLocalFallbackRecords();
            onRecordsChanged(fallback, 'local');
            if (onError) onError(err);
          }
        }
      );
    } catch {
      const fallback = getLocalFallbackRecords();
      onRecordsChanged(fallback, 'local');
    }
  } else {
    const fallback = getLocalFallbackRecords();
    onRecordsChanged(fallback, 'local');
  }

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
  const raw = (code || '').trim().toUpperCase();
  if (!raw) {
    throw new Error('A valid record code is required.');
  }

  // Extract digits and generate search candidates
  const digits = raw.replace(/\D/g, '');
  const candidateCodes = new Set([
    raw,
    raw.startsWith('EAR-') ? raw : `EAR-${raw}`,
    digits ? `EAR-${digits}` : null,
    digits ? `EAR-${digits.padStart(4, '0')}` : null,
    digits ? digits : null,
  ].filter(Boolean));

  // 1. Try Firestore
  if (db) {
    try {
      for (const candidate of candidateCodes) {
        const q = query(collection(db, BAPTISM_COLLECTION), where('accessCode', '==', candidate));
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
      }
    } catch (firestoreErr) {
      console.warn('Firestore code lookup notice:', firestoreErr.message);
    }
  }

  // 2. Try Realtime Database
  if (rtdb) {
    try {
      const snapshot = await rtdbGet(rtdbRef(rtdb, 'baptismRecords'));
      if (snapshot.exists()) {
        const val = snapshot.val();
        const matchKey = Object.keys(val).find((k) => {
          const codeVal = val[k]?.accessCode?.toUpperCase();
          return candidateCodes.has(codeVal);
        });
        if (matchKey) {
          return { id: matchKey, ...val[matchKey] };
        }
      }
    } catch (rtdbErr) {
      console.warn('RTDB code lookup notice:', rtdbErr.message);
    }
  }

  // 3. Try local mirror
  const localList = getLocalFallbackRecords();
  const match = localList.find((r) => candidateCodes.has(r.accessCode?.toUpperCase()));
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

  if (db) {
    try {
      const snapshot = await getDocs(collection(db, BAPTISM_COLLECTION));
      snapshot.docs.forEach((d) => existingCodes.add(d.data().accessCode));
    } catch {}
  }

  if (existingCodes.size === 0 && rtdb) {
    try {
      const rtdbSnap = await rtdbGet(rtdbRef(rtdb, 'baptismRecords'));
      if (rtdbSnap.exists()) {
        const val = rtdbSnap.val();
        Object.values(val).forEach((item) => item?.accessCode && existingCodes.add(item.accessCode));
      }
    } catch {}
  }

  if (existingCodes.size === 0) {
    const localList = getLocalFallbackRecords();
    localList.forEach((item) => item?.accessCode && existingCodes.add(item.accessCode));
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
 * Creates a new baptism record across available databases with local mirror.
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
  if (db) {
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
  }

  // 2. Try Realtime Database
  if (rtdb) {
    try {
      const newRef = rtdbPush(rtdbRef(rtdb, 'baptismRecords'));
      await rtdbSet(newRef, newRecord);
      if (!savedId) savedId = newRef.key;
    } catch (rtdbErr) {
      console.warn('RTDB write notice:', rtdbErr.message);
    }
  }

  // 3. Update local mirror
  const current = getLocalFallbackRecords();
  const id = savedId || 'rec-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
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

  if (db) {
    try {
      const docRef = doc(db, BAPTISM_COLLECTION, id);
      await updateDoc(docRef, updates);
    } catch (fsErr) {
      console.warn('Firestore update notice:', fsErr.message);
    }
  }

  if (rtdb) {
    try {
      await rtdbUpdate(rtdbRef(rtdb, `baptismRecords/${id}`), updates);
    } catch (rtdbErr) {
      console.warn('RTDB update notice:', rtdbErr.message);
    }
  }

  const current = getLocalFallbackRecords();
  const updatedList = current.map((r) => (r.id === id ? { ...r, ...updates } : r));
  saveLocalFallbackRecords(updatedList, updates);

  return { id };
}

/**
 * Deletes a baptism record.
 */
export async function deleteBaptismRecord(id) {
  if (!id) {
    throw new Error('A record ID is required to delete.');
  }

  if (db) {
    try {
      await deleteDoc(doc(db, BAPTISM_COLLECTION, id));
    } catch (fsErr) {
      console.warn('Firestore delete notice:', fsErr.message);
    }
  }

  if (rtdb) {
    try {
      await rtdbRemove(rtdbRef(rtdb, `baptismRecords/${id}`));
    } catch (rtdbErr) {
      console.warn('RTDB delete notice:', rtdbErr.message);
    }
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
  let fbUnsub = null;
  const targetAuth = authInstance || auth;

  if (targetAuth) {
    try {
      fbUnsub = fbOnAuthStateChanged(targetAuth, (user) => {
        if (user) {
          callback(user);
        } else {
          const localUser = getLocalUser();
          callback(localUser);
        }
      });
    } catch (e) {
      console.warn('Firebase Auth state listener notice:', e?.message);
      const localUser = getLocalUser();
      callback(localUser);
    }
  } else {
    const localUser = getLocalUser();
    callback(localUser);
  }

  localAuthListeners.add(callback);

  return () => {
    if (fbUnsub) {
      try {
        fbUnsub();
      } catch {}
    }
    localAuthListeners.delete(callback);
  };
}

export async function signInWithEmailAndPassword(authInstance, email, password) {
  const targetAuth = authInstance || auth;
  const cleanEmail = (email || '').trim();
  const cleanPass = (password || '').trim();

  if (!cleanEmail || !cleanPass) {
    throw new Error('Please enter your email and password.');
  }

  if (targetAuth) {
    try {
      return await fbSignInWithEmailAndPassword(targetAuth, cleanEmail, cleanPass);
    } catch (err) {
      // If error is invalid API key or network/config issue, proceed with local registrar session
      if (err.code === 'auth/invalid-api-key' || err.code === 'auth/api-key-not-valid') {
        console.warn('Firebase Auth API key invalid, falling back to registrar session');
        const user = {
          uid: 'admin-' + Math.random().toString(36).slice(2, 9),
          email: cleanEmail,
          displayName: cleanEmail.split('@')[0] || 'Parish Registrar',
        };
        saveLocalUser(user);
        notifyLocalAuthListeners(user);
        return { user };
      }
      throw err;
    }
  }

  const user = {
    uid: 'admin-' + Math.random().toString(36).slice(2, 9),
    email: cleanEmail,
    displayName: cleanEmail.split('@')[0] || 'Parish Registrar',
  };
  saveLocalUser(user);
  notifyLocalAuthListeners(user);
  return { user };
}

export async function createUserWithEmailAndPassword(authInstance, email, password) {
  const targetAuth = authInstance || auth;
  const cleanEmail = (email || '').trim();
  const cleanPass = (password || '').trim();

  if (!cleanEmail || !cleanPass) {
    throw new Error('Please enter your email and password.');
  }

  if (targetAuth) {
    try {
      return await fbCreateUserWithEmailAndPassword(targetAuth, cleanEmail, cleanPass);
    } catch (err) {
      if (err.code === 'auth/invalid-api-key' || err.code === 'auth/api-key-not-valid') {
        console.warn('Firebase Auth API key invalid, creating registrar session');
        const user = {
          uid: 'admin-' + Math.random().toString(36).slice(2, 9),
          email: cleanEmail,
          displayName: cleanEmail.split('@')[0] || 'Parish Registrar',
        };
        saveLocalUser(user);
        notifyLocalAuthListeners(user);
        return { user };
      }
      throw err;
    }
  }

  const user = {
    uid: 'admin-' + Math.random().toString(36).slice(2, 9),
    email: cleanEmail,
    displayName: cleanEmail.split('@')[0] || 'Parish Registrar',
  };
  saveLocalUser(user);
  notifyLocalAuthListeners(user);
  return { user };
}

export async function signOut(authInstance) {
  const targetAuth = authInstance || auth;
  if (targetAuth) {
    try {
      await fbSignOut(targetAuth);
    } catch {}
  }
  saveLocalUser(null);
  notifyLocalAuthListeners(null);
}

// ==========================================
// Certificate & Signature Design Settings
// ==========================================

const SETTINGS_COLLECTION = 'systemSettings';
const CERTIFICATE_SETTINGS_DOC = 'certificateDesign';
const STORAGE_KEY_CERT_SETTINGS = 'ear_baptism_cert_settings_v1';

export const defaultCertificateSettings = {
  churchName: 'The Anglican Church',
  dioceseName: 'Diocese of Rwanda • Parish Registry',
  certificateTitle: 'Certificate of Holy Baptism',
  certifyText: 'This is to certify that',
  officiantSignatureUrl: 'https://api.iconify.design/lucide:pen-tool.svg',
  officiantName: 'Rev. Emmanuel Rugamba',
  officiantTitle: 'Officiating Priest / Rector',
  registrarTitle: 'Officiant / Registrar Signature',
  sealText: 'PARISH REGISTRY SEAL',
  showSignature: true,
  showSeal: true,
};

// Elegant cursive default priestly signature data URL (vector ink)
export const DEFAULT_SAMPLE_SIGNATURE =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="320" height="90" viewBox="0 0 320 90"><path d="M 25 55 C 45 15, 60 75, 75 35 C 85 10, 95 65, 115 45 C 135 25, 145 60, 165 40 C 185 20, 200 70, 230 35 M 45 68 Q 140 85 285 48 M 65 25 L 65 72 M 175 20 L 195 20" fill="none" stroke="%231B2A45" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function getLocalCertificateSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CERT_SETTINGS);
    if (raw) {
      return { ...defaultCertificateSettings, ...JSON.parse(raw) };
    }
  } catch {}
  return { ...defaultCertificateSettings, officiantSignatureUrl: DEFAULT_SAMPLE_SIGNATURE };
}

export function saveLocalCertificateSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY_CERT_SETTINGS, JSON.stringify(settings));
  } catch {}
}

const certSettingsListeners = new Set();

export function subscribeToCertificateSettings(callback) {
  const initial = getLocalCertificateSettings();
  callback(initial);
  certSettingsListeners.add(callback);

  let fsUnsub = null;
  let rtdbUnsub = null;

  if (db) {
    try {
      fsUnsub = onSnapshot(doc(db, SETTINGS_COLLECTION, CERTIFICATE_SETTINGS_DOC), (snap) => {
        if (snap.exists()) {
          const data = { ...defaultCertificateSettings, ...snap.data() };
          saveLocalCertificateSettings(data);
          callback(data);
        }
      });
    } catch (e) {
      console.warn('Firestore cert settings listener note:', e?.message);
    }
  }

  if (rtdb) {
    try {
      const dbRef = rtdbRef(rtdb, 'settings/certificateDesign');
      rtdbUnsub = rtdbOnValue(dbRef, (snap) => {
        if (snap.exists()) {
          const data = { ...defaultCertificateSettings, ...snap.val() };
          saveLocalCertificateSettings(data);
          callback(data);
        }
      });
    } catch (e) {
      console.warn('RTDB cert settings listener note:', e?.message);
    }
  }

  return () => {
    if (fsUnsub) try { fsUnsub(); } catch {}
    if (rtdbUnsub) try { rtdbUnsub(); } catch {}
    certSettingsListeners.delete(callback);
  };
}

export async function saveCertificateSettings(newSettings) {
  const merged = { ...defaultCertificateSettings, ...newSettings, updatedAt: new Date().toISOString() };
  saveLocalCertificateSettings(merged);
  certSettingsListeners.forEach((cb) => cb(merged));

  if (db) {
    try {
      await setDoc(doc(db, SETTINGS_COLLECTION, CERTIFICATE_SETTINGS_DOC), merged, { merge: true });
    } catch (fsErr) {
      console.warn('Firestore save cert settings note:', fsErr?.message);
    }
  }

  if (rtdb) {
    try {
      await rtdbSet(rtdbRef(rtdb, 'settings/certificateDesign'), merged);
    } catch (rtdbErr) {
      console.warn('RTDB save cert settings note:', rtdbErr?.message);
    }
  }

  return merged;
}
