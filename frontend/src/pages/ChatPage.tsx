import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUp,
  Car,
  Check,
  Copy,
  FileText,
  GitCompareArrows,
  Loader2,
  Mic,
  MicOff,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { api } from '../api/client';
import { BrandMark } from '../components/BrandMark';
import { CitationDrawer } from '../components/CitationDrawer';
import { MarkdownMessage } from '../components/MarkdownMessage';
import { useAuth } from '../context/AuthContext';
import type { ChatMessage, Citation, SystemStatus } from '../types';

interface Props {
  conversationId: string | null;
  messages: ChatMessage[];
  loadingMessages: boolean;
  systemStatus: SystemStatus | null;
  onMessageSent: (
    convId: string,
    title: string,
    userMsg: ChatMessage,
    asstMsg: ChatMessage,
  ) => void;
}

const WELCOME_CARDS = [
  {
    icon: <Car className="h-5 w-5 text-white" />,
    iconBg: 'bg-gradient-to-br from-[#002F6C] to-[#006CB5] shadow-md shadow-[#004E98]/35',
    title: 'Explore Hyundai cars',
    desc: 'Check specs, features, trims, and safety across the lineup.',
    prompt: 'Tell me about the key features, engines, and variants of the Hyundai Alcazar.',
  },
  {
    icon: <GitCompareArrows className="h-5 w-5 text-white" />,
    iconBg: 'bg-gradient-to-br from-[#007AC2] to-[#00C2F3] shadow-md shadow-[#0095CF]/35',
    title: 'Compare models',
    desc: 'Side-by-side breakdown of Creta, Alcazar, EVs, and more.',
    prompt:
      'Compare the Hyundai Alcazar and Hyundai Creta across engines, dimensions, seating, safety, comfort, and technology.',
  },
  {
    icon: <Sparkles className="h-5 w-5 text-white" />,
    iconBg: 'bg-gradient-to-br from-[#007E8F] to-[#00B5C8] shadow-md shadow-[#00A5B5]/35',
    title: 'Find my Hyundai',
    desc: 'Tell me your needs and I will recommend the best fit.',
    prompt:
      'I mostly drive in the city with 4 passengers and want good boot space, automatic or CNG options, and strong safety. Should I choose the Hyundai i20 or Aura?',
  },
];

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/\[S\d+\]/g, '')
    .replace(/\[W\d+\]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#>*_`~|]+/g, ' ')
    .replace(/-{3,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const ChatPage: React.FC<Props> = ({
  conversationId,
  messages,
  loadingMessages,
  systemStatus,
  onMessageSent,
}) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [streamedText, setStreamedText] = useState('');
  const [selectedModels, setSelectedModels] = useState<string[]>([]);
  const [showModelFilter, setShowModelFilter] = useState(false);
  const [drawerCitations, setDrawerCitations] = useState<Citation[]>([]);
  const [activeCitIdx, setActiveCitIdx] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const streamTimerRef = useRef<number | null>(null);
  const baseInputBeforeVoiceRef = useRef<string>('');

  const firstName = user?.full_name?.trim().split(/\s+/)[0] || 'there';

  const stopStreamingReveal = () => {
    if (streamTimerRef.current !== null) {
      window.clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    setStreamingMsgId(null);
    setStreamedText('');
  };

  const startStreamingReveal = (msgId: string, fullText: string) => {
    stopStreamingReveal();
    if (!fullText || fullText.length < 24) return;
    setStreamingMsgId(msgId);
    const words = fullText.split(/(\s+)/);
    const totalTokens = words.length;
    const stepSize = Math.max(1, Math.ceil(totalTokens / 75));
    let idx = 0;
    setStreamedText('');
    streamTimerRef.current = window.setInterval(() => {
      idx = Math.min(totalTokens, idx + stepSize);
      setStreamedText(words.slice(0, idx).join(''));
      if (idx >= totalTokens) {
        stopStreamingReveal();
      }
    }, 22);
  };

  const stopVoiceInput = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
  };

  const toggleVoiceInput = () => {
    setVoiceError(null);
    if (listening) {
      stopVoiceInput();
      return;
    }
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceError('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    try {
      const recognition = new SpeechRec();
      recognition.lang = 'en-IN';
      recognition.interimResults = true;
      recognition.continuous = true;
      baseInputBeforeVoiceRef.current = input.trim();

      recognition.onstart = () => {
        setListening(true);
        setVoiceError(null);
      };

      recognition.onresult = (event: any) => {
        let finalText = '';
        let interimText = '';
        for (let i = 0; i < event.results.length; i++) {
          const chunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalText += chunk + ' ';
          } else {
            interimText += chunk;
          }
        }
        const prefix = baseInputBeforeVoiceRef.current
          ? `${baseInputBeforeVoiceRef.current} `
          : '';
        setInput(`${prefix}${finalText}${interimText}`.trimStart());
      };

      recognition.onerror = (event: any) => {
        const code = event?.error;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setVoiceError('Microphone access was blocked. Allow mic permission in your browser.');
        } else if (code !== 'no-speech' && code !== 'aborted') {
          setVoiceError(`Voice input error (${code}). Please try again.`);
        }
        setListening(false);
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setVoiceError('Could not start microphone. Please check browser mic permissions.');
      setListening(false);
    }
  };

  const toggleReadAloud = (msgId: string, content: string) => {
    if (!('speechSynthesis' in window)) {
      setVoiceError('Read-aloud speech is not supported in this browser.');
      return;
    }
    if (speakingId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const spoken = stripMarkdownForSpeech(content);
    if (!spoken) return;
    const utterance = new SpeechSynthesisUtterance(spoken);
    utterance.lang = 'en-IN';
    utterance.rate = 1.0;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(msgId);
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    return () => {
      stopStreamingReveal();
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    stopStreamingReveal();
  }, [conversationId]);

  useEffect(() => {
    const st = location.state as { starterPrompt?: string } | null;
    if (st?.starterPrompt) {
      setInput(st.starterPrompt);
    }
  }, [location.state]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: streamingMsgId ? 'auto' : 'smooth' });
  }, [messages, sending, streamedText, streamingMsgId]);

  const toggleModel = (model: string) => {
    setSelectedModels((prev) =>
      prev.includes(model) ? prev.filter((m) => m !== model) : [...prev, model],
    );
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      // ignore
    }
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || sending) return;
    if (listening) stopVoiceInput();
    setError(null);
    setVoiceError(null);
    setSending(true);
    if (!overrideText) setInput('');
    try {
      const res = await api.sendMessage({
        message: text,
        conversation_id: conversationId,
        model_filter: selectedModels.length > 0 ? selectedModels : null,
      });
      onMessageSent(
        res.conversation_id,
        res.conversation_title,
        res.user_message,
        res.assistant_message,
      );
      startStreamingReveal(res.assistant_message.id, res.assistant_message.content);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      if (!overrideText) setInput(text);
    } finally {
      setSending(false);
    }
  };

  const openCitation = (citations: Citation[], index: number) => {
    setDrawerCitations(citations);
    setActiveCitIdx(index);
  };

  const getFollowUps = (msg: ChatMessage, prevUserText = ''): string[] => {
    const serverSuggestions = msg.metadata?.suggested_questions;
    if (serverSuggestions && serverSuggestions.length > 0) {
      return serverSuggestions.slice(0, 4);
    }
    const models = msg.metadata?.models_present ?? [];
    const qLow = `${prevUserText} ${msg.content}`.toLowerCase();
    if (msg.metadata?.intent === 'off_topic' || msg.metadata?.intent === 'greeting') {
      return [
        'What is the best Hyundai car under 10 lakh?',
        'Compare Hyundai Creta and Alcazar',
        'Tell me about Hyundai Creta Electric',
      ];
    }
    if (qLow.includes('lakh') || qLow.includes('budget')) {
      return [
        'Compare Hyundai Exter and i20',
        'Which Hyundai cars offer automatic or CNG?',
        'Best Hyundai SUV for family highway trips?',
      ];
    }
    if (models.includes('Alcazar') && models.length === 1) {
      return ['Compare Alcazar variants', 'Compare Alcazar vs Creta', 'Alcazar safety features'];
    }
    if (models.length >= 2) {
      const [a, b] = models;
      return [
        `Which is better for city driving: ${a} or ${b}?`,
        `Compare safety features of ${a} and ${b}`,
        `Which gives better family space: ${a} or ${b}?`,
      ];
    }
    if (models.length === 1) {
      const m = models[0];
      return [
        `Compare Hyundai ${m} variants`,
        `What are the safety features of Hyundai ${m}?`,
        `Is Hyundai ${m} good for city and highway driving?`,
      ];
    }
    return [
      'What is the best Hyundai car under 10 lakh?',
      'Compare Creta Electric vs Ioniq 5',
      'Compare Alcazar vs Creta',
    ];
  };

  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#EDF6FD] via-white to-[#F2F8FE]">
      {/* Main Message Canvas */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        <div className="mx-auto flex min-h-full max-w-3xl flex-col">
          {loadingMessages ? (
            <div className="space-y-4 py-10">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="animate-pulse rounded-2xl border border-slate-100 bg-slate-50/70 p-5"
                >
                  <div className="h-3 w-32 rounded bg-slate-200" />
                  <div className="mt-3 h-3 w-full rounded bg-slate-200/70" />
                  <div className="mt-2 h-3 w-3/4 rounded bg-slate-200/70" />
                </div>
              ))}
            </div>
          ) : messages.length === 0 ? (
            /* Clean SETO-inspired Centered Welcome */
            <div className="animate-fade-up my-auto flex flex-col items-center py-8 text-center">
              <div className="relative mb-6 flex h-20 w-20 items-center justify-center">
                <div className="pointer-events-none absolute -inset-1 rounded-full bg-gradient-to-tr from-[#00AAD2]/35 via-[#007FA8]/25 to-[#002C5F]/20 blur-xl" />
                <div className="relative">
                  <BrandMark size="lg" />
                </div>
              </div>

              <h1 className="text-3xl font-extrabold tracking-tight text-[#061325] sm:text-4xl">
                {firstName.toLowerCase() === 'showroom' ? (
                  <>
                    Welcome <span className="text-hyundai-gradient">back!</span>
                  </>
                ) : (
                  <>
                    Welcome, <span className="text-hyundai-gradient">{firstName}!</span>
                  </>
                )}
              </h1>
              <p className="mt-2.5 text-sm font-medium text-slate-500 sm:text-[15px]">
                How can I help you explore Hyundai today?
              </p>

              {/* 3 Punchy Action Cards */}
              <div className="mt-10 grid w-full gap-4 sm:grid-cols-3">
                {WELCOME_CARDS.map((card) => (
                  <button
                    key={card.title}
                    type="button"
                    onClick={() => handleSend(card.prompt)}
                    disabled={sending}
                    className="card-punch group flex flex-col items-start rounded-2xl border border-slate-200/90 bg-white p-5 text-left shadow-[0_4px_14px_-4px_rgba(0,44,95,0.08)] hover:border-[#007FA8]/50"
                  >
                    <div
                      className={`mb-4 flex h-11 w-11 items-center justify-center rounded-xl ${card.iconBg}`}
                    >
                      {card.icon}
                    </div>
                    <p className="text-[14px] font-bold text-[#061325] group-hover:text-[#002C5F]">
                      {card.title}
                    </p>
                    <p className="mt-1.5 text-[12px] leading-relaxed text-slate-600">
                      {card.desc}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6 pb-4">
              {messages.map((msg, msgIdx) => {
                const isUser = msg.role === 'user';
                const isStreaming = !isUser && streamingMsgId === msg.id;
                const displayedContent = isStreaming ? streamedText : msg.content;
                const prevUserText =
                  !isUser && msgIdx > 0 && messages[msgIdx - 1]?.role === 'user'
                    ? messages[msgIdx - 1].content
                    : '';
                const followUps = !isUser && !isStreaming ? getFollowUps(msg, prevUserText) : [];

                return (
                  <div
                    key={msg.id}
                    className={`animate-fade-up flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && (
                      <div className="mt-0.5 shrink-0">
                        <BrandMark size="sm" />
                      </div>
                    )}

                    <div
                      className={`min-w-0 max-w-[92%] sm:max-w-[85%] ${
                        isUser
                          ? 'rounded-2xl rounded-tr-sm bg-gradient-to-r from-[#00245C] via-[#003E8A] to-[#006CB5] px-4 py-2.5 text-white shadow-[0_8px_20px_-6px_rgba(0,56,140,0.45)]'
                          : 'rounded-2xl rounded-tl-sm border border-[#C6DAEE] bg-white px-5 py-4 text-slate-800 shadow-[0_6px_18px_-6px_rgba(0,68,158,0.12)]'
                      }`}
                    >
                      {isUser ? (
                        <p className="whitespace-pre-wrap text-[14px] leading-relaxed">
                          {msg.content}
                        </p>
                      ) : (
                        <>
                          <div className="mb-2 flex items-center justify-end gap-1">
                            {isStreaming && (
                              <button
                                type="button"
                                onClick={stopStreamingReveal}
                                className="rounded-lg bg-[#EAF4F9] px-2 py-1 text-[11px] font-semibold text-[#002C5F] transition hover:bg-[#002C5F] hover:text-white"
                              >
                                Show full
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => toggleReadAloud(msg.id, msg.content)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                                speakingId === msg.id
                                  ? 'bg-[#EAF4F9] text-[#007FA8]'
                                  : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                              }`}
                              title={speakingId === msg.id ? 'Stop reading' : 'Listen'}
                            >
                              {speakingId === msg.id ? (
                                <>
                                  <VolumeX className="h-3.5 w-3.5" />
                                  <span className="hidden sm:inline">Stop</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3.5 w-3.5" />
                                  <span className="hidden sm:inline">Listen</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopy(msg.id, msg.content)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                              title="Copy"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  <span className="text-emerald-600">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span className="hidden sm:inline">Copy</span>
                                </>
                              )}
                            </button>
                          </div>

                          <MarkdownMessage
                            content={displayedContent}
                            citations={msg.citations}
                            showCitations={false}
                            onSelectCitation={(_, idx) => openCitation(msg.citations, idx)}
                          />
                          {isStreaming && (
                            <span
                              aria-hidden="true"
                              className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-[#007FA8] align-middle"
                            />
                          )}

                          {/* Smart Contextual Follow-up Suggestions */}
                          {followUps.length > 0 && (
                            <div className="mt-4 border-t border-slate-100 pt-3">
                              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                                <Sparkles className="h-3 w-3 text-[#007FA8]" /> Suggested follow-ups
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {followUps.map((fq) => (
                                  <button
                                    key={fq}
                                    type="button"
                                    onClick={() => handleSend(fq)}
                                    disabled={sending}
                                    className="rounded-full border border-[#008EC4]/40 bg-[#DFF2FC] px-3.5 py-1.5 text-[11.5px] font-bold text-[#002F6C] transition hover:border-[#002F6C] hover:bg-gradient-to-r hover:from-[#002F6C] hover:to-[#007AC2] hover:text-white disabled:opacity-50"
                                  >
                                    {fq}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}

              {sending && (
                <div className="animate-fade-up flex items-start gap-3">
                  <div className="mt-0.5 shrink-0">
                    <BrandMark size="sm" />
                  </div>
                  <div className="flex items-center gap-2.5 rounded-2xl rounded-tl-sm border border-[#ECEFF3] bg-[#FBFCFE] px-4 py-3 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-[#007FA8]" />
                    <span>Thinking...</span>
                  </div>
                </div>
              )}
            </div>
          )}

          <div ref={endRef} />
        </div>
      </div>

      {/* Floating Minimal Composer (SETO-inspired) */}
      <div className="shrink-0 bg-white px-4 pb-5 pt-2 sm:px-8">
        <div className="mx-auto max-w-3xl">
          {error && (
            <div className="mb-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
              {error}
            </div>
          )}
          {voiceError && (
            <div className="mb-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-800">
              {voiceError}
            </div>
          )}
          {listening && (
            <div className="mb-2.5 flex items-center justify-between rounded-xl border border-[#007FA8]/25 bg-[#EAF4F9]/70 px-3.5 py-2 text-xs font-medium text-[#002C5F]">
              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-2 animate-ping rounded-full bg-rose-500" />
                Listening...
              </span>
              <button
                type="button"
                onClick={stopVoiceInput}
                className="rounded-lg bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#002C5F] ring-1 ring-slate-200"
              >
                Stop
              </button>
            </div>
          )}

          {/* Optional Expandable Model Filter Pills */}
          {showModelFilter && systemStatus && systemStatus.models_available.length > 0 && (
            <div className="mb-2.5 flex flex-wrap gap-1.5 rounded-2xl border border-[#ECEFF3] bg-[#F8F9FB] p-3">
              <button
                type="button"
                onClick={() => setSelectedModels([])}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  selectedModels.length === 0
                    ? 'bg-[#002C5F] text-white'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-[#002C5F]'
                }`}
              >
                All models
              </button>
              {systemStatus.models_available.map((m) => {
                const active = selectedModels.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleModel(m)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-[#007FA8] text-white'
                        : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-[#002C5F]'
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className={`rounded-3xl border bg-white p-3 shadow-[0_10px_30px_-10px_rgba(0,44,95,0.14)] transition ${
              listening
                ? 'border-rose-400 ring-4 ring-rose-100'
                : 'border-slate-200/90 focus-within:border-[#007FA8] focus-within:ring-4 focus-within:ring-[#00AAD2]/15'
            }`}
          >
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={
                listening
                  ? 'Listening... speak your question'
                  : 'Ask anything about Hyundai cars...'
              }
              className="max-h-36 w-full resize-none bg-transparent px-2.5 py-1.5 text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />

            <div className="mt-2 flex items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => navigate('/app/documents')}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EAF0] bg-white px-3 py-1.5 text-[11.5px] font-medium text-slate-600 transition hover:border-slate-300 hover:text-[#002C5F]"
                >
                  <FileText className="h-3.5 w-3.5 text-slate-400" />
                  <span className="hidden sm:inline">Brochures</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/app/compare')}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EAF0] bg-white px-3 py-1.5 text-[11.5px] font-medium text-slate-600 transition hover:border-slate-300 hover:text-[#002C5F]"
                >
                  <GitCompareArrows className="h-3.5 w-3.5 text-slate-400" />
                  <span className="hidden sm:inline">Compare</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowModelFilter((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition ${
                    showModelFilter || selectedModels.length > 0
                      ? 'border-[#007FA8]/35 bg-[#EAF4F9] text-[#002C5F]'
                      : 'border-[#E6EAF0] bg-white text-slate-600 hover:border-slate-300 hover:text-[#002C5F]'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>
                    {selectedModels.length > 0 ? `Models (${selectedModels.length})` : 'Models'}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  disabled={sending}
                  title={listening ? 'Stop voice input' : 'Voice input'}
                  aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition active:scale-95 disabled:opacity-40 ${
                    listening
                      ? 'bg-rose-500 text-white shadow-sm'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-[#002C5F]'
                  }`}
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
                <button
                  type="submit"
                  disabled={!input.trim() || sending}
                  className="btn-hyundai flex h-9 w-9 shrink-0 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-35"
                  aria-label="Send message"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowUp className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <CitationDrawer
        citations={drawerCitations}
        activeIndex={activeCitIdx}
        onSelectIndex={setActiveCitIdx}
        onClose={() => setActiveCitIdx(null)}
      />
    </div>
  );
};
