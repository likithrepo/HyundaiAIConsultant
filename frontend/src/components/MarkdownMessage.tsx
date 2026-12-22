import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Citation } from '../types';

interface Props {
  content: string;
  citations?: Citation[];
  onSelectCitation?: (citation: Citation, index: number) => void;
  showCitations?: boolean;
}

/**
 * Recursively splits literal HTML `<br>` tags inside React children into crisp stacked lines
 * or bullet rows, preventing raw `<br>` text from appearing inside Markdown table cells.
 */
const BR_SENTINEL = '__HYUNDAI_BR_BREAK__';

function renderCellChildren(node: React.ReactNode): React.ReactNode {
  const flat: React.ReactNode[] = [];

  const pushNode = (child: React.ReactNode) => {
    if (typeof child === 'string') {
      const parts = child.split(/<br\s*\/?>/gi);
      parts.forEach((part, idx) => {
        if (idx > 0) flat.push(BR_SENTINEL);
        if (part) flat.push(part);
      });
    } else if (Array.isArray(child)) {
      child.forEach(pushNode);
    } else {
      flat.push(child);
    }
  };

  pushNode(node);

  // Group nodes into separate lines separated by BR_SENTINEL
  const lines: React.ReactNode[][] = [[]];
  flat.forEach((item) => {
    if (item === BR_SENTINEL) {
      lines.push([]);
    } else {
      lines[lines.length - 1].push(item);
    }
  });

  const nonEmpty = lines.filter((ln) =>
    ln.some((el) => (typeof el === 'string' ? el.trim().length > 0 : el != null)),
  );

  if (nonEmpty.length <= 1) {
    return node;
  }

  return (
    <div className="space-y-1.5">
      {nonEmpty.map((ln, idx) => (
        <div key={idx} className="leading-relaxed">
          {ln.map((el, i) => (
            <React.Fragment key={i}>{el}</React.Fragment>
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * Renders structured assistant Markdown (tables, headings, bullets) and turns inline [S#]
 * tags into interactive citation pill buttons linked to retrieved brochure chunks.
 */
export const MarkdownMessage: React.FC<Props> = ({
  content,
  citations = [],
  onSelectCitation,
  showCitations = true,
}) => {
  // Normalize accidental HTML <br> tags outside tables into real line breaks.
  // When showCitations is false (natural chat interface), strip inline [S#], [W#],
  // (Page #) tags and legacy source notices so replies read cleanly like natural chat.
  let prepared = content.replace(/\u2022/g, '•');
  if (!showCitations) {
    prepared = prepared
      .replace(/^\s*>\s*\*\*Not from uploaded brochure:\*\*[^\n]*\n*/gim, '')
      .replace(/\n*>\s*\*?Compiled directly from[^\n]*\*?\s*$/gim, '')
      .replace(/^#{1,4}\s*Hyundai Brochure Consultant Response\s*\n*/gim, '')
      .replace(/\s*\[(?:S|W)\d+\]/gi, '')
      .replace(/\s*\((?:Page|Pg\.?|p\.?)\s*\d+(?:\s*[-–]\s*\d+)?\)/gi, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  const normalized = showCitations
    ? prepared.replace(/\[S(\d+)\]/g, (_, num) => `[[S${num}]](#cite-${num})`)
    : prepared;

  return (
    <div className="consultant-prose text-sm text-slate-800">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          table: ({ children }) => (
            <div className="consultant-table-wrap my-4 overflow-x-auto rounded-2xl border border-[#C9D8E6] bg-white shadow-sm">
              <table className="w-full min-w-[540px] border-collapse text-left text-[13px]">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-gradient-to-r from-[#061325] via-[#002C5F] to-[#004687] text-white">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-[0.06em] text-white/95 whitespace-nowrap">
              {renderCellChildren(children)}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-t border-[#E6EDF4] px-4 py-3 align-top text-slate-700 leading-relaxed">
              {renderCellChildren(children)}
            </td>
          ),
          tr: ({ children }) => (
            <tr className="transition-colors even:bg-[#F6F9FC] hover:bg-[#EAF5F9]/70">{children}</tr>
          ),
          a: ({ href, children }) => {
            if (href && href.startsWith('#cite-')) {
              const num = parseInt(href.replace('#cite-', ''), 10);
              const cit = citations[num - 1];
              if (!cit) {
                return (
                  <span className="mx-0.5 inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
                    S{num}
                  </span>
                );
              }
              return (
                <button
                  type="button"
                  onClick={() => onSelectCitation?.(cit, num - 1)}
                  title={`${cit.vehicle_model} — ${cit.file_name} (p. ${cit.page_number})`}
                  className="mx-0.5 inline-flex items-center rounded-md border border-hyundai-active/30 bg-hyundai-sky px-1.5 py-0.5 align-baseline text-[11px] font-bold text-hyundai-navy transition hover:border-hyundai-active hover:bg-hyundai-active hover:text-white"
                >
                  {children}
                </button>
              );
            }
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-hyundai-active underline decoration-hyundai-active/40 underline-offset-2 hover:text-hyundai-navy"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
};
