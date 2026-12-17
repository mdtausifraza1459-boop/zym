import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  AttendanceRecord,
  DietPlan,
  EnquiryRecord,
  FinancialTransaction,
  MemberRecord,
  MembershipHistoryEntry,
  MembershipPlan,
  MembershipStatus,
  NotificationItem,
  PaymentRecord,
  SiteSettings,
  TrainerProfile,
  WorkoutPlan,
} from '../src/types';
import type { StoredUser } from './auth';

export interface GymDatabase {
  users: StoredUser[];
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
  counters: {
    memberSeq: number;
    receiptSeq: number;
  };
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_PATH = path.join(DATA_DIR, 'gym-os.json');

function isoDaysFromNow(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function createInitialData(): GymDatabase {
  const today = todayIso();
  return {
    users: [],
    siteSettings: {
      gymName: 'Vortex Athletic',
      tagline: 'Precision Strength, Conditioning & Performance Architecture',
      logoText: 'VORTEX ATHLETIC',
      address: '412 Foundry District Blvd, Suite 100',
      city: 'San Francisco, CA 94107',
      latitude: 37.7786,
      longitude: -122.4056,
      phone: '+1 (415) 890-4420',
      email: 'concierge@vortexathletic.com',
      openingHours: 'Mon–Sat 05:00 – 23:00 · Sun 06:00 – 21:00',
      currencySymbol: '$',
      expiryWarningDaysPrimary: 7,
      expiryWarningDaysUrgent: 3,
      heroTitle: 'Train Inside a Purpose-Built Performance Arena',
      heroSubtitle:
        'Commercial calibrated iron, sled turf lanes, metabolic conditioning bays, and evidence-backed coaching under one roof.',
      aboutStory:
        'Founded in 2021 by strength coaches and sports physiologists, Vortex Athletic was engineered to replace crowded commercial gyms with a disciplined, distraction-free training sanctuary. Every square meter is laid out around progressive overload, recovery science, and measurable athlete outcomes.',
      mission:
        'Deliver elite-caliber strength facilities, structured programming, and accountable coaching to every member regardless of starting baseline.',
      vision:
        'Set the regional benchmark for results-driven physical preparation, longevity training, and transparent club operations.',
      achievements: [
        { label: 'Active Athletes', value: '1,420+', detail: 'Consistent year-round training community' },
        { label: 'Square Footage', value: '24,000', detail: 'Dedicated iron, turf, and recovery zones' },
        { label: 'Competition Platforms', value: '14', detail: 'Calibrated Eleiko & Rogue lifting bays' },
        { label: 'Client Retention', value: '93%', detail: 'Measured 12-month renewal rate' },
      ],
      whyChooseUs: [
        {
          title: 'Competition-Grade Equipment',
          description:
            'Calibrated kilogram & pound plates, monolift power racks, custom dumbbell runs up to 160 lb, and curved non-motorized treadmills.',
        },
        {
          title: 'Structured Coaching & Periodization',
          description:
            'Every membership includes onboarding movement screening, progressive workout programming, and nutrition macro targets.',
        },
        {
          title: 'Zero Crowding Capacity Control',
          description:
            'Real-time floor check-in tracking ensures open racks and dedicated turf lanes even during peak evening sessions.',
        },
        {
          title: 'Integrated Body Composition & Nutrition',
          description:
            'Bi-weekly check-ins, calorie & macro planning, and coach accountability built directly into your member portal.',
        },
      ],
      testimonials: [
        {
          id: 'test-1',
          name: 'Marcus Vance',
          role: 'Software Architect · 14-Month Member',
          outcome: 'Dropped 11.4 kg fat mass and added 45 kg to barbell deadlift',
          quote:
            'Having my exact training split, trainer feedback, and attendance streak in one portal eliminated guesswork. Peak hours still have open platforms.',
        },
        {
          id: 'test-2',
          name: 'Elena Rostova',
          role: 'Product Director · Personal Training Client',
          outcome: 'Completed first sub-48 min Hyrox simulation in 16 weeks',
          quote:
            'Coach Nadia rebuilt my conditioning blocks and daily protein targets from scratch. The accountability made every early morning count.',
        },
        {
          id: 'test-3',
          name: 'Devon Patel',
          role: 'Medical Resident · Student Plan Member',
          outcome: 'Sustained 4 sessions/week across rotating hospital shifts',
          quote:
            'The 5 AM opening hours, clean locker suites, and structured 45-minute strength templates kept my energy steady all year.',
        },
      ],
      transformations: [
        {
          id: 'tr-1',
          memberName: 'Jordan K.',
          duration: '16 Weeks',
          program: 'Weight Loss & Metabolic Conditioning',
          beforeMetric: '96.5 kg · 28% Body Fat',
          afterMetric: '82.1 kg · 15% Body Fat',
          summary: '4x weekly strength + turf sled finishers paired with a 2,150 kcal high-protein meal structure.',
        },
        {
          id: 'tr-2',
          memberName: 'Priya S.',
          duration: '24 Weeks',
          program: 'Muscle Building & Strength',
          beforeMetric: '54.0 kg · 35 kg Squat',
          afterMetric: '58.4 kg · 85 kg Squat',
          summary: 'Upper/lower hypertrophy periodization with progressive overload tracking and surplus macros.',
        },
        {
          id: 'tr-3',
          memberName: 'Daniel R.',
          duration: '12 Weeks',
          program: 'Personal Training Intensive',
          beforeMetric: 'Chronic lower back stiffness',
          afterMetric: '140 kg Pain-Free Deadlift',
          summary: 'Core bracing mechanics, posterior chain strengthening, and guided mobility warmups.',
        },
      ],
      socialLinks: {
        instagram: 'https://instagram.com',
        youtube: 'https://youtube.com',
        facebook: 'https://facebook.com',
      },
    },
    plans: [
      {
        id: 'plan-monthly',
        name: 'Monthly',
        durationLabel: '1 Month',
        durationDays: 30,
        isCustomDuration: false,
        price: 79,
        discountPercent: 0,
        isPopular: false,
        isActive: true,
        description: 'Flexible month-to-month full floor access with zero long-term lock-in.',
        benefits: ['Full gym floor access', 'Locker & steam room', '1 onboarding assessment'],
        facilities: ['Weight Training', 'Cardio Training', 'Strength Training'],
      },
      {
        id: 'plan-quarterly',
        name: 'Quarterly',
        durationLabel: '3 Months',
        durationDays: 90,
        isCustomDuration: false,
        price: 219,
        discountPercent: 8,
        isPopular: false,
        isActive: true,
        description: 'Structured 90-day training block with guided workout & nutrition check-ins.',
        benefits: ['All Monthly benefits', 'Custom 12-week workout plan', '2 body composition scans'],
        facilities: ['Weight Training', 'Cardio Training', 'Strength Training', 'Functional Training'],
      },
      {
        id: 'plan-half-yearly',
        name: 'Half Yearly',
        durationLabel: '6 Months',
        durationDays: 180,
        isCustomDuration: false,
        price: 399,
        discountPercent: 15,
        isPopular: true,
        isActive: true,
        description: 'Our most chosen transformation membership with group classes and diet guidance.',
        benefits: ['Unlimited group classes', 'Bi-monthly diet adjustments', '14-day travel freeze credit'],
        facilities: [
          'Weight Training',
          'Cardio Training',
          'Strength Training',
          'Functional Training',
          'Group Fitness Classes',
          'Diet and Nutrition Guidance',
        ],
      },
      {
        id: 'plan-yearly',
        name: 'Yearly',
        durationLabel: '12 Months',
        durationDays: 365,
        isCustomDuration: false,
        price: 699,
        discountPercent: 25,
        isPopular: false,
        isActive: true,
        description: 'Complete annual athletic membership with priority coach access and recovery perks.',
        benefits: ['Lowest monthly rate', '2 complimentary PT sessions', '30-day freeze privilege', 'Priority class booking'],
        facilities: [
          'Weight Training',
          'Cardio Training',
          'Strength Training',
          'Functional Training',
          'Group Fitness Classes',
          'Diet and Nutrition Guidance',
          'Muscle Building',
          'Weight Loss Programs',
        ],
      },
      {
        id: 'plan-student',
        name: 'Student Plan',
        durationLabel: 'Custom',
        durationDays: 30,
        isCustomDuration: true,
        price: 55,
        discountPercent: 30,
        isPopular: false,
        isActive: true,
        description: 'Discounted performance membership for verified university & college students.',
        benefits: ['Valid student ID discount', 'Flexible custom semester terms', 'Starter strength template'],
        facilities: ['Weight Training', 'Cardio Training', 'Strength Training', 'Functional Training'],
      },
      {
        id: 'plan-pt',
        name: 'Personal Training',
        durationLabel: 'Custom',
        durationDays: 30,
        isCustomDuration: true,
        price: 299,
        discountPercent: 10,
        isPopular: false,
        isActive: true,
        description: '1-on-1 dedicated coaching sessions, bespoke programming, and weekly macro reviews.',
        benefits: ['12 private coach sessions/mo', 'Tailored workout & diet portal', 'Weekly check-in & form review'],
        facilities: [
          'Personal Training',
          'Weight Loss Programs',
          'Muscle Building',
          'Diet and Nutrition Guidance',
          'Strength Training',
        ],
      },
    ],
    trainers: [
      {
        id: 'tr-coach-1',
        name: 'Coach Viktor Thorne',
        email: 'viktor@vortexathletic.com',
        phone: '+1 (415) 890-4421',
        photoUrl: '/src/assets/images/trainer_strength_coach_1797471651480.jpg',
        experienceYears: 11,
        qualifications: 'CSCS, USAW Level 2, B.S. Exercise Physiology',
        specialization: 'Strength Training & Powerlifting',
        availableTimings: 'Mon–Sat · 06:00 – 14:00',
        ptAvailable: true,
        bio: 'Former collegiate strength director specializing in barbell biomechanics, progressive hypertrophy, and competition prep.',
        isActive: true,
      },
      {
        id: 'tr-coach-2',
        name: 'Coach Nadia Okafor',
        email: 'nadia@vortexathletic.com',
        phone: '+1 (415) 890-4422',
        photoUrl: '/src/assets/images/trainer_mobility_coach_1797471651334.jpg',
        experienceYears: 8,
        qualifications: 'NASM-CPT, Precision Nutrition L2, FRCms',
        specialization: 'Fat Loss, Functional Conditioning & Nutrition',
        availableTimings: 'Mon–Fri · 07:00 – 19:00',
        ptAvailable: true,
        bio: 'Combines metabolic sled/turf conditioning with sustainable macro coaching for busy executives and endurance athletes.',
        isActive: true,
      },
      {
        id: 'tr-coach-3',
        name: 'Coach Mateo Silva',
        email: 'mateo@vortexathletic.com',
        phone: '+1 (415) 890-4423',
        photoUrl: '',
        experienceYears: 7,
        qualifications: 'ACE-CPT, CrossFit L2, Kettlebell Sport Coach',
        specialization: 'Functional Training & Group Classes',
        availableTimings: 'Tue–Sun · 12:00 – 21:00',
        ptAvailable: true,
        bio: 'Leads high-output group conditioning sessions and athletic agility blocks on the turf track.',
        isActive: true,
      },
      {
        id: 'tr-coach-4',
        name: 'Coach Hannah Lin',
        email: 'hannah@vortexathletic.com',
        phone: '+1 (415) 890-4424',
        photoUrl: '',
        experienceYears: 6,
        qualifications: 'ISSN-SNS, ISSA Bodybuilding Specialist',
        specialization: 'Muscle Building & Diet Guidance',
        availableTimings: 'Mon–Sat · 09:00 – 17:00',
        ptAvailable: true,
        bio: 'Focuses on structured hypertrophy splits, joint-friendly resistance profiles, and precision meal planning.',
        isActive: true,
      },
    ],
    members: [
      {
        id: 'mem-1',
        memberId: 'VTX-2026-0001',
        fullName: 'Aarav Sharma',
        photoUrl: '',
        dob: '1995-04-12',
        gender: 'Male',
        phone: '+1 (415) 555-0141',
        email: 'aarav.sharma@example.com',
        address: '820 Folsom St, San Francisco, CA',
        emergencyContact: 'Rohan Sharma · +1 (415) 555-0199',
        joiningDate: isoDaysFromNow(-120),
        planId: 'plan-half-yearly',
        planName: 'Half Yearly',
        startDate: isoDaysFromNow(-120),
        expiryDate: isoDaysFromNow(60),
        status: 'Active',
        frozenDays: 0,
        assignedTrainerId: 'tr-coach-1',
        assignedTrainerName: 'Coach Viktor Thorne',
        medicalNotes: 'No restrictions. Focus on deadlift mechanics.',
        createdAt: isoDaysFromNow(-120),
      },
      {
        id: 'mem-2',
        memberId: 'VTX-2026-0002',
        fullName: 'Sophia Chen',
        photoUrl: '',
        dob: '1998-09-23',
        gender: 'Female',
        phone: '+1 (415) 555-0142',
        email: 'sophia.chen@example.com',
        address: '301 Bryant St, San Francisco, CA',
        emergencyContact: 'Mei Chen · +1 (415) 555-0188',
        joiningDate: isoDaysFromNow(-85),
        planId: 'plan-quarterly',
        planName: 'Quarterly',
        startDate: isoDaysFromNow(-85),
        expiryDate: isoDaysFromNow(5),
        status: 'Expiring Soon',
        frozenDays: 0,
        assignedTrainerId: 'tr-coach-2',
        assignedTrainerName: 'Coach Nadia Okafor',
        medicalNotes: 'Mild left ankle sprain history.',
        createdAt: isoDaysFromNow(-85),
      },
      {
        id: 'mem-3',
        memberId: 'VTX-2026-0003',
        fullName: 'Liam O’Connor',
        photoUrl: '',
        dob: '1992-01-17',
        gender: 'Male',
        phone: '+1 (415) 555-0143',
        email: 'liam.oconnor@example.com',
        address: '1155 Howard St, San Francisco, CA',
        emergencyContact: 'Claire O’Connor · +1 (415) 555-0177',
        joiningDate: isoDaysFromNow(-28),
        planId: 'plan-monthly',
        planName: 'Monthly',
        startDate: isoDaysFromNow(-28),
        expiryDate: isoDaysFromNow(2),
        status: 'Expiring Soon',
        frozenDays: 0,
        assignedTrainerId: 'tr-coach-1',
        assignedTrainerName: 'Coach Viktor Thorne',
        medicalNotes: '',
        createdAt: isoDaysFromNow(-28),
      },
      {
        id: 'mem-4',
        memberId: 'VTX-2026-0004',
        fullName: 'Maya Alvarez',
        photoUrl: '',
        dob: '2002-11-05',
        gender: 'Female',
        phone: '+1 (415) 555-0144',
        email: 'maya.alvarez@example.com',
        address: '640 Mission St, San Francisco, CA',
        emergencyContact: 'Carlos Alvarez · +1 (415) 555-0166',
        joiningDate: isoDaysFromNow(-40),
        planId: 'plan-student',
        planName: 'Student Plan',
        startDate: isoDaysFromNow(-40),
        expiryDate: isoDaysFromNow(-10),
        status: 'Expired',
        frozenDays: 0,
        assignedTrainerId: 'tr-coach-3',
        assignedTrainerName: 'Coach Mateo Silva',
        medicalNotes: '',
        createdAt: isoDaysFromNow(-40),
      },
      {
        id: 'mem-5',
        memberId: 'VTX-2026-0005',
        fullName: 'Ethan Brooks',
        photoUrl: '',
        dob: '1989-07-30',
        gender: 'Male',
        phone: '+1 (415) 555-0145',
        email: 'ethan.brooks@example.com',
        address: '500 King St, San Francisco, CA',
        emergencyContact: 'Nina Brooks · +1 (415) 555-0155',
        joiningDate: isoDaysFromNow(-14),
        planId: 'plan-pt',
        planName: 'Personal Training',
        startDate: isoDaysFromNow(-14),
        expiryDate: isoDaysFromNow(16),
        status: 'Active',
        frozenDays: 0,
        assignedTrainerId: 'tr-coach-2',
        assignedTrainerName: 'Coach Nadia Okafor',
        medicalNotes: 'Shoulder mobility warm-up priority.',
        createdAt: isoDaysFromNow(-14),
      },
      {
        id: 'mem-6',
        memberId: 'VTX-2026-0006',
        fullName: 'Zara Khan',
        photoUrl: '',
        dob: '1997-03-19',
        gender: 'Female',
        phone: '+1 (415) 555-0146',
        email: 'zara.khan@example.com',
        address: '210 Townsend St, San Francisco, CA',
        emergencyContact: 'Imran Khan · +1 (415) 555-0133',
        joiningDate: isoDaysFromNow(-5),
        planId: 'plan-yearly',
        planName: 'Yearly',
        startDate: isoDaysFromNow(-5),
        expiryDate: isoDaysFromNow(360),
        status: 'Active',
        frozenDays: 0,
        assignedTrainerId: 'tr-coach-4',
        assignedTrainerName: 'Coach Hannah Lin',
        medicalNotes: '',
        createdAt: isoDaysFromNow(-5),
      },
    ],
    membershipHistory: [
      {
        id: 'mh-1',
        memberId: 'VTX-2026-0001',
        memberName: 'Aarav Sharma',
        action: 'Activated',
        planName: 'Half Yearly',
        previousExpiry: '-',
        newExpiry: isoDaysFromNow(60),
        paymentReceiptNo: 'RCP-2026-0001',
        performedBy: 'System Onboarding',
        notes: 'Initial 6-month membership activation',
        createdAt: isoDaysFromNow(-120),
      },
      {
        id: 'mh-2',
        memberId: 'VTX-2026-0006',
        memberName: 'Zara Khan',
        action: 'Activated',
        planName: 'Yearly',
        previousExpiry: '-',
        newExpiry: isoDaysFromNow(360),
        paymentReceiptNo: 'RCP-2026-0004',
        performedBy: 'System Onboarding',
        notes: 'Annual plan paid via UPI',
        createdAt: isoDaysFromNow(-5),
      },
    ],
    payments: [
      {
        id: 'pay-1',
        receiptNo: 'RCP-2026-0001',
        memberId: 'VTX-2026-0001',
        memberName: 'Aarav Sharma',
        planId: 'plan-half-yearly',
        planName: 'Half Yearly',
        amountDue: 399,
        amountPaid: 399,
        discountAmount: 0,
        paymentMethod: 'Online Payment Gateway',
        paymentType: 'Full',
        status: 'Verified',
        transactionRef: 'TXN-884102',
        notes: 'Full 6-month settlement',
        date: isoDaysFromNow(-120),
        verifiedBy: 'Club Reception',
      },
      {
        id: 'pay-2',
        receiptNo: 'RCP-2026-0002',
        memberId: 'VTX-2026-0002',
        memberName: 'Sophia Chen',
        planId: 'plan-quarterly',
        planName: 'Quarterly',
        amountDue: 219,
        amountPaid: 219,
        discountAmount: 0,
        paymentMethod: 'UPI',
        paymentType: 'Full',
        status: 'Verified',
        transactionRef: 'UPI-552190',
        notes: 'Quarterly plan paid',
        date: isoDaysFromNow(-85),
        verifiedBy: 'Club Reception',
      },
      {
        id: 'pay-3',
        receiptNo: 'RCP-2026-0003',
        memberId: 'VTX-2026-0005',
        memberName: 'Ethan Brooks',
        planId: 'plan-pt',
        planName: 'Personal Training',
        amountDue: 299,
        amountPaid: 150,
        discountAmount: 0,
        paymentMethod: 'Bank Transfer',
        paymentType: 'Partial',
        status: 'Pending',
        transactionRef: 'NEFT-90411',
        notes: 'First installment received; $149 balance due',
        date: isoDaysFromNow(-14),
        verifiedBy: 'Pending Verification',
      },
      {
        id: 'pay-4',
        receiptNo: 'RCP-2026-0004',
        memberId: 'VTX-2026-0006',
        memberName: 'Zara Khan',
        planId: 'plan-yearly',
        planName: 'Yearly',
        amountDue: 699,
        amountPaid: 650,
        discountAmount: 49,
        paymentMethod: 'Online Payment Gateway',
        paymentType: 'Full',
        status: 'Verified',
        transactionRef: 'TXN-994012',
        notes: 'Early renewal discount applied',
        date: isoDaysFromNow(-5),
        verifiedBy: 'Club Reception',
      },
    ],
    attendance: [
      {
        id: 'att-1',
        date: today,
        memberId: 'VTX-2026-0001',
        memberName: 'Aarav Sharma',
        checkInTime: '06:42',
        checkOutTime: '07:55',
        status: 'Checked Out',
        markedBy: 'Front Desk',
      },
      {
        id: 'att-2',
        date: today,
        memberId: 'VTX-2026-0005',
        memberName: 'Ethan Brooks',
        checkInTime: '08:15',
        checkOutTime: '',
        status: 'Present',
        markedBy: 'Front Desk',
      },
      {
        id: 'att-3',
        date: today,
        memberId: 'VTX-2026-0006',
        memberName: 'Zara Khan',
        checkInTime: '17:05',
        checkOutTime: '',
        status: 'Present',
        markedBy: 'Front Desk',
      },
    ],
    workouts: [
      {
        id: 'wk-1',
        title: 'Foundational Barbell Strength (4-Day Split)',
        goal: 'Strength Training',
        difficulty: 'Intermediate',
        assignedMemberId: 'VTX-2026-0001',
        assignedMemberName: 'Aarav Sharma',
        trainerId: 'tr-coach-1',
        trainerName: 'Coach Viktor Thorne',
        scheduleDays: 'Mon · Tue · Thu · Fri',
        exercises: [
          { name: 'Back Squat (Tempo 3-1-1)', sets: '4', reps: '5', rest: '180s' },
          { name: 'Romanian Deadlift', sets: '3', reps: '8', rest: '120s' },
          { name: 'Weighted Pull-Ups', sets: '4', reps: '6–8', rest: '120s' },
          { name: 'Incline Dumbbell Press', sets: '3', reps: '10', rest: '90s' },
        ],
        notes: 'Increase top set load by 2.5 kg when all reps are completed cleanly.',
        updatedAt: isoDaysFromNow(-7),
      },
      {
        id: 'wk-2',
        title: 'Metabolic Turf & Fat Loss Block',
        goal: 'Weight Loss Programs',
        difficulty: 'Beginner',
        assignedMemberId: 'VTX-2026-0005',
        assignedMemberName: 'Ethan Brooks',
        trainerId: 'tr-coach-2',
        trainerName: 'Coach Nadia Okafor',
        scheduleDays: 'Mon · Wed · Fri · Sat',
        exercises: [
          { name: 'Heavy Sled Push (20m)', sets: '6', reps: '20m', rest: '60s' },
          { name: 'Kettlebell Goblet Squat', sets: '4', reps: '12', rest: '75s' },
          { name: 'Battle Rope Alternating Waves', sets: '5', reps: '30s', rest: '45s' },
          { name: 'Curved Treadmill Zone 2', sets: '1', reps: '20 min', rest: '-' },
        ],
        notes: 'Maintain nasal breathing during rest intervals.',
        updatedAt: isoDaysFromNow(-3),
      },
    ],
    diets: [
      {
        id: 'diet-1',
        title: 'Lean Strength Recomposition Protocol',
        goal: 'Muscle Building',
        dailyCalories: 2650,
        proteinGrams: 195,
        carbsGrams: 290,
        fatsGrams: 75,
        assignedMemberId: 'VTX-2026-0001',
        assignedMemberName: 'Aarav Sharma',
        trainerId: 'tr-coach-1',
        trainerName: 'Coach Viktor Thorne',
        meals: [
          { time: '08:00', title: 'Post-Training Fuel', items: '4 whole eggs, 80g rolled oats, blueberries, black coffee', calories: 640 },
          { time: '13:00', title: 'Midday Plate', items: '200g grilled chicken breast, 220g jasmine rice, roasted broccoli', calories: 760 },
          { time: '17:00', title: 'Afternoon Protein', items: '250g Greek yogurt, 30g whey isolate, almonds', calories: 420 },
          { time: '20:30', title: 'Evening Recovery', items: '200g wild salmon, 250g sweet potato, mixed greens with olive oil', calories: 830 },
        ],
        notes: 'Drink 3.5L water daily with 5g creatine monohydrate.',
        updatedAt: isoDaysFromNow(-6),
      },
    ],
    enquiries: [
      {
        id: 'enq-1',
        name: 'Kieran Brooks',
        phone: '+1 (415) 555-0191',
        email: 'kieran.b@example.com',
        interestedPlan: 'Half Yearly',
        message: 'Interested in touring the strength floor and discussing 6 AM personal training availability.',
        status: 'New',
        notes: '',
        createdAt: isoDaysFromNow(-1),
      },
      {
        id: 'enq-2',
        name: 'Priya Nair',
        phone: '+1 (415) 555-0192',
        email: 'priya.nair@example.com',
        interestedPlan: 'Personal Training',
        message: 'Looking for a 12-week fat loss and mobility coach twice a week.',
        status: 'Contacted',
        notes: 'Scheduled facility tour for Friday 10:00 AM.',
        createdAt: isoDaysFromNow(-3),
      },
    ],
    transactions: [
      {
        id: 'tx-1',
        type: 'Income',
        category: 'Membership Fee',
        description: 'Zara Khan — Yearly Plan (RCP-2026-0004)',
        amount: 650,
        date: isoDaysFromNow(-5),
        referenceId: 'pay-4',
        recordedBy: 'Club Reception',
      },
      {
        id: 'tx-2',
        type: 'Income',
        category: 'Personal Training',
        description: 'Ethan Brooks — PT Installment (RCP-2026-0003)',
        amount: 150,
        date: isoDaysFromNow(-14),
        referenceId: 'pay-3',
        recordedBy: 'Club Reception',
      },
      {
        id: 'tx-3',
        type: 'Income',
        category: 'Membership Fee',
        description: 'Sophia Chen — Quarterly Plan (RCP-2026-0002)',
        amount: 219,
        date: isoDaysFromNow(-85),
        referenceId: 'pay-2',
        recordedBy: 'Club Reception',
      },
      {
        id: 'tx-4',
        type: 'Income',
        category: 'Membership Fee',
        description: 'Aarav Sharma — Half Yearly Plan (RCP-2026-0001)',
        amount: 399,
        date: isoDaysFromNow(-120),
        referenceId: 'pay-1',
        recordedBy: 'Club Reception',
      },
      {
        id: 'tx-5',
        type: 'Expense',
        category: 'Rent',
        description: 'Foundry District Facility Monthly Lease',
        amount: 4200,
        date: isoDaysFromNow(-10),
        recordedBy: 'Finance Desk',
      },
      {
        id: 'tx-6',
        type: 'Expense',
        category: 'Salaries',
        description: 'Coaching Staff Payroll — Current Cycle',
        amount: 6800,
        date: isoDaysFromNow(-7),
        recordedBy: 'Finance Desk',
      },
      {
        id: 'tx-7',
        type: 'Expense',
        category: 'Equipment',
        description: 'Calibrated Plate Set & Sled Harness Maintenance',
        amount: 940,
        date: isoDaysFromNow(-4),
        recordedBy: 'Operations',
      },
      {
        id: 'tx-8',
        type: 'Income',
        category: 'Membership Fee',
        description: 'Corporate Wellness Retainer — 18 Team Passes',
        amount: 14500,
        date: isoDaysFromNow(-2),
        recordedBy: 'Operations',
      },
    ],
    notifications: [
      {
        id: 'notif-1',
        title: 'Urgent Renewal Due (2 Days)',
        message: 'Liam O’Connor (VTX-2026-0003) Monthly plan expires in 2 days.',
        type: 'Expiry Reminder',
        severity: 'urgent',
        isRead: false,
        createdAt: today,
      },
      {
        id: 'notif-2',
        title: 'Upcoming Renewal (5 Days)',
        message: 'Sophia Chen (VTX-2026-0002) Quarterly plan expires in 5 days.',
        type: 'Expiry Reminder',
        severity: 'warning',
        isRead: false,
        createdAt: today,
      },
      {
        id: 'notif-3',
        title: 'Pending Payment Verification',
        message: 'Ethan Brooks has a pending partial PT payment ($150) awaiting verification.',
        type: 'Payment',
        severity: 'warning',
        isRead: false,
        createdAt: today,
      },
      {
        id: 'notif-4',
        title: 'New Website Enquiry',
        message: 'Kieran Brooks submitted an enquiry for the Half Yearly plan.',
        type: 'Enquiry',
        severity: 'info',
        isRead: false,
        createdAt: today,
      },
    ],
    counters: {
      memberSeq: 6,
      receiptSeq: 4,
    },
  };
}

let cachedDb: GymDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

export function computeMemberStatus(
  member: Pick<MemberRecord, 'status' | 'expiryDate'>,
  warningDays = 7
): MembershipStatus {
  if (member.status === 'Pending' || member.status === 'Suspended' || member.status === 'Cancelled') {
    return member.status;
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(member.expiryDate);
  exp.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'Expired';
  if (diffDays <= warningDays) return 'Expiring Soon';
  return 'Active';
}

export async function getDb(): Promise<GymDatabase> {
  if (cachedDb) return cachedDb;
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as GymDatabase;
    // Refresh dynamic expiry statuses on load
    parsed.members = parsed.members.map((m) => ({
      ...m,
      status: computeMemberStatus(m, parsed.siteSettings?.expiryWarningDaysPrimary || 7),
    }));
    parsed.users = (parsed.users || []).map((u) => ({
      ...u,
      uid: u.uid || '',
      mustChangePassword: Boolean(u.mustChangePassword),
      role: (typeof u.role === 'string' ? u.role.toUpperCase() : 'MEMBER') as StoredUser['role'],
    }));
    cachedDb = parsed;
    return cachedDb;
  } catch {
    cachedDb = createInitialData();
    await persistDb(cachedDb);
    return cachedDb;
  }
}

export async function persistDb(db: GymDatabase): Promise<void> {
  cachedDb = db;
  writeQueue = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpPath = `${DB_PATH}.${Date.now()}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(db, null, 2), 'utf8');
    await fs.rename(tmpPath, DB_PATH);
  });
  await writeQueue;
}
