import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Car,
  FileText,
  GitCompareArrows,
  Loader2,
  MessageSquare,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import { api } from '../api/client';
import type { VehicleCardData } from '../types';

export const VehiclesPage: React.FC = () => {
  const navigate = useNavigate();
  const [vehicles, setVehicles] = useState<VehicleCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getVehicles()
      .then(setVehicles)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load vehicles.'))
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(() => {
    const set = new Set(vehicles.map((v) => v.category || 'Other'));
    return ['All', ...Array.from(set).sort()];
  }, [vehicles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles.filter((v) => {
      const catOk = categoryFilter === 'All' || (v.category || 'Other') === categoryFilter;
      const qOk =
        !q ||
        v.name.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.variants.some((vr) => vr.toLowerCase().includes(q));
      return catOk && qOk;
    });
  }, [vehicles, search, categoryFilter]);

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-7">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-hyundai-navy">
              Vehicle Explorer
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Models and variants are dynamically derived from your indexed Hyundai PDF brochures —
              nothing is hardcoded.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/app/documents')}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-hyundai-navy px-4 py-2.5 text-xs font-bold text-white transition hover:bg-hyundai-active"
          >
            <Upload className="h-4 w-4" /> Add More Brochures
          </button>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-3 shadow-card sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search models or variants..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-hyundai-active focus:bg-white"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  categoryFilter === cat
                    ? 'bg-hyundai-navy text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-hyundai-active" /> Discovering indexed
            vehicles...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-16 text-center shadow-card">
            <Car className="mx-auto mb-3 h-11 w-11 text-slate-300" />
            <p className="text-sm font-bold text-slate-700">No indexed Hyundai models found</p>
            <p className="mt-1 text-xs text-slate-500">
              Upload a Hyundai PDF brochure in the Brochure Library to populate this explorer.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {filtered.map((v) => {
              const isEv = /electric|ev/i.test(`${v.name} ${v.category}`);
              const isNLine = /n line/i.test(v.name);
              const headerGrad = isEv
                ? 'from-[#052936] via-[#005B73] to-[#008B9A]'
                : isNLine
                  ? 'from-[#0B1221] via-[#1B2438] to-[#002C5F]'
                  : 'from-[#061325] via-[#002C5F] to-[#004687]';
              return (
              <div
                key={v.id}
                className="flex flex-col justify-between overflow-hidden rounded-3xl border border-[#DCE5EE] bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-hover"
              >
                <div>
                  <div className={`relative flex items-start justify-between overflow-hidden bg-gradient-to-r ${headerGrad} px-6 py-5 text-white`}>
                    <div className="bg-grid-pattern pointer-events-none absolute inset-0 opacity-45" />
                    <div className="relative z-10">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          isNLine
                            ? 'bg-[#E6332A]/25 text-[#FFACA7] ring-1 ring-[#E6332A]/45'
                            : isEv
                              ? 'bg-[#00AAD2]/25 text-[#9CF0FF] ring-1 ring-[#00AAD2]/40'
                              : 'bg-white/15 text-[#7DD8EC]'
                        }`}
                      >
                        {v.category}
                      </span>
                      <h3 className="mt-2 text-2xl font-extrabold tracking-tight">
                        Hyundai {v.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-200">
                        {v.model_years.length > 0
                          ? `Brochure year(s): ${v.model_years.join(', ')}`
                          : 'Model year not specified in brochure metadata'}
                      </p>
                    </div>
                    <div className="relative z-10 flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
                      <Car className="h-6 w-6 text-[#4CC9E6]" />
                    </div>
                  </div>

                  <div className="space-y-4 p-6">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-slate-50 py-2.5">
                        <p className="tabular-nums text-base font-extrabold text-hyundai-navy">
                          {v.document_count}
                        </p>
                        <p className="text-[10px] font-semibold uppercase text-slate-500">PDFs</p>
                      </div>
                      <div className="rounded-xl bg-slate-50 py-2.5">
                        <p className="tabular-nums text-base font-extrabold text-hyundai-navy">
                          {v.page_count}
                        </p>
                        <p className="text-[10px] font-semibold uppercase text-slate-500">Pages</p>
                      </div>
                      <div className="rounded-xl bg-slate-50 py-2.5">
                        <p className="tabular-nums text-base font-extrabold text-hyundai-navy">
                          {v.variants.length || '—'}
                        </p>
                        <p className="text-[10px] font-semibold uppercase text-slate-500">Trims</p>
                      </div>
                    </div>

                    {v.summary && (
                      <p className="text-xs leading-relaxed text-slate-600">{v.summary}</p>
                    )}

                    <div>
                      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Detected Variants
                      </p>
                      {v.variants.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {v.variants.map((vr) => (
                            <span
                              key={vr}
                              className="rounded-full border border-hyundai-active/20 bg-hyundai-sky px-2.5 py-0.5 text-[11px] font-semibold text-hyundai-navy"
                            >
                              {vr}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] italic text-slate-400">
                          Variants not explicitly extracted from brochure text yet.
                        </p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Source Documents
                      </p>
                      {v.documents.map((d) => (
                        <div
                          key={d.id}
                          className="flex items-center gap-2 text-[11px] text-slate-600"
                        >
                          <FileText className="h-3.5 w-3.5 shrink-0 text-hyundai-active" />
                          <span className="truncate">{d.file_name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
                  <button
                    type="button"
                    onClick={() =>
                      navigate('/app/chat', {
                        state: {
                          starterPrompt: `Provide a structured breakdown of the Hyundai ${v.name} features, engines, safety, comfort, technology, and variants using the uploaded brochures.`,
                        },
                      })
                    }
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-hyundai-navy px-3 py-2 text-xs font-bold text-white transition hover:bg-hyundai-active"
                  >
                    <MessageSquare className="h-3.5 w-3.5" /> Ask Assistant
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigate('/app/compare', {
                        state: { vehicleA: v.name },
                      })
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-hyundai-active hover:text-hyundai-navy"
                  >
                    <GitCompareArrows className="h-3.5 w-3.5" /> Compare
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[11px] text-slate-500">
          <Sparkles className="h-4 w-4 shrink-0 text-hyundai-active" />
          Every model card above is generated directly from documents marked <strong>indexed</strong>{' '}
          in your accessible library.
        </div>
      </div>
    </div>
  );
};
