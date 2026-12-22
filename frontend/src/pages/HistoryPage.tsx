import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, MessageSquare, Search, Trash2 } from 'lucide-react';
import type { ConversationSummary } from '../types';

interface Props {
  conversations: ConversationSummary[];
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
}

export const HistoryPage: React.FC<Props> = ({
  conversations,
  onSelectConversation,
  onDeleteConversation,
}) => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.last_message_preview || '').toLowerCase().includes(q),
    );
  }, [conversations, search]);

  return (
    <div className="h-full overflow-y-auto bg-gradient-to-b from-[#E6F2FC] via-[#F2F8FE] to-[#E2EFFB] px-5 py-7 sm:px-9">
      <div className="mx-auto max-w-3xl space-y-5">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#061325]">Chat history</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Search, resume, or remove your saved chats.
          </p>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversations by title or preview..."
            className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm shadow-card outline-none focus:border-hyundai-active"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-16 text-center shadow-card">
            <MessageSquare className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            <p className="text-sm font-bold text-slate-700">No matching conversations</p>
            <p className="mt-1 text-xs text-slate-500">
              Start a new chat in Hyundai Assistant to build your history.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((conv) => (
              <div
                key={conv.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-card transition hover:border-hyundai-active/40 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-bold text-hyundai-navy">{conv.title}</h3>
                  {conv.last_message_preview && (
                    <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                      {conv.last_message_preview}
                    </p>
                  )}
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Updated {new Date(conv.updated_at).toLocaleString()} · {conv.message_count}{' '}
                    messages
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectConversation(conv.id);
                      navigate('/app/chat');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-hyundai-navy px-3.5 py-2 text-xs font-bold text-white transition hover:bg-hyundai-active"
                  >
                    Open <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Delete conversation "${conv.title}"?`)) {
                        onDeleteConversation(conv.id);
                      }
                    }}
                    className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete conversation"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
