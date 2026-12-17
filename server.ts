import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  createAuthMiddleware,
  requireRoles,
  sanitizeUser,
  SUPER_ADMIN_EMAIL,
  type AuthenticatedRequest,
  type StoredUser,
} from './server/auth';
import { computeMemberStatus, getDb, persistDb } from './server/store';
import type {
  DashboardSummary,
  MemberRecord,
  MembershipHistoryEntry,
  PaymentMethod,
  PaymentRecord,
  PaymentType,
  UserRole,
} from './src/types';

dotenv.config();

const PORT = 3000;
const app = express();
app.use(express.json({ limit: '2mb' }));

function cleanStr(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isSafePhotoUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/src/assets/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(url) && url.length <= 650000) {
    return true;
  }
  return false;
}

function addDaysIso(startIso: string, days: number): string {
  const base = startIso ? new Date(startIso) : new Date();
  if (Number.isNaN(base.getTime())) return new Date().toISOString().slice(0, 10);
  base.setDate(base.getDate() + days);
  return base.toISOString().slice(0, 10);
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function nowTimeHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

async function resolveUserFromFirebaseToken(decoded: {
  uid: string;
  email?: string;
  name?: string;
  firebase?: { sign_in_provider?: string };
}): Promise<StoredUser> {
  const db = await getDb();
  const email = (decoded.email || '').trim().toLowerCase();
  const uid = decoded.uid;
  const isOwnerEmail = email === SUPER_ADMIN_EMAIL;
  const signInProvider = decoded.firebase?.sign_in_provider || '';

  // Match existing user by uid first, then by email (preserving without duplicating)
  let user = db.users.find((u) => u.uid === uid || u.email.toLowerCase() === email);
  let dirty = false;

  if (user) {
    if (!user.uid || user.uid !== uid) {
      user.uid = uid;
      dirty = true;
    }
    if (isOwnerEmail && user.role !== 'SUPER_ADMIN') {
      user.role = 'SUPER_ADMIN';
      user.isActive = true;
      dirty = true;
    }
    user.lastLoginAt = new Date().toISOString();
    if (dirty) {
      await persistDb(db);
    }
    return user;
  }

  const today = todayIso();
  const displayName = cleanStr(decoded.name, 120) || (isOwnerEmail ? 'Gym Owner' : email.split('@')[0] || 'Member');
  const linkedMember = db.members.find((m) => m.email.toLowerCase() === email);

  user = {
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    uid,
    fullName: displayName,
    email,
    phone: linkedMember?.phone || '',
    role: isOwnerEmail ? 'SUPER_ADMIN' : 'MEMBER',
    isActive: true,
    mustChangePassword: isOwnerEmail && signInProvider === 'password',
    linkedMemberId: linkedMember?.memberId,
    createdAt: today,
    lastLoginAt: new Date().toISOString(),
  };

  db.users.push(user);
  await persistDb(db);
  return user;
}

const requireAuth = createAuthMiddleware(resolveUserFromFirebaseToken);

// ================= PUBLIC ENDPOINTS =================
app.get('/api/public/bootstrap', async (_req, res) => {
  const db = await getDb();
  res.json({
    siteSettings: db.siteSettings,
    plans: db.plans.filter((p) => p.isActive),
    trainers: db.trainers.filter((t) => t.isActive),
  });
});

app.post('/api/public/enquiries', async (req, res) => {
  const name = cleanStr(req.body?.name, 120);
  const phone = cleanStr(req.body?.phone, 40);
  const email = cleanStr(req.body?.email, 160).toLowerCase();
  const interestedPlan = cleanStr(req.body?.interestedPlan, 100) || 'General Membership';
  const message = cleanStr(req.body?.message, 1200);

  if (!name || !phone || !isValidEmail(email) || !message) {
    res.status(400).json({ error: 'Please provide your name, phone, valid email, and message.' });
    return;
  }

  const db = await getDb();
  const enquiry = {
    id: `enq-${crypto.randomUUID().slice(0, 8)}`,
    name,
    phone,
    email,
    interestedPlan,
    message,
    status: 'New' as const,
    notes: '',
    createdAt: todayIso(),
  };
  db.enquiries.unshift(enquiry);
  db.notifications.unshift({
    id: `notif-${crypto.randomUUID().slice(0, 8)}`,
    title: 'New Website Enquiry',
    message: `${name} enquired about ${interestedPlan}.`,
    type: 'Enquiry',
    severity: 'info',
    isRead: false,
    createdAt: todayIso(),
  });
  await persistDb(db);
  res.status(201).json({ enquiry });
});

// ================= AUTHENTICATION ENDPOINTS (FIREBASE AUTH BACKED) =================
app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: sanitizeUser(req.authUser!) });
});

app.post('/api/auth/sync', requireAuth, async (req: AuthenticatedRequest, res) => {
  const db = await getDb();
  const user = db.users.find((u) => u.id === req.authUser!.id);
  if (!user) {
    res.status(404).json({ error: 'User profile not found.' });
    return;
  }

  const fullName = cleanStr(req.body?.fullName, 120);
  const phone = cleanStr(req.body?.phone, 40);
  const planId = cleanStr(req.body?.planId, 80);

  if (fullName && user.fullName !== fullName) {
    user.fullName = fullName;
  }
  if (phone && !user.phone) {
    user.phone = phone;
  }

  // For MEMBER self-registration (Email or Google), create pending member record if missing
  if (user.role === 'MEMBER' && !user.linkedMemberId) {
    let existingMember = db.members.find((m) => m.email.toLowerCase() === user.email.toLowerCase());
    if (!existingMember) {
      db.counters.memberSeq += 1;
      const memberCode = `VTX-${new Date().getFullYear()}-${String(db.counters.memberSeq).padStart(4, '0')}`;
      const chosenPlan = db.plans.find((p) => p.id === planId) || db.plans[0];
      const today = todayIso();
      existingMember = {
        id: `mem-${crypto.randomUUID().slice(0, 8)}`,
        memberId: memberCode,
        fullName: user.fullName,
        photoUrl: '',
        dob: '',
        gender: 'Other',
        phone: phone || user.phone || '',
        email: user.email,
        address: '',
        emergencyContact: '',
        joiningDate: today,
        planId: chosenPlan ? chosenPlan.id : '',
        planName: chosenPlan ? chosenPlan.name : 'Pending Selection',
        startDate: today,
        expiryDate: today,
        status: 'Pending',
        frozenDays: 0,
        assignedTrainerId: '',
        assignedTrainerName: 'Unassigned',
        medicalNotes: '',
        createdAt: today,
      };
      db.members.unshift(existingMember);
      db.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        title: 'New Member Registration',
        message: `${user.fullName} (${memberCode}) registered via the Member Portal (Pending activation).`,
        type: 'System',
        severity: 'info',
        isRead: false,
        createdAt: today,
      });
    }
    if (existingMember) {
      user.linkedMemberId = existingMember.memberId;
    }
  }

  await persistDb(db);
  res.json({ user: sanitizeUser(user) });
});

