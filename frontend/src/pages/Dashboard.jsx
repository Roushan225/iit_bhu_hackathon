import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Boxes, FilePlus2, RefreshCw, Store, ClipboardList } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import { Card, CardHeader, StatCard } from '../components/common/Card';
import DataTable from '../components/common/DataTable';
import RequestDetailModal from '../components/requests/RequestDetailModal';
import Badge from '../components/common/Badge';
import { formatCurrency, getStatusVariant } from '../utils/formatters';

export default function Dashboard() {
  const { vendorsLoading, vendorsError, inventoryLoading, inventoryError, quotationsLoading, quotationsError, purchaseRequests, requestsLoading, requestsError, loadPurchaseRequests, vendors, inventory, quotations, activityLogs } = useProcurement();
  const [selectedRequestId, setSelectedRequestId] = useState(null);
  const pendingRequests = purchaseRequests.filter((request) => ['Pending', 'Under Review'].includes(request.status)).length;
  const columns = [
    { key: 'requestId', label: 'Request ID', render: (row) => <span className="font-mono text-xs font-semibold text-blue-600">{row.requestId}</span> },
    { key: 'title', label: 'Request', render: (row) => <div><p className="font-semibold text-[#13294B]">{row.title}</p><p className="text-xs text-slate-500">{row.itemName} · {row.department} · Qty {row.quantity}</p></div> },
    { key: 'estimatedTotalCost', label: 'Estimated total', align: 'right', render: (row) => <span>{formatCurrency(row.estimatedTotalCost, false, row.currency)}</span> },
    { key: 'status', label: 'Status', render: (row) => <Badge variant={getStatusVariant(row.status)} dot>{row.status}</Badge> },
  ];
  return <div className="space-y-6">
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50 to-teal-50 p-6">
      <div><h1 className="text-2xl font-bold text-[#13294B]">Procurement overview</h1><p className="mt-2 text-sm text-slate-600">Submit a request — agents check stock, auto-discover supplier offers, and pause only for inline missing info or final approval.</p></div>
      <div className="flex flex-wrap gap-2"><button type="button" onClick={() => loadPurchaseRequests()} className="inline-flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm"><RefreshCw className={`h-4 w-4 ${requestsLoading ? 'animate-spin' : ''}`}/>Sync requests</button><Link to="/vendors" className="inline-flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm font-medium text-[#13294B]">Suppliers &amp; CSV</Link><Link to="/requests/new" className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white"><FilePlus2 className="h-4 w-4"/>New request</Link></div>
    </section>
    {(vendorsError || inventoryError || quotationsError) && <p role="alert" className="review-error">Some record counts could not be loaded. Open the relevant directory to retry.</p>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard title="Purchase Requests" value={requestsError ? '—' : requestsLoading ? '…' : purchaseRequests.length} subtitle={`${pendingRequests} pending or under review`} icon={ClipboardList} accent="navy"/>
      <StatCard title="Vendors" value={vendorsError ? '—' : vendorsLoading ? '…' : vendors.length} subtitle="Saved vendor records" icon={Store} accent="teal"/>
      <StatCard title="Inventory Items" value={inventoryError ? '—' : inventoryLoading ? '…' : inventory.length} subtitle="Saved stock records" icon={Boxes} accent="sky"/>
      <StatCard title="Quotations" value={quotationsError ? '—' : quotationsLoading ? '…' : quotations.length} subtitle="Saved quotation records" icon={FilePlus2} accent="amber"/>
    </div>
    <div className="grid gap-6 xl:grid-cols-3">
      <Card className="xl:col-span-2"><CardHeader title="Purchase Requests" subtitle="Requests currently saved in the database" action={<Link to="/requests" className="text-xs font-semibold text-blue-600">All requests <ArrowRight className="inline h-3 w-3"/></Link>}/><DataTable columns={columns} data={purchaseRequests.slice(0, 6)} keyField="_id" loading={requestsLoading} error={requestsError} onRetry={() => loadPurchaseRequests()} emptyTitle="No purchase requests yet" emptyDescription="Create a request to see it here." onRowClick={(row) => setSelectedRequestId(row._id)}/></Card>
      <div className="space-y-6"><Card><CardHeader title="Vendors" subtitle="Saved suppliers" action={<Link to="/vendors" className="text-xs text-blue-600">View all</Link>}/><div className="divide-y p-4">{vendors.length ? vendors.slice(0, 5).map((vendor) => <div key={vendor._id || vendor.id} className="py-2 text-sm"><div className="font-medium">{vendor.companyName || vendor.name}</div><div className="text-xs text-slate-500">{vendor.category || 'Category not set'} · {vendor.status || 'Status not set'}</div></div>) : <p className="py-3 text-sm text-slate-500">{vendorsLoading ? 'Loading vendors…' : vendorsError || 'No vendors saved yet.'}</p>}</div></Card>
      <Card><CardHeader title="Recent session activity" subtitle="Actions from this browser session"/><div className="divide-y px-4">{activityLogs.length ? activityLogs.slice(0, 4).map((log) => <div key={log.id} className="py-3"><p className="text-xs font-semibold">{log.action}</p><p className="mt-1 text-xs text-slate-500">{log.timestamp}</p></div>) : <p className="py-4 text-sm text-slate-500">No activity recorded in this session.</p>}</div></Card></div>
    </div>
    <RequestDetailModal requestId={selectedRequestId} isOpen={Boolean(selectedRequestId)} onClose={() => setSelectedRequestId(null)}/>
  </div>;
}
