import { useEffect, useRef, useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { ChevronLeft, ChevronRight, FileWarning, LoaderCircle } from 'lucide-react';

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export default function PdfDocumentPreview({ file, width = 380 }) {
  const [numPages, setNumPages] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [loadError, setLoadError] = useState('');
  const [containerWidth, setContainerWidth] = useState(width);
  const containerRef = useRef(null);

  useEffect(() => {
    setNumPages(null);
    setPageNumber(1);
    setLoadError('');
  }, [file]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect?.width;
      if (next && next > 0) {
        setContainerWidth(Math.floor(next));
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  if (!file) return null;

  const renderedWidth = Math.max(200, Math.min(width, containerWidth - 16));

  return (
    <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#06070A] p-3">
      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
        <span className="font-mono text-[#2DD4BF]">
          PDF Preview {numPages ? `· Page ${pageNumber} of ${numPages}` : ''}
        </span>
        {numPages > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={pageNumber <= 1}
              onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              className="rounded border border-white/[0.1] bg-[#0D0F14] p-1 text-slate-300 hover:text-white disabled:opacity-40"
              aria-label="Previous PDF page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={pageNumber >= numPages}
              onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
              className="rounded border border-white/[0.1] bg-[#0D0F14] p-1 text-slate-300 hover:text-white disabled:opacity-40"
              aria-label="Next PDF page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {loadError ? (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          <FileWarning className="h-4 w-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      ) : (
        <div ref={containerRef} className="flex max-h-[360px] justify-center overflow-auto rounded-lg bg-[#0B0D12] p-2">
          <Document
            file={file}
            onLoadSuccess={({ numPages: count }) => {
              setNumPages(count);
              setPageNumber(1);
              setLoadError('');
            }}
            onLoadError={(err) => setLoadError(err?.message || 'Unable to render PDF preview.')}
            loading={
              <div className="flex items-center gap-2 py-8 text-xs text-slate-400">
                <LoaderCircle className="h-4 w-4 animate-spin text-[#2DD4BF]" />
                Rendering PDF…
              </div>
            }
          >
            <Page
              pageNumber={pageNumber}
              width={renderedWidth}
              renderTextLayer={false}
              renderAnnotationLayer={false}
            />
          </Document>
        </div>
      )}
    </div>
  );
}
