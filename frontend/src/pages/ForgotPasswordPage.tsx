import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound, Loader2, Mail } from 'lucide-react';
import { api } from '../api/client';
import { BrandMark } from '../components/BrandMark';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isDemoEmail =
    email.trim().toLowerCase() === 'consultant@hyundai-demo.local';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (isDemoEmail) {
      setError('Password reset is disabled for the demo account. Only email-registered accounts can reset their password.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.forgotPassword(email.trim());
      if (res.email_sent) {
        setMessage(res.message);
      } else {
        setError(res.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-canvas-gradient flex min-h-screen items-center justify-center px-5 py-10">
      <div className="animate-fade-up w-full max-w-md rounded-panel border border-line bg-surface p-8 shadow-soft">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <span className="text-xs font-bold tracking-[0.14em] text-ink">
              HYUNDAI INTELLIGENCE
            </span>
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
          </Link>
        </div>

        <h1 className="text-2xl font-bold text-ink">Forgot password</h1>
        <p className="mt-1.5 text-body text-muted">
          Enter your registered email and we&apos;ll send a single-use reset link via Gmail.
        </p>

        {message && (
          <div className="mt-4 flex items-start gap-2 rounded-card border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{message}</span>
          </div>
        )}
        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-card border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-input border border-line bg-shell/50 py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-muted outline-none focus:border-accent focus:bg-surface"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-ink px-4 py-3 text-sm font-semibold text-surface transition hover:bg-ink/90 disabled:opacity-50"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send Reset Link'}
          </button>
        </form>
      </div>
    </div>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.resetPassword(token, password);
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-canvas-gradient flex min-h-screen items-center justify-center px-5 py-10">
      <div className="animate-fade-up w-full max-w-md rounded-panel border border-line bg-surface p-8 shadow-soft">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-card bg-blush/60 text-accent">
          <KeyRound className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold text-ink">Set a new password</h1>
        <p className="mt-1.5 text-body text-muted">
          Use at least 8 characters with uppercase, lowercase, and a number.
        </p>

        {!token && (
          <div className="mt-4 rounded-card border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
            Missing reset token. Open the link from your email or request a new one on{' '}
            <Link to="/forgot-password" className="underline">
              Forgot Password
            </Link>
            .
          </div>
        )}
        {message && (
          <div className="mt-4 rounded-card border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            {message}{' '}
            <Link to="/login" className="font-bold underline">
              Sign in now
            </Link>
            .
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-card border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password"
            className="w-full rounded-input border border-line bg-shell/50 px-3.5 py-2.5 text-sm text-ink placeholder:text-muted outline-none focus:border-accent focus:bg-surface"
          />
          <input
            type="password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Confirm new password"
            className="w-full rounded-input border border-line bg-shell/50 px-3.5 py-2.5 text-sm text-ink placeholder:text-muted outline-none focus:border-accent focus:bg-surface"
          />
          <button
            type="submit"
            disabled={submitting || !token || Boolean(message)}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-ink px-4 py-3 text-sm font-semibold text-surface transition hover:bg-ink/90 disabled:opacity-50"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
};
