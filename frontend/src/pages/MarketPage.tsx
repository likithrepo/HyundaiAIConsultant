import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from '../api/client';
import type { MarketListingsResponse, MarketSummary } from '../types';

interface Props {
  onPublishedToRag: () => void;
}

const FLAG_LABELS: Record<string, { label: string; cls: string }> = {
  duplicate: { label: 'Duplicate', cls: 'bg-slate-100 text-slate-600 ring-slate-200' },
  zero_engine_size: { label: '0.0L Engine', cls: 'bg-amber-50 text-amber-800 ring-amber-200' },
  price_outlier: { label: 'Price Outlier', cls: 'bg-rose-50 text-rose-700 ring-rose-200' },
  mpg_anomaly: { label: 'MPG Anomaly', cls: 'bg-purple-50 text-purple-700 ring-purple-200' },
};

const DIST_COLORS = ['bg-[#002C5F]', 'bg-[#007FA8]', 'bg-[#00AAD2]', 'bg-slate-400'];

export const MarketPage: React.FC<Props> = ({ onPublishedToRag }) => {
  const [summary, setSummary] = useState<MarketSummary | null>(null);
  const [listings, setListings] = useState<MarketListingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [modelFilter, setModelFilter] = useState('all');
  const [fuelFilter, setFuelFilter] = useState('all');
  const [transFilter, setTransFilter] = useState('all');
  const [maxPrice, setMaxPrice] = useState('');
  const [anomaliesOnly, setAnomaliesOnly] = useState(false);
  const [sortBy, setSortBy] = useState('price');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(0);
  const limit = 25;
  const fileRef = useRef<HTMLInputElement>(null);

  const loadSummary = useCallback(async () => {
    const res = await api.getMarketSummary(true);
    setSummary(res);
    return res;
  }, []);

  const loadListings = useCallback(async () => {
    const res = await api.getMarketListings({
      model: modelFilter,
      fuel_type: fuelFilter,
      transmission: transFilter,
      max_price: maxPrice ? Number(maxPrice) : undefined,
      anomalies_only: anomaliesOnly,
      hide_duplicates: !anomaliesOnly,
      sort_by: sortBy,
      sort_dir: sortDir,
      limit,
      offset: page * limit,
    });
    setListings(res);
  }, [modelFilter, fuelFilter, transFilter, maxPrice, anomaliesOnly, sortBy, sortDir, page]);

  useEffect(() => {
    (async () => {
      try {
        const s = await loadSummary();
        if (s.has_data) await loadListings();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load market data.');
      } finally {
        setLoading(false);
      }
    })();
  }, [loadSummary]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (summary?.has_data) {
      loadListings().catch(() => {});
    }
  }, [summary?.has_data, loadListings]);

  const handleUpload = async (file: File) => {
    setError(null);
    setNotice(null);
    setUploading(true);
    try {
      const s = await api.uploadMarketCsv(file);
      setSummary(s);
      setPage(0);
      setNotice(
        `Loaded "${file.name}" — ${s.dataset?.row_count.toLocaleString()} rows parsed, ${s.dataset?.duplicate_count} duplicates flagged, ${s.dataset?.whitespace_fixed_count} whitespace entries trimmed.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handlePublishRag = async () => {
    setError(null);
    setNotice(null);
    setPublishing(true);
    try {
      const res = await api.publishMarketToRag();
      setNotice(
        `Added "${res.file_name}" to your Brochure Library so you can ask questions about it in Hyundai Assistant.`,
      );
      onPublishedToRag();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add market summary to library.');
    } finally {
      setPublishing(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Clear the uploaded CSV market dataset?')) return;
    await api.deleteMarketData();
    setSummary({ has_data: false });
    setListings(null);
    setNotice('Market dataset cleared.');
  };

  const maxModelPrice = Math.max(1, ...(summary?.models?.map((m) => m.median_price) ?? [1]));
  const maxModelMpg = Math.max(1, ...(summary?.models?.map((m) => m.avg_mpg ?? 0) ?? [1]));

  const renderSegmentedBar = (title: string, items: { name: string; count: number }[]) => {
    const total = items.reduce((sum, i) => sum + i.count, 0) || 1;
    return (
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
        <h3 className="mb-3 text-sm font-bold text-hyundai-navy">{title}</h3>
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
          {items.map((item, idx) => (
            <div
              key={item.name}
              title={`${item.name}: ${item.count.toLocaleString()}`}
              className={`${DIST_COLORS[idx % DIST_COLORS.length]} transition-all`}
              style={{ width: `${(item.count / total) * 100}%` }}
            />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
          {items.map((item, idx) => (
            <span key={item.name} className="inline-flex items-center gap-1.5 text-slate-600">
              <span className={`h-2.5 w-2.5 rounded-sm ${DIST_COLORS[idx % DIST_COLORS.length]}`} />
              <span className="font-semibold text-slate-800">{item.name}</span>
              <span className="tabular-nums text-slate-400">
                {((item.count / total) * 100).toFixed(1)}%
              </span>
            </span>
          ))}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-hyundai-active" /> Loading market data...
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-gradient-to-b from-[#E6F2FC] via-[#F2F8FE] to-[#E2EFFB] px-5 py-7 sm:px-9">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-[#061325]">
              <BarChart3 className="h-6 w-6 text-[#007FA8]" /> Used Car Market Analytics
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Upload your Hyundai CSV dataset to clean anomalies, analyze UK used-car prices (£)
              &amp; MPG, and optionally add a summary to your Brochure Library.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUpload(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#002C5F] to-[#007FA8] px-4 py-2.5 text-sm font-bold text-white shadow-glow transition hover:brightness-110 disabled:opacity-50"
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {summary?.has_data ? 'Replace CSV' : 'Upload CSV Dataset'}
            </button>
            {summary?.has_data && (
              <>
                <button
                  type="button"
                  onClick={handlePublishRag}
                  disabled={publishing}
                  className="inline-flex items-center gap-2 rounded-xl border border-hyundai-active/25 bg-hyundai-sky px-4 py-2.5 text-sm font-bold text-hyundai-navy transition hover:bg-hyundai-active hover:text-white disabled:opacity-50"
                >
                  {publishing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <BookPlus className="h-4 w-4" />
                  )}
                  Add to Library
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  title="Clear dataset"
                  className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="animate-fade-up flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {!summary?.has_data ? (
          <div
            onClick={() => fileRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white px-6 py-20 text-center shadow-card transition hover:border-hyundai-active hover:bg-hyundai-sky/20"
          >
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-hyundai-sky text-hyundai-active">
              <Database className="h-8 w-8" />
            </div>
            <h3 className="text-lg font-extrabold text-hyundai-navy">
              Drop or select your Hyundai CSV file
            </h3>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500">
              Expects columns like{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-hyundai-navy">
                model, year, price, transmission, mileage, fuelType, tax(£), mpg, engineSize
              </code>
              . Automatically cleans whitespace, detects duplicates, and flags outliers.
            </p>
          </div>
        ) : (
          <>
            {/* KPIs */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                  Unique Listings
                </p>
                <p className="tabular-nums mt-1.5 text-2xl font-extrabold text-hyundai-navy">
                  {summary.kpis?.listings_analyzed.toLocaleString()}
                </p>
                <p className="tabular-nums mt-0.5 text-[11px] text-slate-400">
                  {summary.dataset?.row_count.toLocaleString()} raw rows · {summary.kpis?.year_min}–
                  {summary.kpis?.year_max}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                  Median Price (£)
                </p>
                <p className="tabular-nums mt-1.5 text-2xl font-extrabold text-emerald-700">
                  £{summary.kpis?.median_price.toLocaleString()}
                </p>
                <p className="tabular-nums mt-0.5 text-[11px] text-slate-400">
                  Avg £{summary.kpis?.avg_price.toLocaleString()} (outliers excluded)
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                  Avg Fuel Economy
                </p>
                <p className="tabular-nums mt-1.5 text-2xl font-extrabold text-hyundai-active">
                  {summary.kpis?.avg_mpg ?? 'N/A'} MPG
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">Cleaned (5–120 MPG)</p>
              </div>
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                  Models Covered
                </p>
                <p className="tabular-nums mt-1.5 text-2xl font-extrabold text-hyundai-navy">
                  {summary.kpis?.models_count}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-slate-400">
                  {summary.dataset?.file_name}
                </p>
              </div>
            </div>

            {/* Data Quality Strip */}
            <div className="rounded-2xl border border-amber-200/90 bg-amber-50/75 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-amber-900">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Automated Data Quality Audit
                </span>
                <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                  <span className="tabular-nums rounded-full bg-white px-2.5 py-0.5 text-slate-700 ring-1 ring-amber-200">
                    {summary.dataset?.whitespace_fixed_count} whitespace trimmed
                  </span>
                  <span className="tabular-nums rounded-full bg-white px-2.5 py-0.5 text-slate-700 ring-1 ring-amber-200">
                    {summary.dataset?.duplicate_count} duplicates
                  </span>
                  <span className="tabular-nums rounded-full bg-white px-2.5 py-0.5 text-amber-800 ring-1 ring-amber-200">
                    {summary.dataset?.zero_engine_count} zero-engine (0.0L)
                  </span>
                  <span className="tabular-nums rounded-full bg-white px-2.5 py-0.5 text-rose-700 ring-1 ring-rose-200">
                    {summary.dataset?.price_outlier_count} price outliers
                  </span>
                  <span className="tabular-nums rounded-full bg-white px-2.5 py-0.5 text-purple-700 ring-1 ring-purple-200">
                    {summary.dataset?.mpg_anomaly_count} MPG anomalies
                  </span>
                </div>
              </div>
            </div>

            {/* Segmented Breakdown Bars */}
            <div className="grid gap-4 lg:grid-cols-2">
              {renderSegmentedBar('Fuel Type Mix', summary.fuel_breakdown ?? [])}
              {renderSegmentedBar('Transmission Mix', summary.transmission_breakdown ?? [])}
            </div>

            {/* Price & MPG Charts */}
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
                <h3 className="mb-4 text-sm font-bold text-hyundai-navy">
                  Median Price by Model (£)
                </h3>
                <div className="space-y-3">
                  {summary.models?.slice(0, 10).map((m) => (
                    <div
                      key={m.model}
                      className="grid grid-cols-[88px_1fr_76px] items-center gap-2.5 text-xs"
                    >
                      <span className="truncate font-semibold text-slate-700">{m.model}</span>
                      <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#002C5F] to-[#00AAD2]"
                          style={{ width: `${Math.max(4, (m.median_price / maxModelPrice) * 100)}%` }}
                        />
                      </div>
                      <span className="tabular-nums text-right font-bold text-hyundai-navy">
                        £{m.median_price.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
                <h3 className="mb-4 text-sm font-bold text-hyundai-navy">
                  Average Fuel Efficiency by Model (MPG)
                </h3>
                <div className="space-y-3">
                  {summary.models
                    ?.filter((m) => m.avg_mpg !== null)
                    .sort((a, b) => (b.avg_mpg ?? 0) - (a.avg_mpg ?? 0))
                    .slice(0, 10)
                    .map((m) => (
                      <div
                        key={m.model}
                        className="grid grid-cols-[88px_1fr_68px] items-center gap-2.5 text-xs"
                      >
                        <span className="truncate font-semibold text-slate-700">{m.model}</span>
                        <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-teal-400"
                            style={{ width: `${Math.max(4, ((m.avg_mpg ?? 0) / maxModelMpg) * 100)}%` }}
                          />
                        </div>
                        <span className="tabular-nums text-right font-bold text-emerald-700">
                          {m.avg_mpg} mpg
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>

            {/* Listings Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
              <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200 bg-slate-50/70 p-4">
                <select
                  value={modelFilter}
                  onChange={(e) => {
                    setModelFilter(e.target.value);
                    setPage(0);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                >
                  <option value="all">All Models</option>
                  {summary.models?.map((m) => (
                    <option key={m.model} value={m.model}>
                      {m.model} ({m.count})
                    </option>
                  ))}
                </select>
                <select
                  value={fuelFilter}
                  onChange={(e) => {
                    setFuelFilter(e.target.value);
                    setPage(0);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                >
                  <option value="all">All Fuels</option>
                  {summary.fuel_breakdown?.map((f) => (
                    <option key={f.name} value={f.name}>
                      {f.name} ({f.count})
                    </option>
                  ))}
                </select>
                <select
                  value={transFilter}
                  onChange={(e) => {
                    setTransFilter(e.target.value);
                    setPage(0);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                >
                  <option value="all">All Transmissions</option>
                  {summary.transmission_breakdown?.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name} ({t.count})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={maxPrice}
                  onChange={(e) => {
                    setMaxPrice(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Max £"
                  className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <select
                  value={`${sortBy}:${sortDir}`}
                  onChange={(e) => {
                    const [col, dir] = e.target.value.split(':');
                    setSortBy(col);
                    setSortDir(dir as 'asc' | 'desc');
                    setPage(0);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                >
                  <option value="price:desc">Price: High → Low</option>
                  <option value="price:asc">Price: Low → High</option>
                  <option value="mpg:desc">MPG: High → Low</option>
                  <option value="mileage:asc">Mileage: Low → High</option>
                  <option value="year:desc">Year: Newest</option>
                </select>
                <label className="ml-auto inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-amber-800">
                  <input
                    type="checkbox"
                    checked={anomaliesOnly}
                    onChange={(e) => {
                      setAnomaliesOnly(e.target.checked);
                      setPage(0);
                    }}
                    className="rounded border-slate-300"
                  />
                  Anomalies only
                </label>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Model</th>
                      <th className="px-3 py-3">Year</th>
                      <th className="px-3 py-3">Price</th>
                      <th className="px-3 py-3">Transmission</th>
                      <th className="px-3 py-3">Mileage</th>
                      <th className="px-3 py-3">Fuel</th>
                      <th className="px-3 py-3">Tax</th>
                      <th className="px-3 py-3">MPG</th>
                      <th className="px-3 py-3">Engine</th>
                      <th className="px-4 py-3">Quality</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {listings?.items.map((row) => (
                      <tr key={row.id} className="transition hover:bg-slate-50/90">
                        <td className="px-4 py-2.5 font-bold text-hyundai-navy">{row.model}</td>
                        <td className="tabular-nums px-3 py-2.5">{row.year}</td>
                        <td className="tabular-nums px-3 py-2.5 font-bold text-slate-900">
                          £{row.price.toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5">{row.transmission}</td>
                        <td className="tabular-nums px-3 py-2.5">
                          {row.mileage.toLocaleString()} mi
                        </td>
                        <td className="px-3 py-2.5">{row.fuel_type}</td>
                        <td className="tabular-nums px-3 py-2.5">£{row.tax}</td>
                        <td className="tabular-nums px-3 py-2.5">{row.mpg}</td>
                        <td className="tabular-nums px-3 py-2.5">{row.engine_size.toFixed(1)}L</td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {row.anomaly_flags.length === 0 ? (
                              <span className="font-medium text-emerald-600">Clean</span>
                            ) : (
                              row.anomaly_flags.map((flag) => {
                                const meta = FLAG_LABELS[flag] || {
                                  label: flag,
                                  cls: 'bg-slate-100 text-slate-600 ring-slate-200',
                                };
                                return (
                                  <span
                                    key={flag}
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${meta.cls}`}
                                  >
                                    {meta.label}
                                  </span>
                                );
                              })
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {listings && (
                <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
                  <span className="tabular-nums">
                    Showing {listings.total === 0 ? 0 : page * limit + 1}–
                    {Math.min(listings.total, (page + 1) * limit)} of{' '}
                    {listings.total.toLocaleString()}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={page === 0}
                      onClick={() => setPage((p) => Math.max(0, p - 1))}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold hover:bg-slate-50 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" /> Prev
                    </button>
                    <button
                      type="button"
                      disabled={(page + 1) * limit >= listings.total}
                      onClick={() => setPage((p) => p + 1)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold hover:bg-slate-50 disabled:opacity-40"
                    >
                      Next <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
