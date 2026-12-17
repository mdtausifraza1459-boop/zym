import React, { useEffect, useState } from 'react';
import { CalendarCheck, Dumbbell, Globe, LogOut, Plus, Trash2, Users, Utensils } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type {
  AttendanceRecord,
  DietPlan,
  MemberRecord,
  SiteSettings,
  TrainerProfile,
  UserAccount,
  WorkoutPlan,
} from '../types';

interface TrainerDashboardProps {
  user: UserAccount;
  onLogout: () => void;
  onBackToSite: () => void;
}

interface TrainerPortalPayload {
  siteSettings: SiteSettings;
  trainerProfile: TrainerProfile | null;
  members: MemberRecord[];
  allMembers: { memberId: string; fullName: string; status: string }[];
  attendance: AttendanceRecord[];
  workouts: WorkoutPlan[];
  diets: DietPlan[];
}

export const TrainerDashboard: React.FC<TrainerDashboardProps> = ({
  user,
  onLogout,
  onBackToSite,
}) => {
  const [data, setData] = useState<TrainerPortalPayload | null>(null);
  const [tab, setTab] = useState<'members' | 'workouts' | 'diets' | 'attendance'>('members');
  const [msg, setMsg] = useState('');

  // Quick workout form
  const [wkTitle, setWkTitle] = useState('');
  const [wkMemberId, setWkMemberId] = useState('ALL');
  const [wkGoal, setWkGoal] = useState('Strength Training');
  const [wkDays, setWkDays] = useState('Mon · Wed · Fri');
  const [wkExName, setWkExName] = useState('Barbell Squat');
  const [wkSets, setWkSets] = useState('4');
  const [wkReps, setWkReps] = useState('8');

  // Quick diet form
  const [dietTitle, setDietTitle] = useState('');
  const [dietMemberId, setDietMemberId] = useState('ALL');
  const [dietCals, setDietCals] = useState(2400);
  const [dietProtein, setDietProtein] = useState(180);
  const [dietCarbs, setDietCarbs] = useState(250);
  const [dietFats, setDietFats] = useState(70);

  // Attendance check-in
  const [checkInMemberId, setCheckInMemberId] = useState('');

  const loadData = async () => {
    const res = await apiFetch<TrainerPortalPayload>('/api/portal/me');
    setData(res);
    if (!checkInMemberId && res.allMembers.length > 0) {
      setCheckInMemberId(res.allMembers[0].memberId);
    }
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  const handleCreateWorkout = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/workouts', {
      method: 'POST',
      body: JSON.stringify({
        title: wkTitle,
        goal: wkGoal,
        assignedMemberId: wkMemberId,
        scheduleDays: wkDays,
        exercises: [{ name: wkExName, sets: wkSets, reps: wkReps, rest: '90s' }],
      }),
    });
    setWkTitle('');
    setMsg('Workout routine published.');
    await loadData();
  };

  const handleCreateDiet = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/diets', {
      method: 'POST',
      body: JSON.stringify({
        title: dietTitle,
        goal: 'Muscle Building',
        assignedMemberId: dietMemberId,
        dailyCalories: Number(dietCals),
        proteinGrams: Number(dietProtein),
        carbsGrams: Number(dietCarbs),
        fatsGrams: Number(dietFats),
        meals: [
          { time: '08:00', title: 'Morning Fuel', items: 'Eggs, oats, fruit', calories: Math.round(dietCals * 0.3) },
          { time: '13:00', title: 'Midday Meal', items: 'Lean protein, rice, greens', calories: Math.round(dietCals * 0.35) },
          { time: '19:30', title: 'Dinner Recovery', items: 'Fish/poultry, sweet potato, vegetables', calories: Math.round(dietCals * 0.35) },
        ],
      }),
    });
    setDietTitle('');
    setMsg('Diet protocol saved.');
    await loadData();
  };

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInMemberId) return;
    await apiFetch('/api/attendance/checkin', {
      method: 'POST',
      body: JSON.stringify({ memberId: checkInMemberId }),
    });
    setMsg('Member checked in.');
    await loadData();
  };

  const handleCheckOut = async (id: string) => {
    await apiFetch(`/api/attendance/${id}/checkout`, { method: 'POST' });
    await loadData();
  };

  if (!data) {
    return (
      <div className="min-h-screen bg-[#080B0A] flex items-center justify-center text-sm text-[#A1ABA6]">
        Loading Coach Workspace...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080B0A] text-[#F2F5F3] flex flex-col">
      <header className="h-16 border-b border-[#1D2522] bg-[#080B0A] px-4 sm:px-8 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span className="font-display text-2xl font-bold text-[#39FF14]">
            {data.siteSettings.logoText || data.siteSettings.gymName}
          </span>
          <span className="hidden sm:inline text-xs text-[#A1ABA6]">
            Trainer Portal · {user.fullName}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#222B27] text-xs font-medium text-[#A1ABA6] hover:text-[#F2F5F3]"
          >
            <Globe className="w-3.5 h-3.5" />
            Public Site
          </button>
          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#121715] border border-[#222B27] text-xs font-medium hover:border-red-400"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      <div className="max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 flex-1 space-y-6">
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#121715] border border-[#222B27] w-fit">
          {(
            [
              ['members', 'Assigned Members'],
              ['workouts', 'Workout Builder'],
              ['diets', 'Diet Builder'],
              ['attendance', 'Attendance Check-In'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => {
                setTab(k);
                setMsg('');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                tab === k ? 'bg-[#39FF14] text-[#080B0A]' : 'text-[#A1ABA6] hover:text-[#F2F5F3]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {msg && (
          <div className="p-3 rounded-lg bg-[#39FF14]/10 border border-[#39FF14]/30 text-xs text-[#39FF14]">
            {msg}
          </div>
        )}

        {tab === 'members' && (
          <div className="rounded-2xl bg-[#121715] border border-[#222B27] p-6">
            <h2 className="text-base font-semibold text-[#F2F5F3] mb-4 flex items-center gap-2">
              <Users className="w-4 h-4 text-[#39FF14]" />
              Athlete Roster ({data.members.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#222B27] text-[#A1ABA6]">
                    <th className="py-2 pr-4">Member ID</th>
                    <th className="py-2 pr-4">Full Name</th>
                    <th className="py-2 pr-4">Plan</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Expiry</th>
                    <th className="py-2">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {data.members.map((m) => (
                    <tr key={m.id} className="border-b border-[#1D2522]/60">
                      <td className="py-3 pr-4 font-mono-num text-[#39FF14]">{m.memberId}</td>
                      <td className="py-3 pr-4 font-medium">{m.fullName}</td>
                      <td className="py-3 pr-4">{m.planName}</td>
                      <td className="py-3 pr-4">{m.status}</td>
                      <td className="py-3 pr-4 font-mono-num">{m.expiryDate}</td>
                      <td className="py-3 text-[#A1ABA6]">{m.medicalNotes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'workouts' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleCreateWorkout} className="lg:col-span-5 rounded-2xl bg-[#121715] border border-[#222B27] p-6 space-y-4">
              <h3 className="text-base font-semibold flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-[#39FF14]" />
                Assign Workout Program
              </h3>
              <input
                type="text"
                required
                value={wkTitle}
                onChange={(e) => setWkTitle(e.target.value)}
                placeholder="Program Title (e.g. Hypertrophy Block A)"
                className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
              />
              <select
                value={wkMemberId}
                onChange={(e) => setWkMemberId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
              >
                <option value="ALL">All Members (Template)</option>
                {data.allMembers.map((m) => (
                  <option key={m.memberId} value={m.memberId}>
                    {m.fullName} ({m.memberId})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={wkGoal}
                  onChange={(e) => setWkGoal(e.target.value)}
                  placeholder="Goal"
                  className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                />
                <input
                  type="text"
                  value={wkDays}
                  onChange={(e) => setWkDays(e.target.value)}
                  placeholder="Mon · Wed · Fri"
                  className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={wkExName}
                  onChange={(e) => setWkExName(e.target.value)}
                  placeholder="Lead Exercise"
                  className="col-span-3 sm:col-span-1 px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                />
                <input
                  type="text"
                  value={wkSets}
                  onChange={(e) => setWkSets(e.target.value)}
                  placeholder="Sets"
                  className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                />
                <input
                  type="text"
                  value={wkReps}
                  onChange={(e) => setWkReps(e.target.value)}
                  placeholder="Reps"
                  className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#39FF14] text-[#080B0A] text-sm font-semibold"
              >
                <Plus className="w-4 h-4" />
                Publish Workout
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              {data.workouts.map((wk) => (
                <div key={wk.id} className="rounded-xl bg-[#121715] border border-[#222B27] p-5 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#39FF14]">
                      {wk.assignedMemberName} · {wk.scheduleDays}
                    </p>
                    <h4 className="text-base font-semibold mt-0.5">{wk.title}</h4>
                    <p className="text-xs text-[#A1ABA6] mt-1">
                      {wk.exercises.map((e) => `${e.name} (${e.sets}×${e.reps})`).join(' · ')}
                    </p>
                  </div>
                  <button
                    onClick={async () => {
                      await apiFetch(`/api/workouts/${wk.id}`, { method: 'DELETE' });
                      await loadData();
                    }}
                    className="p-2 text-[#A1ABA6] hover:text-red-400"
                    aria-label="Delete workout"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'diets' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleCreateDiet} className="lg:col-span-5 rounded-2xl bg-[#121715] border border-[#222B27] p-6 space-y-4">
              <h3 className="text-base font-semibold flex items-center gap-2">
                <Utensils className="w-4 h-4 text-[#39FF14]" />
                Assign Nutrition Protocol
              </h3>
              <input
                type="text"
                required
                value={dietTitle}
                onChange={(e) => setDietTitle(e.target.value)}
                placeholder="Protocol Name (e.g. Lean Cut 2200)"
                className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
              />
              <select
                value={dietMemberId}
                onChange={(e) => setDietMemberId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
              >
                <option value="ALL">All Members</option>
                {data.allMembers.map((m) => (
                  <option key={m.memberId} value={m.memberId}>
                    {m.fullName} ({m.memberId})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-[#A1ABA6] block mb-1">Daily kcal</label>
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
                    value={dietProtein}
                    onChange={(e) => setDietProtein(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                  />
                </div>
                <div>
                  <label className="text-[#A1ABA6] block mb-1">Carbs (g)</label>
                  <input
                    type="number"
                    value={dietCarbs}
                    onChange={(e) => setDietCarbs(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                  />
                </div>
                <div>
                  <label className="text-[#A1ABA6] block mb-1">Fats (g)</label>
                  <input
                    type="number"
                    value={dietFats}
                    onChange={(e) => setDietFats(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#39FF14] text-[#080B0A] text-sm font-semibold"
              >
                Save Diet Protocol
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              {data.diets.map((d) => (
                <div key={d.id} className="rounded-xl bg-[#121715] border border-[#222B27] p-5 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#39FF14]">{d.assignedMemberName}</p>
                    <h4 className="text-base font-semibold mt-0.5">{d.title}</h4>
                    <p className="text-xs font-mono-num text-[#A1ABA6] mt-1">
                      {d.dailyCalories} kcal · P {d.proteinGrams}g / C {d.carbsGrams}g / F {d.fatsGrams}g
                    </p>
                  </div>
                  <button
                    onClick={async () => {
                      await apiFetch(`/api/diets/${d.id}`, { method: 'DELETE' });
                      await loadData();
                    }}
                    className="p-2 text-[#A1ABA6] hover:text-red-400"
                    aria-label="Delete diet"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'attendance' && (
          <div className="rounded-2xl bg-[#121715] border border-[#222B27] p-6 space-y-5">
            <form onSubmit={handleCheckIn} className="flex flex-wrap items-center gap-3">
              <CalendarCheck className="w-5 h-5 text-[#39FF14]" />
              <select
                value={checkInMemberId}
                onChange={(e) => setCheckInMemberId(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
              >
                {data.allMembers.map((m) => (
                  <option key={m.memberId} value={m.memberId}>
                    {m.fullName} ({m.memberId})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#080B0A] text-xs font-semibold"
              >
                Mark Check-In
              </button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#222B27] text-[#A1ABA6]">
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Member</th>
                    <th className="py-2 pr-4">In</th>
                    <th className="py-2 pr-4">Out</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.attendance.map((a) => (
                    <tr key={a.id} className="border-b border-[#1D2522]/60">
                      <td className="py-2.5 pr-4 font-mono-num">{a.date}</td>
                      <td className="py-2.5 pr-4 font-medium">{a.memberName}</td>
                      <td className="py-2.5 pr-4 font-mono-num text-[#39FF14]">{a.checkInTime}</td>
                      <td className="py-2.5 pr-4 font-mono-num">{a.checkOutTime || '-'}</td>
                      <td className="py-2.5 pr-4">{a.status}</td>
                      <td className="py-2.5 text-right">
                        {a.status === 'Present' && (
                          <button
                            onClick={() => handleCheckOut(a.id)}
                            className="text-[#39FF14] hover:underline font-medium"
                          >
                            Check Out
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
