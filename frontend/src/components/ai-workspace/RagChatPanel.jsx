import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  ChevronDown,
  Eye,
  FileText,
  LoaderCircle,
  Paperclip,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  UploadCloud,
  UserRound,
  X,
} from 'lucide-react';
import {
  generateRagAnswer,
  getRagAccessToken,
  ingestRagDocument,
  saveRagAccessToken,
} from '../../services/ragApi';

const PdfDocumentPreview = lazy(() => import('../common/PdfDocumentPreview'));

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const WELCOME_MESSAGE =
  'Ask a question about your uploaded procurement documents. I’ll answer from the available sources and show the supporting chunks.';

function formatFileSize(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getErrorMessage(error, action) {
  if (!error?.status) {
    return `Could not reach the RAG service. Check that the FastAPI backend is running on 127.0.0.1:8000, then try ${action} again.`;
  }
  return error.message || `${action} failed. Please try again.`;
}

function SourceList({ sources }) {
  if (!sources?.length) return null;

  return (
    <details className="mt-4 overflow-hidden rounded-xl border border-white/[0.08] bg-[#06070A]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-3 text-xs font-semibold text-white marker:hidden">
        <span className="inline-flex items-center gap-2">
          <FileText className="h-3.5 w-3.5 text-[#2DD4BF]" />
          Sources used ({sources.length})
        </span>
        <ChevronDown className="h-4 w-4 text-slate-400" />
      </summary>
      <div className="space-y-2 border-t border-white/[0.08] p-3">
        {sources.map((source, index) => (
          <div
            key={`${source.document_id}-${source.chunk_index}-${index}`}
            className="rounded-lg border border-white/[0.07] bg-[#0D0F14] px-3 py-2.5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="break-all text-xs font-semibold text-white">
                  {source.source_label ? `${source.source_label} · ` : ''}
                  {source.filename}
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  Chunk index: {source.chunk_index}
                  {source.page_number != null ? ` · Page ${source.page_number}` : ''}
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-[#2DD4BF]/25 bg-[#2DD4BF]/10 px-2 py-1 text-[10px] font-semibold tabular-nums text-[#2DD4BF]">
                Similarity {Number(source.similarity_score).toFixed(3)}
              </span>
            </div>
            <div className="mt-1 break-all font-mono text-[10px] text-slate-500">
              Document {source.document_id}
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}

function ChatMessage({ message, onRetry, isSending }) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex items-end gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[#A78BFA]/30 bg-[#A78BFA]/10 text-[#A78BFA]">
          {message.isError ? <AlertCircle className="h-4 w-4 text-rose-400" /> : <Bot className="h-4 w-4" />}
        </div>
      )}
      <div
        className={`max-w-[88%] rounded-2xl px-4 py-3 sm:max-w-[78%] ${
          isUser
            ? 'rounded-br-md bg-[#2DD4BF] text-[#06070A] font-medium'
            : message.isError
              ? 'rounded-bl-md border border-rose-500/30 bg-rose-500/10 text-rose-200'
              : 'rounded-bl-md border border-white/[0.08] bg-[#0D0F14] text-slate-200'
        }`}
      >
        <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">{message.content}</div>
        {!isUser && message.isError && message.retryQuestion && onRetry && (
          <button
            type="button"
            disabled={isSending}
            onClick={() => onRetry(message.retryQuestion)}
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-rose-400/35 bg-[#06070A] px-2.5 py-1 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
          >
            <RefreshCw className="h-3 w-3" />
            Retry Question
          </button>
        )}
        {!isUser && <SourceList sources={message.sources} />}
        {!isUser && message.timings && (
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-500">
            <span>Retrieval {Math.round(message.timings.retrieval_latency_ms)} ms</span>
            <span>Generation {Math.round(message.timings.generation_latency_ms)} ms</span>
            <span>Total {Math.round(message.timings.total_pipeline_latency_ms)} ms</span>
          </div>
        )}
      </div>
      {isUser && (
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[#2DD4BF]/30 bg-[#2DD4BF]/10 text-[#2DD4BF]">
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
  const [showPdfPreview, setShowPdfPreview] = useState(false);
  const [uploadMessage, setUploadMessage] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [accessToken, setAccessToken] = useState(() => getRagAccessToken());
  const sendInProgressRef = useRef(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isSending]);

  const sendQuestion = async (overrideText) => {
    const trimmedQuestion = (typeof overrideText === 'string' ? overrideText : question).trim();
    if (!trimmedQuestion || sendInProgressRef.current) return;

    sendInProgressRef.current = true;
    setIsSending(true);
    if (typeof overrideText !== 'string') {
      setQuestion('');
    }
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
          retryQuestion: trimmedQuestion,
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

  const onDrop = useCallback((acceptedFiles, fileRejections) => {
    setUploadError('');
    setUploadMessage(null);
    setShowPdfPreview(false);

    if (fileRejections?.length > 0) {
      const msg = fileRejections[0]?.errors?.[0]?.message || 'Choose a PDF, DOCX, or TXT document up to 20 MB.';
      setSelectedFile(null);
      setUploadError(msg);
      return;
    }

    const file = acceptedFiles?.[0];
    if (!file) return;
    if (!file.size) {
      setSelectedFile(null);
      setUploadError('This file is empty. Choose a document with content.');
      return;
    }
    setSelectedFile(file);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'text/plain': ['.txt'],
    },
    maxFiles: 1,
    maxSize: MAX_UPLOAD_BYTES,
    disabled: isUploading,
  });

  const removeSelectedFile = () => {
    setSelectedFile(null);
    setShowPdfPreview(false);
    setUploadError('');
    setUploadMessage(null);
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

      const msg =
        result.status === 'already_ingested'
          ? `“${result.filename}” was already in the document library (${result.chunk_count} chunks).`
          : `“${result.filename}” was uploaded successfully and indexed into ${result.chunk_count} chunks.`;
      setUploadMessage(msg);
      setSelectedFile(null);
      setShowPdfPreview(false);
    } catch (error) {
      const msg = getErrorMessage(error, 'uploading this document');
      setUploadError(msg);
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
      <section className="flex min-h-[620px] flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D0F14]">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] bg-[#090B0F] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl border border-[#A78BFA]/30 bg-[#A78BFA]/10 text-[#A78BFA]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="micro-label text-[#A78BFA]">POLICY RAG ENGINE</p>
              <h2 className="font-display text-base font-bold text-white">Procurement Knowledge Chat</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={clearChat}
            disabled={isSending || messages.length <= 1}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#06070A] px-3 py-2 text-xs font-semibold text-slate-400 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear chat
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto bg-[#06070A]/80 px-4 py-5 sm:px-6" aria-live="polite">
          {messages.map((message) => (
            <ChatMessage
              key={message.id}
              message={message}
              isSending={isSending}
              onRetry={(q) => void sendQuestion(q)}
            />
          ))}
          {isSending && (
            <div className="flex items-end gap-2.5">
              <div className="grid h-8 w-8 place-items-center rounded-xl border border-[#A78BFA]/30 bg-[#A78BFA]/10 text-[#A78BFA]">
                <Bot className="h-4 w-4" />
              </div>
              <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-white/[0.08] bg-[#0D0F14] px-4 py-3 text-xs text-slate-300">
                <LoaderCircle className="h-4 w-4 animate-spin text-[#2DD4BF]" />
                Searching sources and preparing an answer…
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={handleSubmit} className="border-t border-white/[0.07] bg-[#0D0F14] p-4 sm:p-5">
          <label htmlFor="rag-question" className="sr-only">
            Ask about your procurement documents
          </label>
          <div className="flex items-end gap-2 rounded-2xl border border-white/[0.1] bg-[#06070A] p-2 focus-within:border-[#2DD4BF]/50 focus-within:ring-2 focus-within:ring-[#2DD4BF]/15">
            <textarea
              id="rag-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Ask a question about procurement policy…"
              rows={2}
              maxLength={4000}
              disabled={isSending}
              className="max-h-36 min-h-[48px] flex-1 resize-y border-0 bg-transparent px-2 py-2 text-sm text-white outline-none placeholder:text-slate-500 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isSending || !question.trim()}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-[#2DD4BF] px-4 text-xs font-bold text-[#06070A] transition hover:bg-[#5EEAD4] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isSending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-2 px-1 text-[10px] text-slate-500">
            <span>Enter to send · Shift+Enter for a new line</span>
            <span>Answers use retrieved documents only</span>
          </div>
        </form>
      </section>

      <aside className="space-y-4">
        <section className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-4">
          <label htmlFor="rag-access-token" className="text-xs font-semibold text-white">
            Document API access key
          </label>
          <input
            id="rag-access-token"
            type="password"
            autoComplete="current-password"
            value={accessToken}
            onChange={(event) => {
              const nextToken = event.target.value;
              setAccessToken(nextToken);
              saveRagAccessToken(nextToken);
            }}
            placeholder="Enter the key from the project team"
            className="mt-2 w-full rounded-lg border border-white/[0.1] bg-[#06070A] px-3 py-2 text-xs text-white outline-none placeholder:text-slate-500 focus:border-[#2DD4BF]/50"
          />
          <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
            Kept for this browser tab and sent only to the RAG API.
          </p>
        </section>

        <section className="rounded-2xl border border-[#2DD4BF]/25 bg-[#0D0F14] p-5">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#2DD4BF]/25 bg-[#2DD4BF]/10 text-[#2DD4BF]">
              <UploadCloud className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-white">Add procurement documents</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Upload a policy or procurement document so it can be used as a source in chat.
              </p>
            </div>
          </div>

          <div
            {...getRootProps()}
            className={`mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-6 text-center transition ${
              isDragActive || selectedFile
                ? 'border-[#2DD4BF] bg-[#2DD4BF]/10'
                : 'border-white/[0.09] bg-[#06070A] hover:border-[#2DD4BF]/50'
            } ${isUploading ? 'pointer-events-none opacity-60' : ''}`}
          >
            <input {...getInputProps()} aria-label="Upload RAG policy document" />
            <Paperclip className="h-5 w-5 text-[#2DD4BF]" />
            <span className="mt-2 text-xs font-semibold text-white">
              {isDragActive ? 'Drop document to stage…' : 'Drop or choose a document'}
            </span>
            <span className="mt-1 text-[10px] text-slate-400">PDF, DOCX, or TXT · up to 20 MB</span>
          </div>

          {selectedFile && (
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#06070A] px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-[#2DD4BF]" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-white">{selectedFile.name}</div>
                    <div className="text-[10px] text-slate-400">{formatFileSize(selectedFile.size)}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {selectedFile.name.toLowerCase().endsWith('.pdf') && (
                    <button
                      type="button"
                      onClick={() => setShowPdfPreview((p) => !p)}
                      className="rounded-lg border border-white/[0.09] bg-[#0D0F14] px-2 py-1 text-[10px] font-semibold text-[#2DD4BF] hover:border-[#2DD4BF]/40"
                      title="Preview PDF"
                    >
                      <Eye className="inline h-3 w-3 mr-1" />
                      {showPdfPreview ? 'Hide' : 'Preview'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={removeSelectedFile}
                    disabled={isUploading}
                    aria-label="Remove selected document"
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-400 disabled:opacity-40"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {showPdfPreview && selectedFile.name.toLowerCase().endsWith('.pdf') && (
                <Suspense fallback={<p className="text-xs text-slate-400">Rendering PDF…</p>}>
                  <PdfDocumentPreview file={selectedFile} width={270} />
                </Suspense>
              )}
            </div>
          )}

          <button
            type="button"
            aria-busy={isUploading}
            onClick={() => void uploadDocument()}
            disabled={!selectedFile || isUploading}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2DD4BF] px-4 py-3 text-xs font-bold text-[#06070A] transition hover:bg-[#5EEAD4] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isUploading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
            {isUploading ? 'Uploading and indexing…' : 'Upload document'}
          </button>

          {uploadError && (
            <div role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs leading-relaxed text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}
          {uploadMessage && (
            <div role="status" className="mt-3 flex items-start gap-2 rounded-xl border border-[#2DD4BF]/30 bg-[#2DD4BF]/10 px-3 py-2.5 text-xs leading-relaxed text-[#2DD4BF]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{uploadMessage}</span>
            </div>
          )}
        </section>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] px-4 py-3 text-[11px] leading-relaxed text-slate-400">
          Answers include the source chunks used. Current inventory, budgets, and approval status must be checked in their authoritative application records.
        </div>
      </aside>
    </div>
  );
}
