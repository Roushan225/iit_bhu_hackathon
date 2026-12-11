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
    <div className="flex h-full flex-col overflow-hidden bg-[#F9F8FC] text-slate-600 select-none">
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#E8EAF3] px-4">
        <div className="flex min-w-0 items-center gap-3">
          <ProcurePilotMark className="h-9 w-9 shrink-0 transition-transform duration-200 hover:scale-105 motion-reduce:hover:scale-100" />
          <div
            className={`min-w-0 overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              expanded ? 'max-w-[140px] translate-x-0 opacity-100' : 'max-w-0 -translate-x-2 opacity-0'
            }`}
          >
            <p className="font-display truncate text-[14px] font-extrabold tracking-tight text-[#1E1B4B]">
              ProcurePilot
            </p>
            <p className="truncate text-[10px] font-semibold uppercase tracking-widest text-[#5B21B6]">
              Autonomous Suite
            </p>
          </div>
        </div>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-xl p-1.5 text-slate-400 transition-colors hover:bg-white hover:text-[#1E1B4B]"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setPinned(!pinned)}
            className={`rounded-xl border border-[#E4E6F1] bg-white p-1.5 transition-all duration-200 hover:border-[#C7D2FE] hover:text-[#1E1B4B] motion-reduce:transition-none ${
              expanded ? 'scale-100 opacity-100' : 'pointer-events-none w-0 scale-90 border-0 p-0 opacity-0'
            } ${pinned ? 'border-[#DDD6FE] bg-[#F3F0FF] text-[#5B21B6]' : 'text-slate-400'}`}
            title={pinned ? 'Unpin sidebar (auto-collapse)' : 'Pin sidebar open'}
            aria-label={pinned ? 'Unpin sidebar' : 'Pin sidebar open'}
            aria-pressed={pinned}
          >
            {pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-6 overflow-y-auto overflow-x-hidden px-3 py-5" aria-label="Primary navigation">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title} className="space-y-1">
            <div
              className={`overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                expanded ? 'max-h-7 pb-1.5 opacity-100' : 'max-h-0 pb-0 opacity-0'
              }`}
            >
              <p className="whitespace-nowrap px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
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
                    `group relative flex h-11 items-center rounded-2xl px-3.5 text-[13px] font-medium transition-all duration-200 motion-reduce:transition-colors ${
                      isActive
                        ? 'border border-[#DDD6FE] bg-gradient-to-r from-[#F3F0FF] to-[#EEF2FF] font-semibold text-[#1E1B4B] shadow-[0_3px_10px_rgba(91,33,182,0.08)]'
                        : 'border border-transparent text-slate-600 hover:bg-white/90 hover:text-[#1E1B4B] hover:shadow-[0_1px_4px_rgba(30,27,75,0.04)]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
                          isActive ? 'text-[#5B21B6]' : 'text-slate-400 group-hover:text-[#4F46E5]'
                        }`}
                      >
                        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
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

      {/* Bottom Agent Status Pill */}
      <div className="border-t border-[#E8EAF3] p-3.5">
        <div className="flex items-center overflow-hidden rounded-2xl border border-[#DDD6FE] bg-gradient-to-br from-[#F5F3FF] to-[#EEF2FF] p-3">
          <span className="relative flex h-6 w-6 shrink-0 items-center justify-center">
            <span className="absolute inline-flex h-2.5 w-2.5 animate-ping rounded-full bg-[#7C3AED] opacity-75 motion-reduce:animate-none" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#5B21B6]" />
          </span>
          <div
            className={`min-w-0 overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              expanded ? 'ml-2.5 max-w-[160px] translate-x-0 opacity-100' : 'ml-0 max-w-0 -translate-x-2 opacity-0'
            }`}
          >
            <p className="truncate text-xs font-bold text-[#1E1B4B]">Autonomous Agents</p>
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
          className={`fixed left-0 top-0 z-40 h-screen border-r border-[#E8EAF3] bg-[#F9F8FC] transition-[width,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            desktopExpanded ? 'w-64 shadow-[10px_0_32px_rgba(30,27,75,0.08)]' : 'w-[74px] shadow-none'
          }`}
        >
          {renderNavContent(desktopExpanded, false)}
        </aside>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="pp-modal-backdrop fixed inset-0 bg-[#1E1B4B]/25 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 shadow-2xl">{renderNavContent(true, true)}</aside>
        </div>
      )}
    </>
  );
}