app.post('/api/auth/password-changed', requireAuth, async (req: AuthenticatedRequest, res) => {
  const db = await getDb();
  const user = db.users.find((u) => u.id === req.authUser!.id);
  if (!user) {
    res.status(404).json({ error: 'User profile not found.' });
    return;
  }
  user.mustChangePassword = false;
  await persistDb(db);
  res.json({ success: true, user: sanitizeUser(user) });
});

// ================= PORTAL DATA BOOTSTRAP =================
app.get('/api/portal/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  if (user.mustChangePassword) {
    res.status(403).json({
      error: 'Initial password change required before accessing the control centre.',
      mustChangePassword: true,
    });
    return;
  }

  const db = await getDb();
  const today = todayIso();
  const warnDays = db.siteSettings.expiryWarningDaysPrimary || 7;

  // Recompute member statuses cleanly
  db.members = db.members.map((m) => ({
    ...m,
    status: computeMemberStatus(m, warnDays),
  }));

  if (user.role === 'MEMBER') {
    const member =
      db.members.find((m) => m.memberId === user.linkedMemberId || m.email.toLowerCase() === user.email.toLowerCase()) ||
      null;
    const mId = member?.memberId || '';
    res.json({
      role: user.role,
      siteSettings: db.siteSettings,
      plans: db.plans.filter((p) => p.isActive),
      trainers: db.trainers.filter((t) => t.isActive),
      memberProfile: member,
      payments: db.payments.filter((p) => p.memberId === mId),
      attendance: db.attendance.filter((a) => a.memberId === mId),
      workouts: db.workouts.filter((w) => w.assignedMemberId === mId || w.assignedMemberId === 'ALL'),
      diets: db.diets.filter((d) => d.assignedMemberId === mId || d.assignedMemberId === 'ALL'),
      membershipHistory: db.membershipHistory.filter((h) => h.memberId === mId),
      notifications: db.notifications.slice(0, 10),
    });
    return;
  }

  if (user.role === 'TRAINER') {
    const trainer =
      db.trainers.find((t) => t.id === user.linkedTrainerId || t.email.toLowerCase() === user.email.toLowerCase()) ||
      null;
    const assignedMembers = trainer
      ? db.members.filter((m) => m.assignedTrainerId === trainer.id)
      : db.members;
    const assignedIds = new Set(assignedMembers.map((m) => m.memberId));

    res.json({
      role: user.role,
      siteSettings: db.siteSettings,
      trainerProfile: trainer,
      members: assignedMembers,
      allMembers: db.members.map((m) => ({ memberId: m.memberId, fullName: m.fullName, status: m.status })),
      attendance: db.attendance.filter((a) => assignedIds.has(a.memberId) || a.date === today),
      workouts: db.workouts,
      diets: db.diets,
      notifications: db.notifications.slice(0, 15),
    });
    return;
  }

  // SUPER_ADMIN or ADMIN
  res.json({
    role: user.role,
    siteSettings: db.siteSettings,
    plans: db.plans,
    trainers: db.trainers,
    members: db.members,
    membershipHistory: db.membershipHistory,
    payments: db.payments,
    attendance: db.attendance,
    workouts: db.workouts,
    diets: db.diets,
    enquiries: db.enquiries,
    transactions: db.transactions,
    notifications: db.notifications,
    users: user.role === 'SUPER_ADMIN' ? db.users.map(sanitizeUser) : [],
  });
});

