import React, { useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import { backend } from '../services/backendAdapter';

export function DemoBookingModal({ session, onClose, onBooked }) {
  const [patientName, setPatientName] = useState('Karthika Murugan (Demo)');
  const [patientAge, setPatientAge] = useState(31);
  const [consentShareHistory, setConsentShareHistory] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleBook = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await backend.bookAppointment(session.id, {
        patientId: `pat_sim_${Date.now()}`,
        patientName,
        patientAge: Number(patientAge),
        consentShareHistory,
      });
      onBooked(res);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to book appointment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-brand-600" />
            <h3 className="text-lg font-semibold text-slate-900">Simulate Patient Token Booking</h3>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-500 mb-4">
          Books the next sequential token into <code>{session.id}</code> using the atomic queue engine.
          Tokens 1–{session.confirmedLimit} are <strong>Confirmed</strong>; tokens {Number(session.confirmedLimit) + 1}–{session.maxPerSession} are <strong>Estimated</strong>.
        </p>

        {error && (
          <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleBook} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Patient Name (Synthetic)</label>
            <input
              type="text"
              required
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Age</label>
            <input
              type="number"
              min="1"
              max="110"
              required
              value={patientAge}
              onChange={(e) => setPatientAge(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={consentShareHistory}
              onChange={(e) => setConsentShareHistory(e.target.checked)}
              className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            <span>Grant DPDP consent to share past medical history</span>
          </label>

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-60"
            >
              {submitting ? 'Booking...' : 'Book Next Token'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
