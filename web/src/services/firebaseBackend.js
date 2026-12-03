import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { httpsCallable } from 'firebase/functions';
import { auth, db, storage, functions } from '../config/firebase';
import { encodeGeohash } from '../shared/geohash';

export const firebaseBackend = {
  async signIn(email, password) {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const tokenResult = await cred.user.getIdTokenResult(true);
    return {
      uid: cred.user.uid,
      email: cred.user.email,
      displayName: cred.user.displayName || cred.user.email,
      role: tokenResult.claims.role || 'hospital_admin',
      hospitalId: tokenResult.claims.hospitalId || null,
      doctorId: tokenResult.claims.doctorId || null,
    };
  },

  async signOutUser() {
    if (auth) await signOut(auth);
  },

  async getHospital(hospitalId) {
    const snap = await getDoc(doc(db, 'hospitals', hospitalId));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },

  async updateHospital(hospitalId, updates) {
    const lat = Number(updates.location?.lat ?? 19.076);
    const lng = Number(updates.location?.lng ?? 72.8777);
    const payload = {
      ...updates,
      location: { lat, lng },
      geohash: updates.geohash || encodeGeohash(lat, lng),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'hospitals', hospitalId), payload, { merge: true });
    return { id: hospitalId, ...payload };
  },

  async listDoctors(hospitalId = null) {
    const q = hospitalId
      ? query(collection(db, 'doctors'), where('hospitalId', '==', hospitalId))
      : collection(db, 'doctors');
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async listLicenseVerifications(hospitalId = null) {
    const q = hospitalId
      ? query(collection(db, 'licenseVerifications'), where('hospitalId', '==', hospitalId))
      : collection(db, 'licenseVerifications');
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async addDoctorWithLicense(payload, actor) {
    const doctorRef = doc(collection(db, 'doctors'));
    const doctorId = doctorRef.id;
    const hospitalId = actor.hospitalId;

    let photoUrl = '';
    if (payload.photoFile) {
      const photoRef = ref(storage, `doctorPhotos/${doctorId}.jpg`);
      await uploadBytes(photoRef, payload.photoFile);
      photoUrl = await getDownloadURL(photoRef);
    }

    const licensePath = `licenses/${hospitalId}/${doctorId}/file`;
    if (payload.licenseFile) {
      const licRef = ref(storage, licensePath);
      await uploadBytes(licRef, payload.licenseFile);
    }

    const doctorData = {
      hospitalId,
      name: payload.name.trim(),
      photoUrl,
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
      createdAt: serverTimestamp(),
    };

    const verData = {
      doctorId,
      hospitalId,
      doctorName: doctorData.name,
      specialty: doctorData.specialty,
      licenseNumber: payload.licenseNumber.trim(),
      councilName: payload.councilName.trim(),
      documentPath: licensePath,
      documentName: payload.licenseFileName || 'license_document',
      status: 'pending',
      reviewNote: '',
      submittedAt: serverTimestamp(),
    };

    await Promise.all([
      setDoc(doctorRef, doctorData),
      setDoc(doc(db, 'licenseVerifications', doctorId), verData),
    ]);

    return {
      doctor: { id: doctorId, ...doctorData },
      verification: { id: doctorId, ...verData },
    };
  },

  async reviewDoctorVerification({ doctorId, decision, reviewNote }) {
    const fn = httpsCallable(functions, 'reviewDoctorVerification');
    const res = await fn({ doctorId, decision, reviewNote });
    return res.data;
  },

  async createDoctorAccount({ doctorId, email, password }) {
    const fn = httpsCallable(functions, 'createDoctorAccount');
    const res = await fn({ doctorId, email, password });
    return res.data;
  },

  async listSessions({ hospitalId = null, doctorId = null } = {}) {
    const conditions = [];
    if (hospitalId) conditions.push(where('hospitalId', '==', hospitalId));
    if (doctorId) conditions.push(where('doctorId', '==', doctorId));
    const q = conditions.length
      ? query(collection(db, 'sessions'), ...conditions)
      : collection(db, 'sessions');
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async createSession(payload, actor) {
    const sessionId = `${payload.doctorId}_${payload.date}`;
    const data = {
      doctorId: payload.doctorId,
      hospitalId: actor.hospitalId,
      date: payload.date,
      startTime: new Date(`${payload.date}T${payload.startTime}:00`).toISOString(),
      endTime: new Date(`${payload.date}T${payload.endTime}:00`).toISOString(),
      avgMinutes: Number(payload.avgMinutes || 15),
      confirmedLimit: Number(payload.confirmedLimit || 15),
      maxPerSession: Number(payload.maxPerSession || 40),
      currentToken: null,
      delayNote: '',
      status: 'scheduled',
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'sessions', sessionId), data);
    return { id: sessionId, ...data };
  },

  async getSessionAppointments(sessionId) {
    const q = query(
      collection(db, 'appointments'),
      where('sessionId', '==', sessionId),
      orderBy('queueOrder', 'asc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async listDoctorPastAppointments(doctorId) {
    const q = query(
      collection(db, 'appointments'),
      where('doctorId', '==', doctorId),
      orderBy('bookedAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((a) => ['done', 'no_show', 'cancelled'].includes(a.status));
  },

  async bookAppointment(sessionId, payload) {
    const fn = httpsCallable(functions, 'bookAppointment');
    const res = await fn({ sessionId, ...payload });
    return res.data;
  },

  async startSession(sessionId) {
    const fn = httpsCallable(functions, 'startSession');
    const res = await fn({ sessionId });
    return res.data;
  },

  async completeCurrentConsultation(sessionId) {
    const fn = httpsCallable(functions, 'completeCurrentConsultation');
    const res = await fn({ sessionId });
    return res.data;
  },

  async skipCurrentPatient(sessionId) {
    const fn = httpsCallable(functions, 'skipCurrentPatient');
    const res = await fn({ sessionId });
    return res.data;
  },

  async cancelAppointment(sessionId, appointmentId) {
    const fn = httpsCallable(functions, 'cancelAppointment');
    const res = await fn({ sessionId, appointmentId });
    return res.data;
  },

  async updateSessionDelay(sessionId, delayNote) {
    const fn = httpsCallable(functions, 'updateSessionDelay');
    const res = await fn({ sessionId, delayNote });
    return res.data;
  },

  async closeSession(sessionId) {
    await updateDoc(doc(db, 'sessions', sessionId), { status: 'closed' });
    return { id: sessionId, status: 'closed' };
  },

  async viewPatientHistory(appointmentId) {
    const fn = httpsCallable(functions, 'viewPatientHistory');
    const res = await fn({ appointmentId });
    return res.data;
  },

  async createPrescriptionRecord(payload) {
    let filePath = '';
    if (payload.file && payload.patientId) {
      const recordId = `rec_${Date.now()}`;
      filePath = `records/${payload.patientId}/${recordId}/file`;
      await uploadBytes(ref(storage, filePath), payload.file);
    }
    const fn = httpsCallable(functions, 'createPrescriptionRecord');
    const res = await fn({ ...payload, filePath });
    return res.data;
  },

  async listAuditLogs() {
    const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
};
