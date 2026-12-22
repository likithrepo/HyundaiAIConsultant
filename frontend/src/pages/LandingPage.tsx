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
    icon: <Car className="h-5 w-5 text-white" />,
    bg: 'bg-gradient-to-br from-[#002C5F] to-[#00558F] shadow-md shadow-[#002C5F]/25',
    title: 'Explore Hyundai cars',
    desc: 'Ask about specs, features, trims, and safety across the Hyundai lineup in plain English.',
  },
  {
    icon: <GitCompareArrows className="h-5 w-5 text-white" />,
    bg: 'bg-gradient-to-br from-[#007FA8] to-[#00AAD2] shadow-md shadow-[#007FA8]/25',
    title: 'Clear comparisons',
    desc: 'Compare Alcazar vs Creta, Creta Electric vs Ioniq 5, or trims side by side.',
  },
  {
    icon: <Mic className="h-5 w-5 text-white" />,
    bg: 'bg-gradient-to-br from-[#006978] to-[#008B9A] shadow-md shadow-[#008B9A]/25',
    title: 'Voice & text chat',
    desc: 'Type naturally or tap the microphone to ask your question and listen to replies.',
  },
  {
    icon: <ShieldCheck className="h-5 w-5 text-white" />,
    bg: 'bg-gradient-to-br from-[#002C5F] to-[#007FA8] shadow-md shadow-[#002C5F]/25',
    title: 'Hyundai-focused',
    desc: 'Stays centered strictly on Hyundai cars so every answer is relevant to your search.',
  },
  {
    icon: <BookOpenCheck className="h-5 w-5 text-white" />,
    bg: 'bg-gradient-to-br from-[#005E82] to-[#00AAD2] shadow-md shadow-[#007FA8]/25',
    title: 'Brochure citations',
    desc: 'Verified details link straight back to the matching official brochure page.',
  },
  {
    icon: <MailCheck className="h-5 w-5 text-white" />,
    bg: 'bg-gradient-to-br from-[#061325] to-[#002C5F] shadow-md shadow-[#061325]/25',
    title: 'Private accounts',
    desc: 'Simple email verification keeps your saved chats and uploaded brochures private.',
  },
];

