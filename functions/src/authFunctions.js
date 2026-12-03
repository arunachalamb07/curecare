import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { writeAuditLog } from './auditLogger.js';

const REGION = 'asia-south1';

/**
 * Creates a Firebase Auth login for an approved doctor and sets custom claims.
 * Callable only by the hospital_admin owning that doctor's hospital (or super_admin).
 */
export const createDoctorAccount = onCall({ region: REGION }, async (request) => {
  const caller = request.auth;
  if (!caller) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }

  const callerRole = caller.token.role;
  if (callerRole !== 'hospital_admin' && callerRole !== 'super_admin') {
    throw new HttpsError('permission-denied', 'Only Hospital Admin or Platform Admin can create doctor accounts.');
  }

  const { doctorId, email, password } = request.data || {};
  if (!doctorId || !email || !password || String(password).length < 6) {
    throw new HttpsError('invalid-argument', 'doctorId, valid email, and password (min 6 chars) are required.');
  }

  const db = getFirestore();
  const doctorRef = db.collection('doctors').doc(doctorId);
  const doctorSnap = await doctorRef.get();
  if (!doctorSnap.exists) {
    throw new HttpsError('not-found', 'Doctor profile not found.');
  }

  const doctor = doctorSnap.data();
  if (callerRole === 'hospital_admin' && doctor.hospitalId !== caller.token.hospitalId) {
    throw new HttpsError('permission-denied', 'Doctor belongs to a different hospital.');
  }

  if (doctor.verificationStatus !== 'approved' || !doctor.isActive) {
    throw new HttpsError('failed-precondition', 'Doctor must be approved by Platform Admin before creating login.');
  }

  const auth = getAuth();
  let userRecord;
  try {
    userRecord = await auth.createUser({
      email,
      password,
      displayName: doctor.name,
    });
  } catch (err) {
    throw new HttpsError('already-exists', err.message || 'Unable to create Firebase user.');
  }

  await auth.setCustomUserClaims(userRecord.uid, {
    role: 'doctor',
    hospitalId: doctor.hospitalId,
    doctorId,
  });

  await doctorRef.update({
    userId: userRecord.uid,
    loginEmail: email,
    updatedAt: FieldValue.serverTimestamp(),
  });

  await writeAuditLog({
    actorId: caller.uid,
    actorRole: callerRole,
    action: 'DOCTOR_ACCOUNT_CREATED',
    targetType: 'doctor',
    targetId: doctorId,
    summary: `Doctor login created for ${doctor.name} (${email})`,
    metadata: { hospitalId: doctor.hospitalId },
  });

  return { uid: userRecord.uid, doctorId, email };
});
