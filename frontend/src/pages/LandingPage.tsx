import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  Car,
  FileSearch,
  GitCompareArrows,
  MailCheck,
  Mic,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';

const FEATURES = [
  {
    icon: <Car className="h-5 w-5 text-[#007FA8]" />,
    bg: 'bg-[#EAF4F9]',
    title: 'Explore Hyundai cars',
    desc: 'Ask about specs, features, trims, and safety across the Hyundai lineup in plain English.',
  },
  {
    icon: <GitCompareArrows className="h-5 w-5 text-[#002C5F]" />,
    bg: 'bg-[#EEF2F7]',
    title: 'Clear comparisons',
    desc: 'Compare Alcazar vs Creta, Creta Electric vs Ioniq 5, or trims side by side.',
  },
  {
    icon: <Mic className="h-5 w-5 text-[#008B9A]" />,
    bg: 'bg-[#E6F5F7]',
    title: 'Voice & text chat',
    desc: 'Type naturally or tap the microphone to ask your question and listen to replies.',
  },
  {
    icon: <ShieldCheck className="h-5 w-5 text-[#007FA8]" />,
    bg: 'bg-[#EAF4F9]',
    title: 'Hyundai-focused',
    desc: 'Stays centered strictly on Hyundai cars so every answer is relevant to your search.',
  },
  {
    icon: <BookOpenCheck className="h-5 w-5 text-[#002C5F]" />,
    bg: 'bg-[#EEF2F7]',
    title: 'Brochure citations',
    desc: 'Verified details link straight back to the matching official brochure page.',
  },
  {
    icon: <MailCheck className="h-5 w-5 text-[#008B9A]" />,
    bg: 'bg-[#E6F5F7]',
    title: 'Private accounts',
    desc: 'Simple email verification keeps your saved chats and uploaded brochures private.',
  },
];

const STEPS = [
  {
    num: '01',
    icon: <UploadCloud className="h-5 w-5 text-[#007FA8]" />,
    title: '14 brochures ready',
    desc: 'Start immediately with preloaded Hyundai brochures or upload your own PDFs.',
  },
  {
    num: '02',
    icon: <FileSearch className="h-5 w-5 text-[#002C5F]" />,
    title: 'Ask naturally',
    desc: 'Chat or speak like you would with a friendly showroom advisor.',
  },
  {
    num: '03',
    icon: <BookOpenCheck className="h-5 w-5 text-[#008B9A]" />,
    title: 'Compare with confidence',
    desc: 'See clear takeaways, clean tables, and exact brochure page references.',
  },
];

