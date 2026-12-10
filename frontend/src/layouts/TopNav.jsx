import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Bot,
  CheckCircle2,
  KeyRound,
  Menu,
  Plus,
  Search,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { useProcurement } from '../context/ProcurementContext';
import { enrichInventoryItem } from '../services/inventoryService';
import { getRagAccessToken, saveRagAccessToken } from '../services/ragApi';
import Modal from '../components/common/Modal';

const CommandPalette = lazy(() => import('../components/common/CommandPalette'));

const SPECIALIST_MODES = [
  { id: 'orchestrator', label: 'Orchestrator', tag: '(Core)', dot: 'bg-[#2DD4BF]', route: '/ai-workspace' },
  { id: 'scout', label: 'Vendor Scout', tag: '(Sourcing)', dot: 'bg-sky-400', route: '/vendors' },
  { id: 'finance', label: 'Finance Guard', tag: '(Audit)', dot: 'bg-[#A78BFA]', route: '/finance' },
  { id: 'compliance', label: 'Sentinel', tag: '(Policy)', dot: 'bg-emerald-400', route: '/compliance' },
];

export default function TopNav({ onOpenMobileMenu, drawerOpen, onToggleDrawer }) {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    inventory,
    quotations,
    workflows,
    requestsError,
    requestsErrorStatus,
    vendorsError,
    workflowsError,
    readAlertIds,
    markNotificationRead,
    markAllNotificationsRead,
  } = useProcurement();

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ragToken, setRagToken] = useState(() => getRagAccessToken());
  const [tokenSaved, setTokenSaved] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const hasApiError = Boolean(requestsError || vendorsError || workflowsError);
  const statusLabel = requestsErrorStatus === 500
    ? 'PR API 500'
    : hasApiError
    ? 'API DEGRADED'
    : 'AGENTS READY';

  const liveAlerts = useMemo(() => {
    const items = [];
    const latestByReq = new Map();
    for (const run of workflows) {
      if (!latestByReq.has(run.requestId)) latestByReq.set(run.requestId, run);
    }
    Array.from(latestByReq.values())
      .filter((run) => run.status === 'awaiting_human_approval')
      .forEach((run) => {
        items.push({
          id: `apr-${run.workflowId}`,
          type: 'approval',
          title: `Approval required: ${run.requestId}`,
          detail: `Recommended: ${run.response?.recommended_vendor || 'Review agent findings'}`,
          route: '/approvals',
        });
      });

    inventory
      .map(enrichInventoryItem)
      .filter((it) => it.stockStatus !== 'In Stock')
      .slice(0, 3)
      .forEach((it) => {
        items.push({
          id: `inv-${it.sku}-${it.stockStatus}-${it.fulfillableQuantity}`,
          type: 'stock',
          title: `${it.stockStatus}: ${it.productName}`,
          detail: `${it.fulfillableQuantity} fulfillable (Min ${it.minimumStockLevel})`,
          route: '/inventory',
        });
      });

    quotations
      .filter((q) => q.status === 'Flagged')
      .slice(0, 2)
      .forEach((q) => {
        items.push({
          id: `qt-${q.id}-${q.status}`,
          type: 'quote',
          title: `Flagged quotation ${q.id}`,
          detail: `${q.vendorName} • ${q.requestId}`,
          route: '/quotations',
        });
      });

    return items;
  }, [workflows, inventory, quotations]);

  const unreadAlerts = useMemo(
    () => liveAlerts.filter((alert) => !readAlertIds.includes(alert.id)),
    [liveAlerts, readAlertIds]
  );
  const hasUnread = unreadAlerts.length > 0;

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#06070A]/90 px-4 backdrop-blur-md sm:px-6">
        {/* Left: Mobile Menu + Engine Status + Specialist Agent Switcher */}
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Engine Status Pill */}
          <Link
            to="/observability"
            title={requestsError || 'Inspect backend health probes'}
            className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold tracking-wider uppercase sm:inline-flex ${
              hasApiError
                ? 'border-amber-400/30 bg-amber-400/10 text-amber-300'
                : 'border-[#2DD4BF]/30 bg-[#2DD4BF]/10 text-[#2DD4BF]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full animate-pulse-soft ${
                hasApiError ? 'bg-amber-400' : 'bg-[#2DD4BF] status-glow-teal'
              }`}
            />
            {statusLabel}
          </Link>

          {/* Specialist Mode Selector Strip (desktop xl) */}
          <div className="hidden items-center gap-1 rounded-full border border-white/[0.08] bg-[#0D0F14] p-1 xl:flex">
            {SPECIALIST_MODES.map((mode) => {
              const isActive = location.pathname === mode.route;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => navigate(mode.route)}
                  title={`Open ${mode.label} workspace (${mode.route})`}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    isActive
                      ? 'border border-[#2DD4BF]/35 bg-[#2DD4BF]/10 text-white'
                      : 'border border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${mode.dot}`} />
                  <span>{mode.label}</span>
                  <span className="text-[10px] text-slate-500">{mode.tag}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center: Global Command Palette Trigger */}
        <div className="relative min-w-0 flex-1 max-w-md">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open command palette (Ctrl+K)"
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0D0F14] py-1.5 pl-3 pr-2.5 text-left text-xs text-slate-500 transition hover:border-[#2DD4BF]/40 hover:text-slate-300 focus-visible:outline-2 focus-visible:outline-[#2DD4BF]"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              <span className="truncate">Search requests, vendors, POs, or jump to page...</span>
            </span>
            <kbd className="hidden shrink-0 rounded border border-white/[0.1] bg-[#06070A] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-slate-400 sm:inline-block">
              Ctrl K
            </kbd>
          </button>
        </div>

        {/* Right: New Request CTA + AI Drawer Toggle + Notifications + Settings */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link
            to="/requests/new"
            id="cta-new-request"
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#06070A] transition hover:bg-slate-200 active:scale-95"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            <span className="hidden sm:inline">New Request</span>
          </Link>

          {/* AI Workspace Side Drawer Toggle (hidden when already on /ai-workspace) */}
          {location.pathname !== '/ai-workspace' && (
            <button
              type="button"
              onClick={onToggleDrawer}
              title={drawerOpen ? 'Hide AI Assistant Drawer' : 'Open AI Assistant Drawer'}
              aria-label="Toggle AI Command Drawer"
              aria-expanded={drawerOpen}
              className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
                drawerOpen
                  ? 'border-[#2DD4BF]/50 bg-[#2DD4BF]/15 text-[#2DD4BF] shadow-[0_0_14px_rgba(45,212,191,0.22)]'
                  : 'border-white/[0.1] bg-[#0D0F14] text-slate-300 hover:border-[#2DD4BF]/40 hover:text-[#2DD4BF]'
              }`}
            >
              <Bot className="h-4 w-4" />
            </button>
          )}

          {/* Notifications Bell */}
          <div className="relative">
            <button
              type="button"
              id="header-notifications"
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-[#0D0F14] text-slate-400 transition hover:border-white/20 hover:text-white"
              aria-label="Notifications"
            >
              <Bell className="h-3.5 w-3.5" />
              {hasUnread && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full border border-[#06070A] bg-rose-500" />
              )}
            </button>

            {notifOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                <div className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0D0F14] shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
                  <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                    <span className="micro-label text-white">
                      Action Center ({unreadAlerts.length > 0 ? `${unreadAlerts.length} unread` : `${liveAlerts.length}`})
                    </span>
                    {unreadAlerts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          markAllNotificationsRead(liveAlerts.map((a) => a.id));
                        }}
                        className="text-[11px] font-semibold text-[#2DD4BF] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 divide-y divide-white/[0.05] overflow-y-auto">
                    {liveAlerts.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-slate-400">
                        <CheckCircle2 className="mx-auto mb-2 h-5 w-5 text-[#2DD4BF]" />
                        All queues clear — no pending alerts.
                      </div>
                    ) : (
                      liveAlerts.map((alert) => {
                        const isRead = readAlertIds.includes(alert.id);
                        return (
                          <button
                            key={alert.id}
                            type="button"
                            onClick={() => {
                              markNotificationRead(alert.id);
                              setNotifOpen(false);
                              navigate(alert.route);
                            }}
                            className={`flex w-full items-start gap-2.5 px-4 py-3 text-left transition hover:bg-white/[0.04] ${
                              isRead ? 'opacity-65' : ''
                            }`}
                          >
                            <AlertTriangle
                              className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                                alert.type === 'approval'
                                  ? 'text-amber-400'
                                  : alert.type === 'quote'
                                  ? 'text-rose-400'
                                  : 'text-[#2DD4BF]'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="truncate text-xs font-semibold text-white">{alert.title}</p>
                                {!isRead && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#2DD4BF]" />}
                              </div>
                              <p className="mt-0.5 truncate text-[11px] text-slate-400">{alert.detail}</p>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Settings */}
          <button
            type="button"
            id="header-settings"
            onClick={() => {
              setTokenSaved(false);
              setSettingsOpen(true);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-[#0D0F14] text-slate-400 transition hover:border-white/20 hover:text-white"
            aria-label="Workspace settings"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Workspace Settings Modal */}
      <Modal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Workspace & RAG Access Settings"
        subtitle="Configure session credentials and inspect system endpoints"
        maxWidth="max-w-md"
      >
        <div className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="header-rag-token" className="flex items-center gap-2 text-xs font-semibold text-white">
              <KeyRound className="h-3.5 w-3.5 text-[#A78BFA]" />
              Document RAG API Access Key
            </label>
            <input
              id="header-rag-token"
              type="password"
              value={ragToken}
              onChange={(e) => {
                setRagToken(e.target.value);
                setTokenSaved(false);
              }}
              placeholder="Enter bearer token for /api/rag/*"
              className="w-full rounded-xl border border-white/[0.1] bg-[#06070A] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-[#2DD4BF]/60 focus:outline-none"
            />
            <p className="text-[11px] text-slate-400">
              Stored in browser sessionStorage and forwarded only to the backend RAG endpoints.
            </p>
            <div className="flex items-center justify-between pt-1">
              {tokenSaved ? <span className="text-xs font-semibold text-[#2DD4BF]">Saved to session</span> : <span />}
              <button
                type="button"
                onClick={() => {
                  saveRagAccessToken(ragToken);
                  setTokenSaved(true);
                  toast.success('RAG access key saved to browser session.');
                }}
                className="rounded-xl bg-[#2DD4BF] px-3.5 py-1.5 text-xs font-bold text-[#06070A] hover:bg-[#5EEAD4]"
              >
                Save Key
              </button>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#06070A] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <ShieldCheck className="h-4 w-4 text-[#2DD4BF]" />
              System Diagnostics
            </div>
            <p className="text-[11px] text-slate-400">
              Check live FastAPI, Postgres, and pgvector health alongside agent execution telemetry.
            </p>
            <Link
              to="/observability"
              onClick={() => setSettingsOpen(false)}
              className="inline-block pt-1 text-xs font-semibold text-[#2DD4BF] hover:underline"
            >
              Open Observability Console →
            </Link>
          </div>
        </div>
      </Modal>

      {paletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette
            open={paletteOpen}
            onOpenChange={setPaletteOpen}
            onToggleDrawer={location.pathname !== '/ai-workspace' ? onToggleDrawer : undefined}
          />
        </Suspense>
      )}
    </>
  );
}
