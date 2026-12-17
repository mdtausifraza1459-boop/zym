import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  BarChart3,
  Bell,
  CalendarCheck,
  CreditCard,
  Dumbbell,
  Edit3,
  FileText,
  Globe,
  IdCard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Trash2,
  UserCheck,
  Users,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { apiFetch, compressImageToDataUrl } from '../lib/api';
import type {
  AttendanceRecord,
  DashboardSummary,
  DietPlan,
  EnquiryRecord,
  FinancialTransaction,
  MemberRecord,
  MembershipHistoryEntry,
  MembershipPlan,
  NotificationItem,
  PaymentMethod,
  PaymentRecord,
  SiteSettings,
  TrainerProfile,
  UserAccount,
  WorkoutPlan,
} from '../types';
import { AdminOpsSections } from './AdminOpsSections';
import { PlanBreakdownChart, RevenueExpenseChart } from './Charts';
import { MemberIdCardModal } from './MemberIdCardModal';
import { PaymentReceiptModal } from './PaymentReceiptModal';

interface AdminDashboardProps {
  user: UserAccount;
  onLogout: () => void;
  onBackToSite: () => void;
  onSiteSettingsUpdated: () => void;
}

interface AdminPortalData {
  role: string;
  siteSettings: SiteSettings;
  plans: MembershipPlan[];
  trainers: TrainerProfile[];
  members: MemberRecord[];
  membershipHistory: MembershipHistoryEntry[];
  payments: PaymentRecord[];
  attendance: AttendanceRecord[];
  workouts: WorkoutPlan[];
  diets: DietPlan[];
  enquiries: EnquiryRecord[];
  transactions: FinancialTransaction[];
  notifications: NotificationItem[];
  users: UserAccount[];
}

