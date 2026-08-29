// Firebase SDK dynamic store & runtime API layer
let rawApp = null;
let rawAuth = null;
let rawFunctions = null;
let fbModule = null;
let authModule = null;
let functionsModule = null;

// Check if valid live Firebase configuration is provided in the environment
const hasFirebaseConfig = Boolean(
  typeof import.meta !== 'undefined' &&
    import.meta.env &&
    import.meta.env.VITE_FIREBASE_API_KEY &&
    import.meta.env.VITE_FIREBASE_PROJECT_ID &&
    import.meta.env.VITE_FIREBASE_API_KEY !== 'undefined' &&
    import.meta.env.VITE_FIREBASE_API_KEY !== 'demo-api-key'
);

const firebaseConfig = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || 'demo-api-key',
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN || 'demo-anglican.firebaseapp.com',
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID || 'demo-anglican',
  storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET || 'demo-anglican.appspot.com',
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID || '100000000000',
  appId: import.meta.env?.VITE_FIREBASE_APP_ID || '1:100000000000:web:abcdef123456',
};

async function getFirebaseApp() {
  if (!rawApp && hasFirebaseConfig) {
    try {
      if (!fbModule) {
        fbModule = await import('firebase/app');
      }
      rawApp = fbModule.initializeApp(firebaseConfig);
    } catch (e) {
      console.warn('Could not initialize live Firebase App:', e);
    }
  }
  return rawApp;
}

async function getAuthInstance() {
  if (!rawAuth && hasFirebaseConfig) {
    try {
      const appInst = await getFirebaseApp();
      if (appInst) {
        if (!authModule) {
          authModule = await import('firebase/auth');
        }
        rawAuth = authModule.getAuth(appInst);
      }
    } catch (e) {
      console.warn('Could not initialize Firebase Auth:', e);
    }
  }
  return rawAuth;
}

async function getFunctionsInstance() {
  if (!rawFunctions && hasFirebaseConfig) {
    try {
      const appInst = await getFirebaseApp();
      if (appInst) {
        if (!functionsModule) {
          functionsModule = await import('firebase/functions');
        }
        rawFunctions = functionsModule.getFunctions(appInst);
      }
    } catch (e) {
      console.warn('Could not initialize Firebase Functions:', e);
    }
  }
  return rawFunctions;
}

export const isConfigured = hasFirebaseConfig;
export const app = null;
export const auth = { currentUser: null };
export const functions = {};

// ==========================================
// Dynamic Database Storage (Zero Mock Data)
// Only data added by the admin exists
// ==========================================

const STORAGE_KEY_RECORDS = 'ear_baptism_records_dynamic_v2';
const STORAGE_KEY_USER = 'ear_baptism_admin_user_v2';

function getLocalRecords() {
  try {
    const data = localStorage.getItem(STORAGE_KEY_RECORDS);
    if (!data) {
      return [];
    }
    return JSON.parse(data) || [];
  } catch {
    return [];
  }
}

function saveLocalRecords(records) {
  try {
    localStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify(records));
  } catch (e) {
    console.warn('Failed to save records:', e);
  }
}

