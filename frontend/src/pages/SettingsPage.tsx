import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, LogOut, Save, ShieldCheck, SlidersHorizontal, User } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { ProfileSettings } from '../types';

const ALL_COMPARE_CATEGORIES = [
  'Engine & Performance',
  'Transmission',
  'Safety',
  'Comfort & Convenience',
  'Technology & Infotainment',
  'Dimensions & Seating',
];

export const SettingsPage: React.FC = () => {
  const { user, logout, refreshUser } = useAuth();
  const [settings, setSettings] = useState<ProfileSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [fullName, setFullName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('light');
  const [includeCitations, setIncludeCitations] = useState(true);
  const [defaultCats, setDefaultCats] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    api
      .getProfileSettings()
      .then((res) => {
        setSettings(res);
        setFullName(res.user.full_name);
        setTheme(res.preferences.theme || 'light');
        setIncludeCitations(res.preferences.include_citations ?? true);
        setDefaultCats(res.preferences.default_compare_categories || ALL_COMPARE_CATEGORIES);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load settings.'))
      .finally(() => setLoading(false));
  }, []);

  const flash = (okMsg: string) => {
    setErr(null);
    setMsg(okMsg);
    window.setTimeout(() => setMsg((cur) => (cur === okMsg ? null : cur)), 3500);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving('profile');
    setErr(null);
    try {
      await api.updateProfile(fullName.trim());
      await refreshUser();
      flash('Profile updated successfully.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Profile update failed.');
    } finally {
      setSaving(null);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving('password');
    setErr(null);
    try {
      const res = await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      flash(res.message);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Password change failed.');
    } finally {
      setSaving(null);
    }
  };

  const handleSavePrefs = async () => {
    setSaving('prefs');
    setErr(null);
    try {
      await api.updatePreferences({
        theme,
        include_citations: includeCitations,
        default_compare_categories: defaultCats,
      });
      flash('Preferences saved.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to save preferences.');
    } finally {
      setSaving(null);
    }
  };

  const handleLogoutAll = async () => {
    if (!window.confirm('Sign out from all active sessions across devices?')) return;
    try {
      await api.logoutAll();
    } catch {
      // fall through
    }
    await logout();
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-hyundai-active" /> Loading settings...
      </div>
    );
  }

  const activeEmail = (settings?.user.email || user?.email || '').trim().toLowerCase();
  const isDemoAccount =
    activeEmail === 'consultant@hyundai-demo.local';

  return (
    <div className="h-full overflow-y-auto bg-gradient-to-b from-[#E6F2FC] via-[#F2F8FE] to-[#E2EFFB] px-5 py-7 sm:px-9">
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#061325]">Settings</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Manage your profile, account security, email verification status, and chat preferences.
          </p>
        </div>

        {msg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> {msg}
          </div>
        )}
        {err && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {err}
          </div>
        )}

        {/* Profile */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card">
          <div className="mb-4 flex items-center gap-2">
            <User className="h-4 w-4 text-hyundai-active" />
            <h3 className="text-sm font-extrabold text-hyundai-navy">Profile</h3>
          </div>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-hyundai-active"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Email Address</label>
                <input
                  type="email"
                  disabled
                  value={settings?.user.email || user?.email || ''}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving === 'profile'}
              className="inline-flex items-center gap-2 rounded-xl bg-hyundai-navy px-4 py-2 text-xs font-bold text-white transition hover:bg-hyundai-active disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving === 'profile' ? 'Saving...' : 'Update Profile'}
            </button>
          </form>
        </section>

        {/* Security */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <h3 className="text-sm font-extrabold text-hyundai-navy">Security</h3>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
              <CheckCircle2 className="h-3 w-3" /> {isDemoAccount ? 'Demo Account' : 'Email Verified'}
            </span>
          </div>

          {isDemoAccount ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#007FA8]/25 bg-[#EAF4F9]/70 px-4 py-3 text-xs font-medium text-[#002C5F]">
                Password reset and password changes are only available for accounts registered with
                an email address. This shared demo account has password changes disabled.
              </div>
              <button
                type="button"
                onClick={handleLogoutAll}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out All Sessions
              </button>
            </div>
          ) : (
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Current Password
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-hyundai-active"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Strong password (8+ chars)"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-hyundai-active"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={saving === 'password'}
                  className="inline-flex items-center gap-2 rounded-xl bg-hyundai-navy px-4 py-2 text-xs font-bold text-white transition hover:bg-hyundai-active disabled:opacity-50"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {saving === 'password' ? 'Updating...' : 'Change Password'}
                </button>
                <button
                  type="button"
                  onClick={handleLogoutAll}
                  className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign Out All Sessions
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Preferences */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card">
          <div className="mb-4 flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-hyundai-active" />
            <h3 className="text-sm font-extrabold text-hyundai-navy">Preferences</h3>
          </div>
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">Interface Theme</label>
              <div className="flex gap-2">
                {(['light', 'dark', 'system'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTheme(t)}
                    className={`rounded-xl px-4 py-2 text-xs font-bold capitalize transition ${
                      theme === t
                        ? 'bg-hyundai-navy text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={includeCitations}
                onChange={(e) => setIncludeCitations(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-hyundai-active"
              />
              Always show clickable brochure page citations in chat responses
            </label>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Default Comparison Categories
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_COMPARE_CATEGORIES.map((cat) => {
                  const active = defaultCats.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() =>
                        setDefaultCats((prev) =>
                          prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
                        )
                      }
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                        active
                          ? 'bg-hyundai-sky text-hyundai-navy ring-1 ring-hyundai-active/30'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSavePrefs}
              disabled={saving === 'prefs'}
              className="inline-flex items-center gap-2 rounded-xl bg-hyundai-navy px-4 py-2 text-xs font-bold text-white transition hover:bg-hyundai-active disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving === 'prefs' ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
