import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from './context/AuthContext';
import { ProcurementProvider } from './context/ProcurementContext';
import ReviewerAuthModal from './components/auth/ReviewerAuthModal';
import MainLayout from './layouts/MainLayout';
import { PageSkeleton } from './components/common/StateFeedback';
import Dashboard from './pages/Dashboard';
import PurchaseRequests from './pages/PurchaseRequests';
import NewPurchaseRequest from './pages/NewPurchaseRequest';
import Vendors from './pages/Vendors';
import Quotations from './pages/Quotations';
import Inventory from './pages/Inventory';
import Finance from './pages/Finance';
import Compliance from './pages/Compliance';
import PurchaseOrders from './pages/PurchaseOrders';
import Approvals from './pages/Approvals';
import Analytics from './pages/Analytics';
import ActivityLogs from './pages/ActivityLogs';

const AIWorkspace = lazy(() => import('./pages/AIWorkspace'));
const LandingPage = lazy(() => import('./pages/LandingPage'));

// Always open on the landing page on initial visit or full page reload,
// while preserving normal in-app client navigation after Launch App.
if (typeof window !== 'undefined' && window.location.pathname !== '/') {
  window.history.replaceState(null, '', '/');
}

export default function App() {
  return (
    <AuthProvider>
      <ProcurementProvider>
        <ReviewerAuthModal />
        <Toaster
        richColors
        position="top-right"
        closeButton
        toastOptions={{
          className: 'font-sans rounded-2xl border border-[#DCE3DF] shadow-[0_14px_36px_rgba(21,34,29,0.12)]',
        }}
      />
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={
              <Suspense fallback={<div className="min-h-dvh bg-[#F8FAF9]" />}>
                <LandingPage />
              </Suspense>
            }
          />
          <Route element={<MainLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/requests" element={<PurchaseRequests />} />
            <Route path="/requests/new" element={<NewPurchaseRequest />} />
            <Route path="/vendors" element={<Vendors />} />
            <Route path="/quotations" element={<Quotations />} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/finance" element={<Finance />} />
            <Route path="/compliance" element={<Compliance />} />
            <Route
              path="/ai-workspace"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <AIWorkspace />
                </Suspense>
              }
            />
            <Route path="/purchase-orders" element={<PurchaseOrders />} />
            <Route path="/approvals" element={<Approvals />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/activity-logs" element={<ActivityLogs />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
      </ProcurementProvider>
    </AuthProvider>
  );
}
