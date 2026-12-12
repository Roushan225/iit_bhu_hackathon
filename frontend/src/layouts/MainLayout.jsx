import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import MobileBottomNav from './MobileBottomNav';
import Sidebar from './Sidebar';
import TopNav from './TopNav';

const SIDEBAR_PIN_KEY = 'procurepilot.sidebarPinned';

export default function MainLayout() {
  const [pinned, setPinned] = useState(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_PIN_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_PIN_KEY, pinned ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [pinned]);

  return (
    <div className="flex min-h-screen bg-transparent text-[#16231E]">
      <Sidebar
        pinned={pinned}
        setPinned={setPinned}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav mobileMenuOpen={mobileOpen} onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="flex-1 px-4 pt-6 pb-28 sm:px-8 md:py-7 lg:px-10">
          <div key={location.pathname} className="pp-page-enter mx-auto max-w-6xl space-y-6">
            <Outlet />
          </div>
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}
