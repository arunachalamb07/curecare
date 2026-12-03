import React, { useEffect, useState } from 'react';
import { CalendarClock, Eye, Plus, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { backend } from '../../services/backendAdapter';
import { getTodayDateString } from '../../data/mockSeed';
import { QueueStatusBadge, SlotTypeBadge } from '../../components/QueueStatusBadge';

export function SessionsQueuesPage() {
  const { user } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [appointments, setAppointments] = useState([]);
  const [form, setForm] = useState({
    doctorId: '',
    date: getTodayDateString(),
    startTime: '10:00',
    endTime: '14:00',
    avgMinutes: 15,
    confirmedLimit: 15,
    maxPerSession: 40,
  });
  const [error, setError] = useState('');

  const loadAll = async () => {
    const [docs, sess] = await Promise.all([
      backend.listDoctors(user.hospitalId),
      backend.listSessions({ hospitalId: user.hospitalId }),
    ]);
    setDoctors(docs);
    setSessions(sess);
    const activeDoc = docs.find((d) => d.isActive);
    if (activeDoc && !form.doctorId) {
      setForm((f) => ({
        ...f,
        doctorId: activeDoc.id,
        avgMinutes: activeDoc.avgConsultMinutes,
        confirmedLimit: activeDoc.confirmedLimit,
        maxPerSession: activeDoc.maxPerSession,
      }));
    }
    if (sess.length && !selectedSessionId) {
      setSelectedSessionId(sess[0].id);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user.hospitalId]);

  useEffect(() => {
    if (selectedSessionId) {
      backend.getSessionAppointments(selectedSessionId).then(setAppointments);
    }
  }, [selectedSessionId]);

  const handleCreateSession = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const created = await backend.createSession(form, user);
      await loadAll();
      setSelectedSessionId(created.id);
    } catch (err) {
      setError(err.message);
    }
  };

  const activeDoctors = doctors.filter((d) => d.isActive);
  const selectedSession = sessions.find((s) => s.id === selectedSessionId);
  const doctorMap = Object.fromEntries(doctors.map((d) => [d.id, d]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <CalendarClock className="w-6 h-6 text-brand-600" />
            Doctor Working Sessions & Live Queue Overview
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Schedule <code>doctorId_YYYY-MM-DD</code> sessions and monitor live hospital queues (read-only).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            loadAll();
            if (selectedSessionId) backend.getSessionAppointments(selectedSessionId).then(setAppointments);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Session Scheduler */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
            <Plus className="w-4 h-4 text-brand-600" />
            Create Doctor Session
          </h2>
          {error && (
            <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
          )}
          <form onSubmit={handleCreateSession} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Approved Active Doctor</label>
              <select
                required
                value={form.doctorId}
                onChange={(e) => {
                  const doc = activeDoctors.find((d) => d.id === e.target.value);
                  setForm({
                    ...form,
                    doctorId: e.target.value,
                    avgMinutes: doc?.avgConsultMinutes ?? 15,
                    confirmedLimit: doc?.confirmedLimit ?? 15,
                    maxPerSession: doc?.maxPerSession ?? 40,
                  });
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              >
                {activeDoctors.length === 0 && <option value="">No approved active doctors</option>}
                {activeDoctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.specialty})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Session Date</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Start Time</label>
                <input
                  type="time"
                  required
                  value={form.startTime}
                  onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">End Time</label>
                <input
                  type="time"
                  required
                  value={form.endTime}
                  onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Avg Min</label>
                <input
                  type="number"
                  min="5"
                  value={form.avgMinutes}
                  onChange={(e) => setForm({ ...form, avgMinutes: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Confirmed</label>
                <input
                  type="number"
                  min="1"
                  value={form.confirmedLimit}
                  onChange={(e) => setForm({ ...form, confirmedLimit: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Max Slots</label>
                <input
                  type="number"
                  min="1"
                  value={form.maxPerSession}
                  onChange={(e) => setForm({ ...form, maxPerSession: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!form.doctorId}
              className="w-full py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold disabled:opacity-50"
            >
              Schedule Session
            </button>
          </form>
        </div>

        {/* Read-Only Live Queue Overview */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Eye className="w-4 h-4 text-brand-600" />
                Live Hospital Queues (Read-Only)
              </h2>
              <select
                value={selectedSessionId}
                onChange={(e) => setSelectedSessionId(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white font-medium"
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {doctorMap[s.doctorId]?.name || s.doctorId} — {s.date} ({s.status})
                  </option>
                ))}
              </select>
            </div>

            {selectedSession ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
                    <div className="text-xs text-slate-500">Session Status</div>
                    <div className="mt-1">
                      <QueueStatusBadge status={selectedSession.status} />
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
                    <div className="text-xs text-slate-500">Current Token</div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5">
                      {selectedSession.currentToken ? `#${selectedSession.currentToken}` : '—'}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
                    <div className="text-xs text-slate-500">Total Booked</div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5">{appointments.length}</div>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
                    <div className="text-xs text-slate-500">Avg / Delay</div>
                    <div className="text-sm font-semibold text-slate-800 mt-1">
                      {selectedSession.avgMinutes}m {selectedSession.delayNote ? `• ${selectedSession.delayNote}` : ''}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto max-h-96 overflow-y-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 sticky top-0 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2.5">Token</th>
                        <th className="px-3 py-2.5">Patient</th>
                        <th className="px-3 py-2.5">Slot Type</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5">Ahead</th>
                        <th className="px-3 py-2.5">ETA</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {appointments.map((a) => (
                        <tr key={a.id} className={a.status === 'in_consultation' ? 'bg-emerald-50/40' : ''}>
                          <td className="px-3 py-2.5 font-bold text-slate-900">#{a.tokenNumber}</td>
                          <td className="px-3 py-2.5 text-slate-800">{a.patientName}</td>
                          <td className="px-3 py-2.5">
                            <SlotTypeBadge slotType={a.slotType} promotedFromEstimated={a.promotedFromEstimated} />
                          </td>
                          <td className="px-3 py-2.5">
                            <QueueStatusBadge status={a.status} />
                          </td>
                          <td className="px-3 py-2.5 font-medium">{a.patientsAhead}</td>
                          <td className="px-3 py-2.5 text-slate-600">
                            {a.etaTime
                              ? new Date(a.etaTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                              : '—'}
                          </td>
                        </tr>
                      ))}
                      {appointments.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                            No appointments booked in this session yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="p-6 text-center text-sm text-slate-500">No sessions scheduled yet.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
