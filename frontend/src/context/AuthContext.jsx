import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  clearReviewerToken,
  fetchAuthSetup,
  fetchCurrentReviewer,
  getReviewerToken,
  loginReviewer,
  logoutReviewer,
  registerReviewer,
} from '../services/authApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [reviewer, setReviewer] = useState(null);
  const [authLoading, setAuthLoading] = useState(Boolean(getReviewerToken()));
  const [setupStatus, setSetupStatus] = useState({ has_reviewers: true, self_signup_enabled: false });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const pendingActionRef = useRef(null);

  const refreshSetup = useCallback(async () => {
    try {
      const status = await fetchAuthSetup();
      setSetupStatus(status);
      return status;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const token = getReviewerToken();
    if (!token) {
      refreshSetup();
      setAuthLoading(false);
      return;
    }
    Promise.all([fetchCurrentReviewer(), refreshSetup()])
      .then(([user]) => {
        if (active && user) setReviewer(user);
      })
      .catch(() => {
        clearReviewerToken();
        if (active) setReviewer(null);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshSetup]);

  const openAuthModal = useCallback(
    (onAuthenticated = null) => {
      pendingActionRef.current = typeof onAuthenticated === 'function' ? onAuthenticated : null;
      refreshSetup();
      setAuthModalOpen(true);
    },
    [refreshSetup]
  );

  const closeAuthModal = useCallback(() => {
    pendingActionRef.current = null;
    setAuthModalOpen(false);
  }, []);

  const completeAuth = useCallback((session) => {
    setReviewer(session.reviewer);
    setAuthModalOpen(false);
    toast.success(`Signed in as ${session.reviewer.full_name}`);
    const callback = pendingActionRef.current;
    pendingActionRef.current = null;
    if (callback) callback(session.reviewer);
  }, []);

  const signIn = useCallback(
    async ({ email, password }) => {
      const session = await loginReviewer({ email, password });
      completeAuth(session);
      return session;
    },
    [completeAuth]
  );

  const register = useCallback(
    async ({ email, full_name, password, role }) => {
      const session = await registerReviewer({ email, full_name, password, role });
      await refreshSetup();
      completeAuth(session);
      return session;
    },
    [completeAuth, refreshSetup]
  );

  const signOut = useCallback(async (silent = false) => {
    await logoutReviewer();
    setReviewer(null);
    if (!silent) toast.info('Signed out of reviewer session.');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        reviewer,
        authLoading,
        setupStatus,
        authModalOpen,
        openAuthModal,
        closeAuthModal,
        signIn,
        register,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
