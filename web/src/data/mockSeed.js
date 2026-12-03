import { encodeGeohash } from '../shared/geohash';
import { recalculateSessionQueue } from '../shared/queueEngine';

export function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildTodayIsoTime(hours, minutes) {
  const now = new Date();
  now.setHours(hours, minutes, 0, 0);
  return now.toISOString();
}

export function createInitialSeed() {
  const today = getTodayDateString();
  const nowMs = Date.now();
  const sessionStart = buildTodayIsoTime(9, 30);
  const sessionEnd = buildTodayIsoTime(13, 30);

  const hospitals = [
    {
      id: 'hosp_demo_01',
      name: 'CureCare Velachery Multispeciality Clinic (DEMO)',
      address: '42, 100 Feet Bypass Road, Velachery',
      city: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '600042',
      phone: '+91 44 0000 1234',
      email: 'desk@curecare-demo.example',
      registrationNumber: 'TN-DEMO-REG-2026-0042',
      location: { lat: 12.9756, lng: 80.2207 },
      geohash: encodeGeohash(12.9756, 80.2207),
      updatedAt: new Date(nowMs).toISOString(),
    },
  ];

  const doctors = [
    {
      id: 'doc_ananya',
      hospitalId: 'hosp_demo_01',
      name: 'Dr. Ananya Sundaram (Demo)',
      photoUrl: '',
      photoStoragePath: 'doctorPhotos/doc_ananya.jpg',
      specialty: 'General Medicine & Diabetology',
      qualification: 'MBBS, MD (General Medicine)',
      experienceYears: 11,
      languages: ['English', 'Tamil', 'Hindi'],
      consultationFee: 500,
      avgConsultMinutes: 15,
      confirmedLimit: 15,
      maxPerSession: 40,
      verificationStatus: 'approved',
      rejectionReason: '',
      isActive: true,
      userId: 'uid_doc_ananya',
      loginEmail: 'doctor@curecare.demo',
      createdAt: new Date(nowMs - 86400_000 * 5).toISOString(),
    },
    {
      id: 'doc_karthik',
      hospitalId: 'hosp_demo_01',
      name: 'Dr. Karthik Natarajan (Demo)',
      photoUrl: '',
      photoStoragePath: 'doctorPhotos/doc_karthik.jpg',
      specialty: 'Pediatrics',
      qualification: 'MBBS, DCH',
      experienceYears: 7,
      languages: ['English', 'Tamil'],
      consultationFee: 450,
      avgConsultMinutes: 15,
      confirmedLimit: 15,
      maxPerSession: 40,
      verificationStatus: 'pending',
      rejectionReason: '',
      isActive: false,
      userId: null,
      loginEmail: '',
      createdAt: new Date(nowMs - 3600_000 * 6).toISOString(),
    },
  ];

  const licenseVerifications = [
    {
      id: 'doc_ananya',
      doctorId: 'doc_ananya',
      hospitalId: 'hosp_demo_01',
      doctorName: 'Dr. Ananya Sundaram (Demo)',
      specialty: 'General Medicine & Diabetology',
      licenseNumber: 'TNMC-DEMO-88412',
      councilName: 'Tamil Nadu Medical Council',
      documentPath: 'licenses/hosp_demo_01/doc_ananya/file',
      documentName: 'tnmc_demo_certificate_ananya.pdf',
      documentPreviewText: 'SYNTHETIC DEMO DOCUMENT — Tamil Nadu Medical Council Provisional Verification Record (Not a real certificate).',
      status: 'approved',
      reviewNote: 'Verified against demo council registry.',
      reviewedBy: 'uid_super_admin',
      reviewedAt: new Date(nowMs - 86400_000 * 4).toISOString(),
      submittedAt: new Date(nowMs - 86400_000 * 5).toISOString(),
    },
    {
      id: 'doc_karthik',
      doctorId: 'doc_karthik',
      hospitalId: 'hosp_demo_01',
      doctorName: 'Dr. Karthik Natarajan (Demo)',
      specialty: 'Pediatrics',
      licenseNumber: 'NMC-DEMO-91204',
      councilName: 'National Medical Commission (NMC)',
      documentPath: 'licenses/hosp_demo_01/doc_karthik/file',
      documentName: 'nmc_demo_license_karthik.pdf',
      documentPreviewText: 'SYNTHETIC DEMO DOCUMENT — NMC Demo Registration Certificate for Hackathon Evaluation.',
      status: 'pending',
      reviewNote: '',
      reviewedBy: null,
      reviewedAt: null,
      submittedAt: new Date(nowMs - 3600_000 * 6).toISOString(),
    },
  ];

  const sessionId = `doc_ananya_${today}`;
  const rawSession = {
    id: sessionId,
    doctorId: 'doc_ananya',
    hospitalId: 'hosp_demo_01',
    date: today,
    startTime: sessionStart,
    endTime: sessionEnd,
    avgMinutes: 15,
    confirmedLimit: 15,
    maxPerSession: 40,
    currentToken: null,
    delayNote: '',
    status: 'scheduled',
    createdAt: new Date(nowMs - 3600_000 * 12).toISOString(),
  };

  const mockNames = [
    ['Arjun Mehta', 34, true],
    ['Divya Krishnan', 29, false],
    ['Suresh Iyer', 56, true],
    ['Meenakshi Raman', 42, true],
    ['Vikram Nair', 38, false],
    ['Lakshmi Narayanan', 61, true],
    ['Rohan Deshmukh', 27, true],
    ['Priya Subramanian', 31, false],
    ['Siddharth Verma', 45, true],
    ['Kavitha Balaji', 36, true],
    ['Nitin Kulkarni', 50, false],
    ['Anitha Rajendran', 33, true],
    ['Deepak Sharma', 40, true],
    ['Shruti Menon', 25, false],
    ['Rajeshwari Pillai', 58, true],
    ['Gaurav Joshi', 30, true],
    ['Harini Venkat', 28, false],
  ];

  const rawAppointments = mockNames.map(([name, age, consent], idx) => {
    const tokenNumber = idx + 1;
    return {
      id: `appt_${sessionId}_${tokenNumber}`,
      sessionId,
      doctorId: 'doc_ananya',
      hospitalId: 'hosp_demo_01',
      patientId: `pat_${String(tokenNumber).padStart(2, '0')}`,
      patientName: `${name} (Demo)`,
      patientAge: age,
      patientPhoneMasked: `+91 98XXX XX${String(100 + tokenNumber).slice(-3)}`,
      tokenNumber,
      slotType: tokenNumber <= 15 ? 'confirmed' : 'estimated',
      queueOrder: tokenNumber,
      skipCount: 0,
      status: idx < 3 ? 'checked_in' : 'booked',
      consentShareHistory: consent,
      bookedAt: new Date(nowMs - (30 - idx) * 60_000).toISOString(),
      updatedAt: new Date(nowMs - (30 - idx) * 60_000).toISOString(),
    };
  });

  const recalc = recalculateSessionQueue(rawSession, rawAppointments, nowMs);

  const patients = {
    pat_01: {
      id: 'pat_01',
      name: 'Arjun Mehta (Demo)',
      age: 34,
      gender: 'Male',
      bloodGroup: 'B+',
      allergies: ['Penicillin (Demo)'],
      chronicConditions: ['Mild Hypertension (Demo)'],
    },
    pat_02: {
      id: 'pat_02',
      name: 'Divya Krishnan (Demo)',
      age: 29,
      gender: 'Female',
      bloodGroup: 'O+',
      allergies: ['None reported'],
      chronicConditions: [],
    },
    pat_03: {
      id: 'pat_03',
      name: 'Suresh Iyer (Demo)',
      age: 56,
      gender: 'Male',
      bloodGroup: 'A+',
      allergies: ['Sulfa drugs (Demo)'],
      chronicConditions: ['Type 2 Diabetes (Demo)'],
    },
  };

  const records = [
    {
      id: 'rec_demo_01',
      patientId: 'pat_01',
      doctorId: 'doc_ananya',
      doctorName: 'Dr. Ananya Sundaram (Demo)',
      hospitalId: 'hosp_demo_01',
      appointmentId: 'past_appt_01',
      diagnosis: 'Seasonal Viral Fever (Demo Record)',
      medicines: [
        { name: 'Paracetamol 650mg', dose: '1-0-1 after food', days: 3, note: 'If fever > 100°F' },
        { name: 'Cetirizine 10mg', dose: '0-0-1 at night', days: 5, note: 'For nasal congestion' },
      ],
      advice: 'Hydrate well and monitor temperature twice daily.',
      filePath: null,
      fileName: null,
      followUpDate: '',
      createdAt: new Date(nowMs - 86400_000 * 14).toISOString(),
    },
    {
      id: 'rec_demo_02',
      patientId: 'pat_03',
      doctorId: 'doc_ananya',
      doctorName: 'Dr. Ananya Sundaram (Demo)',
      hospitalId: 'hosp_demo_01',
      appointmentId: 'past_appt_02',
      diagnosis: 'Routine Glycemic Follow-up (Demo Record)',
      medicines: [
        { name: 'Metformin 500mg SR', dose: '1-0-0 with breakfast', days: 30, note: 'Continue daily' },
      ],
      advice: '30-minute brisk walk daily; repeat HbA1c in 3 months.',
      filePath: 'records/pat_03/rec_demo_02/file',
      fileName: 'hba1c_demo_lab.pdf',
      followUpDate: '2027-03-01',
      createdAt: new Date(nowMs - 86400_000 * 30).toISOString(),
    },
  ];

  const auditLogs = [
    {
      id: 'log_seed_01',
      actorId: 'uid_super_admin',
      actorRole: 'super_admin',
      action: 'DOCTOR_APPROVED',
      targetType: 'doctor',
      targetId: 'doc_ananya',
      summary: 'Approved license for Dr. Ananya Sundaram (Demo)',
      metadata: { councilName: 'Tamil Nadu Medical Council' },
      createdAt: new Date(nowMs - 86400_000 * 4).toISOString(),
    },
  ];

  const demoUsers = [
    {
      uid: 'uid_hosp_admin',
      email: 'admin@hospital.demo',
      password: 'password123',
      displayName: 'Priya Venkat (Hospital Admin)',
      role: 'hospital_admin',
      hospitalId: 'hosp_demo_01',
      doctorId: null,
    },
    {
      uid: 'uid_doc_ananya',
      email: 'doctor@curecare.demo',
      password: 'password123',
      displayName: 'Dr. Ananya Sundaram (Demo)',
      role: 'doctor',
      hospitalId: 'hosp_demo_01',
      doctorId: 'doc_ananya',
    },
    {
      uid: 'uid_super_admin',
      email: 'super@platform.demo',
      password: 'password123',
      displayName: 'Raghav Menon (Platform Admin)',
      role: 'super_admin',
      hospitalId: null,
      doctorId: null,
    },
  ];

  return {
    hospitals,
    doctors,
    licenseVerifications,
    sessions: [recalc.session],
    appointments: recalc.appointments,
    patients,
    records,
    auditLogs,
    demoUsers,
  };
}
