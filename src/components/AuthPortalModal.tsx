import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, Mail, Phone, ShieldAlert, User, UserPlus } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api';
import type { MembershipPlan, SiteSettings, UserAccount } from '../types';

interface AuthPortalModalProps {
  siteSettings: SiteSettings;
  plans: MembershipPlan[];
  initialMode?: 'login' | 'register' | 'forgot' | 'claim';
  preselectedPlanId?: string;
  onAuthenticated: (user: UserAccount) => void;
  onBackToWebsite: () => void;
}

export const AuthPortalModal: React.FC<AuthPortalModalProps> = ({
  siteSettings,
  plans,
  initialMode = 'login',
  preselectedPlanId = '',
  onAuthenticated,
  onBackToWebsite,
}) => {
  const [hasOwner, setHasOwner] = useState<boolean | null>(null);
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'claim'>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  // Form states
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [planId, setPlanId] = useState(preselectedPlanId || plans[0]?.id || '');

  // Password reset states
  const [resetStage, setResetStage] = useState<'verify' | 'confirm'>('verify');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    apiFetch<{ hasOwner: boolean }>('/api/auth/status')
      .then((res) => {
        setHasOwner(res.hasOwner);
        if (!res.hasOwner && initialMode === 'login') {
          setMode('claim');
        }
      })
      .catch(() => setHasOwner(true));
  }, [initialMode]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: UserAccount }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: UserAccount }>('/api/auth/bootstrap-owner', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, phone, password }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to claim owner account');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: UserAccount }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, phone, password, planId }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await apiFetch<{ verified: boolean; resetCode: string; expiresInMinutes: number }>(
        '/api/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email, phone }),
        }
      );
      if (res.verified) {
        setResetCode(res.resetCode);
        setInfo(`Identity verified. Temporary reset code ${res.resetCode} is active for ${res.expiresInMinutes} minutes.`);
        setResetStage('confirm');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, resetCode, newPassword }),
      });
      setInfo('Password updated cleanly. You can now sign in with your new password.');
      setMode('login');
      setPassword('');
      setResetStage('verify');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset password');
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
        {/* Segmented Mode Tabs */}
        <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[#080B0A] border border-[#222B27] mb-6">
          {hasOwner === false && (
            <button
              type="button"
              onClick={() => {
                setMode('claim');
                setError('');
              }}
              className={`flex-1 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                mode === 'claim' ? 'bg-[#39FF14] text-[#080B0A]' : 'text-[#A1ABA6] hover:text-[#F2F5F3]'
              }`}
            >
              Claim Owner
            </button>
          )}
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
            Register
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
            Reset
          </button>
        </div>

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

        {mode === 'claim' && hasOwner === false && (
          <form onSubmit={handleClaimOwner} className="space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F2F5F3]">
                First-Run Super Admin Setup
              </h2>
              <p className="text-xs text-[#A1ABA6] mt-1">
                Create the primary Gym Owner account. Once claimed, this setup route locks permanently.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Owner Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-[#6B7671] absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Owner Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#6B7671] absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@vortexathletic.com"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Phone Number</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#6B7671] absolute left-3 top-3" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (415) 890-4420"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Password (8+ characters)</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6B7671] absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Choose a strong password"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#39FF14] text-[#080B0A] font-semibold text-sm hover:bg-[#32e010] transition-colors disabled:opacity-60"
            >
              {loading ? 'Provisioning Owner...' : 'Claim Super Admin Dashboard'}
            </button>
          </form>
        )}

        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F2F5F3]">Portal Sign In</h2>
              <p className="text-xs text-[#A1ABA6] mt-1">
                Automatic role routing for Owners, Receptionists, Trainers, and Members.
              </p>
            </div>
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
              className="w-full py-2.5 px-4 rounded-lg bg-[#39FF14] text-[#080B0A] font-semibold text-sm hover:bg-[#32e010] transition-colors disabled:opacity-60"
            >
              {loading ? 'Signing In...' : 'Access Dashboard'}
            </button>
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F2F5F3]">Member Registration</h2>
              <p className="text-xs text-[#A1ABA6] mt-1">
                Create your Member Portal account and reserve your selected training package.
              </p>
            </div>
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
              className="w-full py-2.5 px-4 rounded-lg bg-[#39FF14] text-[#080B0A] font-semibold text-sm hover:bg-[#32e010] transition-colors disabled:opacity-60"
            >
              {loading ? 'Creating Account...' : 'Create Member Account'}
            </button>
          </form>
        )}

        {mode === 'forgot' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F2F5F3]">Password Recovery</h2>
              <p className="text-xs text-[#A1ABA6] mt-1">
                Verify your registered email & mobile number or enter a reset code issued by the Gym Owner.
              </p>
            </div>

            {resetStage === 'verify' ? (
              <form onSubmit={handleForgotVerify} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Registered Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Registered Mobile Number</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (415) 555-0100"
                    className="w-full px-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#39FF14] text-[#080B0A] font-semibold text-sm hover:bg-[#32e010] transition-colors"
                >
                  {loading ? 'Verifying...' : 'Verify & Generate Reset Code'}
                </button>
                <button
                  type="button"
                  onClick={() => setResetStage('confirm')}
                  className="w-full text-xs text-[#A1ABA6] hover:text-[#39FF14] py-1"
                >
                  Already have an admin-issued reset code? Enter it here
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Account Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">6-Character Reset Code</label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#6B7671] absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.toUpperCase())}
                      placeholder="A1B2C3"
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm font-mono-num text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">New Password (8+ chars)</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#39FF14] text-[#080B0A] font-semibold text-sm hover:bg-[#32e010] transition-colors"
                >
                  {loading ? 'Updating...' : 'Confirm Password Reset'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      <div className="text-center text-xs text-[#6B7671]">
        {siteSettings.gymName} · Role-Protected Club Access
      </div>
    </div>
  );
};
