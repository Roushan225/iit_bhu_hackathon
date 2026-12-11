import { useMemo, useState } from 'react';
import { CheckCircle2, Eye, FileText, FileUp, Search, Upload } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { FormField, SelectInput, TextInput } from '../common/FormControls';
import Modal from '../common/Modal';
import { DOCUMENT_CATEGORIES } from '../../data/complianceData';
import { getStatusVariant } from '../../utils/formatters';

const ALLOWED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB local validation limit

export default function RequiredDocumentsPanel({ documents = [], onMarkReviewed, onUploadDocument }) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [previewDoc, setPreviewDoc] = useState(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

  const [vendorName, setVendorName] = useState('Apex Global Supply Co.');
  const [category, setCategory] = useState(DOCUMENT_CATEGORIES[0]);
  const [expiryDate, setExpiryDate] = useState('2027-12-31');
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      const matchesSearch =
        !q ||
        d.documentName.toLowerCase().includes(q) ||
        d.vendorName.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q);
      const matchesCategory = categoryFilter === 'All' || d.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [documents, search, categoryFilter]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setFileError('');
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const lower = file.name.toLowerCase();
    const validExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!validExt) {
      setSelectedFile(null);
      setFileError('Unsupported format. Please select a PDF, PNG, or JPG file.');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setSelectedFile(null);
      setFileError('File exceeds 5 MB local demonstration limit.');
      return;
    }

    setSelectedFile(file);
  };

  const handleUploadSubmit = (e) => {
    e.preventDefault();
    if (!vendorName.trim()) {
      setFileError('Please specify a supplier name.');
      return;
    }
    if (!selectedFile) {
      setFileError('Please select a valid document file (.pdf, .png, .jpg) to stage locally.');
      return;
    }

    onUploadDocument?.({
      documentName: selectedFile.name,
      category,
      vendorName: vendorName.trim(),
      expiryDate: expiryDate || '2027-12-31',
    });

    setSelectedFile(null);
    setFileError('');
    setUploadModalOpen(false);
  };

  return (
    <>
      <Card>
        <CardHeader
          title="Required Compliance Documents"
          subtitle="Supplier KYC, tax certificates, and technical agreements (local frontend state only)"
          action={
            <button
              type="button"
              onClick={() => {
                setFileError('');
                setSelectedFile(null);
                setUploadModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5B21B6] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#4338CA]"
            >
              <FileUp className="h-3.5 w-3.5" />
              Upload Document (Demo)
            </button>
          }
        />

        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <TextInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search document name, vendor, or category..."
              className="pl-9"
            />
          </div>
          <SelectInput value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="All">All Document Categories</option>
            {DOCUMENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </SelectInput>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((doc) => {
            const needsReview = doc.verificationStatus !== 'Verified';
            return (
              <div
                key={doc.id}
                className="flex flex-col justify-between rounded-xl border border-[#DCE8F8] bg-[#FAF9FD] p-4 transition-all hover:border-[#BFD9FA] hover:bg-white hover:shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3F0FF] text-[#5B21B6]">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#1E1B4B]">{doc.documentName}</p>
                        <p className="text-xs text-slate-500">{doc.vendorName}</p>
                      </div>
                    </div>
                    <Badge variant={getStatusVariant(doc.verificationStatus)} dot>
                      {doc.verificationStatus}
                    </Badge>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                    <span>
                      Category: <strong className="text-[#1E1B4B]">{doc.category}</strong>
                    </span>
                    <span>
                      Uploaded: <strong className="text-[#1E1B4B]">{doc.uploadDate}</strong>
                    </span>
                    <span>
                      Expires: <strong className="text-[#1E1B4B]">{doc.expiryDate}</strong>
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-end gap-2 border-t border-[#E6EFFA] pt-3">
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(doc)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D8E7FA] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#5B21B6] transition-colors hover:bg-[#F3F0FF]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Inspect
                  </button>
                  {needsReview && (
                    <button
                      type="button"
                      onClick={() => onMarkReviewed?.(doc.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0D9488] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F766E]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Reviewed
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="col-span-full rounded-xl border border-dashed border-[#DDD6FE] bg-[#FAF9FD] p-8 text-center text-xs text-slate-500">
              No documents match the current search or category filter.
            </div>
          )}
        </div>
      </Card>

      {/* Preview Modal */}
      <Modal
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc ? previewDoc.documentName : 'Document Details'}
        subtitle={previewDoc ? `${previewDoc.id} • ${previewDoc.category}` : undefined}
        maxWidth="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            {previewDoc && previewDoc.verificationStatus !== 'Verified' && (
              <button
                type="button"
                onClick={() => {
                  onMarkReviewed?.(previewDoc.id);
                  setPreviewDoc(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D9488] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F766E]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Mark Reviewed
              </button>
            )}
            <button
              type="button"
              onClick={() => setPreviewDoc(null)}
              className="rounded-xl bg-[#1E1B4B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3c6d]"
            >
              Close
            </button>
          </div>
        }
      >
        {previewDoc && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-[#DCE8F8] bg-[#FAF9FD] p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Supplier</span>
                <span className="font-semibold text-[#1E1B4B]">{previewDoc.vendorName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Category</span>
                <span className="font-semibold text-[#1E1B4B]">{previewDoc.category}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Upload Date</span>
                <span className="font-semibold text-[#1E1B4B]">{previewDoc.uploadDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Expiry Date</span>
                <span className="font-semibold text-[#1E1B4B]">{previewDoc.expiryDate}</span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-slate-500">Verification Status</span>
                <Badge variant={getStatusVariant(previewDoc.verificationStatus)} dot>
                  {previewDoc.verificationStatus}
                </Badge>
              </div>
            </div>
            <p className="rounded-xl border border-[#E6E8F2] bg-white p-3 text-slate-500">
              Preview simulation: binary file storage and OCR parsing will connect during backend integration.
            </p>
          </div>
        )}
      </Modal>

      {/* Local-Only Upload Modal */}
      <Modal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        title="Upload Compliance Document (Local Demo)"
        subtitle="Validates file name, type (.pdf, .png, .jpg), and size in browser state without uploading to a server"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <FormField label="Supplier Name" required>
            <TextInput
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              placeholder="e.g., Apex Global Supply Co."
            />
          </FormField>

          <FormField label="Document Category" required>
            <SelectInput value={category} onChange={(e) => setCategory(e.target.value)}>
              {DOCUMENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField label="Document Expiry Date">
            <TextInput type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
          </FormField>

          <FormField
            label="Select File (.pdf, .png, .jpg)"
            required
            error={fileError}
            hint="Maximum 5 MB. Stored only in local React state for demonstration."
          >
            <div className="rounded-xl border border-dashed border-[#BFD9FA] bg-[#FAF9FD] p-4 text-center">
              <Upload className="mx-auto mb-2 h-5 w-5 text-[#5B21B6]" />
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={handleFileChange}
                className="block w-full cursor-pointer text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#F3F0FF] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#5B21B6] hover:file:bg-[#DCEAFE]"
              />
              {selectedFile && (
                <p className="mt-2 text-xs font-semibold text-[#0F766E]">
                  Staged: {selectedFile.name} ({Math.max(1, Math.round(selectedFile.size / 1024))} KB)
                </p>
              )}
            </div>
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUploadModalOpen(false)}
              className="rounded-xl border border-[#DCE8F8] bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA]"
            >
              Add to Demo List
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
