import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  Car,
  FileSearch,
  GitCompareArrows,
  MailCheck,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';

const FEATURES = [
  {
    icon: <Car className="h-5 w-5 text-[#4CC9E6]" />,
    title: 'Intelligent Vehicle Search',
    desc: 'Query engine specs, dimensions, safety tech, and comfort highlights across indexed Hyundai PDFs in plain language.',
  },
  {
    icon: <Sparkles className="h-5 w-5 text-[#4CC9E6]" />,
    title: 'Brochure-Based AI Answers',
    desc: 'Powered by Google Gemini with strict grounding rules — never invents specifications, pricing, or unverified features.',
  },
  {
    icon: <GitCompareArrows className="h-5 w-5 text-[#4CC9E6]" />,
    title: 'Smart Vehicle Comparisons',
    desc: 'Structured row-by-row matrices for Alcazar vs Creta, i20 vs Aura, and variant-by-variant trim hierarchies.',
  },
  {
    icon: <ShieldCheck className="h-5 w-5 text-[#4CC9E6]" />,
    title: 'Hyundai 4-Wheelers Guardrail',
    desc: 'Strictly focused on Hyundai passenger cars, SUVs, and EVs — blocks non-Hyundai brands, bikes, and off-topic queries.',
  },
  {
    icon: <BookOpenCheck className="h-5 w-5 text-[#4CC9E6]" />,
    title: 'Verified Brochure Citations',
    desc: 'Brochure match percentages and clickable [S#] PDF page citations appear exclusively for verified Hyundai brochures.',
  },
  {
    icon: <MailCheck className="h-5 w-5 text-[#4CC9E6]" />,
    title: 'Gmail OTP & Secure Access',
    desc: '6-digit expiring OTP email verification, scrypt password hashing, rotating refresh tokens, and user-level isolation.',
  },
];

const STEPS = [
  {
    num: '01',
    icon: <UploadCloud className="h-5 w-5 text-[#4CC9E6]" />,
    title: 'Upload PDF Brochures',
    desc: 'Drag and drop official Hyundai PDFs. Each brochure is extracted page-by-page, chunked, and embedded automatically.',
  },
  {
    num: '02',
    icon: <FileSearch className="h-5 w-5 text-[#4CC9E6]" />,
    title: 'Hybrid RAG Retrieval',
    desc: 'Queries are decomposed per category and matched using Gemini 3072-dim vectors and SQLite FTS5 BM25 via RRF.',
  },
  {
    num: '03',
    icon: <BookOpenCheck className="h-5 w-5 text-[#4CC9E6]" />,
    title: 'Grounded, Cited Answers',
    desc: 'Receive clean comparison tables, trade-offs, and clickable page citations — or an honest refusal when data is missing.',
  },
];

