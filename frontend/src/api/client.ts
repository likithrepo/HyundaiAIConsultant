import type {
  AuthPublicConfig,
  AuthResponse,
  ChatResponse,
  CompareResponse,
  ConversationDetail,
  ConversationSummary,
  DashboardOverview,
  DefaultBrochureItem,
  DocumentDetail,
  DocumentSummary,
  LoadDefaultsResponse,
  MarketListingsResponse,
  MarketSummary,
  ProfileSettings,
  RegisterResponse,
  SystemStatus,
  User,
  VehicleCardData,
} from '../types';

const TOKEN_KEY = 'hyundai_rag_access_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE}${path}`;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(apiUrl(path), {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      detail = data.detail || data.message || detail;
    } catch {
      // fallback message
    }
    throw new ApiError(detail, res.status);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export const api = {
  // Auth (v1)
  getAuthConfig: () => request<AuthPublicConfig>('/api/v1/auth/config'),
  register: (full_name: string, email: string, password: string, confirm_password?: string) =>
    request<RegisterResponse>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({ full_name, email, password, confirm_password }),
    }),
  verifyEmail: (email: string, otp: string) =>
    request<AuthResponse>('/api/v1/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ email, otp }),
    }),
  resendOtp: (email: string) =>
    request<{ status: string; email: string; resend_cooldown_seconds: number; message: string }>(
      '/api/v1/auth/resend-otp',
      { method: 'POST', body: JSON.stringify({ email }) },
    ),
  login: (email: string, password: string, remember_me = false) =>
    request<AuthResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, remember_me }),
    }),
  forgotPassword: (email: string) =>
    request<{ status: string; email_sent: boolean; message: string }>(
      '/api/v1/auth/forgot-password',
      { method: 'POST', body: JSON.stringify({ email }) },
    ),
  resetPassword: (token: string, new_password: string) =>
    request<{ status: string; message: string }>('/api/v1/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, new_password }),
    }),
  logout: () => request<{ status: string }>('/api/v1/auth/logout', { method: 'POST' }),
  logoutAll: () => request<{ status: string }>('/api/v1/auth/logout-all', { method: 'POST' }),
  me: () => request<User>('/api/v1/auth/me'),

  // Dashboard & Vehicles
  getOverview: () => request<DashboardOverview>('/api/v1/dashboard/overview'),
  getVehicles: (search?: string) =>
    request<VehicleCardData[]>(`/api/v1/vehicles${search ? `?search=${encodeURIComponent(search)}` : ''}`),

  // Settings
  getProfileSettings: () => request<ProfileSettings>('/api/v1/settings/profile'),
  updateProfile: (full_name: string) =>
    request<{ status: string; full_name: string }>('/api/v1/settings/profile', {
      method: 'PUT',
      body: JSON.stringify({ full_name }),
    }),
  changePassword: (current_password: string, new_password: string) =>
    request<{ status: string; message: string }>('/api/v1/settings/password', {
      method: 'PUT',
      body: JSON.stringify({ current_password, new_password }),
    }),
  updatePreferences: (prefs: ProfileSettings['preferences']) =>
    request<{ status: string }>('/api/v1/settings/preferences', {
      method: 'PUT',
      body: JSON.stringify(prefs),
    }),

  // System
  getSystemStatus: () => request<SystemStatus>('/api/system/status'),

  // Documents
  listDocuments: (params?: { model?: string; status?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.model) qs.set('model', params.model);
    if (params?.status) qs.set('status', params.status);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<DocumentSummary[]>(`/api/documents${suffix}`);
  },
  getDocument: (id: string, includeChunks = true) =>
    request<DocumentDetail>(`/api/documents/${id}?include_chunks=${includeChunks}`),
  listDefaultBrochures: () => request<DefaultBrochureItem[]>('/api/v1/documents/defaults'),
  loadDefaultBrochures: (fileNames?: string[]) =>
    request<LoadDefaultsResponse>('/api/v1/documents/defaults/load', {
      method: 'POST',
      body: JSON.stringify(fileNames && fileNames.length ? { file_names: fileNames } : {}),
    }),
  uploadDocument: (file: File, vehicleModel?: string, modelYear?: string, sync = false) => {
    const formData = new FormData();
    formData.append('file', file);
    if (vehicleModel && vehicleModel.trim()) {
      formData.append('vehicle_model', vehicleModel.trim());
    }
    if (modelYear && modelYear.trim()) {
      formData.append('model_year', modelYear.trim());
    }
    return request<DocumentSummary>(`/api/documents/upload?sync=${sync}`, {
      method: 'POST',
      body: formData,
    });
  },
  updateDocument: (id: string, data: { vehicle_model?: string; model_year?: string }) =>
    request<DocumentSummary>(`/api/documents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  reprocessDocument: (id: string) =>
    request<DocumentSummary>(`/api/documents/${id}/reprocess`, { method: 'POST' }),
  deleteDocument: (id: string) =>
    request<{ status: string; id: string }>(`/api/documents/${id}`, { method: 'DELETE' }),
  getDocumentFileUrl: async (id: string, download = false): Promise<string> => {
    const token = getStoredToken();
    const res = await fetch(apiUrl(`/api/documents/${id}/file?download=${download}`), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) throw new ApiError('Failed to fetch PDF file.', res.status);
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  // Conversations & Chat
  listConversations: () => request<ConversationSummary[]>('/api/conversations'),
  getConversation: (id: string) => request<ConversationDetail>(`/api/conversations/${id}`),
  deleteConversation: (id: string) =>
    request<{ status: string; id: string }>(`/api/conversations/${id}`, { method: 'DELETE' }),
  sendMessage: (payload: {
    message: string;
    conversation_id?: string | null;
    model_filter?: string[] | null;
  }) =>
    request<ChatResponse>('/api/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  compareVehicles: (payload: {
    vehicle_a: string;
    vehicle_b: string;
    categories: string[];
    variant_focus?: string;
  }) =>
    request<CompareResponse>('/api/compare', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Market CSV Data
  getMarketSummary: (deduplicate = true) =>
    request<MarketSummary>(`/api/market/summary?deduplicate=${deduplicate}`),
  getMarketListings: (params: Record<string, string | number | boolean | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== 'all') qs.set(k, String(v));
    });
    return request<MarketListingsResponse>(`/api/market/listings?${qs.toString()}`);
  },
  uploadMarketCsv: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return request<MarketSummary>('/api/market/upload', { method: 'POST', body: formData });
  },
  publishMarketToRag: () =>
    request<{ document_id: string; file_name: string; page_count: number; chunk_count: number }>(
      '/api/market/publish-rag',
      { method: 'POST' },
    ),
  deleteMarketData: () => request<{ status: string }>('/api/market', { method: 'DELETE' }),
};

export { ApiError };
