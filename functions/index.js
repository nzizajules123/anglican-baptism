const functions = require('firebase-functions');
const admin = require('firebase-admin');
admin.initializeApp();
const db = admin.firestore();

const RATE_LIMIT = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const ADMIN_UID = functions.config().admin?.uid;

function requireAdmin(context) {
  if (!context.auth || context.auth.uid !== ADMIN_UID) {
    throw new functions.https.HttpsError('permission-denied', 'Admin only.');
  }
}

function getClientIp(context) {
  const forwarded = context.rawRequest?.headers?.['x-forwarded-for'];
  if (forwarded) return forwarded.split(',')[0].trim();
  return context.rawRequest?.ip || 'unknown';
}

async function checkRateLimit(ip) {
  const ref = db.collection('rateLimits').doc(ip);
  const now = Date.now();

  return db.runTransaction(async (tx) => {
    const doc = await tx.get(ref);

    if (!doc.exists) {
      tx.set(ref, { count: 1, windowStart: now });
      return true;
    }

    const data = doc.data();
    const windowExpired = now - data.windowStart > WINDOW_MS;

    if (windowExpired) {
      tx.set(ref, { count: 1, windowStart: now });
      return true;
    }

    if (data.count >= RATE_LIMIT) {
      return false;
    }

    tx.update(ref, { count: data.count + 1 });
    return true;
  });
}

async function generateUniqueCode() {
  let code;
  let exists = true;
  while (exists) {
    const num = Math.floor(Math.random() * 10000); // 0-9999
    code = `EAR-${String(num).padStart(4, '0')}`;
    const snap = await db.collection('baptismRecords').where('accessCode', '==', code).limit(1).get();
    exists = !snap.empty;
  }
  return code;
}

// ---------- PUBLIC ----------

// Member looks up their own record by their permanent code.
exports.getBaptismRecordByCode = functions.https.onCall(async (data, context) => {
  const ip = getClientIp(context);
  const allowed = await checkRateLimit(ip);
  if (!allowed) {
    throw new functions.https.HttpsError(
      'resource-exhausted',
      'Too many attempts. Please wait 15 minutes before trying again.'
    );
  }

  const code = (data.code || '').trim().toUpperCase();
  if (!code) {
    throw new functions.https.HttpsError('invalid-argument', 'A code is required.');
  }

  const snapshot = await db.collection('baptismRecords').where('accessCode', '==', code).limit(1).get();

  if (snapshot.empty) {
    throw new functions.https.HttpsError('not-found', 'Record not found.');
  }

  const doc = snapshot.docs[0];
  return { id: doc.id, ...doc.data() };
});

// ---------- ADMIN ONLY ----------

exports.generateBaptismCode = functions.https.onCall(async (data, context) => {
  requireAdmin(context);
  const code = await generateUniqueCode();
  return { code };
});

exports.createBaptismRecord = functions.https.onCall(async (data, context) => {
  requireAdmin(context);

  const { accessCode, fullName, dateOfBaptism } = data;
  if (!accessCode || !fullName || !dateOfBaptism) {
    throw new functions.https.HttpsError(
      'invalid-argument',
      'accessCode, fullName, and dateOfBaptism are required.'
    );
  }

  const codeCheck = await db.collection('baptismRecords').where('accessCode', '==', accessCode).limit(1).get();
  if (!codeCheck.empty) {
    throw new functions.https.HttpsError('already-exists', 'That code is already in use.');
  }

  const record = {
    accessCode,
    fullName: data.fullName || '',
    dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
    placeOfBirth: data.placeOfBirth || '',
    dateOfBaptism: new Date(data.dateOfBaptism),
    placeOfBaptism: data.placeOfBaptism || '',
    fatherName: data.fatherName || '',
    motherName: data.motherName || '',
    officiant: data.officiant || '',
    registryNumber: data.registryNumber || '',
    isArchived: Boolean(data.isArchived),
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    createdBy: context.auth.uid,
  };

  const ref = await db.collection('baptismRecords').add(record);
  return { id: ref.id };
});

exports.updateBaptismRecord = functions.https.onCall(async (data, context) => {
  requireAdmin(context);

  const { id } = data;
  if (!id) {
    throw new functions.https.HttpsError('invalid-argument', 'A record id is required.');
  }

  const updates = {
    fullName: data.fullName || '',
    dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
    placeOfBirth: data.placeOfBirth || '',
    dateOfBaptism: data.dateOfBaptism ? new Date(data.dateOfBaptism) : null,
    placeOfBaptism: data.placeOfBaptism || '',
    fatherName: data.fatherName || '',
    motherName: data.motherName || '',
    officiant: data.officiant || '',
    registryNumber: data.registryNumber || '',
    isArchived: Boolean(data.isArchived),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedBy: context.auth.uid,
  };
  // Note: accessCode is intentionally never updated here - codes are permanent once issued.

  await db.collection('baptismRecords').doc(id).update(updates);
  return { id };
});

exports.getAllBaptismRecords = functions.https.onCall(async (data, context) => {
  requireAdmin(context);

  let query = db.collection('baptismRecords');
  if (data?.includeArchived === false) {
    query = query.where('isArchived', '==', false);
  }

  const snapshot = await query.orderBy('dateOfBaptism', 'desc').get();
  return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
});
