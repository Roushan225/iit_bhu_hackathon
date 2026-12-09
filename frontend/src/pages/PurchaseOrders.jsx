import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { fetchWorkflowHistory } from '../services/procurementApi';

export default function PurchaseOrders() {
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setWorkflows(await fetchWorkflowHistory()); }
    catch (err) { setError(err.message || 'Could not load purchase orders.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const orders = workflows.map(({ response, workflowId }) => ({
    order: response?.mock_purchase_order,
    request: response?.purchase_request_id,
    workflowId,
  })).filter(({ order }) => order);

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-[#13294B]">Purchase orders</h1><p className="mt-1 text-sm text-slate-500">Orders recorded after an approval decision.</p></div>
        <button onClick={load} type="button" className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"><RefreshCw className="h-4 w-4" /> Refresh</button>
      </header>
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {loading ? <p className="text-sm text-slate-500">Loading saved orders…</p> : orders.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center text-sm text-slate-500">No purchase orders have been created yet. Run a procurement evaluation and approve its recommendation to create one.</div>
      ) : <div className="overflow-x-auto rounded-xl border bg-white"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-3">Order</th><th className="p-3">Request</th><th className="p-3">Vendor</th><th className="p-3">Amount</th><th className="p-3">Status</th></tr></thead><tbody>{orders.map(({ order, request, workflowId }) => <tr key={order.order_id || workflowId} className="border-t"><td className="p-3 font-mono">{order.order_id}</td><td className="p-3">{request}</td><td className="p-3">{order.vendor_name}</td><td className="p-3">{order.amount} {order.currency}</td><td className="p-3">{order.status}</td></tr>)}</tbody></table></div>}
    </section>
  );
}
