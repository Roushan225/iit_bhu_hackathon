import { useEffect, useId, useRef, useState } from 'react';
import {
  Bot,
  Boxes,
  CheckCircle2,
  Database,
  Edit3,
  FileCheck2,
  RotateCcw,
  Send,
  Sparkles,
  Store,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardHeader } from '../common/Card';
import Modal from '../common/Modal';
import { sendIntakeChat } from '../../services/procurementApi';
import { formatCurrency } from '../../utils/formatters';

const STARTER_PROMPTS = [
  'Need 10 Business Laptops with 16GB RAM, 512GB SSD for Product Engineering in Bengaluru, budget ₹75,000/unit, delivery 2026-12-30, requested by Aarav Sharma.',
  'Need 6 Office Monitor 27-inch QHD for Mumbai office.',
  'Need 8 USB-C 65W Docks with HDMI for Lab team.',
];

const DEPARTMENTS = [
  'AI Research & ML',
  'Core Infrastructure',
  'Product Engineering',
  'Hardware Engineering',
  'InfoSec',
  'Workplace Operations',
];

const WELCOME_MSG = {
  role: 'assistant',
  content:
    'Hi! Tell me what you want to procure. I will check our live warehouse stock and 200+ Indian supplier offers, ask for any missing details, and open a final confirmation pop-up before launching the agents.',
};

const CORE_FIELDS = [
  'itemName',
  'quantity',
  'estimatedUnitPrice',
  'department',
  'requestedBy',
  'requiredDeliveryDate',
];

function computeMissing(d) {
  const missing = [];
  if (!d.itemName || d.itemName.trim().length < 2) missing.push('itemName');
  if (!d.quantity || Number(d.quantity) < 1) missing.push('quantity');
  if (!d.estimatedUnitPrice || Number(d.estimatedUnitPrice) <= 0) missing.push('estimatedUnitPrice');
  if (!d.department || !d.department.trim()) missing.push('department');
  if (!d.requestedBy || d.requestedBy.trim().length < 2) missing.push('requestedBy');
  if (!d.requiredDeliveryDate) missing.push('requiredDeliveryDate');
  return missing;
}

function buildLocalPrompt(d, dbContext) {
  const qty = Number(d.quantity);
  const up = Number(d.estimatedUnitPrice);
  const total = qty * up;
  const specs = Array.isArray(d.specifications) && d.specifications.length > 0
    ? d.specifications.join(', ')
    : 'Standard enterprise spec';
  const city = d.deliveryLocation || 'Pan-India';
  const inv = dbContext?.inventory_match;
  const stockNote = inv
    ? `Warehouse stockroom (${inv.sku}): ${inv.freeQuantity} free units available.`
    : 'Warehouse stockroom: no existing stock record found.';
  const catNote = dbContext?.matching_offers_count > 0
    ? `Catalogue match: ${dbContext.active_vendors_count} active Indian suppliers (${dbContext.matching_offers_count} verified offers).`
    : 'Catalogue match checked.';
  return `Procure ${qty} units of ${d.itemName} (${d.category || 'IT Infrastructure'}) requiring [${specs}] for ${d.department} (Requested by ${d.requestedBy}) deliverable to ${city} by ${d.requiredDeliveryDate}. Budget ceiling: ${formatCurrency(up, false, d.currency || 'INR')}/unit (Total ${formatCurrency(total, false, d.currency || 'INR')}). [DB Context — ${stockNote} ${catNote}]`;
}

