import React, { useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Car,
  ChevronLeft,
  ChevronRight,
  FileText,
  GitCompareArrows,
  History,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { ConversationSummary, SystemStatus } from '../types';
import { BrandMark } from './BrandMark';

interface Props {
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (id: string) => void;
  systemStatus: SystemStatus | null;
  children: React.ReactNode;
}

const ROUTE_TITLES: Record<string, string> = {
  '/app': 'Home',
  '/app/chat': 'Assistant',
  '/app/vehicles': 'Vehicles',
  '/app/compare': 'Compare',
  '/app/documents': 'Brochures',
  '/app/market': 'Market Data',
  '/app/history': 'Chat History',
  '/app/settings': 'Settings',
};

function formatRelativeTime(iso: string): string {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.max(0, Math.floor(diffMs / 60000));
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

function stripPreviewMarkdown(text?: string | null): string {
  if (!text) return '';
  return text.replace(/[*_#`~]+/g, '').replace(/\s+/g, ' ').trim();
}

export const Layout: React.FC<Props> = ({
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  systemStatus,
  children,
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyQuery, setHistoryQuery] = useState('');

  const navItems: {
    to: string;
    end?: boolean;
    label: string;
    icon: React.ReactNode;
    badge?: string;
  }[] = [
    { to: '/app', end: true, label: 'Home', icon: <Home className="h-[16px] w-[16px]" /> },
    { to: '/app/chat', label: 'Assistant', icon: <MessageSquare className="h-[16px] w-[16px]" /> },
    { to: '/app/vehicles', label: 'Vehicles', icon: <Car className="h-[16px] w-[16px]" /> },
    {
      to: '/app/compare',
      label: 'Compare',
      icon: <GitCompareArrows className="h-[16px] w-[16px]" />,
    },
    {
      to: '/app/documents',
      label: 'Brochures',
      icon: <FileText className="h-[16px] w-[16px]" />,
      badge: systemStatus ? String(systemStatus.indexed_documents) : undefined,
    },
    { to: '/app/market', label: 'Market Data', icon: <BarChart3 className="h-[16px] w-[16px]" /> },
    { to: '/app/history', label: 'History', icon: <History className="h-[16px] w-[16px]" /> },
    { to: '/app/settings', label: 'Settings', icon: <Settings className="h-[16px] w-[16px]" /> },
  ];

  const filteredConversations = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.last_message_preview || '').toLowerCase().includes(q),
    );
  }, [conversations, historyQuery]);

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const handleCreateChat = () => {
    onNewChat();
    navigate('/app/chat');
    setDrawerOpen(false);
  };

  const SidebarContent = (isMobile = false) => {
    const slim = collapsed && !isMobile;
    return (
      <div className="flex h-full flex-col border-r border-line bg-shell text-ink">
        {/* Clean Brand Header */}
        <div
          className={`flex items-center py-5 ${slim ? 'justify-center px-2' : 'justify-between px-4'}`}
        >
          <button
            type="button"
            onClick={() => navigate('/app')}
            className="flex items-center gap-2.5 overflow-hidden text-left"
          >
            <BrandMark size="sm" />
            {!slim && (
              <span className="truncate text-[14px] font-bold tracking-[0.06em] text-ink">
                HYUNDAI
              </span>
            )}
          </button>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className="hidden rounded-lg p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 lg:inline-flex"
              aria-label={slim ? 'Expand sidebar' : 'Collapse sidebar'}
              title={slim ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {slim ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          )}
        </div>

        {/* Navigation */}
        <div className={`flex-1 overflow-y-auto ${slim ? 'px-2' : 'px-3'}`}>
          <nav className="space-y-0.5">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={slim ? item.label : undefined}
                onClick={() => setDrawerOpen(false)}
                className={({ isActive }) =>
                  `group flex w-full items-center rounded-full py-2.5 text-[13px] transition ${
                    slim ? 'justify-center px-2' : 'justify-between px-3'
                  } ${
                    isActive
                      ? 'bg-surface font-semibold text-ink shadow-soft'
                      : 'font-medium text-muted hover:bg-surface/70 hover:text-ink'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-2.5">
                      <span
                        className={
                          isActive ? 'text-ink' : 'text-muted group-hover:text-ink'
                        }
                      >
                        {item.icon}
                      </span>
                      {!slim && <span>{item.label}</span>}
                    </span>
                    {!slim && item.badge !== undefined && (
                      <span
                        className={`tabular-nums flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-bold ${
                          isActive
                            ? 'bg-ink text-surface'
                            : 'bg-line text-muted'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Minimal Shortcuts */}
          {!slim && (
            <div className="mt-6 border-t border-line pt-4">
              <p className="mb-2 px-3 text-meta font-semibold text-muted">Tools</p>
              <div className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    navigate('/app/compare');
                    setDrawerOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-full px-3 py-2 text-[13px] font-medium text-muted transition hover:bg-surface/70 hover:text-ink"
                >
                  <GitCompareArrows className="h-[15px] w-[15px] text-muted" />
                  <span>Compare Builder</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigate('/app/documents');
                    setDrawerOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-full px-3 py-2 text-[13px] font-medium text-muted transition hover:bg-surface/70 hover:text-ink"
                >
                  <FileText className="h-[15px] w-[15px] text-muted" />
                  <span>Upload Brochure</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Clean Profile Footer */}
        <div className="p-3">
          <div
            className={`rounded-card border border-line bg-surface p-2.5 shadow-soft ${
              slim ? 'flex flex-col items-center gap-2' : 'space-y-2'
            }`}
          >
            <div className={`flex items-center ${slim ? 'justify-center' : 'justify-between gap-2'}`}>
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blush/70 text-xs font-bold text-ink">
                  {(user?.full_name || 'U').charAt(0).toUpperCase()}
                </div>
                {!slim && (
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-bold text-ink">
                      {user?.full_name}
                    </p>
                    <p className="truncate text-[10px] text-muted">{user?.email}</p>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="rounded-full p-1.5 text-muted transition hover:bg-shell hover:text-ink"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
            {!slim && (
              <button
                type="button"
                onClick={handleCreateChat}
                className="flex w-full items-center justify-center gap-1.5 rounded-full bg-ink py-2 text-[12px] font-semibold text-surface transition hover:bg-ink/90"
              >
                <Plus className="h-3.5 w-3.5" /> New chat
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const pageTitle = ROUTE_TITLES[location.pathname] || 'Hyundai';
  const showRightHistory = location.pathname !== '/app/history';

  return (
    <div className="flex h-screen w-full overflow-hidden bg-shell">
      {/* Left Sidebar (Desktop) */}
      <aside
        className={`hidden shrink-0 transition-all duration-200 lg:block ${
          collapsed ? 'w-[72px]' : 'w-[238px]'
        }`}
      >
        {SidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 animate-fade-in bg-slate-900/30 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw] shadow-xl">
            {SidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="relative flex min-w-0 flex-1 flex-col bg-surface">
        {/* Minimal Header (mobile menu + title + history toggle) */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-line bg-surface px-4 lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-full p-1.5 text-muted transition hover:bg-shell"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-[14px] font-bold text-ink">{pageTitle}</span>
          </div>
          <div className="flex items-center gap-1.5">
            {showRightHistory && (
              <button
                type="button"
                onClick={() => setHistoryOpen((v) => !v)}
                className="rounded-full p-1.5 text-muted transition hover:bg-shell"
                aria-label={historyOpen ? 'Hide chat history' : 'Show chat history'}
                title="Chat history"
              >
                {historyOpen ? (
                  <PanelRightClose className="h-5 w-5" />
                ) : (
                  <PanelRightOpen className="h-5 w-5" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={handleCreateChat}
              className="inline-flex items-center gap-1 rounded-full bg-ink px-3 py-1.5 text-[11px] font-semibold text-surface"
            >
              <Plus className="h-3 w-3" /> New
            </button>
          </div>
        </header>

        {/* Subtle Desktop Toggle Button on Right Edge (only when panel is closed) */}
        {showRightHistory && !historyOpen && (
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            title="Show chat history"
            aria-label="Show chat history"
            className="absolute right-4 top-4 z-20 hidden items-center gap-1.5 rounded-full border border-line bg-surface/95 px-3 py-1.5 text-xs font-medium text-muted shadow-soft backdrop-blur transition hover:border-accent/40 hover:text-ink lg:inline-flex"
          >
            <PanelRightOpen className="h-3.5 w-3.5 text-accent" />
            <span>History</span>
          </button>
        )}

        <main className="min-h-0 flex-1 overflow-hidden">{children}</main>
      </div>

      {/* Right Chat History Drawer (opens only when toggled) */}
      {showRightHistory && historyOpen && (
        <>
          <div
            className="fixed inset-0 z-40 animate-fade-in bg-ink/20 backdrop-blur-[1px] lg:hidden"
            onClick={() => setHistoryOpen(false)}
          />
          <aside className="animate-slide-right fixed inset-y-0 right-0 z-50 flex w-[292px] max-w-[88vw] shrink-0 flex-col border-l border-line bg-surface p-4 shadow-soft lg:static lg:z-auto lg:shadow-none">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-bold tracking-tight text-ink">Chat history</h2>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="Close chat history"
                title="Hide chat history"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-shell text-muted transition hover:bg-line hover:text-ink"
              >
                <PanelRightClose className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Search..."
                className="w-full rounded-input border border-line bg-surface py-2 pl-9 pr-3 text-xs text-ink placeholder:text-muted outline-none transition focus:border-accent/60"
              />
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto pr-0.5">
              {filteredConversations.length === 0 ? (
                <div className="rounded-card border border-dashed border-line px-4 py-8 text-center">
                  <p className="text-xs font-medium text-muted">
                    {historyQuery ? 'No matching chats' : 'No chats yet'}
                  </p>
                  <p className="mt-1 text-[11px] text-muted">
                    Start asking about any Hyundai car.
                  </p>
                </div>
              ) : (
                filteredConversations.slice(0, 20).map((conv) => {
                  const selected =
                    location.pathname === '/app/chat' && conv.id === activeConversationId;
                  const cleanPreview = stripPreviewMarkdown(conv.last_message_preview);
                  return (
                    <div
                      key={conv.id}
                      className={`group rounded-card border p-3 transition ${
                        selected
                          ? 'border-accent/30 bg-surface shadow-soft'
                          : 'border-transparent bg-transparent hover:border-line hover:bg-shell/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectConversation(conv.id);
                            navigate('/app/chat');
                            if (window.innerWidth < 1024) setHistoryOpen(false);
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-[12.5px] font-semibold text-ink">
                            {conv.title}
                          </p>
                          {cleanPreview && (
                            <p className="mt-0.5 line-clamp-1 text-[11px] text-muted">
                              {cleanPreview}
                            </p>
                          )}
                          <p className="mt-1.5 text-[10px] font-medium text-muted">
                            {formatRelativeTime(conv.updated_at)}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteConversation(conv.id)}
                          className="rounded-full p-1 text-muted opacity-0 transition hover:bg-blush/50 hover:text-ink group-hover:opacity-100 focus:opacity-100"
                          aria-label={`Delete ${conv.title}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                handleCreateChat();
                if (window.innerWidth < 1024) setHistoryOpen(false);
              }}
              className="mt-3 w-full rounded-full bg-ink py-2.5 text-[12.5px] font-semibold text-surface shadow-soft transition hover:bg-ink/90"
            >
              Create new chat
            </button>
          </aside>
        </>
      )}
    </div>
  );
};
