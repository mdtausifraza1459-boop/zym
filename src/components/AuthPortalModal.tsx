import React, { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { ArrowLeft, CheckCircle2, KeyRound, Lock, Mail, ShieldAlert, UserPlus } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api';
import {
  auth,
  clearMustChangePasswordInFirestore,
  googleProvider,
  syncVerifiedUserToFirestore,
} from '../lib/firebase';
import type { MembershipPlan, SiteSettings, UserAccount } from '../types';

interface AuthPortalModalProps {
  siteSettings: SiteSettings;
  plans: MembershipPlan[];
  initialMode?: 'login' | 'register' | 'forgot' | 'force-password-change' | 'verify-email';
  preselectedPlanId?: string;
  activeUser?: UserAccount | null;
  onAuthenticated: (user: UserAccount) => void;
  onBackToWebsite: () => void;
}

function mapFirebaseAuthError(err: unknown): string {
  const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: string }).code) : '';
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is disabled in Firebase Console. Click "Continue with Google" to sign in immediately, or enable Email/Password under Firebase Console -> Authentication -> Sign-in method.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email or password. Verify your credentials or use Forgot Password.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Password is too weak. Choose at least 8 characters with letters and numbers.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Sign-in popup was closed before completing authentication.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This preview domain is not yet authorized in Firebase Console -> Authentication -> Settings -> Authorized domains.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'An account already exists with this email using a different sign-in method.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while contacting Firebase Authentication. Check your connection and try again.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'For security, please enter your current password to confirm this password update.';
  }
  return err instanceof Error ? err.message : 'Authentication error';
}

