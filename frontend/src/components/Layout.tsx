import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Car,
  ChevronLeft,
  ChevronRight,
  FileText,
  GitCompareArrows,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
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

const ROUTE_META: Record<string, { title: string; subtitle: string }> = {
  '/app': {
    title: 'Dashboard Overview',
    subtitle: 'Live database metrics, recent consultations & brochure activity',
  },
  '/app/chat': {
    title: 'AI Consultant',
    subtitle: 'Hyundai 4-wheelers only · brochure-grounded answers & comparisons',
  },
  '/app/vehicles': {
    title: 'Vehicle Explorer',
    subtitle: 'Hyundai 4-wheeler models & trims discovered from indexed brochures',
  },
  '/app/compare': {
    title: 'Compare Vehicles',
    subtitle: 'Balanced side-by-side Hyundai 4-wheeler & variant specification matrices',
  },
  '/app/documents': {
    title: 'Documents & Brochures',
    subtitle: 'Upload, preview, manage & index Hyundai PDF brochures',
  },
  '/app/market': {
    title: 'Market Data Analytics',
    subtitle: 'CSV ingestion, data-quality audit & UK used-market insights (£)',
  },
  '/app/history': {
    title: 'Chat History',
    subtitle: 'Search, resume, and manage saved consultations',
  },
  '/app/settings': {
    title: 'Account Settings',
    subtitle: 'Profile, password security, verification status & preferences',
  },
};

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

  const navItems: { to: string; end?: boolean; label: string; icon: React.ReactNode; badge?: string }[] = [
    { to: '/app', end: true, label: 'Overview', icon: <LayoutDashboard className="h-[17px] w-[17px]" /> },
    { to: '/app/chat', label: 'AI Assistant', icon: <MessageSquare className="h-[17px] w-[17px]" /> },
    { to: '/app/vehicles', label: 'Vehicle Explorer', icon: <Car className="h-[17px] w-[17px]" /> },
    { to: '/app/compare', label: 'Compare Vehicles', icon: <GitCompareArrows className="h-[17px] w-[17px]" /> },
    {
      to: '/app/documents',
      label: 'Documents',
      icon: <FileText className="h-[17px] w-[17px]" />,
      badge: systemStatus ? String(systemStatus.indexed_documents) : undefined,
    },
    { to: '/app/market', label: 'Market Data', icon: <BarChart3 className="h-[17px] w-[17px]" /> },
    { to: '/app/history', label: 'Chat History', icon: <History className="h-[17px] w-[17px]" /> },
    { to: '/app/settings', label: 'Settings', icon: <Settings className="h-[17px] w-[17px]" /> },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const SidebarContent = (isMobile = false) => {
    const slim = collapsed && !isMobile;
    return (
      <div className="bg-grid-pattern flex h-full flex-col bg-[#061325] text-slate-100">
        {/* Brand Header */}
        <div className={`flex items-center border-b border-white/[0.08] py-4 ${slim ? 'justify-center px-2' : 'justify-between px-4'}`}>
          <div className="flex items-center gap-2.5 overflow-hidden">
            <BrandMark inverted size="md" />
            {!slim && (
              <div className="min-w-0">
                <p className="truncate text-[12px] font-extrabold leading-tight tracking-[0.12em] text-white">
                  HYUNDAI
                </p>
                <p className="mt-0.5 truncate text-[10px] font-semibold tracking-wider text-[#4CC9E6]">
                  INTELLIGENCE
                </p>
              </div>
            )}
          </div>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className="hidden rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white lg:inline-flex"
              aria-label={slim ? 'Expand sidebar' : 'Collapse sidebar'}
              title={slim ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {slim ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          )}
        </div>

        {/* Primary Action */}
        <div className={`pt-4 ${slim ? 'px-2' : 'px-3.5'}`}>
          <button
            type="button"
            onClick={() => {
              onNewChat();
              navigate('/app/chat');
              setDrawerOpen(false);
            }}
            title="New Consultation"
            className={`flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#007FA8] to-[#0099C2] py-2.5 text-[12px] font-semibold text-white shadow-glow transition hover:brightness-110 active:scale-[0.99] ${slim ? 'px-2' : 'px-3'}`}
          >
            <Plus className="h-4 w-4 shrink-0" />
            {!slim && <span>New Consultation</span>}
          </button>
        </div>

        {/* Navigation */}
        <div className={`mt-4 flex-1 overflow-y-auto ${slim ? 'px-2' : 'px-3'}`}>
          {!slim && (
            <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400/90">
              Platform
            </p>
          )}
          <nav className="space-y-0.5">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={slim ? item.label : undefined}
                onClick={() => setDrawerOpen(false)}
                className={({ isActive }) =>
                  `group relative flex w-full items-center rounded-xl py-2 text-[13px] font-medium transition ${
                    slim ? 'justify-center px-2' : 'justify-between px-3'
                  } ${
                    isActive
                      ? 'bg-white/[0.12] text-white'
                      : 'text-slate-300/90 hover:bg-white/[0.06] hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#00AAD2]" />
                    )}
                    <span className="flex items-center gap-2.5">
                      <span className={isActive ? 'text-[#4CC9E6]' : 'text-slate-400 group-hover:text-slate-200'}>
                        {item.icon}
                      </span>
                      {!slim && <span>{item.label}</span>}
                    </span>
                    {!slim && item.badge !== undefined && (
                      <span
                        className={`tabular-nums rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isActive
                            ? 'bg-[#00AAD2]/25 text-[#7DD8EC]'
                            : 'bg-white/[0.08] text-slate-300'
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

          {/* Recent Consultations */}
          {!slim && (
            <div className="mt-5">
              <div className="mb-1.5 flex items-center justify-between px-2.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400/90">
                  Recent Chats
                </p>
                {conversations.length > 0 && (
                  <span className="tabular-nums text-[10px] font-medium text-slate-500">
                    {conversations.length}
                  </span>
                )}
              </div>
              <div className="space-y-0.5">
                {conversations.length === 0 ? (
                  <p className="mx-1 rounded-xl border border-dashed border-white/10 px-3 py-3 text-center text-[11px] text-slate-400">
                    No saved chats yet.
                  </p>
                ) : (
                  conversations.slice(0, 6).map((conv) => {
                    const selected =
                      location.pathname === '/app/chat' && conv.id === activeConversationId;
                    return (
                      <div
                        key={conv.id}
                        className={`group flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition ${
                          selected
                            ? 'bg-white/[0.12] text-white'
                            : 'text-slate-300/90 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectConversation(conv.id);
                            navigate('/app/chat');
                            setDrawerOpen(false);
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-[12px] font-medium">{conv.title}</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteConversation(conv.id)}
                          className="rounded-md p-1 text-slate-500 opacity-0 transition hover:bg-red-500/20 hover:text-red-300 group-hover:opacity-100"
                          aria-label={`Delete conversation ${conv.title}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* RAG Health Card */}
        {!slim && systemStatus && (
          <div className="mx-3 mb-2.5 rounded-2xl border border-white/[0.08] bg-white/[0.04] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 truncate text-[11px] font-bold text-white">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#4CC9E6]" />
                <span className="truncate">
                  {systemStatus.chat_provider === 'extractive'
                    ? 'Extractive RAG'
                    : systemStatus.chat_model}
                </span>
              </span>
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
            </div>
            <p className="mt-1.5 flex items-center gap-1 text-[10px] font-medium text-emerald-300/95">
              <ShieldCheck className="h-3 w-3" /> {systemStatus.indexed_documents} PDFs ·{' '}
              {systemStatus.total_chunks} chunks
            </p>
          </div>
        )}

        {/* User Footer */}
        <div className="border-t border-white/[0.08] p-2.5">
          <div
            className={`flex items-center rounded-xl bg-white/[0.04] py-2 ${
              slim ? 'flex-col gap-2 px-1' : 'justify-between gap-2 px-2.5'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#00AAD2]/30 to-[#007FA8]/40 text-xs font-bold text-[#7DD8EC] ring-1 ring-white/15">
                {(user?.full_name || 'U').charAt(0).toUpperCase()}
              </div>
              {!slim && (
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{user?.full_name}</p>
                  <p className="truncate text-[10px] text-slate-400">{user?.email}</p>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Logout"
              aria-label="Logout"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  const meta = ROUTE_META[location.pathname] || ROUTE_META['/app'];

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F3F6FA]">
      {/* Desktop Sidebar */}
      <aside className={`hidden shrink-0 transition-all duration-200 lg:block ${collapsed ? 'w-[76px]' : 'w-[268px]'}`}>
        {SidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 animate-fade-in bg-slate-950/60 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-[272px] max-w-[85vw] shadow-2xl">
            {SidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md lg:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-extrabold tracking-tight text-hyundai-navy sm:text-[17px]">
                {meta.title}
              </h1>
              <p className="hidden truncate text-[11px] font-medium text-slate-500 sm:block">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#007FA8]/25 bg-[#EAF4F9] px-3 py-1 text-[11px] font-bold text-[#002C5F]">
              <Car className="h-3.5 w-3.5 text-[#007FA8]" />
              Hyundai 4-Wheelers Only
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {systemStatus?.embedding_provider === 'gemini'
                ? 'Gemini Vector RAG'
                : 'Hybrid Local RAG'}
            </span>
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-hidden">{children}</main>
      </div>
    </div>
  );
};
