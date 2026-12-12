import { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Bot,
  Boxes,
  CheckCircle2,
  Edit3,
  FileCheck2,
  LoaderCircle,
  Mic,
  MicOff,
  PhoneOff,
  Plus,
  RotateCcw,
  Sparkles,
  Store,
  User,
  Volume2,
} from 'lucide-react';
import { toast } from 'sonner';
import Modal from '../common/Modal';
import {
  CustomRequestIllustration,
  DockIllustration,
  IntakeAssistantMark,
  LaptopIllustration,
  MonitorIllustration,
} from '../common/Illustrations';
import { createVoiceSession, streamIntakeChat } from '../../services/procurementApi';
import { formatCurrency } from '../../utils/formatters';
import './intake-chat.css';

const SAMPLE_DATE = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const STARTER_CARDS = [
  {
    title: 'Business Laptops',
    subtitle: '10 units · IT Refresh',
    Illustration: LaptopIllustration,
    message: `Need 10 Business Laptops with 16GB RAM, 512GB SSD, budget ₹75,000/unit, delivery ${SAMPLE_DATE}, requested by Aarav Sharma.`,
  },
  {
    title: 'Office Monitors 27"',
    subtitle: '6 QHD displays',
    Illustration: MonitorIllustration,
    message: 'Need 6 Office Monitor 27-inch QHD.',
  },
  {
    title: 'USB-C 65W Docks',
    subtitle: '8 lab dock stations',
    Illustration: DockIllustration,
    message: 'Need 8 USB-C 65W Docks with HDMI.',
  },
  {
    title: 'My own request',
    subtitle: 'Start with a blank prompt',
    Illustration: CustomRequestIllustration,
    message: null,
  },
];

const FIELD_LABELS = {
  itemName: 'Item',
  quantity: 'Quantity',
  estimatedUnitPrice: 'Unit budget',
  requestedBy: 'Requester',
  requiredDeliveryDate: 'Delivery date',
  title: 'Request title',
  description: 'Description',
  justification: 'Justification',
};

const LETTER_DELAY_MS = 4;
const VOICE_WORKER_TIMEOUT_MS = 20000;
const VOICE_TRANSCRIPTION_TIMEOUT_MS = 25000;

function getVoiceErrorMessage(error) {
  const name = error?.name || '';
  if (error?.status === 503) {
    return 'Voice service is not configured. Check the LiveKit voice settings and worker.';
  }
  if (['NotAllowedError', 'PermissionDeniedError', 'PermissionDenied'].includes(name)) {
    return 'Microphone access was denied. Allow microphone access for this site, then try again.';
  }
  if (['NotFoundError', 'DevicesNotFoundError', 'NoDeviceFound'].includes(name)) {
    return 'No microphone was found. Connect a microphone and try again.';
  }
  if (['NotReadableError', 'TrackStartError'].includes(name)) {
    return 'The microphone could not start. Close other apps using it and try again.';
  }
  if (['BrowserNotSupportedError', 'DeviceUnsupportedError'].includes(name)) {
    return 'This browser does not support microphone capture. Try a current version of Chrome or Edge.';
  }
  return 'Could not connect to voice. Check your microphone permission and internet connection, then try again.';
}

const CORE_FIELDS = [
  'itemName',
  'quantity',
  'estimatedUnitPrice',
  'requestedBy',
  'requiredDeliveryDate',
];

function getTimeGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

function computeMissing(d) {
  const missing = [];
  if (!d.itemName || d.itemName.trim().length < 2) missing.push('itemName');
  if (!d.quantity || !Number.isInteger(Number(d.quantity)) || Number(d.quantity) < 1) missing.push('quantity');
  if (!d.estimatedUnitPrice || Number(d.estimatedUnitPrice) <= 0) missing.push('estimatedUnitPrice');
  if (!d.requestedBy || d.requestedBy.trim().length < 2) missing.push('requestedBy');
  if (!d.requiredDeliveryDate) missing.push('requiredDeliveryDate');
  return missing;
}

function buildLocalPrompt(d, dbContext) {
  const qty = Number(d.quantity);
  const up = Number(d.estimatedUnitPrice);
  const total = qty * up;
  const specs =
    Array.isArray(d.specifications) && d.specifications.length > 0
      ? d.specifications.join(', ')
      : 'Standard enterprise spec';
  const inv = dbContext?.inventory_match;
  const stockNote = inv
    ? `Inventory record (${inv.sku}): ${inv.freeQuantity} free units.`
    : 'Inventory availability is unverified.';
  const catNote =
    dbContext?.matching_offers_count > 0
      ? `Catalogue match: ${dbContext.active_vendors_count} active suppliers (${dbContext.matching_offers_count} item-level verified offers; specifications and delivery still need validation).`
      : 'Catalogue match checked.';
  const evidence = dbContext ? ` [Database context — ${stockNote} ${catNote}]` : '';
  return `Procure ${qty} units of ${d.itemName} (${d.category || 'IT Infrastructure'}) requiring [${specs}] (Requested by ${d.requestedBy}) needed by ${d.requiredDeliveryDate}. Budget ceiling: ${formatCurrency(up, false, d.currency || 'INR')}/unit (Total ${formatCurrency(total, false, d.currency || 'INR')}).${evidence}`;
}

