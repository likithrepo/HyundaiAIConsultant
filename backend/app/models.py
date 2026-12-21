"""Pydantic request and response schemas."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


# ---------- Auth ----------

class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=254)
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str | None = Field(default=None, max_length=128)


class RegisterResponse(BaseModel):
    status: str
    email: str
    requires_verification: bool = True
    email_sent: bool
    resend_cooldown_seconds: int
    message: str


class VerifyEmailRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=254)
    otp: str = Field(..., min_length=6, max_length=6)


class ResendOtpRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=254)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=254)
    password: str = Field(..., min_length=1, max_length=128)
    remember_me: bool = False


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=254)


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=16, max_length=256)
    new_password: str = Field(..., min_length=8, max_length=128)


class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    is_verified: bool = True
    created_at: str
    updated_at: str | None = None
    last_login_at: str | None = None


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse


# ---------- Settings ----------

class UpdateProfileRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


class PreferencesUpdateRequest(BaseModel):
    theme: Literal["light", "dark", "system"] = "light"
    default_compare_categories: list[str] = Field(default_factory=list)
    include_citations: bool = True


# ---------- Documents ----------

class DocumentSummary(BaseModel):
    id: str
    file_name: str
    vehicle_model: str
    vehicle_category: str | None = None
    model_year: str | None = None
    document_type: str = "brochure"
    source_type: str
    source_url: str | None = None
    is_public: bool = False
    file_size_bytes: int
    page_count: int
    chunk_count: int
    processing_status: Literal["pending", "processing", "indexed", "failed"]
    processing_progress: int = 0
    error_message: str | None = None
    embedding_provider: str | None = None
    summary: str | None = None
    uploaded_at: str
    processed_at: str | None = None


class DocumentChunkResponse(BaseModel):
    id: str
    chunk_index: int
    vehicle_model: str
    page_number: int
    section_title: str | None = None
    content: str
    token_estimate: int
    has_embedding: bool
    embedding_model: str | None = None


class DocumentDetailResponse(DocumentSummary):
    chunks: list[DocumentChunkResponse] = []


class DocumentUpdateRequest(BaseModel):
    vehicle_model: str | None = Field(default=None, min_length=1, max_length=80)
    vehicle_category: str | None = Field(default=None, max_length=60)
    model_year: str | None = Field(default=None, max_length=20)


# ---------- Chat & RAG ----------

class Citation(BaseModel):
    chunk_id: str
    document_id: str
    file_name: str
    vehicle_model: str
    page_number: int
    section_title: str | None = None
    excerpt: str
    score: float
    retrieval_method: str
    source_type: str = "uploaded_pdf"
    source_url: str | None = None


class MessageResponse(BaseModel):
    id: str
    conversation_id: str
    role: Literal["user", "assistant"]
    content: str
    citations: list[Citation] = []
    metadata: dict[str, Any] = {}
    created_at: str


class ConversationSummary(BaseModel):
    id: str
    title: str
    created_at: str
    updated_at: str
    message_count: int = 0
    last_message_preview: str | None = None


class ConversationDetailResponse(ConversationSummary):
    messages: list[MessageResponse] = []


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    conversation_id: str | None = None
    model_filter: list[str] | None = None
    top_k: int | None = Field(default=None, ge=1, le=24)


class ChatResponse(BaseModel):
    conversation_id: str
    conversation_title: str
    user_message: MessageResponse
    assistant_message: MessageResponse


class CompareRequest(BaseModel):
    vehicle_a: str = Field(..., min_length=1, max_length=80)
    vehicle_b: str = Field(..., min_length=1, max_length=80)
    categories: list[str] = Field(
        default_factory=lambda: ["Engine & Performance", "Safety", "Comfort", "Technology", "Dimensions"]
    )
    variant_focus: str | None = None


class CompareResponse(BaseModel):
    vehicle_a: str
    vehicle_b: str
    answer: str
    citations: list[Citation]
    metadata: dict[str, Any]


class RecommendRequest(BaseModel):
    requirements: str = Field(..., min_length=5, max_length=2000)
    budget: str | None = None
    passengers: int | None = Field(default=None, ge=1, le=9)
    fuel_preference: str | None = None
    transmission_preference: str | None = None
    usage: str | None = None


class SystemStatusResponse(BaseModel):
    app_name: str
    chat_provider: str
    chat_model: str
    embedding_provider: str
    embedding_model: str
    smtp_configured: bool = False
    indexed_documents: int
    total_chunks: int
    models_available: list[str]
    demo_login_enabled: bool
    demo_email: str | None = None
