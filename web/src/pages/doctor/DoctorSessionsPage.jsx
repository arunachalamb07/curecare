import React, { useEffect, useState } from 'react';
import { Calendar, Plus, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { backend } from '../../services/backendAdapter';
import { getTodayDateString } from '../../data/mockSeed';
import { QueueStatusBadge } from '../../components/QueueStatusBadge';

export function DoctorSessionsPage() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [pastPatients, setPastPatients] = useState([]);
  const [form, setForm] = useState({
    date: getTodayDateString(),
    startTime: '17:00',
    endTime: '20:00',
    avgMinutes: 15,
    confirmedLimit: 15,
    maxPerSession: 40,
  });
  const [msg, setMsg] = useState('');

  const load = async () => {
    const [sess, past] = await Promise.all([
      backend.listSessions({ doctorId: user.doctorId }),
      backend.listDoctorPastAppointments(user.doctorId),
    ]);
    setSessions(sess);
    setPastPatients(past);
  };

  useEffect(() => {
    load();
  }, [user.doctorId]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setMsg('');
    await backend.createSession({ ...form, doctorId: user.doctorId }, user);
    setMsg('New availability session created.');
    await load();
  };

  const handleCloseSession = async (sessionId) => {
    await backend.closeSession(sessionId);
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Users className="w-6 h-6 text-brand-600" />
          My Availability & Past Patients
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Schedule your own consultation slots and review completed/cancelled/no-show patient history.
        </p>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{msg}</div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
            <Plus className="w-4 h-4 text-brand-600" />
            Add Availability Session
          </h2>
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">Start</label>
                <input
                  type="time"
                  required
                  value={form.startTime}
                  onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">End</label>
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
                  className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Confirmed</label>
                <input
                  type="number"
                  min="1"
                  value={form.confirmedLimit}
                  onChange={(e) => setForm({ ...form, confirmedLimit: e.target.value })}
                  className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Max</label>
                <input
                  type="number"
                  min="1"
                  value={form.maxPerSession}
                  onChange={(e) => setForm({ ...form, maxPerSession: e.target.value })}
                  className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold"
            >
              Create Session
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-6">
          {/* Sessions list */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-brand-600" />
              My Sessions ({sessions.length})
            </h2>
            <div className="space-y-2.5">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="p-3.5 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-sm"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {s.date} •{' '}
                      {new Date(s.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} –{' '}
                      {new Date(s.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                    <div className="text-xs text-slate-500">
                      ID: <code>{s.id}</code> • {s.avgMinutes}m avg • Max {s.maxPerSession} tokens
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <QueueStatusBadge status={s.status} />
                    {s.status !== 'closed' && (
                      <button
                        type="button"
                        onClick={() => handleCloseSession(s.id)}
                        className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700"
                      >
                        Close Session
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Past patients */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <h2 className="text-base font-bold text-slate-900 mb-3">Past Patients ({pastPatients.length})</h2>
            {pastPatients.length === 0 ? (
              <p className="text-sm text-slate-500">
                No completed, cancelled, or no-show visits yet. Process patients in <strong>Today Queue</strong> to see them here.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2">Token</th>
                      <th className="px-3 py-2">Patient</th>
                      <th className="px-3 py-2">Session</th>
                      <th className="px-3 py-2">Outcome</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pastPatients.map((p) => (
                      <tr key={p.id}>
                        <td className="px-3 py-2 font-bold">#{p.tokenNumber}</td>
                        <td className="px-3 py-2">{p.patientName}</td>
                        <td className="px-3 py-2 font-mono text-slate-500">{p.sessionId}</td>
                        <td className="px-3 py-2">
                          <QueueStatusBadge status={p.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
