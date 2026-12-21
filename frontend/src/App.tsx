import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { api } from './api/client';
import { Layout } from './components/Layout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthPage } from './pages/AuthPage';
import { ChatPage } from './pages/ChatPage';
import { ComparePage } from './pages/ComparePage';
import { DocumentsPage } from './pages/DocumentsPage';
import { ForgotPasswordPage, ResetPasswordPage } from './pages/ForgotPasswordPage';
import { HistoryPage } from './pages/HistoryPage';
import { LandingPage } from './pages/LandingPage';
import { MarketPage } from './pages/MarketPage';
import { OverviewPage } from './pages/OverviewPage';
import { SettingsPage } from './pages/SettingsPage';
import { VehiclesPage } from './pages/VehiclesPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import type { ChatMessage, ConversationSummary, SystemStatus } from './types';

const AuthenticatedWorkspace: React.FC = () => {
  const location = useLocation();
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const refreshMeta = useCallback(async () => {
    try {
      const [status, convs] = await Promise.all([api.getSystemStatus(), api.listConversations()]);
      setSystemStatus(status);
      setConversations(convs);
    } catch {
      // handled gracefully
    }
  }, []);

  useEffect(() => {
    refreshMeta();
  }, [refreshMeta]);

  useEffect(() => {
    if (!systemStatus && (location.pathname === '/app/chat' || location.pathname === '/app/compare')) {
      refreshMeta();
    }
  }, [location.pathname, systemStatus, refreshMeta]);

  const handleSelectConversation = useCallback(async (id: string) => {
    setActiveConvId(id);
    setLoadingMessages(true);
    try {
      const detail = await api.getConversation(id);
      setMessages(detail.messages);
    } catch {
      setMessages([]);
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  // Support opening a conversation directly via navigation state (e.g. from Overview)
  useEffect(() => {
    const st = location.state as { conversationId?: string } | null;
    if (st?.conversationId && st.conversationId !== activeConvId) {
      handleSelectConversation(st.conversationId);
    }
  }, [location.state, activeConvId, handleSelectConversation]);

  const handleNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      await api.deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConvId === id) {
        handleNewChat();
      }
    } catch {
      // ignore
    }
  };

  const handleMessageSent = (
    convId: string,
    title: string,
    userMsg: ChatMessage,
    asstMsg: ChatMessage,
  ) => {
    setActiveConvId(convId);
    setMessages((prev) => [...prev, userMsg, asstMsg]);
    setConversations((prev) => {
      const exists = prev.find((c) => c.id === convId);
      const updatedSummary: ConversationSummary = {
        id: convId,
        title: exists?.title || title,
        created_at: exists?.created_at || userMsg.created_at,
        updated_at: asstMsg.created_at,
        message_count: (exists?.message_count || 0) + 2,
        last_message_preview: asstMsg.content.slice(0, 90),
      };
      return [updatedSummary, ...prev.filter((c) => c.id !== convId)];
    });
  };

  return (
    <Layout
      conversations={conversations}
      activeConversationId={activeConvId}
      onSelectConversation={handleSelectConversation}
      onNewChat={handleNewChat}
      onDeleteConversation={handleDeleteConversation}
      systemStatus={systemStatus}
    >
      <Routes>
        <Route index element={<OverviewPage />} />
        <Route
          path="chat"
          element={
            <ChatPage
              conversationId={activeConvId}
              messages={messages}
              loadingMessages={loadingMessages}
              systemStatus={systemStatus}
              onMessageSent={handleMessageSent}
            />
          }
        />
        <Route path="vehicles" element={<VehiclesPage />} />
        <Route path="compare" element={<ComparePage systemStatus={systemStatus} />} />
        <Route path="documents" element={<DocumentsPage onLibraryChange={refreshMeta} />} />
        <Route path="market" element={<MarketPage onPublishedToRag={refreshMeta} />} />
        <Route
          path="history"
          element={
            <HistoryPage
              conversations={conversations}
              onSelectConversation={handleSelectConversation}
              onDeleteConversation={handleDeleteConversation}
            />
          }
        />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Routes>
    </Layout>
  );
};

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-hyundai-surface text-hyundai-navy">
        <Loader2 className="mr-2.5 h-6 w-6 animate-spin text-hyundai-active" />
        <span className="text-sm font-semibold">Initializing Hyundai Intelligence...</span>
      </div>
    );
  }
  return user ? <>{children}</> : <Navigate to="/login" replace />;
};

const GuestOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <Navigate to="/app" replace /> : <>{children}</>;
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route
            path="/login"
            element={
              <GuestOnlyRoute>
                <AuthPage initialMode="login" />
              </GuestOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <GuestOnlyRoute>
                <AuthPage initialMode="register" />
              </GuestOnlyRoute>
            }
          />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route
            path="/app/*"
            element={
              <ProtectedRoute>
                <AuthenticatedWorkspace />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
