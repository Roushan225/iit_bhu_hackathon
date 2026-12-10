import { useRef } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Box,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Cpu,
  DatabaseBackup,
  Eye,
  FileCheck,
  FileText,
  LayoutDashboard,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Terminal,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import { useDialogFocus } from '../hooks/useDialogFocus';

export const NAV_SECTIONS = [
  {
    title: 'Navigation',
    items: [
      { label: 'Dashboard', to: '/', icon: LayoutDashboard },
      { label: 'Purchase Requests', to: '/requests', icon: ShoppingCart },
      { label: 'Vendors', to: '/vendors', icon: Users },
      { label: 'Quotations', to: '/quotations', icon: FileText },
      { label: 'Inventory', to: '/inventory', icon: Box },
      { label: 'Data Imports', to: '/data-imports', icon: DatabaseBackup },
    ],
  },
  {
    title: 'AI Intelligence',
    items: [
      { label: 'AI Workspace', to: '/ai-workspace', icon: Sparkles, accent: 'violet' },
      { label: 'Agent Runs', to: '/analytics', icon: Cpu, accent: 'violet', badgeType: 'runs' },
      { label: 'Observability', to: '/observability', icon: Eye },
    ],
  },
  {
    title: 'Management',
    items: [
      { label: 'Finance', to: '/finance', icon: Wallet },
      { label: 'Compliance', to: '/compliance', icon: ShieldCheck },
      { label: 'Purchase Orders', to: '/purchase-orders', icon: FileCheck },
      { label: 'Approvals', to: '/approvals', icon: CheckCircle, badgeType: 'approvals' },
      { label: 'Activity Logs', to: '/activity-logs', icon: Terminal },
    ],
  },
];

export const NAV_ITEMS = NAV_SECTIONS.flatMap((section) => section.items);

export default function Sidebar({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) {
  const { user, workflows, workflowsError } = useProcurement();
  const mobileDialogRef = useRef(null);

  useDialogFocus({
    isOpen: mobileOpen,
    containerRef: mobileDialogRef,
    onClose: () => setMobileOpen(false),
  });

  const latestByRequest = new Map();
  for (const run of workflows) {
    if (!latestByRequest.has(run.requestId)) latestByRequest.set(run.requestId, run);
  }
  const pendingApprovalCount = Array.from(latestByRequest.values()).filter(
    (run) => run.status === 'awaiting_human_approval'
  ).length;
  const activeRunCount = workflows.length;

  const navContent = (
    <div className="flex h-full flex-col bg-[#06070A] text-slate-400 select-none">
      {/* Brand Header */}
      <div
        className={`flex h-14 shrink-0 items-center border-b border-white/[0.07] ${
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <NavLink
          to="/"
          className="flex items-center gap-2.5 overflow-hidden"
          onClick={() => setMobileOpen(false)}
          title="ProcurePilot Mission Control"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#06070A] shadow-[0_0_20px_rgba(45,212,191,0.22)]">
            <Zap className="h-4 w-4 stroke-[2.5]" />
          </div>
          {!collapsed && (
            <span className="font-display truncate text-base font-bold tracking-tight text-white">
              ProcurePilot
            </span>
          )}
        </NavLink>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation Sections */}
      <div className={`flex-1 overflow-y-auto py-3 ${collapsed ? 'space-y-3 px-2' : 'space-y-5 px-3'}`}>
        {NAV_SECTIONS.map((section, sIdx) => (
          <nav key={section.title} className="space-y-1" aria-label={section.title}>
            {sIdx > 0 && collapsed && <div className="mx-2 my-2 h-px bg-white/[0.07]" />}
            {!collapsed && (
              <p className="micro-label mb-2 px-2.5 text-slate-400">{section.title}</p>
            )}
            {section.items.map((item) => {
              const Icon = item.icon;
              const isViolet = item.accent === 'violet';

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `sidebar-item group relative flex items-center gap-3 rounded-xl px-2.5 py-2 transition-all ${
                      isActive
                        ? 'border border-[#2DD4BF]/40 bg-[#2DD4BF]/12 font-semibold text-[#2DD4BF] shadow-[0_0_18px_rgba(45,212,191,0.14)]'
                        : 'border border-transparent text-slate-400 hover:border-white/[0.06] hover:text-white'
                    } ${collapsed ? 'justify-center px-0 py-2.5' : ''}`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                          isActive
                            ? 'text-[#2DD4BF]'
                            : isViolet
                            ? 'text-[#A78BFA]/85 group-hover:text-[#A78BFA]'
                            : 'text-slate-400 group-hover:text-white'
                        }`}
                      />
                      {!collapsed && <span className="flex-1 truncate text-[13px]">{item.label}</span>}
                      {!collapsed && item.badgeType === 'runs' && !workflowsError && activeRunCount > 0 && (
                        <span className="ml-auto rounded border border-[#A78BFA]/25 bg-[#A78BFA]/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#A78BFA] tabular-nums">
                          {activeRunCount}
                        </span>
                      )}
                      {!collapsed && item.badgeType === 'approvals' && pendingApprovalCount > 0 && (
                        <span className="ml-auto rounded border border-amber-400/25 bg-amber-400/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-400 tabular-nums">
                          {pendingApprovalCount}
                        </span>
                      )}
                      {collapsed && item.badgeType === 'approvals' && pendingApprovalCount > 0 && (
                        <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-400" />
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        ))}
      </div>

      {/* Footer Collapse & User */}
      <div className="border-t border-white/[0.07] p-2.5 space-y-2">
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className={`hidden w-full items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0D0F14] px-2.5 py-2 text-xs font-medium text-slate-400 transition hover:border-[#2DD4BF]/35 hover:text-white lg:flex ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {!collapsed && <span className="micro-label text-slate-400">Collapse Rail</span>}
          {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
        </button>

        <div
          className={`flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-[#0D0F14] p-2 ${
            collapsed ? 'justify-center' : ''
          }`}
          title={`${user?.name || 'Jordan Miller'} — ${user?.role || 'Head of Sourcing'}`}
        >
          <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.07]">
            <span className="font-mono text-[10px] font-bold text-white">{user?.initials || 'JM'}</span>
            <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-[#06070A] bg-[#2DD4BF]" />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{user?.name || 'Jordan Miller'}</p>
              <p className="truncate text-[10px] text-slate-400">{user?.role || 'Head of Sourcing'}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden shrink-0 border-r border-white/[0.08] bg-[#06070A] transition-all duration-200 lg:block ${
          collapsed ? 'w-[64px]' : 'w-60'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/80 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <aside
            ref={mobileDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="relative z-10 h-full w-64 border-r border-white/[0.08] shadow-2xl focus:outline-none"
          >
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
