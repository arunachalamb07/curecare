import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Lock, ShieldCheck, Stethoscope, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const ROLE_HOME = {
  hospital_admin: '/hospital/doctors',
  doctor: '/doctor/queue',
  super_admin: '/admin/verifications',
};

const ROLE_ICON = {
  hospital_admin: Building2,
  doctor: Stethoscope,
  super_admin: ShieldCheck,
};

export function LoginPage() {
  const { login, quickSwitchDemoUser, demoUsers, isMockMode } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@hospital.demo');
  const [password, setPassword] = useState('password123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const signedIn = await login(email, password);
      navigate(ROLE_HOME[signedIn.role] || '/');
    } catch (err) {
      setError(err.message || 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = (demoUser) => {
    quickSwitchDemoUser(demoUser);
    navigate(ROLE_HOME[demoUser.role] || '/');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-teal-50/40 to-slate-100 flex flex-col justify-center py-10 px-4">
      <div className="max-w-4xl w-full mx-auto grid md:grid-cols-2 gap-8 items-start">
        {/* Left: Login Form */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-7">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center font-bold text-lg">
              C+
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">CureCare Portal</h1>
              <p className="text-xs text-slate-500">Smart Queue & Clinical Operations (asia-south1)</p>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="doctor@curecare.demo"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none pr-10"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded-lg text-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign In to Portal'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-500">
            {isMockMode ? (
              <p>
                <strong>Local Demo Mode Active:</strong> Default password for seeded accounts is{' '}
                <code className="bg-slate-100 px-1.5 py-0.5 rounded">password123</code>. All data is synthetic (DPDP Act 2023 demo).
              </p>
            ) : (
              <p>Connected to Firebase Auth (`asia-south1`). Role is verified via Firebase custom claims.</p>
            )}
          </div>
        </div>

        {/* Right: Quick Role Switcher for Hackathon Demo */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <h2 className="text-base font-bold text-slate-900 mb-1">1-Click Hackathon Demo Roles</h2>
            <p className="text-xs text-slate-500 mb-4">
              {isMockMode
                ? 'Jump directly into any role to test the full verification & live queue workflow.'
                : 'Demo quick-login is disabled in Live Firebase Mode; use Firebase credentials.'}
            </p>

            {isMockMode && (
              <div className="space-y-2.5">
                {demoUsers.map((u) => {
                  const Icon = ROLE_ICON[u.role] || Stethoscope;
                  return (
                    <button
                      key={u.uid}
                      type="button"
                      onClick={() => handleQuickDemo(u)}
                      className="w-full text-left p-3.5 rounded-xl border border-slate-200 hover:border-brand-500 hover:bg-brand-50/50 transition flex items-center justify-between group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-slate-100 group-hover:bg-brand-100 text-slate-700 group-hover:text-brand-700 flex items-center justify-center">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-slate-900">{u.displayName}</div>
                          <div className="text-xs text-slate-500">
                            {u.role} • {u.email}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-brand-600" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-slate-900 text-slate-200 rounded-2xl p-5 text-xs space-y-2">
            <div className="font-semibold text-white">Hackathon Demo Highlights</div>
            <ul className="list-disc pl-4 space-y-1 text-slate-300">
              <li>First 15 tokens = <strong>Confirmed</strong>; Tokens 16+ = <strong>Estimated</strong></li>
              <li>Cancel a confirmed token → promotes 1st Estimated patient automatically</li>
              <li>Doctor <strong>DONE</strong> / <strong>Skip</strong> (2nd skip = no-show) recalculates all ETAs live</li>
              <li>DPDP Act 2023: License docs hidden from public; patient history gated by consent + logged</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
