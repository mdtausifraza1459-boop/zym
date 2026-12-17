import React, { useEffect, useState } from 'react';
import {
  CalendarCheck,
  CreditCard,
  Dumbbell,
  FileText,
  Globe,
  IdCard,
  LogOut,
  Utensils,
  User as UserIcon,
  AlertTriangle,
} from 'lucide-react';
import { apiFetch, compressImageToDataUrl } from '../lib/api';
import type {
  AttendanceRecord,
  DietPlan,
  MemberRecord,
  MembershipHistoryEntry,
  PaymentRecord,
  SiteSettings,
  UserAccount,
  WorkoutPlan,
} from '../types';
import { MemberIdCardModal } from './MemberIdCardModal';
import { PaymentReceiptModal } from './PaymentReceiptModal';

interface MemberDashboardProps {
  user: UserAccount;
  onLogout: () => void;
  onBackToSite: () => void;
}

interface MemberPortalPayload {
  siteSettings: SiteSettings;
  memberProfile: MemberRecord | null;
  payments: PaymentRecord[];
  attendance: AttendanceRecord[];
  workouts: WorkoutPlan[];
  diets: DietPlan[];
  membershipHistory: MembershipHistoryEntry[];
}

export const MemberDashboard: React.FC<MemberDashboardProps> = ({
  user,
  onLogout,
  onBackToSite,
}) => {
  const [data, setData] = useState<MemberPortalPayload | null>(null);
  const [tab, setTab] = useState<'overview' | 'workouts' | 'diets' | 'payments' | 'attendance' | 'profile'>('overview');
  const [showIdCard, setShowIdCard] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentRecord | null>(null);
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [saveMsg, setSaveMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const loadData = async () => {
    const res = await apiFetch<MemberPortalPayload>('/api/portal/me');
    setData(res);
    if (res.memberProfile) {
      setPhone(res.memberProfile.phone);
      setAddress(res.memberProfile.address);
      setEmergencyContact(res.memberProfile.emergencyContact);
      setPhotoUrl(res.memberProfile.photoUrl);
    }
  };

  useEffect(() => {
    loadData().catch((e) => setErrMsg(e instanceof Error ? e.message : 'Failed to load profile'));
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.memberProfile) return;
    setSaveMsg('');
    setErrMsg('');
    try {
      await apiFetch(`/api/members/${data.memberProfile.id}`, {
        method: 'PUT',
        body: JSON.stringify({ phone, address, emergencyContact, photoUrl }),
      });
      setSaveMsg('Profile updated.');
      await loadData();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not update profile');
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoUrl(compressed);
    } catch {
      setErrMsg('Could not read image file');
    }
  };

  if (!data) {
    return (
      <div className="min-h-screen bg-[#080B0A] flex items-center justify-center text-sm text-[#A1ABA6]">
        Loading Member Portal...
      </div>
    );
  }

  const m = data.memberProfile;
  const currency = data.siteSettings.currencySymbol || '$';
  const daysLeft = m
    ? Math.ceil((new Date(m.expiryDate).getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000)
    : 0;

  return (
    <div className="min-h-screen bg-[#080B0A] text-[#F2F5F3] flex flex-col">
      <header className="h-16 border-b border-[#1D2522] bg-[#080B0A] px-4 sm:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <span className="font-display text-2xl font-bold text-[#39FF14] whitespace-nowrap">
            {data.siteSettings.logoText || data.siteSettings.gymName}
          </span>
          <span className="hidden sm:inline text-xs text-[#A1ABA6] truncate">
            Member Portal · {user.fullName}
          </span>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#222B27] text-xs font-medium text-[#A1ABA6] hover:text-[#F2F5F3] whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5" />
            Public Site
          </button>
          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#121715] border border-[#222B27] text-xs font-medium text-[#F2F5F3] hover:border-red-400 whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      <div className="max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 flex-1 space-y-6">
        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#121715] border border-[#222B27] w-fit">
          {(
            [
              ['overview', 'Overview'],
              ['workouts', 'Workouts'],
              ['diets', 'Diet Plan'],
              ['payments', 'Payments & Receipts'],
              ['attendance', 'Attendance'],
              ['profile', 'Profile'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === k ? 'bg-[#39FF14] text-[#080B0A]' : 'text-[#A1ABA6] hover:text-[#F2F5F3]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {errMsg && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
            {errMsg}
          </div>
        )}

        {m && m.status !== 'Active' && (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-3 text-sm text-amber-200">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <span className="font-semibold">Membership Status: {m.status}.</span>{' '}
              {m.status === 'Pending'
                ? 'Please complete payment verification at the front desk to activate floor access.'
                : m.status === 'Expiring Soon'
                ? `Your plan expires in ${Math.max(0, daysLeft)} day(s) on ${m.expiryDate}. Visit reception to renew.`
                : 'Contact club reception to renew or reactivate your plan.'}
            </div>
          </div>
        )}

        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="md:col-span-2 rounded-2xl bg-[#121715] border border-[#222B27] p-6 flex flex-col justify-between">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#A1ABA6]">Member ID: {m?.memberId || 'Pending'}</p>
                    <h1 className="font-display text-3xl font-bold text-[#F2F5F3] mt-1">
                      {m?.fullName || user.fullName}
                    </h1>
                    <p className="text-sm text-[#39FF14] mt-1">
                      {m?.planName || 'No Active Plan'} · {m?.status || 'Pending'}
                    </p>
                  </div>
                  {m && (
                    <button
                      onClick={() => setShowIdCard(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#39FF14] text-[#080B0A] text-xs font-semibold hover:bg-[#32e010]"
                    >
                      <IdCard className="w-4 h-4" />
                      Download ID Card
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-5 border-t border-[#1D2522] text-xs">
                  <div>
                    <span className="text-[#6B7671] block">Joining Date</span>
                    <span className="font-mono-num text-[#F2F5F3] font-medium">{m?.joiningDate || '-'}</span>
                  </div>
                  <div>
                    <span className="text-[#6B7671] block">Valid Through</span>
                    <span className="font-mono-num text-[#39FF14] font-medium">{m?.expiryDate || '-'}</span>
                  </div>
                  <div>
                    <span className="text-[#6B7671] block">Assigned Coach</span>
                    <span className="text-[#F2F5F3] font-medium">{m?.assignedTrainerName || 'Unassigned'}</span>
                  </div>
                  <div>
                    <span className="text-[#6B7671] block">Total Check-Ins</span>
                    <span className="font-mono-num text-[#F2F5F3] font-medium">{data.attendance.length}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-[#121715] border border-[#222B27] p-6 space-y-3">
                <h3 className="text-sm font-semibold text-[#F2F5F3]">Active Programming</h3>
                <div className="p-3 rounded-lg bg-[#080B0A] border border-[#1D2522]">
                  <div className="flex items-center gap-2 text-xs text-[#39FF14]">
                    <Dumbbell className="w-4 h-4" />
                    <span>Workout Plans</span>
                  </div>
                  <p className="font-mono-num text-xl font-bold text-[#F2F5F3] mt-1">{data.workouts.length}</p>
                </div>
                <div className="p-3 rounded-lg bg-[#080B0A] border border-[#1D2522]">
                  <div className="flex items-center gap-2 text-xs text-[#39FF14]">
                    <Utensils className="w-4 h-4" />
                    <span>Diet Protocols</span>
                  </div>
                  <p className="font-mono-num text-xl font-bold text-[#F2F5F3] mt-1">{data.diets.length}</p>
                </div>
              </div>
            </div>

            {/* Membership History */}
            <div className="rounded-2xl bg-[#121715] border border-[#222B27] p-6">
              <h3 className="text-base font-semibold text-[#F2F5F3] mb-4">Membership Ledger & History</h3>
              {data.membershipHistory.length === 0 ? (
                <p className="text-xs text-[#A1ABA6]">No membership events recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#222B27] text-[#A1ABA6]">
                        <th className="py-2 pr-4">Date</th>
                        <th className="py-2 pr-4">Action</th>
                        <th className="py-2 pr-4">Plan</th>
                        <th className="py-2 pr-4">New Expiry</th>
                        <th className="py-2">Receipt</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.membershipHistory.map((h) => (
                        <tr key={h.id} className="border-b border-[#1D2522]/60">
                          <td className="py-2.5 pr-4 font-mono-num">{h.createdAt}</td>
                          <td className="py-2.5 pr-4 font-medium text-[#39FF14]">{h.action}</td>
                          <td className="py-2.5 pr-4">{h.planName}</td>
                          <td className="py-2.5 pr-4 font-mono-num">{h.newExpiry}</td>
                          <td className="py-2.5 font-mono-num text-[#A1ABA6]">{h.paymentReceiptNo || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'workouts' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {data.workouts.length === 0 ? (
              <div className="rounded-xl bg-[#121715] border border-[#222B27] p-6 text-sm text-[#A1ABA6]">
                No workout routine assigned yet. Ask your coach to publish a training split.
              </div>
            ) : (
              data.workouts.map((wk) => (
                <div key={wk.id} className="rounded-xl bg-[#121715] border border-[#222B27] p-6 space-y-4">
                  <div>
                    <div className="text-xs text-[#39FF14] mb-1">
                      {wk.goal} · {wk.difficulty} · {wk.scheduleDays}
                    </div>
                    <h3 className="text-lg font-semibold text-[#F2F5F3]">{wk.title}</h3>
                    <p className="text-xs text-[#A1ABA6] mt-0.5">Prescribed by {wk.trainerName}</p>
                  </div>
                  <div className="space-y-2 border-t border-[#1D2522] pt-3">
                    {wk.exercises.map((ex, i) => (
                      <div key={`${ex.name}-${i}`} className="flex items-center justify-between text-xs py-1.5 border-b border-[#1D2522]/50">
                        <span className="font-medium text-[#F2F5F3]">{ex.name}</span>
                        <span className="font-mono-num text-[#A1ABA6]">
                          {ex.sets} × {ex.reps} · Rest {ex.rest}
                        </span>
                      </div>
                    ))}
                  </div>
                  {wk.notes && <p className="text-xs text-[#A1ABA6]">{wk.notes}</p>}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'diets' && (
          <div className="grid grid-cols-1 gap-6">
            {data.diets.length === 0 ? (
              <div className="rounded-xl bg-[#121715] border border-[#222B27] p-6 text-sm text-[#A1ABA6]">
                No nutrition protocol assigned yet.
              </div>
            ) : (
              data.diets.map((d) => (
                <div key={d.id} className="rounded-xl bg-[#121715] border border-[#222B27] p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#39FF14]">{d.goal} · Coach {d.trainerName}</p>
                      <h3 className="text-xl font-semibold text-[#F2F5F3] mt-0.5">{d.title}</h3>
                    </div>
                    <div className="flex gap-4 font-mono-num text-xs">
                      <div>
                        <span className="text-[#6B7671] block">Calories</span>
                        <span className="text-[#39FF14] font-semibold">{d.dailyCalories} kcal</span>
                      </div>
                      <div>
                        <span className="text-[#6B7671] block">Protein</span>
                        <span>{d.proteinGrams}g</span>
                      </div>
                      <div>
                        <span className="text-[#6B7671] block">Carbs</span>
                        <span>{d.carbsGrams}g</span>
                      </div>
                      <div>
                        <span className="text-[#6B7671] block">Fats</span>
                        <span>{d.fatsGrams}g</span>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    {d.meals.map((meal, idx) => (
                      <div key={idx} className="p-4 rounded-lg bg-[#080B0A] border border-[#1D2522]">
                        <div className="flex items-center justify-between text-xs text-[#39FF14] font-mono-num">
                          <span>{meal.time}</span>
                          <span>{meal.calories} kcal</span>
                        </div>
                        <h4 className="text-sm font-semibold text-[#F2F5F3] mt-1">{meal.title}</h4>
                        <p className="text-xs text-[#A1ABA6] mt-1">{meal.items}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'payments' && (
          <div className="rounded-2xl bg-[#121715] border border-[#222B27] p-6">
            <h3 className="text-base font-semibold text-[#F2F5F3] mb-4 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#39FF14]" />
              Payment History & Official Receipts
            </h3>
            {data.payments.length === 0 ? (
              <p className="text-xs text-[#A1ABA6]">No payments recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#222B27] text-[#A1ABA6]">
                      <th className="py-2.5 pr-4">Receipt</th>
                      <th className="py-2.5 pr-4">Date</th>
                      <th className="py-2.5 pr-4">Plan</th>
                      <th className="py-2.5 pr-4">Method</th>
                      <th className="py-2.5 pr-4 text-right">Paid</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.payments.map((p) => (
                      <tr key={p.id} className="border-b border-[#1D2522]/60">
                        <td className="py-3 pr-4 font-mono-num font-semibold text-[#F2F5F3]">{p.receiptNo}</td>
                        <td className="py-3 pr-4 font-mono-num">{p.date}</td>
                        <td className="py-3 pr-4">{p.planName}</td>
                        <td className="py-3 pr-4">{p.paymentMethod}</td>
                        <td className="py-3 pr-4 text-right font-mono-num text-[#39FF14]">
                          {currency}
                          {p.amountPaid.toFixed(2)}
                        </td>
                        <td className="py-3 pr-4">{p.status}</td>
                        <td className="py-3 text-right">
                          <button
                            onClick={() => setSelectedReceipt(p)}
                            className="inline-flex items-center gap-1 text-[#39FF14] hover:underline font-medium"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Receipt
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'attendance' && (
          <div className="rounded-2xl bg-[#121715] border border-[#222B27] p-6">
            <h3 className="text-base font-semibold text-[#F2F5F3] mb-4 flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-[#39FF14]" />
              Attendance Log
            </h3>
            {data.attendance.length === 0 ? (
              <p className="text-xs text-[#A1ABA6]">No attendance entries yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#222B27] text-[#A1ABA6]">
                      <th className="py-2 pr-4">Date</th>
                      <th className="py-2 pr-4">Check In</th>
                      <th className="py-2 pr-4">Check Out</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.attendance.map((a) => (
                      <tr key={a.id} className="border-b border-[#1D2522]/60">
                        <td className="py-2.5 pr-4 font-mono-num">{a.date}</td>
                        <td className="py-2.5 pr-4 font-mono-num text-[#39FF14]">{a.checkInTime}</td>
                        <td className="py-2.5 pr-4 font-mono-num">{a.checkOutTime || '-'}</td>
                        <td className="py-2.5">{a.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'profile' && m && (
          <form onSubmit={handleSaveProfile} className="max-w-xl rounded-2xl bg-[#121715] border border-[#222B27] p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#F2F5F3] flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-[#39FF14]" />
              Update Contact & Photo
            </h3>
            {saveMsg && (
              <div className="p-3 rounded-lg bg-[#39FF14]/10 border border-[#39FF14]/30 text-xs text-[#39FF14]">
                {saveMsg}
              </div>
            )}
            <div>
              <label className="block text-xs text-[#A1ABA6] mb-1.5">Profile Photograph</label>
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="text-xs text-[#A1ABA6]" />
            </div>
            <div>
              <label className="block text-xs text-[#A1ABA6] mb-1.5">Mobile Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A1ABA6] mb-1.5">Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A1ABA6] mb-1.5">Emergency Contact</label>
              <input
                type="text"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#39FF14] text-[#080B0A] text-sm font-semibold hover:bg-[#32e010]"
            >
              Save Changes
            </button>
          </form>
        )}
      </div>

      <MemberIdCardModal
        member={showIdCard ? m : null}
        siteSettings={data.siteSettings}
        onClose={() => setShowIdCard(false)}
      />
      <PaymentReceiptModal
        payment={selectedReceipt}
        siteSettings={data.siteSettings}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  );
};
