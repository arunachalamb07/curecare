import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Play,
  SkipForward,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { backend } from '../../services/backendAdapter';
import { QueueStatusBadge, SlotTypeBadge } from '../../components/QueueStatusBadge';
import { DemoBookingModal } from '../../components/DemoBookingModal';
import { PatientRecordModal } from './PatientRecordModal';

export function DoctorQueuePage() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [appointments, setAppointments] = useState([]);
  const [delayInput, setDelayInput] = useState('');
  const [showBookingSim, setShowBookingSim] = useState(false);
  const [recordTarget, setRecordTarget] = useState(null);
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);

  const loadSessions = async () => {
    const sess = await backend.listSessions({ doctorId: user.doctorId });
    setSessions(sess);
    if (sess.length && !selectedSessionId) {
      setSelectedSessionId(sess[0].id);
      setDelayInput(sess[0].delayNote || '');
    }
  };

  const loadQueue = async (sessId) => {
    if (!sessId) return;
    const [sess, appts] = await Promise.all([
      backend.listSessions({ doctorId: user.doctorId }),
      backend.getSessionAppointments(sessId),
    ]);
    setSessions(sess);
    setAppointments(appts);
    const active = sess.find((s) => s.id === sessId);
    if (active) setDelayInput(active.delayNote || '');
  };

  useEffect(() => {
    loadSessions();
  }, [user.doctorId]);

  useEffect(() => {
    if (selectedSessionId) loadQueue(selectedSessionId);
  }, [selectedSessionId]);

  const currentSession = sessions.find((s) => s.id === selectedSessionId);
  const currentPatient = appointments.find((a) => a.status === 'in_consultation');

  const runAction = async (fn, successMsg) => {
    setBusy(true);
    setToast('');
    try {
      await fn();
      await loadQueue(selectedSessionId);
      if (successMsg) setToast(successMsg);
    } catch (err) {
      setToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleStartSession = () =>
    runAction(() => backend.startSession(selectedSessionId, user), 'Session started — first patient is now In Consultation.');

  const handleDone = () =>
    runAction(
      () => backend.completeCurrentConsultation(selectedSessionId),
      'Marked current patient DONE and advanced next token.'
    );

  const handleSkip = () =>
    runAction(
      () => backend.skipCurrentPatient(selectedSessionId),
      currentPatient?.skipCount >= 1
        ? '2nd skip — patient marked No Show and next token called.'
        : '1st skip — patient moved to end of queue via queueOrder.'
    );

  const handleCancel = (apptId) =>
    runAction(
      async () => {
        const res = await backend.cancelAppointment(selectedSessionId, apptId);
        if (res.promotedAppointmentId) {
          setToast('Appointment cancelled — 1st Estimated patient automatically promoted to Confirmed!');
        } else {
          setToast('Appointment cancelled and queue ETAs recalculated.');
        }
      },
      ''
    );

  const handleSaveDelay = async (e) => {
    e.preventDefault();
    await runAction(() => backend.updateSessionDelay(selectedSessionId, delayInput), 'Delay note updated.');
  };

  return (
    <div className="space-y-6">
      {/* Header + Session Picker */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Activity className="w-6 h-6 text-brand-600" />
            Doctor Live Queue Console
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage consultations, advance tokens with <strong>DONE</strong> / <strong>Skip</strong>, and access consent-gated records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedSessionId}
            onChange={(e) => setSelectedSessionId(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white font-medium"
          >
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.date} ({s.status}) — {s.id}
              </option>
            ))}
          </select>

          {currentSession && (
            <button
              type="button"
              onClick={() => setShowBookingSim(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <UserPlus className="w-4 h-4 text-brand-600" />
              Simulate Patient Booking
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-lg bg-brand-50 border border-brand-200 text-brand-900 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {currentSession ? (
        <>
          {/* Current Consultation Control Card */}
          <div className="grid lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Session</span>
                  <QueueStatusBadge status={currentSession.status} />
                  <span className="text-xs text-slate-500">
                    • Avg {currentSession.avgMinutes}m • Confirmed Limit: {currentSession.confirmedLimit}
                  </span>
                </div>
                <div className="text-xs text-slate-500">
                  Start:{' '}
                  <strong>
                    {new Date(currentSession.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </strong>
                </div>
              </div>

              {currentPatient ? (
                <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-2xl font-extrabold text-emerald-800">
                        Token #{currentPatient.tokenNumber}
                      </span>
                      <SlotTypeBadge
                        slotType={currentPatient.slotType}
                        promotedFromEstimated={currentPatient.promotedFromEstimated}
                      />
                      {currentPatient.skipCount > 0 && (
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-xs font-semibold">
                          Previously Skipped ({currentPatient.skipCount}) — Next skip marks No Show
                        </span>
                      )}
                    </div>
                    <div className="text-lg font-bold text-slate-900">{currentPatient.patientName}</div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      Age {currentPatient.patientAge} • {currentPatient.patientPhoneMasked} • History Consent:{' '}
                      <strong>{currentPatient.consentShareHistory ? 'Allowed' : 'Not Allowed'}</strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setRecordTarget(currentPatient)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold"
                    >
                      <FileText className="w-4 h-4 text-brand-600" />
                      Clinical / Rx
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleSkip}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold disabled:opacity-60"
                    >
                      <SkipForward className="w-4 h-4" />
                      Skip
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleDone}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      DONE
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="font-bold text-slate-800">
                      {currentSession.status === 'scheduled'
                        ? 'Session has not started yet'
                        : 'No patient currently in consultation'}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {currentSession.status === 'scheduled'
                        ? 'Click Start Session to move the first waiting patient into consultation.'
                        : 'All waiting patients have been processed or session is closed.'}
                    </p>
                  </div>
                  {currentSession.status === 'scheduled' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleStartSession}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold shadow-sm"
                    >
                      <Play className="w-4 h-4" />
                      Start Session
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Delay Note Card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 mb-2">
                  <Clock className="w-4 h-4 text-brand-600" />
                  Doctor Delay Note
                </h3>
                <p className="text-xs text-slate-500 mb-3">
                  Optional broadcast note shown to waiting patients and hospital desk (triggers FCM hook in Firebase).
                </p>
              </div>
              <form onSubmit={handleSaveDelay} className="space-y-3">
                <textarea
                  rows={3}
                  placeholder="e.g., Running 15 mins late due to emergency ward round"
                  value={delayInput}
                  onChange={(e) => setDelayInput(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                >
                  Update Delay Note
                </button>
              </form>
            </div>
          </div>

          {/* Queue Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-slate-900">Ordered Waiting Queue ({appointments.length} tokens)</h2>
                <p className="text-xs text-slate-500">
                  Tokens 1–{currentSession.confirmedLimit} are <strong>Confirmed</strong>; tokens{' '}
                  {Number(currentSession.confirmedLimit) + 1}+ are <strong>Estimated</strong> (rough times that may change).
                </p>
              </div>
              <div className="text-xs text-slate-500">
                Formula: <code>etaTime = max(now, startTime) + patientsAhead × {currentSession.avgMinutes}m</code>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Token</th>
                    <th className="px-4 py-3">Queue Pos</th>
                    <th className="px-4 py-3">Patient</th>
                    <th className="px-4 py-3">Slot Type</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Ahead</th>
                    <th className="px-4 py-3">ETA</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {appointments.map((appt) => (
                    <tr
                      key={appt.id}
                      className={
                        appt.status === 'in_consultation'
                          ? 'bg-emerald-50/50'
                          : appt.slotType === 'estimated' && !['done', 'cancelled', 'no_show'].includes(appt.status)
                          ? 'bg-amber-50/25'
                          : ''
                      }
                    >
                      <td className="px-4 py-3 font-bold text-slate-900">#{appt.tokenNumber}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">#{appt.queueOrder}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{appt.patientName}</div>
                        <div className="text-xs text-slate-500">
                          Consent: {appt.consentShareHistory ? 'Yes' : 'No'}
                          {appt.skipCount > 0 ? ` • Skips: ${appt.skipCount}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <SlotTypeBadge slotType={appt.slotType} promotedFromEstimated={appt.promotedFromEstimated} />
                      </td>
                      <td className="px-4 py-3">
                        <QueueStatusBadge status={appt.status} />
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-700">
                        {['done', 'cancelled', 'no_show'].includes(appt.status) ? '—' : appt.patientsAhead}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {appt.etaTime ? (
                          <div>
                            <span className="font-medium">
                              {new Date(appt.etaTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            {appt.slotType === 'estimated' && (
                              <span className="block text-[11px] text-amber-700">Rough ETA (may change)</span>
                            )}
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setRecordTarget(appt)}
                            className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700"
                          >
                            Record / Rx
                          </button>
                          {!['done', 'cancelled', 'no_show'].includes(appt.status) && (
                            <button
                              type="button"
                              onClick={() => handleCancel(appt.id)}
                              className="p-1 rounded text-rose-600 hover:bg-rose-50"
                              title="Cancel appointment (promotes 1st Estimated if Confirmed)"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
          No sessions assigned to your account yet. Go to <strong>Availability & Past Patients</strong> to create one.
        </div>
      )}

      {showBookingSim && currentSession && (
        <DemoBookingModal
          session={currentSession}
          onClose={() => setShowBookingSim(false)}
          onBooked={() => loadQueue(selectedSessionId)}
        />
      )}

      {recordTarget && (
        <PatientRecordModal
          appointment={recordTarget}
          onClose={() => setRecordTarget(null)}
          onSaved={() => loadQueue(selectedSessionId)}
        />
      )}
    </div>
  );
}
