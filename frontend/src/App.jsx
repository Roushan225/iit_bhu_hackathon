import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { Toaster } from 'sonner';
import { ProcurementProvider } from './context/ProcurementContext';
import MainLayout from './layouts/MainLayout';
import Dashboard from './pages/Dashboard';
import { LoadingSkeleton } from './components/common/StateFeedback';

const PurchaseRequests = lazy(() => import('./pages/PurchaseRequests'));
const NewPurchaseRequest = lazy(() => import('./pages/NewPurchaseRequest'));
const Vendors = lazy(() => import('./pages/Vendors'));
const Inventory = lazy(() => import('./pages/Inventory'));
const Finance = lazy(() => import('./pages/Finance'));
const Compliance = lazy(() => import('./pages/Compliance'));
const Approvals = lazy(() => import('./pages/Approvals'));
const ActivityLogs = lazy(() => import('./pages/ActivityLogs'));
const AIWorkspace = lazy(() => import('./pages/AIWorkspace'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Quotations = lazy(() => import('./pages/Quotations'));
const PurchaseOrders = lazy(() => import('./pages/PurchaseOrders'));
const DataImports = lazy(() => import('./pages/DataImports'));
const Observability = lazy(() => import('./pages/Observability'));

function RouteLoader({ label = 'Loading ProcurePilot view…' }) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14]">
      <div className="border-b border-white/[0.07] px-6 py-4">
        <p role="status" className="font-mono text-xs text-[#2DD4BF]">
          {label}
        </p>
      </div>
      <LoadingSkeleton rows={5} />
    </div>
  );
}

export default function App() {
  return (
    <ProcurementProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteLoader />}>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/requests" element={<PurchaseRequests />} />
              <Route path="/requests/new" element={<NewPurchaseRequest />} />
              <Route path="/vendors" element={<Vendors />} />
              <Route path="/quotations" element={<Quotations />} />
              <Route path="/inventory" element={<Inventory />} />
              <Route path="/data-imports" element={<DataImports />} />
              <Route path="/finance" element={<Finance />} />
              <Route path="/compliance" element={<Compliance />} />
              <Route path="/ai-workspace" element={<AIWorkspace />} />
              <Route path="/purchase-orders" element={<PurchaseOrders />} />
              <Route path="/approvals" element={<Approvals />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/agent-runs" element={<Navigate to="/analytics" replace />} />
              <Route path="/observability" element={<Observability />} />
              <Route path="/activity-logs" element={<ActivityLogs />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
      <Toaster
        theme="dark"
        position="bottom-right"
        richColors
        toastOptions={{
          style: {
            background: '#0D0F14',
            border: '1px solid rgba(255,255,255,0.1)',
            color: '#E2E8F0',
          },
        }}
      />
    </ProcurementProvider>
  );
}
