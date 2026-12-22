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
    <div className="grid min-h-screen w-full grid-cols-1 bg-[#D2ECFC] lg:grid-cols-12">
      {/* Left Aligned Showcase Column (6/12) — Rich Saturated Hyundai Sky */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-[#8FC2E8] bg-gradient-to-br from-[#B5DFFA] via-[#D6EEFE] to-[#A8D7F8] p-10 text-slate-800 lg:col-span-6 lg:flex xl:p-14">
        <div className="bg-dot-light pointer-events-none absolute inset-0 opacity-80" />
        <div className="pointer-events-none absolute -right-24 -top-24 h-[460px] w-[460px] rounded-full bg-[#00C2F5]/[0.38] blur-[100px]" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-[400px] w-[400px] rounded-full bg-[#0046B8]/[0.26] blur-[95px]" />

        {/* Top Brand Lockup */}
        <Link to="/" className="relative z-10 inline-flex w-fit items-center gap-3 transition hover:opacity-85">
          <BrandMark size="md" />
          <div className="leading-tight">
            <p className="text-[14px] font-extrabold tracking-[0.11em] text-[#003580]">
              HYUNDAI
            </p>
            <p className="text-[11px] font-bold text-[#0074BD]">
              Showroom Assistant
            </p>
          </div>
        </Link>

        {/* Vertically Centered Content Block */}
        <div className="relative z-10 my-auto w-full max-w-xl py-8">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#0095D6]/40 bg-white px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#003580] shadow-[0_6px_16px_-6px_rgba(0,68,168,0.22)]">
            <Sparkles className="h-3.5 w-3.5 text-[#0095D6]" />
            14 Official Brochures · Voice &amp; Chat
          </span>
          <h1 className="mt-6 text-4xl font-extrabold leading-[1.07] tracking-tight text-[#031533] xl:text-[48px]">
            Explore. Compare. Find your{' '}
            <span className="text-hyundai-gradient">Hyundai.</span>
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-[#1E3A5F]">
            Browse official Hyundai brochures, compare models and trims side by side, and get
            clear answers tailored to your driving needs.
          </p>

          {/* Strict Equal-Height 2x2 Feature Grid */}
          <div className="mt-8 grid grid-cols-2 items-stretch gap-4">
            {[
              {
                icon: <Car className="h-4 w-4 text-white" />,
                iconBg: 'from-[#002F73] to-[#006CB5]',
                title: 'Hyundai Assistant',
                desc: 'Dedicated to Hyundai SUVs, sedans, hatchbacks & EVs.',
              },
              {
                icon: <FileSearch className="h-4 w-4 text-white" />,
                iconBg: 'from-[#007AC2] to-[#00C2F5]',
                title: 'Smart Search',
                desc: 'Checks engines, safety, trims & dimensions in seconds.',
              },
              {
                icon: <BookOpenCheck className="h-4 w-4 text-white" />,
                iconBg: 'from-[#007E8F] to-[#00B5C8]',
                title: 'Side-by-Side',
                desc: 'Clean comparison tables for any two Hyundai models.',
              },
              {
                icon: <CheckCircle2 className="h-4 w-4 text-white" />,
                iconBg: 'from-[#001D4A] to-[#00509E]',
                title: 'Natural Chat',
                desc: 'Ask by text or voice with smart follow-up prompts.',
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="card-punch flex h-full flex-col rounded-2xl border border-[#8FC2E8] bg-white p-4 shadow-[0_8px_20px_-10px_rgba(0,56,140,0.20)]"
              >
                <div className="mb-2.5 flex items-center gap-2.5 text-[13.5px] font-extrabold text-[#031533]">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${feat.iconBg} shadow-sm`}
                  >
                    {feat.icon}
                  </span>
                  <span>{feat.title}</span>
                </div>
                <p className="text-xs leading-relaxed text-[#334E68]">{feat.desc}</p>
              </div>
            ))}
          </div>

          {/* Structured Cobalt Lineup Strip */}
          <div className="mt-6 rounded-2xl bg-gradient-to-r from-[#00245C] via-[#003F91] to-[#007AC2] p-4 shadow-[0_14px_30px_-10px_rgba(0,56,140,0.45)]">
            <p className="mb-2.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#66E5FF]">
              14 Preloaded Hyundai Models
            </p>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 xl:grid-cols-5">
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
                  className="truncate rounded-full border border-white/25 bg-white/15 px-2 py-1 text-center text-[10px] font-bold text-white"
                >
                  {m}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Trust Line */}
        <div className="relative z-10 flex flex-col gap-1 border-t border-[#8FC2E8] pt-4 text-xs text-[#1E3A5F]">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#046C4E]">
            <ShieldCheck className="h-4 w-4 text-[#059669]" />
            Secure email verification &amp; private saved chats
          </span>
          <p className="text-[11px] text-[#334E68]">
            Independent Hyundai guide project — not officially affiliated with Hyundai Motor Company.
          </p>
        </div>
      </div>

      {/* Right Centered Form Column (6/12) */}
      <div className="relative flex flex-col items-center justify-center bg-gradient-to-br from-[#D0ECFC] via-[#EBF6FE] to-[#BCE2FA] px-5 py-10 sm:px-10 lg:col-span-6">
        <div className="bg-dot-light pointer-events-none absolute inset-0 opacity-50" />
        <Link to="/" className="relative z-10 mb-6 flex items-center gap-2.5 lg:hidden">
          <BrandMark size="md" />
          <div className="leading-tight">
            <p className="text-sm font-extrabold tracking-[0.1em] text-[#003580]">
              HYUNDAI
            </p>
            <p className="text-[11px] font-bold text-[#0074BD]">Showroom Assistant</p>
          </div>
        </Link>

        <div className="animate-fade-up relative z-10 w-full max-w-[456px] overflow-hidden rounded-3xl border-2 border-[#7CC3EA]/80 bg-white shadow-[0_28px_64px_-16px_rgba(0,56,140,0.30)]">
          <div className="h-2 w-full bg-gradient-to-r from-[#002F73] via-[#0095D6] to-[#00C2F5]" />
          <div className="p-8 sm:p-9">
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
                  email.trim().toLowerCase() !== (config?.demo_email || 'consultant@hyundai-demo.local').toLowerCase() && (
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
              className="btn-hyundai mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold disabled:opacity-60"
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
            <div className="mt-6 rounded-2xl border border-[#007FA8]/30 bg-gradient-to-r from-[#EAF5F9] to-[#F3F9FC] p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#002C5F]">Quick Reviewer Access</p>
                  <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">
                    {config.demo_email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fillDemoAccount}
                  className="shrink-0 rounded-xl bg-[#002C5F] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#007FA8]"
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
    </div>
  );
};
