import React, { createContext, useContext, useState, useEffect } from 'react';
import { backend, isMockMode } from '../services/backendAdapter';

const AUTH_SESSION_KEY = 'curecare_active_user_v1';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(AUTH_SESSION_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [demoUsers, setDemoUsers] = useState([]);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (isMockMode && backend.getDemoUsers) {
      backend.getDemoUsers().then(setDemoUsers).catch(() => {});
    }
  }, []);

  const persistUser = (nextUser) => {
    setUser(nextUser);
    try {
      if (nextUser) {
        localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(nextUser));
      } else {
        localStorage.removeItem(AUTH_SESSION_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  const login = async (email, password) => {
    setAuthError('');
    try {
      const signedInUser = await backend.signIn(email, password);
      persistUser(signedInUser);
      return signedInUser;
    } catch (err) {
      setAuthError(err.message || 'Sign in failed');
      throw err;
    }
  };

  const quickSwitchDemoUser = (demoUser) => {
    setAuthError('');
    persistUser(demoUser);
  };

  const logout = async () => {
    if (!isMockMode && backend.signOutUser) {
      await backend.signOutUser();
    }
    persistUser(null);
  };

  const resetDemo = () => {
    if (isMockMode && backend.resetDemoData) {
      backend.resetDemoData();
      backend.getDemoUsers().then(setDemoUsers).catch(() => {});
      persistUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        demoUsers,
        authError,
        isMockMode,
        login,
        quickSwitchDemoUser,
        logout,
        resetDemo,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
