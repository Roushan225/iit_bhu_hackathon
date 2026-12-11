import { Outlet, useLocation } from 'react-router-dom';
import TopNav from './TopNav';
import ErrorBoundary from '../components/common/ErrorBoundary';

export default function MainLayout() {
  const location = useLocation();

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#06070A] text-slate-300">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-[#2DD4BF] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-[#06070A]"
      >
        Skip to main content
      </a>

      <TopNav />

      <main id="main-content" className="min-w-0 flex-1 px-3.5 py-5 sm:px-6 sm:py-7">
        <div key={location.pathname} className="animate-route-enter mx-auto max-w-[1440px] space-y-6">
          <ErrorBoundary key={location.pathname}>
            <Outlet />
          </ErrorBoundary>
        </div>
      </main>
    </div>
  );
}
