/**
 * Deterministic Queue & ETA Engine for CureCare
 * Shared across Cloud Functions and Web Mock/Optimistic Engine.
 */

export const ACTIVE_QUEUE_STATUSES = ['booked', 'checked_in', 'in_consultation'];
export const WAITING_QUEUE_STATUSES = ['booked', 'checked_in', 'skipped'];
export const TERMINAL_STATUSES = ['done', 'cancelled', 'no_show'];

export function toMillis(value) {
  if (!value) return Date.now();
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Date.parse(value);
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (value instanceof Date) return value.getTime();
  return Date.now();
}

export function sortByQueueOrder(appointments) {
  return [...appointments].sort((a, b) => {
    const orderDiff = (a.queueOrder ?? a.tokenNumber ?? 0) - (b.queueOrder ?? b.tokenNumber ?? 0);
    if (orderDiff !== 0) return orderDiff;
    return (a.tokenNumber ?? 0) - (b.tokenNumber ?? 0);
  });
}

/**
 * Recalculates patientsAhead, etaTime, and session.currentToken.
 * Strict formula:
 * - patientsAhead = count of same-session appointments with status in
 *   ["booked", "checked_in", "in_consultation"] and queueOrder < current.queueOrder
 * - startPoint = max(now, session.startTime)
 * - etaTime = startPoint + (patientsAhead * session.avgMinutes)
 */
export function recalculateSessionQueue(session, appointments, nowMs = Date.now()) {
  const startMs = toMillis(session.startTime);
  const startPointMs = Math.max(nowMs, startMs);
  const avgMinutes = Number(session.avgMinutes || 15);

  const clonedAppointments = sortByQueueOrder(appointments).map((appt) => ({ ...appt }));
  const activeCountPool = clonedAppointments.filter((a) => ACTIVE_QUEUE_STATUSES.includes(a.status));

  for (const appt of clonedAppointments) {
    if (ACTIVE_QUEUE_STATUSES.includes(appt.status) || appt.status === 'skipped') {
      const ahead = activeCountPool.filter(
        (other) => other.id !== appt.id && other.queueOrder < appt.queueOrder
      ).length;
      appt.patientsAhead = ahead;
      appt.etaTime = new Date(startPointMs + ahead * avgMinutes * 60_000).toISOString();
    } else {
      appt.patientsAhead = 0;
      appt.etaTime = null;
    }
  }

  const inConsultation = clonedAppointments.find((a) => a.status === 'in_consultation');
  const nextSession = {
    ...session,
    currentToken: inConsultation ? inConsultation.tokenNumber : null,
  };

  return {
    session: nextSession,
    appointments: clonedAppointments,
  };
}

/**
 * Books a new appointment into the session with strict confirmed vs estimated token allocation.
 */
export function bookAppointmentInQueue(session, appointments, payload, nowMs = Date.now()) {
  if (session.status === 'closed' || session.status === 'cancelled') {
    throw new Error(`Cannot book into a ${session.status} session.`);
  }

  const maxPerSession = Number(session.maxPerSession || 40);
  const confirmedLimit = Number(session.confirmedLimit || 15);

  const maxToken = appointments.reduce((max, a) => Math.max(max, a.tokenNumber || 0), 0);
  const tokenNumber = maxToken + 1;
  if (tokenNumber > maxPerSession) {
    throw new Error(`Session is full (max ${maxPerSession} tokens).`);
  }

  const maxOrder = appointments.reduce((max, a) => Math.max(max, a.queueOrder || 0), 0);
  const queueOrder = maxOrder + 1;

  const activeConfirmedCount = appointments.filter(
    (a) => a.slotType === 'confirmed' && !TERMINAL_STATUSES.includes(a.status)
  ).length;
  const slotType =
    tokenNumber <= confirmedLimit || activeConfirmedCount < confirmedLimit
      ? 'confirmed'
      : 'estimated';

  const newAppt = {
    id: payload.id || `appt_${session.id}_${tokenNumber}`,
    sessionId: session.id,
    doctorId: session.doctorId,
    hospitalId: session.hospitalId,
    patientId: payload.patientId,
    patientName: payload.patientName,
    patientAge: payload.patientAge ?? 32,
    patientPhoneMasked: payload.patientPhoneMasked || '+91 98XXX XX410',
    tokenNumber,
    slotType,
    queueOrder,
    skipCount: 0,
    status: payload.status || 'booked',
    consentShareHistory: Boolean(payload.consentShareHistory),
    bookedAt: new Date(nowMs).toISOString(),
    updatedAt: new Date(nowMs).toISOString(),
  };

  const result = recalculateSessionQueue(session, [...appointments, newAppt], nowMs);
  const createdAppointment = result.appointments.find((a) => a.id === newAppt.id);
  return { ...result, createdAppointment };
}

/**
 * Starts a scheduled session and moves the first waiting patient into consultation.
 */
