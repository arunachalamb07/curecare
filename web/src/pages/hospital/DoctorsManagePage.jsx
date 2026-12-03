import React, { useEffect, useState } from 'react';
import {
  FileCheck2,
  KeyRound,
  Plus,
  Stethoscope,
  Upload,
  X,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { backend } from '../../services/backendAdapter';
import { QueueStatusBadge } from '../../components/QueueStatusBadge';

const INITIAL_FORM = {
  name: '',
  specialty: 'Cardiology',
  qualification: 'MBBS, MD',
  experienceYears: 5,
  languages: 'English, Tamil',
  consultationFee: 600,
  avgConsultMinutes: 15,
  confirmedLimit: 15,
  maxPerSession: 40,
  licenseNumber: '',
  councilName: 'Tamil Nadu Medical Council',
  photoFile: null,
  photoDataUrl: '',
  licenseFile: null,
  licenseFileName: '',
  licenseFilePreview: '',
};

export function DoctorsManagePage() {
  const { user } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [verifications, setVerifications] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [accountTarget, setAccountTarget] = useState(null);
  const [accountForm, setAccountForm] = useState({ email: '', password: 'password123' });
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState({ type: '', text: '' });

  const loadData = async () => {
    const [docs, vers] = await Promise.all([
      backend.listDoctors(user.hospitalId),
      backend.listLicenseVerifications(user.hospitalId),
    ]);
    setDoctors(docs);
    setVerifications(vers);
  };

  useEffect(() => {
    loadData();
  }, [user.hospitalId]);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setForm((f) => ({ ...f, photoFile: file, photoDataUrl: reader.result }));
    reader.readAsDataURL(file);
  };

  const handleLicenseChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setForm((f) => ({
      ...f,
      licenseFile: file,
      licenseFileName: file.name,
      licenseFilePreview: `Uploaded private document: ${file.name} (${Math.round(file.size / 1024)} KB)`,
    }));
  };

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setBanner({ type: '', text: '' });
    try {
      await backend.addDoctorWithLicense(form, user);
      setShowAddModal(false);
      setForm(INITIAL_FORM);
      setBanner({
        type: 'success',
        text: 'Doctor added with private license document. Status is Pending until Platform Admin approves.',
      });
      await loadData();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateLogin = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setBanner({ type: '', text: '' });
    try {
      await backend.createDoctorAccount(
        {
          doctorId: accountTarget.id,
          email: accountForm.email,
          password: accountForm.password,
        },
        user
      );
      setAccountTarget(null);
      setBanner({
        type: 'success',
        text: `Login account created and linked for ${accountTarget.name} (${accountForm.email}).`,
      });
      await loadData();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const getVerification = (doctorId) => verifications.find((v) => v.doctorId === doctorId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Stethoscope className="w-6 h-6 text-brand-600" />
            Doctors & License Onboarding
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Add doctors, upload private medical licenses to <code>licenses/{user.hospitalId}/...</code>, and link login accounts once approved.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Add Doctor & License
        </button>
      </div>

      {banner.text && (
        <div
          className={`p-3.5 rounded-lg border text-sm flex items-center gap-2 ${
            banner.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {banner.type === 'error' ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          <span>{banner.text}</span>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {doctors.map((doc) => {
          const ver = getVerification(doc.id);
          return (
            <div key={doc.id} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  {doc.photoUrl ? (
                    <img
                      src={doc.photoUrl}
                      alt={doc.name}
                      className="w-14 h-14 rounded-xl object-cover border border-slate-200"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-brand-50 text-brand-700 font-bold flex items-center justify-center border border-brand-200 text-lg">
                      {doc.name
                        .replace(/^Dr\.\s*/i, '')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                  )}
                  <div>
                    <h3 className="font-bold text-slate-900">{doc.name}</h3>
                    <p className="text-xs text-slate-600">
                      {doc.specialty} • {doc.qualification}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {doc.experienceYears} yrs exp • ₹{doc.consultationFee} • {doc.languages?.join(', ')}
                    </p>
                  </div>
                </div>
                <QueueStatusBadge status={doc.verificationStatus} />
              </div>

              <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-lg p-2.5 text-xs">
                <div>
                  <span className="text-slate-500 block">Avg Consult</span>
                  <span className="font-semibold text-slate-800">{doc.avgConsultMinutes} min</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Confirmed Limit</span>
                  <span className="font-semibold text-slate-800">{doc.confirmedLimit} tokens</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Max / Session</span>
                  <span className="font-semibold text-slate-800">{doc.maxPerSession} tokens</span>
                </div>
              </div>

              {ver && (
                <div className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                      <FileCheck2 className="w-3.5 h-3.5 text-slate-500" />
                      Private License Record (Hidden from public)
                    </span>
                    <span className="font-mono text-slate-600">{ver.licenseNumber}</span>
                  </div>
                  <div className="text-slate-500">
                    {ver.councilName} • File: <code>{ver.documentPath}</code>
                  </div>
                  {doc.verificationStatus === 'rejected' && (doc.rejectionReason || ver.reviewNote) && (
                    <div className="mt-1.5 p-2 rounded bg-rose-50 border border-rose-200 text-rose-800">
                      <strong>Rejection Reason:</strong> {doc.rejectionReason || ver.reviewNote}
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                <div>
                  {doc.isActive ? (
                    <span className="text-emerald-700 font-semibold">Active for Booking</span>
                  ) : (
                    <span className="text-amber-700 font-medium">Inactive until Platform Admin approves</span>
                  )}
                </div>

                {doc.verificationStatus === 'approved' && !doc.userId && (
                  <button
                    type="button"
                    onClick={() => {
                      setAccountTarget(doc);
                      setAccountForm({
                        email: `${doc.id}@curecare.demo`,
                        password: 'password123',
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Create Doctor Login
                  </button>
                )}

                {doc.userId && (
                  <span className="text-slate-600 font-medium">
                    Login linked: <code>{doc.loginEmail || doc.userId}</code>
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Doctor Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full p-6 border border-slate-200 my-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">Onboard Doctor & Submit License</h3>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddDoctor} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Doctor Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="Dr. Meera Subramanian"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Specialty</label>
                  <input
                    type="text"
                    required
                    value={form.specialty}
                    onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Qualification</label>
                  <input
                    type="text"
                    required
                    value={form.qualification}
                    onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Languages (comma-separated)</label>
                  <input
                    type="text"
                    required
                    value={form.languages}
                    onChange={(e) => setForm({ ...form, languages: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Experience (Years)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.experienceYears}
                    onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Consultation Fee (₹)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.consultationFee}
                    onChange={(e) => setForm({ ...form, consultationFee: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Avg Minutes</label>
                  <input
                    type="number"
                    min="5"
                    required
                    value={form.avgConsultMinutes}
                    onChange={(e) => setForm({ ...form, avgConsultMinutes: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Confirmed Limit</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.confirmedLimit}
                    onChange={(e) => setForm({ ...form, confirmedLimit: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Max / Session</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.maxPerSession}
                    onChange={(e) => setForm({ ...form, maxPerSession: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-sm"
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Private License Verification (DPDP Restricted)
                </div>
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Medical License Number</label>
                    <input
                      type="text"
                      required
                      placeholder="TNMC-DEMO-12345"
                      value={form.licenseNumber}
                      onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Medical Council Name</label>
                    <input
                      type="text"
                      required
                      value={form.councilName}
                      onChange={(e) => setForm({ ...form, councilName: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Doctor Photo (`doctorPhotos/&#123;id&#125;.jpg`)
                    </label>
                    <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-lg text-xs text-slate-600 cursor-pointer hover:bg-slate-50">
                      <Upload className="w-4 h-4 text-slate-400" />
                      <span>{form.photoFile ? form.photoFile.name : 'Choose photo (optional)'}</span>
                      <input type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
                    </label>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      License Document (`licenses/.../file`)
                    </label>
                    <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-lg text-xs text-slate-600 cursor-pointer hover:bg-slate-50">
                      <Upload className="w-4 h-4 text-slate-400" />
                      <span>{form.licenseFileName || 'Upload PDF / Image'}</span>
                      <input type="file" accept=".pdf,image/*" className="hidden" onChange={handleLicenseChange} />
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-lg text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Submit for Verification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Doctor Login Modal */}
      {accountTarget && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold text-slate-900">Create Doctor Login</h3>
              <button type="button" onClick={() => setAccountTarget(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Links a Firebase Auth / portal login with custom claim <code>role: "doctor"</code> for{' '}
              <strong>{accountTarget.name}</strong>.
            </p>
            <form onSubmit={handleCreateLogin} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Doctor Email</label>
                <input
                  type="email"
                  required
                  value={accountForm.email}
                  onChange={(e) => setAccountForm({ ...accountForm, email: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Temporary Password</label>
                <input
                  type="text"
                  minLength={6}
                  required
                  value={accountForm.password}
                  onChange={(e) => setAccountForm({ ...accountForm, password: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setAccountTarget(null)}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700"
                >
                  {submitting ? 'Creating...' : 'Create & Link Login'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
