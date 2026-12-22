import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Cpu,
  Gauge,
  GitCompareArrows,
  Layers,
  Loader2,
  MessageSquare,
  Ruler,
  ShieldCheck,
  Sofa,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import { MarkdownMessage } from '../components/MarkdownMessage';
import type { CompareResponse, SystemStatus } from '../types';

interface Props {
  systemStatus: SystemStatus | null;
}

const CATEGORY_OPTIONS = [
  { id: 'Engine & Performance', icon: <Gauge className="h-3.5 w-3.5" /> },
  { id: 'Safety', icon: <ShieldCheck className="h-3.5 w-3.5" /> },
  { id: 'Comfort', icon: <Sofa className="h-3.5 w-3.5" /> },
  { id: 'Technology', icon: <Cpu className="h-3.5 w-3.5" /> },
  { id: 'Dimensions & Seating', icon: <Ruler className="h-3.5 w-3.5" /> },
  { id: 'Variants', icon: <Layers className="h-3.5 w-3.5" /> },
];

const DEFAULT_HYUNDAI_MODELS = [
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
];

export const ComparePage: React.FC<Props> = ({ systemStatus }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const models = systemStatus?.models_available ?? [];
  const [vehicleA, setVehicleA] = useState(models[0] || 'Alcazar');
  const [vehicleB, setVehicleB] = useState(models[1] || 'Creta');
  const [initializedModels, setInitializedModels] = useState(models.length > 0);

  useEffect(() => {
    const st = location.state as { vehicleA?: string; vehicleB?: string } | null;
    if (st?.vehicleA) setVehicleA(st.vehicleA);
    if (st?.vehicleB) setVehicleB(st.vehicleB);
  }, [location.state]);

  useEffect(() => {
    if (!initializedModels && models.length > 0) {
      setInitializedModels(true);
      const st = location.state as { vehicleA?: string; vehicleB?: string } | null;
      if (!st?.vehicleA && !models.includes(vehicleA)) setVehicleA(models[0]);
      if (!st?.vehicleB && models.length > 1 && !models.includes(vehicleB)) setVehicleB(models[1]);
    }
  }, [models, initializedModels, location.state, vehicleA, vehicleB]);
  const [categories, setCategories] = useState<string[]>([
    'Engine & Performance',
    'Safety',
    'Comfort',
    'Technology',
    'Dimensions & Seating',
  ]);
  const [variantFocus, setVariantFocus] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompareResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const toggleCat = (cat: string) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const swapVehicles = () => {
    setVehicleA(vehicleB);
    setVehicleB(vehicleA);
  };

  const runCompare = async (overrideA?: string, overrideB?: string, overrideFocus?: string) => {
    const a = overrideA ?? vehicleA;
    const b = overrideB ?? vehicleB;
    setLoading(true);
    setError(null);
    try {
      const res = await api.compareVehicles({
        vehicle_a: a,
        vehicle_b: b,
        categories: categories.length > 0 ? categories : CATEGORY_OPTIONS.map((c) => c.id),
        variant_focus: (overrideFocus ?? variantFocus).trim() || undefined,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comparison failed.');
    } finally {
      setLoading(false);
    }
  };

  const applyPreset = (a: string, b: string, focus = '') => {
    setVehicleA(a);
    setVehicleB(b);
    setVariantFocus(focus);
    runCompare(a, b, focus);
  };

  const copyReport = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.answer);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const modelOptions = models.length ? models : DEFAULT_HYUNDAI_MODELS;

  return (
    <div className="h-full overflow-y-auto bg-gradient-to-b from-[#E6F2FC] via-[#F2F8FE] to-[#E2EFFB] px-5 py-7 sm:px-9">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Builder Card */}
        <div className="animate-fade-up overflow-hidden rounded-3xl border border-[#BAD5EE] bg-white shadow-[0_16px_40px_-14px_rgba(0,56,140,0.22)]">
          <div className="h-2 w-full bg-gradient-to-r from-[#002F6C] via-[#008EC4] to-[#00C2F3]" />
          <div className="p-6 sm:p-7">
          <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-hyundai-navy">
                <GitCompareArrows className="h-5 w-5 text-hyundai-active" /> Side-by-Side Matrix
                Builder
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Compare two Hyundai models — or choose the same model twice to compare trims and
                variants.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'Alcazar vs Creta', a: 'Alcazar', b: 'Creta', focus: '' },
                { label: 'Creta EV vs Ioniq 5', a: 'Creta Electric', b: 'Ioniq 5', focus: '' },
                { label: 'Creta vs N Line', a: 'Creta', b: 'Creta N Line', focus: '' },
                {
                  label: 'Alcazar Trims',
                  a: 'Alcazar',
                  b: 'Alcazar',
                  focus: 'Executive, Prestige, Platinum, Signature',
                },
                { label: 'i20 vs Aura', a: 'i20', b: 'Aura', focus: '' },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p.a, p.b, p.focus)}
                  className="rounded-full border border-hyundai-active/20 bg-hyundai-sky/80 px-3 py-1.5 text-xs font-bold text-hyundai-navy transition hover:bg-hyundai-active hover:text-white"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* A vs B Selector with Swap */}
          <div className="grid items-center gap-3 md:grid-cols-[1fr_auto_1fr]">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition focus-within:border-hyundai-active focus-within:bg-white">
              <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-hyundai-active">
                Vehicle / Brochure A
              </label>
              <select
                value={vehicleA}
                onChange={(e) => setVehicleA(e.target.value)}
                className="w-full bg-transparent text-base font-extrabold text-hyundai-navy outline-none"
              >
                {modelOptions.map((m) => (
                  <option key={m} value={m}>
                    Hyundai {m}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={swapVehicles}
              title="Swap vehicles"
              aria-label="Swap vehicles"
              className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-hyundai-navy shadow-sm transition hover:rotate-180 hover:border-hyundai-active hover:bg-hyundai-sky"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition focus-within:border-hyundai-active focus-within:bg-white">
              <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-hyundai-active">
                Vehicle / Brochure B
              </label>
              <select
                value={vehicleB}
                onChange={(e) => setVehicleB(e.target.value)}
                className="w-full bg-transparent text-base font-extrabold text-hyundai-navy outline-none"
              >
                {modelOptions.map((m) => (
                  <option key={m} value={m}>
                    Hyundai {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Categories */}
          <div className="mt-5">
            <label className="mb-2 block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
              Comparison Focus Areas
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_OPTIONS.map((cat) => {
                const active = categories.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCat(cat.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-hyundai-navy text-white shadow-xs'
                        : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {cat.icon}
                    {cat.id}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Variant Focus & CTA */}
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1.5 block text-xs font-bold text-slate-600">
                Optional Variant or Customer Need
              </label>
              <input
                type="text"
                value={variantFocus}
                onChange={(e) => setVariantFocus(e.target.value)}
                placeholder="e.g. Executive vs Signature, or family highway trips with 6 seats"
                className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-hyundai-active focus:bg-white focus:ring-2 focus:ring-hyundai-active/15"
              />
            </div>
            <button
              type="button"
              onClick={() => runCompare()}
              disabled={loading}
              className="btn-hyundai inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" /> Generate Matrix
                </>
              )}
            </button>
          </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && !result && (
          <div className="animate-pulse rounded-3xl border border-slate-200 bg-white p-7 shadow-card">
            <div className="h-5 w-64 rounded bg-slate-200" />
            <div className="mt-5 h-36 rounded-2xl bg-slate-100" />
            <div className="mt-4 h-3 w-4/5 rounded bg-slate-100" />
          </div>
        )}

        {/* Result Matrix */}
        {result && (
          <div className="animate-fade-up overflow-hidden rounded-3xl border border-[#BAD5EE] bg-white shadow-[0_16px_40px_-14px_rgba(0,56,140,0.22)]">
            <div className="h-2 w-full bg-gradient-to-r from-[#002F6C] via-[#008EC4] to-[#00C2F3]" />
            <div className="p-6 sm:p-7">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-lg font-extrabold tracking-tight text-[#061325]">
                    {result.vehicle_a === result.vehicle_b
                      ? `Hyundai ${result.vehicle_a} — Variant Comparison`
                      : `Hyundai ${result.vehicle_a} vs Hyundai ${result.vehicle_b}`}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-slate-500">
                    Side-by-side overview across your selected categories
                  </p>
                </div>
                <button
                  type="button"
                  onClick={copyReport}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:border-[#007FA8]/50 hover:text-[#002C5F]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy Comparison
                    </>
                  )}
                </button>
              </div>

              <MarkdownMessage
                content={result.answer}
                citations={result.citations}
                showCitations={false}
              />

              {/* Contextual Follow-up Suggestions */}
              <div className="mt-6 border-t border-slate-100 pt-4">
                <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-600">
                  <MessageSquare className="h-3.5 w-3.5 text-[#007FA8]" /> Ask a follow-up question
                </p>
                <div className="flex flex-wrap gap-2">
                  {(result.metadata?.suggested_questions?.length
                    ? result.metadata.suggested_questions
                    : result.vehicle_a === result.vehicle_b
                      ? [
                          `Which Hyundai ${result.vehicle_a} trim offers the best value?`,
                          `Compare safety features across Hyundai ${result.vehicle_a} trims`,
                          `Which engine option is best on the Hyundai ${result.vehicle_a}?`,
                        ]
                      : [
                          `Which is better for city driving: ${result.vehicle_a} or ${result.vehicle_b}?`,
                          `Compare safety features of ${result.vehicle_a} and ${result.vehicle_b}`,
                          `Which gives better family space: ${result.vehicle_a} or ${result.vehicle_b}?`,
                          `Which trim should I pick between ${result.vehicle_a} and ${result.vehicle_b}?`,
                        ]
                  ).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => navigate('/app/chat', { state: { starterPrompt: q } })}
                      className="rounded-full border border-[#008EC4]/40 bg-[#DFF2FC] px-3.5 py-1.5 text-xs font-bold text-[#002F6C] transition hover:border-[#002F6C] hover:bg-gradient-to-r hover:from-[#002F6C] hover:to-[#007AC2] hover:text-white"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
