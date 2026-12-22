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

  const firstName = user?.full_name?.trim().split(/\s+/)[0] || 'there';

  const stats = [
    {
      label: 'Brochures',
      value: data.kpis.total_documents,
      icon: <FileText className="h-4 w-4 text-[#002C5F]" />,
    },
    {
      label: 'Ready',
      value: data.kpis.processed_documents,
      icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" />,
    },
    {
      label: 'Chats',
      value: data.kpis.total_conversations,
      icon: <MessageSquare className="h-4 w-4 text-[#007FA8]" />,
    },
    {
      label: 'Models',
      value: data.kpis.available_models,
      icon: <Car className="h-4 w-4 text-[#008B9A]" />,
    },
  ];

  return (
    <div className="h-full overflow-y-auto bg-white px-5 py-8 sm:px-9">
      <div className="mx-auto max-w-4xl space-y-8">
        {/* Clean Light Hero */}
        <section className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="pointer-events-none absolute -inset-2 rounded-full bg-[#00AAD2]/15 blur-lg" />
              <div className="relative">
                <BrandMark size="lg" />
              </div>
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Welcome, <span className="text-[#002C5F]">{firstName}!</span>
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                What would you like to explore today?
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/app/chat"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#061325] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#002C5F]"
            >
              <MessageSquare className="h-3.5 w-3.5" /> Start chat
            </Link>
            <Link
              to="/app/compare"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EAF0] bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:text-[#002C5F]"
            >
              <GitCompareArrows className="h-3.5 w-3.5" /> Compare
            </Link>
          </div>
        </section>

        {/* Minimal Stat Row */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((st) => (
            <div
              key={st.label}
              className="rounded-2xl border border-[#ECEFF3] bg-[#FBFCFE] p-4 transition hover:border-[#007FA8]/30 hover:bg-white"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{st.label}</span>
                {st.icon}
              </div>
              <p className="tabular-nums mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
                {st.value}
              </p>
            </div>
          ))}
        </section>

        {/* Clean Two-Column Lists */}
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-[#ECEFF3] bg-[#FBFCFE] p-5">
            <div className="mb-3.5 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Recent chats</h2>
              <Link
                to="/app/history"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#007FA8] hover:underline"
              >
                All <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            {data.recent_conversations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-white py-9 text-center">
                <p className="text-xs font-medium text-slate-500">No chats yet</p>
                <Link
                  to="/app/chat"
                  className="mt-1.5 inline-block text-xs font-semibold text-[#007FA8] hover:underline"
                >
                  Ask your first question
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {data.recent_conversations.map((conv) => (
                  <Link
                    key={conv.id}
                    to="/app/chat"
                    state={{ conversationId: conv.id }}
                    className="flex items-center justify-between gap-3 rounded-xl border border-transparent bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-[#007FA8]/30"
                  >
                    <p className="truncate text-[12.5px] font-semibold text-slate-800">
                      {conv.title}
                    </p>
                    <span className="tabular-nums shrink-0 text-[11px] text-slate-400">
                      {conv.message_count}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#ECEFF3] bg-[#FBFCFE] p-5">
            <div className="mb-3.5 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Brochures</h2>
              <Link
                to="/app/documents"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#007FA8] hover:underline"
              >
                Manage <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            {data.recent_documents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-white py-9 text-center">
                <p className="text-xs font-medium text-slate-500">No brochures yet</p>
                <Link
                  to="/app/documents"
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#007FA8] hover:underline"
                >
                  <Upload className="h-3 w-3" /> Upload PDF
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {data.recent_documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-semibold text-slate-800">
                        {doc.vehicle_model}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">{doc.file_name}</p>
                    </div>
                    <span className="shrink-0 text-[11px] font-medium text-slate-400">
                      {doc.page_count}p
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Clean Model Pills */}
        {data.models.length > 0 && (
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Hyundai models</h2>
              <Link
                to="/app/vehicles"
                className="text-xs font-medium text-[#007FA8] hover:underline"
              >
                Explore all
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
                  className="rounded-full border border-[#E6EAF0] bg-[#FBFCFE] px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#007FA8]/40 hover:bg-[#EAF4F9] hover:text-[#002C5F]"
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
