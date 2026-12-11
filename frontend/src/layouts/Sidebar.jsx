import { NavLink } from 'react-router-dom';
import {
  Bot,
  Building2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  LayoutDashboard,
  Package,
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

export default function Sidebar({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) {
  const navContent = (
    <div className="flex h-full flex-col bg-white text-slate-600 select-none">
      {/* Brand Header */}
      <div className="flex h-[70px] items-center justify-between border-b border-[#EAF1FA] px-4">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#3B82F6] to-[#14B8A6] text-white shadow-[0_6px_18px_rgba(59,130,246,0.28)]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="font-display truncate text-[15px] font-extrabold tracking-tight text-[#13294B]">
                ProcurePilot
              </p>
              <p className="truncate text-[10px] font-semibold uppercase tracking-widest text-[#3B82F6]">
                Autonomous Suite
              </p>
            </div>
          )}
        </div>

        {/* Mobile close */}
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-xl p-1.5 text-slate-400 hover:bg-[#F2F7FD] hover:text-[#13294B] lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Desktop collapse */}
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="hidden rounded-xl border border-[#E5EEF9] bg-[#F7FAFF] p-1.5 text-slate-400 transition hover:bg-[#EAF2FD] hover:text-[#13294B] lg:inline-flex"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5" aria-label="Primary navigation">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title} className="space-y-1">
            {!collapsed && (
              <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                {section.title}
              </p>
            )}
            {section.items.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end
                  onClick={() => setMobileOpen(false)}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium transition-all duration-150 ${
                      isActive
                        ? 'border border-[#CFE2FA] bg-gradient-to-r from-[#EBF4FF] to-[#E9F9F6] font-semibold text-[#13294B] shadow-[0_2px_10px_rgba(59,130,246,0.08)]'
                        : 'border border-transparent text-slate-600 hover:bg-[#F4F8FE] hover:text-[#13294B]'
                    } ${collapsed ? 'justify-center px-2' : ''}`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                          isActive ? 'text-[#2563EB]' : 'text-slate-400 group-hover:text-[#3B82F6]'
                        }`}
                      />
                      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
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
        <div
          className={`flex items-center gap-3 rounded-2xl border border-[#DCE8F8] bg-gradient-to-br from-[#F2F7FF] to-[#ECFBF8] p-3 ${
            collapsed ? 'justify-center p-2.5' : ''
          }`}
        >
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#14B8A6] opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#0D9488]" />
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-[#13294B]">Autonomous Agents</p>
              <p className="truncate text-[11px] text-slate-500">3-step human-in-loop</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden shrink-0 border-r border-[#E2ECF7] bg-white transition-all duration-200 lg:block ${
          collapsed ? 'w-[78px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-[#13294B]/25 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 h-full w-64 shadow-2xl">{navContent}</aside>
        </div>
      )}
    </>
  );
}