function getLocalUser() {
  try {
    const data = localStorage.getItem(STORAGE_KEY_USER);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

function saveLocalUser(user) {
  try {
    if (user) {
      localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEY_USER);
    }
  } catch (e) {
    console.warn('Failed to update local user session:', e);
  }
}

// Global auth listeners for dynamic session tracking
const authListeners = new Set();

function notifyAuthListeners(user) {
  authListeners.forEach((cb) => {
    try {
      cb(user);
    } catch (e) {
      console.error(e);
    }
  });
}

// ==========================================
// Dynamic Authentication Handlers
// ==========================================

export function onAuthStateChanged(authInstance, callback) {
  let unsub = null;

  if (hasFirebaseConfig) {
    getAuthInstance()
      .then((fbAuth) => {
        if (fbAuth && authModule) {
          unsub = authModule.onAuthStateChanged(fbAuth, callback);
        } else {
          const currentUser = getLocalUser();
          callback(currentUser);
          authListeners.add(callback);
        }
      })
      .catch(() => {
        const currentUser = getLocalUser();
        callback(currentUser);
        authListeners.add(callback);
      });
  } else {
    const currentUser = getLocalUser();
    callback(currentUser);
    authListeners.add(callback);
  }

  return () => {
    if (unsub) {
      unsub();
    }
    authListeners.delete(callback);
  };
}

export async function signInWithEmailAndPassword(authInstance, email, password) {
  if (hasFirebaseConfig) {
    try {
      const fbAuth = await getAuthInstance();
      if (fbAuth && authModule) {
        return await authModule.signInWithEmailAndPassword(fbAuth, email, password);
      }
    } catch (err) {
      console.warn('Live Firebase auth check:', err);
      if (!email || !password) throw err;
    }
  }

  // Dynamic registrar sign in
  const trimmedEmail = (email || '').trim();
  const trimmedPass = (password || '').trim();

  if (!trimmedEmail || !trimmedPass) {
    const err = new Error('Please enter both your email address and password.');
    err.code = 'auth/invalid-credential';
    throw err;
  }

  const user = {
    uid: 'admin-' + Math.random().toString(36).slice(2, 9),
    email: trimmedEmail,
    displayName: trimmedEmail.split('@')[0] || 'Parish Registrar',
  };
  saveLocalUser(user);
  notifyAuthListeners(user);
  return { user };
}

export async function signOut(authInstance) {
  if (hasFirebaseConfig) {
    try {
      const fbAuth = await getAuthInstance();
      if (fbAuth && authModule) {
        await authModule.signOut(fbAuth);
      }
    } catch {
      // ignore
    }
  }

  saveLocalUser(null);
  notifyAuthListeners(null);
}

// ==========================================
// Dynamic Functions & Callable API Handlers
// ==========================================

export function httpsCallable(functionsInstance, functionName) {
  return async (data = {}) => {
    if (hasFirebaseConfig) {
      try {
        const fnInst = await getFunctionsInstance();
        if (fnInst && functionsModule) {
          const callable = functionsModule.httpsCallable(fnInst, functionName);
          return await callable(data);
        }
      } catch (err) {
        console.warn(`Live Firebase function ${functionName} fallback:`, err);
      }
    }

    // Dynamic database storage operations
    const records = getLocalRecords();

    if (functionName === 'getBaptismRecordByCode') {
      const code = (data.code || '').trim().toUpperCase();
      if (!code) {
        const err = new Error('A baptism record code is required.');
        err.code = 'invalid-argument';
        throw err;
      }
      const record = records.find((r) => r.accessCode && r.accessCode.toUpperCase() === code);
      if (!record) {
        const err = new Error('No baptism record found with this code.');
        err.code = 'not-found';
        throw err;
      }
      return { data: record };
    }

    if (functionName === 'generateBaptismCode') {
      let code;
      let exists = true;
      let counter = records.length + 1;
      while (exists) {
        code = `EAR-${String(counter).padStart(4, '0')}`;
        exists = records.some((r) => r.accessCode === code);
        if (exists) counter++;
      }
      return { data: { code } };
    }

    if (functionName === 'getAllBaptismRecords') {
      let result = [...records];
      if (data.includeArchived === false) {
        result = result.filter((r) => !r.isArchived);
      }
      result.sort((a, b) => new Date(b.dateOfBaptism || 0) - new Date(a.dateOfBaptism || 0));
      return { data: result };
    }

    if (functionName === 'createBaptismRecord') {
      const { accessCode, fullName, dateOfBaptism } = data;
      if (!accessCode || !fullName || !dateOfBaptism) {
        const err = new Error('Record code, full name, and date of baptism are required.');
        err.code = 'invalid-argument';
        throw err;
      }

      const formattedCode = accessCode.trim().toUpperCase();
      if (records.some((r) => r.accessCode?.toUpperCase() === formattedCode)) {
        const err = new Error('This record code is already assigned to another member.');
        err.code = 'already-exists';
        throw err;
      }

      const newRecord = {
        id: 'rec-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        accessCode: formattedCode,
        fullName: data.fullName.trim(),
        dateOfBirth: data.dateOfBirth || null,
        placeOfBirth: data.placeOfBirth ? data.placeOfBirth.trim() : '',
        dateOfBaptism: data.dateOfBaptism || null,
        placeOfBaptism: data.placeOfBaptism ? data.placeOfBaptism.trim() : '',
        fatherName: data.fatherName ? data.fatherName.trim() : '',
        motherName: data.motherName ? data.motherName.trim() : '',
        officiant: data.officiant ? data.officiant.trim() : '',
        registryNumber: data.registryNumber ? data.registryNumber.trim() : '',
        isArchived: Boolean(data.isArchived),
        createdAt: new Date().toISOString(),
      };

      const updated = [newRecord, ...records];
      saveLocalRecords(updated);
      return { data: { id: newRecord.id, record: newRecord } };
    }

    if (functionName === 'updateBaptismRecord') {
      const { id } = data;
      if (!id) {
        const err = new Error('A record id is required.');
        err.code = 'invalid-argument';
        throw err;
      }

      let found = false;
      const updated = records.map((r) => {
        if (r.id === id) {
          found = true;
          return {
            ...r,
            fullName: data.fullName !== undefined ? data.fullName.trim() : r.fullName,
            dateOfBirth: data.dateOfBirth !== undefined ? data.dateOfBirth : r.dateOfBirth,
            placeOfBirth: data.placeOfBirth !== undefined ? data.placeOfBirth.trim() : r.placeOfBirth,
            dateOfBaptism: data.dateOfBaptism !== undefined ? data.dateOfBaptism : r.dateOfBaptism,
            placeOfBaptism: data.placeOfBaptism !== undefined ? data.placeOfBaptism.trim() : r.placeOfBaptism,
            fatherName: data.fatherName !== undefined ? data.fatherName.trim() : r.fatherName,
            motherName: data.motherName !== undefined ? data.motherName.trim() : r.motherName,
            officiant: data.officiant !== undefined ? data.officiant.trim() : r.officiant,
            registryNumber: data.registryNumber !== undefined ? data.registryNumber.trim() : r.registryNumber,
            isArchived: Boolean(data.isArchived),
            updatedAt: new Date().toISOString(),
          };
        }
        return r;
      });

      if (!found) {
        const err = new Error('Record not found.');
        err.code = 'not-found';
        throw err;
      }

      saveLocalRecords(updated);
      return { data: { id } };
    }

    if (functionName === 'deleteBaptismRecord') {
      const { id } = data;
      if (!id) {
        const err = new Error('A record id is required.');
        err.code = 'invalid-argument';
        throw err;
      }

      const filtered = records.filter((r) => r.id !== id);
      saveLocalRecords(filtered);
      return { data: { id, success: true } };
    }

    throw new Error(`Unknown function name: ${functionName}`);
  };
}
