import React from 'react';
import { BookOpen, ExternalLink, FileText, Hash, X } from 'lucide-react';
import { api } from '../api/client';
import type { Citation } from '../types';

interface Props {
  citations: Citation[];
  activeIndex: number | null;
  onSelectIndex: (index: number) => void;
  onClose: () => void;
}

const HYUNDAI_MODEL_RE =
  /\b(hyundai|alcazar|aura|bayon|creta|exter|nios|i10|i20|ioniq|kona|palisade|santa\s+fe|elantra|sonata|staria|casper|inster|tucson|venue|verna|santro|xcent)\b/i;

function isHyundaiModel(name?: string): boolean {
  return Boolean(name && HYUNDAI_MODEL_RE.test(name));
}

export const CitationDrawer: React.FC<Props> = ({
  citations,
  activeIndex,
  onSelectIndex,
  onClose,
}) => {
  if (activeIndex === null || !citations.length) return null;

  const active = citations[activeIndex] || citations[0];
  const showMatchScore = isHyundaiModel(active.vehicle_model) && active.score > 0;
  const pct = showMatchScore ? Math.min(100, Math.round(active.score * 100)) : 0;

  const handleOpenPdf = async (docId: string) => {
    try {
      const url = await api.getDocumentFileUrl(docId, false);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      // handled silently
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 animate-fade-in bg-slate-950/40 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="animate-slide-right relative z-10 flex h-full w-full max-w-[440px] flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#061325] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00AAD2]/20 text-[#4CC9E6]">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight">Source References</h3>
              <p className="tabular-nums text-[11px] text-slate-300">
                {citations.length} brochure excerpt(s) cited
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            aria-label="Close source panel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Selected Excerpt */}
        <div className="border-b border-slate-200 bg-gradient-to-b from-[#EAF5F9]/80 to-white p-5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-hyundai-navy px-2.5 py-0.5 text-[11px] font-bold text-white">
              <Hash className="h-3 w-3" /> S{activeIndex + 1} · {isHyundaiModel(active.vehicle_model) ? `Hyundai ${active.vehicle_model}` : active.vehicle_model}
            </span>
            {showMatchScore && (
              <span className="tabular-nums text-xs font-bold text-hyundai-active">
                {pct}% match
              </span>
            )}
          </div>

          {showMatchScore && (
            <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#002C5F] to-[#00AAD2] transition-all duration-300"
                style={{ width: `${Math.max(8, pct)}%` }}
              />
            </div>
          )}

          <div className="mb-1.5 flex items-center gap-2 text-[13px] font-bold text-slate-900">
            <FileText className="h-4 w-4 shrink-0 text-hyundai-navy" />
            <span className="truncate">{active.file_name}</span>
          </div>

          <div className="mb-3 flex flex-wrap gap-1.5 text-[11px]">
            <span className="tabular-nums rounded-md bg-white px-2 py-0.5 font-semibold text-slate-700 ring-1 ring-slate-200">
              Page {active.page_number}
            </span>
            {active.section_title && (
              <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-slate-700 ring-1 ring-slate-200">
                {active.section_title}
              </span>
            )}
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium uppercase tracking-wide text-slate-500">
              {active.retrieval_method}
            </span>
          </div>

          <div className="max-h-56 overflow-y-auto rounded-2xl border border-slate-200/90 bg-white p-4 text-[12.5px] leading-relaxed text-slate-700 shadow-inner">
            {active.excerpt}
          </div>

          <div className="mt-3.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleOpenPdf(active.document_id)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-hyundai-navy px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-hyundai-active"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Open Brochure PDF
            </button>
            {active.source_url && (
              <a
                href={active.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Hyundai.com Source
              </a>
            )}
          </div>
        </div>

        {/* All Retrieved Chunks */}
        <div className="flex-1 overflow-y-auto p-4">
          <p className="mb-2.5 px-1 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
            All Retrieved Chunks
          </p>
          <div className="space-y-2">
            {citations.map((cit, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={cit.chunk_id}
                  type="button"
                  onClick={() => onSelectIndex(idx)}
                  className={`w-full rounded-2xl border p-3.5 text-left transition ${
                    selected
                      ? 'border-hyundai-active bg-hyundai-sky/60 ring-1 ring-hyundai-active/25'
                      : 'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-hyundai-navy">
                      [S{idx + 1}] {cit.vehicle_model} · p.{cit.page_number}
                    </span>
                    {isHyundaiModel(cit.vehicle_model) && cit.score > 0 && (
                      <span className="tabular-nums text-[11px] font-bold text-slate-500">
                        {Math.round(cit.score * 100)}%
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11px] font-semibold text-hyundai-active">
                    {cit.section_title}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                    {cit.excerpt}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

