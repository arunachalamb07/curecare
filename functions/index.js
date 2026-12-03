import { initializeApp } from 'firebase-admin/app';
import { setGlobalOptions } from 'firebase-functions/v2';

initializeApp();
setGlobalOptions({ region: 'asia-south1' });

export { createDoctorAccount } from './src/authFunctions.js';
export { reviewDoctorVerification } from './src/verificationFunctions.js';
export {
  bookAppointment,
  startSession,
  completeCurrentConsultation,
  skipCurrentPatient,
  cancelAppointment,
  updateSessionDelay,
  onSessionQueueChanged,
} from './src/queueFunctions.js';
export { viewPatientHistory, createPrescriptionRecord } from './src/recordFunctions.js';
