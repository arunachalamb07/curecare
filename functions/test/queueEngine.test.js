import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bookAppointmentInQueue,
  startSessionInQueue,
  completeCurrentInQueue,
  skipCurrentInQueue,
  cancelAppointmentInQueue,
  recalculateSessionQueue,
} from '../src/queueEngine.js';

function makeSession(overrides = {}) {
  return {
    id: 'doc_1_2026-12-03',
    doctorId: 'doc_1',
    hospitalId: 'hosp_1',
    date: '2026-12-03',
    startTime: '2026-12-03T10:00:00.000Z',
    endTime: '2026-12-03T14:00:00.000Z',
    avgMinutes: 15,
    confirmedLimit: 15,
    maxPerSession: 40,
    currentToken: null,
    delayNote: '',
    status: 'scheduled',
    ...overrides,
  };
}

test('assigns confirmed for tokens 1..15 and estimated for 16+', () => {
  let session = makeSession();
  let appts = [];
  const now = Date.parse('2026-12-03T09:30:00.000Z');

  for (let i = 1; i <= 17; i += 1) {
    const res = bookAppointmentInQueue(
      session,
      appts,
      { patientId: `p_${i}`, patientName: `Patient ${i}`, consentShareHistory: true },
      now
    );
    session = res.session;
    appts = res.appointments;
  }

  assert.equal(appts.length, 17);
  assert.equal(appts[0].tokenNumber, 1);
  assert.equal(appts[0].slotType, 'confirmed');
  assert.equal(appts[14].tokenNumber, 15);
  assert.equal(appts[14].slotType, 'confirmed');
  assert.equal(appts[15].tokenNumber, 16);
  assert.equal(appts[15].slotType, 'estimated');
  assert.equal(appts[16].tokenNumber, 17);
  assert.equal(appts[16].slotType, 'estimated');
});

test('calculates etaTime using max(now, session.startTime) + patientsAhead * avgMinutes', () => {
  let session = makeSession({ startTime: '2026-12-03T10:00:00.000Z', avgMinutes: 15 });
  let appts = [];
  const beforeStart = Date.parse('2026-12-03T09:00:00.000Z');

  for (let i = 1; i <= 3; i += 1) {
    const res = bookAppointmentInQueue(
      session,
      appts,
      { patientId: `p_${i}`, patientName: `Patient ${i}` },
      beforeStart
    );
    session = res.session;
    appts = res.appointments;
  }

  // Before session start: startPoint = 10:00
  assert.equal(appts[0].patientsAhead, 0);
  assert.equal(appts[0].etaTime, '2026-12-03T10:00:00.000Z');
  assert.equal(appts[2].patientsAhead, 2);
  assert.equal(appts[2].etaTime, '2026-12-03T10:30:00.000Z');

  // After session start: startPoint = now (10:20)
  const afterStart = Date.parse('2026-12-03T10:20:00.000Z');
  const recalc = recalculateSessionQueue(session, appts, afterStart);
  assert.equal(recalc.appointments[2].etaTime, '2026-12-03T10:50:00.000Z');
});

test('Start Session & DONE advance queue and recalculate patientsAhead', () => {
  let session = makeSession();
  let appts = [];
  const now = Date.parse('2026-12-03T10:00:00.000Z');

  for (let i = 1; i <= 3; i += 1) {
    const res = bookAppointmentInQueue(
      session,
      appts,
      { patientId: `p_${i}`, patientName: `Patient ${i}` },
      now
    );
    session = res.session;
    appts = res.appointments;
  }

  let res = startSessionInQueue(session, appts, now);
  assert.equal(res.session.status, 'in_progress');
  assert.equal(res.session.currentToken, 1);
  assert.equal(res.appointments[0].status, 'in_consultation');
  assert.equal(res.appointments[1].patientsAhead, 1);

  res = completeCurrentInQueue(res.session, res.appointments, now + 10 * 60_000);
  assert.equal(res.appointments.find((a) => a.tokenNumber === 1).status, 'done');
  assert.equal(res.session.currentToken, 2);
  assert.equal(res.appointments.find((a) => a.tokenNumber === 2).status, 'in_consultation');
  assert.equal(res.appointments.find((a) => a.tokenNumber === 3).patientsAhead, 1);
});

test('First Skip moves patient to end via queueOrder; Second Skip marks no_show', () => {
  let session = makeSession();
  let appts = [];
  const now = Date.parse('2026-12-03T10:00:00.000Z');

  for (let i = 1; i <= 2; i += 1) {
    const res = bookAppointmentInQueue(
      session,
      appts,
      { patientId: `p_${i}`, patientName: `Patient ${i}` },
      now
    );
    session = res.session;
    appts = res.appointments;
  }

  let res = startSessionInQueue(session, appts, now);
  // Skip token #1 once
  res = skipCurrentInQueue(res.session, res.appointments, now + 60_000);
  const token1AfterFirstSkip = res.appointments.find((a) => a.tokenNumber === 1);
  const token2AfterFirstSkip = res.appointments.find((a) => a.tokenNumber === 2);

  assert.equal(token1AfterFirstSkip.status, 'skipped');
  assert.equal(token1AfterFirstSkip.skipCount, 1);
  assert.ok(token1AfterFirstSkip.queueOrder > token2AfterFirstSkip.queueOrder);
  assert.equal(token2AfterFirstSkip.status, 'in_consultation');
  assert.equal(res.session.currentToken, 2);

  // Complete token #2 -> token #1 comes back into consultation
  res = completeCurrentInQueue(res.session, res.appointments, now + 120_000);
  assert.equal(res.session.currentToken, 1);
  assert.equal(res.appointments.find((a) => a.tokenNumber === 1).status, 'in_consultation');

  // Skip token #1 a second time -> no_show
  res = skipCurrentInQueue(res.session, res.appointments, now + 180_000);
  const token1AfterSecondSkip = res.appointments.find((a) => a.tokenNumber === 1);
  assert.equal(token1AfterSecondSkip.status, 'no_show');
  assert.equal(token1AfterSecondSkip.skipCount, 2);
  assert.equal(res.session.currentToken, null);
});

test('Cancel of confirmed slot promotes first active estimated patient to confirmed', () => {
  let session = makeSession({ confirmedLimit: 2, maxPerSession: 5 });
  let appts = [];
  const now = Date.parse('2026-12-03T10:00:00.000Z');

  for (let i = 1; i <= 4; i += 1) {
    const res = bookAppointmentInQueue(
      session,
      appts,
      { id: `a_${i}`, patientId: `p_${i}`, patientName: `Patient ${i}` },
      now
    );
    session = res.session;
    appts = res.appointments;
  }

  assert.equal(appts.find((a) => a.tokenNumber === 3).slotType, 'estimated');

  const res = cancelAppointmentInQueue(session, appts, 'a_1', now + 60_000);
  assert.equal(res.appointments.find((a) => a.id === 'a_1').status, 'cancelled');
  assert.equal(res.promotedAppointmentId, 'a_3');
  assert.equal(res.appointments.find((a) => a.id === 'a_3').slotType, 'confirmed');
  assert.equal(res.appointments.find((a) => a.id === 'a_4').slotType, 'estimated');
});
