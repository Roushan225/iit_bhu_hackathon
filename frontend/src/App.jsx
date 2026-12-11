import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { Toaster } from 'sonner';
import { ProcurementProvider } from './context/ProcurementContext';
import MainLayout from './layouts/MainLayout';
import CreateRequestPage from './pages/CreateRequestPage';
import { LoadingSkeleton } from './components/common/StateFeedback';

const AIEvaluatesPage = lazy(() => import('./pages/AIEvaluatesPage'));
const ReviewApprovePage = lazy(() => import('./pages/ReviewApprovePage'));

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

function RedirectPreservingSearch({ to }) {
  const location = useLocation();
  return <Navigate to={`${to}${location.search || ''}`} replace />;
}

export default function App() {
  return (
    <ProcurementProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteLoader />}>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<CreateRequestPage />} />
              <Route path="/evaluate" element={<AIEvaluatesPage />} />
              <Route path="/review" element={<ReviewApprovePage />} />

              {/* Clean redirects for legacy deep links */}
              <Route path="/requests" element={<Navigate to="/" replace />} />
              <Route path="/requests/new" element={<Navigate to="/" replace />} />
              <Route path="/ai-workspace" element={<RedirectPreservingSearch to="/evaluate" />} />
              <Route path="/approvals" element={<RedirectPreservingSearch to="/review" />} />
              <Route path="/purchase-orders" element={<RedirectPreservingSearch to="/review" />} />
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
