import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Bot, CheckSquare, LayoutGrid, Package, Plus } from 'lucide-react';

const APPROVAL_SEEN_KEY = 'procurepilot.mobileApprovalsSeen';

const LEFT_TABS = [
  { id: 'overview', label: 'Overview', to: '/', icon: LayoutGrid, end: true },
  { id: 'workspace', label: 'Agents', to: '/ai-workspace', icon: Bot },
];

const RIGHT_TABS = [
  { id: 'approvals', label: 'Approvals', to: '/approvals', icon: CheckSquare, hasDot: true },
  { id: 'inventory', label: 'Stock', to: '/inventory', icon: Package },
];

export default function MobileBottomNav() {
  const location = useLocation();
  const [approvalsDotVisible, setApprovalsDotVisible] = useState(() => {
    try {
      return window.sessionStorage.getItem(APPROVAL_SEEN_KEY) !== '1';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (location.pathname.startsWith('/approvals') && approvalsDotVisible) {
      setApprovalsDotVisible(false);
      try {
        window.sessionStorage.setItem(APPROVAL_SEEN_KEY, '1');
      } catch {
        // ignore storage errors
      }
    }
  }, [location.pathname, approvalsDotVisible]);

  const isCreateActive = location.pathname.startsWith('/requests/new');

  const renderTab = (tab) => {
    const Icon = tab.icon;
    const showRedDot = Boolean(tab.hasDot && approvalsDotVisible);

    return (
      <NavLink
        key={tab.id}
        to={tab.to}
        end={Boolean(tab.end)}
        onClick={() => {
          if (tab.hasDot) {
            setApprovalsDotVisible(false);
            try {
              window.sessionStorage.setItem(APPROVAL_SEEN_KEY, '1');
            } catch {
              // ignore storage errors
            }
          }
        }}
        className={({ isActive }) =>
          `group relative flex min-h-[44px] min-w-[44px] flex-1 flex-col items-center justify-center gap-0.5 px-1 pt-1.5 pb-1 transition-colors duration-150 ${
            isActive ? 'text-neutral-900' : 'text-neutral-400 hover:text-neutral-600'
          }`
        }
      >
        {({ isActive }) => (
          <>
            <span className="relative inline-flex items-center justify-center">
              <Icon
                className={`h-[19px] w-[19px] transition-transform duration-150 group-active:scale-95 ${
                  isActive ? 'stroke-[2.2]' : 'stroke-[1.75]'
                }`}
                aria-hidden="true"
              />
              {showRedDot && (
                <span
                  className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white"
                  aria-label="New notifications"
                />
              )}
            </span>
            <span
              className={`text-[10px] leading-tight tracking-tight ${
                isActive ? 'font-semibold text-neutral-900' : 'font-medium'
              }`}
            >
              {tab.label}
            </span>
            <span
              className={`mt-0.5 h-1 w-1 rounded-full transition-all duration-150 ${
                isActive ? 'scale-100 bg-neutral-900 opacity-100' : 'scale-0 bg-transparent opacity-0'
              }`}
              aria-hidden="true"
            />
          </>
        )}
      </NavLink>
    );
  };

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200/90 bg-white/95 backdrop-blur-md shadow-[0_-8px_28px_rgba(15,23,42,0.07)] md:hidden"
    >
      <div className="mx-auto flex max-w-md items-end justify-around px-2 pt-1">
        {LEFT_TABS.map(renderTab)}

        {/* Center raised circular dark button */}
        <div className="flex flex-1 flex-col items-center justify-end pb-1">
          <NavLink
            to="/requests/new"
            aria-label="New Request"
            className={`flex h-12 w-12 -translate-y-3 items-center justify-center rounded-full bg-neutral-900 text-white shadow-[0_8px_20px_rgba(23,23,23,0.32)] ring-4 ring-white transition-transform duration-150 hover:scale-105 active:scale-95 motion-reduce:hover:scale-100 motion-reduce:active:scale-100 ${
              isCreateActive ? 'ring-neutral-200' : ''
            }`}
          >
            <Plus className="h-5 w-5 stroke-[2.4]" aria-hidden="true" />
          </NavLink>
          <span
            className={`-mt-2 h-1 w-1 rounded-full transition-all duration-150 ${
              isCreateActive ? 'scale-100 bg-neutral-900 opacity-100' : 'scale-0 opacity-0'
            }`}
            aria-hidden="true"
          />
        </div>

        {RIGHT_TABS.map(renderTab)}
      </div>

      {/* Safe-area strip below tabs */}
      <div
        className="flex w-full items-center justify-center pb-[max(0.45rem,env(safe-area-inset-bottom,0px))] pt-1"
        aria-hidden="true"
      >
        <span className="h-1 w-24 rounded-full bg-neutral-200" />
      </div>
    </nav>
  );
}
