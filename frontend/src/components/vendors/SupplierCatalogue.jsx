import { useCallback, useEffect, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, RefreshCw, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { confirmOffer, fetchCatalogue, importCatalogue } from '../../services/procurementApi';
import OfferForm from './OfferForm';
import Badge from '../common/Badge';
import { ErrorBanner } from '../common/StateFeedback';
import '../../pages/workspace.css';

const required = [
  'quantity',
  'stock',
  'unitPrice',
  'tax',
  'shipping',
  'currency',
  'deliveryDays',
  'paymentTerms',
  'validUntil',
  'source',
];

const SAMPLE_CSV = [
  'vendor_name,item_name,unit_price,currency,quantity,stock,tax,shipping,delivery_days,payment_terms,valid_until,source',
  'Zenith Enterprise Hardware,Business Laptop,82000,INR,15,40,14760,2500,5,Net 30,2026-12-31,ZEN-CAT-2026',
  'CloudScale Systems Inc.,Business Laptop,84500,INR,15,25,15210,0,4,Net 45,2026-12-31,CS-CAT-2026',
].join('\n');

export default function SupplierCatalogue({ onImport }) {
  const [rows, setRows] = useState([]);
  const [loadingRows, setLoadingRows] = useState(true);
  const [preview, setPreview] = useState(null);
  const [fileName, setFileName] = useState('');
  const [csv, setCsv] = useState('');
  const [mapping, setMapping] = useState({});
  const [dirty, setDirty] = useState(false);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    setLoadingRows(true);
    try {
      const data = await fetchCatalogue();
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingRows(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const parse = useCallback(
    async (mode, source, columns) => {
      setWorking(true);
      setError('');
      setNotice('');
      try {
        const result = await importCatalogue(source, columns, mode);
        setPreview(result);
        setMapping(result.mapping || {});
        setDirty(false);
        if (mode === 'import') {
          const msg = `${result.imported} pending offer(s) saved to Supabase.`;
          setNotice(msg);
          toast.success(msg);
          setPreview(null);
          setCsv('');
          setFileName('');
          await load();
          if (onImport) await onImport();
        } else {
          toast.info(`Previewed ${result.rows?.length || 0} CSV row(s).`);
        }
      } catch (err) {
        setError(err.message || 'CSV processing failed.');
      } finally {
        setWorking(false);
      }
    },
    [load, onImport]
  );

  const onDrop = useCallback(
    async (acceptedFiles, fileRejections) => {
      if (fileRejections?.length > 0) {
        const reason = fileRejections[0]?.errors?.[0]?.message || 'Choose a valid .csv file under 2 MB.';
        setError(reason);
        return;
      }
      const file = acceptedFiles?.[0];
      if (!file) return;
      setPreview(null);
      setMapping({});
      setSelected(null);
      setError('');
      setNotice('');
      setFileName(file.name);
      const contents = await file.text();
      setCsv(contents);
      await parse('preview', contents, {});
    },
    [parse]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'text/csv': ['.csv'], 'application/vnd.ms-excel': ['.csv'] },
    maxFiles: 1,
    maxSize: 2 * 1024 * 1024,
    disabled: working,
  });

  const handleDownloadSample = () => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'procurepilot-supplier-offers-template.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Sample CSV template downloaded.');
  };

  const hasRowErrors = Boolean(preview?.rows?.some((r) => r.errors?.length > 0));

  return (
    <section className="evaluation space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="micro-label mb-1 text-[#2DD4BF]">CSV INGESTION &amp; VALIDATION</p>
          <h2>Supplier Catalogue &amp; Offer Mapping</h2>
          <p className="mt-1 text-xs text-slate-400">
            Drop a vendor CSV to preview rows, map columns, validate required commercial fields, and confirm terms before reuse.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadSample}
            className="review-secondary inline-flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5 text-[#2DD4BF]" />
            Sample CSV
          </button>
          <button
            type="button"
            onClick={load}
            disabled={loadingRows}
            className="review-secondary inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#2DD4BF] ${loadingRows ? 'animate-spin' : ''}`} />
            Refresh ({rows.length})
          </button>
        </div>
      </div>

      {/* Dropzone */}
      <div
        {...getRootProps()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-7 text-center transition ${
          isDragActive
            ? 'border-[#2DD4BF] bg-[#2DD4BF]/10'
            : 'border-white/[0.1] bg-[#06070A] hover:border-[#2DD4BF]/50'
        } ${working ? 'pointer-events-none opacity-60' : ''}`}
      >
        <input {...getInputProps()} aria-label="Upload supplier CSV file" />
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#2DD4BF]/30 bg-[#2DD4BF]/10 text-[#2DD4BF]">
          <UploadCloud className="h-5 w-5" />
        </div>
        <p className="mt-3 text-xs font-bold text-white">
          {isDragActive
            ? 'Drop CSV file to preview and validate…'
            : fileName
            ? `Loaded: ${fileName} (drop another CSV to replace)`
            : 'Drag & drop supplier offers CSV here, or click to browse'}
        </p>
        <p className="mt-1 text-[11px] text-slate-400">CSV format (.csv) · Up to 2 MB · Automatic schema mapping</p>
      </div>

      {error && <ErrorBanner title="Catalogue import issue" message={error} onRetry={load} />}

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#2DD4BF]/30 bg-[#2DD4BF]/10 px-4 py-3 text-xs font-semibold text-[#2DD4BF]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Preview, Column Mapping & Validation */}
      {preview && (
        <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#06070A] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-[#2DD4BF]" />
              <span className="text-xs font-bold text-white">
                CSV Validation Preview ({preview.rows?.length || 0} row(s))
              </span>
              {hasRowErrors ? (
                <Badge variant="rose">Errors Detected</Badge>
              ) : (
                <Badge variant="teal">Schema Ready</Badge>
              )}
            </div>
            {dirty && (
              <span className="text-[11px] font-semibold text-amber-300">
                Column mapping changed — click &ldquo;Update preview&rdquo; before importing.
              </span>
            )}
          </div>

          <details open className="rounded-xl border border-white/[0.07] bg-[#0D0F14] p-3.5">
            <summary className="cursor-pointer text-xs font-semibold text-white">
              Column Mapping ({Object.keys(preview.mapping || {}).length} fields)
            </summary>
            <div className="offer-inputs mt-3">
              {Object.keys(preview.mapping || {}).map((k) => (
                <label key={k}>
                  {k}
                  <select
                    value={preview.headers?.includes(mapping[k]) ? mapping[k] : ''}
                    onChange={(e) => {
                      setMapping({ ...mapping, [k]: e.target.value });
                      setDirty(true);
                    }}
                  >
                    <option value="">Unmapped</option>
                    {(preview.headers || []).map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </details>

          <div className="max-h-64 overflow-auto rounded-xl border border-white/[0.08] bg-[#0D0F14]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.08] bg-[#06070A] font-mono text-[10px] uppercase text-slate-400">
                <tr>
                  <th className="p-2.5">Line</th>
                  <th className="p-2.5">Supplier / Item</th>
                  <th className="p-2.5">Validation Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {(preview.rows || []).map((r) => (
                  <tr key={r.line}>
                    <td className="p-2.5 font-mono text-slate-400">{r.line}</td>
                    <td className="p-2.5 font-medium text-white">
                      {r.vendor} · {r.item}
                    </td>
                    <td className="p-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={r.errors?.length ? 'rose' : r.missing?.length ? 'amber' : 'teal'}>
                          {r.status}
                        </Badge>
                        {r.errors?.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-rose-300">
                            <AlertTriangle className="h-3 w-3" />
                            {r.errors.join(', ')}
                          </span>
                        )}
                        {r.missing?.length > 0 && (
                          <span className="text-amber-300">Missing: {r.missing.join(', ')}</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={working}
              className="review-secondary"
              onClick={() => parse('preview', csv, mapping)}
            >
              Update preview
            </button>
            <button
              type="button"
              disabled={working || dirty || !preview.rows?.length || hasRowErrors}
              className="review-primary"
              onClick={() => parse('import', csv, mapping)}
            >
              {working ? 'Importing…' : 'Import pending offers'}
            </button>
          </div>
        </div>
      )}

      {/* Stored Catalogue Review */}
      {!loadingRows && rows.length === 0 && !error && !preview && (
        <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#06070A] px-5 py-6 text-center text-xs text-slate-400">
          No supplier catalogue offers stored yet. Download the sample CSV above or drop a supplier CSV file to preview and import offers.
        </div>
      )}

      {rows.length > 0 && (
        <div className="space-y-3 border-t border-white/[0.08] pt-4">
          <label className="run-picker">
            Review &amp; Confirm Saved Catalogue Offer ({rows.length})
            <select value={selected || ''} onChange={(e) => setSelected(e.target.value)}>
              <option value="">Choose supplier and item to confirm terms…</option>
              {rows.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.vendor} · {r.item} · {r.reference} · {r.verified ? 'Confirmed' : 'Pending'}
                </option>
              ))}
            </select>
          </label>

          {rows
            .filter((r) => r.id === selected)
            .map((r) => (
              <OfferForm
                key={r.id}
                initial={r.terms}
                missing={required.filter((k) => r.terms[k] == null || r.terms[k] === '')}
                onSave={async (terms) => {
                  await confirmOffer(r.id, terms);
                  setSelected(null);
                  setNotice('Current supplier terms confirmed.');
                  toast.success(`Confirmed offer terms for ${r.vendor}.`);
                  await load();
                }}
              />
            ))}
        </div>
      )}
    </section>
  );
}