export const LandingPage: React.FC = () => {
  return (
    <div className="bg-grid-pattern min-h-screen bg-[#040D1A] text-slate-100">
      {/* Hyundai Navy Sticky Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#061325]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-3">
            <BrandMark inverted size="md" />
            <div>
              <p className="text-[13px] font-extrabold leading-tight tracking-[0.16em] text-white">
                HYUNDAI INTELLIGENCE
              </p>
              <p className="text-[10px] font-medium text-[#7DD8EC]">
                Your Intelligent Automotive Consultant
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-semibold text-slate-300 md:flex">
            <a href="#features" className="transition hover:text-[#4CC9E6]">
              Features
            </a>
            <a href="#how-it-works" className="transition hover:text-[#4CC9E6]">
              How It Works
            </a>
            <a href="#tech" className="transition hover:text-[#4CC9E6]">
              Architecture
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="rounded-xl border border-white/15 px-4 py-2 text-xs font-bold text-slate-100 transition hover:border-[#00AAD2]/60 hover:bg-white/10 sm:text-sm"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#007FA8] to-[#00AAD2] px-4 py-2 text-xs font-bold text-white shadow-glow transition hover:brightness-110 sm:text-sm"
            >
              Get Started <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section — Hyundai Deep Navy Showroom */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#040D1A] via-[#002C5F] to-[#013B6B]">
        <div className="bg-grid-pattern pointer-events-none absolute inset-0 opacity-65" />
        <div className="pointer-events-none absolute -right-28 top-6 h-[480px] w-[480px] rounded-full bg-[#00AAD2]/22 blur-[110px]" />
        <div className="pointer-events-none absolute -bottom-24 left-6 h-[380px] w-[380px] rounded-full bg-[#007FA8]/28 blur-[100px]" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-[1.12fr_0.88fr] lg:py-24">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#00AAD2]/35 bg-[#007FA8]/15 px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-[#7DD8EC] backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-[#4CC9E6]" />
              Explore. Compare. Discover Your Perfect Hyundai.
            </span>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-[54px]">
              Meet Your Smarter Way to Explore{' '}
              <span className="bg-gradient-to-r from-[#4CC9E6] to-[#00AAD2] bg-clip-text text-transparent">
                Hyundai.
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-200/95 sm:text-lg">
              A dedicated <strong className="text-white">Hyundai 4-wheelers</strong> AI consultant
              preloaded with 14 official PDF brochures — explore specifications, compare trims,
              and get grounded answers with clickable page citations.
            </p>
            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#007FA8] to-[#00AAD2] px-6 py-3.5 text-sm font-extrabold text-white shadow-glow transition hover:brightness-110"
              >
                Create Free Account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/[0.06] px-6 py-3.5 text-sm font-bold text-white backdrop-blur transition hover:border-[#4CC9E6]/60 hover:bg-white/[0.12]"
              >
                Sign In to Workspace
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#7DD8EC]">
                14 Preloaded Brochures:
              </span>
              {[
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
              ].map((m) => (
                <span
                  key={m}
                  className="rounded-full border border-white/15 bg-white/[0.07] px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-100"
                >
                  {m}
                </span>
              ))}
            </div>
          </div>

          {/* Dark Showroom RAG Preview Card */}
          <div className="animate-fade-up rounded-3xl border border-[#00AAD2]/25 bg-[#061325]/85 p-6 shadow-2xl backdrop-blur-xl">
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-[#7DD8EC]">
                Live RAG Preview
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> Brochure Grounded
              </span>
            </div>
            <div className="space-y-3 text-xs">
              <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-gradient-to-r from-[#007FA8] to-[#0099C2] px-3.5 py-2.5 font-medium text-white shadow-md">
                Compare Alcazar and Creta engines, seating, and safety.
              </div>
              <div className="rounded-2xl rounded-tl-sm border border-white/10 bg-[#0B1D36] p-4 text-slate-200 shadow-lg">
                <p className="font-bold text-white">Brochure-Verified Comparison Matrix</p>
                <div className="mt-3 overflow-hidden rounded-xl border border-white/10 text-[11px]">
                  <div className="grid grid-cols-3 bg-[#002C5F] px-3 py-2 font-bold text-[#7DD8EC]">
                    <span>Attribute</span>
                    <span>Alcazar</span>
                    <span>Creta</span>
                  </div>
                  <div className="grid grid-cols-3 border-t border-white/10 bg-[#07162A] px-3 py-2">
                    <span className="font-semibold text-slate-300">Seating</span>
                    <span>6 / 7 Seats</span>
                    <span>5 Seats</span>
                  </div>
                  <div className="grid grid-cols-3 border-t border-white/10 bg-[#0A1D35] px-3 py-2">
                    <span className="font-semibold text-slate-300">Wheelbase</span>
                    <span>2,760 mm</span>
                    <span>2,610 mm</span>
                  </div>
                  <div className="grid grid-cols-3 border-t border-white/10 bg-[#07162A] px-3 py-2">
                    <span className="font-semibold text-slate-300">Airbags</span>
                    <span>6 Standard</span>
                    <span>6 Standard</span>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="rounded-md border border-[#00AAD2]/30 bg-[#007FA8]/20 px-2 py-0.5 text-[10px] font-bold text-[#7DD8EC]">
                    [S1] Alcazar p.1
                  </span>
                  <span className="rounded-md border border-[#00AAD2]/30 bg-[#007FA8]/20 px-2 py-0.5 text-[10px] font-bold text-[#7DD8EC]">
                    [S2] Creta p.1
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities — Dark Hyundai Navy Surface */}
      <section id="features" className="border-t border-white/[0.08] bg-[#061325] py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#4CC9E6]">
              Capabilities
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-white">
              Built for accurate automotive consultation
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Every workflow is designed around strict document traceability, security, and clear
              row-by-row comparison UX.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => (
              <div
                key={feat.title}
                className="rounded-2xl border border-white/[0.09] bg-[#0A1C33]/90 p-6 transition hover:-translate-y-0.5 hover:border-[#00AAD2]/45 hover:bg-[#0D2340]"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-[#00AAD2]/25 bg-[#007FA8]/15">
                  {feat.icon}
                </div>
                <h3 className="text-base font-bold text-white">{feat.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300/90">{feat.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works — Deep Blue Gradient Band */}
      <section
        id="how-it-works"
        className="border-y border-white/[0.08] bg-gradient-to-b from-[#040D1A] to-[#071930] py-20"
      >
        <div className="mx-auto max-w-6xl px-5">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#4CC9E6]">
              Workflow
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-white">
              From PDF brochure to verified answer in seconds
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((st) => (
              <div
                key={st.num}
                className="relative rounded-2xl border border-white/[0.1] bg-[#0B1D36]/80 p-6 backdrop-blur"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#00AAD2]/30 bg-gradient-to-br from-[#002C5F] to-[#007FA8]/40">
                    {st.icon}
                  </div>
                  <span className="tabular-nums text-2xl font-extrabold text-white/15">
                    {st.num}
                  </span>
                </div>
                <h3 className="text-base font-bold text-white">{st.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300/90">{st.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Technology Highlights */}
      <section id="tech" className="bg-[#061325] py-16">
        <div className="mx-auto max-w-6xl px-5">
          <div className="rounded-3xl border border-[#00AAD2]/25 bg-gradient-to-r from-[#002C5F]/75 via-[#071F3D]/85 to-[#002C5F]/75 p-8 shadow-2xl sm:p-10">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#4CC9E6]">
                  Engineering Stack
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-white">
                  Modern Full-Stack RAG Architecture
                </h2>
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-bold text-[#BCEAF7]">
                {[
                  'React + TypeScript',
                  'FastAPI',
                  'Google Gemini API',
                  'gemini-embedding-001',
                  'SQLite WAL + FTS5',
                  'PostgreSQL Ready',
                  'Gmail SMTP OTP',
                  'HS256 JWT + scrypt',
                ].map((badge) => (
                  <span
                    key={badge}
                    className="rounded-full border border-[#00AAD2]/30 bg-[#061325]/70 px-3.5 py-1.5"
                  >
                    {badge}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] bg-[#040D1A] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 text-center text-xs text-slate-400 sm:flex-row sm:text-left">
          <p className="font-bold tracking-wide text-white">
            HYUNDAI INTELLIGENCE — AI Automotive Assistant
          </p>
          <p>
            Independent portfolio &amp; educational project. Not affiliated with, endorsed by, or
            sponsored by Hyundai Motor Company.
          </p>
        </div>
      </footer>
    </div>
  );
};
