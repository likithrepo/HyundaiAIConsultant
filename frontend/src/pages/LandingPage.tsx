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
    bg: 'bg-gradient-to-br from-[#002F73] to-[#006CB5] shadow-md shadow-[#0046A8]/35',
    title: 'Explore Hyundai cars',
    desc: 'Ask about specs, features, trims, and safety across the Hyundai lineup in plain English.',
  },
  {
    icon: <GitCompareArrows className="h-5 w-5 text-white" />,
    bg: 'bg-gradient-to-br from-[#007AC2] to-[#00C2F5] shadow-md shadow-[#0095D6]/35',
    title: 'Clear comparisons',
    desc: 'Compare Alcazar vs Creta, Creta Electric vs Ioniq 5, or trims side by side.',
  },
  {
    icon: <Mic className="h-5 w-5 text-white" />,
    bg: 'bg-gradient-to-br from-[#007E8F] to-[#00B8CC] shadow-md shadow-[#00A5B5]/35',
    title: 'Voice & text chat',
    desc: 'Type naturally or tap the microphone to ask your question and listen to replies.',
  },
  {
    icon: <ShieldCheck className="h-5 w-5 text-white" />,
    bg: 'bg-gradient-to-br from-[#002F73] to-[#0095D6] shadow-md shadow-[#0046A8]/35',
    title: 'Hyundai-focused',
    desc: 'Stays centered strictly on Hyundai cars so every answer is relevant to your search.',
  },
  {
    icon: <BookOpenCheck className="h-5 w-5 text-white" />,
    bg: 'bg-gradient-to-br from-[#005BA8] to-[#00C2F5] shadow-md shadow-[#008EC4]/35',
    title: 'Brochure citations',
    desc: 'Verified details link straight back to the matching official brochure page.',
  },
  {
    icon: <MailCheck className="h-5 w-5 text-white" />,
    bg: 'bg-gradient-to-br from-[#001D4A] to-[#00509E] shadow-md shadow-[#002F73]/35',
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
    <div className="min-h-screen bg-[#EAF4FE] text-slate-800">
      {/* Crisp Aligned Header */}
      <header className="sticky top-0 z-40 border-b border-[#A8CDE9]/80 bg-white/95 shadow-[0_2px_12px_-6px_rgba(0,56,140,0.16)] backdrop-blur-md">
        <div className="mx-auto grid h-16 max-w-7xl grid-cols-[auto_1fr_auto] items-center gap-6 px-5 sm:px-8 lg:px-10">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <div className="leading-tight">
              <p className="text-[13.5px] font-extrabold tracking-[0.1em] text-[#003580]">
                HYUNDAI
              </p>
              <p className="text-[10px] font-bold text-[#0095D6]">Showroom Assistant</p>
            </div>
          </Link>

          <nav className="hidden items-center justify-center gap-8 text-[13px] font-bold text-[#1E3A5F] md:flex">
            <a href="#features" className="transition hover:text-[#0095D6]">
              Features
            </a>
            <a href="#how-it-works" className="transition hover:text-[#0095D6]">
              How it works
            </a>
            <a href="#lineup" className="transition hover:text-[#0095D6]">
              Lineup
            </a>
          </nav>

          <div className="flex items-center justify-end gap-2.5">
            <Link
              to="/login"
              className="rounded-full border border-[#8FC2E8] bg-[#E3F2FD] px-4 py-2 text-xs font-bold text-[#003580] transition hover:border-[#003580] hover:bg-[#003580] hover:text-white sm:text-[13px]"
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

      {/* Balanced 12-Column Hero with Saturated Hyundai Blues */}
      <section className="relative overflow-hidden border-b border-[#A8CDE9] bg-gradient-to-br from-[#BFE4FC] via-[#E1F1FE] to-[#B4DDFB]">
        <div className="bg-dot-light pointer-events-none absolute inset-0 opacity-80" />
        <div className="pointer-events-none absolute -right-24 -top-16 h-[480px] w-[480px] rounded-full bg-[#00C2F5]/[0.36] blur-[100px]" />
        <div className="pointer-events-none absolute -left-24 bottom-0 h-[420px] w-[420px] rounded-full bg-[#0046B8]/[0.24] blur-[95px]" />

        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-5 py-16 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:px-10 lg:py-24">
          {/* Left Column (7/12) */}
          <div className="animate-fade-up lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#0095D6]/40 bg-white px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#003580] shadow-[0_6px_16px_-6px_rgba(0,68,168,0.22)]">
              <Sparkles className="h-3.5 w-3.5 text-[#0095D6]" />
              Explore · Compare · Choose your Hyundai
            </span>

            <h1 className="mt-6 text-4xl font-extrabold leading-[1.06] tracking-tight text-[#031533] sm:text-5xl lg:text-[58px]">
              A smarter way to explore{' '}
              <span className="text-hyundai-gradient">Hyundai.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#1E3A5F] sm:text-[17px]">
              Your official Hyundai showroom guide with 14 models ready — compare engines,
              safety, trims, and EVs naturally by voice or chat.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/register"
                className="btn-hyundai inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-bold"
              >
                Create free account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-full border-2 border-[#003580]/25 bg-white px-7 py-3.5 text-sm font-bold text-[#003580] shadow-sm transition hover:border-[#003580] hover:bg-[#003580] hover:text-white"
              >
                Sign in
              </Link>
            </div>

            {/* Aligned 3-Column Trust Row */}
            <div className="mt-9 grid max-w-xl grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                { val: '14', label: 'Hyundai Models' },
                { val: 'Voice', label: '& Natural Chat' },
                { val: 'Side-by-Side', label: 'Trim Compare' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-[#8FC2E8]/80 bg-white/90 px-4 py-3 shadow-[0_6px_16px_-8px_rgba(0,56,140,0.18)] backdrop-blur-sm"
                >
                  <p className="text-[15px] font-extrabold text-[#003580]">{stat.val}</p>
                  <p className="text-[11px] font-semibold text-[#334E68]">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column (5/12) — Clean Natural Chat Preview */}
          <div className="animate-fade-up lg:col-span-5">
            <div className="overflow-hidden rounded-3xl border-2 border-[#7CC3EA]/80 bg-white shadow-[0_28px_64px_-16px_rgba(0,56,140,0.30)]">
              <div className="h-2 w-full bg-gradient-to-r from-[#002F73] via-[#0095D6] to-[#00C2F5]" />
              <div className="p-6">
                <div className="mb-4 flex items-center justify-between border-b border-[#D2E6F8] pb-3">
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#003580]">
                    Live Chat Preview
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCF5EC] px-2.5 py-0.5 text-[10px] font-bold text-[#046C4E] ring-1 ring-[#34D399]/50">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" /> Ready
                  </span>
                </div>

                <div className="space-y-3.5 text-xs">
                  <div className="ml-auto max-w-[88%] rounded-2xl rounded-tr-sm bg-gradient-to-r from-[#00245C] via-[#003F91] to-[#0074BD] px-4 py-2.5 font-semibold text-white shadow-md shadow-[#003F91]/30">
                    Compare Alcazar and Creta engines, seating, and safety.
                  </div>
                  <div className="rounded-2xl rounded-tl-sm border border-[#BBD8F2] bg-[#EFF7FE] p-4 text-slate-800">
                    <p className="text-[12.5px] leading-relaxed text-[#0F2A4A]">
                      Go with <strong className="text-[#003580]">Alcazar</strong> if you want 6 or 7
                      seats and extra space, or <strong className="text-[#003580]">Creta</strong> for a
                      nimbler 5-seater SUV.
                    </p>
                    <div className="mt-3 overflow-hidden rounded-xl border border-[#8FC2E8] bg-white text-[11px] shadow-xs">
                      <div className="grid grid-cols-3 bg-gradient-to-r from-[#00245C] via-[#003F91] to-[#007AC2] px-3 py-2 font-bold text-white">
                        <span>Spec</span>
                        <span>Alcazar</span>
                        <span>Creta</span>
                      </div>
                      <div className="grid grid-cols-3 border-t border-[#D2E6F8] px-3 py-2">
                        <span className="font-bold text-[#003580]">Seating</span>
                        <span className="font-semibold">6 / 7 Seats</span>
                        <span className="font-semibold">5 Seats</span>
                      </div>
                      <div className="grid grid-cols-3 border-t border-[#D2E6F8] bg-[#E8F4FD] px-3 py-2">
                        <span className="font-bold text-[#003580]">Wheelbase</span>
                        <span className="font-semibold">2,760 mm</span>
                        <span className="font-semibold">2,610 mm</span>
                      </div>
                      <div className="grid grid-cols-3 border-t border-[#D2E6F8] px-3 py-2">
                        <span className="font-bold text-[#003580]">Airbags</span>
                        <span className="font-semibold">6 Standard</span>
                        <span className="font-semibold">6 Standard</span>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className="rounded-full border border-[#0095D6]/40 bg-[#D6EFFC] px-2.5 py-1 text-[10px] font-bold text-[#003580]">
                        Compare safety features
                      </span>
                      <span className="rounded-full border border-[#0095D6]/40 bg-[#D6EFFC] px-2.5 py-1 text-[10px] font-bold text-[#003580]">
                        Best for city driving?
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Aligned 3x2 Features Grid */}
      <section id="features" className="border-b border-[#A8CDE9] bg-[#D6ECFC] py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-block rounded-full bg-white px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#0074BD] shadow-xs ring-1 ring-[#0095D6]/30">
              Features
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#031533] sm:text-4xl">
              Built for sharper car decisions
            </h2>
            <p className="mt-2.5 text-sm text-[#334E68] sm:text-base">
              Everything you need to explore Hyundai models clearly in one workspace.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => (
              <div
                key={feat.title}
                className="card-punch flex h-full flex-col rounded-2xl border border-[#A8CDE9] bg-white p-6 shadow-[0_8px_22px_-10px_rgba(0,56,140,0.18)] hover:border-[#0095D6]"
              >
                <div className={`mb-5 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${feat.bg}`}>
                  {feat.icon}
                </div>
                <h3 className="text-[16px] font-extrabold text-[#031533]">{feat.title}</h3>
                <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-[#334E68]">
                  {feat.desc}
                </p>
                <div className="mt-5 h-1 w-12 rounded-full bg-gradient-to-r from-[#003580] to-[#00C2F5]" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Aligned 3-Column How It Works Grid */}
      <section id="how-it-works" className="border-b border-[#A8CDE9] bg-[#F4FAFF] py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-block rounded-full bg-[#D6ECFC] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#003580] ring-1 ring-[#0095D6]/30">
              How it works
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#031533] sm:text-4xl">
              From brochure to answer in seconds
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
            {STEPS.map((st) => (
              <div
                key={st.num}
                className="card-punch flex h-full flex-col overflow-hidden rounded-2xl border border-[#A8CDE9] bg-white shadow-[0_8px_22px_-10px_rgba(0,56,140,0.16)] hover:border-[#0095D6]"
              >
                <div className="h-1.5 w-full bg-gradient-to-r from-[#002F73] via-[#0095D6] to-[#00C2F5]" />
                <div className="flex flex-1 flex-col p-7">
                  <div className="mb-5 flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-[#002F73] to-[#0095D6] shadow-md shadow-[#004E98]/30">
                      {st.icon}
                    </div>
                    <span className="tabular-nums text-3xl font-extrabold text-[#0095D6]/35">
                      {st.num}
                    </span>
                  </div>
                  <h3 className="text-[16px] font-extrabold text-[#031533]">{st.title}</h3>
                  <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-[#334E68]">
                    {st.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Aligned 12-Column Saturated Lineup Showcase */}
      <section id="lineup" className="bg-[#D6ECFC] py-16">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="relative overflow-hidden rounded-3xl border border-[#0055A4]/50 bg-gradient-to-br from-[#001D4A] via-[#003E92] to-[#008CD1] p-8 text-white shadow-[0_26px_64px_-14px_rgba(0,56,140,0.58)] sm:p-10 lg:p-12">
            <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#00DCFF]/45 blur-3xl" />
            <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#66E5FF]">
                  Included lineup
                </p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  14 official brochures ready
                </h2>
                <p className="mt-2 text-sm text-sky-100">
                  SUVs, sedans, hatchbacks, N Line, and electric models ready to compare.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:col-span-8">
                {LINEUP.map((model) => (
                  <span
                    key={model}
                    className="flex items-center justify-center rounded-full border border-white/30 bg-white/15 px-3 py-2 text-center text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white hover:text-[#003580]"
                  >
                    {model}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Aligned Footer */}
      <footer className="border-t border-[#A8CDE9] bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-5 text-center text-xs text-[#334E68] sm:flex-row sm:px-8 sm:text-left lg:px-10">
          <p className="font-extrabold tracking-wide text-[#003580]">HYUNDAI Showroom Assistant</p>
          <p>
            Independent customer guide project. Not affiliated with or endorsed by Hyundai Motor
            Company.
          </p>
        </div>
      </footer>
    </div>
  );
};
