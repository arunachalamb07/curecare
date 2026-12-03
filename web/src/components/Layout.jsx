import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  Building2,
  CalendarClock,
  ClipboardList,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const ROLE_NAV = {
  hospital_admin: [
    { to: '/hospital/profile', label: 'Hospital Profile', icon: Building2 },
    { to: '/hospital/doctors', label: 'Doctors & Licenses', icon: Stethoscope },
    { to: '/hospital/sessions', label: 'Sessions & Queues', icon: CalendarClock },
  ],
  doctor: [
    { to: '/doctor/queue', label: 'Today Queue', icon: Activity },
    { to: '/doctor/sessions', label: 'Availability & Past Patients', icon: Users },
  ],
  super_admin: [
    { to: '/admin/verifications', label: 'License Verifications', icon: ShieldCheck },
    { to: '/admin/audit-logs', label: 'Audit Logs', icon: ClipboardList },
  ],
};

const ROLE_BADGES = {
  hospital_admin: { label: 'Hospital Admin', color: 'bg-sky-100 text-sky-800 border-sky-200' },
  doctor: { label: 'Doctor Portal', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  super_admin: { label: 'Platform Admin', color: 'bg-violet-100 text-violet-800 border-violet-200' },
};

export function Layout({ children }) {
  const { user, logout, isMockMode, resetDemo } = useAuth();
  const navigate = useNavigate();
  const navItems = ROLE_NAV[user?.role] || [];
  const roleBadge = ROLE_BADGES[user?.role] || { label: user?.role, color: 'bg-slate-100 text-slate-800' };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* DPDP Act 2023 + Hackathon Mock Data Disclaimer */}
      <div className="bg-slate-900 text-slate-100 text-xs px-4 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400" />
          <span>
            <strong>CureCare MVP (asia-south1 / Mumbai)</strong> — DPDP Act 2023 aligned.{' '}
            {isMockMode
              ? 'Demo Mode active: all profiles, licenses & records are synthetic mock data (zero real PII).'
              : 'Connected to Firebase Live Backend.'}
          </span>
        </div>
        {isMockMode && (
          <button
            type="button"
            onClick={() => {
              resetDemo();
              navigate('/login');
            }}
            className="inline-flex items-center gap-1 text-teal-300 hover:text-teal-200 font-medium"
          >
            <RefreshCw className="w-3 h-3" /> Reset Demo Data
          </button>
        )}
      </div>

      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-brand-600 text-white flex items-center justify-center font-bold shadow-sm">
              C+
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 tracking-tight text-lg">CureCare</span>
                <span className={`text-xs px-2 py-0.5 rounded-full font-semibold border ${roleBadge.color}`}>
                  {roleBadge.label}
                </span>
              </div>
              <p className="text-xs text-slate-500 hidden sm:block">Smart Healthcare Appointment & Queue Portal</p>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition ${
                      isActive
                        ? 'bg-brand-50 text-brand-700 border border-brand-200'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-medium text-slate-800">{user?.displayName || user?.email}</div>
              <div className="text-xs text-slate-500">{user?.email}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        <div className="md:hidden border-t border-slate-100 px-4 py-2 flex gap-2 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                    isActive ? 'bg-brand-50 text-brand-700 border border-brand-200' : 'text-slate-600 bg-slate-50'
                  }`
                }
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </NavLink>
            );
          })}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">{children}</main>
    </div>
  );
}
