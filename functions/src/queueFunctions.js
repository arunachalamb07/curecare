import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import {
  bookAppointmentInQueue,
  startSessionInQueue,
  completeCurrentInQueue,
  skipCurrentInQueue,
  cancelAppointmentInQueue,
  recalculateSessionQueue,
} from './queueEngine.js';
import { writeAuditLog } from './auditLogger.js';

const REGION = 'asia-south1';

async function runSessionQueueTransaction(sessionId, mutator) {
  const db = getFirestore();
  const sessionRef = db.collection('sessions').doc(sessionId);
  const apptsQuery = db.collection('appointments').where('sessionId', '==', sessionId);

  return db.runTransaction(async (tx) => {
    const sessionSnap = await tx.get(sessionRef);
    if (!sessionSnap.exists) {
      throw new HttpsError('not-found', 'Session not found.');
    }
    const apptsSnap = await tx.get(apptsQuery);
    const session = { id: sessionSnap.id, ...sessionSnap.data() };
    const appointments = apptsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    const result = mutator(session, appointments);

    tx.set(sessionRef, result.session, { merge: true });
    for (const appt of result.appointments) {
      const apptRef = db.collection('appointments').doc(appt.id);
      tx.set(apptRef, appt, { merge: true });
    }
    return result;
  });
}

export const bookAppointment = onCall({ region: REGION }, async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  const { sessionId, patientId, patientName, patientAge, patientPhoneMasked, consentShareHistory } =
    request.data || {};
  if (!sessionId || !patientName) {
    throw new HttpsError('invalid-argument', 'sessionId and patientName are required.');
  }

  try {
    const res = await runSessionQueueTransaction(sessionId, (session, appts) =>
      bookAppointmentInQueue(session, appts, {
        patientId: patientId || request.auth.uid,
        patientName,
        patientAge,
        patientPhoneMasked,
        consentShareHistory,
      })
    );
    return { appointment: res.createdAppointment, session: res.session };
  } catch (err) {
    throw new HttpsError('failed-precondition', err.message);
  }
});

export const startSession = onCall({ region: REGION }, async (request) => {
  const caller = request.auth;
  if (!caller || !['doctor', 'hospital_admin', 'super_admin'].includes(caller.token.role)) {
    throw new HttpsError('permission-denied', 'Doctor or Hospital Admin access required.');
  }
  const { sessionId } = request.data || {};
  const res = await runSessionQueueTransaction(sessionId, (session, appts) => {
    if (caller.token.role === 'doctor' && session.doctorId !== caller.token.doctorId) {
      throw new HttpsError('permission-denied', 'Cannot start another doctor session.');
    }
    return startSessionInQueue(session, appts);
  });

  await writeAuditLog({
    actorId: caller.uid,
    actorRole: caller.token.role,
    action: 'SESSION_STARTED',
    targetType: 'session',
    targetId: sessionId,
    summary: `Started session ${sessionId}`,
  });

  return { session: res.session };
});

export const completeCurrentConsultation = onCall({ region: REGION }, async (request) => {
  const caller = request.auth;
  if (!caller || caller.token.role !== 'doctor') {
    throw new HttpsError('permission-denied', 'Only the session doctor can complete consultations.');
  }
  const { sessionId } = request.data || {};
  const res = await runSessionQueueTransaction(sessionId, (session, appts) => {
    if (session.doctorId !== caller.token.doctorId) {
      throw new HttpsError('permission-denied', 'Session does not belong to you.');
    }
    return completeCurrentInQueue(session, appts);
  });
  return { session: res.session, appointments: res.appointments };
});

export const skipCurrentPatient = onCall({ region: REGION }, async (request) => {
  const caller = request.auth;
  if (!caller || caller.token.role !== 'doctor') {
    throw new HttpsError('permission-denied', 'Only the session doctor can skip patients.');
  }
  const { sessionId } = request.data || {};
  const res = await runSessionQueueTransaction(sessionId, (session, appts) => {
    if (session.doctorId !== caller.token.doctorId) {
      throw new HttpsError('permission-denied', 'Session does not belong to you.');
    }
    return skipCurrentInQueue(session, appts);
  });
  return { session: res.session, appointments: res.appointments };
});

export const cancelAppointment = onCall({ region: REGION }, async (request) => {
  const caller = request.auth;
  if (!caller) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  const { sessionId, appointmentId } = request.data || {};
  const res = await runSessionQueueTransaction(sessionId, (session, appts) =>
    cancelAppointmentInQueue(session, appts, appointmentId)
  );
  return {
    session: res.session,
    promotedAppointmentId: res.promotedAppointmentId,
  };
});

export const updateSessionDelay = onCall({ region: REGION }, async (request) => {
  const caller = request.auth;
  if (!caller || !['doctor', 'hospital_admin'].includes(caller.token.role)) {
    throw new HttpsError('permission-denied', 'Doctor or Hospital Admin access required.');
  }
  const { sessionId, delayNote = '' } = request.data || {};
  const res = await runSessionQueueTransaction(sessionId, (session, appts) => {
    if (caller.token.role === 'doctor' && session.doctorId !== caller.token.doctorId) {
      throw new HttpsError('permission-denied', 'Session does not belong to you.');
    }
    const updatedSession = { ...session, delayNote: String(delayNote).trim() };
    return recalculateSessionQueue(updatedSession, appts);
  });
  return { session: res.session };
});

/**
 * FCM notification hook when a session's currentToken or delayNote changes.
 */
export const onSessionQueueChanged = onDocumentUpdated(
  { document: 'sessions/{sessionId}', region: REGION },
  async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();
    if (!before || !after) return;

    const tokenChanged = before.currentToken !== after.currentToken && after.currentToken != null;
    const delayChanged = before.delayNote !== after.delayNote && Boolean(after.delayNote);
    if (!tokenChanged && !delayChanged) return;

    const topic = `session_${event.params.sessionId}`;
    const body = delayChanged
      ? `Doctor update: ${after.delayNote}`
      : `Token #${after.currentToken} is now in consultation.`;

    try {
      await getMessaging().send({
        topic,
        notification: {
          title: 'CureCare Queue Update',
          body,
        },
        data: {
          sessionId: event.params.sessionId,
          currentToken: String(after.currentToken || ''),
        },
      });
    } catch {
      // Non-fatal in hackathon/emulator environments without registered FCM tokens
    }
  }
);