app.get('/api/dashboard/summary', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (_req, res) => {
  const db = await getDb();
  const today = todayIso();
  const monthPrefix = today.slice(0, 7);
  const warnDays = db.siteSettings.expiryWarningDaysPrimary || 7;

  db.members = db.members.map((m) => ({
    ...m,
    status: computeMemberStatus(m, warnDays),
  }));

  const activeMembers = db.members.filter((m) => m.status === 'Active' || m.status === 'Expiring Soon').length;
  const expiringSoonMembers = db.members.filter((m) => m.status === 'Expiring Soon').length;
  const expiredMembers = db.members.filter((m) => m.status === 'Expired').length;
  const newRegistrationsThisMonth = db.members.filter((m) => m.joiningDate.startsWith(monthPrefix)).length;
  const todayAttendance = db.attendance.filter((a) => a.date === today).length;
  const pendingPayments = db.payments.filter((p) => p.status === 'Pending');
  const pendingPaymentsAmount = pendingPayments.reduce(
    (sum, p) => sum + Math.max(0, p.amountDue - p.discountAmount - p.amountPaid),
    0
  );

  const monthlyRevenue = db.transactions
    .filter((t) => t.type === 'Income' && t.date.startsWith(monthPrefix))
    .reduce((sum, t) => sum + t.amount, 0);
  const totalRevenue = db.transactions
    .filter((t) => t.type === 'Income')
    .reduce((sum, t) => sum + t.amount, 0);
  const monthlyExpenses = db.transactions
    .filter((t) => t.type === 'Expense' && t.date.startsWith(monthPrefix))
    .reduce((sum, t) => sum + t.amount, 0);
  const netProfit = monthlyRevenue - monthlyExpenses;

  // Build 6-month revenue vs expense series
  const months: string[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  const monthlySeries = months.map((mKey) => {
    const rev = db.transactions
      .filter((t) => t.type === 'Income' && t.date.startsWith(mKey))
      .reduce((s, t) => s + t.amount, 0);
    const exp = db.transactions
      .filter((t) => t.type === 'Expense' && t.date.startsWith(mKey))
      .reduce((s, t) => s + t.amount, 0);
    return { month: mKey, revenue: rev, expense: exp };
  });

  const planCounts: Record<string, number> = {};
  for (const m of db.members) {
    const label = m.planName || 'Unassigned';
    planCounts[label] = (planCounts[label] || 0) + 1;
  }

  const summary: DashboardSummary = {
    totalMembers: db.members.length,
    activeMembers,
    expiringSoonMembers,
    expiredMembers,
    newRegistrationsThisMonth,
    todayAttendance,
    pendingPaymentsCount: pendingPayments.length,
    pendingPaymentsAmount,
    monthlyRevenue,
    totalRevenue,
    monthlyExpenses,
    netProfit,
    renewalDueCount: expiringSoonMembers + expiredMembers,
    monthlySeries,
    planBreakdown: Object.entries(planCounts).map(([planName, count]) => ({ planName, count })),
  };

  res.json(summary);
});

// ================= MEMBER MANAGEMENT =================
app.post('/api/members', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res) => {
  const fullName = cleanStr(req.body?.fullName, 120);
  const phone = cleanStr(req.body?.phone, 40);
  const email = cleanStr(req.body?.email, 160).toLowerCase();
  const photoUrl = typeof req.body?.photoUrl === 'string' ? req.body.photoUrl : '';

  if (!fullName || !phone || !isValidEmail(email)) {
    res.status(400).json({ error: 'Full name, mobile number, and valid email are required.' });
    return;
  }
  if (!isSafePhotoUrl(photoUrl)) {
    res.status(400).json({ error: 'Invalid profile image format or image exceeds 500 KB limit.' });
    return;
  }

  const db = await getDb();
  db.counters.memberSeq += 1;
  const memberId = `VTX-${new Date().getFullYear()}-${String(db.counters.memberSeq).padStart(4, '0')}`;

  const plan = db.plans.find((p) => p.id === req.body?.planId);
  const trainer = db.trainers.find((t) => t.id === req.body?.assignedTrainerId);
  const today = todayIso();
  const joiningDate = cleanStr(req.body?.joiningDate, 20) || today;
  const startDate = cleanStr(req.body?.startDate, 20) || joiningDate;
  const customDays = Number(req.body?.customDurationDays) || (plan ? plan.durationDays : 30);
  const expiryDate = cleanStr(req.body?.expiryDate, 20) || addDaysIso(startDate, customDays);
  const initialPaymentVerified = Boolean(req.body?.paymentConfirmed);

  const rawStatus = initialPaymentVerified ? 'Active' : 'Pending';
  const member: MemberRecord = {
    id: `mem-${crypto.randomUUID().slice(0, 8)}`,
    memberId,
    fullName,
    photoUrl,
    dob: cleanStr(req.body?.dob, 20),
    gender: req.body?.gender === 'Female' || req.body?.gender === 'Other' ? req.body.gender : 'Male',
    phone,
    email,
    address: cleanStr(req.body?.address, 300),
    emergencyContact: cleanStr(req.body?.emergencyContact, 160),
    joiningDate,
    planId: plan ? plan.id : '',
    planName: plan ? plan.name : 'Custom',
    startDate,
    expiryDate,
    status: computeMemberStatus({ status: rawStatus, expiryDate }, db.siteSettings.expiryWarningDaysPrimary),
    frozenDays: 0,
    assignedTrainerId: trainer ? trainer.id : '',
    assignedTrainerName: trainer ? trainer.name : 'Unassigned',
    medicalNotes: cleanStr(req.body?.medicalNotes, 600),
    createdAt: today,
  };

  db.members.unshift(member);

  // If payment was confirmed on registration, record verified receipt & income transaction
  if (initialPaymentVerified && plan) {
    db.counters.receiptSeq += 1;
    const receiptNo = `RCP-${new Date().getFullYear()}-${String(db.counters.receiptSeq).padStart(4, '0')}`;
    const discountAmount = Math.max(0, Number(req.body?.discountAmount) || 0);
    const amountPaid = Math.max(0, Number(req.body?.amountPaid) || Math.max(0, plan.price - discountAmount));
    const paymentMethod: PaymentMethod = req.body?.paymentMethod || 'Cash';
    const paymentType: PaymentType = amountPaid >= plan.price - discountAmount ? 'Full' : 'Partial';
    const payment: PaymentRecord = {
      id: `pay-${crypto.randomUUID().slice(0, 8)}`,
      receiptNo,
      memberId: member.memberId,
      memberName: member.fullName,
      planId: plan.id,
      planName: plan.name,
      amountDue: plan.price,
      amountPaid,
      discountAmount,
      paymentMethod,
      paymentType,
      status: 'Verified',
      transactionRef: cleanStr(req.body?.transactionRef, 80) || `REG-${receiptNo}`,
      notes: 'Initial membership fee',
      date: today,
      verifiedBy: req.authUser!.fullName,
    };
    db.payments.unshift(payment);
    db.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      type: 'Income',
      category: 'Membership Fee',
      description: `${member.fullName} — ${plan.name} (${receiptNo})`,
      amount: amountPaid,
      date: today,
      referenceId: payment.id,
      recordedBy: req.authUser!.fullName,
    });
    db.membershipHistory.unshift({
      id: `mh-${crypto.randomUUID().slice(0, 8)}`,
      memberId: member.memberId,
      memberName: member.fullName,
      action: 'Activated',
      planName: plan.name,
      previousExpiry: '-',
      newExpiry: expiryDate,
      paymentReceiptNo: receiptNo,
      performedBy: req.authUser!.fullName,
      notes: 'Activated on registration with verified payment',
      createdAt: today,
    });
  }

  await persistDb(db);
  res.status(201).json({ member });
});

