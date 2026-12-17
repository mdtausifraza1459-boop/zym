export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'TRAINER' | 'MEMBER';

export type MembershipStatus =
  | 'Active'
  | 'Expiring Soon'
  | 'Expired'
  | 'Pending'
  | 'Suspended'
  | 'Cancelled';

export type PaymentMethod =
  | 'Cash'
  | 'UPI'
  | 'Bank Transfer'
  | 'Online Payment Gateway';

export type PaymentType = 'Full' | 'Partial' | 'Refund';
export type PaymentStatus = 'Verified' | 'Pending' | 'Refunded';

export interface UserAccount {
  id: string;
  uid?: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  isActive: boolean;
  mustChangePassword?: boolean;
  linkedMemberId?: string;
  linkedTrainerId?: string;
  createdAt: string;
  lastLoginAt?: string;
}

export interface SiteSettings {
  gymName: string;
  tagline: string;
  logoText: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  phone: string;
  email: string;
  openingHours: string;
  currencySymbol: string;
  expiryWarningDaysPrimary: number;
  expiryWarningDaysUrgent: number;
  heroTitle: string;
  heroSubtitle: string;
  aboutStory: string;
  mission: string;
  vision: string;
  achievements: { label: string; value: string; detail: string }[];
  whyChooseUs: { title: string; description: string }[];
  testimonials: {
    id: string;
    name: string;
    role: string;
    outcome: string;
    quote: string;
  }[];
  transformations: {
    id: string;
    memberName: string;
    duration: string;
    program: string;
    beforeMetric: string;
    afterMetric: string;
    summary: string;
  }[];
  socialLinks: {
    instagram: string;
    youtube: string;
    facebook: string;
  };
}

export interface MembershipPlan {
  id: string;
  name: string;
  durationLabel: string;
  durationDays: number;
  isCustomDuration: boolean;
  price: number;
  discountPercent: number;
  isPopular: boolean;
  isActive: boolean;
  description: string;
  benefits: string[];
  facilities: string[];
}

export interface TrainerProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  photoUrl: string;
  experienceYears: number;
  qualifications: string;
  specialization: string;
  availableTimings: string;
  ptAvailable: boolean;
  bio: string;
  isActive: boolean;
}

export interface MemberRecord {
  id: string;
  memberId: string;
  fullName: string;
  photoUrl: string;
  dob: string;
  gender: 'Male' | 'Female' | 'Other';
  phone: string;
  email: string;
  address: string;
  emergencyContact: string;
  joiningDate: string;
  planId: string;
  planName: string;
  startDate: string;
  expiryDate: string;
  status: MembershipStatus;
  frozenDays: number;
  assignedTrainerId: string;
  assignedTrainerName: string;
  medicalNotes: string;
  createdAt: string;
}

export interface MembershipHistoryEntry {
  id: string;
  memberId: string;
  memberName: string;
  action: 'Activated' | 'Renewed' | 'Extended' | 'Frozen' | 'Resumed' | 'Cancelled' | 'Plan Changed';
  planName: string;
  previousExpiry: string;
  newExpiry: string;
  paymentReceiptNo?: string;
  performedBy: string;
  notes: string;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  receiptNo: string;
  memberId: string;
  memberName: string;
  planId: string;
  planName: string;
  amountDue: number;
  amountPaid: number;
  discountAmount: number;
  paymentMethod: PaymentMethod;
  paymentType: PaymentType;
  status: PaymentStatus;
  transactionRef: string;
  notes: string;
  date: string;
  verifiedBy: string;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  memberId: string;
  memberName: string;
  checkInTime: string;
  checkOutTime: string;
  status: 'Present' | 'Checked Out';
  markedBy: string;
}

export interface WorkoutExercise {
  name: string;
  sets: string;
  reps: string;
  rest: string;
}

export interface WorkoutPlan {
  id: string;
  title: string;
  goal: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  assignedMemberId: string;
  assignedMemberName: string;
  trainerId: string;
  trainerName: string;
  scheduleDays: string;
  exercises: WorkoutExercise[];
  notes: string;
  updatedAt: string;
}

export interface DietMeal {
  time: string;
  title: string;
  items: string;
  calories: number;
}

export interface DietPlan {
  id: string;
  title: string;
  goal: string;
  dailyCalories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatsGrams: number;
  assignedMemberId: string;
  assignedMemberName: string;
  trainerId: string;
  trainerName: string;
  meals: DietMeal[];
  notes: string;
  updatedAt: string;
}

export interface EnquiryRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  interestedPlan: string;
  message: string;
  status: 'New' | 'Contacted' | 'Converted' | 'Closed';
  notes: string;
  createdAt: string;
}

export interface FinancialTransaction {
  id: string;
  type: 'Income' | 'Expense';
  category: string;
  description: string;
  amount: number;
  date: string;
  referenceId?: string;
  recordedBy: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'Expiry Reminder' | 'Payment' | 'Enquiry' | 'System';
  severity: 'info' | 'warning' | 'urgent';
  isRead: boolean;
  createdAt: string;
}

export interface DashboardSummary {
  totalMembers: number;
  activeMembers: number;
  expiringSoonMembers: number;
  expiredMembers: number;
  newRegistrationsThisMonth: number;
  todayAttendance: number;
  pendingPaymentsCount: number;
  pendingPaymentsAmount: number;
  monthlyRevenue: number;
  totalRevenue: number;
  monthlyExpenses: number;
  netProfit: number;
  renewalDueCount: number;
  monthlySeries: { month: string; revenue: number; expense: number }[];
  planBreakdown: { planName: string; count: number }[];
}
