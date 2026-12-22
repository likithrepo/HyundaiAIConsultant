import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Bot,
  Car,
  Check,
  CheckCircle2,
  Copy,
  Filter,
  GitCompareArrows,
  Layers,
  Loader2,
  Mic,
  MicOff,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { api } from '../api/client';
import { CitationDrawer } from '../components/CitationDrawer';
import { MarkdownMessage } from '../components/MarkdownMessage';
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

const SHOWROOM_MODELS = [
  {
    name: 'Alcazar',
    segment: '6 & 7-Seater SUV',
    highlights: ['1.5L Turbo GDi', '1.5L CRDi Diesel', 'ADAS Level 2'],
    accent: 'from-[#002C5F] to-[#005596]',
    prompt: 'List the key engine, safety, comfort, and technology features of the Hyundai Alcazar.',
  },
  {
    name: 'Creta',
    segment: '5-Seater Mid-Size SUV',
    highlights: ['3 Engine Options', '433L Boot', 'Panoramic Sunroof'],
    accent: 'from-[#061325] to-[#004687]',
    prompt:
      'Compare the Hyundai Alcazar and Hyundai Creta across engines, dimensions, seating, safety, comfort, and technology.',
  },
  {
    name: 'Creta Electric',
    segment: 'All-Electric SUV',
    highlights: ['EV Powertrain', 'Fast Charging', 'SmartSense ADAS'],
    accent: 'from-[#062B38] to-[#008B9A]',
    prompt:
      'Provide a detailed overview of the Hyundai Creta Electric specifications, range, charging, features, and safety.',
  },
  {
    name: 'Ioniq 5',
    segment: 'Flagship Electric SUV',
    highlights: ['E-GMP Platform', 'Ultra-Fast Charge', 'V2L Tech'],
    accent: 'from-[#071F3D] to-[#007FA8]',
    prompt:
      'Compare Hyundai Creta Electric and Hyundai Ioniq 5 across battery, range, charging, dimensions, and features.',
  },
];

