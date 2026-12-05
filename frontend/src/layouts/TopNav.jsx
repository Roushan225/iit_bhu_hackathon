import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ChevronDown, Menu, Search, Sparkles } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import { NAV_ITEMS } from './Sidebar';

export default function TopNav({ onOpenMobileMenu }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, notifications, markAllNotificationsRead, vendors, purchaseOrders, purchaseRequests, inventory } =
    useProcurement();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  const currentPage =
    location.pathname === '/requests'
      ? { label: 'Purchase Requests' }
      : NAV_ITEMS.find((item) =>
          item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
        );

  const unreadCount = notifications.filter((n) => n.unread).length;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const results = [];
    purchaseRequests.forEach((req) => {
      const reqId = (req.requestId || req.id || '').toLowerCase();
      const title = (req.title || req.itemName || '').toLowerCase();
      const itemName = (req.itemName || '').toLowerCase();
      if (reqId.includes(q) || title.includes(q) || itemName.includes(q)) {
        results.push({
          id: req._id || req.requestId || req.id,
          title: req.title || req.itemName,
          meta: `Request • ${req.requestId || req.id}`,
          route: '/requests',
        });
      }
    });
    vendors.forEach((v) => {
      const vName = (v.companyName || v.name || '').toLowerCase();
      const vCat = (v.category || '').toLowerCase();
      const vId = (v.vendorId || v.id || '').toLowerCase();
      if (vName.includes(q) || vCat.includes(q) || vId.includes(q)) {
        results.push({
          id: v._id || v.vendorId || v.id,
          title: v.companyName || v.name,
          meta: `Vendor • ${v.category}`,
          route: '/vendors',
        });
      }
    });
    purchaseOrders.forEach((po) => {
      if (po.id.toLowerCase().includes(q) || po.title.toLowerCase().includes(q)) {
        results.push({ id: po.id, title: `${po.id} — ${po.title}`, meta: `PO • ${po.status}`, route: '/purchase-orders' });
      }
    });
    inventory.forEach((item) => {
      if (item.name.toLowerCase().includes(q) || item.sku.toLowerCase().includes(q)) {
        results.push({ id: item.id, title: item.name, meta: `Inventory • ${item.sku}`, route: '/inventory' });
      }
    });
    return results.slice(0, 6);
  }, [searchQuery, purchaseRequests, vendors, purchaseOrders, inventory]);

  return (
    <header className="sticky top-0 z-30 flex h-[70px] items-center justify-between gap-4 border-b border-[#E2ECF7] bg-white/85 px-5 backdrop-blur-md sm:px-8">
      {/* Left: Mobile trigger + Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-xl p-2 text-slate-600 hover:bg-[#F2F7FD] lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2.5 min-w-0">
          <h1 className="font-display truncate text-base font-bold text-[#13294B]">
            {currentPage ? currentPage.label : 'ProcurePilot'}
          </h1>
          <span className="hidden items-center gap-1 rounded-full border border-[#BDECE4] bg-[#E6F8F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F766E] sm:inline-flex">
            <Sparkles className="h-3 w-3" />
            AI Assisted
          </span>
        </div>
      </div>

      {/* Right: Search + Notifications + Profile */}
      <div className="flex items-center gap-2.5 sm:gap-3.5">
        <div className="relative hidden md:block w-72 lg:w-84">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            placeholder="Search requests, vendors, POs..."
            className="w-full rounded-full border border-[#DCE7F5] bg-[#F5F9FF] py-2 pl-10 pr-4 text-xs text-[#13294B] placeholder:text-slate-400 transition focus:border-[#5B9BF3] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#5B9BF3]/12"
          />

          {searchFocused && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-2 overflow-hidden rounded-2xl border border-[#DCE7F5] bg-white shadow-[0_16px_40px_rgba(19,41,75,0.12)]">
              {searchResults.length === 0 ? (
                <div className="px-4 py-3 text-xs text-slate-500">No matches for "{searchQuery}"</div>
              ) : (
                <ul className="divide-y divide-[#F0F5FC]">
                  {searchResults.map((res) => (
                    <li key={`${res.route}-${res.id}`}>
                      <button
                        type="button"
                        onMouseDown={() => {
                          navigate(res.route);
                          setSearchQuery('');
                        }}
                        className="flex w-full flex-col items-start px-4 py-2.5 text-left transition hover:bg-[#F4F8FE]"
                      >
                        <span className="text-xs font-semibold text-[#13294B] line-clamp-1">{res.title}</span>
                        <span className="text-[11px] text-slate-500">{res.meta}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowNotifs((prev) => !prev);
              setShowProfile(false);
            }}
            className="relative flex h-9.5 w-9.5 items-center justify-center rounded-full border border-[#DCE7F5] bg-[#F7FAFF] text-slate-600 transition hover:bg-[#EBF4FF] hover:text-[#2563EB]"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute right-2 top-2 flex h-2 w-2 rounded-full bg-[#14B8A6] ring-2 ring-white" />
            )}
          </button>

          {showNotifs && (
            <div className="absolute right-0 mt-2.5 w-84 overflow-hidden rounded-2xl border border-[#DCE7F5] bg-white shadow-[0_20px_50px_rgba(19,41,75,0.12)]">
              <div className="flex items-center justify-between border-b border-[#EDF3FA] bg-[#F7FAFF] px-4 py-3">
                <span className="text-xs font-bold text-[#13294B]">Notifications ({unreadCount} unread)</span>
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:text-blue-700"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              </div>
              <div className="max-h-72 divide-y divide-[#F0F5FC] overflow-y-auto">
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      setShowNotifs(false);
                      navigate(n.route);
                    }}
                    className={`flex w-full flex-col gap-1 px-4 py-3 text-left transition hover:bg-[#F4F8FE] ${
                      n.unread ? 'bg-[#F0F7FF]/60' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#13294B]">{n.title}</span>
                      <span className="text-[10px] text-slate-400">{n.time}</span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2">{n.message}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User Profile */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowProfile((prev) => !prev);
              setShowNotifs(false);
            }}
            className="flex items-center gap-2.5 rounded-full border border-[#DCE7F5] bg-[#F7FAFF] py-1 pl-1.5 pr-3 transition hover:bg-[#EBF4FF]"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#3B82F6] to-[#14B8A6] text-[11px] font-bold text-white">
              {user.avatarInitials}
            </div>
            <div className="hidden text-left sm:block">
              <p className="text-xs font-semibold leading-none text-[#13294B]">{user.name}</p>
              <p className="mt-0.5 text-[10px] leading-none text-slate-500">{user.title}</p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {showProfile && (
            <div className="absolute right-0 mt-2.5 w-60 overflow-hidden rounded-2xl border border-[#DCE7F5] bg-white p-2 shadow-[0_20px_50px_rgba(19,41,75,0.12)]">
              <div className="border-b border-[#EDF3FA] px-3 py-2.5">
                <p className="text-xs font-bold text-[#13294B]">{user.name}</p>
                <p className="text-[11px] text-slate-500">{user.email}</p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-[#0D9488]">
                  {user.department}
                </p>
              </div>
              <div className="space-y-0.5 pt-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowProfile(false);
                    navigate('/approvals');
                  }}
                  className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-[#F2F7FD] hover:text-[#13294B]"
                >
                  Manager Approval Queue
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowProfile(false);
                    navigate('/activity-logs');
                  }}
                  className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-[#F2F7FD] hover:text-[#13294B]"
                >
                  Audit &amp; Activity Logs
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