const LINEUP = [
  'Alcazar',
  'Aura',
  'Bayon',
  'Creta',
  'Creta Electric',
  'Creta N Line',
  'Exter',
  'Grand i10 Nios',
  'Ioniq 5',
  'Venue',
  'Venue N Line',
  'Verna',
  'i20',
  'i20 N Line',
];

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-slate-800">
      {/* Minimal Light Header */}
      <header className="sticky top-0 z-40 border-b border-[#ECEFF3] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <div>
              <p className="text-[13px] font-extrabold leading-tight tracking-[0.08em] text-[#002C5F]">
                HYUNDAI
              </p>
              <p className="text-[10px] font-medium text-slate-500">Showroom Assistant</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-[13px] font-medium text-slate-600 md:flex">
            <a href="#features" className="transition hover:text-[#002C5F]">
              Features
            </a>
            <a href="#how-it-works" className="transition hover:text-[#002C5F]">
              How it works
            </a>
            <a href="#lineup" className="transition hover:text-[#002C5F]">
              Lineup
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="rounded-full border border-[#E6EAF0] bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:text-[#002C5F] sm:text-[13px]"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#061325] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#002C5F] sm:text-[13px]"
            >
              Get started <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Clean Light Hero with Subtle Hyundai Glow */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#F7F9FC] via-white to-white">
        <div className="pointer-events-none absolute -right-24 top-0 h-[420px] w-[420px] rounded-full bg-[#00AAD2]/[0.08] blur-[100px]" />
        <div className="pointer-events-none absolute -left-24 bottom-0 h-[360px] w-[360px] rounded-full bg-[#002C5F]/[0.05] blur-[90px]" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-[1.12fr_0.88fr] lg:py-24">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EAF0] bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#002C5F] shadow-[0_1px_4px_rgba(15,23,42,0.04)]">
              <Sparkles className="h-3.5 w-3.5 text-[#007FA8]" />
              Explore. Compare. Choose your Hyundai.
            </span>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-slate-900 sm:text-5xl lg:text-[52px]">
              A simpler way to explore{' '}
              <span className="text-[#002C5F]">Hyundai.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-[17px]">
              Your friendly Hyundai Assistant preloaded with 14 official brochures — check
              specifications, compare models side by side, and ask questions by voice or chat.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-full bg-[#061325] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#002C5F]"
              >
                Create free account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-full border border-[#E6EAF0] bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:text-[#002C5F]"
              >
                Sign in
              </Link>
            </div>
          </div>

          {/* Clean Light Preview Card */}
          <div className="animate-fade-up rounded-3xl border border-[#ECEFF3] bg-white p-6 shadow-[0_16px_48px_rgba(15,23,42,0.06)]">
            <div className="mb-4 flex items-center justify-between border-b border-[#F0F2F6] pb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Sample chat
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Brochure verified
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-[#061325] px-4 py-2.5 font-medium text-white">
                Compare Alcazar and Creta engines, seating, and safety.
              </div>
              <div className="rounded-2xl rounded-tl-sm border border-[#ECEFF3] bg-[#FBFCFE] p-4 text-slate-700">
                <p className="text-[12.5px] leading-relaxed text-slate-700">
                  Go with <strong className="text-slate-900">Alcazar</strong> if you want 6 or 7
                  seats and extra space, or <strong className="text-slate-900">Creta</strong> for a
                  nimbler 5-seater SUV.
                </p>
                <div className="mt-3 overflow-hidden rounded-xl border border-[#E6EAF0] bg-white text-[11px]">
                  <div className="grid grid-cols-3 bg-[#F7F8FA] px-3 py-2 font-bold text-[#002C5F]">
                    <span>Spec</span>
                    <span>Alcazar</span>
                    <span>Creta</span>
                  </div>
                  <div className="grid grid-cols-3 border-t border-[#F0F2F6] px-3 py-2">
                    <span className="font-medium text-slate-500">Seating</span>
                    <span>6 / 7 Seats</span>
                    <span>5 Seats</span>
                  </div>
                  <div className="grid grid-cols-3 border-t border-[#F0F2F6] px-3 py-2">
                    <span className="font-medium text-slate-500">Wheelbase</span>
                    <span>2,760 mm</span>
                    <span>2,610 mm</span>
                  </div>
                  <div className="grid grid-cols-3 border-t border-[#F0F2F6] px-3 py-2">
                    <span className="font-medium text-slate-500">Airbags</span>
                    <span>6 Standard</span>
                    <span>6 Standard</span>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-0.5 text-[10px] font-medium text-slate-600">
                    <span className="font-bold text-[#007FA8]">S1</span> Alcazar p.1
                  </span>
                  <span className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-0.5 text-[10px] font-medium text-slate-600">
                    <span className="font-bold text-[#007FA8]">S2</span> Creta p.1
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-[#F0F2F6] bg-[#FBFCFE] py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#007FA8]">
              Features
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
              Simple, clear, and helpful
            </h2>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => (
              <div
                key={feat.title}
                className="rounded-2xl border border-[#ECEFF3] bg-white p-6 transition hover:-translate-y-0.5 hover:border-[#007FA8]/30 hover:shadow-[0_8px_24px_rgba(0,44,95,0.05)]"
              >
                <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-xl ${feat.bg}`}>
                  {feat.icon}
                </div>
                <h3 className="text-[15px] font-bold text-slate-900">{feat.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">{feat.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="border-t border-[#F0F2F6] bg-white py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#007FA8]">
              How it works
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
              From brochure to answer in seconds
            </h2>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {STEPS.map((st) => (
              <div
                key={st.num}
                className="rounded-2xl border border-[#ECEFF3] bg-[#FBFCFE] p-6"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white ring-1 ring-[#ECEFF3]">
                    {st.icon}
                  </div>
                  <span className="tabular-nums text-xl font-extrabold text-slate-200">
                    {st.num}
                  </span>
                </div>
                <h3 className="text-[15px] font-bold text-slate-900">{st.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">{st.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Lineup Strip */}
      <section id="lineup" className="border-t border-[#F0F2F6] bg-[#FBFCFE] py-16">
        <div className="mx-auto max-w-6xl px-5">
          <div className="rounded-3xl border border-[#ECEFF3] bg-white p-8 shadow-[0_8px_30px_rgba(15,23,42,0.03)] sm:p-10">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
              <div className="max-w-sm">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#007FA8]">
                  Included lineup
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-slate-900">
                  14 official brochures ready
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {LINEUP.map((model) => (
                  <span
                    key={model}
                    className="rounded-full border border-[#E6EAF0] bg-[#FBFCFE] px-3.5 py-1.5 text-xs font-medium text-slate-700"
                  >
                    {model}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Footer */}
      <footer className="border-t border-[#ECEFF3] bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 text-center text-xs text-slate-500 sm:flex-row sm:text-left">
          <p className="font-bold tracking-wide text-[#002C5F]">HYUNDAI Showroom Assistant</p>
          <p>
            Independent customer guide project. Not affiliated with or endorsed by Hyundai Motor
            Company.
          </p>
        </div>
      </footer>
    </div>
  );
};
