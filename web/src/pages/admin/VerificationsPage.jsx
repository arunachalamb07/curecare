import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileText, ShieldCheck, XCircle, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { backend } from '../../services/backendAdapter';
import { QueueStatusBadge } from '../../components/QueueStatusBadge';

export function VerificationsPage() {
  const { user } = useAuth();
  const [verifications, setVerifications] = useState([]);
  const [rejectNotes, setRejectNotes] = useState({});
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = async () => {
    const list = await backend.listLicenseVerifications();
    setVerifications(list);
  };

  useEffect(() => {
    load();
  }, []);

  const handleDecision = async (doctorId, decision) => {
    setError('');
    setFeedback('');
    const note = rejectNotes[doctorId] || '';
    if (decision === 'rejected' && !note.trim()) {
      setError(`Please enter a rejection reason for ${doctorId} before rejecting.`);
      return;
    }

    setBusyId(doctorId);
    try {
      await backend.reviewDoctorVerification({ doctorId, decision, reviewNote: note }, user);
      setFeedback(
        decision === 'approved'
          ? `Doctor ${doctorId} approved and activated (isActive: true).`
          : `Doctor ${doctorId} rejected with reviewNote.`
      );
      await load();
    } catch (err) {
      setError(err.message || 'Action failed');
    } finally {
      setBusyId('');
    }
  };

  const pendingCount = verifications.filter((v) => v.status === 'pending').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-brand-600" />
            Doctor Medical License Verifications
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Inspect private license numbers, council registrations, and private storage documents before activating doctors.
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
          {pendingCount} Pending Review
        </span>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {feedback && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="space-y-4">
        {verifications.map((ver) => (
          <div key={ver.id} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="text-lg font-bold text-slate-900">{ver.doctorName}</h3>
                  <QueueStatusBadge status={ver.status} />
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {ver.specialty} • Hospital ID: <code>{ver.hospitalId}</code> • Submitted:{' '}
                  {new Date(ver.submittedAt).toLocaleString()}
                </p>
              </div>
              <div className="text-right text-xs">
                <div className="font-mono font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded">
                  License: {ver.licenseNumber}
                </div>
                <div className="text-slate-500 mt-1">{ver.councilName}</div>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs space-y-1">
              <div className="font-semibold text-slate-700 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-brand-600" />
                Private License Document: <code>{ver.documentPath}</code> ({ver.documentName})
              </div>
              <p className="text-slate-600">
                {ver.documentPreviewText || 'Stored in private Cloud Storage (accessible only to Platform Admin & owning Hospital Admin).'}
              </p>
            </div>

            {ver.status === 'pending' ? (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <input
                  type="text"
                  placeholder="Review note (required if rejecting, optional on approval)..."
                  value={rejectNotes[ver.doctorId] || ''}
                  onChange={(e) => setRejectNotes({ ...rejectNotes, [ver.doctorId]: e.target.value })}
                  className="flex-1 min-w-[240px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === ver.doctorId}
                    onClick={() => handleDecision(ver.doctorId, 'rejected')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold disabled:opacity-60"
                  >
                    <XCircle className="w-4 h-4" />
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={busyId === ver.doctorId}
                    onClick={() => handleDecision(ver.doctorId, 'approved')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Approve & Activate
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-600 pt-2 border-t border-slate-100">
                <strong>Review Decision ({ver.status}):</strong> {ver.reviewNote || 'No note added.'}{' '}
                {ver.reviewedAt ? `• ${new Date(ver.reviewedAt).toLocaleString()}` : ''}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
