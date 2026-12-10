import { lazy, Suspense, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { RefreshCw, Terminal } from 'lucide-react';
import Sidebar from './Sidebar';
import TopNav from './TopNav';
import ErrorBoundary from '../components/common/ErrorBoundary';
import { useProcurement } from '../context/ProcurementContext';

const AICommandDrawer = lazy(() => import('../components/ai-workspace/AICommandDrawer'));

export default function MainLayout() {
  const [collapsed, setCollapsed] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const {
    purchaseRequests,
    requestsLoading,
    requestsError,
    requestsErrorStatus,
    vendors,
    vendorsError,
    inventoryError,
    quotationsError,
    workflows,
    workflowsLoading,
    workflowsError,
    refreshAll,
  } = useProcurement();

  const showDrawer = drawerOpen && location.pathname !== '/ai-workspace';
  const hasErrors = Boolean(
    requestsError || vendorsError || inventoryError || quotationsError || workflowsError
  );
  const prSummary = requestsError
    ? `PRs: Error${requestsErrorStatus ? ` (${requestsErrorStatus})` : ''}`
    : requestsLoading
    ? 'PRs: Loading…'
    : `${purchaseRequests.length} PRs`;
  const vendorSummary = vendorsError ? 'Vendors: Unavailable' : `${vendors.length} Vendors`;

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#06070A] text-slate-300">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-[#2DD4BF] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-[#06070A]"
      >
        Skip to main content
      </a>
      <div className="flex flex-1 min-w-0">
        <Sidebar
          collapsed={collapsed}
          setCollapsed={setCollapsed}
          mobileOpen={mobileOpen}
          setMobileOpen={setMobileOpen}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopNav
            onOpenMobileMenu={() => setMobileOpen(true)}
            drawerOpen={drawerOpen}
            onToggleDrawer={() => setDrawerOpen((prev) => !prev)}
          />

          <div className="flex flex-1 min-w-0">
            <main id="main-content" className="min-w-0 flex-1 px-3.5 py-4 sm:px-7 sm:py-6">
              <div key={location.pathname} className="animate-route-enter mx-auto max-w-[1440px] space-y-6">
                <ErrorBoundary key={location.pathname}>
                  <Outlet />
                </ErrorBoundary>
              </div>
            </main>

            {showDrawer && (
              <Suspense fallback={null}>
                <AICommandDrawer open={showDrawer} onClose={() => setDrawerOpen(false)} />
              </Suspense>
            )}
          </div>
        </div>
      </div>

      {/* Slim Bottom Terminal & Diagnostics Status Bar */}
      <footer className="sticky bottom-0 z-20 flex h-7 shrink-0 items-center justify-between border-t border-white/[0.08] bg-[#06070A]/95 px-4 font-mono text-[10px] text-slate-400 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <Link
            to="/observability"
            className="inline-flex items-center gap-1.5 font-semibold tracking-wider text-slate-400 transition hover:text-[#2DD4BF]"
          >
            <Terminal className="h-3 w-3 text-[#2DD4BF]" />
            <span>TERMINAL &amp; DIAGNOSTICS</span>
          </Link>
          <Link to="/activity-logs" className="hidden text-slate-400 transition hover:text-white sm:inline">
            Audit Stream ({workflowsError ? 'Unavailable' : workflowsLoading ? 'Loading…' : `${workflows.length} runs`})
          </Link>
        </div>

        <div className="flex items-center gap-2.5">
          {hasErrors && (
            <button
              type="button"
              onClick={() => refreshAll()}
              className="inline-flex items-center gap-1 text-amber-300 transition hover:text-white"
              title="Retry failed API endpoints"
            >
              <RefreshCw className="h-2.5 w-2.5" />
              <span>Retry API</span>
            </button>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                hasErrors ? 'bg-amber-400' : 'bg-[#2DD4BF]'
              }`}
            />
            <span className={hasErrors ? 'text-amber-300' : 'text-slate-400'}>
              {requestsErrorStatus === 500 ? 'HTTP 500 (/api/requests)' : hasErrors ? 'Degraded' : 'Connected'}
            </span>
          </span>
          <span aria-hidden="true" className="hidden text-slate-400 sm:inline">·</span>
          <span className="hidden text-slate-400 sm:inline">
            {prSummary} · {vendorSummary} · {hasErrors ? 'Check Diagnostics' : 'API Connected'}
          </span>
        </div>
      </footer>
    </div>
  );
}
