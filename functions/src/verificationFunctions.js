import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { writeAuditLog } from './auditLogger.js';

const REGION = 'asia-south1';

/**
 * Platform Admin approves or rejects a doctor's medical license verification.
 * Approval sets verificationStatus='approved' and isActive=true on the doctor.
 * Rejection requires a non-empty reviewNote.
 */
export const reviewDoctorVerification = onCall({ region: REGION }, async (request) => {
  const caller = request.auth;
  if (!caller || caller.token.role !== 'super_admin') {
    throw new HttpsError('permission-denied', 'Only Platform Admin (super_admin) can review licenses.');
  }

  const { doctorId, decision, reviewNote = '' } = request.data || {};
  if (!doctorId || !['approved', 'rejected'].includes(decision)) {
    throw new HttpsError('invalid-argument', 'doctorId and decision ("approved" | "rejected") are required.');
  }

  if (decision === 'rejected' && !String(reviewNote).trim()) {
    throw new HttpsError('invalid-argument', 'A reviewNote / reason is required when rejecting a license.');
  }

  const db = getFirestore();
  const doctorRef = db.collection('doctors').doc(doctorId);
  const verRef = db.collection('licenseVerifications').doc(doctorId);

  const [doctorSnap, verSnap] = await Promise.all([doctorRef.get(), verRef.get()]);
  if (!doctorSnap.exists || !verSnap.exists) {
    throw new HttpsError('not-found', 'Doctor or license verification record not found.');
  }

  const doctor = doctorSnap.data();
  const batch = db.batch();

  batch.update(verRef, {
    status: decision,
    reviewNote: String(reviewNote).trim(),
    reviewedBy: caller.uid,
    reviewedAt: FieldValue.serverTimestamp(),
  });

  batch.update(doctorRef, {
    verificationStatus: decision,
    isActive: decision === 'approved',
    rejectionReason: decision === 'rejected' ? String(reviewNote).trim() : '',
    updatedAt: FieldValue.serverTimestamp(),
  });

  await batch.commit();

  await writeAuditLog({
    actorId: caller.uid,
    actorRole: 'super_admin',
    action: decision === 'approved' ? 'DOCTOR_APPROVED' : 'DOCTOR_REJECTED',
    targetType: 'doctor',
    targetId: doctorId,
    summary: `${decision === 'approved' ? 'Approved' : 'Rejected'} license for ${doctor.name}`,
    metadata: { hospitalId: doctor.hospitalId, reviewNote: String(reviewNote).trim() },
  });

  return { doctorId, status: decision, isActive: decision === 'approved' };
});
