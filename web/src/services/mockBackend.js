import { createInitialSeed } from '../data/mockSeed';
import { encodeGeohash } from '../shared/geohash';
import {
  bookAppointmentInQueue,
  startSessionInQueue,
  completeCurrentInQueue,
  skipCurrentInQueue,
  cancelAppointmentInQueue,
  recalculateSessionQueue,
} from '../shared/queueEngine';

const STORAGE_KEY = 'curecare_mock_store_v1';

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Fallback to initial seed
  }
  const seed = createInitialSeed();
  saveStore(seed);
  return seed;
}

function saveStore(store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota errors in restricted environments
  }
}

function appendAudit(store, { actor, action, targetType, targetId, summary, metadata = {} }) {
  const entry = {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    actorId: actor?.uid || 'system',
    actorRole: actor?.role || 'system',
    action,
    targetType,
    targetId,
    summary,
    metadata,
    createdAt: new Date().toISOString(),
  };
  store.auditLogs = [entry, ...store.auditLogs];
  return entry;
}

export const mockBackend = {
  resetDemoData() {
    const fresh = createInitialSeed();
    saveStore(fresh);
    return fresh;
  },

  async signIn(email, password) {
    const store = loadStore();
    const found = store.demoUsers.find(
      (u) => u.email.toLowerCase() === String(email).trim().toLowerCase() && u.password === password
    );
    if (!found) {
      throw new Error('Invalid email or password. Use one of the demo accounts listed below.');
    }
    const { password: _pw, ...safeUser } = found;
    return safeUser;
  },

  async getDemoUsers() {
    const store = loadStore();
    return store.demoUsers.map(({ password: _pw, ...safeUser }) => safeUser);
  },

  // --- Hospitals ---
  async getHospital(hospitalId) {
    const store = loadStore();
    return store.hospitals.find((h) => h.id === hospitalId) || store.hospitals[0] || null;
  },

  async updateHospital(hospitalId, updates) {
    const store = loadStore();
    const idx = store.hospitals.findIndex((h) => h.id === hospitalId);
    if (idx === -1) throw new Error('Hospital not found');
    const lat = Number(updates.location?.lat ?? store.hospitals[idx].location?.lat ?? 12.9756);
    const lng = Number(updates.location?.lng ?? store.hospitals[idx].location?.lng ?? 80.2207);
    const updated = {
      ...store.hospitals[idx],
      ...updates,
      location: { lat, lng },
      geohash: updates.geohash || encodeGeohash(lat, lng),
      updatedAt: new Date().toISOString(),
    };
    store.hospitals[idx] = updated;
    saveStore(store);
    return updated;
  },

  // --- Doctors & Verifications ---
  async listDoctors(hospitalId = null) {
    const store = loadStore();
    const list = hospitalId
      ? store.doctors.filter((d) => d.hospitalId === hospitalId)
      : store.doctors;
    // Never leak licenseNumber onto public doctor objects
    return list;
  },

  async listLicenseVerifications(hospitalId = null) {
    const store = loadStore();
    if (hospitalId) {
      return store.licenseVerifications.filter((v) => v.hospitalId === hospitalId);
    }
    return store.licenseVerifications;
  },

  async addDoctorWithLicense(payload, actor) {
    const store = loadStore();
    const doctorId = `doc_${Date.now()}`;
    const hospitalId = actor.hospitalId || 'hosp_demo_01';

    const newDoctor = {
      id: doctorId,
      hospitalId,
      name: payload.name.trim(),
      photoUrl: payload.photoDataUrl || '',
      photoStoragePath: `doctorPhotos/${doctorId}.jpg`,
      specialty: payload.specialty.trim(),
      qualification: payload.qualification.trim(),
      experienceYears: Number(payload.experienceYears || 1),
      languages: Array.isArray(payload.languages)
        ? payload.languages
        : String(payload.languages || 'English')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
      consultationFee: Number(payload.consultationFee || 500),
      avgConsultMinutes: Number(payload.avgConsultMinutes || 15),
      confirmedLimit: Number(payload.confirmedLimit || 15),
      maxPerSession: Number(payload.maxPerSession || 40),
      verificationStatus: 'pending',
      rejectionReason: '',
      isActive: false,
      userId: null,
      loginEmail: '',
      createdAt: new Date().toISOString(),
    };

    const newVerification = {
      id: doctorId,
      doctorId,
      hospitalId,
      doctorName: newDoctor.name,
      specialty: newDoctor.specialty,
      licenseNumber: payload.licenseNumber.trim(),
      councilName: payload.councilName.trim(),
      documentPath: `licenses/${hospitalId}/${doctorId}/file`,
      documentName: payload.licenseFileName || 'license_document.pdf',
      documentPreviewText:
        payload.licenseFilePreview ||
        `Uploaded private license document (${payload.licenseFileName || 'license.pdf'}) for ${newDoctor.name}`,
      status: 'pending',
      reviewNote: '',
      reviewedBy: null,
      reviewedAt: null,
      submittedAt: new Date().toISOString(),
    };

    store.doctors = [newDoctor, ...store.doctors];
    store.licenseVerifications = [newVerification, ...store.licenseVerifications];

    appendAudit(store, {
      actor,
      action: 'DOCTOR_SUBMITTED',
      targetType: 'doctor',
      targetId: doctorId,
      summary: `Submitted ${newDoctor.name} for license verification (${newVerification.councilName})`,
    });

    saveStore(store);
    return { doctor: newDoctor, verification: newVerification };
  },

  async reviewDoctorVerification({ doctorId, decision, reviewNote = '' }, actor) {
    if (actor?.role !== 'super_admin') {
      throw new Error('Only Platform Admin can approve or reject licenses.');
    }
    if (decision === 'rejected' && !String(reviewNote).trim()) {
      throw new Error('A review reason is required when rejecting a doctor license.');
    }

    const store = loadStore();
    const docIdx = store.doctors.findIndex((d) => d.id === doctorId);
    const verIdx = store.licenseVerifications.findIndex((v) => v.doctorId === doctorId);
    if (docIdx === -1 || verIdx === -1) throw new Error('Doctor or verification not found.');

    store.doctors[docIdx] = {
      ...store.doctors[docIdx],
      verificationStatus: decision,
      isActive: decision === 'approved',
      rejectionReason: decision === 'rejected' ? String(reviewNote).trim() : '',
    };

    store.licenseVerifications[verIdx] = {
      ...store.licenseVerifications[verIdx],
      status: decision,
      reviewNote: String(reviewNote).trim(),
      reviewedBy: actor.uid,
      reviewedAt: new Date().toISOString(),
    };

    appendAudit(store, {
      actor,
      action: decision === 'approved' ? 'DOCTOR_APPROVED' : 'DOCTOR_REJECTED',
      targetType: 'doctor',
      targetId: doctorId,
      summary: `${decision === 'approved' ? 'Approved' : 'Rejected'} license for ${store.doctors[docIdx].name}`,
      metadata: { reviewNote: String(reviewNote).trim() },
    });

    saveStore(store);
    return {
      doctor: store.doctors[docIdx],
      verification: store.licenseVerifications[verIdx],
    };
  },

  async createDoctorAccount({ doctorId, email, password }, actor) {
    const store = loadStore();
    const docIdx = store.doctors.findIndex((d) => d.id === doctorId);
    if (docIdx === -1) throw new Error('Doctor not found.');
    const doc = store.doctors[docIdx];
    if (doc.verificationStatus !== 'approved' || !doc.isActive) {
      throw new Error('Doctor must be approved before creating a login account.');
    }
    if (store.demoUsers.some((u) => u.email.toLowerCase() === email.trim().toLowerCase())) {
      throw new Error('An account with this email already exists.');
    }

    const uid = `uid_${doctorId}`;
    store.demoUsers.push({
      uid,
      email: email.trim(),
      password,
      displayName: doc.name,
      role: 'doctor',
      hospitalId: doc.hospitalId,
      doctorId,
    });

    store.doctors[docIdx] = {
      ...doc,
      userId: uid,
      loginEmail: email.trim(),
    };

    appendAudit(store, {
      actor,
      action: 'DOCTOR_ACCOUNT_CREATED',
      targetType: 'doctor',
      targetId: doctorId,
      summary: `Created doctor portal login for ${doc.name} (${email.trim()})`,
    });

    saveStore(store);
    return { uid, doctorId, email: email.trim() };
  },

  // --- Sessions & Queues ---
  async listSessions({ hospitalId = null, doctorId = null } = {}) {
    const store = loadStore();
    return store.sessions.filter((s) => {
      if (hospitalId && s.hospitalId !== hospitalId) return false;
      if (doctorId && s.doctorId !== doctorId) return false;
      return true;
    });
  },

  async createSession(payload, actor) {
    const store = loadStore();
    const doctor = store.doctors.find((d) => d.id === payload.doctorId);
    if (!doctor) throw new Error('Doctor not found.');
    if (!doctor.isActive) throw new Error('Only approved active doctors can have sessions.');

    const baseId = `${payload.doctorId}_${payload.date}`;
    const existing = store.sessions.filter((s) => s.id.startsWith(baseId));
    const sessionId = existing.length === 0 ? baseId : `${baseId}_${existing.length + 1}`;

    const newSession = {
      id: sessionId,
      doctorId: doctor.id,
      hospitalId: doctor.hospitalId,
      date: payload.date,
      startTime: new Date(`${payload.date}T${payload.startTime}:00`).toISOString(),
      endTime: new Date(`${payload.date}T${payload.endTime}:00`).toISOString(),
      avgMinutes: Number(payload.avgMinutes || doctor.avgConsultMinutes || 15),
      confirmedLimit: Number(payload.confirmedLimit || doctor.confirmedLimit || 15),
      maxPerSession: Number(payload.maxPerSession || doctor.maxPerSession || 40),
      currentToken: null,
      delayNote: '',
      status: 'scheduled',
      createdAt: new Date().toISOString(),
    };

    store.sessions = [newSession, ...store.sessions];
    appendAudit(store, {
      actor,
      action: 'SESSION_CREATED',
      targetType: 'session',
      targetId: sessionId,
      summary: `Scheduled session ${sessionId} for ${doctor.name}`,
    });
    saveStore(store);
    return newSession;
  },

  async getSessionAppointments(sessionId) {
    const store = loadStore();
    const session = store.sessions.find((s) => s.id === sessionId);
    if (!session) return [];
    const appts = store.appointments.filter((a) => a.sessionId === sessionId);
    const recalc = recalculateSessionQueue(session, appts);
    return recalc.appointments;
  },

  async listDoctorPastAppointments(doctorId) {
    const store = loadStore();
    return store.appointments.filter(
      (a) => a.doctorId === doctorId && ['done', 'no_show', 'cancelled'].includes(a.status)
    );
  },

  async mutateSessionQueue(sessionId, mutator) {
    const store = loadStore();
    const sessIdx = store.sessions.findIndex((s) => s.id === sessionId);
    if (sessIdx === -1) throw new Error('Session not found.');

    const session = store.sessions[sessIdx];
    const sessionAppts = store.appointments.filter((a) => a.sessionId === sessionId);
    const otherAppts = store.appointments.filter((a) => a.sessionId !== sessionId);

    const res = mutator(session, sessionAppts);
    store.sessions[sessIdx] = res.session;
    store.appointments = [...otherAppts, ...res.appointments];
    saveStore(store);
    return res;
  },

  async bookAppointment(sessionId, payload) {
    return this.mutateSessionQueue(sessionId, (session, appts) =>
      bookAppointmentInQueue(session, appts, payload)
    );
  },

  async startSession(sessionId, actor) {
    const res = await this.mutateSessionQueue(sessionId, (session, appts) =>
      startSessionInQueue(session, appts)
    );
    const store = loadStore();
    appendAudit(store, {
      actor,
      action: 'SESSION_STARTED',
      targetType: 'session',
      targetId: sessionId,
      summary: `Started session ${sessionId} (current token #${res.session.currentToken || '-'})`,
    });
    saveStore(store);
    return res;
  },

  async completeCurrentConsultation(sessionId) {
    return this.mutateSessionQueue(sessionId, (session, appts) =>
      completeCurrentInQueue(session, appts)
    );
  },

  async skipCurrentPatient(sessionId) {
    return this.mutateSessionQueue(sessionId, (session, appts) =>
      skipCurrentInQueue(session, appts)
    );
  },

  async cancelAppointment(sessionId, appointmentId) {
    return this.mutateSessionQueue(sessionId, (session, appts) =>
      cancelAppointmentInQueue(session, appts, appointmentId)
    );
  },

  async updateSessionDelay(sessionId, delayNote) {
    return this.mutateSessionQueue(sessionId, (session, appts) => {
      const updated = { ...session, delayNote: String(delayNote).trim() };
      return recalculateSessionQueue(updated, appts);
    });
  },

  async closeSession(sessionId) {
    const store = loadStore();
    const idx = store.sessions.findIndex((s) => s.id === sessionId);
    if (idx === -1) throw new Error('Session not found.');
    store.sessions[idx] = { ...store.sessions[idx], status: 'closed' };
    saveStore(store);
    return store.sessions[idx];
  },

  // --- Patient History & Prescriptions (Consent-Gated + Audited) ---
  async viewPatientHistory(appointmentId, actor) {
    const store = loadStore();
    const appt = store.appointments.find((a) => a.id === appointmentId);
    if (!appt) throw new Error('Appointment not found.');
    if (actor?.role === 'doctor' && appt.doctorId !== actor.doctorId) {
      throw new Error('Permission denied: appointment belongs to another doctor.');
    }

    if (!appt.consentShareHistory) {
      return {
        consentGranted: false,
        message: 'Patient has not allowed history sharing',
        patient: null,
        records: [],
      };
    }

    const patient = store.patients[appt.patientId] || {
      id: appt.patientId,
      name: appt.patientName,
      age: appt.patientAge || 32,
      gender: 'Not specified',
      bloodGroup: 'O+',
      allergies: ['None recorded'],
      chronicConditions: [],
    };
    const records = store.records
      .filter((r) => r.patientId === appt.patientId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    appendAudit(store, {
      actor,
      action: 'RECORD_VIEWED',
      targetType: 'patient',
      targetId: appt.patientId,
      summary: `Doctor viewed consented history for ${appt.patientName}`,
      metadata: { appointmentId },
    });
    saveStore(store);

    return { consentGranted: true, patient, records };
  },

  async createPrescriptionRecord(payload, actor) {
    const store = loadStore();
    const appt = store.appointments.find((a) => a.id === payload.appointmentId);
    if (!appt) throw new Error('Appointment not found.');
    const doctor = store.doctors.find((d) => d.id === appt.doctorId);

    const recordId = `rec_${Date.now()}`;
    const newRecord = {
      id: recordId,
      patientId: appt.patientId,
      doctorId: appt.doctorId,
      doctorName: doctor?.name || actor?.displayName || 'Doctor',
      hospitalId: appt.hospitalId,
      appointmentId: appt.id,
      diagnosis: String(payload.diagnosis).trim(),
      medicines: payload.medicines || [],
      advice: String(payload.advice || '').trim(),
      filePath: payload.fileName ? `records/${appt.patientId}/${recordId}/file` : null,
      fileName: payload.fileName || null,
      followUpDate: payload.followUpDate || '',
      createdAt: new Date().toISOString(),
    };

    store.records = [newRecord, ...store.records];

    appendAudit(store, {
      actor,
      action: 'PRESCRIPTION_UPLOADED',
      targetType: 'record',
      targetId: recordId,
      summary: `Prescription saved for ${appt.patientName} — ${newRecord.diagnosis}`,
      metadata: { patientId: appt.patientId, appointmentId: appt.id },
    });

    saveStore(store);
    return newRecord;
  },

  // --- Audit Logs ---
  async listAuditLogs() {
    const store = loadStore();
    return store.auditLogs;
  },
};
