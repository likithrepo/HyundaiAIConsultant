import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpenCheck,
  Car,
  CheckCircle2,
  Eye,
  EyeOff,
  FileSearch,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { api } from '../api/client';
import { BrandMark } from '../components/BrandMark';
import { useAuth } from '../context/AuthContext';
import type { AuthPublicConfig } from '../types';

interface Props {
  initialMode?: 'login' | 'register';
}

function getPasswordStrength(pw: string): { score: number; label: string; color: string; rules: { ok: boolean; text: string }[] } {
  const rules = [
    { ok: pw.length >= 8, text: '8+ chars' },
    { ok: /[A-Z]/.test(pw), text: 'Uppercase' },
    { ok: /[a-z]/.test(pw), text: 'Lowercase' },
    { ok: /[0-9]/.test(pw), text: 'Number' },
    { ok: /[^A-Za-z0-9]/.test(pw), text: 'Symbol' },
  ];
  const score = rules.filter((r) => r.ok).length;
  if (score <= 2) return { score, label: 'Weak', color: 'bg-rose-500', rules };
  if (score <= 3) return { score, label: 'Fair', color: 'bg-amber-500', rules };
  if (score === 4) return { score, label: 'Good', color: 'bg-sky-500', rules };
  return { score, label: 'Strong', color: 'bg-emerald-500', rules };
}

