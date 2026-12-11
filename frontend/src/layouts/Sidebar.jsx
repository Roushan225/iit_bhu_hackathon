import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Bot,
  Building2,
  CheckSquare,
  FilePlus2,
  LayoutDashboard,
  Package,
  Pin,
  PinOff,
  ReceiptText,
  ShieldCheck,
  X,
} from 'lucide-react';

export const NAV_SECTIONS = [
  {
    title: 'Procurement Flow',
    items: [
      { label: 'Overview', to: '/', icon: LayoutDashboard },
      { label: 'New Request', to: '/requests/new', icon: FilePlus2 },
      { label: 'AI Workspace', to: '/ai-workspace', icon: Bot },
      { label: 'Approvals', to: '/approvals', icon: CheckSquare },
      { label: 'Purchase Orders', to: '/purchase-orders', icon: ReceiptText },
    ],
  },
  {
    title: 'Setup & Stock',
    items: [
      { label: 'Suppliers & CSV', to: '/vendors', icon: Building2 },
      { label: 'Inventory', to: '/inventory', icon: Package },
    ],
  },
];

export const NAV_ITEMS = NAV_SECTIONS.flatMap((section) => section.items);

export default function Sidebar({ pinned, setPinned, mobileOpen, setMobileOpen }) {
  const [hovered, setHovered] = useState(false);

  const renderNavContent = (expanded, isMobile = false) => (
    <div className="flex h-full flex-col bg-white text-slate-600 select-none overflow-hidden">
      {/* Brand Header */}
      <div className="flex h-[70px] shrink-0 items-center justify-between border-b border-[#EAF1FA] px-[18px]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#3B82F6] to-[#14B8A6] text-white shadow-[0_6px_18px_rgba(59,130,246,0.28)] transition-transform duration-300 ease-out motion-reduce:transition-none">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div
            className={`min-w-0 overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              expanded ? 'max-w-[140px] opacity-100 translate-x-0' : 'max-w-0 opacity-0 -translate-x-2'
            }`}
          >
            <p className="font-display truncate text-[15px] font-extrabold tracking-tight text-[#13294B]">
              ProcurePilot
            </p>
            <p className="truncate text-[10px] font-semibold uppercase tracking-widest text-[#3B82F6]">
              Autonomous Suite
            </p>
          </div>
        </div>

        {/* Mobile close */}
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-[#F2F7FD] hover:text-[#13294B]"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setPinned(!pinned)}
            className={`rounded-xl border border-[#E5EEF9] bg-[#F7FAFF] p-1.5 transition-all duration-200 hover:bg-[#EAF2FD] hover:text-[#13294B] motion-reduce:transition-none ${
              expanded ? 'opacity-100 scale-100' : 'pointer-events-none opacity-0 scale-90 w-0 p-0 border-0'
            } ${pinned ? 'text-[#2563EB] border-[#CFE2FA] bg-[#EBF4FF]' : 'text-slate-400'}`}
            title={pinned ? 'Unpin sidebar (auto-collapse)' : 'Pin sidebar open'}
            aria-label={pinned ? 'Unpin sidebar' : 'Pin sidebar open'}
            aria-pressed={pinned}
          >
            {pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-5 overflow-y-auto overflow-x-hidden px-3 py-5" aria-label="Primary navigation">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title} className="space-y-1">
            <div
              className={`overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                expanded ? 'max-h-7 opacity-100 pb-1.5' : 'max-h-0 opacity-0 pb-0'
              }`}
            >
              <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 whitespace-nowrap">
                {section.title}
              </p>
            </div>

            {section.items.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end
                  onClick={() => {
                    setMobileOpen(false);
                    if (!pinned) setHovered(false);
                  }}
                  title={!expanded ? item.label : undefined}
                  className={({ isActive }) =>
                    `group relative flex h-11 items-center rounded-xl px-3.5 text-[13px] font-medium transition-all duration-200 motion-reduce:transition-none ${
                      isActive
                        ? 'border border-[#CFE2FA] bg-gradient-to-r from-[#EBF4FF] to-[#E9F9F6] font-semibold text-[#13294B] shadow-[0_2px_10px_rgba(59,130,246,0.08)]'
                        : 'border border-transparent text-slate-600 hover:bg-[#F4F8FE] hover:text-[#13294B]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
                          isActive ? 'text-[#2563EB]' : 'text-slate-400 group-hover:text-[#3B82F6]'
                        }`}
                      >
                        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                      </span>
                      <span
                        className={`ml-3 whitespace-nowrap overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                          expanded ? 'max-w-[165px] opacity-100 translate-x-0' : 'max-w-0 opacity-0 -translate-x-2 ml-0'
                        }`}
                      >
                        {item.label}
                      </span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Bottom Agent Pill */}
      <div className="border-t border-[#EAF1FA] p-3.5">
        <div className="flex items-center rounded-2xl border border-[#DCE8F8] bg-gradient-to-br from-[#F2F7FF] to-[#ECFBF8] p-3 overflow-hidden">
          <span className="relative flex h-6 w-6 shrink-0 items-center justify-center">
            <span className="absolute inline-flex h-2.5 w-2.5 animate-ping rounded-full bg-[#14B8A6] opacity-75 motion-reduce:animate-none" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#0D9488]" />
          </span>
          <div
            className={`min-w-0 overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              expanded ? 'ml-2.5 max-w-[160px] opacity-100 translate-x-0' : 'ml-0 max-w-0 opacity-0 -translate-x-2'
            }`}
          >
            <p className="truncate text-xs font-bold text-[#13294B]">Autonomous Agents</p>
            <p className="truncate text-[11px] text-slate-500">
              {pinned ? 'Sidebar pinned' : 'Hover to expand'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const desktopExpanded = pinned || hovered;

  return (
    <>
      {/* Reserve stable width in layout flow so main content never jumps on hover */}
      <div
        className={`relative hidden shrink-0 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:block ${
          pinned ? 'w-64' : 'w-[76px]'
        }`}
      >
        <aside
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setHovered(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) {
              setHovered(false);
            }
          }}
          className={`fixed left-0 top-0 z-40 h-screen border-r border-[#E2ECF7] bg-white transition-[width,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            desktopExpanded ? 'w-64 shadow-[10px_0_32px_rgba(19,41,75,0.09)]' : 'w-[76px] shadow-none'
          }`}
        >
          {renderNavContent(desktopExpanded, false)}
        </aside>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-[#13294B]/25 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 h-full w-64 shadow-2xl">{renderNavContent(true, true)}</aside>
        </div>
      )}
    </>
  );
}
