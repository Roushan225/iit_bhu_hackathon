import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ClipboardCheck, Menu, Search } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import { NAV_ITEMS } from './Sidebar';

export default function TopNav({ onOpenMobileMenu }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { vendors, purchaseRequests, inventory } =
    useProcurement();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const EXTRA_TITLES = {
    '/requests': 'Purchase Requests',
    '/quotations': 'Quotations',
    '/finance': 'Finance',
    '/compliance': 'Compliance',
    '/analytics': 'Analytics',
    '/activity-logs': 'Activity Logs',
  };
  const currentPage =
    EXTRA_TITLES[location.pathname]
      ? { label: EXTRA_TITLES[location.pathname] }
      : NAV_ITEMS.find((item) =>
          item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
        );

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
          route: '/ai-workspace?request=' + encodeURIComponent(req.requestId),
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
    inventory.forEach((item) => {
      if ((item.productName || '').toLowerCase().includes(q) || item.sku.toLowerCase().includes(q)) {
        results.push({ id: item.sku, title: item.productName, meta: `Inventory • ${item.sku}`, route: '/inventory' });
      }
    });
    return results.slice(0, 6);
  }, [searchQuery, purchaseRequests, vendors, inventory]);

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
            placeholder="Search requests, vendors, stock…"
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
                        onClick={() => {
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

        <Link to="/approvals" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-teal-800">
          <ClipboardCheck size={16} /> Approvals
        </Link>
      </div>
    </header>
  );
}
