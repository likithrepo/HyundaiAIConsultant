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
    icon: <Car className="h-5 w-5 text-accent" />,
    bg: 'bg-blush/60',
    title: 'Explore Hyundai cars',
    desc: 'Ask about specs, features, trims, and safety across the Hyundai lineup in plain English.',
  },
  {
    icon: <GitCompareArrows className="h-5 w-5 text-ink" />,
    bg: 'bg-shell',
    title: 'Clear comparisons',
    desc: 'Compare Alcazar vs Creta, Creta Electric vs Ioniq 5, or trims side by side.',
  },
  {
    icon: <Mic className="h-5 w-5 text-accent" />,
    bg: 'bg-accent/10',
    title: 'Voice & text chat',
    desc: 'Type naturally or tap the microphone to ask your question and listen to replies.',
  },
  {
    icon: <ShieldCheck className="h-5 w-5 text-accent" />,
    bg: 'bg-blush/60',
    title: 'Hyundai-focused',
    desc: 'Stays centered strictly on Hyundai cars so every answer is relevant to your search.',
  },
  {
    icon: <BookOpenCheck className="h-5 w-5 text-ink" />,
    bg: 'bg-shell',
    title: 'Brochure citations',
    desc: 'Verified details link straight back to the matching official brochure page.',
  },
  {
    icon: <MailCheck className="h-5 w-5 text-accent" />,
    bg: 'bg-accent/10',
    title: 'Private accounts',
    desc: 'Simple email verification keeps your saved chats and uploaded brochures private.',
  },
];