const STEPS = [
  {
    num: '01',
    icon: <UploadCloud className="h-5 w-5 text-white" />,
    title: '14 brochures ready',
    desc: 'Start immediately with preloaded Hyundai brochures or upload your own PDFs.',
  },
  {
    num: '02',
    icon: <FileSearch className="h-5 w-5 text-white" />,
    title: 'Ask naturally',
    desc: 'Chat or speak like you would with a friendly showroom advisor.',
  },
  {
    num: '03',
    icon: <BookOpenCheck className="h-5 w-5 text-white" />,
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
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <div>
              <p className="text-[13px] font-extrabold leading-tight tracking-[0.09em] text-[#002C5F]">
                HYUNDAI
              </p>
              <p className="text-[10px] font-semibold text-[#007FA8]">Showroom Assistant</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-[13px] font-semibold text-slate-600 md:flex">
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
              className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-[#002C5F]/40 hover:text-[#002C5F] sm:text-[13px]"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="btn-hyundai inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold sm:text-[13px]"
            >
              Get started <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Punchy Light Hero with Rich Saturated Hyundai Accents */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#D8ECFC] via-[#EFF7FE] to-[#DDF1FC]">
        <div className="bg-dot-light pointer-events-none absolute inset-0 opacity-75" />
        <div className="pointer-events-none absolute -right-20 -top-10 h-[460px] w-[460px] rounded-full bg-[#00C2F3]/[0.30] blur-[100px]" />
        <div className="pointer-events-none absolute -left-24 bottom-0 h-[400px] w-[400px] rounded-full bg-[#0044AA]/[0.20] blur-[95px]" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-[1.12fr_0.88fr] lg:py-24">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#007FA8]/25 bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#002C5F] shadow-[0_4px_14px_-4px_rgba(0,44,95,0.12)]">
              <Sparkles className="h-3.5 w-3.5 text-[#00AAD2]" />
              Explore. Compare. Choose your Hyundai.
            </span>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight text-[#061325] sm:text-5xl lg:text-[54px]">
              A smarter way to explore{' '}
              <span className="text-hyundai-gradient">Hyundai.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-[17px]">
              Your official-brochure Hyundai guide preloaded with 14 models — compare
              specifications, trims, safety, and EVs side by side by voice or chat.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/register"
                className="btn-hyundai inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-bold"
              >
                Create free account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3.5 text-sm font-bold text-[#002C5F] shadow-sm transition hover:border-[#002C5F] hover:bg-[#F4F8FC]"
              >
                Sign in
              </Link>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-5 text-xs font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#00AAD2]" /> 14 Official PDFs Ready
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#002C5F]" /> Side-by-Side Comparisons
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Voice &amp; Page Citations
              </span>
            </div>
          </div>

          {/* Punchy Preview Card */}
          <div className="animate-fade-up overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_24px_60px_-16px_rgba(0,44,95,0.18)]">
            <div className="h-2 w-full bg-gradient-to-r from-[#002F6C] via-[#008EC4] to-[#00C2F3]" />
            <div className="p-6">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#002C5F]">
                  Live Consultation Preview
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Brochure verified
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-gradient-to-r from-[#061325] to-[#002C5F] px-4 py-2.5 font-semibold text-white shadow-sm">
                  Compare Alcazar and Creta engines, seating, and safety.
                </div>
                <div className="rounded-2xl rounded-tl-sm border border-slate-200/80 bg-[#F7FAFD] p-4 text-slate-700">
                  <p className="text-[12.5px] leading-relaxed text-slate-700">
                    Go with <strong className="text-[#002C5F]">Alcazar</strong> if you want 6 or 7
                    seats and extra space, or <strong className="text-[#002C5F]">Creta</strong> for a
                    nimbler 5-seater SUV.
                  </p>
                  <div className="mt-3 overflow-hidden rounded-xl border border-[#C9D8E6] bg-white text-[11px] shadow-xs">
                    <div className="grid grid-cols-3 bg-gradient-to-r from-[#061325] to-[#002C5F] px-3 py-2 font-bold text-white">
                      <span>Spec</span>
                      <span>Alcazar</span>
                      <span>Creta</span>
                    </div>
                    <div className="grid grid-cols-3 border-t border-slate-100 px-3 py-2">
                      <span className="font-bold text-[#002C5F]">Seating</span>
                      <span className="font-medium">6 / 7 Seats</span>
                      <span className="font-medium">5 Seats</span>
                    </div>
                    <div className="grid grid-cols-3 border-t border-slate-100 bg-[#F6F9FC] px-3 py-2">
                      <span className="font-bold text-[#002C5F]">Wheelbase</span>
                      <span className="font-medium">2,760 mm</span>
                      <span className="font-medium">2,610 mm</span>
                    </div>
                    <div className="grid grid-cols-3 border-t border-slate-100 px-3 py-2">
                      <span className="font-bold text-[#002C5F]">Airbags</span>
                      <span className="font-medium">6 Standard</span>
                      <span className="font-medium">6 Standard</span>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="rounded-full border border-[#007FA8]/30 bg-[#EAF4F9] px-2.5 py-0.5 text-[10px] font-bold text-[#002C5F]">
                      <span className="text-[#007FA8]">S1</span> Alcazar p.1
                    </span>
                    <span className="rounded-full border border-[#007FA8]/30 bg-[#EAF4F9] px-2.5 py-0.5 text-[10px] font-bold text-[#002C5F]">
                      <span className="text-[#007FA8]">S2</span> Creta p.1
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-[#C6DAEE] bg-[#E8F3FC] py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#007FA8]">
              Features
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#061325] sm:text-4xl">
              Built for sharper car decisions
            </h2>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => (
              <div
                key={feat.title}
                className="card-punch rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_2px_10px_rgba(0,44,95,0.04)] hover:border-[#007FA8]/40"
              >
                <div className={`mb-4 flex h-11 w-11 items-center justify-center rounded-xl ${feat.bg}`}>
                  {feat.icon}
                </div>
                <h3 className="text-[15px] font-bold text-[#061325]">{feat.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">{feat.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="border-t border-slate-200/70 bg-white py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#007FA8]">
              How it works
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#061325] sm:text-4xl">
              From brochure to answer in seconds
            </h2>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {STEPS.map((st) => (
              <div
                key={st.num}
                className="card-punch relative overflow-hidden rounded-2xl border border-slate-200/90 bg-[#F8FAFD] p-6"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#002C5F] to-[#007FA8] shadow-md shadow-[#002C5F]/20">
                    {st.icon}
                  </div>
                  <span className="tabular-nums text-2xl font-extrabold text-[#002C5F]/15">
                    {st.num}
                  </span>
                </div>
                <h3 className="text-[15px] font-bold text-[#061325]">{st.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">{st.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Punchy Lineup Showcase Band */}
      <section id="lineup" className="border-t border-[#C6DAEE] bg-[#E8F3FC] py-16">
        <div className="mx-auto max-w-6xl px-5">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#001B44] via-[#003E8A] to-[#0088C8] p-8 text-white shadow-[0_24px_60px_-14px_rgba(0,56,140,0.52)] sm:p-10">
            <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[#00D4FF]/40 blur-3xl" />
            <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
              <div className="max-w-sm">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#4CD4F0]">
                  Included lineup
                </p>
                <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  14 official brochures ready
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {LINEUP.map((model) => (
                  <span
                    key={model}
                    className="rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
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
