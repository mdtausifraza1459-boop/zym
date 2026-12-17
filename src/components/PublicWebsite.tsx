import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Clock,
  Dumbbell,
  Flame,
  HeartPulse,
  Instagram,
  Mail,
  MapPin,
  Menu,
  Phone,
  ShieldCheck,
  Target,
  Users,
  Utensils,
  X,
  Youtube,
  Facebook,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { MembershipPlan, SiteSettings, TrainerProfile, UserAccount } from '../types';
import { GymLocationMap } from './GymLocationMap';

export type PublicPage = 'home' | 'about' | 'facilities' | 'plans' | 'trainers' | 'contact';

interface PublicWebsiteProps {
  siteSettings: SiteSettings;
  plans: MembershipPlan[];
  trainers: TrainerProfile[];
  currentUser: UserAccount | null;
  onOpenPortal: (mode?: 'login' | 'register', preselectedPlanId?: string) => void;
  onGoToDashboard: () => void;
}

const ALL_FACILITIES = [
  {
    name: 'Weight Training',
    zone: 'Zone 01 · Free Weights',
    image: '/src/assets/images/facility_strength_zone_1797471650459.jpg',
    description:
      'Custom dumbbell runs from 2.5 kg to 75 kg, calibrated steel plates, hydraulic benches, and isolated plate-loaded machines.',
    spec: '48 Stations · Calibrated Iron',
  },
  {
    name: 'Cardio Training',
    zone: 'Zone 02 · Aerobic Lab',
    image: '/src/assets/images/facility_cardio_functional_1797471650931.jpg',
    description:
      'Non-motorized curved slat-belt treadmills, Concept2 rowers, SkiErgs, and air bikes calibrated for VO2 and Zone-2 output.',
    spec: '32 Ergometers · HR Synced',
  },
  {
    name: 'Strength Training',
    zone: 'Zone 03 · Competition Bays',
    image: '/src/assets/images/hero_gym_arena_1797471650222.jpg',
    description:
      '14 tournament power racks with deadlift platforms, competition power bars, chains, bands, and spotter-ready geometry.',
    spec: '14 Lifting Platforms',
  },
  {
    name: 'Personal Training',
    zone: 'Zone 04 · 1-on-1 Studio',
    image: '/src/assets/images/trainer_strength_coach_1797471651480.jpg',
    description:
      'Private movement screening, force-plate diagnostics, and dedicated coaching tailored to strength, sport, or rehabilitation.',
    spec: 'Dedicated Private Coaching',
  },
  {
    name: 'Weight Loss Programs',
    zone: 'Zone 05 · Metabolic Conditioning',
    image: '',
    description:
      'Structured 12-to-16 week fat-loss blocks pairing progressive resistance circuits with sustainable calorie deficit coaching.',
    spec: 'Bi-Weekly Body Comp Scans',
  },
  {
    name: 'Muscle Building',
    zone: 'Zone 06 · Hypertrophy Floor',
    image: '',
    description:
      'Biomechanically aligned prime-mover machines, cable towers, and progressive volume splits tracked inside your member portal.',
    spec: 'Periodized Hypertrophy Splits',
  },
  {
    name: 'Functional Training',
    zone: 'Zone 07 · 40m Turf Track',
    image: '',
    description:
      'Sprint sled lanes, battle ropes, gymnastics rigs, plyo boxes, and competition kettlebells built for total athletic capacity.',
    spec: '40m Sprint & Sled Turf',
  },
  {
    name: 'Group Fitness Classes',
    zone: 'Zone 08 · Studio Arena',
    image: '',
    description:
      'Coach-led small-group strength conditioning, barbell technique clinics, and high-energy metabolic engine sessions.',
    spec: 'Max 16 Athletes / Class',
  },
  {
    name: 'Diet and Nutrition Guidance',
    zone: 'Zone 09 · Nutrition Desk',
    image: '',
    description:
      'Individualized daily calorie, protein, carb, and fat prescriptions with practical meal timing schedules updated by your coach.',
    spec: 'Custom Macro Prescriptions',
  },
];

const FACILITY_ICONS: Record<string, React.ReactNode> = {
  'Weight Loss Programs': <Flame className="w-6 h-6 text-[#39FF14]" />,
  'Muscle Building': <Dumbbell className="w-6 h-6 text-[#39FF14]" />,
  'Functional Training': <Target className="w-6 h-6 text-[#39FF14]" />,
  'Group Fitness Classes': <Users className="w-6 h-6 text-[#39FF14]" />,
  'Diet and Nutrition Guidance': <Utensils className="w-6 h-6 text-[#39FF14]" />,
};

