import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  KeyRound,
  RefreshCw,
  Server,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import { API_BASE_URL } from '../services/apiClient';
import { getRagAccessToken } from '../services/ragApi';
import Badge from '../components/common/Badge';
import { Card, CardHeader, StatCard } from '../components/common/Card';

const HEALTH_ORIGIN = API_BASE_URL.startsWith('http') ? API_BASE_URL.replace(/\/api\/?$/, '') : '';

const HEALTH_ENDPOINTS = [
  { key: 'api', label: 'FastAPI Core', path: '/health', url: `${HEALTH_ORIGIN}/health`, icon: Server },
  { key: 'db', label: 'Postgres Database', path: '/health/db', url: `${HEALTH_ORIGIN}/health/db`, icon: Database },
  { key: 'vector', label: 'pgvector Extension', path: '/health/vector', url: `${HEALTH_ORIGIN}/health/vector`, icon: Cpu },
];

const PROBE_BADGE_VARIANT = {
  healthy: 'teal',
  degraded: 'amber',
  offline: 'rose',
  unauthorized: 'rose',
  unconfigured: 'slate',
};

export default function Observability() {
  const {
    workflows,
    workflowsLoading,
    workflowsError,
    loadWorkflows,
    purchaseRequests,
    requestsError,
    loadPurchaseRequests,
    vendors,
    vendorsError,
    loadVendors,
    inventory,
    inventoryError,
    loadInventory,
    quotations,
    quotationsError,
    loadQuotations,
    refreshAll,
  } = useProcurement();

  const [health, setHealth] = useState({});
  const [ragHealth, setRagHealth] = useState(null);
  const [checking, setChecking] = useState(false);

  const trackedCount =
    (requestsError ? 0 : purchaseRequests.length) +
    (vendorsError ? 0 : vendors.length) +
    (inventoryError ? 0 : inventory.length) +
    (quotationsError ? 0 : quotations.length);

  const apiEndpoints = [
    { key: 'requests', label: 'Purchase Requests', path: '/api/requests', count: purchaseRequests.length, error: requestsError, retry: loadPurchaseRequests },
    { key: 'vendors', label: 'Vendors Directory', path: '/api/vendors', count: vendors.length, error: vendorsError, retry: loadVendors },
    { key: 'inventory', label: 'Inventory Items', path: '/api/inventory', count: inventory.length, error: inventoryError, retry: loadInventory },
    { key: 'quotes', label: 'Supplier Quotes', path: '/api/quotes', count: quotations.length, error: quotationsError, retry: loadQuotations },
    { key: 'workflows', label: 'Workflow Runs', path: '/api/agents/procurement/workflows', count: workflows.length, error: workflowsError, retry: loadWorkflows },
  ];

  const failedEndpoints = apiEndpoints.filter((ep) => Boolean(ep.error));

  const checkHealth = useCallback(async () => {
    setChecking(true);
    const next = {};
    await Promise.all(
      HEALTH_ENDPOINTS.map(async (ep) => {
        const started = performance.now();
        try {
          const res = await fetch(ep.url, { signal: AbortSignal.timeout(8000) });
          const latencyMs = Math.round(performance.now() - started);
          const contentType = res.headers.get('content-type') || '';
          const body = contentType.includes('application/json') ? await res.json() : null;
          if (res.ok && body?.status === 'ok') {
            next[ep.key] = { status: 'healthy', latencyMs, detail: body.vector_search ? 'pgvector enabled' : 'Connected' };
          } else {
            next[ep.key] = {
              status: 'degraded',
              latencyMs,
              detail: body?.detail || `HTTP ${res.status} (backend degraded or non-JSON)`,
            };
          }
        } catch (err) {
          next[ep.key] = {
            status: 'offline',
            latencyMs: Math.round(performance.now() - started),
            detail: err.message || 'Backend unreachable',
          };
        }
      })
    );
    setHealth(next);

    const token = getRagAccessToken();
    if (!token) {
      setRagHealth({
        status: 'unconfigured',
        latencyMs: null,
        detail: 'Session RAG access key not configured in Settings',
      });
    } else {
      const started = performance.now();
      try {
        const res = await fetch(`${API_BASE_URL}/rag/health`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(8000),
        });
        const latencyMs = Math.round(performance.now() - started);
        const contentType = res.headers.get('content-type') || '';
        const body = contentType.includes('application/json') ? await res.json() : null;
        if (res.status === 401 || res.status === 403) {
          setRagHealth({
            status: 'unauthorized',
            latencyMs,
            detail: body?.detail || `Unauthorized (HTTP ${res.status})`,
          });
        } else if (res.ok && body?.status === 'ready') {
          setRagHealth({
            status: 'healthy',
            latencyMs,
            detail: 'Upload parsers, embeddings, and pgvector schema ready',
          });
        } else if (res.ok && body) {
          const degradedParts = [
            !body.upload_dependencies?.available && 'upload parsers',
            !body.embedding_provider?.available && 'embeddings',
            (!body.vector_database?.available || !body.vector_extension_available || !body.schema_ready) && 'vector DB',
          ].filter(Boolean);
          setRagHealth({
            status: 'degraded',
            latencyMs,
            detail: degradedParts.length ? `Degraded: ${degradedParts.join(', ')}` : 'RAG pipeline degraded',
          });
        } else {
          setRagHealth({
            status: res.status === 503 ? 'degraded' : 'offline',
            latencyMs,
            detail: body?.detail || `HTTP ${res.status}`,
          });
        }
      } catch (err) {
        setRagHealth({
          status: 'offline',
          latencyMs: Math.round(performance.now() - started),
          detail: err.message || 'RAG health endpoint unreachable',
        });
      }
    }

    setChecking(false);
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const warningRuns = workflows.filter((wf) => {
    const resp = wf.response || {};
    return (
      (resp.agent_errors && resp.agent_errors.length > 0) ||
      (resp.warnings && resp.warnings.length > 0) ||
      wf.status === 'specialist_failure'
    );
  });

  const healthyCount = Object.values(health).filter((h) => h.status === 'healthy').length;

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="micro-label mb-1.5 flex items-center gap-2 text-[#2DD4BF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2DD4BF]" />
            SYSTEM DIAGNOSTICS
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">System &amp; AI Observability</h1>
          <p className="mt-1 text-sm text-slate-400">
            Live backend health probes, authenticated RAG readiness, and API endpoint diagnostics.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            checkHealth();
            refreshAll();
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.09] bg-[#0D0F14] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#2DD4BF]/40 hover:text-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#2DD4BF] ${checking || workflowsLoading ? 'animate-spin' : ''}`} />
          Run Diagnostics
        </button>
      </header>

      {/* Top KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Core Probes"
          value={`${healthyCount} / ${HEALTH_ENDPOINTS.length}`}
          subtitle={healthyCount === HEALTH_ENDPOINTS.length ? 'Core endpoints responsive' : 'Check service connection'}
          icon={Activity}
          accent={healthyCount === HEALTH_ENDPOINTS.length ? 'teal' : 'amber'}
        />
        <StatCard
          title="Evaluated Workflows"
          value={workflowsError ? 'Unavailable' : workflows.length}
          subtitle={workflowsError ? 'Workflow endpoint error' : 'Persisted orchestrator runs'}
          icon={Cpu}
          accent="violet"
        />
        <StatCard
          title="Runs With Warnings"
          value={workflowsError ? 'Unavailable' : warningRuns.length}
          subtitle="Agent errors or advisories"
          icon={AlertTriangle}
          accent={warningRuns.length > 0 ? 'amber' : 'teal'}
        />
        <StatCard
          title="Tracked Records"
          value={failedEndpoints.length === apiEndpoints.length ? 'Unavailable' : `${trackedCount}${failedEndpoints.length > 0 ? ' (partial)' : ''}`}
          subtitle={failedEndpoints.length > 0 ? `${failedEndpoints.length} endpoint(s) failing` : 'PRs, vendors, SKUs, quotes'}
          icon={Eye}
          accent={failedEndpoints.length > 0 ? 'amber' : 'sky'}
        />
      </div>

      {/* Health Probe Cards (Core + Authenticated RAG) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {HEALTH_ENDPOINTS.map((ep) => {
          const Icon = ep.icon;
          const probe = health[ep.key];
          const isHealthy = probe?.status === 'healthy';

          return (
            <Card key={ep.key} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                      isHealthy
                        ? 'border-[#2DD4BF]/30 bg-[#2DD4BF]/10 text-[#2DD4BF]'
                        : 'border-amber-400/30 bg-amber-400/10 text-amber-400'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">{ep.label}</h2>
                    <p className="font-mono text-[11px] text-slate-400">{ep.path}</p>
                  </div>
                </div>
                <Badge variant={PROBE_BADGE_VARIANT[probe?.status] || 'amber'} dot>
                  {probe ? probe.status : 'Checking'}
                </Badge>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3 text-xs">
                <span className="truncate text-slate-400" title={probe?.detail}>{probe?.detail || 'Probing endpoint…'}</span>
                {probe?.latencyMs != null && (
                  <span className="shrink-0 font-mono font-semibold text-[#2DD4BF]">{probe.latencyMs} ms</span>
                )}
              </div>
            </Card>
          );
        })}

        {/* Authenticated RAG Health Probe */}
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                  ragHealth?.status === 'healthy'
                    ? 'border-[#2DD4BF]/30 bg-[#2DD4BF]/10 text-[#2DD4BF]'
                    : ragHealth?.status === 'unconfigured'
                    ? 'border-white/[0.1] bg-white/[0.04] text-slate-300'
                    : 'border-amber-400/30 bg-amber-400/10 text-amber-400'
                }`}
              >
                {ragHealth?.status === 'unconfigured' ? <KeyRound className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">RAG Pipeline</h2>
                <p className="font-mono text-[11px] text-slate-400">/api/rag/health</p>
              </div>
            </div>
            <Badge variant={PROBE_BADGE_VARIANT[ragHealth?.status] || 'slate'} dot>
              {ragHealth ? ragHealth.status : 'Checking'}
            </Badge>
          </div>
          <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.08] pt-3 text-xs">
            <span className="truncate text-slate-400" title={ragHealth?.detail}>
              {ragHealth?.detail || 'Checking session RAG configuration…'}
            </span>
            {ragHealth?.latencyMs != null && (
              <span className="shrink-0 font-mono font-semibold text-[#2DD4BF]">{ragHealth.latencyMs} ms</span>
            )}
          </div>
        </Card>
      </div>

      {/* Domain API Endpoints Status */}
      <Card>
        <CardHeader
          title="Procurement API Endpoints"
          subtitle="Live status of all data and orchestrator endpoints consumed by this session"
        />
        <div className="divide-y divide-white/[0.05]">
          {apiEndpoints.map((ep) => (
            <div key={ep.key} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">{ep.label}</span>
                  <span className="font-mono text-[11px] text-slate-400">{ep.path}</span>
                </div>
                {ep.error && <p className="mt-1 text-rose-300">{ep.error}</p>}
              </div>

              <div className="flex items-center gap-2.5">
                {ep.error ? (
                  <>
                    <Badge variant="rose" dot>
                      Error
                    </Badge>
                    <button
                      type="button"
                      onClick={() => ep.retry()}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-[#06070A] px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Retry
                    </button>
                  </>
                ) : (
                  <Badge variant="teal" dot>
                    {ep.count} loaded
                  </Badge>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Agent Warnings & Errors Inspector */}
      <Card>
        <CardHeader
          title="Agent Warnings & Recovery Inspector"
          subtitle="Diagnostics surfaced by Vendor Scout, Inventory Sage, Finance Guard, and Compliance Sentinel"
        />
        {workflowsError ? (
          <div className="p-5 text-xs text-rose-300">
            Cannot inspect workflow warnings while <code className="font-mono">/api/agents/procurement/workflows</code> is unavailable.
          </div>
        ) : warningRuns.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <CheckCircle2 className="h-7 w-7 text-[#2DD4BF]" />
            <p className="mt-3 text-sm font-bold text-white">No specialist failures or warnings</p>
            <p className="mt-1 text-xs text-slate-400">
              All saved workflow evaluations completed without agent exceptions.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {warningRuns.map((wf) => {
              const resp = wf.response || {};
              const messages = [...new Set([...(resp.agent_errors || []), ...(resp.warnings || [])])];
              return (
                <div key={wf.workflowId} className="flex flex-col gap-2 p-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-amber-400" />
                      <span className="font-mono text-xs font-bold text-[#2DD4BF]">{wf.workflowId}</span>
                      <span className="text-xs text-slate-400">Request {wf.requestId}</span>
                    </div>
                    <ul className="list-disc space-y-1 pl-6 text-xs text-amber-200">
                      {messages.map((msg, i) => (
                        <li key={i}>{msg}</li>
                      ))}
                    </ul>
                  </div>
                  <Link
                    to={'/ai-workspace?request=' + encodeURIComponent(wf.requestId)}
                    className="shrink-0 text-xs font-semibold text-[#2DD4BF] hover:underline"
                  >
                    Open in AI Workspace →
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </section>
  );
}