export default function IntakeChatPanel({
  mode = 'chat',
  directForm,
  onConfirmAndLaunch,
  onLoadIntoForm,
  onSwitchToForm,
  modeSwitcher,
  initialPrompt = '',
}) {
  const inputId = useId();
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState({ currency: 'INR', category: 'IT Infrastructure', specifications: [] });
  const [dbContext, setDbContext] = useState(null);
  const [missingFields, setMissingFields] = useState(CORE_FIELDS);
  const [stage, setStage] = useState('gathering');
  const [finalPrompt, setFinalPrompt] = useState('');
  const [quickReplies, setQuickReplies] = useState([]);
  const [validationIssues, setValidationIssues] = useState([]);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [input, setInput] = useState(initialPrompt);
  const [streamingStatus, setStreamingStatus] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const conversationRef = useRef(null);
  const followConversationRef = useRef(true);
  const composerRef = useRef(null);
  const initialPromptHandledRef = useRef(false);
  const pendingLettersRef = useRef('');
  const typingTimerRef = useRef(null);
  const typingDoneRef = useRef(null);
  const voiceRoomRef = useRef(null);
  const voiceAttemptRef = useRef(0);
  const voiceReplyRef = useRef(null);
  const voiceAudioRef = useRef(new Set());
  const voiceWorkerTimerRef = useRef(null);
  const voiceTranscriptionTimerRef = useRef(null);
  const localSpeakerActiveRef = useRef(false);
  const [voiceStatus, setVoiceStatus] = useState('off');
  const [voiceError, setVoiceError] = useState('');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voiceAudioBlocked, setVoiceAudioBlocked] = useState(false);

  function clearVoiceTimers() {
    if (voiceWorkerTimerRef.current !== null) window.clearTimeout(voiceWorkerTimerRef.current);
    if (voiceTranscriptionTimerRef.current !== null) window.clearTimeout(voiceTranscriptionTimerRef.current);
    voiceWorkerTimerRef.current = null;
    voiceTranscriptionTimerRef.current = null;
    localSpeakerActiveRef.current = false;
  }

  function stopTyping() {
    if (typingTimerRef.current !== null) window.clearInterval(typingTimerRef.current);
    typingTimerRef.current = null;
    pendingLettersRef.current = '';
    typingDoneRef.current?.();
    typingDoneRef.current = null;
  }

  function queueLetters(text) {
    if (!text) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStreamingText((previous) => previous + text);
      return;
    }
    pendingLettersRef.current += text;
    if (typingTimerRef.current !== null) return;
    typingTimerRef.current = window.setInterval(() => {
      if (pendingLettersRef.current.length > 0) {
        const piece = Array.from(pendingLettersRef.current).slice(0, 3).join('');
        pendingLettersRef.current = pendingLettersRef.current.slice(piece.length);
        setStreamingText((previous) => previous + piece);
      } else {
        window.clearInterval(typingTimerRef.current);
        typingTimerRef.current = null;
        typingDoneRef.current?.();
        typingDoneRef.current = null;
      }
    }, LETTER_DELAY_MS);
  }

  function finishTyping() {
    if (typingTimerRef.current === null) return Promise.resolve();
    return new Promise((resolve) => { typingDoneRef.current = resolve; });
  }

  useEffect(() => () => stopTyping(), []);

  useEffect(() => () => {
    voiceAttemptRef.current += 1;
    clearVoiceTimers();
    const room = voiceRoomRef.current;
    voiceRoomRef.current = null;
    room?.disconnect();
    voiceAudioRef.current.forEach((audio) => audio.remove());
    voiceAudioRef.current.clear();
  }, []);

  useEffect(() => {
    if (mode !== 'chat') {
      voiceAttemptRef.current += 1;
      clearVoiceTimers();
      const room = voiceRoomRef.current;
      voiceRoomRef.current = null;
      room?.disconnect();
      voiceAudioRef.current.forEach((audio) => audio.remove());
      voiceAudioRef.current.clear();
      setVoiceStatus('off');
      setVoiceError('');
      setVoiceMuted(false);
      setVoiceAudioBlocked(false);
    }
  }, [mode]);

  useEffect(() => {
    if (initialPrompt && !initialPromptHandledRef.current) {
      initialPromptHandledRef.current = true;
      setInput(initialPrompt);
      composerRef.current?.focus();
    }
  }, [initialPrompt]);

  useEffect(() => {
    const conversation = conversationRef.current;
    if (!conversation || !followConversationRef.current) return;
    conversation.scrollTo({
      top: conversation.scrollHeight,
      behavior: streamingText || window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto' : 'smooth',
    });
  }, [messages, streamingText, streamingStatus]);

  function updateDraftField(field, value) {
    const lookupChanged = field === 'itemName' && value !== draft.itemName;
    if (lookupChanged) setDbContext(null);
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
          next.justification = 'Required for planned work and project delivery.';
        }
      }
      const nextMissing = computeMissing(next);
      setMissingFields(nextMissing);
      if (nextMissing.length === 0) {
        setStage('confirming');
        setFinalPrompt(buildLocalPrompt(next, lookupChanged ? null : dbContext));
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
      const hydrated = {
        ...confirmedDraft,
        title:
          confirmedDraft.title && confirmedDraft.title.trim().length >= 3
            ? confirmedDraft.title
            : `${qty}x ${confirmedDraft.itemName}`,
        description:
          promptText ||
          confirmedDraft.description ||
          `Procure ${qty} units of ${confirmedDraft.itemName}.`,
        justification:
          confirmedDraft.justification && confirmedDraft.justification.trim().length >= 5
            ? confirmedDraft.justification
            : 'Required for planned work and project delivery.',
      };
      await onConfirmAndLaunch(hydrated);
    } catch (err) {
      toast.error(err.message || 'Could not submit confirmed request.');
      setSubmitting(false);
    }
  }

  async function sendMessage(textToSend) {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || sending || submitting) return '';

    const nextMessages = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextMessages);
    setInput('');
    if (composerRef.current) composerRef.current.style.height = 'auto';
    setSending(true);
    followConversationRef.current = true;
    setStreamingStatus('Thinking…');
    stopTyping();
    setStreamingText('');

    try {
      const apiMessages = nextMessages.filter((message) => !message.error)
        .map(({ role, content }) => ({ role, content }));
      const res = await streamIntakeChat(apiMessages, draft, (event) => {
        if (event.type === 'status') {
          setStreamingStatus(event.message || '');
        } else if (event.type === 'db_context') {
          setDbContext(event.db_context || null);
        } else if (event.type === 'delta') {
          setStreamingStatus('');
          queueLetters(event.text || '');
        }
      });

      await finishTyping();
      setStreamingStatus('');
      setStreamingText('');
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply }]);
      setDraft(res.draft || {});
      setDbContext(res.db_context || null);
      setMissingFields(res.missing_fields || []);
      setStage(res.stage || 'gathering');
      setFinalPrompt(res.final_prompt || '');
      setQuickReplies(Array.isArray(res.quick_replies) ? res.quick_replies : []);
      setValidationIssues(Array.isArray(res.validation_issues) ? res.validation_issues : []);

      if (res.stage === 'confirmed' && res.ready_to_submit) {
        setShowConfirmModal(false);
        toast.success('Details confirmed! Submitting & starting agents…');
        await submitConfirmed(res.draft, res.final_prompt);
      }
      return res.reply || '';
    } catch (err) {
      stopTyping();
      setStreamingStatus('');
      setStreamingText('');
      toast.error(err.message || 'Intake assistant failed.');
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', error: true, content: err.message || 'Could not reach intake assistant.' },
      ]);
      return 'I could not process that. Please try again.';
    } finally {
      setSending(false);
    }
  }

  voiceReplyRef.current = sendMessage;

  function stopVoice() {
    voiceAttemptRef.current += 1;
    clearVoiceTimers();
    const room = voiceRoomRef.current;
    voiceRoomRef.current = null;
    room?.disconnect();
    voiceAudioRef.current.forEach((audio) => audio.remove());
    voiceAudioRef.current.clear();
    setVoiceStatus('off');
    setVoiceError('');
    setVoiceMuted(false);
    setVoiceAudioBlocked(false);
  }

  async function startVoice() {
    if (!['off', 'error'].includes(voiceStatus) || sending || submitting) return;
    if (voiceStatus === 'error') stopVoice();
    setVoiceError('');
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setVoiceStatus('error');
      setVoiceError('Microphone access requires a supported browser on localhost or HTTPS.');
      return;
    }
    const attempt = ++voiceAttemptRef.current;
    setVoiceStatus('connecting');
    let room;
    try {
      const { Room, RoomEvent, Track } = await import('livekit-client');
      const { url, token } = await createVoiceSession();
      if (voiceAttemptRef.current !== attempt) return;
      room = new Room({ adaptiveStream: true });
      voiceRoomRef.current = room;
      room.registerRpcMethod('procurepilot.intake', async ({ payload }) => {
        if (voiceRoomRef.current !== room) return '';
        clearVoiceTimers();
        setVoiceError('');
        setVoiceStatus('thinking');
        const reply = await voiceReplyRef.current(payload.slice(0, 4000));
        if (voiceRoomRef.current === room) setVoiceStatus('listening');
        return reply || 'Please wait for the current reply to finish, then try again.';
      });
      room.on(RoomEvent.TrackSubscribed, (track) => {
        if (voiceRoomRef.current !== room || track.kind !== Track.Kind.Audio) return;
        const audio = track.attach();
        audio.autoplay = true;
        audio.style.display = 'none';
        document.body.appendChild(audio);
        voiceAudioRef.current.add(audio);
      });
      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        if (track.kind !== Track.Kind.Audio) return;
        track.detach().forEach((audio) => {
          audio.remove();
          voiceAudioRef.current.delete(audio);
        });
      });
      room.on(RoomEvent.ParticipantConnected, () => {
        if (voiceRoomRef.current !== room) return;
        if (voiceWorkerTimerRef.current !== null) window.clearTimeout(voiceWorkerTimerRef.current);
        voiceWorkerTimerRef.current = null;
        setVoiceError('');
        setVoiceStatus('listening');
      });
      room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
        if (voiceRoomRef.current !== room) return;
        const localSpeakerActive = speakers.some((participant) => participant.isLocal);
        const remoteSpeakerActive = speakers.some((participant) => !participant.isLocal);
        if (localSpeakerActive && !localSpeakerActiveRef.current) {
          if (voiceTranscriptionTimerRef.current !== null) window.clearTimeout(voiceTranscriptionTimerRef.current);
          voiceTranscriptionTimerRef.current = window.setTimeout(() => {
            if (voiceRoomRef.current === room) {
              setVoiceStatus('error');
              setVoiceError('I could not recognize that speech. Check the microphone and try speaking again.');
            }
          }, VOICE_TRANSCRIPTION_TIMEOUT_MS);
        }
        localSpeakerActiveRef.current = localSpeakerActive;
        if (remoteSpeakerActive) setVoiceStatus('speaking');
        else if (localSpeakerActive) setVoiceStatus('listening');
        else setVoiceStatus((previous) => previous === 'speaking' ? 'listening' : previous);
      });
      room.on(RoomEvent.Disconnected, () => {
        if (voiceRoomRef.current === room) stopVoice();
      });
      await room.connect(url, token);
      if (voiceAttemptRef.current !== attempt) {
        room.disconnect();
        return;
      }
      try {
        await room.startAudio();
        setVoiceAudioBlocked(false);
      } catch {
        setVoiceAudioBlocked(true);
      }
      await room.localParticipant.setMicrophoneEnabled(true);
      if (voiceAttemptRef.current !== attempt) {
        room.disconnect();
        return;
      }
      if (room.remoteParticipants.size) {
        setVoiceStatus('listening');
      } else {
        setVoiceStatus('waiting');
        voiceWorkerTimerRef.current = window.setTimeout(() => {
          if (voiceRoomRef.current === room && room.remoteParticipants.size === 0) {
            setVoiceStatus('error');
            setVoiceError('The voice worker did not join. Start the local ProcurePilot voice worker and retry.');
          }
        }, VOICE_WORKER_TIMEOUT_MS);
      }
    } catch (error) {
      clearVoiceTimers();
      room?.disconnect();
      if (voiceRoomRef.current === room) voiceRoomRef.current = null;
      setVoiceStatus('error');
      setVoiceError(getVoiceErrorMessage(error));
      setVoiceMuted(false);
      setVoiceAudioBlocked(false);
    }
  }

  async function toggleVoiceMic() {
    const room = voiceRoomRef.current;
    if (!room) return;
    try {
      await room.localParticipant.setMicrophoneEnabled(voiceMuted);
      setVoiceMuted(!voiceMuted);
    } catch (error) {
      setVoiceStatus('error');
      setVoiceError(getVoiceErrorMessage(error));
    }
  }

  async function enableVoiceAudio() {
    try {
      await voiceRoomRef.current?.startAudio();
      setVoiceAudioBlocked(false);
    } catch {
      toast.error('Browser audio is blocked. Check site sound permission and try again.');
    }
  }

  function resetChat() {
    stopVoice();
    stopTyping();
    setMessages([]);
    setDraft({ currency: 'INR', category: 'IT Infrastructure', specifications: [] });
    setDbContext(null);
    setMissingFields(CORE_FIELDS);
    setStage('gathering');
    setFinalPrompt('');
    setQuickReplies([]);
    setValidationIssues([]);
    setShowConfirmModal(false);
    setStreamingStatus('');
    setStreamingText('');
    setInput('');
    if (composerRef.current) composerRef.current.style.height = 'auto';
    followConversationRef.current = true;
  }

  function handleQuickReplyClick(chip) {
    if (sending || submitting) return;
    if (chip === 'Confirm & launch' && stage === 'confirming' && finalPrompt) {
      setShowConfirmModal(true);
      return;
    }
    const prefillMap = {
      'Change quantity': 'Change quantity to ',
      'Update unit budget': `Update unit budget to ${draft.currency === 'USD' ? 'USD ' : '₹'}`,
      'Edit delivery date': 'Change delivery date to ',
    };
    if (prefillMap[chip]) {
      setInput(prefillMap[chip]);
      window.requestAnimationFrame(() => composerRef.current?.focus());
      return;
    }
    sendMessage(chip);
  }

  const collectedCount = Math.max(
    0,
    CORE_FIELDS.length - missingFields.filter((f) => CORE_FIELDS.includes(f)).length
  );
  const estTotal =
    draft.quantity && draft.estimatedUnitPrice
      ? Number(draft.quantity) * Number(draft.estimatedUnitPrice)
      : 0;
  const progress = Math.round((collectedCount / CORE_FIELDS.length) * 100);
  const stageLabel = submitting ? 'Launching workflow' : sending ? 'Agent working'
    : stage === 'confirming' ? 'Ready for review' : 'Collecting details';

  const isEmptyWelcome = messages.length === 0 && !sending;

  const composerCard = (
    <div className="w-full max-w-[680px] mx-auto">
      {voiceStatus !== 'off' && (
        <div className="intake-voice-bar" role="status" aria-live="polite">
          <span className={`intake-voice-orb is-${voiceStatus}`} aria-hidden="true"><span /><span /><span /><span /></span>
          <span className="intake-voice-label">
            <strong>Voice assistant</strong>
            <small>{voiceStatus === 'error' ? voiceError : voiceAudioBlocked ? 'Tap sound to hear replies' : voiceMuted ? 'Microphone paused' : voiceStatus === 'waiting' ? 'Waiting for voice worker…' : voiceStatus === 'thinking' ? 'Processing your request…' : voiceStatus === 'speaking' ? 'Speaking…' : voiceStatus === 'connecting' ? 'Connecting…' : 'Listening to you…'}</small>
          </span>
          {voiceAudioBlocked && <button type="button" className="intake-voice-action" onClick={enableVoiceAudio} aria-label="Enable voice audio"><Volume2 className="h-4 w-4" /></button>}
          <button type="button" className="intake-voice-action" onClick={toggleVoiceMic} disabled={voiceStatus === 'connecting'} aria-label={voiceMuted ? 'Unmute microphone' : 'Mute microphone'}>
            {voiceMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <button type="button" className="intake-voice-action is-end" onClick={stopVoice} aria-label="End voice conversation"><PhoneOff className="h-4 w-4" /></button>
        </div>
      )}

      <div className="pp-halo-frame">
        <form
          onSubmit={(event) => { event.preventDefault(); sendMessage(); }}
          className="overflow-hidden rounded-[22px] bg-white"
        >
          <div className="px-4 pt-3.5 pb-2">
            <label htmlFor={inputId} className="sr-only">Describe your purchase request or reply to the assistant</label>
            <textarea
              ref={composerRef}
              id={inputId}
              rows={isEmptyWelcome ? 2 : 1}
              maxLength={4000}
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                event.target.style.height = 'auto';
                event.target.style.height = `${Math.min(event.target.scrollHeight, 120)}px`;
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  if (!event.nativeEvent.isComposing) sendMessage();
                }
              }}
              placeholder={
                stage === 'confirming'
                  ? 'Ask for a change or review the request…'
                  : 'Describe what your team needs — e.g. 10 business laptops with 16GB RAM, budget ₹75k/unit, delivery next month…'
              }
              disabled={sending || submitting}
              className="w-full resize-none bg-transparent text-sm leading-relaxed text-[#16231E] placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2 px-3.5 pb-3 pt-1">
            <div className="flex items-center gap-1.5">
              {onSwitchToForm && (
                <button
                  type="button"
                  onClick={onSwitchToForm}
                  title="Switch to Direct Form"
                  aria-label="Switch to Direct Form"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-slate-600 transition-colors hover:bg-[#F1F5F9] hover:text-[#16231E]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              )}
              <span className="hidden rounded-full border border-[#E8EDF5] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-slate-500 sm:inline-flex">
                {draft.currency || 'INR'} · {draft.category || 'IT Infrastructure'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={voiceStatus === 'off' || voiceStatus === 'error' ? startVoice : stopVoice}
                disabled={sending || submitting}
                aria-label={voiceStatus === 'off' || voiceStatus === 'error' ? 'Start voice conversation' : 'End voice conversation'}
                title={voiceStatus === 'off' || voiceStatus === 'error' ? 'Talk to the assistant' : 'End voice conversation'}
                className={`flex h-8 w-8 items-center justify-center rounded-full border transition-all duration-150 ${
                  voiceStatus !== 'off'
                    ? 'border-transparent bg-gradient-to-br from-[#175240] to-[#175240] text-white shadow-sm'
                    : 'border-[#E2E8F0] bg-white text-slate-600 hover:bg-[#F1F5F9] hover:text-[#16231E]'
                }`}
              >
                {voiceStatus === 'connecting' ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>

              <button
                type="submit"
                disabled={sending || submitting || !input.trim()}
                aria-label="Send message"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#175240] text-white shadow-[0_3px_10px_rgba(23,82,64,0.28)] transition-all duration-150 hover:bg-[#134234] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none"
              >
                {sending ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );

  return (
    <>
      <div className="sr-only" role="status" aria-live="polite">
        {!sending && messages.at(-1)?.role === 'assistant' ? messages.at(-1).content : ''}
      </div>
      <section className="intake-shell" aria-label="New purchase request">
        <header className="intake-header">
          <div className="intake-brand">
            <IntakeAssistantMark className="h-10 w-10 shrink-0 drop-shadow-[0_4px_12px_rgba(23,82,64,0.22)]" />
            <div><span>PROCUREMENT INTAKE</span><h2>ProcurePilot Assistant</h2></div>
          </div>

          <div className="intake-header-actions">
            <span className={`intake-state-pill ${mode === 'chat' && sending ? 'is-working' : ''}`} role="status">
              <span className="intake-state-dot" />{mode === 'form' ? 'Direct form' : stageLabel}
            </span>
            {mode === 'chat' && stage === 'confirming' && finalPrompt && (
              <button
                type="button"
                onClick={() => setShowConfirmModal(true)}
                className="intake-review-button"
              >
                <FileCheck2 className="h-4 w-4" />
                Review request
              </button>
            )}
            {mode === 'chat' && (
              <details className="intake-brief">
                <summary>Brief <span>{collectedCount}/{CORE_FIELDS.length}</span></summary>
                <div className="intake-brief-panel">
                  <strong>Request details</strong>
                  <div className="intake-progress-track" role="progressbar" aria-valuenow={collectedCount} aria-valuemin={0} aria-valuemax={CORE_FIELDS.length} aria-label="Required request details captured">
                    <span style={{ width: `${progress}%` }} />
                  </div>
                  <dl className="intake-detail-list">
                    {CORE_FIELDS.map((field) => {
                      const value = field === 'estimatedUnitPrice' && draft[field]
                        ? formatCurrency(Number(draft[field]), false, draft.currency || 'INR') : draft[field];
                      return <div key={field}><dt>{FIELD_LABELS[field]}</dt><dd className={value ? '' : 'is-missing'}>{value || 'Not provided'}</dd></div>;
                    })}
                  </dl>
                  {estTotal > 0 && <div className="intake-budget"><span>Estimated total</span><strong>{formatCurrency(estTotal, false, draft.currency || 'INR')}</strong></div>}
                  {dbContext && <div className="intake-brief-sources">
                    <p><Boxes className="h-4 w-4" />{dbContext.inventory_match ? `${dbContext.inventory_match.freeQuantity} units in inventory` : 'Inventory not verified'}</p>
                    <p><Store className="h-4 w-4" />{dbContext.matching_offers_count} item-level offers</p>
                  </div>}
                </div>
              </details>
            )}
            {modeSwitcher}
            {mode === 'chat' && messages.length > 0 && (
              <button
                type="button"
                onClick={resetChat}
                disabled={sending || submitting}
                className="intake-reset-button"
                aria-label="Start a new conversation"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>

        {mode === 'form' ? directForm : (
          <div className="intake-conversation" role="tabpanel" aria-label="Chat with procurement assistant">
            {isEmptyWelcome ? (
              <div className="flex-1 overflow-y-auto px-5 py-8 sm:px-8">
                <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
                  {/* Centerpiece Breathing Orbit Animation + Greeting */}
                  <div className="intake-orbit" aria-hidden="true">
                    {Array.from({ length: 6 }, (_, i) => (
                      <span key={i} />
                    ))}
                  </div>
                  <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#16231E] sm:text-4xl">
                    {getTimeGreeting()}, how can we help you procure?
                  </h1>
                  <p className="mt-2.5 max-w-lg text-sm text-slate-500">
                    Tell us what your team needs. The assistant organizes the details, checks saved stock and supplier offers, and prepares a request for review.
                  </p>

                  {/* Signature Halo Composer */}
                  <div className="mt-7 w-full text-left">
                    {composerCard}
                  </div>

                  {/* 4 Visual Starter Cards with Bespoke SVG Illustrations */}
                  <div className="mt-8 grid w-full max-w-4xl grid-cols-1 gap-3.5 text-left sm:grid-cols-2 lg:grid-cols-4">
                    {STARTER_CARDS.map((card) => {
                      const Illustration = card.Illustration;
                      return (
                        <button
                          key={card.title}
                          type="button"
                          onClick={() =>
                            card.message ? sendMessage(card.message) : composerRef.current?.focus()
                          }
                          className="pp-card-interactive group flex flex-col overflow-hidden rounded-2xl border border-[#E5EAE7] bg-white p-2 text-left"
                        >
                          <div className="h-24 w-full overflow-hidden rounded-xl">
                            <Illustration className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:group-hover:scale-100" />
                          </div>
                          <div className="flex items-center justify-between px-1.5 pt-2.5 pb-1">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-[#16231E]">{card.title}</p>
                              <p className="truncate text-[11px] text-slate-500">{card.subtitle}</p>
                            </div>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#175240]" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="intake-workspace">
                <div className="intake-chat-column">
                  <div
                    ref={conversationRef}
                    className="intake-scroll"
                    role="log"
                    aria-live="off"
                    aria-label="Intake assistant conversation"
                    onScroll={(event) => {
                      const pane = event.currentTarget;
                      followConversationRef.current = pane.scrollHeight - pane.scrollTop - pane.clientHeight < 100;
                    }}
                  >
                    <div className="intake-thread">
                      {messages.map((msg, idx) => (
                        <div
                          key={idx}
                          className={`intake-message ${msg.role === 'user' ? 'is-user' : 'is-agent'}`}
                        >
                          {msg.role === 'assistant' && (
                            <IntakeAssistantMark className="h-8 w-8 shrink-0" />
                          )}
                          <div className="intake-message-body">
                            <span className="intake-message-author">{msg.role === 'user' ? 'You' : 'ProcurePilot specialist'}</span>
                            <div className={`intake-bubble ${msg.error ? 'is-error' : ''}`}>{msg.content}</div>
                          </div>
                          {msg.role === 'user' && (
                            <span className="intake-avatar is-user">
                              <User className="h-4 w-4" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                      ))}

                      {sending && (
                        <div className="intake-message is-agent">
                          <IntakeAssistantMark className="h-8 w-8 shrink-0" />
                          <div className="intake-message-body">
                            <span className="intake-message-author">ProcurePilot specialist</span>
                            <div className="intake-bubble is-streaming">
                              {streamingText ? <span>{streamingText}<span className="intake-caret" aria-hidden="true" /></span>
                                : <span className="intake-thinking"><LoaderCircle className="h-4 w-4" aria-hidden="true" />{streamingStatus || 'Preparing a reply…'}</span>}
                            </div>
                          </div>
                        </div>
                      )}
                      {!sending && stage === 'confirming' && finalPrompt && (
                        <div className="intake-ready-card">
                          <span className="intake-ready-icon"><FileCheck2 className="h-5 w-5" /></span>
                          <div><strong>Purchase brief ready for review</strong><p>Inspect all captured terms or edit any field before launching the procurement agents.</p></div>
                          <button type="button" onClick={() => setShowConfirmModal(true)}>Review & confirm <ArrowRight className="h-4 w-4" /></button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="intake-composer-wrap">
                    {!sending && validationIssues.length > 0 && (
                      <div className="intake-validation-banner mx-auto mb-2.5 max-w-[680px]" role="alert">
                        {validationIssues.join(' ')}
                      </div>
                    )}
                    {!sending && quickReplies.length > 0 && (
                      <div
                        className="intake-quick-replies mx-auto mb-2.5 max-w-[680px]"
                        role="group"
                        aria-label="Suggested quick replies"
                      >
                        {quickReplies.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            disabled={sending || submitting}
                            onClick={() => handleQuickReplyClick(chip)}
                            className={`intake-quick-chip ${chip === 'Confirm & launch' ? 'is-primary' : ''}`}
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}
                    {composerCard}
                    <div className="mx-auto mt-2 flex max-w-[680px] justify-between gap-3 text-[10px] text-slate-400">
                      <span>Enter to send · Shift+Enter for a new line</span>
                      <span>{dbContext ? 'Stock and supplier catalogue checked' : `${input.length} / 4000`}</span>
                    </div>
                  </div>
                </div>

                <aside className="intake-preview-rail" aria-label="Live purchase request preview">
                  <div className="intake-preview-header">
                    <div>
                      <span className="intake-preview-eyebrow">LIVE REQUEST DRAFT</span>
                      <h3>Purchase Brief</h3>
                    </div>
                    <span className={`intake-preview-badge ${stage === 'confirming' ? 'is-ready' : ''}`}>
                      {collectedCount}/{CORE_FIELDS.length} ready
                    </span>
                  </div>

                  <div
                    className="intake-progress-track"
                    role="progressbar"
                    aria-valuenow={collectedCount}
                    aria-valuemin={0}
                    aria-valuemax={CORE_FIELDS.length}
                    aria-label="Purchase request completion progress"
                  >
                    <span style={{ width: `${progress}%` }} />
                  </div>

                  <dl className="intake-detail-list">
                    {CORE_FIELDS.map((field) => {
                      const rawValue = draft[field];
                      const displayValue =
                        field === 'estimatedUnitPrice' && rawValue
                          ? formatCurrency(Number(rawValue), false, draft.currency || 'INR')
                          : field === 'quantity' && rawValue
                            ? `${rawValue} units`
                            : rawValue;
                      return (
                        <div key={field}>
                          <dt>{FIELD_LABELS[field]}</dt>
                          <dd className={displayValue ? '' : 'is-missing'}>{displayValue || 'Needed'}</dd>
                        </div>
                      );
                    })}
                    {draft.deliveryLocation && (
                      <div>
                        <dt>Location</dt>
                        <dd>{draft.deliveryLocation}</dd>
                      </div>
                    )}
                    {draft.specifications?.length > 0 && (
                      <div>
                        <dt>Specs</dt>
                        <dd>{draft.specifications.join(', ')}</dd>
                      </div>
                    )}
                  </dl>

                  {estTotal > 0 && (
                    <div className="intake-budget">
                      <span>Estimated total</span>
                      <strong className="tabular-nums">{formatCurrency(estTotal, false, draft.currency || 'INR')}</strong>
                    </div>
                  )}

                  {dbContext && (
                    <div className="intake-brief-sources">
                      <p>
                        <Boxes className="h-4 w-4 shrink-0" />
                        {dbContext.inventory_match
                          ? `${dbContext.inventory_match.freeQuantity} free units in ${dbContext.inventory_match.storageLocation}`
                          : 'Warehouse stock unverified'}
                      </p>
                      <p>
                        <Store className="h-4 w-4 shrink-0" />
                        {dbContext.matching_offers_count > 0
                          ? `${dbContext.matching_offers_count} verified offers (${dbContext.active_vendors_count} vendors)`
                          : 'Catalogue offers checked on submit'}
                      </p>
                    </div>
                  )}

                  <div className="intake-preview-actions">
                    {stage === 'confirming' && finalPrompt ? (
                      <button
                        type="button"
                        onClick={() => setShowConfirmModal(true)}
                        className="intake-glass-primary w-full justify-center"
                      >
                        <FileCheck2 className="h-4 w-4" />
                        Review & Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onLoadIntoForm(draft)}
                        className="intake-glass-button w-full justify-center"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Open in Direct Form
                      </button>
                    )}
                  </div>
                </aside>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Final Confirmation Pop-Up Modal */}
      <Modal
        isOpen={mode === 'chat' && showConfirmModal}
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
              className="intake-glass-button"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit in Direct Form
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowConfirmModal(false)}
                className="intake-glass-button"
              >
                Back to Chat
              </button>
              <button
                type="button"
                disabled={submitting || missingFields.length > 0}
                onClick={() => submitConfirmed(draft, finalPrompt)}
                className="intake-glass-primary"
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
            <label className="sm:col-span-2 rounded-xl bg-[#F6F8F7] p-3 block">
              <span className="text-[11px] font-semibold text-slate-500">Item Name</span>
              <input
                type="text"
                value={draft.itemName || ''}
                onChange={(e) => updateDraftField('itemName', e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCE3DF] bg-white px-3 py-2 font-semibold text-[#16231E]"
              />
            </label>

            <label className="rounded-xl bg-[#F6F8F7] p-3 block">
              <span className="text-[11px] font-semibold text-slate-500">Quantity</span>
              <input
                type="number"
                min="1"
                value={draft.quantity ?? ''}
                onChange={(e) => updateDraftField('quantity', e.target.value ? Number(e.target.value) : null)}
                className="mt-1 w-full rounded-lg border border-[#DCE3DF] bg-white px-3 py-2 font-semibold text-[#16231E]"
              />
            </label>

            <label className="rounded-xl bg-[#F6F8F7] p-3 block">
              <span className="text-[11px] font-semibold text-slate-500">Unit Price ({draft.currency || 'INR'})</span>
              <input
                type="number"
                min="1"
                value={draft.estimatedUnitPrice ?? ''}
                onChange={(e) =>
                  updateDraftField('estimatedUnitPrice', e.target.value ? Number(e.target.value) : null)
                }
                className="mt-1 w-full rounded-lg border border-[#DCE3DF] bg-white px-3 py-2 font-semibold text-[#16231E]"
              />
            </label>

            <label className="rounded-xl bg-[#F6F8F7] p-3 block">
              <span className="text-[11px] font-semibold text-slate-500">Required Delivery Date</span>
              <input
                type="date"
                value={draft.requiredDeliveryDate || ''}
                onChange={(e) => updateDraftField('requiredDeliveryDate', e.target.value || null)}
                className="mt-1 w-full rounded-lg border border-[#DCE3DF] bg-white px-3 py-2 font-semibold text-[#16231E]"
              />
            </label>

            <label className="rounded-xl bg-[#F6F8F7] p-3 block">
              <span className="text-[11px] font-semibold text-slate-500">Requested By</span>
              <input
                type="text"
                value={draft.requestedBy || ''}
                onChange={(e) => updateDraftField('requestedBy', e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCE3DF] bg-white px-3 py-2 font-semibold text-[#16231E]"
              />
            </label>

            <label className="rounded-xl bg-[#F6F8F7] p-3 block">
              <span className="text-[11px] font-semibold text-slate-500">Delivery City (Optional)</span>
              <input
                type="text"
                value={draft.deliveryLocation || ''}
                placeholder="e.g. Bengaluru, Mumbai"
                onChange={(e) => updateDraftField('deliveryLocation', e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCE3DF] bg-white px-3 py-2 font-semibold text-[#16231E]"
              />
            </label>

            <label className="rounded-xl bg-[#F6F8F7] p-3 block">
              <span className="text-[11px] font-semibold text-slate-500">Business Justification</span>
              <input
                type="text"
                value={draft.justification || ''}
                placeholder="Reason for procurement"
                onChange={(e) => updateDraftField('justification', e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCE3DF] bg-white px-3 py-2 font-semibold text-[#16231E]"
              />
            </label>

            {estTotal > 0 && (
              <div className="sm:col-span-2 flex items-center justify-between rounded-xl bg-[#EAF3EF] px-4 py-2.5">
                <span className="font-semibold text-slate-600">Estimated Total Budget</span>
                <span className="text-sm font-bold text-[#175240] tabular-nums">
                  {formatCurrency(estTotal, false, draft.currency || 'INR')}
                </span>
              </div>
            )}

            {draft.specifications?.length > 0 && (
              <div className="sm:col-span-2 rounded-xl bg-[#F6F8F7] p-3">
                <span className="text-[11px] font-semibold text-slate-500">Specifications</span>
                <p className="mt-1 font-semibold text-[#16231E]">{draft.specifications.join(', ')}</p>
              </div>
            )}
          </div>

          {finalPrompt && (
            <div className="rounded-2xl border border-[#C5E2D4] bg-[#EFFBF8] p-4 space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#134234]">
                Final Generated Input Prompt
              </p>
              <p className="text-xs leading-relaxed text-[#16231E]">{finalPrompt}</p>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
