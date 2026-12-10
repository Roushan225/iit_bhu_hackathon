import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Command } from 'cmdk';
import {
  Activity,
  Bot,
  Box,
  CheckCircle,
  Cpu,
  DatabaseBackup,
  FileCheck,
  FilePlus2,
  FileText,
  LayoutDashboard,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Terminal,
  Users,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { useProcurement } from '../../context/ProcurementContext';
import { useDialogFocus } from '../../hooks/useDialogFocus';
import { getQuoteKey, getRequestKey, getVendorKey } from '../../utils/formatters';

const PAGE_COMMANDS = [
  { label: 'Dashboard Overview', keywords: 'home overview kpi mission control', to: '/', icon: LayoutDashboard },
  { label: 'AI Workspace (Orchestrator & RAG)', keywords: 'agents graph react flow evaluation copilot', to: '/ai-workspace', icon: Sparkles },
  { label: 'Purchase Requests', keywords: 'requisitions pr registry', to: '/requests', icon: ShoppingCart },
  { label: 'New Purchase Request', keywords: 'create submit intake form', to: '/requests/new', icon: FilePlus2 },
  { label: 'Vendors Directory', keywords: 'suppliers onboarding catalogue', to: '/vendors', icon: Users },
  { label: 'Quotations & Bid Comparison', keywords: 'quotes pdf bids', to: '/quotations', icon: FileText },
  { label: 'Inventory & Warehouse Stock', keywords: 'sku warehouse stock alerts', to: '/inventory', icon: Box },
  { label: 'Data Imports (CSV Pipeline)', keywords: 'csv upload dropzone mapping', to: '/data-imports', icon: DatabaseBackup },
  { label: 'Finance Guard', keywords: 'budget landed cost audit', to: '/finance', icon: Wallet },
  { label: 'Compliance Sentinel', keywords: 'policy guardrails soc2 iso', to: '/compliance', icon: ShieldCheck },
  { label: 'Purchase Orders', keywords: 'po print pdf sheet', to: '/purchase-orders', icon: FileCheck },
  { label: 'Human Approvals Queue', keywords: 'approve reject gate', to: '/approvals', icon: CheckCircle },
  { label: 'Agent Runs & Analytics', keywords: 'charts analytics runs', to: '/analytics', icon: Cpu },
  { label: 'System Observability & Diagnostics', keywords: 'health postgres pgvector fastapi', to: '/observability', icon: Activity },
  { label: 'Activity Logs', keywords: 'audit stream terminal', to: '/activity-logs', icon: Terminal },
];

export default function CommandPalette({ open, onOpenChange, onToggleDrawer }) {
  const navigate = useNavigate();
  const { purchaseRequests, vendors, inventory, quotations, workflows, refreshAll } = useProcurement();
  const [query, setQuery] = useState('');
  const dialogRef = useRef(null);

  const poRuns = useMemo(
    () => workflows.filter((wf) => wf.response?.mock_purchase_order),
    [workflows]
  );

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  useDialogFocus({
    isOpen: open,
    containerRef: dialogRef,
    onClose: () => onOpenChange(false),
  });

  if (!open) return null;

  const hasQuery = query.trim().length > 0;
  const visibleRequests = hasQuery ? purchaseRequests : purchaseRequests.slice(0, 8);
  const visibleVendors = hasQuery ? vendors : vendors.slice(0, 8);
  const visibleInventory = hasQuery ? inventory : inventory.slice(0, 8);
  const visibleQuotations = hasQuery ? quotations : quotations.slice(0, 8);
  const visiblePOs = hasQuery ? poRuns : poRuns.slice(0, 8);

  const go = (route) => {
    onOpenChange(false);
    navigate(route);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/80 px-4 pt-[12vh] backdrop-blur-sm"
      onClick={() => onOpenChange(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Palette"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0D0F14] shadow-[0_32px_90px_rgba(0,0,0,0.9)] focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="ProcurePilot Command Palette" loop className="flex flex-col">
          <div className="flex items-center gap-3 border-b border-white/[0.08] bg-[#090B0F] px-4 py-3">
            <Search className="h-4 w-4 shrink-0 text-[#2DD4BF]" />
            <Command.Input
              data-autofocus
              autoFocus
              value={query}
              onValueChange={setQuery}
              placeholder="Jump to page, request, vendor, SKU, PO, or action..."
              className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
            />
            <kbd className="rounded border border-white/[0.12] bg-[#06070A] px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-400">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-[420px] overflow-y-auto p-2 text-xs">
            <Command.Empty className="py-10 text-center text-xs text-slate-400">
              No matching pages, records, or actions found.
            </Command.Empty>

            <Command.Group heading="Quick Actions" className="cmdk-group">
              <Command.Item
                value="action new purchase request create intake"
                onSelect={() => go('/requests/new')}
                className="cmdk-item"
              >
                <FilePlus2 className="h-4 w-4 text-[#2DD4BF]" />
                <span className="flex-1 font-semibold text-white">Create New Purchase Request</span>
                <span className="font-mono text-[10px] text-slate-500">/requests/new</span>
              </Command.Item>
              <Command.Item
                value="action refresh sync all data reload backend"
                onSelect={() => {
                  onOpenChange(false);
                  toast.promise(refreshAll(), {
                    loading: 'Syncing records with backend...',
                    success: 'Procurement records refreshed.',
                    error: 'Some endpoints returned errors; check diagnostics.',
                  });
                }}
                className="cmdk-item"
              >
                <RefreshCw className="h-4 w-4 text-[#A78BFA]" />
                <span className="flex-1 font-semibold text-white">Sync All Backend Endpoints</span>
                <span className="font-mono text-[10px] text-slate-500">Refresh</span>
              </Command.Item>
              {onToggleDrawer && (
                <Command.Item
                  value="action toggle ai copilot assistant drawer"
                  onSelect={() => {
                    onOpenChange(false);
                    onToggleDrawer();
                  }}
                  className="cmdk-item"
                >
                  <Bot className="h-4 w-4 text-[#2DD4BF]" />
                  <span className="flex-1 font-semibold text-white">Toggle AI Copilot Drawer</span>
                  <span className="font-mono text-[10px] text-slate-500">Sidebar</span>
                </Command.Item>
              )}
            </Command.Group>

            <Command.Separator className="my-1.5 h-px bg-white/[0.06]" />

            <Command.Group heading="Navigation" className="cmdk-group">
              {PAGE_COMMANDS.map((item) => {
                const Icon = item.icon;
                return (
                  <Command.Item
                    key={item.to}
                    value={`${item.label} ${item.keywords}`}
                    onSelect={() => go(item.to)}
                    className="cmdk-item"
                  >
                    <Icon className="h-4 w-4 text-slate-400" />
                    <span className="flex-1 font-medium text-slate-200">{item.label}</span>
                    <span className="font-mono text-[10px] text-slate-500">{item.to}</span>
                  </Command.Item>
                );
              })}
            </Command.Group>

            {visibleRequests.length > 0 && (
              <>
                <Command.Separator className="my-1.5 h-px bg-white/[0.06]" />
                <Command.Group heading={`Purchase Requests (${purchaseRequests.length})`} className="cmdk-group">
                  {visibleRequests.map((req) => {
                    const reqKey = getRequestKey(req);
                    return (
                      <Command.Item
                        key={req._id || reqKey}
                        value={`pr ${req.requestId} ${req.title} ${req.itemName} ${req.department}`}
                        onSelect={() => go(`/requests?selected=${encodeURIComponent(reqKey)}`)}
                        className="cmdk-item"
                      >
                        <ShoppingCart className="h-4 w-4 text-[#2DD4BF]" />
                        <div className="min-w-0 flex-1">
                          <span className="font-medium text-white">{req.title || req.itemName}</span>
                          <span className="ml-2 font-mono text-[10px] text-slate-400">{req.requestId}</span>
                        </div>
                        <span className="font-mono text-[10px] text-[#A78BFA]">Inspect →</span>
                      </Command.Item>
                    );
                  })}
                </Command.Group>
              </>
            )}

            {visibleVendors.length > 0 && (
              <>
                <Command.Separator className="my-1.5 h-px bg-white/[0.06]" />
                <Command.Group heading={`Vendors (${vendors.length})`} className="cmdk-group">
                  {visibleVendors.map((v) => {
                    const vKey = getVendorKey(v);
                    return (
                      <Command.Item
                        key={v._id || vKey}
                        value={`vendor ${v.vendorId} ${v.companyName} ${v.category}`}
                        onSelect={() => go(`/vendors?selected=${encodeURIComponent(vKey)}`)}
                        className="cmdk-item"
                      >
                        <Users className="h-4 w-4 text-[#A78BFA]" />
                        <div className="min-w-0 flex-1">
                          <span className="font-medium text-white">{v.companyName}</span>
                          <span className="ml-2 text-[10px] text-slate-400">{v.category}</span>
                        </div>
                        <span className="font-mono text-[10px] text-slate-400">{v.vendorId}</span>
                      </Command.Item>
                    );
                  })}
                </Command.Group>
              </>
            )}

            {visibleInventory.length > 0 && (
              <>
                <Command.Separator className="my-1.5 h-px bg-white/[0.06]" />
                <Command.Group heading={`Inventory SKUs (${inventory.length})`} className="cmdk-group">
                  {visibleInventory.map((item) => (
                    <Command.Item
                      key={item.sku}
                      value={`inventory ${item.sku} ${item.productName} ${item.category}`}
                      onSelect={() => go(`/inventory?selected=${encodeURIComponent(item.sku)}`)}
                      className="cmdk-item"
                    >
                      <Box className="h-4 w-4 text-sky-400" />
                      <div className="min-w-0 flex-1">
                        <span className="font-medium text-white">{item.productName}</span>
                        <span className="ml-2 font-mono text-[10px] text-slate-400">{item.sku}</span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-400">{item.availableQuantity} units</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              </>
            )}

            {visibleQuotations.length > 0 && (
              <>
                <Command.Separator className="my-1.5 h-px bg-white/[0.06]" />
                <Command.Group heading={`Quotations (${quotations.length})`} className="cmdk-group">
                  {visibleQuotations.map((q) => {
                    const qKey = getQuoteKey(q);
                    return (
                      <Command.Item
                        key={qKey}
                        value={`quote ${q.id} ${q.vendorName} ${q.referenceNumber} ${q.requestId}`}
                        onSelect={() => go(`/quotations?selected=${encodeURIComponent(qKey)}`)}
                        className="cmdk-item"
                      >
                        <FileText className="h-4 w-4 text-amber-400" />
                        <div className="min-w-0 flex-1">
                          <span className="font-medium text-white">{q.vendorName}</span>
                          <span className="ml-2 font-mono text-[10px] text-slate-400">{q.referenceNumber}</span>
                        </div>
                        <span className="font-mono text-[10px] text-slate-400">{q.requestId}</span>
                      </Command.Item>
                    );
                  })}
                </Command.Group>
              </>
            )}

            {visiblePOs.length > 0 && (
              <>
                <Command.Separator className="my-1.5 h-px bg-white/[0.06]" />
                <Command.Group heading={`Purchase Orders (${poRuns.length})`} className="cmdk-group">
                  {visiblePOs.map((wf) => {
                    const po = wf.response.mock_purchase_order;
                    return (
                      <Command.Item
                        key={po.order_id}
                        value={`po ${po.order_id} ${po.vendor_name} ${wf.requestId}`}
                        onSelect={() => go(`/purchase-orders?selected=${encodeURIComponent(po.order_id)}`)}
                        className="cmdk-item"
                      >
                        <FileCheck className="h-4 w-4 text-[#2DD4BF]" />
                        <div className="min-w-0 flex-1">
                          <span className="font-mono font-semibold text-white">{po.order_id}</span>
                          <span className="ml-2 text-slate-400">{po.vendor_name}</span>
                        </div>
                        <span className="font-mono text-[10px] text-slate-400">{wf.requestId}</span>
                      </Command.Item>
                    );
                  })}
                </Command.Group>
              </>
            )}
          </Command.List>

          <div className="flex items-center justify-between border-t border-white/[0.07] bg-[#06070A] px-4 py-2 font-mono text-[10px] text-slate-400">
            <span>↑↓ Navigate · ↵ Open · ESC Close</span>
            <span>ProcurePilot Command Index</span>
          </div>
        </Command>
      </div>
    </div>
  );
}
