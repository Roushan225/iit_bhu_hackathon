import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ClipboardCheck, LogIn, LogOut, Menu, Search, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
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

export default function TopNav({ mobileMenuOpen = false, onOpenMobileMenu }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { reviewer, openAuthModal, signOut } = useAuth();
  const { vendors, purchaseRequests, inventory } = useProcurement();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const searchInputRef = useRef(null);

  const currentPageLabel =
    EXTRA_TITLES[location.pathname] ||
    NAV_ITEMS.find((item) => (item.to === '/dashboard' ? location.pathname === '/dashboard' : location.pathname.startsWith(item.to)))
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
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E5EAE7] bg-white/95 px-5 backdrop-blur-md sm:px-8">
      {/* Left: Mobile trigger + Console Breadcrumb Title */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#52635D] transition-colors hover:bg-[#EAF3EF] hover:text-[#175240] lg:hidden"
          aria-label="Open menu"
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-nav-drawer"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.11em] text-[#7D8C86]">
            ProcurePilot Console
          </p>
          <h1 className="font-display truncate text-[15px] font-bold text-[#16231E]">
            {currentPageLabel}
          </h1>
        </div>
      </div>

      {/* Right: Search + Live Pill + Approvals + Monogram */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        <div className="relative hidden w-64 md:block lg:w-76">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7D8C86]"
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
            className="w-full rounded-xl border border-[#DCE3DF] bg-[#F7F9F8] py-1.5 pl-9 pr-11 text-xs text-[#16231E] placeholder:text-[#7D8C86] transition-all duration-150 focus:border-[#175240] focus:bg-white focus:shadow-[0_4px_14px_rgba(23,82,64,0.08)] focus:outline-none"
          />
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-[#DCE3DF] bg-white px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#64756E]">
            ⌘K
          </kbd>

          {showDropdown && (
            <div className="pp-modal-panel absolute left-0 right-0 top-full mt-2 overflow-hidden rounded-2xl border border-[#CFE3DA] bg-white shadow-[0_18px_40px_rgba(21,34,29,0.12)]">
              {searchResults.length === 0 ? (
                <div className="px-4 py-3.5 text-xs text-[#5E6D67]">
                  No matches for &ldquo;{searchQuery}&rdquo;
                </div>
              ) : (
                <ul className="divide-y divide-[#EFF3F0]" role="listbox">
                  {searchResults.map((res, idx) => (
                    <li key={`${res.route}-${res.id}`} role="option" aria-selected={idx === activeIndex}>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => selectResult(res)}
                        className={`flex w-full flex-col items-start px-4 py-2.5 text-left transition-colors ${
                          idx === activeIndex ? 'bg-[#EAF3EF]' : 'hover:bg-[#F5F8F6]'
                        }`}
                      >
                        <span className="line-clamp-1 text-xs font-semibold text-[#16231E]">{res.title}</span>
                        <span className="text-[11px] text-[#5E6D67]">{res.meta}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <span className="hidden items-center gap-1.5 rounded-full border border-[#DCE3DF] bg-[#F7FAF8] px-3 py-1.5 text-[11px] font-semibold text-[#175240] sm:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-[#175240]" aria-hidden="true" />
          Live Agents
        </span>

        <Link
          to="/approvals"
          className="pp-pill-chip inline-flex items-center gap-1.5 rounded-xl border border-[#DCE3DF] bg-white px-3 py-1.5 text-xs font-semibold text-[#16231E] shadow-2xs"
        >
          <ClipboardCheck className="h-3.5 w-3.5 text-[#175240]" aria-hidden="true" />
          <span>Approvals</span>
        </Link>

        {reviewer ? (
          <div className="flex items-center gap-2">
            <span
              title={`${reviewer.full_name} (${reviewer.role})`}
              className="hidden items-center gap-1.5 rounded-xl border border-[#CEE2D8] bg-[#EAF3EF] px-2.5 py-1.5 text-xs font-semibold text-[#175240] sm:inline-flex"
            >
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="max-w-[120px] truncate">{reviewer.full_name}</span>
            </span>
            <button
              type="button"
              onClick={() => signOut()}
              title="Sign out"
              aria-label="Sign out"
              className="pp-pill-chip inline-flex items-center gap-1 rounded-xl border border-[#DCE3DF] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#52635D] shadow-2xs hover:text-[#BE123C]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Sign out</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => openAuthModal()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#175240] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#124133]"
          >
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign in</span>
          </button>
        )}
      </div>
    </header>
  );
}