app.put('/api/members/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const db = await getDb();
  const member = db.members.find((m) => m.id === req.params.id || m.memberId === req.params.id);
  if (!member) {
    res.status(404).json({ error: 'Member not found.' });
    return;
  }

  const isStaff = req.authUser!.role === 'SUPER_ADMIN' || req.authUser!.role === 'ADMIN';
  const isSelf =
    req.authUser!.role === 'MEMBER' &&
    (member.memberId === req.authUser!.linkedMemberId ||
      member.email.toLowerCase() === req.authUser!.email.toLowerCase());

  if (!isStaff && !isSelf) {
    res.status(403).json({ error: 'Not authorized to modify this member profile.' });
    return;
  }

  if (typeof req.body?.photoUrl === 'string') {
    if (!isSafePhotoUrl(req.body.photoUrl)) {
      res.status(400).json({ error: 'Invalid photo format or size exceeds 500 KB.' });
      return;
    }
    member.photoUrl = req.body.photoUrl;
  }

  if (typeof req.body?.phone === 'string') {
    member.phone = cleanStr(req.body.phone, 40);
    const linkedUser = db.users.find(
      (u) => u.linkedMemberId === member.memberId || u.email.toLowerCase() === member.email.toLowerCase()
    );
    if (linkedUser) {
      linkedUser.phone = member.phone;
    }
  }
  if (typeof req.body?.address === 'string') member.address = cleanStr(req.body.address, 300);
  if (typeof req.body?.emergencyContact === 'string') {
    member.emergencyContact = cleanStr(req.body.emergencyContact, 160);
  }

  if (isStaff) {
    if (req.body?.fullName) member.fullName = cleanStr(req.body.fullName, 120);
    if (req.body?.email && isValidEmail(req.body.email)) member.email = cleanStr(req.body.email, 160).toLowerCase();
    if (typeof req.body?.dob === 'string') member.dob = cleanStr(req.body.dob, 20);
    if (req.body?.gender === 'Male' || req.body?.gender === 'Female' || req.body?.gender === 'Other') {
      member.gender = req.body.gender;
    }
    if (typeof req.body?.medicalNotes === 'string') member.medicalNotes = cleanStr(req.body.medicalNotes, 600);
    if (req.body?.assignedTrainerId !== undefined) {
      const tr = db.trainers.find((t) => t.id === req.body.assignedTrainerId);
      member.assignedTrainerId = tr ? tr.id : '';
      member.assignedTrainerName = tr ? tr.name : 'Unassigned';
    }
    if (req.body?.planId) {
      const pl = db.plans.find((p) => p.id === req.body.planId);
      if (pl) {
        member.planId = pl.id;
        member.planName = pl.name;
      }
    }
    if (req.body?.startDate) member.startDate = cleanStr(req.body.startDate, 20);
    if (req.body?.expiryDate) member.expiryDate = cleanStr(req.body.expiryDate, 20);
    if (req.body?.status) {
      member.status = computeMemberStatus(
        { status: req.body.status, expiryDate: member.expiryDate },
        db.siteSettings.expiryWarningDaysPrimary
      );
    }
  }

  await persistDb(db);
  res.json({ member });
});

app.delete('/api/members/:id', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (req, res) => {
  const db = await getDb();
  const idx = db.members.findIndex((m) => m.id === req.params.id || m.memberId === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Member not found.' });
    return;
  }
  db.members.splice(idx, 1);
  await persistDb(db);
  res.json({ success: true });
});

// ================= MEMBERSHIP LIFECYCLE ENGINE =================
app.post('/api/memberships/action', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res) => {
  const memberId = cleanStr(req.body?.memberId, 60);
  const action = cleanStr(req.body?.action, 40) as MembershipHistoryEntry['action'];
  const db = await getDb();
  const member = db.members.find((m) => m.memberId === memberId || m.id === memberId);

  if (!member) {
    res.status(404).json({ error: 'Member not found.' });
    return;
  }

  const prevExpiry = member.expiryDate;
  const today = todayIso();
  let receiptNo = '';

  if (action === 'Activated' || action === 'Renewed' || action === 'Plan Changed') {
    if (!req.body?.paymentConfirmed) {
      res.status(400).json({
        error: 'Authorization and payment confirmation are strictly required to activate or renew a membership.',
      });
      return;
    }

    const plan = db.plans.find((p) => p.id === req.body?.planId) || db.plans.find((p) => p.id === member.planId);
    if (!plan) {
      res.status(400).json({ error: 'Select a valid membership plan.' });
      return;
    }

    const durationDays = Math.max(1, Number(req.body?.customDurationDays) || plan.durationDays);
    const baseStart =
      action === 'Renewed' && member.expiryDate > today ? member.expiryDate : today;
    const newExpiry = addDaysIso(baseStart, durationDays);

    db.counters.receiptSeq += 1;
    receiptNo = `RCP-${new Date().getFullYear()}-${String(db.counters.receiptSeq).padStart(4, '0')}`;
    const discountAmount = Math.max(0, Number(req.body?.discountAmount) || 0);
    const amountPaid = Math.max(1, Number(req.body?.amountPaid) || Math.max(1, plan.price - discountAmount));
    const paymentMethod: PaymentMethod = req.body?.paymentMethod || 'Cash';
    const paymentType: PaymentType = amountPaid >= plan.price - discountAmount ? 'Full' : 'Partial';

    const payment: PaymentRecord = {
      id: `pay-${crypto.randomUUID().slice(0, 8)}`,
      receiptNo,
      memberId: member.memberId,
      memberName: member.fullName,
      planId: plan.id,
      planName: plan.name,
      amountDue: plan.price,
      amountPaid,
      discountAmount,
      paymentMethod,
      paymentType,
      status: 'Verified',
      transactionRef: cleanStr(req.body?.transactionRef, 80) || `REN-${receiptNo}`,
      notes: cleanStr(req.body?.notes, 200) || `${action} membership`,
      date: today,
      verifiedBy: req.authUser!.fullName,
    };
    db.payments.unshift(payment);
    db.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      type: 'Income',
      category: 'Membership Fee',
      description: `${member.fullName} — ${plan.name} (${receiptNo})`,
      amount: amountPaid,
      date: today,
      referenceId: payment.id,
      recordedBy: req.authUser!.fullName,
    });

    member.planId = plan.id;
    member.planName = plan.name;
    if (action === 'Activated') member.startDate = today;
    member.expiryDate = newExpiry;
    member.status = computeMemberStatus(
      { status: 'Active', expiryDate: newExpiry },
      db.siteSettings.expiryWarningDaysPrimary
    );
  } else if (action === 'Extended') {
    const extraDays = Math.max(1, Number(req.body?.extraDays) || 7);
    member.expiryDate = addDaysIso(member.expiryDate || today, extraDays);
    member.status = computeMemberStatus(
      { status: 'Active', expiryDate: member.expiryDate },
      db.siteSettings.expiryWarningDaysPrimary
    );
  } else if (action === 'Frozen') {
    const freezeDays = Math.max(1, Number(req.body?.freezeDays) || 14);
    member.frozenDays += freezeDays;
    member.status = 'Suspended';
  } else if (action === 'Resumed') {
    member.expiryDate = addDaysIso(member.expiryDate || today, Math.max(0, Number(req.body?.creditDays) || member.frozenDays));
    member.frozenDays = 0;
    member.status = computeMemberStatus(
      { status: 'Active', expiryDate: member.expiryDate },
      db.siteSettings.expiryWarningDaysPrimary
    );
  } else if (action === 'Cancelled') {
    member.status = 'Cancelled';
  } else {
    res.status(400).json({ error: 'Unsupported membership action.' });
    return;
  }

  db.membershipHistory.unshift({
    id: `mh-${crypto.randomUUID().slice(0, 8)}`,
    memberId: member.memberId,
    memberName: member.fullName,
    action,
    planName: member.planName,
    previousExpiry: prevExpiry,
    newExpiry: member.expiryDate,
    paymentReceiptNo: receiptNo || undefined,
    performedBy: req.authUser!.fullName,
    notes: cleanStr(req.body?.notes, 300) || `${action} processed`,
    createdAt: today,
  });

  await persistDb(db);
  res.json({ member, receiptNo });
});

