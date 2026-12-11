import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  ChevronDown,
  ChevronRight,
  FileText,
  LoaderCircle,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';
import { generateRagAnswer } from '../../services/ragApi';
import { useProcurement } from '../../context/ProcurementContext';
import { useDialogFocus } from '../../hooks/useDialogFocus';

const STORAGE_KEY = 'procurepilot.copilotMessages';

const QUICK_PROMPTS = [
  'Summarize our compliance approval thresholds',
  'What documents are required for vendor onboarding?',
  'Check payment terms and tax validation policy',
];

function loadSavedMessages() {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function AICommandDrawer({ open, onClose }) {
  const { purchaseRequests, vendors, workflows } = useProcurement();
  const [messages, setMessages] = useState(loadSavedMessages);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const endRef = useRef(null);
  const sendInFlightRef = useRef(false);
  const mobileDrawerRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 1023px)');
    const update = () => setIsMobileViewport(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useDialogFocus({
    isOpen: open,
    containerRef: mobileDrawerRef,
    onClose,
    enabled: isMobileViewport,
  });

  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  if (!open) return null;

  const handleSend = async (promptText) => {
    const q = (typeof promptText === 'string' ? promptText : input).trim();
    if (!q || sendInFlightRef.current) return;
    sendInFlightRef.current = true;
    if (typeof promptText !== 'string') {
      setInput('');
    }
    setSending(true);
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', content: q }]);

    try {
      const res = await generateRagAnswer(q);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.answer,
          sources: res.sources || [],
          timings: res.timings || null,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          isError: true,
          retryQuestion: q,
          content:
            err?.status === 401 || err?.status === 403
              ? 'Document RAG API requires an access key. Open Settings in the top bar or AI Workspace to configure it.'
              : err?.message || 'Unable to reach the RAG endpoint. Verify the FastAPI server is running.',
        },
      ]);
    } finally {
      sendInFlightRef.current = false;
      setSending(false);
    }
  };

  const drawerContent = (
    <>
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#2DD4BF] status-glow-teal" />
          <span className="micro-label text-[#2DD4BF]">POLICY RAG COPILOT</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Link
            to="/ai-workspace"
            onClick={() => {
              if (window.innerWidth < 1024) onClose();
            }}
            className="rounded-md border border-white/[0.08] bg-[#0D0F14] px-2 py-1 font-mono text-[10px] font-semibold text-slate-300 transition hover:text-white"
          >
            AI Workspace
          </Link>
          <button
            type="button"
            disabled={sending || messages.length === 0}
            onClick={() => setMessages([])}
            className="inline-flex items-center gap-1 rounded-md border border-[#2DD4BF]/35 bg-[#2DD4BF]/10 px-2 py-1 font-mono text-[10px] font-bold text-[#2DD4BF] transition hover:bg-[#2DD4BF]/20 disabled:opacity-40"
          >
            <Plus className="h-3 w-3" />
            New
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Collapse AI drawer"
            className="rounded p-1 text-slate-400 transition hover:bg-white/5 hover:text-white"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Honest Scope Strip + Direct Agent Workspace Shortcuts */}
      <div className="space-y-2 border-b border-white/[0.08] bg-[#06070A]/75 px-4 py-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-white">Document Q&amp;A (/api/rag/generate)</span>
          <span className="rounded border border-[#A78BFA]/30 bg-[#A78BFA]/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#A78BFA]">
            pgvector
          </span>
        </div>
        <p className="text-[10px] leading-relaxed text-slate-400">
          Answers policy questions from indexed documents. For live PR evaluations or approvals, open a specialist view:
        </p>
        <div className="flex flex-wrap gap-1.5">
          <Link
            to="/ai-workspace"
            onClick={() => {
              if (window.innerWidth < 1024) onClose();
            }}
            className="rounded-md border border-white/[0.08] bg-[#0D0F14] px-2 py-1 font-mono text-[9px] font-semibold text-[#2DD4BF] hover:border-[#2DD4BF]/40"
          >
            Orchestrator ({workflows.length})
          </Link>
          <Link
            to="/vendors"
            onClick={() => {
              if (window.innerWidth < 1024) onClose();
            }}
            className="rounded-md border border-white/[0.08] bg-[#0D0F14] px-2 py-1 font-mono text-[9px] font-semibold text-slate-300 hover:border-white/25 hover:text-white"
          >
            Vendors ({vendors.length})
          </Link>
          <Link
            to="/requests"
            onClick={() => {
              if (window.innerWidth < 1024) onClose();
            }}
            className="rounded-md border border-white/[0.08] bg-[#0D0F14] px-2 py-1 font-mono text-[9px] font-semibold text-slate-300 hover:border-white/25 hover:text-white"
          >
            Requests ({purchaseRequests.length})
          </Link>
        </div>
      </div>

      {/* Message Stream */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-between py-4">
            <div className="space-y-3 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-[#A78BFA]/30 bg-[#A78BFA]/10 text-[#A78BFA]">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-white">Procurement Policy Copilot</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                  Ask grounded questions across your uploaded procurement policy and contract documents.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="micro-label text-slate-400">Suggested Policy Queries</p>
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void handleSend(q)}
                  className="block w-full rounded-xl border border-white/[0.07] bg-[#0D0F14] px-3 py-2 text-left text-[11px] text-slate-300 transition hover:border-[#2DD4BF]/35 hover:text-white"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-xl p-3 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'ml-6 border border-[#2DD4BF]/30 bg-[#2DD4BF]/12 text-white'
                  : msg.isError
                  ? 'mr-4 border border-rose-500/30 bg-rose-500/10 text-rose-200'
                  : 'mr-4 border border-white/[0.08] bg-[#0D0F14] text-slate-200'
              }`}
            >
              {msg.role === 'assistant' && !msg.isError && (
                <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[9px] font-bold text-[#A78BFA]">
                  <Bot className="h-3 w-3" />
                  RAG RESPONSE
                </div>
              )}
              <p className="whitespace-pre-wrap break-words">{msg.content}</p>
              {msg.isError && msg.retryQuestion && (
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void handleSend(msg.retryQuestion)}
                  className="mt-2 inline-flex items-center gap-1 rounded-md border border-rose-400/35 bg-[#06070A] px-2 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-50"
                >
                  <RefreshCw className="h-2.5 w-2.5" />
                  Retry
                </button>
              )}
              {msg.sources?.length > 0 && (
                <details className="mt-2 rounded-lg border border-white/[0.08] bg-[#06070A] p-2">
                  <summary className="flex cursor-pointer list-none items-center justify-between font-mono text-[10px] font-semibold text-[#2DD4BF]">
                    <span className="inline-flex items-center gap-1">
                      <FileText className="h-3 w-3" />
                      {msg.sources.length} source chunk(s)
                    </span>
                    <ChevronDown className="h-3 w-3" />
                  </summary>
                  <div className="mt-1.5 space-y-1 border-t border-white/[0.07] pt-1.5 text-[10px] text-slate-400">
                    {msg.sources.map((src, idx) => (
                      <div key={`${src.document_id}-${src.chunk_index}-${idx}`} className="truncate">
                        {src.filename}
                        {src.page_number != null ? ` (p.${src.page_number})` : ''} ·{' '}
                        <span className="font-mono text-[#2DD4BF]">{Number(src.similarity_score).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          ))
        )}
        {sending && (
          <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0D0F14] px-3 py-2.5 text-[11px] text-slate-300">
            <LoaderCircle className="h-3.5 w-3.5 animate-spin text-[#2DD4BF]" />
            Retrieving document chunks…
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Bottom Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="border-t border-white/[0.07] bg-[#06070A] p-3"
      >
        <div className="rounded-xl border border-white/[0.1] bg-[#0D0F14] p-2 focus-within:border-[#2DD4BF]/50">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            rows={2}
            disabled={sending}
            placeholder="Ask a question about uploaded policy docs..."
            className="w-full resize-none border-0 bg-transparent px-1.5 py-1 text-xs text-white outline-none placeholder:text-slate-500"
          />
          <div className="mt-1.5 flex items-center justify-between px-1">
            <span className="font-mono text-[9px] text-slate-400">↵ Send · Shift+↵ newline</span>
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#2DD4BF] px-2.5 py-1 text-[11px] font-bold text-[#06070A] transition hover:bg-[#5EEAD4] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Send className="h-3 w-3" />
              Send
            </button>
          </div>
        </div>
      </form>
    </>
  );

  return isMobileViewport ? (
    <div
      className="fixed inset-0 z-50 flex justify-end lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="AI Command Drawer"
    >
      <div className="fixed inset-0 bg-black/80 backdrop-blur-xs" onClick={onClose} />
      <aside
        ref={mobileDrawerRef}
        tabIndex={-1}
        className="relative z-10 flex h-full w-full max-w-sm flex-col border-l border-white/[0.08] bg-[#080A0E] shadow-2xl focus:outline-none"
      >
        {drawerContent}
      </aside>
    </div>
  ) : (
    <aside
      aria-label="AI Command Drawer"
      className="hidden h-[calc(100vh-3.5rem-1.75rem)] w-[330px] shrink-0 flex-col border-l border-white/[0.08] bg-[#080A0E] lg:sticky lg:top-14 lg:flex xl:w-[360px]"
    >
      {drawerContent}
    </aside>
  );
}
