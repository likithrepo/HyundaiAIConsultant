import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Car,
  CheckCircle2,
  FileText,
  GitCompareArrows,
  Loader2,
  MessageSquare,
  Upload,
} from 'lucide-react';
import { api } from '../api/client';
import { BrandMark } from '../components/BrandMark';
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
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load home.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-white text-sm text-slate-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#007FA8]" /> Loading...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white p-8">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          {error || 'Unable to load overview.'}
        </div>
      </div>
    );
  }

  const rawFirst = user?.full_name?.trim().split(/\s+/)[0] || '';
  const greeting =
    !rawFirst || rawFirst.toLowerCase() === 'showroom' ? 'Welcome back' : `Welcome, ${rawFirst}`;

  const stats = [
    {
      label: 'Brochures',
      value: data.kpis.total_documents,
      accent: 'from-[#002F6C] to-[#006CB5]',
      bar: 'from-[#002F6C] to-[#0095CF]',
      icon: <FileText className="h-4 w-4 text-white" />,
    },
    {
      label: 'Ready',
      value: data.kpis.processed_documents,
      accent: 'from-[#047857] to-[#10B981]',
      bar: 'from-[#059669] to-[#2DD4BF]',
      icon: <CheckCircle2 className="h-4 w-4 text-white" />,
    },
    {
      label: 'Chats',
      value: data.kpis.total_conversations,
      accent: 'from-[#007AC2] to-[#00C2F3]',
      bar: 'from-[#008EC4] to-[#00D4FF]',
      icon: <MessageSquare className="h-4 w-4 text-white" />,
    },
    {
      label: 'Models',
      value: data.kpis.available_models,
      accent: 'from-[#001D4A] to-[#00509E]',
      bar: 'from-[#002863] to-[#007AC2]',
      icon: <Car className="h-4 w-4 text-white" />,
    },
  ];

  return (
    <div className="h-full overflow-y-auto bg-gradient-to-b from-[#E6F2FC] via-[#F2F8FE] to-[#E2EFFB] px-5 py-7 sm:px-9">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Punchy Light Hero Banner with Saturated Hyundai Accent Ribbon */}
        <section className="overflow-hidden rounded-3xl border border-[#BAD5EE] bg-white shadow-[0_16px_40px_-14px_rgba(0,56,140,0.22)]">
          <div className="h-2 w-full bg-gradient-to-r from-[#002F6C] via-[#008EC4] to-[#00C2F3]" />
          <div className="flex flex-col items-start justify-between gap-5 p-6 sm:flex-row sm:items-center sm:p-7">
            <div className="flex items-center gap-4">
              <div className="relative">
                <div className="pointer-events-none absolute -inset-2.5 rounded-2xl bg-[#00AAD2]/20 blur-lg" />
                <div className="relative">
                  <BrandMark size="lg" />
                </div>
              </div>
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-[#061325] sm:text-3xl">
                  {greeting}
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Explore specifications, compare models, and consult your brochure library.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/app/chat"
                className="btn-hyundai inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold"
              >
                <MessageSquare className="h-3.5 w-3.5" /> Start chat
              </Link>
              <Link
                to="/app/compare"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-[#002C5F] shadow-xs transition hover:border-[#002C5F] hover:bg-[#F2F7FB]"
              >
                <GitCompareArrows className="h-3.5 w-3.5" /> Compare
              </Link>
            </div>
          </div>
        </section>

        {/* Punchy KPI Cards */}
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {stats.map((st) => (
            <div
              key={st.label}
              className="card-punch overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_4px_14px_-4px_rgba(0,44,95,0.08)]"
            >
              <div className={`h-1.5 w-full bg-gradient-to-r ${st.bar}`} />
              <div className="p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-slate-500">
                    {st.label}
                  </span>
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br ${st.accent} shadow-sm`}
                  >
                    {st.icon}
                  </span>
                </div>
                <p className="tabular-nums mt-3 text-3xl font-extrabold tracking-tight text-[#061325]">
                  {st.value}
                </p>
              </div>
            </div>
          ))}
        </section>

        {/* Clean Two-Column Lists */}
        <div className="grid gap-5 md:grid-cols-2">
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_6px_20px_-8px_rgba(0,44,95,0.08)] sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[15px] font-extrabold tracking-tight text-[#061325]">
                Recent conversations
              </h2>
              <Link
                to="/app/history"
                className="inline-flex items-center gap-1 rounded-full bg-[#EAF4F9] px-3 py-1 text-[11px] font-bold text-[#002C5F] transition hover:bg-[#007FA8] hover:text-white"
              >
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            {data.recent_conversations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-[#F7FAFD] py-9 text-center">
                <p className="text-xs font-semibold text-slate-600">No conversations yet</p>
                <Link
                  to="/app/chat"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#007FA8] hover:text-[#002C5F] hover:underline"
                >
                  Start a conversation <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {data.recent_conversations.map((conv) => (
                  <Link
                    key={conv.id}
                    to="/app/chat"
                    state={{ conversationId: conv.id }}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#F8FAFD] px-3.5 py-2.5 transition hover:border-[#007FA8]/50 hover:bg-white hover:shadow-xs"
                  >
                    <p className="truncate text-[12.5px] font-bold text-slate-800">
                      {conv.title}
                    </p>
                    <span className="tabular-nums shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-[#002C5F] ring-1 ring-slate-200">
                      {conv.message_count}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_6px_20px_-8px_rgba(0,44,95,0.08)] sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[15px] font-extrabold tracking-tight text-[#061325]">
                Brochure library
              </h2>
              <Link
                to="/app/documents"
                className="inline-flex items-center gap-1 rounded-full bg-[#EAF4F9] px-3 py-1 text-[11px] font-bold text-[#002C5F] transition hover:bg-[#007FA8] hover:text-white"
              >
                Manage <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            {data.recent_documents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-[#F7FAFD] py-9 text-center">
                <p className="text-xs font-semibold text-slate-600">No brochures uploaded</p>
                <Link
                  to="/app/documents"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#007FA8] hover:text-[#002C5F] hover:underline"
                >
                  <Upload className="h-3 w-3" /> Upload PDF
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {data.recent_documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#F8FAFD] px-3.5 py-2.5 transition hover:border-[#007FA8]/35 hover:bg-white"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-bold text-[#061325]">
                        {doc.vehicle_model}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">{doc.file_name}</p>
                    </div>
                    <span className="tabular-nums shrink-0 rounded-full bg-[#EAF4F9] px-2.5 py-0.5 text-[11px] font-bold text-[#002C5F]">
                      {doc.page_count}p
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Punchy Model Pills */}
        {data.models.length > 0 && (
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_6px_20px_-8px_rgba(0,44,95,0.08)] sm:p-6">
            <div className="mb-3.5 flex items-center justify-between">
              <h2 className="text-[15px] font-extrabold tracking-tight text-[#061325]">
                Available Hyundai models
              </h2>
              <Link
                to="/app/vehicles"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#007FA8] hover:text-[#002C5F] hover:underline"
              >
                Explore all <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {data.models.map((m) => (
                <Link
                  key={m}
                  to="/app/chat"
                  state={{
                    starterPrompt: `Tell me about the Hyundai ${m} features, specifications, and variants.`,
                  }}
                  className="rounded-full border border-slate-200 bg-[#F7FAFD] px-3.5 py-1.5 text-xs font-bold text-[#002C5F] transition hover:-translate-y-0.5 hover:border-[#002C5F] hover:bg-[#002C5F] hover:text-white hover:shadow-sm"
                >
                  {m}
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