// ================= PLANS CRUD =================
app.post('/api/plans', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (req, res) => {
  const name = cleanStr(req.body?.name, 80);
  const durationLabel = cleanStr(req.body?.durationLabel, 40) || '1 Month';
  const durationDays = Math.max(1, Number(req.body?.durationDays) || 30);
  const price = Math.max(0, Number(req.body?.price) || 0);
  if (!name || price <= 0) {
    res.status(400).json({ error: 'Plan name and positive price are required.' });
    return;
  }
  const db = await getDb();
  const plan = {
    id: `plan-${crypto.randomUUID().slice(0, 8)}`,
    name,
    durationLabel,
    durationDays,
    isCustomDuration: Boolean(req.body?.isCustomDuration),
    price,
    discountPercent: Math.min(90, Math.max(0, Number(req.body?.discountPercent) || 0)),
    isPopular: Boolean(req.body?.isPopular),
    isActive: req.body?.isActive !== false,
    description: cleanStr(req.body?.description, 300),
    benefits: Array.isArray(req.body?.benefits) ? req.body.benefits.map((b: unknown) => cleanStr(b, 120)).filter(Boolean) : [],
    facilities: Array.isArray(req.body?.facilities) ? req.body.facilities.map((f: unknown) => cleanStr(f, 80)).filter(Boolean) : [],
  };
  db.plans.push(plan);
  await persistDb(db);
  res.status(201).json({ plan });
});

app.put('/api/plans/:id', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (req, res) => {
  const db = await getDb();
  const plan = db.plans.find((p) => p.id === req.params.id);
  if (!plan) {
    res.status(404).json({ error: 'Plan not found.' });
    return;
  }
  if (req.body?.name) plan.name = cleanStr(req.body.name, 80);
  if (req.body?.durationLabel) plan.durationLabel = cleanStr(req.body.durationLabel, 40);
  if (req.body?.durationDays) plan.durationDays = Math.max(1, Number(req.body.durationDays));
  if (req.body?.price !== undefined) plan.price = Math.max(0, Number(req.body.price));
  if (req.body?.discountPercent !== undefined) plan.discountPercent = Math.min(90, Math.max(0, Number(req.body.discountPercent)));
  if (typeof req.body?.isPopular === 'boolean') plan.isPopular = req.body.isPopular;
  if (typeof req.body?.isActive === 'boolean') plan.isActive = req.body.isActive;
  if (typeof req.body?.isCustomDuration === 'boolean') plan.isCustomDuration = req.body.isCustomDuration;
  if (typeof req.body?.description === 'string') plan.description = cleanStr(req.body.description, 300);
  if (Array.isArray(req.body?.benefits)) {
    plan.benefits = req.body.benefits.map((b: unknown) => cleanStr(b, 120)).filter(Boolean);
  }
  if (Array.isArray(req.body?.facilities)) {
    plan.facilities = req.body.facilities.map((f: unknown) => cleanStr(f, 80)).filter(Boolean);
  }
  await persistDb(db);
  res.json({ plan });
});

app.delete('/api/plans/:id', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (req, res) => {
  const db = await getDb();
  const idx = db.plans.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Plan not found.' });
    return;
  }
  db.plans.splice(idx, 1);
  await persistDb(db);
  res.json({ success: true });
});

// ================= PAYMENTS & RECEIPTS =================
app.post('/api/payments', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res) => {
  const db = await getDb();
  const member = db.members.find((m) => m.memberId === req.body?.memberId || m.id === req.body?.memberId);
  if (!member) {
    res.status(404).json({ error: 'Select a valid member.' });
    return;
  }
  const plan = db.plans.find((p) => p.id === req.body?.planId) || db.plans.find((p) => p.id === member.planId);
  const amountDue = Math.max(0, Number(req.body?.amountDue) || (plan ? plan.price : 0));
  const discountAmount = Math.max(0, Number(req.body?.discountAmount) || 0);
  const amountPaid = Math.max(0, Number(req.body?.amountPaid) || 0);
  if (amountPaid <= 0) {
    res.status(400).json({ error: 'Payment amount must be greater than zero.' });
    return;
  }

  db.counters.receiptSeq += 1;
  const receiptNo = `RCP-${new Date().getFullYear()}-${String(db.counters.receiptSeq).padStart(4, '0')}`;
  const status = req.body?.status === 'Pending' ? 'Pending' : 'Verified';
  const today = cleanStr(req.body?.date, 20) || todayIso();

  const payment: PaymentRecord = {
    id: `pay-${crypto.randomUUID().slice(0, 8)}`,
    receiptNo,
    memberId: member.memberId,
    memberName: member.fullName,
    planId: plan ? plan.id : '',
    planName: plan ? plan.name : member.planName,
    amountDue,
    amountPaid,
    discountAmount,
    paymentMethod: req.body?.paymentMethod || 'Cash',
    paymentType: req.body?.paymentType || (amountPaid >= amountDue - discountAmount ? 'Full' : 'Partial'),
    status,
    transactionRef: cleanStr(req.body?.transactionRef, 80) || receiptNo,
    notes: cleanStr(req.body?.notes, 240),
    date: today,
    verifiedBy: status === 'Verified' ? req.authUser!.fullName : 'Pending Verification',
  };

  db.payments.unshift(payment);
  if (status === 'Verified') {
    db.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      type: 'Income',
      category: 'Membership Fee',
      description: `${member.fullName} — ${payment.planName} (${receiptNo})`,
      amount: amountPaid,
      date: today,
      referenceId: payment.id,
      recordedBy: req.authUser!.fullName,
    });
  }
  await persistDb(db);
  res.status(201).json({ payment });
});

