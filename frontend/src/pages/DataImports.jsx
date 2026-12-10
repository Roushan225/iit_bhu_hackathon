import { Link } from 'react-router-dom';
import { DatabaseBackup, FileSpreadsheet, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { useProcurement } from '../context/ProcurementContext';
import SupplierCatalogue from '../components/vendors/SupplierCatalogue';
import { Card, CardHeader } from '../components/common/Card';

export default function DataImports() {
  const { loadVendors, vendors, vendorsError } = useProcurement();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="micro-label mb-1.5 flex items-center gap-2 text-[#2DD4BF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2DD4BF]" />
            DATA INGESTION
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">Data Imports</h1>
          <p className="mt-1 text-sm text-slate-400">
            Bulk-import supplier offer catalogues via CSV, map columns, and confirm verified commercial terms.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/vendors"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-[#0D0F14] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#2DD4BF]/40 hover:text-white"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#2DD4BF]" />
            Vendor Directory ({vendorsError ? 'Unavailable' : vendors.length})
          </Link>
          <Link
            to="/ai-workspace"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2DD4BF] px-4 py-2 text-xs font-bold text-[#06070A] transition hover:bg-[#5EEAD4]"
          >
            <UploadCloud className="h-3.5 w-3.5" />
            RAG Policy Upload
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#2DD4BF]/25 bg-[#2DD4BF]/10 text-[#2DD4BF]">
              <DatabaseBackup className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Supplier Offer CSV Pipeline</h2>
              <p className="text-xs text-slate-400">Preview, column-map, validate, and persist catalogue rows</p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <CardHeader
            title="Policy & Contract Ingestion"
            subtitle="Index PDF, DOCX, or TXT files into pgvector for Compliance & RAG Chat"
            className="border-none p-0"
            action={
              <Link to="/ai-workspace" className="text-xs font-semibold text-[#A78BFA] hover:underline">
                Open RAG Chat →
              </Link>
            }
          />
        </Card>
      </div>

      <SupplierCatalogue
        onImport={async () => {
          await loadVendors();
          toast.success('Supplier CSV offers imported and synced to Supabase.');
        }}
      />
    </div>
  );
}
