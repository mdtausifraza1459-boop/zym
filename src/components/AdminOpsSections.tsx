import React, { useState } from 'react';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  updatePassword,
} from 'firebase/auth';
import {
  Bell,
  CheckCircle2,
  Download,
  Edit3,
  KeyRound,
  Plus,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { apiFetch, compressImageToDataUrl, downloadCsv } from '../lib/api';
import {
  auth,
  clearMustChangePasswordInFirestore,
  provisionStaffFirebaseAccount,
  removeAdminInFirestore,
  SUPER_ADMIN_EMAIL,
  syncAdminUpdateInFirestore,
} from '../lib/firebase';
import type {
  AttendanceRecord,
  DashboardSummary,
  DietPlan,
  EnquiryRecord,
  FinancialTransaction,
  MemberRecord,
  NotificationItem,
  PaymentRecord,
  SiteSettings,
  TrainerProfile,
  UserAccount,
  UserRole,
  WorkoutPlan,
} from '../types';
import { PlanBreakdownChart, RevenueExpenseChart } from './Charts';

interface OpsProps {
  section: string;
  user: UserAccount;
  siteSettings: SiteSettings;
  summary: DashboardSummary | null;
  trainers: TrainerProfile[];
  members: MemberRecord[];
  payments: PaymentRecord[];
  attendance: AttendanceRecord[];
  workouts: WorkoutPlan[];
  diets: DietPlan[];
  enquiries: EnquiryRecord[];
  transactions: FinancialTransaction[];
  notifications: NotificationItem[];
  users: UserAccount[];
  onRefresh: () => Promise<void>;
  onStatusMessage: (msg: string, isErr?: boolean) => void;
}

export const AdminOpsSections: React.FC<OpsProps> = ({
  section,
  user,
  siteSettings,
  summary,
  trainers,
  members,
  payments,
  attendance,
  workouts,
  diets,
  enquiries,
  transactions,
  notifications,
  users,
  onRefresh,
  onStatusMessage,
}) => {
  const currency = siteSettings.currencySymbol || '$';

  // Trainers form
  const [trName, setTrName] = useState('');
  const [trSpec, setTrSpec] = useState('');
  const [trExp, setTrExp] = useState(5);
  const [trQual, setTrQual] = useState('');
  const [trTimings, setTrTimings] = useState('Mon–Sat · 07:00 – 15:00');
  const [trPt, setTrPt] = useState(true);
  const [trPhoto, setTrPhoto] = useState('');

  // Workout form
  const [wkTitle, setWkTitle] = useState('');
  const [wkGoal, setWkGoal] = useState('Strength Training');
  const [wkMemberId, setWkMemberId] = useState('ALL');
  const [wkDays, setWkDays] = useState('Mon · Wed · Fri');
  const [wkExercise, setWkExercise] = useState('Barbell Back Squat');
  const [wkSets, setWkSets] = useState('4');
  const [wkReps, setWkReps] = useState('6');

  // Diet form
  const [dietTitle, setDietTitle] = useState('');
  const [dietMemberId, setDietMemberId] = useState('ALL');
  const [dietCals, setDietCals] = useState(2300);
  const [dietP, setDietP] = useState(175);
  const [dietC, setDietC] = useState(240);
  const [dietF, setDietF] = useState(70);

  // Transaction form
  const [txType, setTxType] = useState<'Income' | 'Expense'>('Expense');
  const [txCategory, setTxCategory] = useState('Equipment');
  const [txDesc, setTxDesc] = useState('');
  const [txAmount, setTxAmount] = useState(0);

  // Notification form
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');

  // Site settings form
  const [cms, setCms] = useState<SiteSettings>(siteSettings);

  // User management form
  const [newUserFullName, setNewUserFullName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('ADMIN');
  const [newUserPass, setNewUserPass] = useState('');
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserPhone, setEditUserPhone] = useState('');
  const [issuedCodeInfo, setIssuedCodeInfo] = useState('');

  // Password change
  const [curPw, setCurPw] = useState('');
  const [nextPw, setNextPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');

  // ================= 7. TRAINERS MANAGEMENT =================
  if (section === 'trainers') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiFetch('/api/trainers', {
                method: 'POST',
                body: JSON.stringify({
                  name: trName,
                  specialization: trSpec,
                  experienceYears: Number(trExp),
                  qualifications: trQual,
                  availableTimings: trTimings,
                  ptAvailable: trPt,
                  photoUrl: trPhoto,
                }),
              });
              setTrName('');
              setTrSpec('');
              setTrQual('');
              setTrPhoto('');
              onStatusMessage('Trainer added.');
              await onRefresh();
            } catch (err) {
              onStatusMessage(err instanceof Error ? err.message : 'Failed', true);
            }
          }}
          className="lg:col-span-4 rounded-xl bg-[#121715] border border-[#222B27] p-5 space-y-3 h-fit"
        >
          <h3 className="text-base font-semibold">Add Coach Profile</h3>
          <input
            type="text"
            required
            placeholder="Coach Full Name"
            value={trName}
            onChange={(e) => setTrName(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
          />
          <input
            type="text"
            required
            placeholder="Specialization (e.g. Strength & Mobility)"
            value={trSpec}
            onChange={(e) => setTrSpec(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              placeholder="Exp (yrs)"
              value={trExp}
              onChange={(e) => setTrExp(Number(e.target.value))}
              className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            />
            <label className="flex items-center gap-2 text-xs text-[#A1ABA6] px-2">
              <input
                type="checkbox"
                checked={trPt}
                onChange={(e) => setTrPt(e.target.checked)}
                className="accent-[#39FF14]"
              />
              PT Available
            </label>
          </div>
          <input
            type="text"
            placeholder="Qualifications (e.g. CSCS, NASM)"
            value={trQual}
            onChange={(e) => setTrQual(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
          />
          <input
            type="text"
            placeholder="Available Timings"
            value={trTimings}
            onChange={(e) => setTrTimings(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
          />
          <div>
            <label className="block text-xs text-[#A1ABA6] mb-1">Photo (Optional)</label>
            <input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setTrPhoto(await compressImageToDataUrl(f));
              }}
              className="text-xs text-[#A1ABA6]"
            />
          </div>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#39FF14] text-[#080B0A] text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Save Trainer
          </button>
        </form>

        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4 h-fit">
          {trainers.map((t) => (
            <div key={t.id} className="rounded-xl bg-[#121715] border border-[#222B27] p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="font-semibold text-[#F2F5F3]">{t.name}</h4>
                  <p className="text-xs text-[#39FF14]">{t.specialization}</p>
                  <p className="text-xs text-[#A1ABA6] mt-1">{t.qualifications}</p>
                  <p className="text-xs font-mono-num text-[#6B7671] mt-2">{t.availableTimings}</p>
                </div>
                <button
                  onClick={async () => {
                    await apiFetch(`/api/trainers/${t.id}`, { method: 'DELETE' });
                    onStatusMessage('Trainer removed.');
                    await onRefresh();
                  }}
                  className="p-1.5 text-[#A1ABA6] hover:text-red-400"
                  aria-label="Delete trainer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="pt-3 border-t border-[#1D2522] flex items-center justify-between text-xs">
                <span className="text-[#A1ABA6]">
                  {t.experienceYears} yrs · {t.ptAvailable ? 'PT Open' : 'Floor Only'}
                </span>
                <button
                  onClick={async () => {
                    await apiFetch(`/api/trainers/${t.id}`, {
                      method: 'PUT',
                      body: JSON.stringify({ ptAvailable: !t.ptAvailable }),
                    });
                    await onRefresh();
                  }}
                  className="text-[#39FF14] hover:underline"
                >
                  Toggle PT
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ================= 8. WORKOUT MANAGEMENT =================
  if (section === 'workouts') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiFetch('/api/workouts', {
              method: 'POST',
              body: JSON.stringify({
                title: wkTitle,
                goal: wkGoal,
                assignedMemberId: wkMemberId,
                scheduleDays: wkDays,
                exercises: [{ name: wkExercise, sets: wkSets, reps: wkReps, rest: '90s' }],
              }),
            });
            setWkTitle('');
            onStatusMessage('Workout routine saved.');
            await onRefresh();
          }}
          className="lg:col-span-4 rounded-xl bg-[#121715] border border-[#222B27] p-5 space-y-3 h-fit"
        >
          <h3 className="text-base font-semibold">Create Workout Routine</h3>
          <input
            type="text"
            required
            placeholder="Routine Title"
            value={wkTitle}
            onChange={(e) => setWkTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
          />
          <select
            value={wkMemberId}
            onChange={(e) => setWkMemberId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
          >
            <option value="ALL">All Members</option>
            {members.map((m) => (
              <option key={m.memberId} value={m.memberId}>
                {m.fullName} ({m.memberId})
              </option>
            ))}
          </select>
          <input
            type="text"
            value={wkGoal}
            onChange={(e) => setWkGoal(e.target.value)}
            placeholder="Goal"
            className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
          />
          <input
            type="text"
            value={wkDays}
            onChange={(e) => setWkDays(e.target.value)}
            placeholder="Schedule Days"
            className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              value={wkExercise}
              onChange={(e) => setWkExercise(e.target.value)}
              placeholder="Exercise"
              className="col-span-3 sm:col-span-1 px-2.5 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-xs"
            />
            <input
              type="text"
              value={wkSets}
              onChange={(e) => setWkSets(e.target.value)}
              placeholder="Sets"
              className="px-2.5 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-xs"
            />
            <input
              type="text"
              value={wkReps}
              onChange={(e) => setWkReps(e.target.value)}
              placeholder="Reps"
              className="px-2.5 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-xs"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#39FF14] text-[#080B0A] text-sm font-semibold"
          >
            Publish Workout
          </button>
        </form>

        <div className="lg:col-span-8 space-y-3">
          {workouts.map((w) => (
            <div key={w.id} className="rounded-xl bg-[#121715] border border-[#222B27] p-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#39FF14]">
                  {w.assignedMemberName} · {w.goal} · {w.scheduleDays}
                </p>
                <h4 className="font-semibold text-[#F2F5F3] mt-0.5">{w.title}</h4>
                <p className="text-xs text-[#A1ABA6] mt-1">
                  {w.exercises.map((ex) => `${ex.name} (${ex.sets}×${ex.reps})`).join(' · ')}
                </p>
              </div>
              <button
                onClick={async () => {
                  await apiFetch(`/api/workouts/${w.id}`, { method: 'DELETE' });
                  await onRefresh();
                }}
                className="p-2 text-[#A1ABA6] hover:text-red-400"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ================= 9. DIET MANAGEMENT =================
  if (section === 'diets') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiFetch('/api/diets', {
              method: 'POST',
              body: JSON.stringify({
                title: dietTitle,
                assignedMemberId: dietMemberId,
                dailyCalories: Number(dietCals),
                proteinGrams: Number(dietP),
                carbsGrams: Number(dietC),
                fatsGrams: Number(dietF),
                meals: [
                  { time: '08:00', title: 'Breakfast', items: 'Eggs, oats, berries', calories: Math.round(dietCals * 0.3) },
                  { time: '13:00', title: 'Lunch', items: 'Chicken/tofu, rice, greens', calories: Math.round(dietCals * 0.35) },
                  { time: '20:00', title: 'Dinner', items: 'Salmon, sweet potato, greens', calories: Math.round(dietCals * 0.35) },
                ],
              }),
            });
            setDietTitle('');
            onStatusMessage('Diet plan published.');
            await onRefresh();
          }}
          className="lg:col-span-4 rounded-xl bg-[#121715] border border-[#222B27] p-5 space-y-3 h-fit"
        >
          <h3 className="text-base font-semibold">Assign Diet Plan</h3>
          <input
            type="text"
            required
            placeholder="Diet Title"
            value={dietTitle}
            onChange={(e) => setDietTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
          />
          <select
            value={dietMemberId}
            onChange={(e) => setDietMemberId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
          >
            <option value="ALL">All Members</option>
            {members.map((m) => (
              <option key={m.memberId} value={m.memberId}>
                {m.fullName} ({m.memberId})
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="text-[#A1ABA6] block mb-1">Calories</label>
              <input
                type="number"
                value={dietCals}
                onChange={(e) => setDietCals(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
              />
            </div>
            <div>
              <label className="text-[#A1ABA6] block mb-1">Protein (g)</label>
              <input
                type="number"
                value={dietP}
                onChange={(e) => setDietP(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
              />
            </div>
            <div>
              <label className="text-[#A1ABA6] block mb-1">Carbs (g)</label>
              <input
                type="number"
                value={dietC}
                onChange={(e) => setDietC(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
              />
            </div>
            <div>
              <label className="text-[#A1ABA6] block mb-1">Fats (g)</label>
              <input
                type="number"
                value={dietF}
                onChange={(e) => setDietF(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#39FF14] text-[#080B0A] text-sm font-semibold"
          >
            Save Diet Plan
          </button>
        </form>

        <div className="lg:col-span-8 space-y-3">
          {diets.map((d) => (
            <div key={d.id} className="rounded-xl bg-[#121715] border border-[#222B27] p-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#39FF14]">{d.assignedMemberName}</p>
                <h4 className="font-semibold text-[#F2F5F3] mt-0.5">{d.title}</h4>
                <p className="text-xs font-mono-num text-[#A1ABA6] mt-1">
                  {d.dailyCalories} kcal · Protein {d.proteinGrams}g · Carbs {d.carbsGrams}g · Fats {d.fatsGrams}g
                </p>
              </div>
              <button
                onClick={async () => {
                  await apiFetch(`/api/diets/${d.id}`, { method: 'DELETE' });
                  await onRefresh();
                }}
                className="p-2 text-[#A1ABA6] hover:text-red-400"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ================= 10. ENQUIRY MANAGEMENT =================
  if (section === 'enquiries') {
    return (
      <div className="rounded-xl bg-[#121715] border border-[#222B27] p-6">
        <h3 className="text-base font-semibold mb-4">Website Enquiries & Leads ({enquiries.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#222B27] text-[#A1ABA6]">
                <th className="py-2 pr-4">Date</th>
                <th className="py-2 pr-4">Lead</th>
                <th className="py-2 pr-4">Contact</th>
                <th className="py-2 pr-4">Interested Plan</th>
                <th className="py-2 pr-4">Message</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {enquiries.map((e) => (
                <tr key={e.id} className="border-b border-[#1D2522]/60 align-top">
                  <td className="py-3 pr-4 font-mono-num whitespace-nowrap">{e.createdAt}</td>
                  <td className="py-3 pr-4 font-medium">{e.name}</td>
                  <td className="py-3 pr-4">
                    <div className="font-mono-num">{e.phone}</div>
                    <div className="text-[#A1ABA6]">{e.email}</div>
                  </td>
                  <td className="py-3 pr-4 text-[#39FF14]">{e.interestedPlan}</td>
                  <td className="py-3 pr-4 max-w-xs text-[#A1ABA6]">{e.message}</td>
                  <td className="py-3 pr-4">
                    <select
                      value={e.status}
                      onChange={async (ev) => {
                        await apiFetch(`/api/enquiries/${e.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: ev.target.value }),
                        });
                        await onRefresh();
                      }}
                      className="px-2 py-1 rounded bg-[#080B0A] border border-[#222B27] text-xs"
                    >
                      <option value="New">New</option>
                      <option value="Contacted">Contacted</option>
                      <option value="Converted">Converted</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </td>
                  <td className="py-3 text-right">
                    <button
                      onClick={async () => {
                        await apiFetch(`/api/enquiries/${e.id}`, { method: 'DELETE' });
                        await onRefresh();
                      }}
                      className="p-1 text-[#A1ABA6] hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ================= 11. INCOME & EXPENSES =================
  if (section === 'finance') {
    const totalInc = transactions.filter((t) => t.type === 'Income').reduce((s, t) => s + t.amount, 0);
    const totalExp = transactions.filter((t) => t.type === 'Expense').reduce((s, t) => s + t.amount, 0);
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-[#121715] border border-[#222B27] p-5">
            <span className="text-xs text-[#A1ABA6]">Total Income</span>
            <p className="font-mono-num text-2xl font-bold text-[#39FF14] mt-1">
              {currency}
              {totalInc.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl bg-[#121715] border border-[#222B27] p-5">
            <span className="text-xs text-[#A1ABA6]">Total Expenses</span>
            <p className="font-mono-num text-2xl font-bold text-[#F2F5F3] mt-1">
              {currency}
              {totalExp.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl bg-[#121715] border border-[#222B27] p-5">
            <span className="text-xs text-[#A1ABA6]">Net Balance</span>
            <p className="font-mono-num text-2xl font-bold text-[#39FF14] mt-1">
              {currency}
              {(totalInc - totalExp).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/api/transactions', {
                method: 'POST',
                body: JSON.stringify({
                  type: txType,
                  category: txCategory,
                  description: txDesc,
                  amount: Number(txAmount),
                }),
              });
              setTxDesc('');
              setTxAmount(0);
              onStatusMessage('Ledger entry recorded.');
              await onRefresh();
            }}
            className="lg:col-span-4 rounded-xl bg-[#121715] border border-[#222B27] p-5 space-y-3 h-fit"
          >
            <h3 className="text-base font-semibold">Record Income / Expense</h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTxType('Income')}
                className={`py-2 rounded-lg text-xs font-semibold border ${
                  txType === 'Income'
                    ? 'bg-[#39FF14] text-[#080B0A] border-[#39FF14]'
                    : 'bg-[#080B0A] text-[#A1ABA6] border-[#222B27]'
                }`}
              >
                Income
              </button>
              <button
                type="button"
                onClick={() => setTxType('Expense')}
                className={`py-2 rounded-lg text-xs font-semibold border ${
                  txType === 'Expense'
                    ? 'bg-[#39FF14] text-[#080B0A] border-[#39FF14]'
                    : 'bg-[#080B0A] text-[#A1ABA6] border-[#222B27]'
                }`}
              >
                Expense
              </button>
            </div>
            <select
              value={txCategory}
              onChange={(e) => setTxCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            >
              <option value="Membership Fee">Membership Fee</option>
              <option value="Personal Training">Personal Training</option>
              <option value="Equipment">Equipment</option>
              <option value="Rent">Rent</option>
              <option value="Salaries">Salaries</option>
              <option value="Utilities">Utilities</option>
              <option value="Maintenance">Maintenance</option>
              <option value="Marketing">Marketing</option>
            </select>
            <input
              type="text"
              required
              placeholder="Description"
              value={txDesc}
              onChange={(e) => setTxDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            />
            <input
              type="number"
              required
              min={1}
              placeholder="Amount"
              value={txAmount || ''}
              onChange={(e) => setTxAmount(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#39FF14] text-[#080B0A] text-sm font-semibold"
            >
              Add Entry
            </button>
          </form>

          <div className="lg:col-span-8 rounded-xl bg-[#121715] border border-[#222B27] p-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#222B27] text-[#A1ABA6]">
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-4">Description</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.id} className="border-b border-[#1D2522]/60">
                    <td className="py-2.5 pr-4 font-mono-num">{t.date}</td>
                    <td className="py-2.5 pr-4">
                      <span className={t.type === 'Income' ? 'text-[#39FF14]' : 'text-amber-300'}>
                        {t.type}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4">{t.category}</td>
                    <td className="py-2.5 pr-4">{t.description}</td>
                    <td className="py-2.5 text-right font-mono-num font-semibold">
                      {t.type === 'Income' ? '+' : '-'}
                      {currency}
                      {t.amount.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ================= 12. REPORTS & ANALYTICS =================
  if (section === 'reports') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#121715] border border-[#222B27] p-5">
          <div>
            <h3 className="text-base font-semibold">Operational CSV Reports</h3>
            <p className="text-xs text-[#A1ABA6]">Download live datasets for accounting & compliance.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() =>
                downloadCsv('members-report.csv', [
                  ['Member ID', 'Full Name', 'Email', 'Phone', 'Plan', 'Status', 'Start', 'Expiry', 'Trainer'],
                  ...members.map((m) => [
                    m.memberId,
                    m.fullName,
                    m.email,
                    m.phone,
                    m.planName,
                    m.status,
                    m.startDate,
                    m.expiryDate,
                    m.assignedTrainerName,
                  ]),
                ])
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-xs font-medium hover:border-[#39FF14]"
            >
              <Download className="w-3.5 h-3.5 text-[#39FF14]" />
              Members CSV
            </button>
            <button
              onClick={() =>
                downloadCsv('payments-report.csv', [
                  ['Receipt No', 'Member ID', 'Member', 'Plan', 'Due', 'Discount', 'Paid', 'Method', 'Status', 'Date'],
                  ...payments.map((p) => [
                    p.receiptNo,
                    p.memberId,
                    p.memberName,
                    p.planName,
                    p.amountDue,
                    p.discountAmount,
                    p.amountPaid,
                    p.paymentMethod,
                    p.status,
                    p.date,
                  ]),
                ])
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-xs font-medium hover:border-[#39FF14]"
            >
              <Download className="w-3.5 h-3.5 text-[#39FF14]" />
              Payments CSV
            </button>
            <button
              onClick={() =>
                downloadCsv('attendance-report.csv', [
                  ['Date', 'Member ID', 'Member Name', 'Check In', 'Check Out', 'Status'],
                  ...attendance.map((a) => [a.date, a.memberId, a.memberName, a.checkInTime, a.checkOutTime, a.status]),
                ])
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-xs font-medium hover:border-[#39FF14]"
            >
              <Download className="w-3.5 h-3.5 text-[#39FF14]" />
              Attendance CSV
            </button>
          </div>
        </div>

        {summary && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-xl bg-[#121715] border border-[#222B27] p-6">
              <RevenueExpenseChart data={summary.monthlySeries} currency={currency} />
            </div>
            <div className="lg:col-span-5 rounded-xl bg-[#121715] border border-[#222B27] p-6">
              <PlanBreakdownChart data={summary.planBreakdown} />
            </div>
          </div>
        )}
      </div>
    );
  }

  // ================= 13. NOTIFICATIONS =================
  if (section === 'notifications') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiFetch('/api/notifications', {
              method: 'POST',
              body: JSON.stringify({ title: notifTitle, message: notifMsg, severity: 'info' }),
            });
            setNotifTitle('');
            setNotifMsg('');
            onStatusMessage('Notification posted.');
            await onRefresh();
          }}
          className="lg:col-span-4 rounded-xl bg-[#121715] border border-[#222B27] p-5 space-y-3 h-fit"
        >
          <h3 className="text-base font-semibold flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#39FF14]" />
            Create Club Alert
          </h3>
          <input
            type="text"
            required
            placeholder="Alert Title"
            value={notifTitle}
            onChange={(e) => setNotifTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
          />
          <textarea
            rows={4}
            required
            placeholder="Message..."
            value={notifMsg}
            onChange={(e) => setNotifMsg(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#39FF14] text-[#080B0A] text-sm font-semibold"
          >
            Send Alert
          </button>
        </form>

        <div className="lg:col-span-8 space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`rounded-xl border p-4 flex items-start justify-between gap-4 ${
                n.isRead ? 'bg-[#0D1110] border-[#1D2522]' : 'bg-[#121715] border-[#2C3833]'
              }`}
            >
              <div>
                <div className="text-xs text-[#A1ABA6]">
                  {n.type} · {n.createdAt}
                </div>
                <h4 className="text-sm font-semibold text-[#F2F5F3] mt-0.5">{n.title}</h4>
                <p className="text-xs text-[#A1ABA6] mt-1">{n.message}</p>
              </div>
              {!n.isRead && (
                <button
                  onClick={async () => {
                    await apiFetch(`/api/notifications/${n.id}/read`, { method: 'PATCH' });
                    await onRefresh();
                  }}
                  className="inline-flex items-center gap-1 text-xs text-[#39FF14] hover:underline shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ================= 14. WEBSITE MANAGEMENT (SUPER ADMIN) =================
  if (section === 'website' && user.role === 'SUPER_ADMIN') {
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await apiFetch('/api/settings/site', {
            method: 'PUT',
            body: JSON.stringify(cms),
          });
          onStatusMessage('Public website settings updated.');
          await onRefresh();
        }}
        className="rounded-xl bg-[#121715] border border-[#222B27] p-6 space-y-5 max-w-4xl"
      >
        <h3 className="text-base font-semibold">Public Brand, Contact & Google Map Settings</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="text-[#A1ABA6] block mb-1">Gym Name</label>
            <input
              type="text"
              value={cms.gymName}
              onChange={(e) => setCms({ ...cms, gymName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            />
          </div>
          <div>
            <label className="text-[#A1ABA6] block mb-1">Header Logo Wordmark</label>
            <input
              type="text"
              value={cms.logoText}
              onChange={(e) => setCms({ ...cms, logoText: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[#A1ABA6] block mb-1">Tagline</label>
            <input
              type="text"
              value={cms.tagline}
              onChange={(e) => setCms({ ...cms, tagline: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            />
          </div>
          <div>
            <label className="text-[#A1ABA6] block mb-1">Street Address</label>
            <input
              type="text"
              value={cms.address}
              onChange={(e) => setCms({ ...cms, address: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            />
          </div>
          <div>
            <label className="text-[#A1ABA6] block mb-1">City / Postal</label>
            <input
              type="text"
              value={cms.city}
              onChange={(e) => setCms({ ...cms, city: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            />
          </div>
          <div>
            <label className="text-[#A1ABA6] block mb-1">Google Map Latitude</label>
            <input
              type="number"
              step="0.0001"
              value={cms.latitude}
              onChange={(e) => setCms({ ...cms, latitude: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="text-[#A1ABA6] block mb-1">Google Map Longitude</label>
            <input
              type="number"
              step="0.0001"
              value={cms.longitude}
              onChange={(e) => setCms({ ...cms, longitude: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="text-[#A1ABA6] block mb-1">Phone</label>
            <input
              type="text"
              value={cms.phone}
              onChange={(e) => setCms({ ...cms, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            />
          </div>
          <div>
            <label className="text-[#A1ABA6] block mb-1">Contact Email</label>
            <input
              type="email"
              value={cms.email}
              onChange={(e) => setCms({ ...cms, email: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[#A1ABA6] block mb-1">Opening Hours</label>
            <input
              type="text"
              value={cms.openingHours}
              onChange={(e) => setCms({ ...cms, openingHours: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[#A1ABA6] block mb-1">Hero Headline</label>
            <input
              type="text"
              value={cms.heroTitle}
              onChange={(e) => setCms({ ...cms, heroTitle: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[#A1ABA6] block mb-1">Hero Subtitle</label>
            <textarea
              rows={2}
              value={cms.heroSubtitle}
              onChange={(e) => setCms({ ...cms, heroSubtitle: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[#A1ABA6] block mb-1">About Us Story</label>
            <textarea
              rows={3}
              value={cms.aboutStory}
              onChange={(e) => setCms({ ...cms, aboutStory: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            />
          </div>
        </div>
        <button
          type="submit"
          className="px-6 py-2.5 rounded-lg bg-[#39FF14] text-[#080B0A] text-sm font-semibold"
        >
          Save Website Changes
        </button>
      </form>
    );
  }

  // ================= 15. USER & ROLE MANAGEMENT (SUPER ADMIN ONLY) =================
  if (section === 'users' && user.role === 'SUPER_ADMIN') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setIssuedCodeInfo('');
            try {
              const fbRes = await provisionStaffFirebaseAccount({
                email: newUserEmail,
                password: newUserPass,
                fullName: newUserFullName,
                role: newUserRole,
              });

              await apiFetch('/api/users', {
                method: 'POST',
                body: JSON.stringify({
                  uid: fbRes.uid || '',
                  fullName: newUserFullName,
                  email: newUserEmail,
                  phone: newUserPhone,
                  role: newUserRole,
                  mustChangePassword: true,
                }),
              });

              setNewUserFullName('');
              setNewUserEmail('');
              setNewUserPhone('');
              setNewUserPass('');
              if (fbRes.warning) {
                setIssuedCodeInfo(fbRes.warning);
              }
              onStatusMessage('Account provisioned securely.');
              await onRefresh();
            } catch (err) {
              onStatusMessage(err instanceof Error ? err.message : 'Failed to create account', true);
            }
          }}
          className="lg:col-span-4 rounded-xl bg-[#121715] border border-[#222B27] p-5 space-y-3 h-fit"
        >
          <h3 className="text-base font-semibold">Create Admin / Staff Account</h3>
          <p className="text-[11px] text-[#A1ABA6]">
            Only the Super Admin can provision, edit, suspend, or remove Admin and staff accounts.
          </p>
          <input
            type="text"
            required
            placeholder="Full Name"
            value={newUserFullName}
            onChange={(e) => setNewUserFullName(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
          />
          <input
            type="email"
            required
            placeholder="Email"
            value={newUserEmail}
            onChange={(e) => setNewUserEmail(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
          />
          <input
            type="tel"
            placeholder="Phone"
            value={newUserPhone}
            onChange={(e) => setNewUserPhone(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
          />
          <select
            value={newUserRole}
            onChange={(e) => setNewUserRole(e.target.value as UserRole)}
            className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
          >
            <option value="ADMIN">Admin / Receptionist</option>
            <option value="TRAINER">Trainer / Coach</option>
            <option value="MEMBER">Member / Student</option>
            <option value="SUPER_ADMIN">Super Admin</option>
          </select>
          <input
            type="password"
            required
            minLength={8}
            placeholder="Initial Password (8+ chars)"
            value={newUserPass}
            onChange={(e) => setNewUserPass(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#39FF14] text-[#080B0A] text-sm font-semibold"
          >
            Create Account
          </button>
        </form>

        <div className="lg:col-span-8 space-y-4">
          {issuedCodeInfo && (
            <div className="p-3.5 rounded-lg bg-[#39FF14]/10 border border-[#39FF14]/40 text-xs text-[#39FF14]">
              {issuedCodeInfo}
            </div>
          )}

          {editingUser && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const res = await apiFetch<{ user: UserAccount }>(`/api/users/${editingUser.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ fullName: editUserName, phone: editUserPhone }),
                  });
                  await syncAdminUpdateInFirestore({
                    uid: res.user.uid,
                    email: res.user.email,
                    fullName: res.user.fullName,
                    role: res.user.role,
                    isActive: res.user.isActive,
                  });
                  setEditingUser(null);
                  onStatusMessage('Account details updated.');
                  await onRefresh();
                } catch (err) {
                  onStatusMessage(err instanceof Error ? err.message : 'Update failed', true);
                }
              }}
              className="rounded-xl bg-[#121715] border border-[#39FF14]/40 p-4 flex flex-wrap items-end gap-3 text-xs"
            >
              <div className="flex-1 min-w-[160px]">
                <label className="text-[#A1ABA6] block mb-1">Edit Name ({editingUser.email})</label>
                <input
                  type="text"
                  required
                  value={editUserName}
                  onChange={(e) => setEditUserName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                />
              </div>
              <div className="flex-1 min-w-[140px]">
                <label className="text-[#A1ABA6] block mb-1">Phone</label>
                <input
                  type="tel"
                  value={editUserPhone}
                  onChange={(e) => setEditUserPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#080B0A] font-semibold"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-3 py-2 rounded-lg border border-[#222B27] text-[#A1ABA6]"
              >
                Cancel
              </button>
            </form>
          )}

          <div className="rounded-xl bg-[#121715] border border-[#222B27] p-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#222B27] text-[#A1ABA6]">
                  <th className="py-2 pr-4">User</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 text-right">Controls</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isProtectedOwner = u.id === user.id || u.email.toLowerCase() === SUPER_ADMIN_EMAIL;
                  return (
                    <tr key={u.id} className="border-b border-[#1D2522]/60">
                      <td className="py-3 pr-4">
                        <div className="font-medium text-[#F2F5F3]">{u.fullName}</div>
                        <div className="text-[#A1ABA6]">{u.email}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <select
                          value={u.role}
                          disabled={isProtectedOwner}
                          onChange={async (e) => {
                            try {
                              const nextRole = e.target.value as UserRole;
                              const res = await apiFetch<{ user: UserAccount }>(`/api/users/${u.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ role: nextRole }),
                              });
                              await syncAdminUpdateInFirestore({
                                uid: res.user.uid,
                                email: res.user.email,
                                fullName: res.user.fullName,
                                role: res.user.role,
                                isActive: res.user.isActive,
                              });
                              onStatusMessage('Role updated.');
                              await onRefresh();
                            } catch (err) {
                              onStatusMessage(err instanceof Error ? err.message : 'Failed', true);
                            }
                          }}
                          className="px-2 py-1 rounded bg-[#080B0A] border border-[#222B27] disabled:opacity-60"
                        >
                          <option value="SUPER_ADMIN">Super Admin</option>
                          <option value="ADMIN">Admin / Reception</option>
                          <option value="TRAINER">Trainer</option>
                          <option value="MEMBER">Member</option>
                        </select>
                      </td>
                      <td className="py-3 pr-4">
                        <span className={u.isActive ? 'text-[#39FF14]' : 'text-red-400'}>
                          {u.isActive ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          onClick={() => {
                            setEditingUser(u);
                            setEditUserName(u.fullName);
                            setEditUserPhone(u.phone);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#080B0A] border border-[#222B27] hover:border-[#39FF14]"
                          title="Edit Account"
                        >
                          <Edit3 className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          onClick={async () => {
                            try {
                              await sendPasswordResetEmail(auth, u.email);
                              setIssuedCodeInfo(`Firebase password reset email sent to ${u.email}.`);
                            } catch (err) {
                              onStatusMessage(
                                err instanceof Error ? err.message : 'Could not send reset email',
                                true
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#080B0A] border border-[#222B27] hover:border-[#39FF14]"
                        >
                          <KeyRound className="w-3 h-3" />
                          Reset Email
                        </button>
                        {!isProtectedOwner && (
                          <>
                            <button
                              onClick={async () => {
                                const res = await apiFetch<{ user: UserAccount }>(`/api/users/${u.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ isActive: !u.isActive }),
                                });
                                await syncAdminUpdateInFirestore({
                                  uid: res.user.uid,
                                  email: res.user.email,
                                  fullName: res.user.fullName,
                                  role: res.user.role,
                                  isActive: res.user.isActive,
                                });
                                onStatusMessage(res.user.isActive ? 'Account reactivated.' : 'Account suspended.');
                                await onRefresh();
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#080B0A] border border-[#222B27] hover:border-[#39FF14]"
                            >
                              {u.isActive ? (
                                <>
                                  <UserX className="w-3 h-3 text-amber-400" />
                                  Suspend
                                </>
                              ) : (
                                <>
                                  <UserCheck className="w-3 h-3 text-[#39FF14]" />
                                  Activate
                                </>
                              )}
                            </button>
                            <button
                              onClick={async () => {
                                if (!window.confirm(`Remove account ${u.fullName} (${u.email})?`)) return;
                                await apiFetch(`/api/users/${u.id}`, { method: 'DELETE' });
                                await removeAdminInFirestore(u.uid);
                                onStatusMessage('Account removed.');
                                await onRefresh();
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#080B0A] border border-[#222B27] hover:border-red-400 text-[#A1ABA6] hover:text-red-400"
                              title="Remove Account"
                            >
                              <Trash2 className="w-3 h-3" />
                              Remove
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ================= 16. SETTINGS =================
  const hasPasswordProvider = auth.currentUser?.providerData.some((p) => p.providerId === 'password') ?? false;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
      {user.role === 'SUPER_ADMIN' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiFetch('/api/settings/site', {
              method: 'PUT',
              body: JSON.stringify(cms),
            });
            onStatusMessage('System thresholds saved.');
            await onRefresh();
          }}
          className="rounded-xl bg-[#121715] border border-[#222B27] p-6 space-y-4"
        >
          <h3 className="text-base font-semibold">Operational Thresholds</h3>
          <div className="text-xs space-y-3">
            <div>
              <label className="text-[#A1ABA6] block mb-1">Currency Symbol</label>
              <input
                type="text"
                value={cms.currencySymbol}
                onChange={(e) => setCms({ ...cms, currencySymbol: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
              />
            </div>
            <div>
              <label className="text-[#A1ABA6] block mb-1">Primary Expiry Reminder (Days)</label>
              <input
                type="number"
                value={cms.expiryWarningDaysPrimary}
                onChange={(e) => setCms({ ...cms, expiryWarningDaysPrimary: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
              />
            </div>
            <div>
              <label className="text-[#A1ABA6] block mb-1">Urgent Expiry Reminder (Days)</label>
              <input
                type="number"
                value={cms.expiryWarningDaysUrgent}
                onChange={(e) => setCms({ ...cms, expiryWarningDaysUrgent: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-5 py-2 rounded-lg bg-[#39FF14] text-[#080B0A] text-xs font-semibold"
          >
            Save Thresholds
          </button>
        </form>
      )}

      <div className="rounded-xl bg-[#121715] border border-[#222B27] p-6 space-y-4">
        <h3 className="text-base font-semibold">Security · Change Password</h3>
        {hasPasswordProvider ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (nextPw.length < 8) {
                onStatusMessage('New password must be at least 8 characters.', true);
                return;
              }
              if (nextPw !== confirmPw) {
                onStatusMessage('New password and confirmation do not match.', true);
                return;
              }
              const fbUser = auth.currentUser;
              if (!fbUser || !fbUser.email) {
                onStatusMessage('No active Firebase session found.', true);
                return;
              }
              try {
                const cred = EmailAuthProvider.credential(fbUser.email, curPw);
                await reauthenticateWithCredential(fbUser, cred);
                await updatePassword(fbUser, nextPw);
                await clearMustChangePasswordInFirestore(fbUser.uid);
                await apiFetch('/api/auth/password-changed', { method: 'POST' });
                setCurPw('');
                setNextPw('');
                setConfirmPw('');
                onStatusMessage('Your Firebase password has been updated securely.');
              } catch (err) {
                onStatusMessage(err instanceof Error ? err.message : 'Password change failed', true);
              }
            }}
            className="space-y-3"
          >
            <input
              type="password"
              required
              placeholder="Current Password"
              value={curPw}
              onChange={(e) => setCurPw(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="New Password (8+ chars)"
              value={nextPw}
              onChange={(e) => setNextPw(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Confirm New Password"
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
            />
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#39FF14] text-[#080B0A] text-xs font-semibold"
            >
              Update Password
            </button>
          </form>
        ) : (
          <div className="space-y-3 text-xs text-[#A1ABA6]">
            <p>
              You signed in via Google SSO. You can set or reset an email password for {user.email} via Firebase
              Authentication.
            </p>
            <button
              type="button"
              onClick={async () => {
                try {
                  await sendPasswordResetEmail(auth, user.email);
                  onStatusMessage(`Password setup/reset email sent to ${user.email}.`);
                } catch (err) {
                  onStatusMessage(err instanceof Error ? err.message : 'Unable to send reset email', true);
                }
              }}
              className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#080B0A] text-xs font-semibold"
            >
              Send Password Setup / Reset Email
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
