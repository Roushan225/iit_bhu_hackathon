import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ClipboardCheck, Menu, Search } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import { NAV_ITEMS } from './Sidebar';

const EXTRA_TITLES = {
  '/requests': 'Purchase Requests',
  '/quotations': 'Quotations',
  '/finance': 'Finance',
  '/compliance': 'Compliance',
  '/analytics': 'Analytics',
  '/activity-logs': 'Activity Logs',
};

export default function TopNav({ onOpenMobileMenu }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { vendors, purchaseRequests, inventory } = useProcurement();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const searchInputRef = useRef(null);

  const currentPageLabel =
    EXTRA_TITLES[location.pathname] ||
    NAV_ITEMS.find((item) => (item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)))
      ?.label ||
    'ProcurePilot';

  useEffect(() => {
    const handleGlobalKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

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
          meta: `Request · ${req.requestId || req.id}`,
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
          meta: `Vendor · ${v.category}`,
          route: '/vendors',
        });
      }
    });
    inventory.forEach((item) => {
      if ((item.productName || '').toLowerCase().includes(q) || (item.sku || '').toLowerCase().includes(q)) {
        results.push({
          id: item.sku,
          title: item.productName,
          meta: `Inventory · ${item.sku}`,
          route: '/inventory',
        });
      }
    });
    return results.slice(0, 6);
  }, [searchQuery, purchaseRequests, vendors, inventory]);

  const showDropdown = searchFocused && searchQuery.trim().length > 0;

  const selectResult = (res) => {
    navigate(res.route);
    setSearchQuery('');
    setActiveIndex(-1);
    searchInputRef.current?.blur();
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Escape') {
      setSearchFocused(false);
      searchInputRef.current?.blur();
      return;
    }
    if (!showDropdown || searchResults.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % searchResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? searchResults.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && searchResults[activeIndex]) {
      e.preventDefault();
      selectResult(searchResults[activeIndex]);
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#EEF0F7] bg-white/88 px-5 backdrop-blur-md sm:px-8">
      {/* Left: Mobile trigger + Page Title */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-xl p-2 text-slate-600 transition-colors hover:bg-[#F3F0FF] hover:text-[#1E1B4B] lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <h1 className="font-display truncate text-base font-bold text-[#1E1B4B]">
          {currentPageLabel}
        </h1>
      </div>

      {/* Right: Search + Approvals */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        <div className="relative hidden w-72 md:block lg:w-80">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setActiveIndex(-1);
            }}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search requests, vendors, stock…"
            aria-label="Global search"
            aria-expanded={showDropdown}
            className="w-full rounded-full border border-[#E4E6F1] bg-[#F8F7FC] py-2 pl-10 pr-12 text-xs text-[#1E1B4B] placeholder:text-slate-400 transition-all duration-150 focus:border-[#5B21B6] focus:bg-white focus:shadow-[0_4px_14px_rgba(91,33,182,0.08)] focus:outline-none"
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-[#E4E6F1] bg-white px-1.5 py-0.5 font-mono text-[9px] font-semibold text-slate-400">
            ⌘K
          </kbd>

          {showDropdown && (
            <div className="pp-modal-panel absolute left-0 right-0 top-full mt-2 overflow-hidden rounded-2xl border border-[#DDD6FE] bg-white shadow-[0_18px_44px_rgba(30,27,75,0.12)]">
              {searchResults.length === 0 ? (
                <div className="px-4 py-3.5 text-xs text-slate-500">
                  No matches for &ldquo;{searchQuery}&rdquo;
                </div>
              ) : (
                <ul className="divide-y divide-[#F1F0F8]" role="listbox">
                  {searchResults.map((res, idx) => (
                    <li key={`${res.route}-${res.id}`} role="option" aria-selected={idx === activeIndex}>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => selectResult(res)}
                        className={`flex w-full flex-col items-start px-4 py-2.5 text-left transition-colors ${
                          idx === activeIndex ? 'bg-[#F3F0FF]' : 'hover:bg-[#F8F7FC]'
                        }`}
                      >
                        <span className="line-clamp-1 text-xs font-semibold text-[#1E1B4B]">{res.title}</span>
                        <span className="text-[11px] text-slate-500">{res.meta}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <Link
          to="/approvals"
          className="pp-pill-chip inline-flex items-center gap-2 rounded-xl border border-[#E4E6F1] bg-white px-3 py-2 text-xs font-semibold text-[#1E1B4B] shadow-2xs"
        >
          <ClipboardCheck className="h-4 w-4 text-[#5B21B6]" aria-hidden="true" />
          <span>Approvals</span>
        </Link>
      </div>
    </header>
  );
}