const STEPS = [
  {
    num: '01',
    icon: <UploadCloud className="h-5 w-5 text-accent" />,
    title: '14 brochures ready',
    desc: 'Start immediately with preloaded Hyundai brochures or upload your own PDFs.',
  },
  {
    num: '02',
    icon: <FileSearch className="h-5 w-5 text-ink" />,
    title: 'Ask naturally',
    desc: 'Chat or speak like you would with a friendly showroom advisor.',
  },
  {
    num: '03',
    icon: <BookOpenCheck className="h-5 w-5 text-accent" />,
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
    <div className="min-h-screen bg-shell text-ink">
      {/* Minimal Light Header */}
      <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <div>
              <p className="text-[13px] font-bold leading-tight tracking-[0.08em] text-ink">
                HYUNDAI
              </p>
              <p className="text-[10px] font-medium text-muted">Showroom Assistant</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-[13px] font-medium text-muted md:flex">
            <a href="#features" className="transition hover:text-ink">
              Features
            </a>
            <a href="#how-it-works" className="transition hover:text-ink">
              How it works
            </a>
            <a href="#lineup" className="transition hover:text-ink">
              Lineup
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="rounded-full border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink transition hover:border-muted/40 sm:text-[13px]"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-surface transition hover:bg-ink/90 sm:text-[13px]"
            >
              Get started <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Clean Light Hero with Subtle Blush Glow */}
      <section className="relative overflow-hidden bg-surface">
        <div className="pointer-events-none absolute -right-24 top-0 h-[420px] w-[420px] rounded-full bg-blush/50 blur-[100px]" />
        <div className="pointer-events-none absolute -left-24 bottom-0 h-[360px] w-[360px] rounded-full bg-accent/10 blur-[90px]" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-[1.12fr_0.88fr] lg:py-24">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[11px] font-semibold text-ink shadow-soft">
              <Sparkles className="h-3.5 w-3.5 text-accent" />
              Explore. Compare. Choose your Hyundai.
            </span>
            <h1 className="mt-6 text-4xl font-bold leading-[1.1] tracking-tight text-ink sm:text-5xl lg:text-[52px]">
              A simpler way to explore{' '}
              <span className="text-accent">Hyundai.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-[17px]">
              Your friendly Hyundai Assistant preloaded with 14 official brochures — check
              specifications, compare models side by side, and ask questions by voice or chat.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-semibold text-surface transition hover:bg-ink/90"
              >
                Create free account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-6 py-3 text-sm font-semibold text-ink transition hover:border-muted/40"
              >
                Sign in
              </Link>
            </div>
          </div>

          {/* Clean Light Preview Card */}
          <div className="animate-fade-up rounded-panel border border-line bg-surface p-6 shadow-soft">
            <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                Sample chat
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Brochure verified
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="ml-auto max-w-[85%] rounded-card rounded-tr-sm bg-ink px-4 py-2.5 font-medium text-surface">
                Compare Alcazar and Creta engines, seating, and safety.
              </div>
              <div className="rounded-card rounded-tl-sm border border-line bg-shell p-4 text-ink">
                <p className="text-[12.5px] leading-relaxed text-ink">
                  Go with <strong className="font-semibold text-ink">Alcazar</strong> if you want 6 or 7
                  seats and extra space, or <strong className="font-semibold text-ink">Creta</strong> for a
                  nimbler 5-seater SUV.
                </p>
                <div className="mt-3 overflow-hidden rounded-card border border-line bg-surface text-[11px]">
                  <div className="grid grid-cols-3 bg-shell px-3 py-2 font-bold text-ink">
                    <span>Spec</span>
                    <span>Alcazar</span>
                    <span>Creta</span>
                  </div>
                  <div className="grid grid-cols-3 border-t border-line px-3 py-2">
                    <span className="font-medium text-muted">Seating</span>
                    <span>6 / 7 Seats</span>
                    <span>5 Seats</span>
                  </div>
                  <div className="grid grid-cols-3 border-t border-line px-3 py-2">
                    <span className="font-medium text-muted">Wheelbase</span>
                    <span>2,760 mm</span>
                    <span>2,610 mm</span>
                  </div>
                  <div className="grid grid-cols-3 border-t border-line px-3 py-2">
                    <span className="font-medium text-muted">Airbags</span>
                    <span>6 Standard</span>
                    <span>6 Standard</span>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[10px] font-medium text-ink">
                    <span className="font-bold text-accent">S1</span> Alcazar p.1
                  </span>
                  <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[10px] font-medium text-ink">
                    <span className="font-bold text-accent">S2</span> Creta p.1
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-line bg-shell py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
              Features
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">
              Simple, clear, and helpful
            </h2>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => (
              <div
                key={feat.title}
                className="card-lift rounded-card border border-line bg-surface p-6 shadow-soft hover:border-accent/40"
              >
                <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-card ${feat.bg}`}>
                  {feat.icon}
                </div>
                <h3 className="text-[15px] font-bold text-ink">{feat.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{feat.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="border-t border-line bg-surface py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
              How it works
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">
              From brochure to answer in seconds
            </h2>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {STEPS.map((st) => (
              <div
                key={st.num}
                className="rounded-card border border-line bg-shell p-6"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-card bg-surface ring-1 ring-line">
                    {st.icon}
                  </div>
                  <span className="tabular-nums text-xl font-bold text-muted/35">
                    {st.num}
                  </span>
                </div>
                <h3 className="text-[15px] font-bold text-ink">{st.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{st.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Lineup Strip */}
      <section id="lineup" className="border-t border-line bg-shell py-16">
        <div className="mx-auto max-w-6xl px-5">
          <div className="rounded-panel border border-line bg-surface p-8 shadow-soft sm:p-10">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
              <div className="max-w-sm">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
                  Included lineup
                </p>
                <h2 className="mt-1 text-2xl font-bold text-ink">
                  14 official brochures ready
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {LINEUP.map((model) => (
                  <span
                    key={model}
                    className="rounded-full border border-line bg-shell px-3.5 py-1.5 text-xs font-medium text-ink"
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
      <footer className="border-t border-line bg-surface py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 text-center text-xs text-muted sm:flex-row sm:text-left">
          <p className="font-bold tracking-wide text-ink">HYUNDAI Showroom Assistant</p>
          <p>
            Independent customer guide project. Not affiliated with or endorsed by Hyundai Motor
            Company.
          </p>
        </div>
      </footer>
    </div>
  );
};