app.patch('/api/payments/:id/verify', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res) => {
  const db = await getDb();
  const payment = db.payments.find((p) => p.id === req.params.id);
  if (!payment) {
    res.status(404).json({ error: 'Payment record not found.' });
    return;
  }
  if (payment.status !== 'Verified') {
    payment.status = 'Verified';
    payment.verifiedBy = req.authUser!.fullName;
    db.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      type: 'Income',
      category: 'Membership Fee',
      description: `${payment.memberName} — Verified (${payment.receiptNo})`,
      amount: payment.amountPaid,
      date: todayIso(),
      referenceId: payment.id,
      recordedBy: req.authUser!.fullName,
    });
    await persistDb(db);
  }
  res.json({ payment });
});

app.post('/api/payments/:id/refund', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res) => {
  const db = await getDb();
  const payment = db.payments.find((p) => p.id === req.params.id);
  if (!payment) {
    res.status(404).json({ error: 'Payment record not found.' });
    return;
  }
  if (payment.status === 'Refunded') {
    res.status(400).json({ error: 'Payment has already been refunded.' });
    return;
  }
  payment.status = 'Refunded';
  payment.paymentType = 'Refund';
  payment.notes = cleanStr(req.body?.reason, 200) || `Refunded by ${req.authUser!.fullName}`;
  db.transactions.unshift({
    id: `tx-${crypto.randomUUID().slice(0, 8)}`,
    type: 'Expense',
    category: 'Refund',
    description: `Refund for ${payment.memberName} (${payment.receiptNo})`,
    amount: payment.amountPaid,
    date: todayIso(),
    referenceId: payment.id,
    recordedBy: req.authUser!.fullName,
  });
  await persistDb(db);
  res.json({ payment });
});

// ================= ATTENDANCE =================
app.post('/api/attendance/checkin', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN', 'TRAINER'), async (req: AuthenticatedRequest, res) => {
  const db = await getDb();
  const member = db.members.find((m) => m.memberId === req.body?.memberId || m.id === req.body?.memberId);
  if (!member) {
    res.status(404).json({ error: 'Member not found.' });
    return;
  }
  const date = cleanStr(req.body?.date, 20) || todayIso();
  const record = {
    id: `att-${crypto.randomUUID().slice(0, 8)}`,
    date,
    memberId: member.memberId,
    memberName: member.fullName,
    checkInTime: cleanStr(req.body?.checkInTime, 10) || nowTimeHHMM(),
    checkOutTime: '',
    status: 'Present' as const,
    markedBy: req.authUser!.fullName,
  };
  db.attendance.unshift(record);
  await persistDb(db);
  res.status(201).json({ record });
});

app.post('/api/attendance/:id/checkout', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN', 'TRAINER'), async (req, res) => {
  const db = await getDb();
  const record = db.attendance.find((a) => a.id === req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Attendance record not found.' });
    return;
  }
  record.checkOutTime = nowTimeHHMM();
  record.status = 'Checked Out';
  await persistDb(db);
  res.json({ record });
});

// ================= TRAINERS CRUD =================
app.post('/api/trainers', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (req, res) => {
  const name = cleanStr(req.body?.name, 120);
  const specialization = cleanStr(req.body?.specialization, 140);
  if (!name || !specialization) {
    res.status(400).json({ error: 'Trainer name and specialization are required.' });
    return;
  }
  const photoUrl = typeof req.body?.photoUrl === 'string' ? req.body.photoUrl : '';
  if (!isSafePhotoUrl(photoUrl)) {
    res.status(400).json({ error: 'Invalid trainer photo format or size.' });
    return;
  }
  const db = await getDb();
  const trainer = {
    id: `tr-${crypto.randomUUID().slice(0, 8)}`,
    name,
    email: cleanStr(req.body?.email, 160).toLowerCase(),
    phone: cleanStr(req.body?.phone, 40),
    photoUrl,
    experienceYears: Math.max(0, Number(req.body?.experienceYears) || 1),
    qualifications: cleanStr(req.body?.qualifications, 200),
    specialization,
    availableTimings: cleanStr(req.body?.availableTimings, 120) || 'Mon–Sat · 07:00 – 15:00',
    ptAvailable: req.body?.ptAvailable !== false,
    bio: cleanStr(req.body?.bio, 500),
    isActive: req.body?.isActive !== false,
  };
  db.trainers.push(trainer);
  await persistDb(db);
  res.status(201).json({ trainer });
});

app.put('/api/trainers/:id', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (req, res) => {
  const db = await getDb();
  const trainer = db.trainers.find((t) => t.id === req.params.id);
  if (!trainer) {
    res.status(404).json({ error: 'Trainer not found.' });
    return;
  }
  if (req.body?.name) trainer.name = cleanStr(req.body.name, 120);
  if (typeof req.body?.email === 'string') trainer.email = cleanStr(req.body.email, 160).toLowerCase();
  if (typeof req.body?.phone === 'string') trainer.phone = cleanStr(req.body.phone, 40);
  if (req.body?.experienceYears !== undefined) trainer.experienceYears = Math.max(0, Number(req.body.experienceYears));
  if (typeof req.body?.qualifications === 'string') trainer.qualifications = cleanStr(req.body.qualifications, 200);
  if (typeof req.body?.specialization === 'string') trainer.specialization = cleanStr(req.body.specialization, 140);
  if (typeof req.body?.availableTimings === 'string') trainer.availableTimings = cleanStr(req.body.availableTimings, 120);
  if (typeof req.body?.ptAvailable === 'boolean') trainer.ptAvailable = req.body.ptAvailable;
  if (typeof req.body?.isActive === 'boolean') trainer.isActive = req.body.isActive;
  if (typeof req.body?.bio === 'string') trainer.bio = cleanStr(req.body.bio, 500);
  if (typeof req.body?.photoUrl === 'string' && isSafePhotoUrl(req.body.photoUrl)) {
    trainer.photoUrl = req.body.photoUrl;
  }
  await persistDb(db);
  res.json({ trainer });
});

app.delete('/api/trainers/:id', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (req, res) => {
  const db = await getDb();
  const idx = db.trainers.findIndex((t) => t.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Trainer not found.' });
    return;
  }
  db.trainers.splice(idx, 1);
  await persistDb(db);
  res.json({ success: true });
});

