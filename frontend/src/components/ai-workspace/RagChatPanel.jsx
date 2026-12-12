import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  FileText,
  LoaderCircle,
  Paperclip,
  Send,
  Trash2,
  UploadCloud,
  UserRound,
  X,
} from 'lucide-react';
import { KnowledgeChatMark } from '../common/Illustrations';
import {
  generateRagAnswer,
  ingestRagDocument,
} from '../../services/ragApi';

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.txt'];
const WELCOME_MESSAGE =
  'Ask a question about your uploaded procurement documents. I’ll answer from the available sources and show the supporting chunks.';

function formatFileSize(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getErrorMessage(error, action) {
  if (!error?.status) {
    return `Could not reach the RAG service. Check that the backend API is running, then try ${action} again.`;
  }
  return error.message || `${action} failed. Please try again.`;
}

function SourceList({ sources }) {
  if (!sources?.length) return null;

  return (
    <details className="mt-4 overflow-hidden rounded-xl border border-[#DCE3DF] bg-white/80">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-3 text-xs font-semibold text-[#16231E] marker:hidden">
        <span className="inline-flex items-center gap-2">
          <FileText className="h-3.5 w-3.5 text-[#175240]" />
          Sources used ({sources.length})
        </span>
        <ChevronDown className="h-4 w-4 text-slate-400" />
      </summary>
      <div className="space-y-2 border-t border-[#E8EEF7] p-3">
        {sources.map((source, index) => (
          <div
            key={`${source.document_id}-${source.chunk_index}-${index}`}
            className="rounded-lg border border-[#E7EEF8] bg-[#F8FAF9] px-3 py-2.5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="break-all text-xs font-semibold text-[#16231E]">
                  {source.source_label ? `${source.source_label} · ` : ''}{source.filename}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  Chunk index: {source.chunk_index}
                  {source.page_number != null ? ` · Page ${source.page_number}` : ''}
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-[#EAF3EF] px-2 py-1 text-[10px] font-semibold tabular-nums text-[#134234]">
                Similarity {Number(source.similarity_score).toFixed(3)}
              </span>
            </div>
            <div className="mt-1 break-all font-mono text-[10px] text-slate-400">
              Document {source.document_id}
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}

function renderInlineBold(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={index} className="font-semibold text-[#16231E]">{part.slice(2, -2)}</strong>;
    }
    return <span key={index}>{part}</span>;
  });
}

function formatStructuredSegment(body) {
  const cleaned = body.replace(/^[•\-*]\s+/, '').trim();
  const colonIdx = cleaned.indexOf(':');
  if (colonIdx > 1 && colonIdx <= 32 && !cleaned.slice(0, colonIdx).includes('.')) {
    return (
      <>
        <strong className="font-semibold text-[#16231E]">{cleaned.slice(0, colonIdx + 1)}</strong>{' '}
        <span>{cleaned.slice(colonIdx + 1).trim()}</span>
      </>
    );
  }
  return <span>{cleaned}</span>;
}

function StructuredAnswerContent({ content, sources, onFollowUp }) {
  const text = String(content || '').trim();
  const sourceByLabel = new Map((sources || []).map((src) => [src.source_label, src]));

  // Detect cited factual segments such as "... [S1]. ... [S2]."
  const citedSegments = [];
  const citationRegex = /([\s\S]+?)\s*(\[S\d+\])(?:\s*[.!?])?(?=\s|$)/g;
  let match;
  let lastIndex = 0;
  while ((match = citationRegex.exec(text)) !== null) {
    const body = match[1].replace(/^\.\s*/, '').trim();
    const label = match[2].slice(1, -1);
    if (body) citedSegments.push({ body, label });
    lastIndex = citationRegex.lastIndex;
  }

  if (citedSegments.length >= 1 && !text.slice(lastIndex).trim()) {
    return (
      <ul className="space-y-2 text-sm leading-relaxed">
        {citedSegments.map((item, idx) => {
          const sourceInfo = sourceByLabel.get(item.label);
          return (
            <li
              key={`${item.label}-${idx}`}
              className="flex items-start justify-between gap-2.5 rounded-xl border border-[#EAF0ED] bg-[#FBFDFC] px-3 py-2"
            >
              <div className="min-w-0 flex-1 break-words text-[#26364D]">
                {formatStructuredSegment(item.body)}
              </div>
              <span
                title={sourceInfo?.filename || item.label}
                className="mt-0.5 shrink-0 rounded-full border border-[#CEE2D8] bg-[#EAF3EF] px-2 py-0.5 text-[10px] font-bold text-[#175240]"
              >
                {item.label}
              </span>
            </li>
          );
        })}
      </ul>
    );
  }

  // Detect clarification / structured bullet prompt lines
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  const bulletLines = lines.filter((line) => /^[-•*]\s+/.test(line));
  if (bulletLines.length >= 2) {
    return (
      <div className="space-y-2.5 text-sm leading-relaxed">
        {lines.map((line, idx) => {
          if (!/^[-•*]\s+/.test(line)) {
            return (
              <p key={idx} className="font-medium text-[#16231E]">
                {renderInlineBold(line)}
              </p>
            );
          }
          const rawOption = line.replace(/^[-•*]\s+/, '').trim();
          const plainOption = rawOption.replace(/\*\*/g, '');
          const labelPart = plainOption.split(/[:—]/)[0].trim();
          const isOther = /something else/i.test(labelPart);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onFollowUp?.(isOther ? '' : `What is the ${labelPart.toLowerCase()}?`)}
              className="flex w-full items-start gap-2 rounded-xl border border-[#DCE3DF] bg-[#F8FAF9] px-3 py-2 text-left text-xs text-[#26364D] transition hover:border-[#175240]/40 hover:bg-[#EAF3EF]/70"
            >
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#175240]" />
              <span className="flex-1">{renderInlineBold(rawOption)}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">{text}</div>;
}

function ChatMessage({ message, onFollowUp }) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex items-end gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        message.isError ? (
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-rose-200 bg-rose-50 text-rose-500">
            <AlertCircle className="h-4 w-4" />
          </div>
        ) : (
          <KnowledgeChatMark className="h-8 w-8 shrink-0" />
        )
      )}
      <div
        className={`max-w-[88%] rounded-2xl px-4 py-3 shadow-2xs sm:max-w-[78%] ${
          isUser
            ? 'rounded-br-md bg-gradient-to-br from-[#16231E] to-[#134234] text-white'
            : message.isError
              ? 'rounded-bl-md border border-rose-200 bg-rose-50 text-rose-800'
              : 'rounded-bl-md border border-[#DCE3DF] bg-white text-[#26364D]'
        }`}
      >
        {isUser || message.isError ? (
          <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">{message.content}</div>
        ) : (
          <StructuredAnswerContent
            content={message.content}
            sources={message.sources}
            onFollowUp={onFollowUp}
          />
        )}
        {!isUser && <SourceList sources={message.sources} />}
        {!isUser && message.timings && (
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-400">
            <span>Retrieval {Math.round(message.timings.retrieval_latency_ms)} ms</span>
            <span>Generation {Math.round(message.timings.generation_latency_ms)} ms</span>
            <span>Total {Math.round(message.timings.total_pipeline_latency_ms)} ms</span>
          </div>
        )}
      </div>
      {isUser && (
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#E2EFE9] text-[#175240]">
          <UserRound className="h-4 w-4" />
        </div>
      )}
    </div>
  );
}

export default function RagChatPanel() {
  const [messages, setMessages] = useState([
    { id: 'welcome', role: 'assistant', content: WELCOME_MESSAGE, sources: [] },
  ]);
  const [question, setQuestion] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadMessage, setUploadMessage] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const sendInProgressRef = useRef(false);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isSending]);

  const sendQuestion = async (overrideText) => {
    const rawText = typeof overrideText === 'string' ? overrideText : question;
    const trimmedQuestion = rawText.trim();
    if (!trimmedQuestion || sendInProgressRef.current) return;

    sendInProgressRef.current = true;
    setIsSending(true);
    if (typeof overrideText !== 'string') setQuestion('');
    setMessages((current) => [
      ...current,
      { id: `user-${Date.now()}`, role: 'user', content: trimmedQuestion },
    ]);

    try {
      const result = await generateRagAnswer(trimmedQuestion);
      setMessages((current) => [
        ...current,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: result.answer,
          sources: result.sources || [],
          timings: result.timings,
        },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          id: `error-${Date.now()}`,
          role: 'assistant',
          isError: true,
          content: getErrorMessage(error, 'sending your question'),
        },
      ]);
    } finally {
      sendInProgressRef.current = false;
      setIsSending(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    void sendQuestion();
  };

  const handleInputKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendQuestion();
    }
  };

  const handleFileSelection = (event) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;

    const extension = `.${file.name.split('.').pop()?.toLowerCase()}`;
    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      setSelectedFile(null);
      setUploadError('Choose a PDF, DOCX, or TXT procurement document.');
      setUploadMessage(null);
      return;
    }
    if (!file.size) {
      setSelectedFile(null);
      setUploadError('This file is empty. Choose a document with content.');
      setUploadMessage(null);
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setSelectedFile(null);
      setUploadError(`This file exceeds the 20 MB upload limit.`);
      setUploadMessage(null);
      return;
    }

    setUploadError('');
    setUploadMessage(null);
    setSelectedFile(file);
  };

  const removeSelectedFile = () => {
    setSelectedFile(null);
    setUploadError('');
    setUploadMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const uploadDocument = async () => {
    if (!selectedFile || isUploading) return;
    setIsUploading(true);
    setUploadError('');
    setUploadMessage(null);

    try {
      const result = await ingestRagDocument(selectedFile);
      if (
        !result ||
        typeof result.filename !== 'string' ||
        !Number.isInteger(result.chunk_count) ||
        !['ingested', 'already_ingested'].includes(result.status)
      ) {
        throw new Error('The server response did not confirm the document ingestion status.');
      }

      setUploadMessage(
        result.status === 'already_ingested'
          ? `“${result.filename}” was already in the document library (${result.chunk_count} chunks).`
          : `“${result.filename}” was uploaded successfully and indexed into ${result.chunk_count} chunks.`
      );
      setSelectedFile(null);
    } catch (error) {
      setUploadError(getErrorMessage(error, 'uploading this document'));
    } finally {
      setIsUploading(false);
    }
  };

  const clearChat = () => {
    if (isSending) return;
    setMessages([{ id: 'welcome', role: 'assistant', content: WELCOME_MESSAGE, sources: [] }]);
    setQuestion('');
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="flex min-h-[620px] flex-col overflow-hidden rounded-[20px] border border-[#DCE3DF] bg-white shadow-[0_8px_30px_rgba(23,82,64,0.06)]">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EEF7] bg-gradient-to-r from-[#F8FAF9] to-[#EAF3EF]/55 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <KnowledgeChatMark className="h-10 w-10 shrink-0 drop-shadow-[0_4px_12px_rgba(23,82,64,0.22)]" />
            <div>
              <h2 className="font-display text-base font-extrabold text-[#16231E]">Procurement Knowledge Chat</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">Answers grounded in your uploaded documents</p>
            </div>
          </div>
          <button
            type="button"
            onClick={clearChat}
            disabled={isSending || messages.length <= 1}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-white hover:text-[#16231E] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear chat
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto bg-[#F8FAF9] px-4 py-5 sm:px-6" aria-live="polite">
          {messages.map((message) => (
            <ChatMessage
              key={message.id}
              message={message}
              onFollowUp={(nextPrompt) => {
                if (!nextPrompt) {
                  document.getElementById('rag-question')?.focus();
                  return;
                }
                void sendQuestion(nextPrompt);
              }}
            />
          ))}
          {isSending && (
            <div className="flex items-end gap-2.5">
              <KnowledgeChatMark className="h-8 w-8 shrink-0" />
              <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-[#DCE3DF] bg-white px-4 py-3 text-xs text-slate-500 shadow-2xs">
                <LoaderCircle className="h-4 w-4 animate-spin text-[#175240]" />
                Searching sources and preparing an answer…
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={handleSubmit} className="border-t border-[#E8EEF7] bg-white p-4 sm:p-5">
          <label htmlFor="rag-question" className="sr-only">Ask about your procurement documents</label>
          <div className="flex items-end gap-2 rounded-2xl border border-[#DCE3DF] bg-[#F8FAF9] p-2 shadow-inner focus-within:border-[#1F6E56] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#E2EFE9]">
            <textarea
              id="rag-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Ask a question about procurement policy…"
              rows={2}
              maxLength={4000}
              disabled={isSending}
              className="max-h-36 min-h-[48px] flex-1 resize-y border-0 bg-transparent px-2 py-2 text-sm text-[#16231E] outline-none placeholder:text-slate-400 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isSending || !question.trim()}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-[#1B5E4A] to-[#175240] px-4 text-xs font-bold text-white shadow-[0_6px_16px_rgba(23,82,64,0.22)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isSending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-2 px-1 text-[10px] text-slate-400">
            <span>Enter to send · Shift+Enter for a new line</span>
            <span>Answers use retrieved documents only</span>
          </div>
        </form>
      </section>

      <aside className="space-y-4">
        <section className="rounded-[20px] border border-[#CEE2D8] bg-gradient-to-br from-[#EAF3EF] via-[#F7FAF8] to-[#EAF3EF] p-5 shadow-[0_8px_30px_rgba(23,82,64,0.06)]">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-[#175240] shadow-2xs">
              <UploadCloud className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-extrabold text-[#16231E]">Add procurement documents</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Upload a policy or procurement document so it can be used as a source in chat.
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            onChange={handleFileSelection}
            disabled={isUploading}
            className="sr-only"
            id="rag-document-upload"
          />
          <label
            htmlFor="rag-document-upload"
            className={`mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-6 text-center transition ${
              selectedFile ? 'border-[#8BD7CA] bg-white/80' : 'border-[#B9CEE8] bg-white/60 hover:border-[#7BADE3] hover:bg-white'
            } ${isUploading ? 'pointer-events-none opacity-60' : ''}`}
          >
            <Paperclip className="h-5 w-5 text-[#175240]" />
            <span className="mt-2 text-xs font-semibold text-[#16231E]">Choose a document</span>
            <span className="mt-1 text-[10px] text-slate-500">PDF, DOCX, or TXT · up to 20 MB</span>
          </label>

          {selectedFile && (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#DCE3DF] bg-white px-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <FileText className="h-4 w-4 shrink-0 text-[#175240]" />
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-[#16231E]">{selectedFile.name}</div>
                  <div className="text-[10px] text-slate-400">{formatFileSize(selectedFile.size)}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={removeSelectedFile}
                disabled={isUploading}
                aria-label="Remove selected document"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => void uploadDocument()}
            disabled={!selectedFile || isUploading}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1B5E4A] to-[#175240] px-4 py-3 text-xs font-bold text-white shadow-[0_6px_16px_rgba(23,82,64,0.2)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isUploading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
            {isUploading ? 'Uploading and indexing…' : 'Upload document'}
          </button>

          {uploadError && (
            <div role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}
          {uploadMessage && (
            <div role="status" className="mt-3 flex items-start gap-2 rounded-xl border border-[#C5E2D4] bg-[#EAF3EF] px-3 py-2.5 text-xs leading-relaxed text-[#134234]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{uploadMessage}</span>
            </div>
          )}
        </section>

        <div className="rounded-2xl border border-[#DCE3DF] bg-white/85 px-4 py-3 text-[11px] leading-relaxed text-slate-500 shadow-2xs">
          Answers include the source chunks used. Current inventory, budgets, and approval status must be checked in their authoritative application records.
        </div>
      </aside>
    </div>
  );
}
