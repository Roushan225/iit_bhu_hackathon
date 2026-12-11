import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Bot,
  Building2,
  CheckSquare,
  FilePlus2,
  LayoutGrid,
  Package,
  Pin,
  PinOff,
  ReceiptText,
  X,
} from 'lucide-react';
import { ProcurePilotMark } from '../components/common/Illustrations';

export const NAV_SECTIONS = [
  {
    title: 'Procurement Flow',
    items: [
      { label: 'Overview', to: '/', icon: LayoutGrid, end: true },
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
    <div className="flex h-full flex-col overflow-hidden bg-white text-[#52635D] select-none">
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#E5EAE7] px-4">
        <div className="flex min-w-0 items-center gap-3">
          <ProcurePilotMark className="h-9 w-9 shrink-0 transition-transform duration-200 hover:scale-105 motion-reduce:hover:scale-100" />
          <div
            className={`min-w-0 overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              expanded ? 'max-w-[140px] translate-x-0 opacity-100' : 'max-w-0 -translate-x-2 opacity-0'
            }`}
          >
            <p className="font-display truncate text-[15px] font-bold tracking-tight text-[#16231E]">
              ProcurePilot
            </p>
            <p className="truncate text-[10px] font-medium tracking-wider text-[#64756E]">
              Intake · Sourcing · Audit
            </p>
          </div>
        </div>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-xl p-1.5 text-slate-400 transition-colors hover:bg-[#F4F7F5] hover:text-[#16231E]"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setPinned(!pinned)}
            className={`rounded-lg border border-[#DCE3DF] bg-white p-1.5 transition-all duration-200 hover:border-[#B6D2C5] hover:text-[#175240] motion-reduce:transition-none ${
              expanded ? 'scale-100 opacity-100' : 'pointer-events-none w-0 scale-90 border-0 p-0 opacity-0'
            } ${pinned ? 'border-[#CBE0D6] bg-[#EAF3EF] text-[#175240]' : 'text-[#64756E]'}`}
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
                expanded ? 'max-h-7 pb-1.5 opacity-100' : 'max-h-0 pb-0 opacity-0'
              }`}
            >
              <p className="whitespace-nowrap px-3 text-[10px] font-bold uppercase tracking-[0.1em] text-[#7D8C86]">
                {section.title}
              </p>
            </div>

            {section.items.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={Boolean(item.end)}
                  onClick={() => {
                    setMobileOpen(false);
                    if (!pinned) setHovered(false);
                  }}
                  title={!expanded ? item.label : undefined}
                  className={({ isActive }) =>
                    `group relative flex h-10 items-center rounded-xl px-3 text-[13px] font-medium transition-all duration-150 motion-reduce:transition-colors ${
                      isActive
                        ? 'border border-[#CFE3DA] bg-[#EAF3EF] font-semibold text-[#175240]'
                        : 'border border-transparent text-[#52635D] hover:bg-[#F5F8F6] hover:text-[#16231E]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-transform duration-150 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
                          isActive ? 'text-[#175240]' : 'text-[#74847E] group-hover:text-[#175240]'
                        }`}
                      >
                        <Icon className="h-[17px] w-[17px]" aria-hidden="true" />
                      </span>
                      <span
                        className={`ml-3 overflow-hidden whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                          expanded ? 'max-w-[165px] translate-x-0 opacity-100' : 'ml-0 max-w-0 -translate-x-2 opacity-0'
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

      {/* Bottom Agent Plane Status Card */}
      <div className="border-t border-[#E5EAE7] p-3">
        <div className="flex items-start overflow-hidden rounded-xl border border-[#DCE4DF] bg-[#F7FAF8] p-3">
          <span className="mt-0.5 relative flex h-4 w-4 shrink-0 items-center justify-center">
            <span className="absolute inline-flex h-2.5 w-2.5 animate-ping rounded-full bg-[#228B67] opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#175240]" />
          </span>
          <div
            className={`min-w-0 overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              expanded ? 'ml-2.5 max-w-[175px] translate-x-0 opacity-100' : 'ml-0 max-w-0 -translate-x-2 opacity-0'
            }`}
          >
            <p className="truncate text-xs font-bold text-[#16231E]">Autonomous Plane</p>
            <p className="mt-0.5 line-clamp-2 text-[10.5px] leading-snug text-[#64756E]">
              Deterministic guardrails &amp; evidence-backed sourcing active.
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const desktopExpanded = pinned || hovered;

  return (
    <>
      <div
        className={`relative hidden shrink-0 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:block ${
          pinned ? 'w-64' : 'w-[74px]'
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
          className={`fixed left-0 top-0 z-40 h-screen border-r border-[#E5EAE7] bg-white transition-[width,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            desktopExpanded ? 'w-64 shadow-[10px_0_30px_rgba(21,34,29,0.06)]' : 'w-[74px] shadow-none'
          }`}
        >
          {renderNavContent(desktopExpanded, false)}
        </aside>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="pp-modal-backdrop fixed inset-0 bg-[#15221D]/25 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 shadow-2xl">{renderNavContent(true, true)}</aside>
        </div>
      )}
    </>
  );
}