// ================= WORKOUT & DIET PLANS =================
app.post('/api/workouts', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN', 'TRAINER'), async (req: AuthenticatedRequest, res) => {
  const title = cleanStr(req.body?.title, 120);
  if (!title) {
    res.status(400).json({ error: 'Workout title is required.' });
    return;
  }
  const db = await getDb();
  const member = db.members.find((m) => m.memberId === req.body?.assignedMemberId);
  const trainer = db.trainers.find((t) => t.id === req.body?.trainerId);
  const workout = {
    id: `wk-${crypto.randomUUID().slice(0, 8)}`,
    title,
    goal: cleanStr(req.body?.goal, 80) || 'Strength Training',
    difficulty: (['Beginner', 'Intermediate', 'Advanced'].includes(req.body?.difficulty)
      ? req.body.difficulty
      : 'Intermediate') as 'Beginner' | 'Intermediate' | 'Advanced',
    assignedMemberId: member ? member.memberId : 'ALL',
    assignedMemberName: member ? member.fullName : 'All Members',
    trainerId: trainer ? trainer.id : req.authUser!.linkedTrainerId || '',
    trainerName: trainer ? trainer.name : req.authUser!.fullName,
    scheduleDays: cleanStr(req.body?.scheduleDays, 100) || 'Mon · Wed · Fri',
    exercises: Array.isArray(req.body?.exercises) ? req.body.exercises.slice(0, 20) : [],
    notes: cleanStr(req.body?.notes, 500),
    updatedAt: todayIso(),
  };
  db.workouts.unshift(workout);
  await persistDb(db);
  res.status(201).json({ workout });
});

app.delete('/api/workouts/:id', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN', 'TRAINER'), async (req, res) => {
  const db = await getDb();
  db.workouts = db.workouts.filter((w) => w.id !== req.params.id);
  await persistDb(db);
  res.json({ success: true });
});

app.post('/api/diets', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN', 'TRAINER'), async (req: AuthenticatedRequest, res) => {
  const title = cleanStr(req.body?.title, 120);
  if (!title) {
    res.status(400).json({ error: 'Diet plan title is required.' });
    return;
  }
  const db = await getDb();
  const member = db.members.find((m) => m.memberId === req.body?.assignedMemberId);
  const trainer = db.trainers.find((t) => t.id === req.body?.trainerId);
  const diet = {
    id: `diet-${crypto.randomUUID().slice(0, 8)}`,
    title,
    goal: cleanStr(req.body?.goal, 80) || 'Muscle Building',
    dailyCalories: Math.max(800, Number(req.body?.dailyCalories) || 2200),
    proteinGrams: Math.max(20, Number(req.body?.proteinGrams) || 150),
    carbsGrams: Math.max(20, Number(req.body?.carbsGrams) || 220),
    fatsGrams: Math.max(10, Number(req.body?.fatsGrams) || 70),
    assignedMemberId: member ? member.memberId : 'ALL',
    assignedMemberName: member ? member.fullName : 'All Members',
    trainerId: trainer ? trainer.id : req.authUser!.linkedTrainerId || '',
    trainerName: trainer ? trainer.name : req.authUser!.fullName,
    meals: Array.isArray(req.body?.meals) ? req.body.meals.slice(0, 12) : [],
    notes: cleanStr(req.body?.notes, 500),
    updatedAt: todayIso(),
  };
  db.diets.unshift(diet);
  await persistDb(db);
  res.status(201).json({ diet });
});

app.delete('/api/diets/:id', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN', 'TRAINER'), async (req, res) => {
  const db = await getDb();
  db.diets = db.diets.filter((d) => d.id !== req.params.id);
  await persistDb(db);
  res.json({ success: true });
});

// ================= ENQUIRIES, TRANSACTIONS, NOTIFICATIONS =================
app.patch('/api/enquiries/:id', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (req, res) => {
  const db = await getDb();
  const enq = db.enquiries.find((e) => e.id === req.params.id);
  if (!enq) {
    res.status(404).json({ error: 'Enquiry not found.' });
    return;
  }
  if (['New', 'Contacted', 'Converted', 'Closed'].includes(req.body?.status)) {
    enq.status = req.body.status;
  }
  if (typeof req.body?.notes === 'string') enq.notes = cleanStr(req.body.notes, 400);
  await persistDb(db);
  res.json({ enquiry: enq });
});

app.delete('/api/enquiries/:id', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (req, res) => {
  const db = await getDb();
  db.enquiries = db.enquiries.filter((e) => e.id !== req.params.id);
  await persistDb(db);
  res.json({ success: true });
});

app.post('/api/transactions', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res) => {
  const type: 'Income' | 'Expense' = req.body?.type === 'Income' ? 'Income' : 'Expense';
  const category = cleanStr(req.body?.category, 80) || 'General';
  const description = cleanStr(req.body?.description, 240);
  const amount = Math.max(0, Number(req.body?.amount) || 0);
  if (!description || amount <= 0) {
    res.status(400).json({ error: 'Description and positive amount are required.' });
    return;
  }
  const db = await getDb();
  const tx = {
    id: `tx-${crypto.randomUUID().slice(0, 8)}`,
    type,
    category,
    description,
    amount,
    date: cleanStr(req.body?.date, 20) || todayIso(),
    recordedBy: req.authUser!.fullName,
  };
  db.transactions.unshift(tx);
  await persistDb(db);
  res.status(201).json({ transaction: tx });
});

app.delete('/api/transactions/:id', requireAuth, requireRoles('SUPER_ADMIN'), async (req, res) => {
  const db = await getDb();
  db.transactions = db.transactions.filter((t) => t.id !== req.params.id);
  await persistDb(db);
  res.json({ success: true });
});

app.patch('/api/notifications/:id/read', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (req, res) => {
  const db = await getDb();
  const notif = db.notifications.find((n) => n.id === req.params.id);
  if (notif) {
    notif.isRead = true;
    await persistDb(db);
  }
  res.json({ success: true });
});

app.post('/api/notifications', requireAuth, requireRoles('SUPER_ADMIN', 'ADMIN'), async (req, res) => {
  const title = cleanStr(req.body?.title, 120);
  const message = cleanStr(req.body?.message, 400);
  if (!title || !message) {
    res.status(400).json({ error: 'Title and message are required.' });
    return;
  }
  const db = await getDb();
  const notif = {
    id: `notif-${crypto.randomUUID().slice(0, 8)}`,
    title,
    message,
    type: 'System' as const,
    severity: (['info', 'warning', 'urgent'].includes(req.body?.severity) ? req.body.severity : 'info') as
      | 'info'
      | 'warning'
      | 'urgent',
    isRead: false,
    createdAt: todayIso(),
  };
  db.notifications.unshift(notif);
  await persistDb(db);
  res.status(201).json({ notification: notif });
});

