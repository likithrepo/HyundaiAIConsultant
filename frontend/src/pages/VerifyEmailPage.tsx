import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, MailCheck, RefreshCw } from 'lucide-react';
import { api } from '../api/client';
import { BrandMark } from '../components/BrandMark';
import { useAuth } from '../context/AuthContext';

export const VerifyEmailPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { verifyEmail } = useAuth();
  const state = (location.state as { email?: string; notice?: string; emailSent?: boolean; cooldown?: number } | null) || {};

  const [email, setEmail] = useState(state.email || '');
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(state.emailSent ? state.cooldown ?? 60 : 0);
  const [notice, setNotice] = useState<string | null>(state.notice || null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await verifyEmail(email.trim(), otp.trim());
      setVerified(true);
      setNotice('Email verified successfully! Redirecting to your workspace...');
      window.setTimeout(() => navigate('/app', { replace: true }), 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim() || cooldown > 0) return;
    setError(null);
    setResending(true);
    try {
      const res = await api.resendOtp(email.trim());
      setNotice(res.message);
      setCooldown(res.resend_cooldown_seconds || 60);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend OTP.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#EAF3FA] via-[#F7FAFD] to-[#E6F2F9] px-5 py-10">
      <div className="animate-fade-up w-full max-w-md overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_24px_60px_-16px_rgba(0,44,95,0.16)]">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#002C5F] via-[#007FA8] to-[#00AAD2]" />
        <div className="p-8">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <span className="text-xs font-extrabold tracking-[0.14em] text-hyundai-navy">
              HYUNDAI INTELLIGENCE
            </span>
          </Link>
          <Link
            to="/register"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-hyundai-navy"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Change email
          </Link>
        </div>

        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-hyundai-sky text-hyundai-active">
          <MailCheck className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-hyundai-navy">
          Verify your email
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Enter the 6-digit OTP sent to your Gmail inbox. Codes expire after 5 minutes.
        </p>

        {notice && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleVerify} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@gmail.com"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-hyundai-active focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              6-Digit Verification Code (OTP)
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-center font-mono text-2xl font-extrabold tracking-[0.45em] text-hyundai-navy outline-none focus:border-hyundai-active focus:bg-white focus:ring-2 focus:ring-hyundai-active/20"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || verified || otp.length !== 6}
            className="btn-hyundai flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Verifying...
              </>
            ) : verified ? (
              <>
                <CheckCircle2 className="h-4 w-4" /> Verified!
              </>
            ) : (
              'Verify Email & Continue'
            )}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
          <span className="text-slate-500">Didn&apos;t receive the code?</span>
          <button
            type="button"
            disabled={cooldown > 0 || resending || !email.trim()}
            onClick={handleResend}
            className="inline-flex items-center gap-1 font-bold text-hyundai-active hover:text-hyundai-navy disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
            {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
          </button>
        </div>
        </div>
      </div>
    </div>
  );
};