export default function IntakeChatPanel({ onConfirmAndLaunch, onLoadIntoForm }) {
  const inputId = useId();
  const [messages, setMessages] = useState([WELCOME_MSG]);
  const [draft, setDraft] = useState({ currency: 'INR', category: 'IT Infrastructure', specifications: [] });
  const [dbContext, setDbContext] = useState(null);
  const [missingFields, setMissingFields] = useState(CORE_FIELDS);
  const [stage, setStage] = useState('gathering');
  const [finalPrompt, setFinalPrompt] = useState('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  function updateDraftField(field, value) {
    setDraft((prev) => {
      const next = { ...prev, [field]: value };
      if (next.itemName && next.quantity) {
        if (!next.title || next.title.trim().length < 3) {
          next.title = `${next.quantity}x ${next.itemName}`;
        }
        if (!next.description || next.description.trim().length < 5) {
          next.description = `Procure ${next.quantity} units of ${next.itemName}.`;
        }
        if (!next.justification || next.justification.trim().length < 5) {
          next.justification = `Required by ${next.department || 'Operations'} team for active project delivery.`;
        }
      }
      const nextMissing = computeMissing(next);
      setMissingFields(nextMissing);
      if (nextMissing.length === 0) {
        setStage('confirming');
        setFinalPrompt(buildLocalPrompt(next, dbContext));
      } else {
        setStage('gathering');
        setFinalPrompt('');
      }
      return next;
    });
  }

  async function submitConfirmed(confirmedDraft, promptText) {
    if (submitting) return;
    setSubmitting(true);
    try {
      const qty = Number(confirmedDraft.quantity);
      const city = confirmedDraft.deliveryLocation ? ` (${confirmedDraft.deliveryLocation})` : '';
      const hydrated = {
        ...confirmedDraft,
        title:
          confirmedDraft.title && confirmedDraft.title.trim().length >= 3
            ? confirmedDraft.title
            : `${qty}x ${confirmedDraft.itemName}${city}`,
        description: promptText || confirmedDraft.description || `Procure ${qty} units of ${confirmedDraft.itemName}.`,
        justification:
          confirmedDraft.justification && confirmedDraft.justification.trim().length >= 5
            ? confirmedDraft.justification
            : `Required by ${confirmedDraft.department} team${city}.`,
      };
      await onConfirmAndLaunch(hydrated);
    } catch (err) {
      toast.error(err.message || 'Could not submit confirmed request.');
      setSubmitting(false);
    }
  }

  async function sendMessage(textToSend) {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || sending || submitting) return;

    const nextMessages = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextMessages);
    if (textToSend == null) setInput('');
    setSending(true);

    try {
      const apiMessages = nextMessages
        .filter((m) => m !== WELCOME_MSG)
        .map(({ role, content }) => ({ role, content }));
      const res = await sendIntakeChat(apiMessages, draft);
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply }]);
      setDraft(res.draft || {});
      setDbContext(res.db_context || null);
      setMissingFields(res.missing_fields || []);
      setStage(res.stage || 'gathering');
      setFinalPrompt(res.final_prompt || '');

      if (res.stage === 'confirming' && res.ready_to_submit) {
        setShowConfirmModal(true);
      } else if (res.stage === 'confirmed' && res.ready_to_submit) {
        setShowConfirmModal(false);
        toast.success('Details confirmed! Submitting & starting agents…');
        await submitConfirmed(res.draft, res.final_prompt);
      }
    } catch (err) {
      toast.error(err.message || 'Intake assistant failed.');
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Error: ${err.message || 'Could not reach intake assistant.'}` },
      ]);
    } finally {
      setSending(false);
    }
  }

  function resetChat() {
    setMessages([WELCOME_MSG]);
    setDraft({ currency: 'INR', category: 'IT Infrastructure', specifications: [] });
    setDbContext(null);
    setMissingFields(CORE_FIELDS);
    setStage('gathering');
    setFinalPrompt('');
    setShowConfirmModal(false);
    setInput('');
  }

  const collectedCount = Math.max(0, CORE_FIELDS.length - missingFields.filter((f) => CORE_FIELDS.includes(f)).length);
  const estTotal =
    draft.quantity && draft.estimatedUnitPrice
      ? Number(draft.quantity) * Number(draft.estimatedUnitPrice)
      : 0;

  return (
    <>
      <Card className="mx-auto flex max-w-4xl flex-col overflow-hidden">
        <CardHeader
          title="AI Intake Assistant (DB-Aware)"
          subtitle="Checks warehouse inventory & Indian supplier catalogue live, then opens a confirmation pop-up at the end."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[#CFE2FA] bg-[#F2F7FD] px-3 py-1 text-[11px] font-bold text-[#2563EB] tabular-nums">
                {collectedCount} / {CORE_FIELDS.length} details ready
              </span>
              {stage === 'confirming' && finalPrompt && (
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0D9488] to-[#14B8A6] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:brightness-105"
                >
                  <FileCheck2 className="h-3.5 w-3.5" />
                  Review &amp; Confirm
                </button>
              )}
              <button
                type="button"
                onClick={resetChat}
                disabled={sending || submitting}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7F5] bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-[#F4F8FE] disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          }
        />

        {/* Quick starter prompts */}
        {messages.length <= 1 && (
          <div className="border-b border-[#EDF3FA] bg-[#F8FBFF] px-5 py-3">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Try a quick example
            </p>
            <div className="flex flex-wrap gap-2">
              {STARTER_PROMPTS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => sendMessage(sample)}
                  className="rounded-xl border border-[#CFE2FA] bg-white px-3 py-1.5 text-left text-xs font-medium text-[#13294B] transition hover:border-[#3B82F6] hover:bg-[#EBF4FF]"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Chat Log */}
        <div
          className="flex-1 space-y-3 overflow-y-auto p-5 max-h-[460px] min-h-[340px]"
          role="log"
          aria-live="polite"
          aria-label="Intake assistant conversation"
        >
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#3B82F6] to-[#14B8A6] text-white">
                  <Bot className="h-4 w-4" aria-hidden="true" />
                </span>
              )}
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                  msg.role === 'user'
                    ? 'bg-[#13294B] text-white'
                    : 'border border-[#DCE7F5] bg-[#F8FBFF] text-[#13294B]'
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}
          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-500" role="status">
              <Sparkles className="h-4 w-4 animate-pulse text-[#2563EB]" />
              Checking warehouse stock &amp; Indian supplier catalogue…
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Live DB Context Chips */}
        {dbContext && (
          <div className="border-t border-[#EDF3FA] bg-[#F4F9FF] px-5 py-3 text-xs space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 font-bold text-[#13294B]">
                <Database className="h-3.5 w-3.5 text-[#2563EB]" />
                Live DB Match:
              </span>
              {dbContext.inventory_match ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#BDECE4] bg-white px-2.5 py-0.5 font-semibold text-[#0F766E]">
                  <Boxes className="h-3 w-3" />
                  Stock: {dbContext.inventory_match.freeQuantity} free ({dbContext.inventory_match.sku})
                </span>
              ) : (
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800">
                  No stockroom record (external sourcing)
                </span>
              )}
              {dbContext.matching_offers_count > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#CFE2FA] bg-white px-2.5 py-0.5 font-semibold text-[#2563EB]">
                  <Store className="h-3 w-3" />
                  {dbContext.active_vendors_count} active Indian suppliers
                  {dbContext.min_unit_price != null &&
                    ` (${formatCurrency(dbContext.min_unit_price, false, draft.currency || 'INR')}–${formatCurrency(dbContext.max_unit_price, false, draft.currency || 'INR')})`}
                </span>
              )}
            </div>

            {dbContext.available_specs?.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500">Catalogue specs:</span>
                {dbContext.available_specs.slice(0, 4).map((spec) => (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => setInput((prev) => (prev ? `${prev}, ${spec}` : `Use specs: ${spec}`))}
                    className="rounded-lg border border-[#DCE7F5] bg-white px-2 py-0.5 text-[11px] text-slate-700 hover:border-[#3B82F6] hover:text-[#2563EB]"
                  >
                    + {spec}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Chat Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="flex items-center gap-2 border-t border-[#EDF3FA] bg-white p-4"
        >
          <label htmlFor={inputId} className="sr-only">
            Describe your purchase request or reply to the assistant
          </label>
          <input
            id={inputId}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && e.nativeEvent.isComposing) {
                e.preventDefault();
              }
            }}
            placeholder={
              stage === 'confirming'
                ? "Type 'confirm' to submit, or click Review & Confirm above…"
                : 'Describe item, qty, specs, budget, city, date…'
            }
            disabled={sending || submitting}
            className="min-h-[44px] flex-1 rounded-xl border border-[#DCE7F5] bg-[#F8FBFF] px-4 text-sm text-[#13294B] placeholder:text-slate-400 focus:border-[#3B82F6] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#3B82F6]/15"
          />
          <button
            type="submit"
            disabled={sending || submitting || !input.trim()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            Send
          </button>
        </form>
      </Card>

      {/* Final Confirmation Pop-Up Modal (shown only when details are ready to confirm) */}
      <Modal
        isOpen={showConfirmModal}
        onClose={() => !submitting && setShowConfirmModal(false)}
        title="Confirm Final Purchase Request"
        subtitle="Verify the extracted details and generated input prompt before launching the procurement agents."
        maxWidth="max-w-2xl"
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setShowConfirmModal(false);
                onLoadIntoForm(draft);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7F5] bg-white px-3.5 py-2 text-xs font-semibold text-[#13294B] transition hover:bg-[#F4F8FE]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit in Direct Form
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowConfirmModal(false)}
                className="rounded-xl border border-[#DCE7F5] bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-[#F4F8FE]"
              >
                Back to Chat
              </button>
              <button
                type="button"
                disabled={submitting || missingFields.length > 0}
                onClick={() => submitConfirmed(draft, finalPrompt)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0D9488] to-[#14B8A6] px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {submitting ? 'Submitting & launching agents…' : 'Confirm & Launch Agents'}
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <label className="sm:col-span-2 rounded-xl bg-[#F8FBFF] p-3 block">
              <span className="text-[11px] font-semibold text-slate-500">Item Name</span>
              <input
                type="text"
                value={draft.itemName || ''}
                onChange={(e) => updateDraftField('itemName', e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCE7F5] bg-white px-3 py-2 font-semibold text-[#13294B]"
              />
            </label>

            <label className="rounded-xl bg-[#F8FBFF] p-3 block">
              <span className="text-[11px] font-semibold text-slate-500">Quantity</span>
              <input
                type="number"
                min="1"
                value={draft.quantity ?? ''}
                onChange={(e) => updateDraftField('quantity', e.target.value ? Number(e.target.value) : null)}
                className="mt-1 w-full rounded-lg border border-[#DCE7F5] bg-white px-3 py-2 font-semibold text-[#13294B]"
              />
            </label>

            <label className="rounded-xl bg-[#F8FBFF] p-3 block">
              <span className="text-[11px] font-semibold text-slate-500">Unit Price ({draft.currency || 'INR'})</span>
              <input
                type="number"
                min="1"
                value={draft.estimatedUnitPrice ?? ''}
                onChange={(e) =>
                  updateDraftField('estimatedUnitPrice', e.target.value ? Number(e.target.value) : null)
                }
                className="mt-1 w-full rounded-lg border border-[#DCE7F5] bg-white px-3 py-2 font-semibold text-[#13294B]"
              />
            </label>

            <label className="rounded-xl bg-[#F8FBFF] p-3 block">
              <span className="text-[11px] font-semibold text-slate-500">Department</span>
              <select
                value={draft.department || ''}
                onChange={(e) => updateDraftField('department', e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCE7F5] bg-white px-3 py-2 font-semibold text-[#13294B]"
              >
                <option value="">Choose…</option>
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </label>

            <label className="rounded-xl bg-[#F8FBFF] p-3 block">
              <span className="text-[11px] font-semibold text-slate-500">Required Delivery Date</span>
              <input
                type="date"
                value={draft.requiredDeliveryDate || ''}
                onChange={(e) => updateDraftField('requiredDeliveryDate', e.target.value || null)}
                className="mt-1 w-full rounded-lg border border-[#DCE7F5] bg-white px-3 py-2 font-semibold text-[#13294B]"
              />
            </label>

            <label className="rounded-xl bg-[#F8FBFF] p-3 block">
              <span className="text-[11px] font-semibold text-slate-500">Requested By</span>
              <input
                type="text"
                value={draft.requestedBy || ''}
                onChange={(e) => updateDraftField('requestedBy', e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCE7F5] bg-white px-3 py-2 font-semibold text-[#13294B]"
              />
            </label>

            <label className="rounded-xl bg-[#F8FBFF] p-3 block">
              <span className="text-[11px] font-semibold text-slate-500">Delivery City</span>
              <input
                type="text"
                value={draft.deliveryLocation || ''}
                onChange={(e) => updateDraftField('deliveryLocation', e.target.value)}
                placeholder="Pan-India"
                className="mt-1 w-full rounded-lg border border-[#DCE7F5] bg-white px-3 py-2 font-semibold text-[#13294B]"
              />
            </label>

            {estTotal > 0 && (
              <div className="sm:col-span-2 flex items-center justify-between rounded-xl bg-[#EEF6FF] px-4 py-2.5">
                <span className="font-semibold text-slate-600">Estimated Total Budget</span>
                <span className="text-sm font-bold text-[#2563EB] tabular-nums">
                  {formatCurrency(estTotal, false, draft.currency || 'INR')}
                </span>
              </div>
            )}

            {draft.specifications?.length > 0 && (
              <div className="sm:col-span-2 rounded-xl bg-[#F8FBFF] p-3">
                <span className="text-[11px] font-semibold text-slate-500">Specifications</span>
                <p className="mt-1 font-semibold text-[#13294B]">{draft.specifications.join(', ')}</p>
              </div>
            )}
          </div>

          {finalPrompt && (
            <div className="rounded-2xl border border-[#BDECE4] bg-[#EFFBF8] p-4 space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                Final Generated Input Prompt
              </p>
              <p className="text-xs leading-relaxed text-[#13294B]">{finalPrompt}</p>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