// ================= WEBSITE & SETTINGS MANAGEMENT (SUPER ADMIN) =================
app.put('/api/settings/site', requireAuth, requireRoles('SUPER_ADMIN'), async (req, res) => {
  const db = await getDb();
  const incoming = req.body || {};
  db.siteSettings = {
    ...db.siteSettings,
    gymName: cleanStr(incoming.gymName, 80) || db.siteSettings.gymName,
    tagline: cleanStr(incoming.tagline, 180) || db.siteSettings.tagline,
    logoText: cleanStr(incoming.logoText, 40) || db.siteSettings.logoText,
    address: cleanStr(incoming.address, 240) || db.siteSettings.address,
    city: cleanStr(incoming.city, 120) || db.siteSettings.city,
    latitude: typeof incoming.latitude === 'number' ? incoming.latitude : db.siteSettings.latitude,
    longitude: typeof incoming.longitude === 'number' ? incoming.longitude : db.siteSettings.longitude,
    phone: cleanStr(incoming.phone, 40) || db.siteSettings.phone,
    email: cleanStr(incoming.email, 160) || db.siteSettings.email,
    openingHours: cleanStr(incoming.openingHours, 140) || db.siteSettings.openingHours,
    currencySymbol: cleanStr(incoming.currencySymbol, 6) || db.siteSettings.currencySymbol,
    expiryWarningDaysPrimary: Math.max(1, Number(incoming.expiryWarningDaysPrimary) || 7),
    expiryWarningDaysUrgent: Math.max(1, Number(incoming.expiryWarningDaysUrgent) || 3),
    heroTitle: cleanStr(incoming.heroTitle, 160) || db.siteSettings.heroTitle,
    heroSubtitle: cleanStr(incoming.heroSubtitle, 400) || db.siteSettings.heroSubtitle,
    aboutStory: cleanStr(incoming.aboutStory, 1200) || db.siteSettings.aboutStory,
    mission: cleanStr(incoming.mission, 600) || db.siteSettings.mission,
    vision: cleanStr(incoming.vision, 600) || db.siteSettings.vision,
    socialLinks: {
      instagram: cleanStr(incoming.socialLinks?.instagram, 240) || db.siteSettings.socialLinks.instagram,
      youtube: cleanStr(incoming.socialLinks?.youtube, 240) || db.siteSettings.socialLinks.youtube,
      facebook: cleanStr(incoming.socialLinks?.facebook, 240) || db.siteSettings.socialLinks.facebook,
    },
  };
  await persistDb(db);
  res.json({ siteSettings: db.siteSettings });
});

// ================= USER & ROLE MANAGEMENT (SUPER ADMIN ONLY) =================
app.get('/api/users', requireAuth, requireRoles('SUPER_ADMIN'), async (_req, res) => {
  const db = await getDb();
  res.json({ users: db.users.map(sanitizeUser) });
});

app.post('/api/users', requireAuth, requireRoles('SUPER_ADMIN'), async (req, res) => {
  const fullName = cleanStr(req.body?.fullName, 120);
  const email = cleanStr(req.body?.email, 160).toLowerCase();
  const phone = cleanStr(req.body?.phone, 40);
  const uid = cleanStr(req.body?.uid, 128);
  const role: UserRole = ['SUPER_ADMIN', 'ADMIN', 'TRAINER', 'MEMBER'].includes(req.body?.role)
    ? req.body.role
    : 'ADMIN';

  if (!fullName || !isValidEmail(email)) {
    res.status(400).json({ error: 'Full name and a valid email address are required.' });
    return;
  }
  if (email === SUPER_ADMIN_EMAIL && role !== 'SUPER_ADMIN') {
    res.status(400).json({ error: 'The primary Super Admin account cannot be assigned a lower role.' });
    return;
  }

  const db = await getDb();
  const existing = db.users.find((u) => u.email.toLowerCase() === email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const user: StoredUser = {
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    uid: uid || '',
    fullName,
    email,
    phone: phone || db.siteSettings.phone,
    role,
    isActive: true,
    mustChangePassword: req.body?.mustChangePassword !== false,
    linkedMemberId: cleanStr(req.body?.linkedMemberId, 60) || undefined,
    linkedTrainerId: cleanStr(req.body?.linkedTrainerId, 60) || undefined,
    createdAt: todayIso(),
  };

  db.users.push(user);
  await persistDb(db);
  res.status(201).json({ user: sanitizeUser(user) });
});

app.patch('/api/users/:id', requireAuth, requireRoles('SUPER_ADMIN'), async (req: AuthenticatedRequest, res) => {
  const db = await getDb();
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const isPrimaryOwner = target.email.toLowerCase() === SUPER_ADMIN_EMAIL;
  if ((target.id === req.authUser!.id || isPrimaryOwner) && req.body?.isActive === false) {
    res.status(400).json({ error: 'The primary Super Admin account cannot be suspended or deactivated.' });
    return;
  }

  if (typeof req.body?.fullName === 'string' && cleanStr(req.body.fullName, 120)) {
    target.fullName = cleanStr(req.body.fullName, 120);
  }
  if (typeof req.body?.phone === 'string') {
    target.phone = cleanStr(req.body.phone, 40);
  }
  if (typeof req.body?.isActive === 'boolean') target.isActive = req.body.isActive;
  if (['SUPER_ADMIN', 'ADMIN', 'TRAINER', 'MEMBER'].includes(req.body?.role)) {
    if ((target.id === req.authUser!.id || isPrimaryOwner) && req.body.role !== 'SUPER_ADMIN') {
      res.status(400).json({ error: 'The primary Super Admin role cannot be downgraded.' });
      return;
    }
    target.role = req.body.role;
  }
  if (req.body?.linkedMemberId !== undefined) target.linkedMemberId = cleanStr(req.body.linkedMemberId, 60) || undefined;
  if (req.body?.linkedTrainerId !== undefined) target.linkedTrainerId = cleanStr(req.body.linkedTrainerId, 60) || undefined;

  await persistDb(db);
  res.json({ user: sanitizeUser(target) });
});

app.delete('/api/users/:id', requireAuth, requireRoles('SUPER_ADMIN'), async (req: AuthenticatedRequest, res) => {
  const db = await getDb();
  const idx = db.users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const target = db.users[idx];
  if (target.id === req.authUser!.id || target.email.toLowerCase() === SUPER_ADMIN_EMAIL) {
    res.status(400).json({ error: 'You cannot delete the active Super Admin account.' });
    return;
  }
  db.users.splice(idx, 1);
  await persistDb(db);
  res.json({ success: true });
});

// ================= VITE / STATIC FRONTEND =================
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
