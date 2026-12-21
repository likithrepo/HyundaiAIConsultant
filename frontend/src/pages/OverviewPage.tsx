import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Car,
  CheckCircle2,
  FileText,
  GitCompareArrows,
  Loader2,
  MessageSquare,
  Sparkles,
  Upload,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { DashboardOverview } from '../types';

export const OverviewPage: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getOverview()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-hyundai-active" /> Loading dashboard...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          {error || 'Unable to load dashboard overview.'}
        </div>
      </div>
    );
  }

  const kpis = [
    {
      label: 'Uploaded Brochures',
      value: data.kpis.total_documents,
      sub: 'Total accessible PDFs',
      accent: 'border-t-[#002C5F]',
      iconBg: 'bg-[#EAF4F9]',
      icon: <FileText className="h-5 w-5 text-[#002C5F]" />,
    },
    {
      label: 'Processed & Indexed',
      value: data.kpis.processed_documents,
      sub: 'Ready for RAG search',
      accent: 'border-t-emerald-500',
      iconBg: 'bg-emerald-50',
      icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
    },
    {
      label: 'Conversations',
      value: data.kpis.total_conversations,
      sub: 'Saved consultations',
      accent: 'border-t-[#007FA8]',
      iconBg: 'bg-[#EAF4F9]',
      icon: <MessageSquare className="h-5 w-5 text-[#007FA8]" />,
    },
    {
      label: 'Available Models',
      value: data.kpis.available_models,
      sub: data.models.slice(0, 3).join(', ') || 'No models indexed yet',
      accent: 'border-t-[#00AAD2]',
      iconBg: 'bg-[#EAF4F9]',
      icon: <Car className="h-5 w-5 text-[#008B9A]" />,
    },
  ];

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-7">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Welcome Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#061325] via-[#002C5F] to-[#005E8E] p-7 text-white shadow-elevated">
          <div className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full bg-[#00AAD2]/25 blur-3xl" />
          <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#7DD8EC]">
                <Sparkles className="h-3.5 w-3.5" /> Hyundai Intelligence Workspace
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Welcome back, {user?.full_name?.split(' ')[0] || 'Consultant'}
              </h2>
              <p className="mt-1.5 text-sm text-slate-200">
                All metrics below are queried live from your database and indexed brochure store.
                Ask natural-language questions, compare models, or upload new PDFs.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/app/chat"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-hyundai-navy shadow-sm transition hover:bg-hyundai-sky"
              >
                <MessageSquare className="h-4 w-4" /> Start AI Consultation
              </Link>
              <Link
                to="/app/documents"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"
              >
                <Upload className="h-4 w-4" /> Upload Brochure
              </Link>
            </div>
          </div>
        </section>

        {/* KPI Grid */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((k) => (
            <div
              key={k.label}
              className={`rounded-2xl border border-[#DCE5EE] border-t-[3px] ${k.accent} bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-hover`}
            >
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-600">
                  {k.label}
                </p>
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${k.iconBg}`}>
                  {k.icon}
                </div>
              </div>
              <p className="tabular-nums mt-2 text-3xl font-extrabold tracking-tight text-hyundai-navy">
                {k.value}
              </p>
              <p className="mt-1 truncate text-xs text-slate-500">{k.sub}</p>
            </div>
          ))}
        </section>

        {/* Main Columns */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Recent Conversations */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-hyundai-navy">Recent Conversations</h3>
              <Link
                to="/app/history"
                className="inline-flex items-center gap-1 text-xs font-semibold text-hyundai-active hover:underline"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {data.recent_conversations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center">
                <MessageSquare className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                <p className="text-xs font-semibold text-slate-600">No conversations yet</p>
                <Link
                  to="/app/chat"
                  className="mt-2 inline-block text-xs font-bold text-hyundai-active hover:underline"
                >
                  Ask your first Hyundai question
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {data.recent_conversations.map((conv) => (
                  <Link
                    key={conv.id}
                    to="/app/chat"
                    state={{ conversationId: conv.id }}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-3 transition hover:border-hyundai-active/30 hover:bg-hyundai-sky/30"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-800">{conv.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {new Date(conv.updated_at).toLocaleString()}
                      </p>
                    </div>
                    <span className="tabular-nums shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                      {conv.message_count} msgs
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Recently Indexed Brochures */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-hyundai-navy">Recent Brochures</h3>
              <Link
                to="/app/documents"
                className="inline-flex items-center gap-1 text-xs font-semibold text-hyundai-active hover:underline"
              >
                Manage <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {data.recent_documents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center">
                <FileText className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                <p className="text-xs font-semibold text-slate-600">No brochures uploaded yet</p>
                <Link
                  to="/app/documents"
                  className="mt-2 inline-block text-xs font-bold text-hyundai-active hover:underline"
                >
                  Upload your first PDF
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {data.recent_documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-800">{doc.file_name}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {doc.vehicle_model} · {doc.page_count}p · {doc.chunk_count} chunks
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        doc.processing_status === 'indexed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : doc.processing_status === 'failed'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {doc.processing_status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Quick Actions + Audit Activity */}
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card lg:col-span-1">
            <h3 className="mb-3 text-sm font-extrabold text-hyundai-navy">Quick Actions</h3>
            <div className="space-y-2">
              {[
                { to: '/app/vehicles', label: 'Explore Indexed Models', icon: <Car className="h-4 w-4" /> },
                { to: '/app/compare', label: 'Compare Two Vehicles', icon: <GitCompareArrows className="h-4 w-4" /> },
                { to: '/app/documents', label: 'Upload Hyundai PDF', icon: <Upload className="h-4 w-4" /> },
              ].map((a) => (
                <Link
                  key={a.to}
                  to={a.to}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-bold text-slate-700 transition hover:border-hyundai-active hover:bg-hyundai-sky/40 hover:text-hyundai-navy"
                >
                  <span className="flex items-center gap-2.5">
                    <span className="text-hyundai-active">{a.icon}</span>
                    {a.label}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                </Link>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card lg:col-span-2">
            <div className="mb-3 flex items-center gap-2">
              <Activity className="h-4 w-4 text-hyundai-active" />
              <h3 className="text-sm font-extrabold text-hyundai-navy">Recent Activity Log</h3>
            </div>
            {data.recent_activity.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No audit events recorded yet for this account.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.recent_activity.slice(0, 6).map((act) => (
                  <div key={act.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <div className="min-w-0">
                      <span className="font-bold text-slate-800">{act.action.replace(/_/g, ' ')}</span>
                      <span className="ml-2 text-slate-500">({act.resource_type})</span>
                    </div>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {new Date(act.timestamp).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
