import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { DefaultBrochureItem, DocumentDetail, DocumentSummary, ProcessingStatus } from '../types';

interface Props {
  onLibraryChange: () => void;
}

const SUGGESTED_MODELS = [
  'Auto-detect',
  'Alcazar',
  'Creta',
  'i20',
  'Aura',
  'Venue',
  'Verna',
  'Exter',
  'Tucson',
  'Ioniq 5',
  'Grand i10 Nios',
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const DocumentsPage: React.FC<Props> = ({ onLibraryChange }) => {
  const [docs, setDocs] = useState<DocumentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadTab, setUploadTab] = useState<'system' | 'defaults'>('system');
  const [defaultBrochures, setDefaultBrochures] = useState<DefaultBrochureItem[]>([]);
  const [loadingDefaults, setLoadingDefaults] = useState(false);
  const [loadingDefaultName, setLoadingDefaultName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [vehicleModel, setVehicleModel] = useState('Auto-detect');
  const [modelYear, setModelYear] = useState('2026');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [inspectDoc, setInspectDoc] = useState<DocumentDetail | null>(null);
  const [loadingInspect, setLoadingInspect] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{ doc: DocumentSummary; url: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentSummary | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadDocs = useCallback(async () => {
    try {
      const list = await api.listDocuments({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        search: search.trim() || undefined,
      });
      setDocs(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load brochures.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  useEffect(() => {
    const hasPending = docs.some(
      (d) => d.processing_status === 'pending' || d.processing_status === 'processing',
    );
    if (!hasPending) return;
    const timer = window.setInterval(() => {
      loadDocs();
      onLibraryChange();
    }, 2000);
    return () => window.clearInterval(timer);
  }, [docs, loadDocs, onLibraryChange]);

  const loadDefaultCatalog = useCallback(async () => {
    setLoadingDefaults(true);
    try {
      const items = await api.listDefaultBrochures();
      setDefaultBrochures(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load default brochure catalog.');
    } finally {
      setLoadingDefaults(false);
    }
  }, []);

  const openUploadModal = (tab: 'system' | 'defaults') => {
    setError(null);
    setUploadTab(tab);
    setUploadOpen(true);
    if (tab === 'defaults') {
      loadDefaultCatalog();
    }
  };

  const handleLoadDefaults = async (fileNames?: string[]) => {
    const key = fileNames && fileNames.length === 1 ? fileNames[0] : '__all__';
    setLoadingDefaultName(key);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await api.loadDefaultBrochures(fileNames);
      if (res.added_count > 0) {
        setSuccessMsg(
          `Loaded ${res.added_count} official default brochure(s)${res.skipped_count > 0 ? ` (${res.skipped_count} already indexed)` : ''}.`,
        );
      } else {
        setSuccessMsg('All selected default brochures are already indexed in your library.');
      }
      await Promise.all([loadDocs(), loadDefaultCatalog()]);
      onLibraryChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load default brochures.');
    } finally {
      setLoadingDefaultName(null);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    setError(null);
    setSuccessMsg(null);
    setUploading(true);
    try {
      const modelVal = vehicleModel === 'Auto-detect' ? undefined : vehicleModel;
      const doc = await api.uploadDocument(selectedFile, modelVal, modelYear, true);
      setSuccessMsg(
        `"${doc.file_name}" indexed successfully — ${doc.chunk_count} chunks ready for ${doc.vehicle_model}.`,
      );
      setUploadOpen(false);
      setSelectedFile(null);
      setVehicleModel('Auto-detect');
      await loadDocs();
      onLibraryChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleReprocess = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      const updated = await api.reprocessDocument(id);
      setSuccessMsg(`Re-indexed "${updated.file_name}" (${updated.chunk_count} chunks).`);
      await loadDocs();
      onLibraryChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to re-index document.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = (doc: DocumentSummary) => {
    setDeleteTarget(doc);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const doc = deleteTarget;
    setDeleteTarget(null);
    setBusyId(doc.id);
    setError(null);
    try {
      await api.deleteDocument(doc.id);
      setSuccessMsg(`Deleted "${doc.file_name}".`);
      if (inspectDoc?.id === doc.id) setInspectDoc(null);
      await loadDocs();
      onLibraryChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete document.');
    } finally {
      setBusyId(null);
    }
  };

  const handleViewPdf = async (docOrId: DocumentSummary | string, download = false) => {
    const docId = typeof docOrId === 'string' ? docOrId : docOrId.id;
    const docObj = typeof docOrId === 'string' ? docs.find((d) => d.id === docId) : docOrId;
    try {
      const url = await api.getDocumentFileUrl(docId, download);
      if (download) {
        const a = document.createElement('a');
        a.href = url;
        a.download = docObj?.file_name || 'hyundai_brochure.pdf';
        a.click();
      } else if (docObj) {
        if (previewDoc?.url) URL.revokeObjectURL(previewDoc.url);
        setPreviewDoc({ doc: docObj, url });
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open PDF.');
    }
  };

  const closePreview = () => {
    if (previewDoc?.url) URL.revokeObjectURL(previewDoc.url);
    setPreviewDoc(null);
  };

  const handleInspect = async (docId: string) => {
    setLoadingInspect(true);
    try {
      const detail = await api.getDocument(docId, true);
      setInspectDoc(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to inspect chunks.');
    } finally {
      setLoadingInspect(false);
    }
  };

  const renderStatus = (status: ProcessingStatus) => {
    const map: Record<ProcessingStatus, { label: string; cls: string; icon: React.ReactNode }> = {
      indexed: {
        label: 'Indexed',
        cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
        icon: <CheckCircle2 className="h-3.5 w-3.5" />,
      },
      processing: {
        label: 'Processing',
        cls: 'bg-sky-50 text-sky-700 ring-sky-200',
        icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />,
      },
      pending: {
        label: 'Pending',
        cls: 'bg-amber-50 text-amber-700 ring-amber-200',
        icon: <Clock className="h-3.5 w-3.5" />,
      },
      failed: {
        label: 'Failed',
        cls: 'bg-rose-50 text-rose-700 ring-rose-200',
        icon: <AlertCircle className="h-3.5 w-3.5" />,
      },
    };
    const item = map[status];
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${item.cls}`}
      >
        {item.icon}
        {item.label}
      </span>
    );
  };

  const totalChunks = docs.reduce((sum, d) => sum + d.chunk_count, 0);
  const indexedCount = docs.filter((d) => d.processing_status === 'indexed').length;

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-7">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-hyundai-navy">
              Brochure Library
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              13 default Hyundai brochures are ready to load anytime, or upload your own automotive
              PDF brochures from your system.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openUploadModal('defaults')}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-hyundai-active/30 bg-hyundai-sky px-4 py-2.5 text-sm font-bold text-hyundai-navy transition hover:bg-hyundai-active hover:text-white"
            >
              <Layers className="h-4 w-4" /> Default Brochures
            </button>
            <button
              type="button"
              onClick={() => openUploadModal('system')}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#002C5F] to-[#007FA8] px-4 py-2.5 text-sm font-bold text-white shadow-glow transition hover:brightness-110"
            >
              <Upload className="h-4 w-4" /> Upload from System
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { label: 'Total Brochures', value: docs.length, tone: 'text-hyundai-navy', sub: 'PDF documents stored' },
            { label: 'Indexed & Ready', value: indexedCount, tone: 'text-emerald-600', sub: 'Active in RAG search' },
            { label: 'Total Chunks', value: totalChunks, tone: 'text-hyundai-active', sub: 'Embedded vector passages' },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                {kpi.label}
              </p>
              <p className={`tabular-nums mt-1.5 text-3xl font-extrabold tracking-tight ${kpi.tone}`}>
                {kpi.value}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">{kpi.sub}</p>
            </div>
          ))}
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="animate-fade-up flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {successMsg}
            </span>
            <button type="button" onClick={() => setSuccessMsg(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-3 shadow-card sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search brochure name or model..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-hyundai-active focus:bg-white"
            />
          </div>
          <div className="flex items-center gap-2">
            <div className="flex gap-1 overflow-x-auto">
              {['all', 'indexed', 'processing', 'failed'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    statusFilter === st
                      ? 'bg-hyundai-navy text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <div className="hidden rounded-lg border border-slate-200 bg-slate-50 p-0.5 sm:flex">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                title="Table view"
                className={`rounded-md p-1.5 transition ${
                  viewMode === 'table' ? 'bg-white text-hyundai-navy shadow-xs' : 'text-slate-400'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                title="Card view"
                className={`rounded-md p-1.5 transition ${
                  viewMode === 'grid' ? 'bg-white text-hyundai-navy shadow-xs' : 'text-slate-400'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="animate-pulse space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : docs.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-16 text-center shadow-card">
            <FileText className="mx-auto mb-3 h-11 w-11 text-slate-300" />
            <p className="text-sm font-bold text-slate-700">No Hyundai PDF brochures found</p>
            <p className="mt-1 text-xs text-slate-500">
              Upload a PDF brochure to automatically extract and index it for retrieval.
            </p>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {docs.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-hover"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-hyundai-sky text-hyundai-navy">
                      <FileText className="h-5 w-5" />
                    </div>
                    {renderStatus(doc.processing_status)}
                  </div>
                  <h3 className="mt-3 line-clamp-2 text-sm font-bold text-slate-900">
                    {doc.file_name}
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="rounded-full bg-hyundai-navy/8 px-2.5 py-0.5 text-[11px] font-bold text-hyundai-navy">
                      {doc.vehicle_model}
                      {doc.model_year ? ` · ${doc.model_year}` : ''}
                    </span>
                    <span className="tabular-nums rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                      {doc.page_count}p · {doc.chunk_count} chunks
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-slate-400">
                    Uploaded {formatDate(doc.uploaded_at)}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => handleInspect(doc.id)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-hyundai-active hover:text-hyundai-navy"
                  >
                    <Layers className="h-3.5 w-3.5" /> Inspect Chunks
                  </button>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => handleViewPdf(doc.id, false)}
                      title="View PDF"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-hyundai-sky hover:text-hyundai-navy"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReprocess(doc.id)}
                      disabled={busyId === doc.id}
                      title="Re-index"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700"
                    >
                      <RefreshCw className={`h-4 w-4 ${busyId === doc.id ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(doc)}
                      disabled={busyId === doc.id}
                      title="Delete"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/90 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Document</th>
                    <th className="px-4 py-3.5">Vehicle Model</th>
                    <th className="px-4 py-3.5">Uploaded</th>
                    <th className="px-4 py-3.5">Index</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {docs.map((doc) => (
                    <tr key={doc.id} className="transition hover:bg-slate-50/80">
                      <td className="px-5 py-4">
                        <div className="flex items-start gap-3">
                          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-hyundai-sky text-hyundai-navy">
                            <FileText className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-900">{doc.file_name}</p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                              <span className="tabular-nums">{formatBytes(doc.file_size_bytes)}</span>
                              {doc.source_type === 'verified_reference_pdf' && (
                                <span className="rounded bg-hyundai-sky px-1.5 py-0.5 font-semibold text-hyundai-active">
                                  Verified Seed
                                </span>
                              )}
                              {doc.source_type === 'market_summary_pdf' && (
                                <span className="rounded bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-800">
                                  Market Report
                                </span>
                              )}
                              {doc.source_url && (
                                <a
                                  href={doc.source_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-0.5 font-medium text-hyundai-active hover:underline"
                                >
                                  Source <ExternalLink className="h-2.5 w-2.5" />
                                </a>
                              )}
                            </div>
                            {doc.error_message && (
                              <p className="mt-1 text-[11px] text-rose-600">{doc.error_message}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="inline-flex rounded-full bg-hyundai-navy/8 px-2.5 py-1 text-xs font-bold text-hyundai-navy">
                          {doc.vehicle_model}
                          {doc.model_year ? ` · ${doc.model_year}` : ''}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-600">
                        {formatDate(doc.uploaded_at)}
                      </td>
                      <td className="tabular-nums whitespace-nowrap px-4 py-4 text-xs text-slate-600">
                        <span className="font-bold text-slate-800">{doc.page_count}</span> pages ·{' '}
                        <span className="font-bold text-slate-800">{doc.chunk_count}</span> chunks
                        {doc.embedding_provider && (
                          <p className="mt-0.5 truncate text-[10px] text-slate-400">
                            {doc.embedding_provider}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <div className="space-y-1.5">
                          {renderStatus(doc.processing_status)}
                          {(doc.processing_status === 'processing' || doc.processing_status === 'pending') && (
                            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-hyundai-active transition-all duration-300"
                                style={{ width: `${Math.max(10, doc.processing_progress ?? 20)}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-0.5">
                          <button
                            type="button"
                            onClick={() => handleInspect(doc.id)}
                            title="Inspect extracted chunks"
                            className="rounded-lg p-2 text-slate-500 transition hover:bg-hyundai-sky hover:text-hyundai-navy"
                          >
                            <Layers className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleViewPdf(doc.id, false)}
                            title="View PDF"
                            className="rounded-lg p-2 text-slate-500 transition hover:bg-hyundai-sky hover:text-hyundai-navy"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleViewPdf(doc.id, true)}
                            title="Download PDF"
                            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReprocess(doc.id)}
                            disabled={busyId === doc.id}
                            title="Re-index brochure"
                            className="rounded-lg p-2 text-slate-500 transition hover:bg-amber-50 hover:text-amber-700 disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`h-4 w-4 ${busyId === doc.id ? 'animate-spin' : ''}`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(doc)}
                            disabled={busyId === doc.id}
                            title="Delete brochure"
                            className="rounded-lg p-2 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Upload Modal */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 animate-fade-in bg-slate-950/50 backdrop-blur-[2px]"
            onClick={() => setUploadOpen(false)}
          />
          <div className="animate-fade-up relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-hyundai-navy">
                  Add Hyundai PDF Brochures
                </h3>
                <p className="text-xs text-slate-500">
                  Upload a PDF from your computer or pick from the built-in official Hyundai library
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Source Switcher */}
            <div className="mb-4 grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setUploadTab('system')}
                className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
                  uploadTab === 'system'
                    ? 'bg-white text-hyundai-navy shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Upload className="h-3.5 w-3.5" /> Upload from Your System
              </button>
              <button
                type="button"
                onClick={() => {
                  setUploadTab('defaults');
                  loadDefaultCatalog();
                }}
                className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
                  uploadTab === 'defaults'
                    ? 'bg-white text-hyundai-navy shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Layers className="h-3.5 w-3.5" /> Default Official Brochures
              </button>
            </div>

            {uploadTab === 'defaults' ? (
              <div className="flex min-h-0 flex-1 flex-col space-y-3 overflow-hidden">
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-hyundai-active/20 bg-hyundai-sky/60 px-4 py-3">
                  <div>
                    <p className="text-xs font-bold text-hyundai-navy">
                      Built-in Official Hyundai Collection ({defaultBrochures.length} PDFs)
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Load individual models or add every missing default brochure in one click.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={
                      loadingDefaults ||
                      loadingDefaultName !== null ||
                      defaultBrochures.every((d) => d.is_loaded)
                    }
                    onClick={() => handleLoadDefaults()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#002C5F] to-[#007FA8] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50"
                  >
                    {loadingDefaultName === '__all__' ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading...
                      </>
                    ) : defaultBrochures.length > 0 && defaultBrochures.every((d) => d.is_loaded) ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> All Loaded
                      </>
                    ) : (
                      <>Load All Missing</>
                    )}
                  </button>
                </div>

                <div className="flex-1 space-y-2 overflow-y-auto pr-1">
                  {loadingDefaults ? (
                    <div className="flex items-center justify-center py-12 text-xs text-slate-500">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin text-hyundai-active" /> Loading
                      official brochure catalog...
                    </div>
                  ) : defaultBrochures.length === 0 ? (
                    <p className="py-10 text-center text-xs text-slate-500">
                      No default brochures are bundled on this server.
                    </p>
                  ) : (
                    defaultBrochures.map((item) => (
                      <div
                        key={item.file_name}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-xs font-extrabold text-hyundai-navy">
                              Hyundai {item.vehicle_model}
                            </p>
                            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                              {item.vehicle_category} · {item.model_year}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {item.file_name} · {formatBytes(item.file_size_bytes)}
                            {item.is_loaded ? ` · ${item.page_count}p · ${item.chunk_count} chunks` : ''}
                          </p>
                        </div>
                        {item.is_loaded ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Loaded
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={loadingDefaultName !== null}
                            onClick={() => handleLoadDefaults([item.file_name])}
                            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-hyundai-navy px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-hyundai-active disabled:opacity-50"
                          >
                            {loadingDefaultName === item.file_name ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              'Add'
                            )}
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setUploadOpen(false)}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
            <form onSubmit={handleUpload} className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f && f.name.toLowerCase().endsWith('.pdf')) {
                    setSelectedFile(f);
                  } else {
                    setError('Please select a valid .pdf file.');
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition ${
                  dragActive
                    ? 'border-hyundai-active bg-hyundai-sky/70'
                    : 'border-slate-300 bg-slate-50/70 hover:border-hyundai-active hover:bg-hyundai-sky/30'
                }`}
              >
                <div className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-hyundai-sky text-hyundai-active">
                  <Upload className="h-6 w-6" />
                </div>
                {selectedFile ? (
                  <>
                    <p className="text-sm font-bold text-hyundai-navy">{selectedFile.name}</p>
                    <p className="tabular-nums mt-1 text-xs text-slate-500">
                      {formatBytes(selectedFile.size)} · Ready to index
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-bold text-slate-700">
                      Drop your Hyundai PDF brochure here
                    </p>
                    <p className="mt-1 text-xs text-slate-500">or click to browse (max 25 MB, PDF only)</p>
                  </>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setSelectedFile(f);
                  }}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Vehicle Model
                  </label>
                  <select
                    value={vehicleModel}
                    onChange={(e) => setVehicleModel(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium outline-none focus:border-hyundai-active"
                  >
                    {SUGGESTED_MODELS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Model Year (optional)
                  </label>
                  <input
                    type="text"
                    value={modelYear}
                    onChange={(e) => setModelYear(e.target.value)}
                    placeholder="2026"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-hyundai-active"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!selectedFile || uploading}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#002C5F] to-[#007FA8] px-5 py-2 text-sm font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Indexing...
                    </>
                  ) : (
                    <>Upload &amp; Index</>
                  )}
                </button>
              </div>
            </form>
            )}
          </div>
        </div>
      )}

      {/* Embedded PDF Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 animate-fade-in bg-slate-950/60 backdrop-blur-[2px]"
            onClick={closePreview}
          />
          <div className="animate-fade-up relative z-10 flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 bg-[#061325] px-5 py-3.5 text-white">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold">{previewDoc.doc.file_name}</h3>
                <p className="text-[11px] text-slate-300">
                  {previewDoc.doc.vehicle_model} · {previewDoc.doc.page_count} pages ·{' '}
                  {previewDoc.doc.chunk_count} indexed chunks
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleViewPdf(previewDoc.doc, true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
                <button
                  type="button"
                  onClick={closePreview}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                  aria-label="Close PDF preview"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <iframe
              title={`PDF Preview - ${previewDoc.doc.file_name}`}
              src={previewDoc.url}
              className="h-full w-full flex-1 bg-slate-100"
            />
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 animate-fade-in bg-slate-950/50 backdrop-blur-[2px]"
            onClick={() => setDeleteTarget(null)}
          />
          <div className="animate-fade-up relative z-10 w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-extrabold text-hyundai-navy">Delete brochure?</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              This will permanently delete <strong>{deleteTarget.file_name}</strong>, its PDF file,
              and all <strong>{deleteTarget.chunk_count}</strong> indexed vector chunks from RAG
              retrieval. This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chunk Inspector Drawer */}
      {(inspectDoc || loadingInspect) && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 animate-fade-in bg-slate-950/40 backdrop-blur-[2px]"
            onClick={() => setInspectDoc(null)}
          />
          <div className="animate-slide-right relative z-10 flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 bg-[#061325] px-5 py-4 text-white">
              <div>
                <h3 className="text-sm font-bold">Indexed RAG Chunks</h3>
                <p className="tabular-nums text-xs text-slate-300">
                  {inspectDoc
                    ? `${inspectDoc.file_name} (${inspectDoc.chunks.length} chunks)`
                    : 'Loading...'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectDoc(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {loadingInspect ? (
                <div className="flex items-center justify-center py-20 text-sm text-slate-500">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin text-hyundai-active" /> Loading
                  chunks...
                </div>
              ) : (
                inspectDoc?.chunks.map((ch) => (
                  <div
                    key={ch.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="tabular-nums font-bold text-hyundai-navy">
                        Chunk #{ch.chunk_index + 1} · Page {ch.page_number}
                      </span>
                      <span className="tabular-nums rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-500 ring-1 ring-slate-200">
                        ~{ch.token_estimate} tokens · {ch.embedding_model}
                      </span>
                    </div>
                    {ch.section_title && (
                      <p className="mb-1 text-xs font-bold text-hyundai-active">
                        {ch.section_title}
                      </p>
                    )}
                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                      {ch.content}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