const STARTER_PROMPTS = [
  {
    icon: <Layers className="h-4 w-4 text-[#007FA8]" />,
    category: 'Feature List',
    title: 'Hyundai Alcazar features',
    prompt: 'List the key engine, safety, comfort, and technology features of the Hyundai Alcazar.',
  },
  {
    icon: <GitCompareArrows className="h-4 w-4 text-[#002C5F]" />,
    category: 'Comparison',
    title: 'Alcazar vs Creta',
    prompt:
      'Compare the Hyundai Alcazar and Hyundai Creta across engines, dimensions, seating, safety, comfort, and technology.',
  },
  {
    icon: <Car className="h-4 w-4 text-[#008B9A]" />,
    category: 'EV Comparison',
    title: 'Creta Electric vs Ioniq 5',
    prompt:
      'Compare the Hyundai Creta Electric and Hyundai Ioniq 5 across range, charging, features, and safety.',
  },
  {
    icon: <Sparkles className="h-4 w-4 text-[#007FA8]" />,
    category: 'Recommendation',
    title: 'Choose between i20 and Aura',
    prompt:
      'I mostly drive in the city with 4 passengers and want good boot space, automatic or CNG options, and strong safety. Should I choose the Hyundai i20 or Aura?',
  },
  {
    icon: <ShieldCheck className="h-4 w-4 text-[#002C5F]" />,
    category: 'Variants',
    title: 'Compare Alcazar variants',
    prompt:
      'Compare the Hyundai Alcazar variants (Executive, Prestige, Platinum, and Signature) and explain what each adds.',
  },
  {
    icon: <ShieldCheck className="h-4 w-4 text-[#008B9A]" />,
    category: 'Grounding Check',
    title: 'Test missing model',
    prompt: 'What is the Global NCAP star rating and towing capacity of the Hyundai Ioniq 9?',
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
  const [drawerCitations, setDrawerCitations] = useState<Citation[]>([]);
  const [activeCitIdx, setActiveCitIdx] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const streamTimerRef = useRef<number | null>(null);
  const baseInputBeforeVoiceRef = useRef<string>('');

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
    // Target smooth ~1.2–2.0s progressive reveal regardless of response length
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
      // ignore stop errors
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
      setVoiceError('Voice input is not supported in this browser. Please try Chrome or Edge.');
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
          setVoiceError('Microphone access was blocked. Allow mic permission in your browser to use voice input.');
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
    // Switching conversations should show loaded history immediately (no fake typing replay)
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
      // ignore clipboard errors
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
      setError(err instanceof Error ? err.message : 'Failed to reach consultant API.');
      if (!overrideText) setInput(text);
    } finally {
      setSending(false);
    }
  };

  const openCitation = (citations: Citation[], index: number) => {
    setDrawerCitations(citations);
    setActiveCitIdx(index);
  };

  const getFollowUps = (msg: ChatMessage): string[] => {
    const models = msg.metadata?.models_present ?? [];
    if (msg.metadata?.support_status === 'unsupported') return [];
    if (models.includes('Alcazar') && !models.includes('Creta')) {
      return ['Compare Alcazar variants in a table', 'Compare Alcazar vs Creta'];
    }
    if (models.includes('i20') && models.includes('Aura')) {
      return ['Which has more boot space and CNG?', 'Compare safety features of i20 vs Aura'];
    }
    if (models.length >= 2) {
      return [`Which is better for family highway trips?`, `Summarize key safety differences`];
    }
    return ['Compare Alcazar vs Creta', 'Should I choose i20 or Aura?'];
  };

  const renderSupportBadge = (msg: ChatMessage) => {
    const status = msg.metadata?.support_status;
    if (!status) return null;
    if (status === 'supported') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
          <CheckCircle2 className="h-3 w-3" /> Brochure Supported
        </span>
      );
    }
    if (status === 'web_fallback') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800 ring-1 ring-inset ring-sky-200">
          <Sparkles className="h-3 w-3" /> Web Search · Not from Document
        </span>
      );
    }
    if (status === 'partial') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
          <AlertTriangle className="h-3 w-3" /> Partial Coverage
        </span>
      );
    }
    if (msg.metadata?.intent === 'off_topic') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF4F9] px-2.5 py-0.5 text-[11px] font-bold text-[#002C5F] ring-1 ring-inset ring-[#007FA8]/25">
          <ShieldAlert className="h-3 w-3 text-[#007FA8]" /> Hyundai Assistant
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
        <ShieldAlert className="h-3 w-3" /> Not in Brochures
      </span>
    );
  };

  const availableLower = new Set((systemStatus?.models_available ?? []).map((m) => m.toLowerCase()));

  return (
    <div className="flex h-full flex-col bg-[#F3F6FA]">
      {/* Brochure Scope Filter Strip */}
      {systemStatus && systemStatus.models_available.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200/80 bg-white/75 px-4 py-2.5 backdrop-blur-sm sm:px-7">
          <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <Filter className="h-3.5 w-3.5" /> Scope:
          </span>
          <button
            type="button"
            onClick={() => setSelectedModels([])}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
              selectedModels.length === 0
                ? 'bg-hyundai-navy text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Models
          </button>
          {systemStatus.models_available.map((m) => {
            const active = selectedModels.includes(m);
            return (
              <button
                key={m}
                type="button"
                onClick={() => toggleModel(m)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? 'bg-hyundai-active text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {m}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Message Canvas */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-7">
        <div className="mx-auto max-w-4xl space-y-6">
          {loadingMessages ? (
            <div className="space-y-4 py-8">
              {[1, 2].map((i) => (
                <div key={i} className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="h-3 w-36 rounded bg-slate-200" />
                  <div className="mt-3 h-3 w-full rounded bg-slate-100" />
                  <div className="mt-2 h-3 w-4/5 rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : messages.length === 0 ? (
            <div className="animate-fade-up py-4 sm:py-6">
              {/* Hero Greeting */}
              <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-8">
                <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-[#00AAD2]/10 blur-3xl" />
                <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="max-w-2xl">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-hyundai-sky px-3 py-1 text-[11px] font-bold text-[#002C5F] ring-1 ring-[#007FA8]/20">
                      <Sparkles className="h-3 w-3 text-[#007FA8]" /> Hyundai Assistant
                    </span>
                    <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-hyundai-navy sm:text-[28px]">
                      Explore &amp; compare Hyundai vehicles
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      Preloaded with 14 official Hyundai brochures. Ask about specs, trims,
                      comparisons, or recommendations — brochure match scores appear strictly for
                      verified Hyundai brochures.
                    </p>
                  </div>
                </div>

                {/* Showroom Quick-Model Cards */}
                <div className="relative mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {SHOWROOM_MODELS.map((car) => {
                    const indexed = availableLower.has(car.name.toLowerCase());
                    return (
                      <button
                        key={car.name}
                        type="button"
                        onClick={() => handleSend(car.prompt)}
                        disabled={sending}
                        className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-50/70 text-left transition hover:-translate-y-0.5 hover:border-hyundai-active/50 hover:bg-white hover:shadow-hover"
                      >
                        <div className={`bg-gradient-to-r ${car.accent} px-3.5 py-2.5 text-white`}>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-sm font-extrabold tracking-tight">
                              Hyundai {car.name}
                            </span>
                            <ArrowUpRight className="h-4 w-4 text-white/75 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
                          </div>
                          <p className="text-[11px] font-medium text-white/80">{car.segment}</p>
                        </div>
                        <div className="p-3">
                          <div className="flex flex-wrap gap-1">
                            {car.highlights.map((h) => (
                              <span
                                key={h}
                                className="rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200/80"
                              >
                                {h}
                              </span>
                            ))}
                          </div>
                          <p className="mt-2.5 flex items-center gap-1 text-[10px] font-bold">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                indexed ? 'bg-emerald-500' : 'bg-slate-300'
                              }`}
                            />
                            <span className={indexed ? 'text-emerald-700' : 'text-slate-400'}>
                              {indexed ? 'Brochure Indexed' : 'Upload PDF to query'}
                            </span>
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Starter Prompts */}
              <div className="mt-6">
                <p className="mb-3 px-1 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                  Try asking
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {STARTER_PROMPTS.map((item) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => handleSend(item.prompt)}
                      disabled={sending}
                      className="group flex flex-col rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-hyundai-active/60 hover:shadow-hover"
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          {item.icon}
                          {item.category}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 transition group-hover:text-hyundai-active" />
                      </div>
                      <p className="mt-2.5 text-[13px] font-bold text-hyundai-navy group-hover:text-hyundai-active">
                        {item.title}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
                        {item.prompt}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isStreaming = !isUser && streamingMsgId === msg.id;
              const displayedContent = isStreaming ? streamedText : msg.content;
              const followUps = !isUser && !isStreaming ? getFollowUps(msg) : [];
              return (
                <div
                  key={msg.id}
                  className={`animate-fade-up flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#002C5F] to-[#005596] text-white shadow-sm">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}

                  <div
                    className={`min-w-0 max-w-[92%] sm:max-w-[85%] ${
                      isUser
                        ? 'rounded-2xl rounded-tr-sm bg-gradient-to-br from-[#002C5F] to-[#004687] px-4 py-3 text-white shadow-md shadow-[#002C5F]/15'
                        : 'rounded-2xl rounded-tl-sm border border-slate-200/90 bg-white px-5 py-4 text-slate-800 shadow-card'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap text-[14px] leading-relaxed">{msg.content}</p>
                    ) : (
                      <>
                        {/* Metadata Header Bar */}
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            {renderSupportBadge(msg)}
                            {msg.metadata?.intent && msg.metadata.intent !== 'greeting' && msg.metadata.intent !== 'off_topic' && (
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-slate-600">
                                {msg.metadata.intent.replace('_', ' ')}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            {isStreaming && (
                              <button
                                type="button"
                                onClick={stopStreamingReveal}
                                className="rounded-lg bg-hyundai-sky px-2 py-1 text-[11px] font-bold text-hyundai-navy transition hover:bg-hyundai-active hover:text-white"
                              >
                                Show full
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => toggleReadAloud(msg.id, msg.content)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                                speakingId === msg.id
                                  ? 'bg-[#EAF4F9] text-[#007FA8]'
                                  : 'text-slate-500 hover:bg-slate-100 hover:text-hyundai-navy'
                              }`}
                              title={speakingId === msg.id ? 'Stop reading' : 'Read reply aloud'}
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
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-hyundai-navy"
                              title="Copy response"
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
                        </div>

                        <MarkdownMessage
                          content={displayedContent}
                          citations={msg.citations}
                          onSelectCitation={(_, idx) => openCitation(msg.citations, idx)}
                        />
                        {isStreaming && (
                          <span
                            aria-hidden="true"
                            className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-[#007FA8] align-middle"
                          />
                        )}

                        {/* Sources Footer */}
                        {msg.citations && msg.citations.length > 0 && (
                          <div className="mt-4 border-t border-slate-100 pt-3">
                            <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                              <BookOpen className="h-3.5 w-3.5 text-hyundai-active" /> Verified
                              Sources ({msg.citations.length})
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {msg.citations.slice(0, 6).map((cit, idx) => (
                                <button
                                  key={cit.chunk_id}
                                  type="button"
                                  onClick={() => openCitation(msg.citations, idx)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-hyundai-active hover:bg-hyundai-sky hover:text-hyundai-navy"
                                >
                                  <span className="font-bold text-hyundai-active">S{idx + 1}</span>
                                  <span>{cit.vehicle_model}</span>
                                  <span className="tabular-nums text-slate-400">
                                    p.{cit.page_number}
                                  </span>
                                </button>
                              ))}
                              {msg.citations.length > 6 && (
                                <button
                                  type="button"
                                  onClick={() => openCitation(msg.citations, 0)}
                                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-hyundai-active hover:bg-hyundai-sky"
                                >
                                  +{msg.citations.length - 6} more
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Smart Follow-up Chips */}
                        {followUps.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {followUps.map((fq) => (
                              <button
                                key={fq}
                                type="button"
                                onClick={() => handleSend(fq)}
                                disabled={sending}
                                className="inline-flex items-center gap-1 rounded-full border border-dashed border-hyundai-active/35 bg-hyundai-sky/40 px-3 py-1 text-[11px] font-semibold text-hyundai-navy transition hover:border-solid hover:bg-hyundai-sky"
                              >
                                <Sparkles className="h-3 w-3 text-hyundai-active" />
                                {fq}
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {isUser && (
                    <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-hyundai-sky text-hyundai-navy ring-1 ring-hyundai-active/15">
                      <UserIcon className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })
          )}

          {sending && (
            <div className="animate-fade-up flex items-start gap-3">
              <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#002C5F] to-[#005596] text-white shadow-sm">
                <Bot className="h-4 w-4" />
              </div>
              <div className="flex items-center gap-3 rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600 shadow-card">
                <Loader2 className="h-4 w-4 animate-spin text-hyundai-active" />
                <span>Checking official Hyundai brochures...</span>
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>
      </div>

      {/* Floating Input Composer */}
      <div className="shrink-0 border-t border-slate-200/80 bg-white/90 px-4 py-3.5 backdrop-blur-md sm:px-7">
        <div className="mx-auto max-w-4xl">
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
            <div className="mb-2.5 flex items-center justify-between rounded-xl border border-[#00AAD2]/35 bg-[#EAF4F9] px-3.5 py-2 text-xs font-semibold text-[#002C5F]">
              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-2 animate-ping rounded-full bg-rose-500" />
                Listening… speak your Hyundai car question
              </span>
              <button
                type="button"
                onClick={stopVoiceInput}
                className="rounded-lg bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#002C5F] ring-1 ring-slate-200 hover:bg-slate-50"
              >
                Stop mic
              </button>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className={`flex items-end gap-2 rounded-2xl border bg-slate-50/80 p-2 shadow-xs transition focus-within:bg-white focus-within:ring-4 ${
              listening
                ? 'border-rose-400 ring-4 ring-rose-100 bg-white'
                : 'border-slate-300/90 focus-within:border-hyundai-active focus-within:ring-hyundai-active/10'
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
                  ? 'Listening… your words will appear here'
                  : 'Type or tap the mic to ask Hyundai Assistant (Alcazar, Creta, Ioniq 5, Verna, Venue, i20...)'
              }
              className="max-h-36 flex-1 resize-none bg-transparent px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={toggleVoiceInput}
              disabled={sending}
              title={listening ? 'Stop voice input' : 'Speak your question'}
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition active:scale-95 disabled:opacity-40 ${
                listening
                  ? 'border-rose-500 bg-rose-500 text-white shadow-md shadow-rose-500/25'
                  : 'border-slate-200 bg-white text-[#002C5F] hover:border-[#007FA8] hover:bg-[#EAF4F9]'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#002C5F] to-[#007FA8] text-white shadow-sm transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Send message"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </form>
          <div className="mt-1.5 flex items-center justify-between px-1 text-[10px] font-medium text-slate-500">
            <span>Hyundai Assistant · Voice &amp; text chat · 14 official brochures indexed.</span>
            <span className="hidden sm:inline">Mic for voice · Enter to send</span>
          </div>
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
