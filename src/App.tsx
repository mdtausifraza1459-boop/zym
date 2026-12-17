import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthPortalModal } from './components/AuthPortalModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MemberDashboard } from './components/MemberDashboard';
import { PublicWebsite } from './components/PublicWebsite';
import { TrainerDashboard } from './components/TrainerDashboard';
import { apiFetch, setAuthToken } from './lib/api';
import { auth, syncVerifiedUserToFirestore, testFirestoreConnection } from './lib/firebase';
import type { MembershipPlan, SiteSettings, TrainerProfile, UserAccount } from './types';

interface PublicBootstrapPayload {
  siteSettings: SiteSettings;
  plans: MembershipPlan[];
  trainers: TrainerProfile[];
}

export default function App() {
  const [bootstrap, setBootstrap] = useState<PublicBootstrapPayload | null>(null);
  const [loadError, setLoadError] = useState('');
  const [user, setUser] = useState<UserAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [view, setView] = useState<'public' | 'auth' | 'dashboard'>('public');
  const [authMode, setAuthMode] = useState<
    'login' | 'register' | 'forgot' | 'force-password-change' | 'verify-email'
  >('login');
  const [preselectedPlanId, setPreselectedPlanId] = useState('');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await apiFetch<PublicBootstrapPayload>('/api/public/bootstrap');
      setBootstrap(res);
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to connect to club server');
    }
  }, []);

  useEffect(() => {
    fetchBootstrap();
    testFirestoreConnection();
    const handleQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, [fetchBootstrap]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setAuthToken(null);
        setUser(null);
        setAuthReady(true);
        return;
      }

      if (!fbUser.emailVerified) {
        setAuthToken(null);
        setUser(null);
        setAuthReady(true);
        return;
      }

      try {
        const token = await fbUser.getIdToken();
        setAuthToken(token);
        try {
          await syncVerifiedUserToFirestore(fbUser);
        } catch (syncErr) {
          const msg = syncErr instanceof Error ? syncErr.message : String(syncErr);
          if (msg.includes('permission-denied') || msg.includes('PERMISSION_DENIED')) {
            throw syncErr;
          }
          console.warn('Firestore profile sync skipped while offline:', msg);
        }
        const me = await apiFetch<{ user: UserAccount }>('/api/auth/me');
        setUser(me.user);
        if (me.user.mustChangePassword) {
          setAuthMode('force-password-change');
          setView('auth');
        }
      } catch (err) {
        console.error('Auth session initialization failed:', err);
        setAuthToken(null);
        setUser(null);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  const handleAuthenticated = (authenticatedUser: UserAccount) => {
    setUser(authenticatedUser);
    if (authenticatedUser.mustChangePassword) {
      setAuthMode('force-password-change');
      setView('auth');
      return;
    }
    setView('dashboard');
    window.scrollTo({ top: 0 });
  };

  const handleLogout = async () => {
    await signOut(auth);
    setAuthToken(null);
    setUser(null);
    setView('public');
  };

  if (loadError && !bootstrap) {
    return (
      <div className="min-h-screen bg-[#080B0A] text-[#F2F5F3] flex flex-col items-center justify-center p-6 text-center">
        <p className="text-sm text-red-400 mb-3">{loadError}</p>
        <button
          onClick={fetchBootstrap}
          className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#080B0A] text-xs font-semibold"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  if (!bootstrap || !authReady) {
    return (
      <div className="min-h-screen bg-[#080B0A] text-[#A1ABA6] flex items-center justify-center text-sm">
        Loading Vortex Athletic...
      </div>
    );
  }

  return (
    <ErrorBoundary>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {view === 'auth' && (
        <AuthPortalModal
          siteSettings={bootstrap.siteSettings}
          plans={bootstrap.plans}
          initialMode={authMode}
          preselectedPlanId={preselectedPlanId}
          activeUser={user}
          onAuthenticated={handleAuthenticated}
          onBackToWebsite={() => {
            if (user?.mustChangePassword) return;
            setView('public');
          }}
        />
      )}

      {view === 'dashboard' && user && !user.mustChangePassword && (
        <>
          {(user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') && (
            <AdminDashboard
              user={user}
              onLogout={handleLogout}
              onBackToSite={() => setView('public')}
              onSiteSettingsUpdated={fetchBootstrap}
            />
          )}
          {user.role === 'TRAINER' && (
            <TrainerDashboard
              user={user}
              onLogout={handleLogout}
              onBackToSite={() => setView('public')}
            />
          )}
          {user.role === 'MEMBER' && (
            <MemberDashboard
              user={user}
              onLogout={handleLogout}
              onBackToSite={() => setView('public')}
            />
          )}
        </>
      )}

      {view === 'public' && (
        <PublicWebsite
          siteSettings={bootstrap.siteSettings}
          plans={bootstrap.plans}
          trainers={bootstrap.trainers}
          currentUser={user}
          onOpenPortal={(mode = 'login', planId = '') => {
            setAuthMode(mode);
            setPreselectedPlanId(planId);
            setView('auth');
            window.scrollTo({ top: 0 });
          }}
          onGoToDashboard={() => {
            if (user?.mustChangePassword) {
              setAuthMode('force-password-change');
              setView('auth');
            } else {
              setView('dashboard');
            }
          }}
        />
      )}
    </ErrorBoundary>
  );
}