export const PublicWebsite: React.FC<PublicWebsiteProps> = ({
  siteSettings,
  plans,
  trainers,
  currentUser,
  onOpenPortal,
  onGoToDashboard,
}) => {
  const [page, setPage] = useState<PublicPage>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Enquiry Form State
  const [enqName, setEnqName] = useState('');
  const [enqPhone, setEnqPhone] = useState('');
  const [enqEmail, setEnqEmail] = useState('');
  const [enqPlan, setEnqPlan] = useState(plans[0]?.name || 'Monthly');
  const [enqMessage, setEnqMessage] = useState('');
  const [enqBusy, setEnqBusy] = useState(false);
  const [enqSuccess, setEnqSuccess] = useState('');
  const [enqError, setEnqError] = useState('');

  const navigateTo = (target: PublicPage) => {
    setPage(target);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJoinPlan = (plan: MembershipPlan) => {
    setEnqPlan(plan.name);
    onOpenPortal('register', plan.id);
  };

  const handleSubmitEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnqError('');
    setEnqSuccess('');
    setEnqBusy(true);
    try {
      await apiFetch('/api/public/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          name: enqName,
          phone: enqPhone,
          email: enqEmail,
          interestedPlan: enqPlan,
          message: enqMessage,
        }),
      });
      setEnqSuccess('Enquiry received. Our membership concierge will contact you shortly.');
      setEnqName('');
      setEnqPhone('');
      setEnqEmail('');
      setEnqMessage('');
    } catch (err) {
      setEnqError(err instanceof Error ? err.message : 'Unable to send enquiry');
    } finally {
      setEnqBusy(false);
    }
  };

  const currency = siteSettings.currencySymbol || '$';

  const renderEnquiryBlock = () => (
    <section className="py-16 lg:py-24 border-t border-[#1D2522]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
            <div>
              <p className="text-xs font-medium text-[#39FF14] tracking-wide mb-2">
                Visit & Consultation
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F2F5F3] leading-tight">
                Book a Facility Tour or Membership Consultation
              </h2>
              <p className="text-sm text-[#A1ABA6] mt-3 leading-relaxed">
                Speak directly with our coaching and membership team about training programs, corporate passes, or personal training schedules.
              </p>
            </div>

            <div className="rounded-xl bg-[#121715] border border-[#222B27] p-5 space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#39FF14] shrink-0 mt-1" />
                <div>
                  <p className="font-medium text-[#F2F5F3]">{siteSettings.address}</p>
                  <p className="text-xs text-[#A1ABA6]">{siteSettings.city}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#39FF14] shrink-0" />
                <span className="font-mono-num text-[#F2F5F3]">{siteSettings.phone}</span>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#39FF14] shrink-0" />
                <span className="text-[#F2F5F3]">{siteSettings.email}</span>
              </div>
              <div className="flex items-center gap-3">
                <Clock className="w-4 h-4 text-[#39FF14] shrink-0" />
                <span className="text-xs text-[#A1ABA6]">{siteSettings.openingHours}</span>
              </div>
            </div>

            <GymLocationMap siteSettings={siteSettings} />
          </div>

          <div className="lg:col-span-7">
            <div className="h-full rounded-2xl bg-[#121715] border border-[#222B27] p-6 sm:p-8">
              <h3 className="font-display text-2xl font-bold text-[#F2F5F3]">Send an Enquiry</h3>
              <p className="text-xs text-[#A1ABA6] mt-1">
                Every submission routes directly to the club reception & owner desk.
              </p>

              {enqSuccess && (
                <div className="mt-4 p-3.5 rounded-lg bg-[#39FF14]/10 border border-[#39FF14]/40 text-sm text-[#39FF14]">
                  {enqSuccess}
                </div>
              )}
              {enqError && (
                <div className="mt-4 p-3.5 rounded-lg bg-red-500/10 border border-red-500/40 text-sm text-red-300">
                  {enqError}
                </div>
              )}

              <form onSubmit={handleSubmitEnquiry} className="mt-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Full Name</label>
                    <input
                      type="text"
                      required
                      value={enqName}
                      onChange={(e) => setEnqName(e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Phone Number</label>
                    <input
                      type="tel"
                      required
                      value={enqPhone}
                      onChange={(e) => setEnqPhone(e.target.value)}
                      placeholder="+1 (415) 555-0182"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Email Address</label>
                    <input
                      type="email"
                      required
                      value={enqEmail}
                      onChange={(e) => setEnqEmail(e.target.value)}
                      placeholder="alex@example.com"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Interested Membership</label>
                    <select
                      value={enqPlan}
                      onChange={(e) => setEnqPlan(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={p.name}>
                          {p.name} ({currency}
                          {p.price} · {p.durationLabel})
                        </option>
                      ))}
                      <option value="Corporate / Group">Corporate / Group</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#A1ABA6] mb-1.5">Goals & Message</label>
                  <textarea
                    rows={5}
                    required
                    value={enqMessage}
                    onChange={(e) => setEnqMessage(e.target.value)}
                    placeholder="Share your training goals, preferred workout schedule, or coaching questions..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B0A] border border-[#222B27] text-sm text-[#F2F5F3] focus:outline-none focus:border-[#39FF14]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={enqBusy}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#39FF14] text-[#080B0A] font-semibold text-sm hover:bg-[#32e010] transition-colors disabled:opacity-60"
                >
                  {enqBusy ? 'Submitting...' : 'Submit Enquiry'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );

  return (
    <div className="min-h-screen bg-[#080B0A] text-[#F2F5F3] flex flex-col">
      {/* Top Bar — Strict 3-Zone Contract */}
      <header className="sticky top-0 z-40 bg-[#080B0A]/90 backdrop-blur-md border-b border-[#1D2522]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand wordmark */}
          <button
            onClick={() => navigateTo('home')}
            className="font-display text-2xl font-bold tracking-tight text-[#F2F5F3] hover:text-[#39FF14] transition-colors whitespace-nowrap shrink-0"
          >
            {siteSettings.logoText || siteSettings.gymName}
          </button>

          {/* Zone 2: 5 single-line navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A1ABA6]">
            {(
              [
                ['about', 'About'],
                ['facilities', 'Facilities'],
                ['plans', 'Plans'],
                ['trainers', 'Trainers'],
                ['contact', 'Contact'],
              ] as [PublicPage, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => navigateTo(key)}
                className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 ${
                  page === key
                    ? 'text-[#39FF14] border-b border-[#39FF14]'
                    : 'hover:text-[#F2F5F3]'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            {currentUser ? (
              <button
                onClick={onGoToDashboard}
                className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#080B0A] text-xs font-semibold hover:bg-[#32e010] transition-colors whitespace-nowrap shrink-0"
              >
                Open Dashboard
              </button>
            ) : (
              <button
                onClick={() => onOpenPortal('login')}
                className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#080B0A] text-xs font-semibold hover:bg-[#32e010] transition-colors whitespace-nowrap shrink-0"
              >
                Member Portal
              </button>
            )}
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-[#A1ABA6] hover:text-[#F2F5F3]"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#1D2522] bg-[#080B0A] px-4 py-3 space-y-1">
            {(
              [
                ['home', 'Home'],
                ['about', 'About Us'],
                ['facilities', 'Facilities'],
                ['plans', 'Membership Plans'],
                ['trainers', 'Trainer Profiles'],
                ['contact', 'Contact & Enquiry'],
              ] as [PublicPage, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => navigateTo(key)}
                className={`block w-full text-left px-3 py-2 rounded-lg text-sm font-medium ${
                  page === key ? 'bg-[#121715] text-[#39FF14]' : 'text-[#A1ABA6]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* ================= HOME PAGE ================= */}
        {page === 'home' && (
          <>
            {/* Hero Section */}
            <section className="relative min-h-[78vh] flex items-center overflow-hidden border-b border-[#1D2522]">
              <img
                src="/src/assets/images/hero_gym_arena_1797471650222.jpg"
                alt={siteSettings.gymName}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#080B0A] via-[#080B0A]/80 to-[#080B0A]/35" />
              <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 w-full">
                <div className="max-w-2xl">
                  <p className="text-sm font-medium text-[#39FF14] mb-3">
                    {siteSettings.gymName} · {siteSettings.city}
                  </p>
                  <h1 className="font-display text-4xl sm:text-6xl font-bold text-[#F2F5F3] leading-[1.03] [text-wrap:balance]">
                    {siteSettings.heroTitle}
                  </h1>
                  <p className="text-base sm:text-lg text-[#C9D1CD] mt-5 leading-relaxed max-w-xl">
                    {siteSettings.heroSubtitle}
                  </p>
                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <button
                      onClick={() => onOpenPortal('register')}
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#39FF14] text-[#080B0A] font-semibold text-sm hover:bg-[#32e010] transition-colors whitespace-nowrap"
                    >
                      Join Now
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => navigateTo('plans')}
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#121715]/90 border border-[#2C3833] text-[#F2F5F3] font-medium text-sm hover:border-[#39FF14] transition-colors whitespace-nowrap"
                    >
                      Explore Membership
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Full-Width 4-Metric Benchmark Strip */}
            <section className="bg-[#121715] border-b border-[#1D2522]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6">
                {siteSettings.achievements.map((item) => (
                  <div key={item.label}>
                    <div className="font-display text-3xl sm:text-4xl font-bold text-[#39FF14] tabular-nums">
                      {item.value}
                    </div>
                    <div className="text-sm font-semibold text-[#F2F5F3] mt-1">{item.label}</div>
                    <div className="text-xs text-[#A1ABA6] mt-0.5">{item.detail}</div>
                  </div>
                ))}
              </div>
            </section>

            {/* Intro & Why Choose Us */}
            <section className="py-16 lg:py-24">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                  <div className="lg:col-span-5">
                    <p className="text-xs font-medium text-[#39FF14] mb-2">Why Choose Our Gym</p>
                    <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F2F5F3] leading-tight">
                      Built for Serious Consistency and Real Performance
                    </h2>
                    <p className="text-sm text-[#A1ABA6] mt-4 leading-relaxed">
                      {siteSettings.aboutStory}
                    </p>
                    <button
                      onClick={() => navigateTo('about')}
                      className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#39FF14] hover:underline"
                    >
                      Read our full story
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {siteSettings.whyChooseUs.map((item, idx) => (
                      <div
                        key={item.title}
                        className="rounded-xl bg-[#121715] border border-[#222B27] p-6"
                      >
                        <div className="font-mono-num text-xs text-[#39FF14] mb-2">
                          0{idx + 1}
                        </div>
                        <h3 className="text-base font-semibold text-[#F2F5F3]">{item.title}</h3>
                        <p className="text-sm text-[#A1ABA6] mt-2 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Featured Facilities */}
            <section className="py-16 lg:py-20 bg-[#0D1110] border-y border-[#1D2522]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                  <div>
                    <p className="text-xs font-medium text-[#39FF14] mb-2">Training Infrastructure</p>
                    <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F2F5F3]">
                      Featured Facilities & Specialized Zones
                    </h2>
                  </div>
                  <button
                    onClick={() => navigateTo('facilities')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#39FF14] hover:underline whitespace-nowrap"
                  >
                    View all 9 facilities
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {ALL_FACILITIES.slice(0, 3).map((fac) => (
                    <div
                      key={fac.name}
                      className="rounded-xl overflow-hidden bg-[#121715] border border-[#222B27] flex flex-col"
                    >
                      <div className="aspect-[4/3] bg-[#080B0A] overflow-hidden">
                        <img
                          src={fac.image}
                          alt={fac.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                        />
                      </div>
                      <div className="p-6 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="text-xs text-[#A1ABA6] mb-1">
                            {fac.zone} · {fac.spec}
                          </div>
                          <h3 className="text-lg font-semibold text-[#F2F5F3]">{fac.name}</h3>
                          <p className="text-sm text-[#A1ABA6] mt-2 leading-relaxed">
                            {fac.description}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Popular Membership Plans */}
            <section className="py-16 lg:py-24">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                  <div>
                    <p className="text-xs font-medium text-[#39FF14] mb-2">Membership Packages</p>
                    <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F2F5F3]">
                      Transparent Plans for Every Training Horizon
                    </h2>
                  </div>
                  <button
                    onClick={() => navigateTo('plans')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#39FF14] hover:underline whitespace-nowrap"
                  >
                    Compare all {plans.length} packages
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {plans.slice(0, 3).map((plan) => (
                    <div
                      key={plan.id}
                      className={`rounded-xl p-6 flex flex-col justify-between border ${
                        plan.isPopular
                          ? 'bg-[#151D1A] border-[#39FF14]'
                          : 'bg-[#121715] border-[#222B27]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs text-[#A1ABA6] mb-2">
                          <span>{plan.durationLabel}</span>
                          {plan.discountPercent > 0 && (
                            <span className="font-mono-num text-[#39FF14]">
                              Save {plan.discountPercent}%
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-2xl font-bold text-[#F2F5F3]">{plan.name}</h3>
                        <div className="mt-3 flex items-baseline gap-1.5">
                          <span className="font-display text-4xl font-bold text-[#39FF14] tabular-nums">
                            {currency}
                            {plan.price}
                          </span>
                          <span className="text-xs text-[#A1ABA6]">/ {plan.durationLabel}</span>
                        </div>
                        <p className="text-sm text-[#A1ABA6] mt-3">{plan.description}</p>
                        <ul className="mt-5 space-y-2 text-sm text-[#D6DDD9]">
                          {plan.benefits.map((b) => (
                            <li key={b} className="flex items-start gap-2">
                              <Check className="w-4 h-4 text-[#39FF14] shrink-0 mt-0.5" />
                              <span>{b}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <button
                        onClick={() => handleJoinPlan(plan)}
                        className={`mt-6 w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors ${
                          plan.isPopular
                            ? 'bg-[#39FF14] text-[#080B0A] hover:bg-[#32e010]'
                            : 'bg-[#1D2522] text-[#F2F5F3] hover:bg-[#39FF14] hover:text-[#080B0A]'
                        }`}
                      >
                        Join Now
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Expert Trainers */}
            <section className="py-16 lg:py-20 bg-[#0D1110] border-y border-[#1D2522]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                  <div>
                    <p className="text-xs font-medium text-[#39FF14] mb-2">Coaching Faculty</p>
                    <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F2F5F3]">
                      Certified Strength & Conditioning Coaches
                    </h2>
                  </div>
                  <button
                    onClick={() => navigateTo('trainers')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#39FF14] hover:underline whitespace-nowrap"
                  >
                    Full trainer profiles
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {trainers.map((tr) => (
                    <div
                      key={tr.id}
                      className="rounded-xl overflow-hidden bg-[#121715] border border-[#222B27] flex flex-col"
                    >
                      <div className="aspect-[3/4] bg-[#080B0A] flex items-center justify-center overflow-hidden">
                        {tr.photoUrl ? (
                          <img
                            src={tr.photoUrl}
                            alt={tr.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#171E1B] to-[#080B0A]">
                            <span className="font-display text-5xl font-bold text-[#39FF14]">
                              {tr.name
                                .replace('Coach ', '')
                                .split(' ')
                                .map((s) => s[0])
                                .join('')}
                            </span>
                            <span className="text-xs text-[#A1ABA6] mt-2">{tr.specialization}</span>
                          </div>
                        )}
                      </div>
                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="text-xs text-[#A1ABA6]">
                            {tr.experienceYears} yrs exp · {tr.ptAvailable ? 'PT Open' : 'Floor Coach'}
                          </div>
                          <h3 className="text-base font-semibold text-[#F2F5F3] mt-1">{tr.name}</h3>
                          <p className="text-xs text-[#39FF14] mt-0.5">{tr.specialization}</p>
                          <p className="text-xs text-[#A1ABA6] mt-2">{tr.qualifications}</p>
                        </div>
                        <p className="text-xs font-mono-num text-[#6B7671] mt-3 pt-3 border-t border-[#1D2522]">
                          {tr.availableTimings}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Transformations & Testimonials */}
            <section className="py-16 lg:py-24">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
                {/* Transformations */}
                <div>
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch mb-10">
                    <div className="lg:col-span-5 flex flex-col justify-center">
                      <p className="text-xs font-medium text-[#39FF14] mb-2">Verified Member Results</p>
                      <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F2F5F3]">
                        Measured Before & After Transformations
                      </h2>
                      <p className="text-sm text-[#A1ABA6] mt-3 leading-relaxed">
                        Tracked body composition scans, strength progression benchmarks, and coach-supervised adherence.
                      </p>
                    </div>
                    <div className="lg:col-span-7 rounded-xl overflow-hidden border border-[#222B27] aspect-[16/9]">
                      <img
                        src="/src/assets/images/transformation_showcase_1797471651966.jpg"
                        alt="Athlete chalking hands before heavy lift"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {siteSettings.transformations.map((tr) => (
                      <div key={tr.id} className="rounded-xl bg-[#121715] border border-[#222B27] p-6">
                        <div className="text-xs text-[#A1ABA6] mb-1">
                          {tr.duration} · {tr.program}
                        </div>
                        <h3 className="text-lg font-semibold text-[#F2F5F3]">{tr.memberName}</h3>
                        <div className="mt-4 pt-4 border-t border-[#1D2522] grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <span className="text-[#6B7671] block">Before</span>
                            <span className="font-mono-num text-[#A1ABA6] font-medium">{tr.beforeMetric}</span>
                          </div>
                          <div>
                            <span className="text-[#6B7671] block">After</span>
                            <span className="font-mono-num text-[#39FF14] font-semibold">{tr.afterMetric}</span>
                          </div>
                        </div>
                        <p className="text-xs text-[#A1ABA6] mt-3 leading-relaxed">{tr.summary}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Member Testimonials */}
                <div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F5F3] mb-6">
                    Member Outcomes & Testimonials
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {siteSettings.testimonials.map((t) => (
                      <div key={t.id} className="rounded-xl bg-[#121715] border border-[#222B27] p-6 flex flex-col justify-between">
                        <div>
                          <p className="text-xs font-medium text-[#39FF14] mb-2">{t.outcome}</p>
                          <p className="text-sm text-[#D6DDD9] leading-relaxed">“{t.quote}”</p>
                        </div>
                        <div className="mt-5 pt-4 border-t border-[#1D2522]">
                          <p className="text-sm font-semibold text-[#F2F5F3]">{t.name}</p>
                          <p className="text-xs text-[#A1ABA6]">{t.role}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Gym Gallery */}
                <div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F5F3] mb-6">
                    Facility Gallery
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      {
                        src: '/src/assets/images/hero_gym_arena_1797471650222.jpg',
                        caption: 'Main Strength Arena',
                      },
                      {
                        src: '/src/assets/images/facility_strength_zone_1797471650459.jpg',
                        caption: 'Calibrated Free Weight Floor',
                      },
                      {
                        src: '/src/assets/images/facility_cardio_functional_1797471650931.jpg',
                        caption: '40m Turf & Conditioning Bay',
                      },
                      {
                        src: '/src/assets/images/transformation_showcase_1797471651966.jpg',
                        caption: 'Olympic Lifting Platforms',
                      },
                    ].map((g) => (
                      <div key={g.caption} className="rounded-xl overflow-hidden bg-[#121715] border border-[#222B27]">
                        <div className="aspect-[4/3] overflow-hidden">
                          <img
                            src={g.src}
                            alt={g.caption}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <p className="px-4 py-2.5 text-xs font-medium text-[#A1ABA6]">{g.caption}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {renderEnquiryBlock()}
          </>
        )}

        {/* ================= ABOUT US PAGE ================= */}
        {page === 'about' && (
          <section className="py-16 lg:py-24">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
              <div className="max-w-3xl">
                <p className="text-xs font-medium text-[#39FF14] mb-2">About {siteSettings.gymName}</p>
                <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#F2F5F3]">
                  Engineering Long-Term Strength, Conditioning & Athletic Longevity
                </h1>
                <p className="text-base text-[#A1ABA6] mt-5 leading-relaxed">{siteSettings.aboutStory}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="rounded-xl bg-[#121715] border border-[#222B27] p-7">
                  <Target className="w-6 h-6 text-[#39FF14] mb-3" />
                  <h2 className="font-display text-2xl font-bold text-[#F2F5F3]">Our Mission</h2>
                  <p className="text-sm text-[#A1ABA6] mt-3 leading-relaxed">{siteSettings.mission}</p>
                </div>
                <div className="rounded-xl bg-[#121715] border border-[#222B27] p-7">
                  <Award className="w-6 h-6 text-[#39FF14] mb-3" />
                  <h2 className="font-display text-2xl font-bold text-[#F2F5F3]">Our Vision</h2>
                  <p className="text-sm text-[#A1ABA6] mt-3 leading-relaxed">{siteSettings.vision}</p>
                </div>
              </div>

              <div className="rounded-2xl bg-[#121715] border border-[#222B27] p-8 grid grid-cols-2 lg:grid-cols-4 gap-6">
                {siteSettings.achievements.map((a) => (
                  <div key={a.label}>
                    <div className="font-display text-4xl font-bold text-[#39FF14] tabular-nums">{a.value}</div>
                    <div className="text-sm font-semibold text-[#F2F5F3] mt-1">{a.label}</div>
                    <div className="text-xs text-[#A1ABA6] mt-1">{a.detail}</div>
                  </div>
                ))}
              </div>

              <div>
                <h2 className="font-display text-3xl font-bold text-[#F2F5F3] mb-6">
                  Facilities, Equipment & Why Members Stay
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {siteSettings.whyChooseUs.map((w) => (
                    <div key={w.title} className="rounded-xl bg-[#121715] border border-[#222B27] p-6">
                      <ShieldCheck className="w-5 h-5 text-[#39FF14] mb-2" />
                      <h3 className="text-base font-semibold text-[#F2F5F3]">{w.title}</h3>
                      <p className="text-sm text-[#A1ABA6] mt-2 leading-relaxed">{w.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ================= FACILITIES PAGE ================= */}
        {page === 'facilities' && (
          <section className="py-16 lg:py-24">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-2xl mb-12">
                <p className="text-xs font-medium text-[#39FF14] mb-2">9 Specialized Training Programs</p>
                <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#F2F5F3]">
                  Facilities & Training Divisions
                </h1>
                <p className="text-sm text-[#A1ABA6] mt-3 leading-relaxed">
                  Every training methodology under one roof—backed by calibrated equipment and dedicated coaching zones.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {ALL_FACILITIES.map((fac) => (
                  <div
                    key={fac.name}
                    className="rounded-xl overflow-hidden bg-[#121715] border border-[#222B27] flex flex-col"
                  >
                    {fac.image ? (
                      <div className="aspect-[4/3] bg-[#080B0A] overflow-hidden">
                        <img
                          src={fac.image}
                          alt={fac.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="aspect-[4/3] bg-gradient-to-br from-[#17201C] via-[#101513] to-[#080B0A] p-6 flex flex-col justify-between border-b border-[#222B27]">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono-num text-[#A1ABA6]">{fac.zone}</span>
                          {FACILITY_ICONS[fac.name] || <HeartPulse className="w-6 h-6 text-[#39FF14]" />}
                        </div>
                        <div>
                          <div className="font-display text-3xl font-bold text-[#F2F5F3]">{fac.name}</div>
                          <div className="text-xs text-[#39FF14] mt-1">{fac.spec}</div>
                        </div>
                      </div>
                    )}
                    <div className="p-6 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="text-xs text-[#A1ABA6] mb-1">
                          {fac.zone} · {fac.spec}
                        </div>
                        <h3 className="text-lg font-semibold text-[#F2F5F3]">{fac.name}</h3>
                        <p className="text-sm text-[#A1ABA6] mt-2 leading-relaxed">{fac.description}</p>
                      </div>
                      <button
                        onClick={() => navigateTo('plans')}
                        className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#39FF14] hover:underline"
                      >
                        See eligible plans <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ================= MEMBERSHIP PLANS PAGE ================= */}
        {page === 'plans' && (
          <section className="py-16 lg:py-24">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-2xl mb-12">
                <p className="text-xs font-medium text-[#39FF14] mb-2">Membership Tiers</p>
                <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#F2F5F3]">
                  All Membership Plans & Custom Packages
                </h1>
                <p className="text-sm text-[#A1ABA6] mt-3">
                  Plans update live from club administration. Select any package to register or enquire.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {plans.map((plan) => (
                  <div
                    key={plan.id}
                    className={`rounded-xl p-6 flex flex-col justify-between border ${
                      plan.isPopular ? 'bg-[#151D1A] border-[#39FF14]' : 'bg-[#121715] border-[#222B27]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs text-[#A1ABA6] mb-2">
                        <span>
                          {plan.durationLabel} · {plan.durationDays} Days
                        </span>
                        {plan.discountPercent > 0 && (
                          <span className="font-mono-num text-[#39FF14]">
                            {plan.discountPercent}% Discount
                          </span>
                        )}
                      </div>
                      <h3 className="font-display text-2xl font-bold text-[#F2F5F3]">{plan.name}</h3>
                      <div className="mt-3 flex items-baseline gap-1.5">
                        <span className="font-display text-4xl font-bold text-[#39FF14] tabular-nums">
                          {currency}
                          {plan.price}
                        </span>
                        <span className="text-xs text-[#A1ABA6]">/ {plan.durationLabel}</span>
                      </div>
                      <p className="text-sm text-[#A1ABA6] mt-3">{plan.description}</p>

                      <div className="mt-5 pt-4 border-t border-[#1D2522]">
                        <p className="text-xs font-semibold text-[#F2F5F3] mb-2">Included Benefits</p>
                        <ul className="space-y-1.5 text-xs text-[#D6DDD9]">
                          {plan.benefits.map((b) => (
                            <li key={b} className="flex items-start gap-2">
                              <Check className="w-3.5 h-3.5 text-[#39FF14] shrink-0 mt-0.5" />
                              <span>{b}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {plan.facilities.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-[#1D2522]">
                          <p className="text-xs font-semibold text-[#F2F5F3] mb-1.5">Available Facilities</p>
                          <p className="text-xs text-[#A1ABA6] leading-relaxed">
                            {plan.facilities.join(' · ')}
                          </p>
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => handleJoinPlan(plan)}
                      className={`mt-6 w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors ${
                        plan.isPopular
                          ? 'bg-[#39FF14] text-[#080B0A] hover:bg-[#32e010]'
                          : 'bg-[#1D2522] text-[#F2F5F3] hover:bg-[#39FF14] hover:text-[#080B0A]'
                      }`}
                    >
                      Join Now
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ================= TRAINER PROFILES PAGE ================= */}
        {page === 'trainers' && (
          <section className="py-16 lg:py-24">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-2xl mb-12">
                <p className="text-xs font-medium text-[#39FF14] mb-2">Coaching Team</p>
                <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#F2F5F3]">
                  Trainer Profiles & Personal Coaching
                </h1>
                <p className="text-sm text-[#A1ABA6] mt-3">
                  Credentials, training specializations, floor hours, and 1-on-1 personal training availability.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {trainers.map((tr) => (
                  <div
                    key={tr.id}
                    className="rounded-xl overflow-hidden bg-[#121715] border border-[#222B27] grid grid-cols-1 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-5 bg-[#080B0A] min-h-[240px] flex items-center justify-center">
                      {tr.photoUrl ? (
                        <img
                          src={tr.photoUrl}
                          alt={tr.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#171E1B] to-[#080B0A]">
                          <span className="font-display text-5xl font-bold text-[#39FF14]">
                            {tr.name
                              .replace('Coach ', '')
                              .split(' ')
                              .map((s) => s[0])
                              .join('')}
                          </span>
                          <span className="text-xs text-[#A1ABA6] mt-2">{tr.specialization}</span>
                        </div>
                      )}
                    </div>
                    <div className="sm:col-span-7 p-6 flex flex-col justify-between space-y-4">
                      <div>
                        <div className="text-xs text-[#A1ABA6] mb-1">
                          {tr.experienceYears} Years Experience ·{' '}
                          <span className={tr.ptAvailable ? 'text-[#39FF14]' : 'text-[#A1ABA6]'}>
                            {tr.ptAvailable ? 'PT Available' : 'Group / Floor Only'}
                          </span>
                        </div>
                        <h2 className="font-display text-2xl font-bold text-[#F2F5F3]">{tr.name}</h2>
                        <p className="text-xs font-medium text-[#39FF14] mt-0.5">{tr.specialization}</p>
                        <p className="text-xs text-[#A1ABA6] mt-2">{tr.qualifications}</p>
                        <p className="text-sm text-[#D6DDD9] mt-3 leading-relaxed">{tr.bio}</p>
                      </div>
                      <div className="pt-3 border-t border-[#1D2522] flex items-center justify-between text-xs">
                        <span className="font-mono-num text-[#A1ABA6]">{tr.availableTimings}</span>
                        <button
                          onClick={() => navigateTo('contact')}
                          className="font-semibold text-[#39FF14] hover:underline whitespace-nowrap"
                        >
                          Book Consult
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ================= CONTACT & ENQUIRY PAGE ================= */}
        {page === 'contact' && renderEnquiryBlock()}
      </main>

      {/* Quiet Branded Footer */}
      <footer className="bg-[#080B0A] border-t border-[#1D2522] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8 text-sm">
          <div className="md:col-span-2">
            <div className="font-display text-2xl font-bold text-[#F2F5F3]">
              {siteSettings.logoText || siteSettings.gymName}
            </div>
            <p className="text-xs text-[#A1ABA6] mt-2 max-w-md leading-relaxed">
              {siteSettings.tagline}
            </p>
            <div className="flex items-center gap-4 mt-4 text-[#A1ABA6]">
              <a
                href={siteSettings.socialLinks.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="hover:text-[#39FF14] transition-colors"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href={siteSettings.socialLinks.youtube}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube"
                className="hover:text-[#39FF14] transition-colors"
              >
                <Youtube className="w-4 h-4" />
              </a>
              <a
                href={siteSettings.socialLinks.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="hover:text-[#39FF14] transition-colors"
              >
                <Facebook className="w-4 h-4" />
              </a>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-[#F2F5F3] mb-3">Navigation</h4>
            <ul className="space-y-2 text-xs text-[#A1ABA6]">
              <li>
                <button onClick={() => navigateTo('about')} className="hover:text-[#39FF14]">
                  About Us
                </button>
              </li>
              <li>
                <button onClick={() => navigateTo('facilities')} className="hover:text-[#39FF14]">
                  Facilities
                </button>
              </li>
              <li>
                <button onClick={() => navigateTo('plans')} className="hover:text-[#39FF14]">
                  Membership Plans
                </button>
              </li>
              <li>
                <button onClick={() => navigateTo('trainers')} className="hover:text-[#39FF14]">
                  Trainer Profiles
                </button>
              </li>
              <li>
                <button onClick={() => navigateTo('contact')} className="hover:text-[#39FF14]">
                  Contact & Enquiry
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-[#F2F5F3] mb-3">Contact & Hours</h4>
            <div className="space-y-1.5 text-xs text-[#A1ABA6]">
              <p>{siteSettings.address}</p>
              <p>{siteSettings.city}</p>
              <p className="font-mono-num text-[#F2F5F3] pt-1">{siteSettings.phone}</p>
              <p>{siteSettings.email}</p>
              <p className="pt-1 text-[#6B7671]">{siteSettings.openingHours}</p>
            </div>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 pt-6 border-t border-[#1D2522] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#6B7671]">
          <span>
            © {new Date().getFullYear()} {siteSettings.gymName}. All rights reserved.
          </span>
          <span>Strength · Conditioning · Performance</span>
        </div>
      </footer>
    </div>
  );
};
