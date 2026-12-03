import React, { useEffect, useState } from 'react';
import {
  FileText,
  Lock,
  Plus,
  ShieldAlert,
  Trash2,
  Upload,
  X,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { backend } from '../../services/backendAdapter';

export function PatientRecordModal({ appointment, onClose, onSaved }) {
  const { user } = useAuth();
  const [historyState, setHistoryState] = useState({ loading: true, consentGranted: false, patient: null, records: [] });
  const [diagnosis, setDiagnosis] = useState('');
  const [advice, setAdvice] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [medicines, setMedicines] = useState([{ name: '', dose: '1-0-1', days: 5, note: 'After food' }]);
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    backend
      .viewPatientHistory(appointment.id, user)
      .then((res) => {
        if (mounted) setHistoryState({ loading: false, ...res });
      })
      .catch((err) => {
        if (mounted) setHistoryState({ loading: false, consentGranted: false, message: err.message, records: [] });
      });
    return () => {
      mounted = false;
    };
  }, [appointment.id, user]);

  const addMedicineRow = () => {
    setMedicines((prev) => [...prev, { name: '', dose: '1-0-1', days: 3, note: '' }]);
  };

  const updateMed = (idx, field, val) => {
    setMedicines((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m)));
  };

  const removeMed = (idx) => {
    setMedicines((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSavePrescription = async (e) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    setSaving(true);
    try {
      const cleanMeds = medicines
        .filter((m) => m.name.trim())
        .map((m) => ({
          name: m.name.trim(),
          dose: m.dose.trim(),
          days: Number(m.days || 1),
          note: m.note.trim(),
        }));
      await backend.createPrescriptionRecord(
        {
          appointmentId: appointment.id,
          patientId: appointment.patientId,
          diagnosis,
          medicines: cleanMeds,
          advice,
          followUpDate,
          file,
          fileName: file ? file.name : null,
        },
        user
      );
      setSavedMsg('Prescription saved & logged to auditLogs.');
      setDiagnosis('');
      setAdvice('');
      setFollowUpDate('');
      setFile(null);
      if (historyState.consentGranted) {
        const refreshed = await backend.viewPatientHistory(appointment.id, user);
        setHistoryState({ loading: false, ...refreshed });
      }
      if (onSaved) onSaved();
    } catch (err) {
      setError(err.message || 'Failed to save prescription');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/55 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-xl max-w-4xl w-full p-6 border border-slate-200 my-8">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-brand-50 text-brand-700 font-bold text-sm border border-brand-200">
                Token #{appointment.tokenNumber}
              </span>
              <h3 className="text-xl font-bold text-slate-900">{appointment.patientName}</h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Age {appointment.patientAge || '—'} • {appointment.patientPhoneMasked} • DPDP Consent:{' '}
              <strong>{appointment.consentShareHistory ? 'Granted' : 'Not Granted'}</strong>
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid lg:grid-cols-2 gap-6 pt-5">
          {/* Left: Consent-Gated Patient Profile & Past Records */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-brand-600" />
              Patient Profile & Past Visits
            </h4>

            {historyState.loading ? (
              <div className="p-6 text-center text-sm text-slate-500 bg-slate-50 rounded-xl">
                Checking DPDP consent & loading records...
              </div>
            ) : !historyState.consentGranted ? (
              <div className="p-5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-2">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <Lock className="w-4 h-4 text-amber-700" />
                  Patient has not allowed history sharing
                </div>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Under CureCare DPDP Act 2023 privacy rules, past medical records and clinical profile are hidden
                  because <code>consentShareHistory</code> is not active for this appointment. You may still write a new
                  prescription for this visit.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {historyState.patient && (
                  <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">Clinical Summary</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                        Consent Active (Logged)
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1 text-slate-700">
                      <div>
                        <span className="text-slate-500">Gender:</span> {historyState.patient.gender}
                      </div>
                      <div>
                        <span className="text-slate-500">Blood Group:</span> {historyState.patient.bloodGroup}
                      </div>
                      <div className="col-span-2">
                        <span className="text-slate-500">Allergies:</span>{' '}
                        {(historyState.patient.allergies || []).join(', ') || 'None'}
                      </div>
                      <div className="col-span-2">
                        <span className="text-slate-500">Chronic Conditions:</span>{' '}
                        {(historyState.patient.chronicConditions || []).join(', ') || 'None'}
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {historyState.records.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                      No previous visits or records found for this patient.
                    </div>
                  ) : (
                    historyState.records.map((rec) => (
                      <div key={rec.id} className="p-3.5 rounded-xl border border-slate-200 bg-white text-xs space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">{rec.diagnosis}</span>
                          <span className="text-slate-400">
                            {new Date(rec.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="text-slate-500">{rec.doctorName}</div>
                        {rec.medicines?.length > 0 && (
                          <ul className="list-disc pl-4 text-slate-700 space-y-0.5">
                            {rec.medicines.map((m, idx) => (
                              <li key={idx}>
                                <strong>{m.name}</strong> — {m.dose} × {m.days}d {m.note ? `(${m.note})` : ''}
                              </li>
                            ))}
                          </ul>
                        )}
                        {rec.advice && <div className="text-slate-600 italic">Advice: {rec.advice}</div>}
                        {rec.fileName && (
                          <div className="text-brand-700 font-medium flex items-center gap-1">
                            <FileText className="w-3.5 h-3.5" /> Attachment: {rec.fileName}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right: Write / Upload Prescription */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-brand-600" />
              Write Prescription / Record
            </h4>

            {savedMsg && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{savedMsg}</span>
              </div>
            )}
            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <ShieldAlert className="w-4 h-4" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSavePrescription} className="space-y-3 bg-slate-50 rounded-xl p-4 border border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Diagnosis</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Acute Upper Respiratory Infection"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">Medicines</label>
                  <button
                    type="button"
                    onClick={addMedicineRow}
                    className="text-xs text-brand-700 hover:text-brand-800 font-semibold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Medicine
                  </button>
                </div>
                <div className="space-y-2">
                  {medicines.map((med, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                      <input
                        type="text"
                        placeholder="Medicine"
                        value={med.name}
                        onChange={(e) => updateMed(idx, 'name', e.target.value)}
                        className="col-span-4 px-2 py-1.5 border border-slate-300 rounded bg-white text-xs"
                      />
                      <input
                        type="text"
                        placeholder="1-0-1"
                        value={med.dose}
                        onChange={(e) => updateMed(idx, 'dose', e.target.value)}
                        className="col-span-3 px-2 py-1.5 border border-slate-300 rounded bg-white text-xs"
                      />
                      <input
                        type="number"
                        min="1"
                        placeholder="Days"
                        value={med.days}
                        onChange={(e) => updateMed(idx, 'days', e.target.value)}
                        className="col-span-2 px-2 py-1.5 border border-slate-300 rounded bg-white text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Note"
                        value={med.note}
                        onChange={(e) => updateMed(idx, 'note', e.target.value)}
                        className="col-span-2 px-2 py-1.5 border border-slate-300 rounded bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => removeMed(idx)}
                        className="col-span-1 text-slate-400 hover:text-rose-600 flex justify-center"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Clinical Advice</label>
                <textarea
                  rows={2}
                  placeholder="Rest, hydration, lab tests if symptoms persist..."
                  value={advice}
                  onChange={(e) => setAdvice(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Follow-up Date (Optional)</label>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Optional File (`records/&#123;patient&#125;/...`)
                  </label>
                  <label className="flex items-center gap-1.5 px-3 py-1.5 border border-dashed border-slate-300 rounded-lg text-xs bg-white text-slate-600 cursor-pointer hover:bg-slate-50 truncate">
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{file ? file.name : 'Attach PDF / Rx scan'}</span>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      className="hidden"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Prescription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