export const AuthPage: React.FC<Props> = ({ initialMode = 'login' }) => {
  const navigate = useNavigate();
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [config, setConfig] = useState<AuthPublicConfig | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
    setUnverifiedEmail(null);
  }, [initialMode]);

  useEffect(() => {
    api
      .getAuthConfig()
      .then(setConfig)
      .catch(() => {});
  }, []);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setUnverifiedEmail(null);

    if (mode === 'register') {
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      if (strength.score < 4) {
        setError('Please choose a stronger password (at least 8 characters with uppercase, lowercase, and a number or symbol).');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
        navigate('/app', { replace: true });
      } else {
        const res = await register(fullName.trim(), email.trim(), password, confirmPassword);
        navigate('/verify-email', {
          state: {
            email: res.email,
            notice: res.message,
            emailSent: res.email_sent,
            cooldown: res.resend_cooldown_seconds,
          },
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed. Please try again.';
      if (msg.includes('EMAIL_NOT_VERIFIED') || msg.toLowerCase().includes('not verified')) {
        setUnverifiedEmail(email.trim());
        setError(msg.replace('EMAIL_NOT_VERIFIED:', '').trim());
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAccount = () => {
    if (config?.demo_email) {
      setMode('login');
      setEmail(config.demo_email);
      if (config.demo_password) {
        setPassword(config.demo_password);
      }
      setError(null);
      setUnverifiedEmail(null);
    }
  };

  return (
    <div className="flex min-h-screen w-full bg-[#040D1A]">
      {/* Left Showroom Hero — Solid dark base + separate grid overlay so gradients never conflict */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#040D1A] via-[#002C5F] to-[#013F73] p-12 text-white lg:flex lg:w-[52%] xl:w-[55%]">
        <div className="bg-grid-pattern pointer-events-none absolute inset-0 opacity-70" />
        <div className="pointer-events-none absolute -right-24 -top-24 h-[460px] w-[460px] rounded-full bg-[#00AAD2]/22 blur-[110px]" />
        <div className="pointer-events-none absolute -bottom-28 -left-16 h-[400px] w-[400px] rounded-full bg-[#007FA8]/25 blur-[100px]" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-px bg-gradient-to-b from-transparent via-[#00AAD2]/35 to-transparent" />

        {/* Brand Lockup */}
        <Link to="/" className="relative z-10 inline-flex w-fit items-center gap-3.5 transition hover:opacity-90">
          <BrandMark inverted size="lg" />
          <div>
            <p className="text-base font-extrabold tracking-[0.16em] text-white">
              HYUNDAI INTELLIGENCE
            </p>
            <p className="text-xs font-medium text-[#7DD8EC]">
              Your Intelligent Automotive Consultant
            </p>
          </div>
        </Link>

        {/* Headline & Capabilities */}
        <div className="relative z-10 max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#00AAD2]/40 bg-[#007FA8]/20 px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-[#A5E8F7] backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-[#4CC9E6]" />
            Powered by Google Gemini &amp; Hybrid Vector RAG
          </span>
          <h1 className="mt-6 text-4xl font-extrabold leading-[1.12] tracking-tight text-white xl:text-[46px]">
            Explore. Compare. Discover Your Perfect{' '}
            <span className="bg-gradient-to-r from-[#4CC9E6] to-[#00AAD2] bg-clip-text text-transparent">
              Hyundai.
            </span>
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-slate-200/95">
            Upload official Hyundai PDF brochures, verify your email securely via Gmail OTP, compare
            models and trims side-by-side, and receive grounded answers with clickable page
            citations.
          </p>

          <div className="mt-8 grid gap-3.5 sm:grid-cols-2">
            {[
              {
                icon: <Car className="h-4 w-4 text-[#4CC9E6]" />,
                title: 'Hyundai Assistant',
                desc: 'Strictly covers Hyundai SUVs, sedans, hatchbacks & EVs across 14 brochures.',
              },
              {
                icon: <FileSearch className="h-4 w-4 text-[#4CC9E6]" />,
                title: 'Hybrid RRF Retrieval',
                desc: 'Gemini embeddings + TF-IDF + SQLite FTS5 BM25 search.',
              },
              {
                icon: <BookOpenCheck className="h-4 w-4 text-[#4CC9E6]" />,
                title: 'Verified Page Citations',
                desc: 'Every specification links directly to its exact brochure page.',
              },
              {
                icon: <CheckCircle2 className="h-4 w-4 text-[#4CC9E6]" />,
                title: 'Zero Spec Fabrication',
                desc: 'Explicitly reports when brochures lack an answer.',
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="rounded-2xl border border-white/[0.14] bg-[#061325]/55 p-4 shadow-lg backdrop-blur-md transition hover:border-[#00AAD2]/50 hover:bg-[#061325]/75"
              >
                <div className="mb-1.5 flex items-center gap-2 text-[13px] font-bold text-white">
                  {feat.icon}
                  {feat.title}
                </div>
                <p className="text-xs leading-relaxed text-slate-300">{feat.desc}</p>
              </div>
            ))}
          </div>

          {/* 14-Model Lineup Pills */}
          <div className="mt-7 flex flex-wrap items-center gap-1.5">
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
            ].map(
              (m) => (
                <span
                  key={m}
                  className="rounded-full border border-white/15 bg-white/[0.07] px-2.5 py-1 text-[10px] font-semibold tracking-wide text-slate-100"
                >
                  {m}
                </span>
              ),
            )}
          </div>
        </div>

        {/* Footer Trust Line */}
        <div className="relative z-10 space-y-2 border-t border-white/15 pt-5 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-200">
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
              JWT + Rotating Refresh Sessions &amp; Gmail OTP
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Independent AI consulting project — not officially affiliated with Hyundai Motor Company.
          </p>
        </div>
      </div>

      {/* Right Authentication Form — Hyundai Deep Navy Frame */}
      <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#061325] via-[#07182E] to-[#040D1A] px-6 py-10 sm:px-10">
        <div className="bg-grid-pattern pointer-events-none absolute inset-0 opacity-40" />
        <div className="pointer-events-none absolute right-0 top-0 h-72 w-72 rounded-full bg-[#00AAD2]/15 blur-[100px]" />

        <Link to="/" className="relative z-10 mb-6 flex items-center gap-3 lg:hidden">
          <BrandMark inverted size="md" />
          <div>
            <p className="text-sm font-extrabold tracking-[0.14em] text-white">
              HYUNDAI INTELLIGENCE
            </p>
            <p className="text-xs font-medium text-[#7DD8EC]">AI Automotive Consultant</p>
          </div>
        </Link>

        <div className="animate-fade-up relative z-10 w-full max-w-[450px] rounded-[28px] border border-white/20 bg-white p-8 shadow-[0_24px_80px_rgba(0,0,0,0.45)] sm:p-9">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[24px] font-extrabold tracking-tight text-hyundai-navy">
                {mode === 'login' ? 'Welcome back' : 'Create your account'}
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">
                {mode === 'login'
                  ? 'Sign in to access your brochures, comparisons, and consultant chat.'
                  : 'Register and verify your email with a 6-digit OTP sent via Gmail.'}
              </p>
            </div>
            <Link
              to="/"
              className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 transition hover:border-hyundai-active hover:text-hyundai-navy"
            >
              Home
            </Link>
          </div>

          {/* Segmented Mode Switcher */}
          <div className="mt-6 grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
            {(['login', 'register'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setMode(tab);
                  setError(null);
                  setUnverifiedEmail(null);
                  navigate(tab === 'login' ? '/login' : '/register', { replace: true });
                }}
                className={`rounded-xl py-2.5 text-xs font-bold tracking-wide transition ${
                  mode === tab
                    ? 'bg-white text-hyundai-navy shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            ))}
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p>{error}</p>
                  {unverifiedEmail && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate('/verify-email', {
                          state: { email: unverifiedEmail, notice: 'Enter your 6-digit OTP or request a new code.' },
                        })
                      }
                      className="mt-2 inline-flex items-center gap-1 font-bold text-hyundai-navy underline hover:text-hyundai-active"
                    >
                      Verify {unverifiedEmail} now <ArrowRight className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">Full Name</label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Rohan Sharma"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-10 pr-4 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-hyundai-active focus:bg-white focus:outline-none focus:ring-2 focus:ring-hyundai-active/20"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@gmail.com"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-10 pr-4 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-hyundai-active focus:bg-white focus:outline-none focus:ring-2 focus:ring-hyundai-active/20"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700">Password</label>
                {mode === 'login' &&
                  !(
                    email.trim().toLowerCase() === (config?.demo_email || 'consultant@hyundai-demo.local').toLowerCase() ||
                    email.trim().toLowerCase().endsWith('.local')
                  ) && (
                  <Link
                    to="/forgot-password"
                    className="text-[11px] font-semibold text-hyundai-active hover:underline"
                  >
                    Forgot password?
                  </Link>
                )}
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-10 pr-10 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-hyundai-active focus:bg-white focus:outline-none focus:ring-2 focus:ring-hyundai-active/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                  aria-label="Toggle password visibility"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {mode === 'register' && password.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div className="flex flex-1 gap-1">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <div
                          key={i}
                          className={`h-1 flex-1 rounded-full transition ${
                            i <= strength.score ? strength.color : 'bg-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[10px] font-bold text-slate-600">{strength.label}</span>
                  </div>
                  <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 text-[10px]">
                    {strength.rules.map((r) => (
                      <span key={r.text} className={r.ok ? 'font-semibold text-emerald-600' : 'text-slate-400'}>
                        {r.ok ? '✓' : '·'} {r.text}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {mode === 'register' && (
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showConfirmPw ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className={`w-full rounded-xl border bg-slate-50/70 py-2.5 pl-10 pr-10 text-sm text-slate-900 transition placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 ${
                      confirmPassword && confirmPassword !== password
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                        : 'border-slate-300 focus:border-hyundai-active focus:ring-hyundai-active/20'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                    aria-label="Toggle confirm password visibility"
                  >
                    {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {confirmPassword && confirmPassword !== password && (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">
                    Passwords do not match.
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#002C5F] to-[#004687] px-4 py-3 text-sm font-bold text-white shadow-lg shadow-[#002C5F]/20 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? (
                <span>{mode === 'login' ? 'Signing in...' : 'Creating account & sending OTP...'}</span>
              ) : (
                <>
                  {mode === 'login' ? 'Sign In to Workspace' : 'Register & Verify Email'}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {mode === 'register' && config && config.smtp_configured === false && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-800">
              <strong>Note:</strong> Gmail SMTP is not yet configured in <code>.env</code>. Registration
              will still create your unverified account, and live OTP delivery activates once{' '}
              <code>SMTP_EMAIL</code> and <code>SMTP_APP_PASSWORD</code> are added.
            </div>
          )}

          {config?.demo_login_enabled && config.demo_email && (
            <div className="mt-6 rounded-2xl border border-[#007FA8]/20 bg-[#EAF5F9]/80 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-hyundai-navy">Quick Reviewer Access</p>
                  <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">
                    {config.demo_email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fillDemoAccount}
                  className="shrink-0 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-hyundai-active shadow-xs ring-1 ring-[#007FA8]/20 transition hover:bg-hyundai-active hover:text-white"
                >
                  Fill Demo
                </button>
              </div>
            </div>
          )}

          <p className="mt-5 text-center text-[11px] text-slate-400">
            Already received a code?{' '}
            <Link to="/verify-email" className="font-semibold text-hyundai-active hover:underline">
              Verify email
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
