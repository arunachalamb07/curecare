import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { writeAuditLog } from './auditLogger.js';

const REGION = 'asia-south1';

/**
 * Reads patient profile & past medical records ONLY if the requesting doctor
 * has an appointment with the patient AND consentShareHistory is true.
 */
export const viewPatientHistory = onCall({ region: REGION }, async (request) => {
  const caller = request.auth;
  if (!caller || caller.token.role !== 'doctor') {
    throw new HttpsError('permission-denied', 'Only doctors can access patient clinical history.');
  }

  const { appointmentId } = request.data || {};
  if (!appointmentId) {
    throw new HttpsError('invalid-argument', 'appointmentId is required.');
  }

  const db = getFirestore();
  const apptSnap = await db.collection('appointments').doc(appointmentId).get();
  if (!apptSnap.exists) {
    throw new HttpsError('not-found', 'Appointment not found.');
  }

  const appt = apptSnap.data();
  if (appt.doctorId !== caller.token.doctorId) {
    throw new HttpsError('permission-denied', 'Appointment belongs to a different doctor.');
  }

  if (!appt.consentShareHistory) {
    return {
      consentGranted: false,
      message: 'Patient has not allowed history sharing',
      patient: null,
      records: [],
    };
  }

  const [patientSnap, recordsSnap] = await Promise.all([
    db.collection('patients').doc(appt.patientId).get(),
    db.collection('records').where('patientId', '==', appt.patientId).orderBy('createdAt', 'desc').get(),
  ]);

  await writeAuditLog({
    actorId: caller.uid,
    actorRole: 'doctor',
    action: 'RECORD_VIEWED',
    targetType: 'patient',
    targetId: appt.patientId,
    summary: `Doctor viewed consented history for patient ${appt.patientName}`,
    metadata: { appointmentId, doctorId: appt.doctorId },
  });

  return {
    consentGranted: true,
    patient: patientSnap.exists ? { id: patientSnap.id, ...patientSnap.data() } : null,
    records: recordsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
  };
});

/**
 * Writes a prescription / medical record and records an auditLog entry.
 */
export const createPrescriptionRecord = onCall({ region: REGION }, async (request) => {
  const caller = request.auth;
  if (!caller || caller.token.role !== 'doctor') {
    throw new HttpsError('permission-denied', 'Only doctors can create prescriptions.');
  }

  const { appointmentId, diagnosis, medicines = [], advice = '', filePath = '', fileName = '', followUpDate = '' } =
    request.data || {};
  if (!appointmentId || !String(diagnosis).trim()) {
    throw new HttpsError('invalid-argument', 'appointmentId and diagnosis are required.');
  }

  const db = getFirestore();
  const apptSnap = await db.collection('appointments').doc(appointmentId).get();
  if (!apptSnap.exists) {
    throw new HttpsError('not-found', 'Appointment not found.');
  }

  const appt = apptSnap.data();
  if (appt.doctorId !== caller.token.doctorId) {
    throw new HttpsError('permission-denied', 'Cannot write prescription for another doctor appointment.');
  }

  const docRef = db.collection('records').doc();
  const recordData = {
    patientId: appt.patientId,
    doctorId: appt.doctorId,
    hospitalId: appt.hospitalId,
    appointmentId,
    diagnosis: String(diagnosis).trim(),
    medicines: Array.isArray(medicines) ? medicines : [],
    advice: String(advice).trim(),
    filePath: filePath || null,
    fileName: fileName || null,
    followUpDate: followUpDate || null,
    createdAt: FieldValue.serverTimestamp(),
  };

  await docRef.set(recordData);

  await writeAuditLog({
    actorId: caller.uid,
    actorRole: 'doctor',
    action: 'PRESCRIPTION_UPLOADED',
    targetType: 'record',
    targetId: docRef.id,
    summary: `Prescription saved for ${appt.patientName} (${recordData.diagnosis})`,
    metadata: { patientId: appt.patientId, appointmentId },
  });

  return { recordId: docRef.id, ...recordData };
});