export function startSessionInQueue(session, appointments, nowMs = Date.now()) {
  if (session.status === 'closed' || session.status === 'cancelled') {
    throw new Error(`Cannot start a ${session.status} session.`);
  }

  const nextAppts = sortByQueueOrder(appointments).map((a) => ({ ...a }));
  const hasCurrent = nextAppts.some((a) => a.status === 'in_consultation');
  if (!hasCurrent) {
    const firstWaiting = nextAppts.find((a) => WAITING_QUEUE_STATUSES.includes(a.status));
    if (firstWaiting) {
      firstWaiting.status = 'in_consultation';
      firstWaiting.updatedAt = new Date(nowMs).toISOString();
    }
  }

  const nextSession = {
    ...session,
    status: 'in_progress',
    updatedAt: new Date(nowMs).toISOString(),
  };

  return recalculateSessionQueue(nextSession, nextAppts, nowMs);
}

/**
 * Marks the current in_consultation patient as done and advances the next waiting patient.
 */
export function completeCurrentInQueue(session, appointments, nowMs = Date.now()) {
  const nextAppts = sortByQueueOrder(appointments).map((a) => ({ ...a }));
  const current = nextAppts.find((a) => a.status === 'in_consultation');
  if (!current) {
    throw new Error('No patient is currently in consultation.');
  }

  current.status = 'done';
  current.completedAt = new Date(nowMs).toISOString();
  current.updatedAt = new Date(nowMs).toISOString();

  const nextWaiting = nextAppts.find((a) => WAITING_QUEUE_STATUSES.includes(a.status));
  if (nextWaiting) {
    nextWaiting.status = 'in_consultation';
    nextWaiting.updatedAt = new Date(nowMs).toISOString();
  }

  return recalculateSessionQueue(
    { ...session, updatedAt: new Date(nowMs).toISOString() },
    nextAppts,
    nowMs
  );
}

/**
 * Skips the current in_consultation patient:
 * - 1st skip: skipCount=1, status='skipped', moves to end of queue via queueOrder
 * - 2nd skip: status='no_show'
 * Then advances the next waiting patient into consultation.
 */
export function skipCurrentInQueue(session, appointments, nowMs = Date.now()) {
  const nextAppts = sortByQueueOrder(appointments).map((a) => ({ ...a }));
  const current = nextAppts.find((a) => a.status === 'in_consultation');
  if (!current) {
    throw new Error('No patient is currently in consultation to skip.');
  }

  const prevSkips = current.skipCount || 0;
  if (prevSkips === 0) {
    const maxOrder = nextAppts.reduce((max, a) => Math.max(max, a.queueOrder || 0), 0);
    current.skipCount = 1;
    current.queueOrder = maxOrder + 1;
    current.status = 'skipped';
  } else {
    current.skipCount = prevSkips + 1;
    current.status = 'no_show';
  }
  current.updatedAt = new Date(nowMs).toISOString();

  const nextWaiting = nextAppts.find(
    (a) => a.id !== current.id && WAITING_QUEUE_STATUSES.includes(a.status)
  );
  if (nextWaiting) {
    nextWaiting.status = 'in_consultation';
    nextWaiting.updatedAt = new Date(nowMs).toISOString();
  }

  return recalculateSessionQueue(
    { ...session, updatedAt: new Date(nowMs).toISOString() },
    nextAppts,
    nowMs
  );
}

/**
 * Cancels an appointment and promotes the first active estimated patient to confirmed
 * when a confirmed slot is freed.
 */
export function cancelAppointmentInQueue(session, appointments, appointmentId, nowMs = Date.now()) {
  const nextAppts = sortByQueueOrder(appointments).map((a) => ({ ...a }));
  const target = nextAppts.find((a) => a.id === appointmentId);
  if (!target) {
    throw new Error('Appointment not found.');
  }
  if (TERMINAL_STATUSES.includes(target.status)) {
    throw new Error(`Appointment is already ${target.status}.`);
  }

  const freedConfirmed = target.slotType === 'confirmed';
  const wasInConsultation = target.status === 'in_consultation';

  target.status = 'cancelled';
  target.updatedAt = new Date(nowMs).toISOString();

  let promotedAppointmentId = null;
  if (freedConfirmed) {
    const firstEstimated = [...nextAppts]
      .filter((a) => a.slotType === 'estimated' && WAITING_QUEUE_STATUSES.includes(a.status))
      .sort((a, b) => (a.tokenNumber || 0) - (b.tokenNumber || 0))[0];

    if (firstEstimated) {
      firstEstimated.slotType = 'confirmed';
      firstEstimated.promotedFromEstimated = true;
      firstEstimated.updatedAt = new Date(nowMs).toISOString();
      promotedAppointmentId = firstEstimated.id;
    }
  }

  if (wasInConsultation) {
    const nextWaiting = nextAppts.find((a) => WAITING_QUEUE_STATUSES.includes(a.status));
    if (nextWaiting) {
      nextWaiting.status = 'in_consultation';
      nextWaiting.updatedAt = new Date(nowMs).toISOString();
    }
  }

  const result = recalculateSessionQueue(
    { ...session, updatedAt: new Date(nowMs).toISOString() },
    nextAppts,
    nowMs
  );
  return { ...result, promotedAppointmentId };
}