export const AuthPortalModal: React.FC<AuthPortalModalProps> = ({
  siteSettings,
  plans,
  initialMode = 'login',
  preselectedPlanId = '',
  activeUser = null,
  onAuthenticated,
  onBackToWebsite,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'force-password-change' | 'verify-email'>(
    initialMode
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(activeUser?.email || '');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [planId, setPlanId] = useState(preselectedPlanId || plans[0]?.id || '');

  // First-login password change fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const finalizeVerifiedSession = async (
    fbUser: FirebaseUser,
    registrationDetails?: { fullName?: string; phone?: string; planId?: string }
  ) => {
    if (!fbUser.emailVerified) {
      setMode('verify-email');
      setInfo('Please verify your email address before entering the portal.');
      return;
    }

    const token = await fbUser.getIdToken(true);
    setAuthToken(token);

    try {
      await syncVerifiedUserToFirestore(fbUser, {
        fullName: registrationDetails?.fullName,
        phone: registrationDetails?.phone,
      });
    } catch (syncErr) {
      const msg = syncErr instanceof Error ? syncErr.message : String(syncErr);
      if (msg.includes('permission-denied') || msg.includes('PERMISSION_DENIED')) {
        throw syncErr;
      }
      console.warn('Firestore profile sync skipped while offline:', msg);
    }

    const synced = await apiFetch<{ user: UserAccount }>('/api/auth/sync', {
      method: 'POST',
      body: JSON.stringify({
        fullName: registrationDetails?.fullName || fbUser.displayName || undefined,
        phone: registrationDetails?.phone || undefined,
        planId: registrationDetails?.planId || undefined,
      }),
    });

    if (synced.user.mustChangePassword) {
      setMode('force-password-change');
      setInfo('Security requirement: Update your initial password before accessing the Control Centre.');
      return;
    }

    onAuthenticated(synced.user);
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      setCurrentPassword(password);
      await finalizeVerifiedSession(cred.user);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async (withRegistrationDetails = false) => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await finalizeVerifiedSession(
        cred.user,
        withRegistrationDetails
          ? {
              fullName: fullName.trim() || undefined,
              phone: phone.trim() || undefined,
              planId,
            }
          : undefined
      );
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleMemberRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (fullName.trim()) {
        await updateProfile(cred.user, { displayName: fullName.trim() });
      }
      await sendEmailVerification(cred.user);
      setMode('verify-email');
      setInfo(
        'Member account created. A verification link was sent to your email — click it, then choose "Check Verification Status".'
      );
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfo('Password reset link sent via Firebase Authentication. Check your inbox to set a new password.');
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSendVerification = async () => {
    if (!auth.currentUser) return;
    setError('');
    setLoading(true);
    try {
      await sendEmailVerification(auth.currentUser);
      setInfo('Verification email sent. Check your inbox and spam folder.');
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerification = async () => {
    if (!auth.currentUser) return;
    setError('');
    setLoading(true);
    try {
      await reload(auth.currentUser);
      if (!auth.currentUser.emailVerified) {
        setError('Your email is still unverified. Click the link sent to your inbox, then try again.');
        return;
      }
      await finalizeVerifiedSession(auth.currentUser, {
        fullName: fullName.trim() || undefined,
        phone: phone.trim() || undefined,
        planId,
      });
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForcePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    if (currentPassword && newPassword === currentPassword) {
      setError('Please choose a new password different from your initial password.');
      return;
    }
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.email) {
      setError('Active Firebase session expired. Please sign in again.');
      setMode('login');
      return;
    }

    setLoading(true);
    try {
      if (currentPassword) {
        const cred = EmailAuthProvider.credential(fbUser.email, currentPassword);
        await reauthenticateWithCredential(fbUser, cred);
      }
      await updatePassword(fbUser, newPassword);
      await clearMustChangePasswordInFirestore(fbUser.uid);
      const token = await fbUser.getIdToken(true);
      setAuthToken(token);
      const res = await apiFetch<{ user: UserAccount }>('/api/auth/password-changed', {
        method: 'POST',
      });
      onAuthenticated(res.user);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080B0A] text-[#F2F5F3] flex flex-col justify-between p-4 sm:p-8">
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <button
          onClick={onBackToWebsite}
          className="inline-flex items-center gap-2 text-sm text-[#A1ABA6] hover:text-[#39FF14] transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to {siteSettings.gymName}
        </button>
        <span className="font-display text-xl font-bold tracking-tight text-[#F2F5F3]">
          {siteSettings.logoText || siteSettings.gymName}
        </span>
      </div>

      <div className="max-w-md w-full mx-auto my-8 rounded-2xl bg-[#121715] border border-[#222B27] p-6 sm:p-8 shadow-2xl">
        {mode !== 'force-password-change' && mode !== 'verify-email' && (
          <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[#080B0A] border border-[#222B27] mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                mode === 'login' ? 'bg-[#39FF14] text-[#080B0A]' : 'text-[#A1ABA6] hover:text-[#F2F5F3]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                mode === 'register' ? 'bg-[#39FF14] text-[#080B0A]' : 'text-[#A1ABA6] hover:text-[#F2F5F3]'
              }`}
            >
              Member Sign Up
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('forgot');
                setError('');
              }}
              className={`flex-1 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                mode === 'forgot' ? 'bg-[#39FF14] text-[#080B0A]' : 'text-[#A1ABA6] hover:text-[#F2F5F3]'
              }`}
            >
              Reset Password
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {info && (
          <div className="mb-4 p-3 rounded-lg bg-[#39FF14]/10 border border-[#39FF14]/30 text-xs text-[#39FF14]">
            {info}
          </div>
        )}

        {mode === 'force-password-change' && (
          <form onSubmit={handleForcePasswordChange} className="space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F2F5F3]">
                First-Login Password Update
              </h2>
              <p className="text-xs text-[#A1ABA6] mt-1">
                For account security, please update your initial password before entering the Admin Control Centre.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="w-full px-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">New Password (8+ chars)</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter strong new password"
                className="w-full px-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Confirm New Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#39FF14] text-[#080B0A] font-semibold text-sm hover:bg-[#32e010] transition-colors disabled:opacity-60"
            >
              {loading ? 'Updating Password...' : 'Save New Password & Enter Control Centre'}
            </button>
            <button
              type="button"
              onClick={async () => {
                await signOut(auth);
                setAuthToken(null);
                setMode('login');
              }}
              className="w-full text-xs text-[#A1ABA6] hover:text-[#F2F5F3] py-1"
            >
              Sign out and switch account
            </button>
          </form>
        )}

        {mode === 'verify-email' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F2F5F3]">Verify Your Email</h2>
              <p className="text-xs text-[#A1ABA6] mt-1">
                Verified email identity is enforced by Firebase Security Rules before granting dashboard access.
              </p>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={handleCheckVerification}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#39FF14] text-[#080B0A] font-semibold text-sm hover:bg-[#32e010]"
            >
              <CheckCircle2 className="w-4 h-4" />
              {loading ? 'Checking...' : "I've Verified — Refresh Status"}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleSendVerification}
              className="w-full py-2.5 px-4 rounded-lg border border-[#222B27] text-xs font-semibold text-[#F2F5F3] hover:border-[#39FF14]"
            >
              Resend Verification Email
            </button>
            <button
              type="button"
              onClick={async () => {
                await signOut(auth);
                setAuthToken(null);
                setMode('login');
              }}
              className="w-full text-xs text-[#A1ABA6] hover:text-[#F2F5F3] py-1"
            >
              Return to Sign In
            </button>
          </div>
        )}

        {mode === 'login' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F2F5F3]">Portal Sign In</h2>
              <p className="text-xs text-[#A1ABA6] mt-1">
                Automatic role routing for Super Admin, Reception, Trainers, and Members.
              </p>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleGoogleSignIn(false)}
              className="w-full py-2.5 px-4 rounded-lg bg-[#39FF14] text-[#080B0A] hover:bg-[#32e010] text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {loading ? 'Connecting...' : 'Continue with Google'}
            </button>

            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-[#222B27]" />
              <span className="shrink mx-3 text-[11px] uppercase tracking-wider text-[#6B7671]">or with email</span>
              <div className="flex-grow border-t border-[#222B27]" />
            </div>

            <form onSubmit={handleEmailLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#6B7671] absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#6B7671] absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#080B0A] border border-[#222B27] hover:border-[#39FF14] text-[#F2F5F3] font-semibold text-sm transition-colors disabled:opacity-60"
              >
                {loading ? 'Signing In...' : 'Sign In with Email'}
              </button>
            </form>
          </div>
        )}

        {mode === 'register' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F2F5F3]">Member Registration</h2>
              <p className="text-xs text-[#A1ABA6] mt-1">
                Register for a Member Portal account. Staff & Admin accounts are provisioned strictly by the Super Admin.
              </p>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleGoogleSignIn(true)}
              className="w-full py-2.5 px-4 rounded-lg bg-[#39FF14] text-[#080B0A] font-semibold text-sm hover:bg-[#32e010] transition-colors disabled:opacity-60"
            >
              {loading ? 'Connecting...' : 'Sign Up with Google'}
            </button>

            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-[#222B27]" />
              <span className="shrink mx-3 text-[11px] uppercase tracking-wider text-[#6B7671]">or with email</span>
              <div className="flex-grow border-t border-[#222B27]" />
            </div>

            <form onSubmit={handleMemberRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Full Name</label>
                <div className="relative">
                  <UserPlus className="w-4 h-4 text-[#6B7671] absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Jordan Reed"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="jordan@example.com"
                    className="w-full px-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Mobile Number</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (415) 555-0100"
                    className="w-full px-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Interested Plan</label>
                <select
                  value={planId}
                  onChange={(e) => setPlanId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {siteSettings.currencySymbol}
                      {p.price} ({p.durationLabel})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Password (8+ chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a secure password"
                  className="w-full px-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#080B0A] border border-[#222B27] hover:border-[#39FF14] text-[#F2F5F3] font-semibold text-sm transition-colors disabled:opacity-60"
              >
                {loading ? 'Creating Member Account...' : 'Create Member Account with Email'}
              </button>
            </form>
          </div>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgotPassword} className="space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F2F5F3]">Password Reset</h2>
              <p className="text-xs text-[#A1ABA6] mt-1">
                Enter your account email and Firebase Authentication will dispatch a secure reset link.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Account Email</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#6B7671] absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#39FF14] text-[#080B0A] font-semibold text-sm hover:bg-[#32e010] transition-colors"
            >
              {loading ? 'Sending Reset Link...' : 'Send Password Reset Email'}
            </button>
          </form>
        )}
      </div>

      <div className="text-center text-xs text-[#6B7671]">
        {siteSettings.gymName} · Firebase Protected Access
      </div>
    </div>
  );
};
