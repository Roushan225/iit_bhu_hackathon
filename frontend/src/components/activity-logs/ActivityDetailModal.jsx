import { AlertTriangle, ArrowRight, Bot, Cog, User } from 'lucide-react';
import Badge from '../common/Badge';
import Modal from '../common/Modal';
import { getStatusVariant } from '../../utils/formatters';

export default function ActivityDetailModal({ log, isOpen, onClose }) {
  if (!log) return null;

  const ActorIcon = log.actorType === 'User' ? User : log.actorType === 'System' ? Cog : Bot;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Event ${log.eventId} — ${log.action}`}
      subtitle={`${log.timestamp} • ${log.module} • ${log.relatedEntityId}`}
      maxWidth="max-w-2xl"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl bg-[#1E1B4B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3c6d]"
        >
          Close
        </button>
      }
    >
      <div className="space-y-4 text-xs text-[#1E1B4B]">
        {/* Header Summary */}
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E4E6F1] bg-[#FAF9FD] p-4 sm:grid-cols-3">
          <div>
            <span className="text-slate-400">Event ID</span>
            <p className="mt-0.5 font-mono font-bold text-[#5B21B6]">{log.eventId}</p>
          </div>
          <div>
            <span className="text-slate-400">Full Timestamp</span>
            <p className="mt-0.5 font-mono font-semibold text-[#1E1B4B]">{log.timestamp}</p>
          </div>
          <div>
            <span className="text-slate-400">Event Status</span>
            <div className="mt-1">
              <Badge variant={getStatusVariant(log.status)} dot>
                {log.status}
              </Badge>
            </div>
          </div>
          <div>
            <span className="text-slate-400">Actor</span>
            <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-[#1E1B4B]">
              <ActorIcon className="h-3.5 w-3.5 text-[#5B21B6]" />
              {log.actorName}
            </p>
            <p className="text-[11px] text-slate-500">{log.actorType}</p>
          </div>
          <div>
            <span className="text-slate-400">Module</span>
            <p className="mt-0.5 font-semibold text-[#1E1B4B]">{log.module}</p>
          </div>
          <div>
            <span className="text-slate-400">Related Entity</span>
            <p className="mt-0.5 font-mono font-bold text-[#5B21B6]">{log.relatedEntityId}</p>
          </div>
        </div>

        {/* Detailed Description */}
        <div className="rounded-xl border border-[#E6E8F2] bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Detailed Description</p>
          <p className="mt-1.5 leading-relaxed text-slate-700">{log.description}</p>
        </div>

        {/* Previous -> New State Comparison */}
        {(log.previousValue || log.newValue) && (
          <div className="rounded-xl border border-[#E6E8F2] bg-[#FAFBFD] p-4">
            <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              State Transition
            </p>
            <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
              <div className="flex-1 rounded-lg border border-[#E4E6F1] bg-white px-3 py-2">
                <span className="block text-[10px] font-semibold uppercase text-slate-400">Previous Value</span>
                <span className="mt-0.5 block font-medium text-slate-600">{log.previousValue || 'N/A'}</span>
              </div>
              <ArrowRight className="mx-auto h-4 w-4 shrink-0 text-[#5B21B6]" />
              <div className="flex-1 rounded-lg border border-[#BDECE4] bg-[#E6F8F5] px-3 py-2">
                <span className="block text-[10px] font-semibold uppercase text-[#0F766E]">New Value</span>
                <span className="mt-0.5 block font-semibold text-[#0F766E]">{log.newValue || 'N/A'}</span>
              </div>
            </div>
          </div>
        )}

        {/* Error / Diagnostic Details */}
        {log.errorDetails && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-4 text-[#BE123C]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-bold">Error / Diagnostic Details</p>
              <p className="mt-1 leading-relaxed">{log.errorDetails}</p>
            </div>
          </div>
        )}

        {/* Metadata */}
        {log.metadata && Object.keys(log.metadata).length > 0 && (
          <div className="rounded-xl border border-[#E6E8F2] bg-white p-4">
            <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Additional Metadata
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {Object.entries(log.metadata).map(([k, v]) => (
                <div
                  key={k}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#EDF3FA] bg-[#FAF9FD] px-3 py-2"
                >
                  <span className="font-mono text-[11px] text-slate-500">{k}</span>
                  <span className="font-semibold text-[#1E1B4B]">{String(v)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
