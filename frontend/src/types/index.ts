export interface User {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_verified?: boolean;
  created_at: string;
  updated_at?: string | null;
  last_login_at?: string | null;
}

export interface RegisterResponse {
  status: string;
  email: string;
  requires_verification: boolean;
  email_sent: boolean;
  resend_cooldown_seconds: number;
  message: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export interface AuthPublicConfig {
  app_name: string;
  smtp_configured?: boolean;
  otp_expire_minutes?: number;
  otp_resend_cooldown_seconds?: number;
  demo_login_enabled: boolean;
  demo_email?: string | null;
  demo_password?: string | null;
}

export type ProcessingStatus = 'pending' | 'processing' | 'indexed' | 'failed';

export interface DocumentSummary {
  id: string;
  file_name: string;
  vehicle_model: string;
  vehicle_category?: string | null;
  model_year?: string | null;
  document_type?: string;
  source_type: string;
  source_url?: string | null;
  is_public?: boolean;
  file_size_bytes: number;
  page_count: number;
  chunk_count: number;
  processing_status: ProcessingStatus;
  processing_progress?: number;
  error_message?: string | null;
  embedding_provider?: string | null;
  summary?: string | null;
  uploaded_at: string;
  processed_at?: string | null;
}

export interface DocumentChunk {
  id: string;
  chunk_index: number;
  vehicle_model: string;
  page_number: number;
  section_title?: string | null;
  content: string;
  token_estimate: number;
  has_embedding: boolean;
  embedding_model?: string | null;
}

export interface DocumentDetail extends DocumentSummary {
  chunks: DocumentChunk[];
}

export interface DefaultBrochureItem {
  file_name: string;
  vehicle_model: string;
  vehicle_category: string;
  model_year: string;
  file_size_bytes: number;
  is_loaded: boolean;
  document_id?: string | null;
  page_count: number;
  chunk_count: number;
}

export interface LoadDefaultsResponse {
  added_count: number;
  skipped_count: number;
  added: { id: string; file_name: string; vehicle_model: string; chunk_count: number }[];
  skipped: string[];
}

export interface Citation {
  chunk_id: string;
  document_id: string;
  file_name: string;
  vehicle_model: string;
  page_number: number;
  section_title?: string | null;
  excerpt: string;
  score: number;
  retrieval_method: string;
  source_type: string;
  source_url?: string | null;
}

export interface MessageMetadata {
  intent?: string;
  provider?: string;
  grounded?: boolean;
  support_status?: 'supported' | 'partial' | 'unsupported' | 'web_fallback' | 'no_documents';
  models_queried?: string[];
  models_present?: string[];
  models_missing?: string[];
  top_score?: number;
  keyword_overlap?: number;
  oos_detected?: boolean;
  chunks_retrieved?: number;
  suggested_questions?: string[];
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  citations: Citation[];
  metadata: MessageMetadata;
  created_at: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
  last_message_preview?: string | null;
}

export interface ConversationDetail extends ConversationSummary {
  messages: ChatMessage[];
}

export interface ChatResponse {
  conversation_id: string;
  conversation_title: string;
  user_message: ChatMessage;
  assistant_message: ChatMessage;
}

export interface CompareResponse {
  vehicle_a: string;
  vehicle_b: string;
  answer: string;
  citations: Citation[];
  metadata: MessageMetadata;
}

export interface SystemStatus {
  app_name: string;
  chat_provider: string;
  chat_model: string;
  embedding_provider: string;
  embedding_model: string;
  smtp_configured?: boolean;
  indexed_documents: number;
  total_chunks: number;
  models_available: string[];
  demo_login_enabled: boolean;
  demo_email?: string | null;
}

export interface DashboardOverview {
  kpis: {
    total_documents: number;
    processed_documents: number;
    total_conversations: number;
    available_models: number;
  };
  models: string[];
  recent_conversations: { id: string; title: string; updated_at: string; message_count: number }[];
  recent_documents: {
    id: string;
    file_name: string;
    vehicle_model: string;
    processing_status: ProcessingStatus;
    page_count: number;
    chunk_count: number;
    uploaded_at: string;
    is_public: boolean;
  }[];
  recent_activity: {
    id: string;
    action: string;
    resource_type: string;
    resource_id?: string | null;
    timestamp: string;
  }[];
}

export interface VehicleCardData {
  id: string;
  name: string;
  category: string;
  document_count: number;
  page_count: number;
  chunk_count: number;
  model_years: string[];
  summary?: string | null;
  documents: { id: string; file_name: string; model_year?: string | null; is_public: boolean }[];
  variants: string[];
}

export interface ProfileSettings {
  user: User;
  preferences: {
    theme: 'light' | 'dark' | 'system';
    default_compare_categories: string[];
    include_citations: boolean;
  };
}

export interface MarketDatasetMeta {
  id: string;
  file_name: string;
  row_count: number;
  unique_row_count: number;
  duplicate_count: number;
  zero_engine_count: number;
  price_outlier_count: number;
  mpg_anomaly_count: number;
  whitespace_fixed_count: number;
  currency: string;
  uploaded_at: string;
}

export interface MarketModelStat {
  model: string;
  count: number;
  min_price: number;
  median_price: number;
  avg_price: number;
  max_price: number;
  avg_mpg: number | null;
  avg_mileage: number;
  year_min: number;
  year_max: number;
  engines: number[];
  top_fuel: string;
}

export interface MarketSummary {
  has_data: boolean;
  dataset?: MarketDatasetMeta;
  kpis?: {
    listings_analyzed: number;
    models_count: number;
    median_price: number;
    avg_price: number;
    min_price: number;
    max_price: number;
    avg_mpg: number | null;
    year_min: number | null;
    year_max: number | null;
  };
  models?: MarketModelStat[];
  fuel_breakdown?: { name: string; count: number }[];
  transmission_breakdown?: { name: string; count: number }[];
  year_trend?: { year: number; count: number; median_price: number }[];
}

export interface MarketListing {
  id: number;
  model: string;
  year: number;
  price: number;
  transmission: string;
  mileage: number;
  fuel_type: string;
  tax: number;
  mpg: number;
  engine_size: number;
  is_duplicate: boolean;
  anomaly_flags: string[];
}

export interface MarketListingsResponse {
  total: number;
  limit: number;
  offset: number;
  items: MarketListing[];
}
