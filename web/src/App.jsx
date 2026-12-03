import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { HospitalProfilePage } from './pages/hospital/HospitalProfilePage';
import { DoctorsManagePage } from './pages/hospital/DoctorsManagePage';
import { SessionsQueuesPage } from './pages/hospital/SessionsQueuesPage';
import { DoctorQueuePage } from './pages/doctor/DoctorQueuePage';
import { DoctorSessionsPage } from './pages/doctor/DoctorSessionsPage';
import { VerificationsPage } from './pages/admin/VerificationsPage';
import { AuditLogsPage } from './pages/admin/AuditLogsPage';

const ROLE_DEFAULT_ROUTE = {
  hospital_admin: '/hospital/doctors',
  doctor: '/doctor/queue',
  super_admin: '/admin/verifications',
};

function RoleGuard({ allowedRoles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={ROLE_DEFAULT_ROUTE[user.role] || '/login'} replace />;
  }
  return <Layout>{children}</Layout>;
}

function HomeRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={ROLE_DEFAULT_ROUTE[user.role] || '/login'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          {/* Hospital Admin Routes */}
          <Route
            path="/hospital/profile"
            element={
              <RoleGuard allowedRoles={['hospital_admin']}>
                <HospitalProfilePage />
              </RoleGuard>
            }
          />
          <Route
            path="/hospital/doctors"
            element={
              <RoleGuard allowedRoles={['hospital_admin']}>
                <DoctorsManagePage />
              </RoleGuard>
            }
          />
          <Route
            path="/hospital/sessions"
            element={
              <RoleGuard allowedRoles={['hospital_admin']}>
                <SessionsQueuesPage />
              </RoleGuard>
            }
          />

          {/* Doctor Routes */}
          <Route
            path="/doctor/queue"
            element={
              <RoleGuard allowedRoles={['doctor']}>
                <DoctorQueuePage />
              </RoleGuard>
            }
          />
          <Route
            path="/doctor/sessions"
            element={
              <RoleGuard allowedRoles={['doctor']}>
                <DoctorSessionsPage />
              </RoleGuard>
            }
          />

          {/* Platform Admin Routes */}
          <Route
            path="/admin/verifications"
            element={
              <RoleGuard allowedRoles={['super_admin']}>
                <VerificationsPage />
              </RoleGuard>
            }
          />
          <Route
            path="/admin/audit-logs"
            element={
              <RoleGuard allowedRoles={['super_admin']}>
                <AuditLogsPage />
              </RoleGuard>
            }
          />

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