type NavKey =
  | 'dashboard'
  | 'members'
  | 'plans'
  | 'memberships'
  | 'attendance'
  | 'payments'
  | 'trainers'
  | 'workouts'
  | 'diets'
  | 'enquiries'
  | 'finance'
  | 'reports'
  | 'notifications'
  | 'website'
  | 'users'
  | 'settings';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  onLogout,
  onBackToSite,
  onSiteSettingsUpdated,
}) => {
  const [section, setSection] = useState<NavKey>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [data, setData] = useState<AdminPortalData | null>(null);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [toast, setToast] = useState<{ text: string; isErr?: boolean } | null>(null);

  // Member Management States
  const [memberSearch, setMemberSearch] = useState('');
  const [memberStatusFilter, setMemberStatusFilter] = useState('ALL');
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [editingMember, setEditingMember] = useState<MemberRecord | null>(null);
  const [viewingMember, setViewingMember] = useState<MemberRecord | null>(null);
  const [idCardMember, setIdCardMember] = useState<MemberRecord | null>(null);

  // Member Registration Form
  const [mFullName, setMFullName] = useState('');
  const [mPhotoUrl, setMPhotoUrl] = useState('');
  const [mDob, setMDob] = useState('');
  const [mGender, setMGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [mPhone, setMPhone] = useState('');
  const [mEmail, setMEmail] = useState('');
  const [mAddress, setMAddress] = useState('');
  const [mEmergency, setMEmergency] = useState('');
  const [mJoinDate, setMJoinDate] = useState(new Date().toISOString().slice(0, 10));
  const [mPlanId, setMPlanId] = useState('');
  const [mTrainerId, setMTrainerId] = useState('');
  const [mNotes, setMNotes] = useState('');
  const [mPayConfirm, setMPayConfirm] = useState(true);
  const [mPayMethod, setMPayMethod] = useState<PaymentMethod>('UPI');
  const [mDiscount, setMDiscount] = useState(0);

  // Plans Form
  const [pName, setPName] = useState('');
  const [pDurationLabel, setPDurationLabel] = useState('1 Month');
  const [pDurationDays, setPDurationDays] = useState(30);
  const [pPrice, setPPrice] = useState(79);
  const [pDiscount, setPDiscount] = useState(0);
  const [pDesc, setPDesc] = useState('');
  const [pBenefits, setPBenefits] = useState('Full floor access, Locker room');
  const [pFacilities, setPFacilities] = useState('Weight Training, Cardio Training');
  const [editingPlan, setEditingPlan] = useState<MembershipPlan | null>(null);

  // Membership Action Modal
  const [msMemberId, setMsMemberId] = useState('');
  const [msAction, setMsAction] = useState<'Renewed' | 'Activated' | 'Extended' | 'Frozen' | 'Resumed' | 'Cancelled'>('Renewed');
  const [msPlanId, setMsPlanId] = useState('');
  const [msDays, setMsDays] = useState(14);
  const [msPayConfirmed, setMsPayConfirmed] = useState(false);
  const [msPayMethod, setMsPayMethod] = useState<PaymentMethod>('UPI');
  const [msAmountPaid, setMsAmountPaid] = useState(0);

  // Attendance
  const [attMemberId, setAttMemberId] = useState('');
  const [attDateFilter, setAttDateFilter] = useState(new Date().toISOString().slice(0, 10));

  // Payment Form & Receipt Modal
  const [payMemberId, setPayMemberId] = useState('');
  const [payPlanId, setPayPlanId] = useState('');
  const [payAmountDue, setPayAmountDue] = useState(79);
  const [payDiscount, setPayDiscount] = useState(0);
  const [payAmountPaid, setPayAmountPaid] = useState(79);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [payType, setPayType] = useState<'Full' | 'Partial'>('Full');
  const [payStatus, setPayStatus] = useState<'Verified' | 'Pending'>('Verified');
  const [payRef, setPayRef] = useState('');
  const [receiptPayment, setReceiptPayment] = useState<PaymentRecord | null>(null);

  const notify = (text: string, isErr = false) => {
    setToast({ text, isErr });
    setTimeout(() => setToast(null), 4000);
  };

  const loadAll = async () => {
    const [portalRes, sumRes] = await Promise.all([
      apiFetch<AdminPortalData>('/api/portal/me'),
      apiFetch<DashboardSummary>('/api/dashboard/summary'),
    ]);
    setData(portalRes);
    setSummary(sumRes);
    if (!mPlanId && portalRes.plans[0]) setMPlanId(portalRes.plans[0].id);
    if (!msMemberId && portalRes.members[0]) setMsMemberId(portalRes.members[0].memberId);
    if (!msPlanId && portalRes.plans[0]) {
      setMsPlanId(portalRes.plans[0].id);
      setMsAmountPaid(portalRes.plans[0].price);
    }
    if (!attMemberId && portalRes.members[0]) setAttMemberId(portalRes.members[0].memberId);
    if (!payMemberId && portalRes.members[0]) setPayMemberId(portalRes.members[0].memberId);
    if (!payPlanId && portalRes.plans[0]) setPayPlanId(portalRes.plans[0].id);
    onSiteSettingsUpdated();
  };

  useEffect(() => {
    loadAll().catch((e) => notify(e instanceof Error ? e.message : 'Failed to load dashboard', true));
  }, []);

  const navItems: { key: NavKey; label: string; icon: React.ReactNode; ownerOnly?: boolean }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'members', label: 'Member Management', icon: <Users className="w-4 h-4" /> },
    { key: 'plans', label: 'Membership Plans', icon: <Award className="w-4 h-4" /> },
    { key: 'memberships', label: 'Membership Records', icon: <RefreshCw className="w-4 h-4" /> },
    { key: 'attendance', label: 'Attendance Management', icon: <CalendarCheck className="w-4 h-4" /> },
    { key: 'payments', label: 'Fee & Payment Management', icon: <CreditCard className="w-4 h-4" /> },
    { key: 'trainers', label: 'Trainers Management', icon: <UserCheck className="w-4 h-4" /> },
    { key: 'workouts', label: 'Workout Management', icon: <Dumbbell className="w-4 h-4" /> },
    { key: 'diets', label: 'Diet Management', icon: <Utensils className="w-4 h-4" /> },
    { key: 'enquiries', label: 'Enquiry Management', icon: <MessageSquare className="w-4 h-4" /> },
    { key: 'finance', label: 'Income & Expenses', icon: <Wallet className="w-4 h-4" /> },
    { key: 'reports', label: 'Reports & Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" /> },
    { key: 'website', label: 'Website Management', icon: <Globe className="w-4 h-4" />, ownerOnly: true },
    { key: 'users', label: 'User & Role Management', icon: <Shield className="w-4 h-4" />, ownerOnly: true },
    { key: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const visibleNav = navItems.filter((n) => !n.ownerOnly || user.role === 'SUPER_ADMIN');

  if (!data || !summary) {
    return (
      <div className="min-h-screen bg-[#080B0A] flex items-center justify-center text-sm text-[#A1ABA6]">
        Loading Operations Console...
      </div>
    );
  }

  const currency = data.siteSettings.currencySymbol || '$';
  const unreadNotifs = data.notifications.filter((n) => !n.isRead).length;

  // Compute 7-day & 3-day expiry alerts
  const todayMidnight = new Date().setHours(0, 0, 0, 0);
  const expiryAlerts = data.members
    .map((m) => {
      const daysLeft = Math.ceil((new Date(m.expiryDate).getTime() - todayMidnight) / 86400000);
      return { ...m, daysLeft };
    })
    .filter((m) => m.status === 'Expired' || (m.status !== 'Cancelled' && m.daysLeft <= 7));

  const filteredMembers = data.members.filter((m) => {
    const q = memberSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      m.fullName.toLowerCase().includes(q) ||
      m.memberId.toLowerCase().includes(q) ||
      m.phone.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q);
    const matchesStatus = memberStatusFilter === 'ALL' || m.status === memberStatusFilter;
    return matchesSearch && matchesStatus;
  });

  const openEditMember = (m: MemberRecord) => {
    setEditingMember(m);
    setMFullName(m.fullName);
    setMPhotoUrl(m.photoUrl);
    setMDob(m.dob);
    setMGender(m.gender);
    setMPhone(m.phone);
    setMEmail(m.email);
    setMAddress(m.address);
    setMEmergency(m.emergencyContact);
    setMJoinDate(m.joiningDate);
    setMPlanId(m.planId);
    setMTrainerId(m.assignedTrainerId);
    setMNotes(m.medicalNotes);
    setShowMemberForm(true);
  };

  const resetMemberForm = () => {
    setEditingMember(null);
    setMFullName('');
    setMPhotoUrl('');
    setMDob('');
    setMGender('Male');
    setMPhone('');
    setMEmail('');
    setMAddress('');
    setMEmergency('');
    setMJoinDate(new Date().toISOString().slice(0, 10));
    setMPlanId(data.plans[0]?.id || '');
    setMTrainerId(data.trainers[0]?.id || '');
    setMNotes('');
    setMPayConfirm(true);
    setMDiscount(0);
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingMember) {
        await apiFetch(`/api/members/${editingMember.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            fullName: mFullName,
            photoUrl: mPhotoUrl,
            dob: mDob,
            gender: mGender,
            phone: mPhone,
            email: mEmail,
            address: mAddress,
            emergencyContact: mEmergency,
            planId: mPlanId,
            assignedTrainerId: mTrainerId,
            medicalNotes: mNotes,
          }),
        });
        notify('Member profile updated.');
      } else {
        await apiFetch('/api/members', {
          method: 'POST',
          body: JSON.stringify({
            fullName: mFullName,
            photoUrl: mPhotoUrl,
            dob: mDob,
            gender: mGender,
            phone: mPhone,
            email: mEmail,
            address: mAddress,
            emergencyContact: mEmergency,
            joiningDate: mJoinDate,
            planId: mPlanId,
            assignedTrainerId: mTrainerId,
            medicalNotes: mNotes,
            paymentConfirmed: mPayConfirm,
            paymentMethod: mPayMethod,
            discountAmount: mDiscount,
          }),
        });
        notify('New member registered with auto-generated ID.');
      }
      setShowMemberForm(false);
      resetMemberForm();
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save member', true);
    }
  };

  return (
    <div className="min-h-screen bg-[#080B0A] text-[#F2F5F3] flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[260px] bg-[#0D1110] border-r border-[#1D2522] flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-[#1D2522] flex items-center justify-between">
          <span className="font-display text-xl font-bold text-[#39FF14] truncate">
            {data.siteSettings.logoText || data.siteSettings.gymName}
          </span>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-[#A1ABA6]"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
          {visibleNav.map((item) => (
            <button
              key={item.key}
              onClick={() => {
                setSection(item.key);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors ${
                section === item.key
                  ? 'bg-[#39FF14] text-[#080B0A] font-semibold'
                  : 'text-[#A1ABA6] hover:text-[#F2F5F3] hover:bg-[#141B18]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
              {item.key === 'notifications' && unreadNotifs > 0 && (
                <span
                  className={`font-mono-num text-[11px] ${
                    section === item.key ? 'text-[#080B0A]' : 'text-[#39FF14]'
                  }`}
                >
                  {unreadNotifs}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-[#1D2522] text-xs space-y-2">
          <div>
            <p className="font-semibold text-[#F2F5F3] truncate">{user.fullName}</p>
            <p className="text-[#A1ABA6]">
              {user.role === 'SUPER_ADMIN' ? 'Super Admin / Owner' : 'Admin / Receptionist'}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={onBackToSite}
              className="flex-1 py-1.5 px-2 rounded-lg border border-[#222B27] text-[#A1ABA6] hover:text-[#F2F5F3] text-center"
            >
              Website
            </button>
            <button
              onClick={onLogout}
              className="flex-1 py-1.5 px-2 rounded-lg border border-[#222B27] text-[#A1ABA6] hover:text-red-400 inline-flex items-center justify-center gap-1"
            >
              <LogOut className="w-3 h-3" />
              Logout
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 border-b border-[#1D2522] bg-[#080B0A]/90 backdrop-blur px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#222B27] text-[#A1ABA6]"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-[#F2F5F3]">
              {visibleNav.find((n) => n.key === section)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            {toast && (
              <span
                className={`text-xs px-3 py-1.5 rounded-lg border ${
                  toast.isErr
                    ? 'bg-red-500/10 border-red-500/40 text-red-300'
                    : 'bg-[#39FF14]/10 border-[#39FF14]/40 text-[#39FF14]'
                }`}
              >
                {toast.text}
              </span>
            )}
            <button
              onClick={() => {
                resetMemberForm();
                setSection('members');
                setShowMemberForm(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#39FF14] text-[#080B0A] text-xs font-semibold hover:bg-[#32e010] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Member
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 space-y-6">
          {/* ================= 1. DASHBOARD OVERVIEW ================= */}
          {section === 'dashboard' && (
            <div className="space-y-6">
              {/* All 11 Required Real-Time KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Members', value: summary.totalMembers },
                  { label: 'Active Members', value: summary.activeMembers, accent: true },
                  { label: 'Expired Memberships', value: summary.expiredMembers },
                  { label: 'New Registrations', value: summary.newRegistrationsThisMonth },
                  { label: "Today's Attendance", value: summary.todayAttendance, accent: true },
                  {
                    label: 'Pending Payments',
                    value: `${summary.pendingPaymentsCount} (${currency}${summary.pendingPaymentsAmount.toLocaleString()})`,
                  },
                  { label: 'Monthly Revenue', value: `${currency}${summary.monthlyRevenue.toLocaleString()}`, accent: true },
                  { label: 'Total Revenue', value: `${currency}${summary.totalRevenue.toLocaleString()}` },
                  { label: 'Monthly Expenses', value: `${currency}${summary.monthlyExpenses.toLocaleString()}` },
                  { label: 'Net Profit (Month)', value: `${currency}${summary.netProfit.toLocaleString()}`, accent: summary.netProfit >= 0 },
                  { label: 'Membership Renewal Due', value: summary.renewalDueCount },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-xl bg-[#121715] border border-[#222B27] p-4">
                    <span className="text-xs text-[#A1ABA6] block">{kpi.label}</span>
                    <span
                      className={`font-display text-2xl sm:text-3xl font-bold mt-1 block tabular-nums ${
                        kpi.accent ? 'text-[#39FF14]' : 'text-[#F2F5F3]'
                      }`}
                    >
                      {kpi.value}
                    </span>
                  </div>
                ))}
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 rounded-xl bg-[#121715] border border-[#222B27] p-6">
                  <RevenueExpenseChart data={summary.monthlySeries} currency={currency} />
                </div>
                <div className="lg:col-span-5 rounded-xl bg-[#121715] border border-[#222B27] p-6">
                  <PlanBreakdownChart data={summary.planBreakdown} />
                </div>
              </div>

              {/* 7-Day & 3-Day Expiry Reminders */}
              <div className="rounded-xl bg-[#121715] border border-[#222B27] p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-base font-semibold flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      Expiry Reminders (7-Day, 3-Day & Expired)
                    </h3>
                    <p className="text-xs text-[#A1ABA6]">
                      Explicit payment authorization is required before renewing any plan.
                    </p>
                  </div>
                  <button
                    onClick={() => setSection('memberships')}
                    className="text-xs font-semibold text-[#39FF14] hover:underline"
                  >
                    Manage Renewals
                  </button>
                </div>

                {expiryAlerts.length === 0 ? (
                  <p className="text-xs text-[#A1ABA6]">All active memberships have more than 7 days remaining.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#222B27] text-[#A1ABA6]">
                          <th className="py-2 pr-4">Member ID</th>
                          <th className="py-2 pr-4">Member</th>
                          <th className="py-2 pr-4">Plan</th>
                          <th className="py-2 pr-4">Expiry Date</th>
                          <th className="py-2 pr-4">Reminder Tier</th>
                          <th className="py-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {expiryAlerts.map((m) => (
                          <tr key={m.id} className="border-b border-[#1D2522]/60">
                            <td className="py-2.5 pr-4 font-mono-num text-[#39FF14]">{m.memberId}</td>
                            <td className="py-2.5 pr-4 font-medium">{m.fullName}</td>
                            <td className="py-2.5 pr-4">{m.planName}</td>
                            <td className="py-2.5 pr-4 font-mono-num">{m.expiryDate}</td>
                            <td className="py-2.5 pr-4">
                              {m.daysLeft < 0 ? (
                                <span className="text-red-400 font-semibold">Expired ({Math.abs(m.daysLeft)}d ago)</span>
                              ) : m.daysLeft <= 3 ? (
                                <span className="text-red-300 font-semibold">3-Day Urgent ({m.daysLeft}d left)</span>
                              ) : (
                                <span className="text-amber-300 font-medium">7-Day Notice ({m.daysLeft}d left)</span>
                              )}
                            </td>
                            <td className="py-2.5 text-right">
                              <button
                                onClick={() => {
                                  setMsMemberId(m.memberId);
                                  setMsAction('Renewed');
                                  setSection('memberships');
                                }}
                                className="text-[#39FF14] hover:underline font-medium"
                              >
                                Process Renewal
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= 2. MEMBER MANAGEMENT ================= */}
          {section === 'members' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 flex-1">
                  <div className="relative flex-1 min-w-[220px] max-w-sm">
                    <Search className="w-4 h-4 text-[#6B7671] absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="Search by ID, name, mobile, email..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#121715] border border-[#222B27] text-xs text-[#F2F5F3]"
                    />
                  </div>
                  <select
                    value={memberStatusFilter}
                    onChange={(e) => setMemberStatusFilter(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-[#121715] border border-[#222B27] text-xs"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="Active">Active</option>
                    <option value="Expiring Soon">Expiring Soon</option>
                    <option value="Expired">Expired</option>
                    <option value="Pending">Pending</option>
                    <option value="Suspended">Suspended</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
                <button
                  onClick={() => {
                    resetMemberForm();
                    setShowMemberForm((v) => !v);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#39FF14] text-[#080B0A] text-xs font-semibold"
                >
                  <Plus className="w-4 h-4" />
                  {showMemberForm ? 'Close Form' : 'Add Member'}
                </button>
              </div>

              {showMemberForm && (
                <form
                  onSubmit={handleSaveMember}
                  className="rounded-xl bg-[#121715] border border-[#222B27] p-6 space-y-4"
                >
                  <h3 className="text-base font-semibold">
                    {editingMember ? `Edit Member (${editingMember.memberId})` : 'Member Registration Form'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                    <div>
                      <label className="text-[#A1ABA6] block mb-1">Full Name *</label>
                      <input
                        type="text"
                        required
                        value={mFullName}
                        onChange={(e) => setMFullName(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[#A1ABA6] block mb-1">Mobile Number *</label>
                      <input
                        type="tel"
                        required
                        value={mPhone}
                        onChange={(e) => setMPhone(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[#A1ABA6] block mb-1">Email *</label>
                      <input
                        type="email"
                        required
                        value={mEmail}
                        onChange={(e) => setMEmail(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[#A1ABA6] block mb-1">Date of Birth</label>
                      <input
                        type="date"
                        value={mDob}
                        onChange={(e) => setMDob(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[#A1ABA6] block mb-1">Gender</label>
                      <select
                        value={mGender}
                        onChange={(e) => setMGender(e.target.value as 'Male' | 'Female' | 'Other')}
                        className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[#A1ABA6] block mb-1">Joining Date</label>
                      <input
                        type="date"
                        value={mJoinDate}
                        onChange={(e) => setMJoinDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[#A1ABA6] block mb-1">Membership Plan</label>
                      <select
                        value={mPlanId}
                        onChange={(e) => setMPlanId(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                      >
                        {data.plans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({currency}
                            {p.price} · {p.durationDays}d)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[#A1ABA6] block mb-1">Assigned Trainer</label>
                      <select
                        value={mTrainerId}
                        onChange={(e) => setMTrainerId(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                      >
                        <option value="">Unassigned</option>
                        {data.trainers.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[#A1ABA6] block mb-1">Emergency Contact</label>
                      <input
                        type="text"
                        value={mEmergency}
                        onChange={(e) => setMEmergency(e.target.value)}
                        placeholder="Name & Phone"
                        className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-[#A1ABA6] block mb-1">Address</label>
                      <input
                        type="text"
                        value={mAddress}
                        onChange={(e) => setMAddress(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[#A1ABA6] block mb-1">Profile Photograph</label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) setMPhotoUrl(await compressImageToDataUrl(f));
                        }}
                        className="text-xs text-[#A1ABA6]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="text-[#A1ABA6] block mb-1">Medical or Fitness Notes (Optional)</label>
                      <input
                        type="text"
                        value={mNotes}
                        onChange={(e) => setMNotes(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                      />
                    </div>
                  </div>

                  {!editingMember && (
                    <div className="pt-3 border-t border-[#1D2522] flex flex-wrap items-center gap-4 text-xs">
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={mPayConfirm}
                          onChange={(e) => setMPayConfirm(e.target.checked)}
                          className="accent-[#39FF14]"
                        />
                        Payment Confirmed & Activate Membership Immediately
                      </label>
                      {mPayConfirm && (
                        <>
                          <select
                            value={mPayMethod}
                            onChange={(e) => setMPayMethod(e.target.value as PaymentMethod)}
                            className="px-2.5 py-1.5 rounded bg-[#080B0A] border border-[#222B27]"
                          >
                            <option value="Cash">Cash</option>
                            <option value="UPI">UPI</option>
                            <option value="Bank Transfer">Bank Transfer</option>
                            <option value="Online Payment Gateway">Online Payment Gateway</option>
                          </select>
                          <input
                            type="number"
                            min={0}
                            placeholder="Discount"
                            value={mDiscount || ''}
                            onChange={(e) => setMDiscount(Number(e.target.value))}
                            className="w-28 px-2.5 py-1.5 rounded bg-[#080B0A] border border-[#222B27]"
                          />
                        </>
                      )}
                    </div>
                  )}

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowMemberForm(false)}
                      className="px-4 py-2 rounded-lg border border-[#222B27] text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-lg bg-[#39FF14] text-[#080B0A] text-xs font-semibold"
                    >
                      {editingMember ? 'Update Member' : 'Register Member'}
                    </button>
                  </div>
                </form>
              )}

              <div className="rounded-xl bg-[#121715] border border-[#222B27] p-5 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#222B27] text-[#A1ABA6]">
                      <th className="py-2 pr-4">Member ID</th>
                      <th className="py-2 pr-4">Full Name</th>
                      <th className="py-2 pr-4">Plan</th>
                      <th className="py-2 pr-4">Coach</th>
                      <th className="py-2 pr-4">Expiry</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMembers.map((m) => (
                      <tr key={m.id} className="border-b border-[#1D2522]/60 hover:bg-[#161C1A]">
                        <td className="py-3 pr-4 font-mono-num text-[#39FF14] font-semibold">{m.memberId}</td>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-[#F2F5F3]">{m.fullName}</div>
                          <div className="text-[#A1ABA6]">{m.phone}</div>
                        </td>
                        <td className="py-3 pr-4">{m.planName}</td>
                        <td className="py-3 pr-4">{m.assignedTrainerName}</td>
                        <td className="py-3 pr-4 font-mono-num">{m.expiryDate}</td>
                        <td className="py-3 pr-4">
                          <span
                            className={
                              m.status === 'Active'
                                ? 'text-[#39FF14]'
                                : m.status === 'Expiring Soon'
                                ? 'text-amber-300'
                                : m.status === 'Expired'
                                ? 'text-red-400'
                                : 'text-[#A1ABA6]'
                            }
                          >
                            {m.status}
                          </span>
                        </td>
                        <td className="py-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            onClick={() => setViewingMember(m)}
                            className="text-[#A1ABA6] hover:text-[#F2F5F3]"
                            title="View Full Profile"
                          >
                            <Activity className="w-4 h-4 inline" />
                          </button>
                          <button
                            onClick={() => setIdCardMember(m)}
                            className="text-[#39FF14] hover:opacity-80"
                            title="Download ID Card"
                          >
                            <IdCard className="w-4 h-4 inline" />
                          </button>
                          <button
                            onClick={() => openEditMember(m)}
                            className="text-[#A1ABA6] hover:text-[#F2F5F3]"
                            title="Edit Member"
                          >
                            <Edit3 className="w-4 h-4 inline" />
                          </button>
                          <button
                            onClick={async () => {
                              if (!window.confirm(`Delete member ${m.fullName} (${m.memberId})?`)) return;
                              await apiFetch(`/api/members/${m.id}`, { method: 'DELETE' });
                              notify('Member deleted.');
                              await loadAll();
                            }}
                            className="text-[#A1ABA6] hover:text-red-400"
                            title="Delete Member"
                          >
                            <Trash2 className="w-4 h-4 inline" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Member Profile Drawer Modal */}
              {viewingMember && (
                <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
                  <div className="w-full max-w-2xl rounded-2xl bg-[#121715] border border-[#222B27] p-6 space-y-5 max-h-[90vh] overflow-y-auto">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-mono-num text-xs text-[#39FF14]">{viewingMember.memberId}</span>
                        <h3 className="text-xl font-bold text-[#F2F5F3]">{viewingMember.fullName}</h3>
                        <p className="text-xs text-[#A1ABA6]">
                          {viewingMember.email} · {viewingMember.phone}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 no-print">
                        <button
                          onClick={() => window.print()}
                          className="px-3 py-1.5 rounded-lg border border-[#222B27] text-xs inline-flex items-center gap-1"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Print
                        </button>
                        <button
                          onClick={() => setViewingMember(null)}
                          className="p-1.5 rounded-lg text-[#A1ABA6] hover:text-[#F2F5F3]"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs border-y border-[#222B27] py-4">
                      <div>
                        <span className="text-[#6B7671] block">Plan & Status</span>
                        <span>{viewingMember.planName} ({viewingMember.status})</span>
                      </div>
                      <div>
                        <span className="text-[#6B7671] block">Start → Expiry</span>
                        <span className="font-mono-num">
                          {viewingMember.startDate} → {viewingMember.expiryDate}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#6B7671] block">Trainer</span>
                        <span>{viewingMember.assignedTrainerName}</span>
                      </div>
                      <div>
                        <span className="text-[#6B7671] block">DOB / Gender</span>
                        <span>{viewingMember.dob || '-'} · {viewingMember.gender}</span>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="text-[#6B7671] block">Address / Emergency</span>
                        <span>
                          {viewingMember.address || '-'} · {viewingMember.emergencyContact || '-'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-xs font-semibold text-[#F2F5F3] mb-2">Payment History</h4>
                      {data.payments
                        .filter((p) => p.memberId === viewingMember.memberId)
                        .map((p) => (
                          <div key={p.id} className="flex justify-between text-xs py-1.5 border-b border-[#1D2522]">
                            <span className="font-mono-num">{p.receiptNo} · {p.date}</span>
                            <span>{p.paymentMethod} ({p.status})</span>
                            <span className="font-mono-num text-[#39FF14]">
                              {currency}
                              {p.amountPaid}
                            </span>
                          </div>
                        ))}
                    </div>

                    <div>
                      <h4 className="text-xs font-semibold text-[#F2F5F3] mb-2">Recent Attendance</h4>
                      {data.attendance
                        .filter((a) => a.memberId === viewingMember.memberId)
                        .slice(0, 8)
                        .map((a) => (
                          <div key={a.id} className="flex justify-between text-xs py-1.5 border-b border-[#1D2522]">
                            <span className="font-mono-num">{a.date}</span>
                            <span className="font-mono-num">
                              In {a.checkInTime} / Out {a.checkOutTime || '-'}
                            </span>
                            <span>{a.status}</span>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= 3. MEMBERSHIP PLANS ================= */}
          {section === 'plans' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const payload = {
                    name: pName,
                    durationLabel: pDurationLabel,
                    durationDays: Number(pDurationDays),
                    price: Number(pPrice),
                    discountPercent: Number(pDiscount),
                    description: pDesc,
                    benefits: pBenefits.split(',').map((s) => s.trim()).filter(Boolean),
                    facilities: pFacilities.split(',').map((s) => s.trim()).filter(Boolean),
                  };
                  if (editingPlan) {
                    await apiFetch(`/api/plans/${editingPlan.id}`, {
                      method: 'PUT',
                      body: JSON.stringify(payload),
                    });
                    notify('Plan updated.');
                  } else {
                    await apiFetch('/api/plans', {
                      method: 'POST',
                      body: JSON.stringify(payload),
                    });
                    notify('New plan created.');
                  }
                  setEditingPlan(null);
                  setPName('');
                  await loadAll();
                }}
                className="lg:col-span-4 rounded-xl bg-[#121715] border border-[#222B27] p-5 space-y-3 h-fit"
              >
                <h3 className="text-base font-semibold">
                  {editingPlan ? `Edit Plan: ${editingPlan.name}` : 'Add Membership Plan'}
                </h3>
                <input
                  type="text"
                  required
                  placeholder="Plan Name"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Duration Label"
                    value={pDurationLabel}
                    onChange={(e) => setPDurationLabel(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="Days"
                    value={pDurationDays}
                    onChange={(e) => setPDurationDays(Number(e.target.value))}
                    className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="Price"
                    value={pPrice}
                    onChange={(e) => setPPrice(Number(e.target.value))}
                    className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                  />
                  <input
                    type="number"
                    min={0}
                    max={90}
                    placeholder="Discount %"
                    value={pDiscount}
                    onChange={(e) => setPDiscount(Number(e.target.value))}
                    className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Short description"
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                />
                <input
                  type="text"
                  placeholder="Benefits (comma-separated)"
                  value={pBenefits}
                  onChange={(e) => setPBenefits(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                />
                <input
                  type="text"
                  placeholder="Facilities (comma-separated)"
                  value={pFacilities}
                  onChange={(e) => setPFacilities(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#39FF14] text-[#080B0A] text-sm font-semibold"
                >
                  {editingPlan ? 'Update Plan' : 'Create Plan'}
                </button>
              </form>

              <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4 h-fit">
                {data.plans.map((p) => (
                  <div key={p.id} className="rounded-xl bg-[#121715] border border-[#222B27] p-5 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between text-xs text-[#A1ABA6]">
                        <span>
                          {p.durationLabel} · {p.durationDays}d
                        </span>
                        <span className={p.isActive ? 'text-[#39FF14]' : 'text-red-400'}>
                          {p.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <h4 className="font-display text-2xl font-bold text-[#F2F5F3] mt-1">{p.name}</h4>
                      <p className="font-mono-num text-xl font-bold text-[#39FF14]">
                        {currency}
                        {p.price}{' '}
                        {p.discountPercent > 0 && (
                          <span className="text-xs text-[#A1ABA6]">({p.discountPercent}% off)</span>
                        )}
                      </p>
                      <p className="text-xs text-[#A1ABA6] mt-2">{p.description}</p>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-[#1D2522] text-xs">
                      <button
                        onClick={() => {
                          setEditingPlan(p);
                          setPName(p.name);
                          setPDurationLabel(p.durationLabel);
                          setPDurationDays(p.durationDays);
                          setPPrice(p.price);
                          setPDiscount(p.discountPercent);
                          setPDesc(p.description);
                          setPBenefits(p.benefits.join(', '));
                          setPFacilities(p.facilities.join(', '));
                        }}
                        className="text-[#39FF14] hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        onClick={async () => {
                          await apiFetch(`/api/plans/${p.id}`, {
                            method: 'PUT',
                            body: JSON.stringify({ isActive: !p.isActive }),
                          });
                          await onRefreshOrReload();
                        }}
                        className="text-[#A1ABA6] hover:text-[#F2F5F3]"
                      >
                        {p.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                      <button
                        onClick={async () => {
                          if (!window.confirm(`Delete plan ${p.name}?`)) return;
                          await apiFetch(`/api/plans/${p.id}`, { method: 'DELETE' });
                          await loadAll();
                        }}
                        className="text-red-400 hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================= 4. MEMBERSHIP RECORDS & LIFECYCLE ================= */}
          {section === 'memberships' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const res = await apiFetch<{ receiptNo?: string }>('/api/memberships/action', {
                      method: 'POST',
                      body: JSON.stringify({
                        memberId: msMemberId,
                        action: msAction,
                        planId: msPlanId,
                        extraDays: Number(msDays),
                        freezeDays: Number(msDays),
                        paymentConfirmed: msPayConfirmed,
                        paymentMethod: msPayMethod,
                        amountPaid: Number(msAmountPaid),
                      }),
                    });
                    notify(
                      res.receiptNo
                        ? `${msAction} processed. Receipt ${res.receiptNo} issued.`
                        : `${msAction} processed.`
                    );
                    setMsPayConfirmed(false);
                    await loadAll();
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Action rejected', true);
                  }
                }}
                className="lg:col-span-4 rounded-xl bg-[#121715] border border-[#222B27] p-5 space-y-3 h-fit"
              >
                <h3 className="text-base font-semibold">Membership Lifecycle Action</h3>
                <select
                  value={msMemberId}
                  onChange={(e) => setMsMemberId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                >
                  {data.members.map((m) => (
                    <option key={m.memberId} value={m.memberId}>
                      {m.fullName} ({m.memberId}) — {m.status}
                    </option>
                  ))}
                </select>
                <select
                  value={msAction}
                  onChange={(e) =>
                    setMsAction(
                      e.target.value as 'Renewed' | 'Activated' | 'Extended' | 'Frozen' | 'Resumed' | 'Cancelled'
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                >
                  <option value="Renewed">Renew Membership (Payment Required)</option>
                  <option value="Activated">Activate Pending (Payment Required)</option>
                  <option value="Extended">Extend Expiry Days</option>
                  <option value="Frozen">Pause / Freeze Membership</option>
                  <option value="Resumed">Resume Frozen Membership</option>
                  <option value="Cancelled">Cancel Membership</option>
                </select>

                {(msAction === 'Renewed' || msAction === 'Activated') && (
                  <>
                    <select
                      value={msPlanId}
                      onChange={(e) => {
                        const pl = data.plans.find((p) => p.id === e.target.value);
                        setMsPlanId(e.target.value);
                        if (pl) setMsAmountPaid(pl.price);
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                    >
                      {data.plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({currency}
                          {p.price})
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={msPayMethod}
                        onChange={(e) => setMsPayMethod(e.target.value as PaymentMethod)}
                        className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-xs"
                      >
                        <option value="Cash">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Online Payment Gateway">Online Gateway</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={msAmountPaid}
                        onChange={(e) => setMsAmountPaid(Number(e.target.value))}
                        className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                      />
                    </div>
                    <label className="flex items-start gap-2 text-xs text-[#39FF14]">
                      <input
                        type="checkbox"
                        checked={msPayConfirmed}
                        onChange={(e) => setMsPayConfirmed(e.target.checked)}
                        className="accent-[#39FF14] mt-0.5"
                      />
                      <span>Confirm payment authorization & verification before renewing</span>
                    </label>
                  </>
                )}

                {(msAction === 'Extended' || msAction === 'Frozen') && (
                  <input
                    type="number"
                    min={1}
                    value={msDays}
                    onChange={(e) => setMsDays(Number(e.target.value))}
                    placeholder="Days"
                    className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                  />
                )}

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#39FF14] text-[#080B0A] text-sm font-semibold"
                >
                  Execute {msAction}
                </button>
              </form>

              <div className="lg:col-span-8 rounded-xl bg-[#121715] border border-[#222B27] p-5 overflow-x-auto">
                <h3 className="text-base font-semibold mb-4">Membership Audit History</h3>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#222B27] text-[#A1ABA6]">
                      <th className="py-2 pr-4">Date</th>
                      <th className="py-2 pr-4">Member</th>
                      <th className="py-2 pr-4">Action</th>
                      <th className="py-2 pr-4">Plan</th>
                      <th className="py-2 pr-4">New Expiry</th>
                      <th className="py-2">By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.membershipHistory.map((h) => (
                      <tr key={h.id} className="border-b border-[#1D2522]/60">
                        <td className="py-2.5 pr-4 font-mono-num">{h.createdAt}</td>
                        <td className="py-2.5 pr-4 font-medium">
                          {h.memberName} <span className="text-[#A1ABA6]">({h.memberId})</span>
                        </td>
                        <td className="py-2.5 pr-4 text-[#39FF14] font-medium">{h.action}</td>
                        <td className="py-2.5 pr-4">{h.planName}</td>
                        <td className="py-2.5 pr-4 font-mono-num">{h.newExpiry}</td>
                        <td className="py-2.5 text-[#A1ABA6]">{h.performedBy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= 5. ATTENDANCE MANAGEMENT ================= */}
          {section === 'attendance' && (
            <div className="rounded-xl bg-[#121715] border border-[#222B27] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiFetch('/api/attendance/checkin', {
                      method: 'POST',
                      body: JSON.stringify({ memberId: attMemberId, date: attDateFilter }),
                    });
                    notify('Check-in recorded.');
                    await loadAll();
                  }}
                  className="flex flex-wrap items-center gap-3"
                >
                  <select
                    value={attMemberId}
                    onChange={(e) => setAttMemberId(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                  >
                    {data.members.map((m) => (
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

                <input
                  type="date"
                  value={attDateFilter}
                  onChange={(e) => setAttDateFilter(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-xs font-mono-num"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#222B27] text-[#A1ABA6]">
                      <th className="py-2 pr-4">Date</th>
                      <th className="py-2 pr-4">Member</th>
                      <th className="py-2 pr-4">Check In</th>
                      <th className="py-2 pr-4">Check Out</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.attendance
                      .filter((a) => !attDateFilter || a.date === attDateFilter)
                      .map((a) => (
                        <tr key={a.id} className="border-b border-[#1D2522]/60">
                          <td className="py-2.5 pr-4 font-mono-num">{a.date}</td>
                          <td className="py-2.5 pr-4 font-medium">
                            {a.memberName} <span className="text-[#A1ABA6]">({a.memberId})</span>
                          </td>
                          <td className="py-2.5 pr-4 font-mono-num text-[#39FF14]">{a.checkInTime}</td>
                          <td className="py-2.5 pr-4 font-mono-num">{a.checkOutTime || '-'}</td>
                          <td className="py-2.5 pr-4">{a.status}</td>
                          <td className="py-2.5 text-right">
                            {a.status === 'Present' && (
                              <button
                                onClick={async () => {
                                  await apiFetch(`/api/attendance/${a.id}/checkout`, { method: 'POST' });
                                  await loadAll();
                                }}
                                className="text-[#39FF14] hover:underline font-medium"
                              >
                                Mark Check-Out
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

          {/* ================= 6. FEE & PAYMENT MANAGEMENT ================= */}
          {section === 'payments' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await apiFetch<{ payment: PaymentRecord }>('/api/payments', {
                    method: 'POST',
                    body: JSON.stringify({
                      memberId: payMemberId,
                      planId: payPlanId,
                      amountDue: Number(payAmountDue),
                      discountAmount: Number(payDiscount),
                      amountPaid: Number(payAmountPaid),
                      paymentMethod: payMethod,
                      paymentType: payType,
                      status: payStatus,
                      transactionRef: payRef,
                    }),
                  });
                  notify(`Payment recorded (${res.payment.receiptNo}).`);
                  setReceiptPayment(res.payment);
                  setPayRef('');
                  await loadAll();
                }}
                className="lg:col-span-4 rounded-xl bg-[#121715] border border-[#222B27] p-5 space-y-3 h-fit"
              >
                <h3 className="text-base font-semibold">Record Fee / Payment</h3>
                <select
                  value={payMemberId}
                  onChange={(e) => setPayMemberId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                >
                  {data.members.map((m) => (
                    <option key={m.memberId} value={m.memberId}>
                      {m.fullName} ({m.memberId})
                    </option>
                  ))}
                </select>
                <select
                  value={payPlanId}
                  onChange={(e) => {
                    const pl = data.plans.find((p) => p.id === e.target.value);
                    setPayPlanId(e.target.value);
                    if (pl) {
                      setPayAmountDue(pl.price);
                      setPayAmountPaid(Math.max(0, pl.price - payDiscount));
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                >
                  {data.plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({currency}
                      {p.price})
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <label className="text-[#A1ABA6] block mb-1">Due</label>
                    <input
                      type="number"
                      value={payAmountDue}
                      onChange={(e) => setPayAmountDue(Number(e.target.value))}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[#A1ABA6] block mb-1">Discount</label>
                    <input
                      type="number"
                      value={payDiscount}
                      onChange={(e) => setPayDiscount(Number(e.target.value))}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[#A1ABA6] block mb-1">Paid</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={payAmountPaid}
                      onChange={(e) => setPayAmountPaid(Number(e.target.value))}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-xs"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Online Payment Gateway">Online Payment Gateway</option>
                  </select>
                  <select
                    value={payType}
                    onChange={(e) => setPayType(e.target.value as 'Full' | 'Partial')}
                    className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-xs"
                  >
                    <option value="Full">Full Payment</option>
                    <option value="Partial">Partial Payment</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={payStatus}
                    onChange={(e) => setPayStatus(e.target.value as 'Verified' | 'Pending')}
                    className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-xs"
                  >
                    <option value="Verified">Verified</option>
                    <option value="Pending">Pending Verification</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Ref / UTR No."
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-[#080B0A] border border-[#222B27] text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#39FF14] text-[#080B0A] text-sm font-semibold"
                >
                  Generate Receipt & Save
                </button>
              </form>

              <div className="lg:col-span-8 rounded-xl bg-[#121715] border border-[#222B27] p-5 overflow-x-auto">
                <h3 className="text-base font-semibold mb-4">Fee Ledger & Verification</h3>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#222B27] text-[#A1ABA6]">
                      <th className="py-2 pr-3">Receipt</th>
                      <th className="py-2 pr-3">Member</th>
                      <th className="py-2 pr-3">Method</th>
                      <th className="py-2 pr-3 text-right">Paid</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.payments.map((p) => (
                      <tr key={p.id} className="border-b border-[#1D2522]/60">
                        <td className="py-2.5 pr-3 font-mono-num font-semibold">{p.receiptNo}</td>
                        <td className="py-2.5 pr-3">
                          <div>{p.memberName}</div>
                          <div className="text-[#A1ABA6]">{p.planName} · {p.date}</div>
                        </td>
                        <td className="py-2.5 pr-3">{p.paymentMethod}</td>
                        <td className="py-2.5 pr-3 text-right font-mono-num text-[#39FF14]">
                          {currency}
                          {p.amountPaid}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={
                              p.status === 'Verified'
                                ? 'text-[#39FF14]'
                                : p.status === 'Pending'
                                ? 'text-amber-300'
                                : 'text-red-400'
                            }
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-right space-x-2 whitespace-nowrap">
                          <button
                            onClick={() => setReceiptPayment(p)}
                            className="text-[#39FF14] hover:underline"
                          >
                            <FileText className="w-3.5 h-3.5 inline mr-0.5" />
                            Receipt
                          </button>
                          {p.status === 'Pending' && (
                            <button
                              onClick={async () => {
                                await apiFetch(`/api/payments/${p.id}/verify`, { method: 'PATCH' });
                                notify(`Payment ${p.receiptNo} verified.`);
                                await loadAll();
                              }}
                              className="text-amber-300 hover:underline"
                            >
                              Verify
                            </button>
                          )}
                          {p.status !== 'Refunded' && (
                            <button
                              onClick={async () => {
                                if (!window.confirm(`Issue refund for ${p.receiptNo}?`)) return;
                                await apiFetch(`/api/payments/${p.id}/refund`, { method: 'POST' });
                                notify(`Refund recorded for ${p.receiptNo}.`);
                                await loadAll();
                              }}
                              className="text-red-400 hover:underline"
                            >
                              Refund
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

          {/* ================= 7–16: OPS SECTIONS ================= */}
          {['trainers', 'workouts', 'diets', 'enquiries', 'finance', 'reports', 'notifications', 'website', 'users', 'settings'].includes(
            section
          ) && (
            <AdminOpsSections
              section={section}
              user={user}
              siteSettings={data.siteSettings}
              summary={summary}
              trainers={data.trainers}
              members={data.members}
              payments={data.payments}
              attendance={data.attendance}
              workouts={data.workouts}
              diets={data.diets}
              enquiries={data.enquiries}
              transactions={data.transactions}
              notifications={data.notifications}
              users={data.users}
              onRefresh={loadAll}
              onStatusMessage={notify}
            />
          )}
        </main>
      </div>

      <MemberIdCardModal
        member={idCardMember}
        siteSettings={data.siteSettings}
        onClose={() => setIdCardMember(null)}
      />
      <PaymentReceiptModal
        payment={receiptPayment}
        siteSettings={data.siteSettings}
        onClose={() => setReceiptPayment(null)}
      />
    </div>
  );

  async function onRefreshOrReload() {
    await loadAll();
  }
};
