import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart2,
  Bug,
  Camera,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Copy,
  Delete,
  Hash,
  Heart,
  ImagePlus,
  MessageCircle,
  Mic,
  MicOff,
  Pause,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOff,
  PhoneOutgoing,
  Play,
  Send,
  Shield,
  ShoppingBag,
  Smile,
  Store,
  Trash2,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CoinIcon, DiamondIcon, ProductIcon } from './Icons';
import { CallPhase, formatCallDuration } from './MinimizedCallBar';
import { PRODUCTS } from '../game/data';
import { farmAudio } from '../game/audio';
import {
  AVATAR_FRAMES,
  AVATAR_OPTIONS,
  BugCategory,
  BugReport,
  FARM_STICKERS,
  MessengerThread,
  PhoneContact,
  PlayerPhoneProfile,
  SocialPost,
  SocialPostKind,
  TITLE_OPTIONS,
  buildCompactStateSnapshot,
  calculateFarmValue,
  formatRelativeTime,
  getBugCategoryLabel,
  getBugStatusLabel,
} from '../game/phoneSocial';
import { ProductId, SaveState } from '../game/types';
import {
  DIRECT_MESSAGES_STORAGE_KEY,
  DIRECT_MESSAGES_UPDATED_EVENT,
  DirectMessageRecord,
  GlobalSocialPost,
  loadDirectMessages,
  makeConversationId,
  markConversationRead,
  sendDirectMessage,
  sortGlobalFeedPosts,
} from '../shared/localSocial';
import {
  CallLogEntry,
  DirectMessageItem,
  LUNG_PHONE_NUMBER,
  LUNG_SHORT_DIAL,
  NPC_LUNG_ID,
  buildLungContact,
  derivePhoneNumber,
  findContactByDial,
  formatClockHHMM,
  formatDialDisplay,
  formatMessageTimestamp,
  normalizeDialDigits,
} from '../shared/phoneSystem';
import type { VoiceLinkState } from '../game/voiceCall';

/* ==========================================================================
   1. PHONE CALLS APP (Real Dial Pad + Recents + Contacts + Live WebRTC Call)
   ========================================================================== */
const DIAL_KEYS: Array<{ digit: string; sub: string }> = [
  { digit: '1', sub: '' },
  { digit: '2', sub: 'ABC' },
  { digit: '3', sub: 'DEF' },
  { digit: '4', sub: 'GHI' },
  { digit: '5', sub: 'JKL' },
  { digit: '6', sub: 'MNO' },
  { digit: '7', sub: 'PQRS' },
  { digit: '8', sub: 'TUV' },
  { digit: '9', sub: 'WXYZ' },
  { digit: '*', sub: '' },
  { digit: '0', sub: '+' },
  { digit: '#', sub: '' },
];

export function CallsApp({
  contacts,
  selfPhoneNumber,
  callHistory,
  callContact,
  callPhase,
  callDurationSec,
  callMuted,
  callSpeaker,
  peerHeld,
  voiceLinkState,
  isEn,
  onStartCall,
  onDialNumber,
  onAcceptCall,
  onToggleHold,
  onToggleMute,
  onToggleSpeaker,
  onEndCall,
  onMinimizeCall,
  onClearHistory,
  onOpenChatWithContact,
}: {
  contacts: PhoneContact[];
  selfPhoneNumber: string;
  callHistory: CallLogEntry[];
  callContact: PhoneContact | null;
  callPhase: CallPhase;
  callDurationSec: number;
  callMuted: boolean;
  callSpeaker: boolean;
  peerHeld: boolean;
  voiceLinkState: VoiceLinkState;
  isEn: boolean;
  onStartCall: (contact: PhoneContact) => void;
  onDialNumber: (rawDigits: string) => void;
  onAcceptCall: () => void;
  onToggleHold: () => void;
  onToggleMute: () => void;
  onToggleSpeaker: () => void;
  onEndCall: () => void;
  onMinimizeCall: () => void;
  onClearHistory: () => void;
  onOpenChatWithContact?: (contact: PhoneContact) => void;
}) {
  const [subTab, setSubTab] = useState<'keypad' | 'recents' | 'contacts'>('keypad');
  const [dialInput, setDialInput] = useState('');
  const [copiedSelf, setCopiedSelf] = useState(false);

  const matchedContact = useMemo(
    () => findContactByDial(dialInput, contacts),
    [dialInput, contacts]
  );

  const lungContact = useMemo(
    () => contacts.find((c) => c.id === NPC_LUNG_ID) || buildLungContact(isEn ? 'en' : 'th'),
    [contacts, isEn]
  );

  if (callPhase !== 'idle' && callContact) {
    const isIncoming = callPhase === 'incoming';
    const isOutgoing = callPhase === 'outgoing';
    const isHeld = callPhase === 'held';
    const linkBadge =
      callContact.isAi
        ? isEn
          ? 'AI Voice'
          : 'เสียง AI ลุงมอมแมม'
        : voiceLinkState === 'connected'
          ? 'WebRTC HD'
          : voiceLinkState === 'no_mic'
            ? isEn
              ? 'Listen only'
              : 'โหมดฟังอย่างเดียว'
            : voiceLinkState === 'reconnecting'
              ? isEn
                ? 'Reconnecting'
                : 'กำลังต่อสัญญาณ'
              : isOutgoing
                ? isEn
                  ? 'Dialing...'
                  : 'กำลังโทรออก...'
                : isIncoming
                  ? isEn
                    ? 'Incoming'
                    : 'สายเรียกเข้า'
                  : isEn
                    ? 'Connecting...'
                    : 'กำลังเชื่อมต่อ';

    return (
      <div
        data-testid="active-call-screen"
        className="flex-1 min-h-0 flex flex-col items-center justify-between py-3.5 px-3 rounded-2xl bg-gradient-to-b from-[#1e293b] via-[#0f172a] to-[#020617] border-2 border-[#475569] text-white shadow-xl"
      >
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[10px] font-extrabold tracking-wide">
          <span
            className={`w-2 h-2 rounded-full ${
              isHeld
                ? 'bg-[#fde047]'
                : isIncoming || isOutgoing
                  ? 'bg-[#60a5fa] animate-ping'
                  : 'bg-[#4ade80]'
            }`}
          />
          <span>
            {isIncoming
              ? isEn
                ? 'Incoming Voice Call'
                : 'มีสายเรียกเข้า...'
              : isOutgoing
                ? isEn
                  ? 'Calling...'
                  : 'กำลังเรียกสาย...'
                : isHeld
                  ? peerHeld
                    ? isEn
                      ? 'Held by peer'
                      : 'คู่สายพักสายอยู่'
                    : isEn
                      ? 'Call on Hold'
                      : 'ค้างสาย / พักสายอยู่'
                  : linkBadge}
          </span>
        </div>

        <div className="flex flex-col items-center gap-2 my-1">
          <div className="relative">
            {isIncoming || isOutgoing || callPhase === 'active' ? (
              <span
                className={`absolute -inset-1.5 rounded-full ${
                  isIncoming
                    ? 'bg-[#4ade80]/30 animate-ping'
                    : isOutgoing
                      ? 'bg-[#60a5fa]/30 animate-ping'
                      : 'bg-[#38bdf8]/20 animate-pulse'
                }`}
              />
            ) : null}
            <div
              className="relative w-20 h-20 rounded-full bg-white/15 border-4 flex items-center justify-center text-4xl shadow-lg"
              style={{ borderColor: callContact.frameColor }}
            >
              {callContact.avatar}
            </div>
          </div>
          <div className="text-center">
            <div className="text-base font-extrabold flex items-center justify-center gap-1.5">
              <span>{callContact.name}</span>
              {callContact.isAi ? (
                <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#3d2614] text-[9px] font-black leading-none">
                  AI
                </span>
              ) : null}
            </div>
            <div className="text-[11px] font-mono text-sky-200/90 mt-0.5">
              {callContact.phoneNumber || derivePhoneNumber(callContact.id)}
            </div>
          </div>
          <div className="text-xl font-mono font-bold tabular-nums text-[#86efac]">
            {isIncoming
              ? isEn
                ? 'Ringing...'
                : 'กำลังเรียกเข้า...'
              : isOutgoing
                ? isEn
                  ? 'Waiting...'
                  : 'รอรับสาย...'
                : formatCallDuration(callDurationSec)}
          </div>
          {isHeld ? (
            <div className="text-[10px] font-bold text-[#fde047] bg-[#78350f]/60 px-2.5 py-0.5 rounded-full border border-[#fde047]/40">
              {isEn ? 'Call stays alive if you fold phone' : 'พับโทรศัพท์ได้ สายจะไม่หลุด'}
            </div>
          ) : (
            <div className="text-[9px] font-semibold text-white/60">
              {isEn ? 'Fold phone anytime · Call stays connected' : 'กดย่อ/พับมือถือเพื่อกลับไปทำฟาร์มได้ สายไม่หลุด'}
            </div>
          )}
        </div>

        <div className="w-full flex flex-col gap-2">
          {isIncoming ? (
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={onEndCall}
                className="flex flex-col items-center gap-1 cursor-pointer touch-manipulation active:scale-90 transition"
              >
                <span className="w-13 h-13 rounded-full bg-[#ef4444] flex items-center justify-center shadow-lg">
                  <PhoneOff className="w-5 h-5" />
                </span>
                <span className="text-[10px] font-bold">{isEn ? 'Decline' : 'วางสาย'}</span>
              </button>
              <button
                type="button"
                onClick={onMinimizeCall}
                className="flex flex-col items-center gap-1 cursor-pointer touch-manipulation active:scale-90 transition"
              >
                <span className="w-13 h-13 rounded-full bg-white/15 flex items-center justify-center shadow-lg">
                  <PhoneCall className="w-5 h-5 text-[#38bdf8]" />
                </span>
                <span className="text-[10px] font-bold">{isEn ? 'Fold' : 'พับจอ'}</span>
              </button>
              <button
                type="button"
                onClick={onAcceptCall}
                className="flex flex-col items-center gap-1 cursor-pointer touch-manipulation active:scale-90 transition"
              >
                <span className="w-13 h-13 rounded-full bg-[#22c55e] flex items-center justify-center shadow-lg">
                  <Phone className="w-5 h-5" />
                </span>
                <span className="text-[10px] font-bold">{isEn ? 'Accept' : 'รับสาย'}</span>
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={onToggleMute}
                  disabled={isOutgoing}
                  className={`py-2 rounded-xl flex flex-col items-center gap-0.5 text-[9px] font-bold cursor-pointer touch-manipulation active:scale-95 transition disabled:opacity-40 ${
                    callMuted ? 'bg-[#f59e0b] text-[#3d2614]' : 'bg-white/15 hover:bg-white/25'
                  }`}
                >
                  {callMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  <span>{callMuted ? (isEn ? 'Muted' : 'ปิดไมค์') : isEn ? 'Mute' : 'ไมค์'}</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleHold}
                  disabled={isOutgoing}
                  data-testid="call-hold-btn"
                  className={`py-2 rounded-xl flex flex-col items-center gap-0.5 text-[9px] font-bold cursor-pointer touch-manipulation active:scale-95 transition disabled:opacity-40 ${
                    isHeld ? 'bg-[#fde047] text-[#3d2614]' : 'bg-white/15 hover:bg-white/25'
                  }`}
                >
                  {isHeld ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  <span>{isHeld ? (isEn ? 'Resume' : 'คุยต่อ') : isEn ? 'Hold' : 'พักสาย'}</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleSpeaker}
                  className={`py-2 rounded-xl flex flex-col items-center gap-0.5 text-[9px] font-bold cursor-pointer touch-manipulation active:scale-95 transition ${
                    callSpeaker ? 'bg-[#38bdf8] text-[#082f49]' : 'bg-white/15 hover:bg-white/25'
                  }`}
                >
                  {callSpeaker ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  <span>{isEn ? 'Speaker' : 'ลำโพง'}</span>
                </button>
                <button
                  type="button"
                  onClick={onMinimizeCall}
                  data-testid="call-minimize-btn"
                  className="py-2 rounded-xl bg-white/15 hover:bg-white/25 flex flex-col items-center gap-0.5 text-[9px] font-bold cursor-pointer touch-manipulation active:scale-95 transition"
                >
                  <PhoneCall className="w-4 h-4 text-[#38bdf8]" />
                  <span>{isEn ? 'Fold' : 'พับจอ'}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={onEndCall}
                data-testid="call-end-btn"
                className="w-full py-2.5 rounded-2xl bg-[#ef4444] hover:bg-[#dc2626] font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer touch-manipulation active:scale-95 transition shadow-lg"
              >
                <PhoneOff className="w-4 h-4" />
                <span>{isEn ? 'End Call' : 'วางสาย'}</span>
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  const pressDigit = (d: string) => {
    farmAudio.playDtmfTone(d);
    setDialInput((prev) => normalizeDialDigits(prev + d));
  };

  const handleDialSubmit = () => {
    const clean = normalizeDialDigits(dialInput);
    if (!clean) {
      if (callHistory.length > 0) {
        setDialInput(normalizeDialDigits(callHistory[0].peerPhone));
      }
      return;
    }
    if (matchedContact) {
      onStartCall(matchedContact);
    } else {
      onDialNumber(clean);
    }
  };

  const copySelfNumber = () => {
    try {
      navigator.clipboard?.writeText(selfPhoneNumber);
    } catch {
      // ignore clipboard errors inside restricted iframe
    }
    setCopiedSelf(true);
    window.setTimeout(() => setCopiedSelf(false), 1600);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-1.5">
      {/* Sub-navigation tabs */}
      <div className="grid grid-cols-3 gap-1 bg-[#f4e4c1] p-1 rounded-xl border border-[#c8a372] shrink-0">
        {[
          { id: 'keypad' as const, label: isEn ? 'Keypad' : 'แป้นกด', icon: <Hash className="w-3.5 h-3.5" /> },
          { id: 'recents' as const, label: isEn ? 'Recents' : 'ล่าสุด', icon: <Clock className="w-3.5 h-3.5" /> },
          { id: 'contacts' as const, label: isEn ? 'Contacts' : 'รายชื่อ', icon: <Users className="w-3.5 h-3.5" /> },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            data-testid={`calls-tab-${t.id}`}
            onClick={() => setSubTab(t.id)}
            className={`py-1.5 rounded-lg text-[10px] font-extrabold flex items-center justify-center gap-1 cursor-pointer transition touch-manipulation ${
              subTab === t.id
                ? 'bg-[#63b330] text-white shadow-sm'
                : 'text-[#5c391b] hover:bg-[#faeecf]'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* ---------- KEYPAD TAB ---------- */}
      {subTab === 'keypad' ? (
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-1.5 bg-[#fff8ea] rounded-2xl border-2 border-[#8c5a2b] p-2 shadow-md overflow-y-auto overscroll-contain">
          {/* Own phone number strip */}
          <button
            type="button"
            onClick={copySelfNumber}
            className="w-full px-2.5 py-1 rounded-xl bg-[#f4e4c1] border border-[#c8a372] flex items-center justify-between text-[10px] font-bold text-[#5c391b] cursor-pointer active:scale-[0.99] transition shrink-0"
          >
            <span>{isEn ? 'My Number' : 'เบอร์ของฉัน'}</span>
            <span className="flex items-center gap-1 font-mono font-extrabold text-[#3d2614]">
              {copiedSelf ? (isEn ? 'Copied!' : 'คัดลอกแล้ว!') : selfPhoneNumber}
              {copiedSelf ? <Check className="w-3 h-3 text-[#16a34a]" /> : <Copy className="w-3 h-3 opacity-70" />}
            </span>
          </button>

          {/* Dial Display */}
          <div className="flex flex-col items-center justify-center py-1 min-h-[46px] shrink-0">
            <div
              data-testid="dial-display"
              className="text-xl font-mono font-extrabold tracking-wider text-[#3d2614] min-h-[28px] truncate max-w-full"
            >
              {dialInput ? formatDialDisplay(dialInput) : <span className="text-[#b59c7d] text-sm font-sans font-bold">{isEn ? 'Enter phone number' : 'กดหมายเลขโทรศัพท์'}</span>}
            </div>
            {matchedContact ? (
              <div className="mt-0.5 px-2 py-0.5 rounded-full bg-[#dcfce7] border border-[#16a34a]/40 text-[#166534] text-[10px] font-extrabold flex items-center gap-1">
                <span>{matchedContact.avatar}</span>
                <span>{matchedContact.name}</span>
                {matchedContact.isAi ? (
                  <span className="px-1 rounded bg-amber-400 text-[#3d2614] text-[8px] font-black">AI</span>
                ) : null}
              </div>
            ) : (
              <div className="h-[18px] text-[9px] font-bold text-[#8a6845]">
                {isEn ? `Hotline ${LUNG_SHORT_DIAL}: Uncle Mhom-Maem (AI)` : `สายด่วน ${LUNG_SHORT_DIAL}: ลุงมอมแมม (AI)`}
              </div>
            )}
          </div>

          {/* 3x4 Numeric Keypad */}
          <div className="grid grid-cols-3 gap-1.5 px-1 shrink-0">
            {DIAL_KEYS.map((k) => (
              <button
                key={k.digit}
                type="button"
                data-testid={`dial-key-${k.digit}`}
                onClick={() => pressDigit(k.digit)}
                className="h-11 rounded-2xl bg-white hover:bg-[#fff3d6] active:bg-[#fde68a] border border-[#d6bc94] shadow-sm flex flex-col items-center justify-center cursor-pointer active:scale-95 transition touch-manipulation"
              >
                <span className="text-lg font-extrabold leading-none text-[#3d2614]">{k.digit}</span>
                {k.sub ? (
                  <span className="text-[8px] font-bold tracking-widest text-[#8a6845] leading-none mt-0.5">
                    {k.sub}
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          {/* Action Row: Lung Hotline / Call / Backspace */}
          <div className="grid grid-cols-3 gap-1.5 items-center px-1 pt-0.5 shrink-0">
            <button
              type="button"
              data-testid="quick-dial-lung"
              onClick={() => onStartCall(lungContact)}
              className="h-11 rounded-2xl bg-[#fef3c7] hover:bg-[#fde68a] border border-[#d97706] text-[#92400e] flex flex-col items-center justify-center text-[9px] font-extrabold cursor-pointer active:scale-95 transition touch-manipulation"
              title={LUNG_PHONE_NUMBER}
            >
              <span className="text-base leading-none">🤠</span>
              <span>{LUNG_SHORT_DIAL} AI</span>
            </button>
            <button
              type="button"
              data-testid="dial-call-btn"
              onClick={handleDialSubmit}
              className="h-11 rounded-2xl bg-[#22c55e] hover:bg-[#16a34a] text-white shadow-md flex items-center justify-center gap-1 font-extrabold text-xs cursor-pointer active:scale-95 transition touch-manipulation"
              aria-label={isEn ? 'Call' : 'โทรออก'}
            >
              <Phone className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setDialInput((prev) => prev.slice(0, -1))}
              disabled={!dialInput}
              aria-label="Backspace"
              className="h-11 rounded-2xl bg-[#f4e4c1] hover:bg-[#e9d3a3] border border-[#c8a372] text-[#5c391b] flex items-center justify-center cursor-pointer active:scale-95 transition disabled:opacity-35 touch-manipulation"
            >
              <Delete className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : null}

      {/* ---------- RECENTS TAB ---------- */}
      {subTab === 'recents' ? (
        <div className="flex-1 min-h-0 flex flex-col gap-1.5 bg-[#fff8ea] rounded-2xl border-2 border-[#8c5a2b] p-2.5 shadow-md overflow-y-auto overscroll-contain touch-pan-y">
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#d6bc94]">
            <span className="text-[11px] font-extrabold text-[#5c391b]">
              {isEn ? 'Recent Calls' : 'ประวัติการโทร'}
            </span>
            {callHistory.length > 0 ? (
              <button
                type="button"
                onClick={onClearHistory}
                className="text-[10px] font-bold text-[#b91c1c] flex items-center gap-0.5 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>{isEn ? 'Clear' : 'ล้าง'}</span>
              </button>
            ) : null}
          </div>

          {callHistory.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-[#8a6845] gap-1.5">
              <Clock className="w-7 h-7 opacity-45" />
              <div className="text-xs font-extrabold">{isEn ? 'No call history yet' : 'ยังไม่มีประวัติการโทร'}</div>
              <div className="text-[10px] font-semibold opacity-80">
                {isEn ? 'Dial a friend or Uncle Mhom-Maem (1001)' : 'ลองกดโทรหาเพื่อนหรือสายด่วนลุงมอมแมม (1001)'}
              </div>
            </div>
          ) : (
            callHistory.map((h) => {
              const isMissed = h.outcome === 'missed' || h.outcome === 'declined' || h.outcome === 'unavailable';
              return (
                <div
                  key={h.id}
                  className="rounded-xl bg-white border border-[#d6bc94] px-2.5 py-2 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#fdf3db] border border-[#d6bc94] flex items-center justify-center text-lg shrink-0">
                      {h.peerAvatar}
                    </div>
                    <div className="min-w-0">
                      <div className={`text-xs font-extrabold truncate flex items-center gap-1 ${isMissed ? 'text-[#dc2626]' : 'text-[#3d2614]'}`}>
                        <span className="truncate">{h.peerName}</span>
                        {h.isAi ? (
                          <span className="px-1 rounded bg-amber-400 text-[#3d2614] text-[8px] font-black shrink-0">AI</span>
                        ) : null}
                      </div>
                      <div className="text-[10px] font-bold text-[#7a5638] flex items-center gap-1">
                        {isMissed ? (
                          <PhoneMissed className="w-3 h-3 text-[#dc2626]" />
                        ) : h.direction === 'incoming' ? (
                          <PhoneIncoming className="w-3 h-3 text-[#16a34a]" />
                        ) : (
                          <PhoneOutgoing className="w-3 h-3 text-[#0284c7]" />
                        )}
                        <span className="font-mono">{h.peerPhone}</span>
                        <span>·</span>
                        <span>
                          {h.durationSec > 0
                            ? formatCallDuration(h.durationSec)
                            : formatClockHHMM(h.createdAtMs)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDialNumber(h.peerPhone)}
                    aria-label={`${isEn ? 'Call back' : 'โทรกลับ'} ${h.peerName}`}
                    className="w-8 h-8 rounded-full bg-[#22c55e] hover:bg-[#16a34a] text-white flex items-center justify-center shrink-0 cursor-pointer active:scale-90 transition shadow touch-manipulation"
                  >
                    <Phone className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      ) : null}

      {/* ---------- CONTACTS TAB ---------- */}
      {subTab === 'contacts' ? (
        <div className="flex-1 min-h-0 flex flex-col gap-1.5 bg-[#fff8ea] rounded-2xl border-2 border-[#8c5a2b] p-2.5 shadow-md overflow-y-auto overscroll-contain touch-pan-y">
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#d6bc94]">
            <span className="text-[11px] font-extrabold text-[#5c391b]">
              {isEn ? 'Players & Universal AI' : 'ผู้เล่น & บัญชี AI สากล'}
            </span>
            <span className="text-[9px] font-bold text-[#7a5638]">
              {contacts.length} {isEn ? 'contacts' : 'รายชื่อ'}
            </span>
          </div>

          {contacts.map((c) => {
            const phone = c.phoneNumber || derivePhoneNumber(c.id);
            return (
              <div
                key={c.id}
                data-testid={`call-contact-${c.id}`}
                className="rounded-xl bg-white border border-[#d6bc94] px-2.5 py-2 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className="relative w-10 h-10 rounded-full bg-[#fdf3db] border-2 flex items-center justify-center text-xl shrink-0"
                    style={{ borderColor: c.frameColor }}
                  >
                    {c.avatar}
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${
                        c.online ? 'bg-[#22c55e]' : 'bg-[#94a3b8]'
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#3d2614] truncate flex items-center gap-1">
                      <span className="truncate">{c.name}</span>
                      {c.isAi ? (
                        <span className="px-1 py-0.5 rounded bg-amber-400 text-[#3d2614] text-[8px] font-black leading-none shrink-0">
                          AI
                        </span>
                      ) : null}
                    </div>
                    <div className="text-[10px] font-mono font-bold text-[#7a5638] truncate">
                      {phone}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {onOpenChatWithContact ? (
                    <button
                      type="button"
                      onClick={() => onOpenChatWithContact(c)}
                      aria-label={`${isEn ? 'Chat' : 'แชท'} ${c.name}`}
                      className="w-8 h-8 rounded-full bg-[#e0f2fe] hover:bg-[#bae6fd] text-[#0369a1] flex items-center justify-center cursor-pointer active:scale-90 transition touch-manipulation"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onStartCall(c)}
                    aria-label={`${isEn ? 'Call' : 'โทรหา'} ${c.name}`}
                    className="w-8 h-8 rounded-full bg-[#22c55e] hover:bg-[#16a34a] text-white flex items-center justify-center cursor-pointer active:scale-90 transition shadow touch-manipulation"
                  >
                    <Phone className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/* ==========================================================================
   2. MESSENGER / REAL-TIME PLAYER CHAT APP
   ========================================================================== */
export function MessengerApp({
  contacts,
  threads,
  currentUserId,
  currentUserName,
  farmName,
  farmLevel,
  isEn,
  wsConnected,
  serverDmMessages,
  serverDmUnreadByPeer,
  serverDmLastByPeer,
  typingByPeer,
  initialActiveContactId,
  isVisible = true,
  onClearInitialActiveContact,
  onActiveThreadChange,
  onSelectThread,
  onSendMessage,
  onTypingChange,
  onDirectMessagesChanged,
  onStartCall,
}: {
  contacts: PhoneContact[];
  threads: MessengerThread[];
  currentUserId?: string;
  currentUserName?: string;
  farmName: string;
  farmLevel: number;
  isEn: boolean;
  wsConnected?: boolean;
  serverDmMessages?: Record<string, DirectMessageItem[]>;
  serverDmUnreadByPeer?: Record<string, number>;
  serverDmLastByPeer?: Record<string, DirectMessageItem>;
  typingByPeer?: Record<string, boolean>;
  initialActiveContactId?: string | null;
  isVisible?: boolean;
  onClearInitialActiveContact?: () => void;
  onActiveThreadChange?: (contactId: string | null) => void;
  onSelectThread: (contactId: string) => void;
  onSendMessage: (
    contactId: string,
    payload: {
      text: string;
      stickerId?: string;
      invite?: { type: 'visit_farm' | 'buy_stand'; farmName: string; level: number };
    }
  ) => void;
  onTypingChange?: (contactId: string, isTyping: boolean) => void;
  onDirectMessagesChanged?: () => void;
  onStartCall?: (contact: PhoneContact) => void;
}) {
  const [activeContactId, setActiveContactId] = useState<string | null>(initialActiveContactId || null);
  const [draft, setDraft] = useState('');
  const [showStickers, setShowStickers] = useState(false);
  const [recipientSearch, setRecipientSearch] = useState('');
  const [localDirectMessages, setLocalDirectMessages] = useState<DirectMessageRecord[]>(() =>
    loadDirectMessages()
  );
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const bottomSentinelRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const lastDispatchRef = useRef<{ sig: string; atMs: number }>({ sig: '', atMs: 0 });
  const onSelectThreadRef = useRef(onSelectThread);
  onSelectThreadRef.current = onSelectThread;
  const onActiveThreadChangeRef = useRef(onActiveThreadChange);
  onActiveThreadChangeRef.current = onActiveThreadChange;

  const myId = (currentUserId || 'local_player').trim();
  const myName = (currentUserName || farmName || 'ชาวสวน').trim();

  useEffect(() => {
    onActiveThreadChangeRef.current?.(activeContactId);
  }, [activeContactId]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
        typingTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (initialActiveContactId) {
      setActiveContactId(initialActiveContactId);
      onSelectThreadRef.current(initialActiveContactId);
      onClearInitialActiveContact?.();
    }
  }, [initialActiveContactId, onClearInitialActiveContact]);

  // Local fallback cross-tab sync ONLY when WS is disconnected (guest mode)
  useEffect(() => {
    if (wsConnected) return;
    const syncNow = () => {
      setLocalDirectMessages(loadDirectMessages());
      onDirectMessagesChanged?.();
    };
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === DIRECT_MESSAGES_STORAGE_KEY) {
        syncNow();
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(DIRECT_MESSAGES_UPDATED_EVENT, syncNow);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(DIRECT_MESSAGES_UPDATED_EVENT, syncNow);
    };
  }, [wsConnected, onDirectMessagesChanged]);

  // Local fallback read marker when WS is disconnected
  useEffect(() => {
    if (wsConnected || !activeContactId || activeContactId === NPC_LUNG_ID) return;
    const convId = makeConversationId(myId, activeContactId);
    const hasUnread = localDirectMessages.some(
      (m) => m.conversationId === convId && m.receiverId === myId && !m.isRead
    );
    if (hasUnread) {
      const updated = markConversationRead(myId, activeContactId);
      setLocalDirectMessages(updated);
      onDirectMessagesChanged?.();
    }
  }, [wsConnected, activeContactId, localDirectMessages, myId, onDirectMessagesChanged]);

  const activeContact = activeContactId
    ? contacts.find((c) => c.id === activeContactId) || null
    : null;
  const activeThread = activeContactId
    ? threads.find((t) => t.contactId === activeContactId)
    : null;

  const isPlayerContact = (cid: string) => cid !== NPC_LUNG_ID && !cid.startsWith('npc_');

  const activeConversationMessages = useMemo(() => {
    if (!activeContact) return [];
    if (isPlayerContact(activeContact.id)) {
      if (wsConnected && serverDmMessages) {
        const list = serverDmMessages[activeContact.id] || [];
        return list.map((m) => ({
          id: m.id,
          senderId: m.senderId === myId ? 'me' : m.senderId,
          senderName: m.senderName,
          text: m.text,
          stickerId: m.stickerId,
          invite: m.invite,
          createdAtMs: m.createdAtMs,
          status: m.status,
          isRead: m.isRead,
        }));
      }
      const convId = makeConversationId(myId, activeContact.id);
      return localDirectMessages
        .filter((m) => m.conversationId === convId)
        .map((m) => ({
          id: m.id,
          senderId: m.senderId === myId ? 'me' : m.senderId,
          senderName: m.senderName,
          text: m.text,
          stickerId: m.stickerId,
          invite: m.invite,
          createdAtMs: m.timestamp,
          status: m.isRead ? ('read' as const) : ('sent' as const),
          isRead: m.isRead,
        }));
    }
    return (activeThread?.messages || []).map((m) => ({
      ...m,
      senderName: m.senderId === 'me' ? myName : activeContact.name,
      status: 'read' as const,
      isRead: true,
    }));
  }, [activeContact, activeThread?.messages, wsConnected, serverDmMessages, localDirectMessages, myId, myName]);

  const peerIsTyping = Boolean(activeContact && typingByPeer?.[activeContact.id]);

  useEffect(() => {
    if (!isVisible || !activeContactId) return;
    onSelectThreadRef.current(activeContactId);
  }, [isVisible, activeContactId]);

  useEffect(() => {
    if (!isVisible) return;
    const raf = window.requestAnimationFrame(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
      bottomSentinelRef.current?.scrollIntoView({ block: 'end' });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [activeConversationMessages.length, activeContactId, peerIsTyping, isVisible]);

  const openChat = (cid: string) => {
    setActiveContactId(cid);
    setShowStickers(false);
    if (!wsConnected && isPlayerContact(cid)) {
      const updated = markConversationRead(myId, cid);
      setLocalDirectMessages(updated);
      onDirectMessagesChanged?.();
    }
    onSelectThread(cid);
  };

  const dispatchChatPayload = (
    contact: PhoneContact,
    payload: {
      text: string;
      stickerId?: string;
      invite?: { type: 'visit_farm' | 'buy_stand'; farmName: string; level: number };
    }
  ) => {
    const cleanText = payload.text.trim();
    if (!cleanText && !payload.stickerId && !payload.invite) return;
    const now = Date.now();
    const sig = `${contact.id}|${cleanText}|${payload.stickerId || ''}|${payload.invite?.type || ''}`;
    if (lastDispatchRef.current.sig === sig && now - lastDispatchRef.current.atMs < 600) {
      return;
    }
    lastDispatchRef.current = { sig, atMs: now };
    const normalizedPayload = { ...payload, text: cleanText };

    if (isPlayerContact(contact.id)) {
      if (wsConnected) {
        onSendMessage(contact.id, normalizedPayload);
        onTypingChange?.(contact.id, false);
        return;
      }
      const saved = sendDirectMessage({
        senderId: myId,
        senderName: myName,
        receiverId: contact.id,
        receiverName: contact.name,
        text: normalizedPayload.text,
        stickerId: normalizedPayload.stickerId,
        invite: normalizedPayload.invite,
      });
      if (saved) {
        setLocalDirectMessages(loadDirectMessages());
        onDirectMessagesChanged?.();
      }
      return;
    }
    onSendMessage(contact.id, normalizedPayload);
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!activeContact || !isPlayerContact(activeContact.id) || !wsConnected) return;
    onTypingChange?.(activeContact.id, value.trim().length > 0);
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      onTypingChange?.(activeContact.id, false);
    }, 2000);
  };

  if (activeContact) {
    const msgs = activeConversationMessages;
    const sendText = (e: React.FormEvent) => {
      e.preventDefault();
      if (!draft.trim()) return;
      dispatchChatPayload(activeContact, { text: draft.trim() });
      setDraft('');
      if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    };

    return (
      <div className="flex-1 min-h-0 flex flex-col bg-[#fff8ea] rounded-2xl border-2 border-[#8c5a2b] overflow-hidden shadow-md">
        <div className="px-2.5 py-1.5 bg-[#f4e4c1] border-b border-[#c8a372] flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="chat-back-btn"
            onClick={() => setActiveContactId(null)}
            className="w-7 h-7 rounded-lg bg-[#fff8ea] border border-[#8c5a2b]/40 text-[#3d2614] flex items-center justify-center cursor-pointer touch-manipulation"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="text-lg">{activeContact.avatar}</span>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-extrabold text-[#3d2614] truncate flex items-center gap-1">
              <span className="truncate">{activeContact.name}</span>
              {activeContact.isAi ? (
                <span className="px-1 py-0.5 rounded bg-amber-400 text-[#3d2614] text-[8px] font-black leading-none shrink-0">
                  AI
                </span>
              ) : null}
            </div>
            <div className="text-[10px] font-bold text-[#4f8f29] truncate">
              {peerIsTyping
                ? isEn
                  ? 'typing...'
                  : 'กำลังพิมพ์...'
                : activeContact.isAi
                  ? isEn
                    ? `AI Helper · ${LUNG_PHONE_NUMBER}`
                    : `บัญชี AI สากล · ${LUNG_PHONE_NUMBER}`
                  : activeContact.online
                    ? isEn
                      ? 'Online'
                      : 'ออนไลน์'
                    : isEn
                      ? 'Offline'
                      : 'ออฟไลน์'}
            </div>
          </div>
          {onStartCall ? (
            <button
              type="button"
              onClick={() => onStartCall(activeContact)}
              aria-label={isEn ? `Call ${activeContact.name}` : `โทรหา ${activeContact.name}`}
              className="w-8 h-8 rounded-full bg-[#22c55e] hover:bg-[#16a34a] text-white flex items-center justify-center shrink-0 cursor-pointer active:scale-90 transition shadow touch-manipulation"
            >
              <Phone className="w-4 h-4" />
            </button>
          ) : null}
        </div>

        {/* Message List */}
        <div
          ref={scrollRef}
          data-testid="chat-message-list"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] p-2.5 flex flex-col gap-2"
        >
          {msgs.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-xs font-bold text-[#8a6845] py-8 gap-1">
              <MessageCircle className="w-7 h-7 opacity-40" />
              <span>
                {activeContact.isAi
                  ? isEn
                    ? 'Ask Uncle Mhom-Maem (AI) anything about farming!'
                    : 'ทักทายหรือถามเคล็ดลับฟาร์มกับลุงมอมแมม (AI) ได้เลย!'
                  : isEn
                    ? 'No messages yet. Say hello!'
                    : 'ยังไม่มีข้อความ เริ่มทักทายกันได้เลย!'}
              </span>
            </div>
          ) : (
            msgs.map((m) => {
              const isMe = m.senderId === 'me';
              const sticker = m.stickerId
                ? FARM_STICKERS.find((s) => s.id === m.stickerId)
                : null;
              return (
                <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-2.5 py-1.5 text-xs font-bold shadow-sm ${
                      isMe
                        ? 'bg-[#63b330] text-white rounded-br-md'
                        : 'bg-white text-[#3d2614] border border-[#d6bc94] rounded-bl-md'
                    }`}
                  >
                    {sticker ? (
                      <div
                        className="rounded-xl px-2.5 py-1.5 mb-1 flex flex-col items-center border border-black/10"
                        style={{ backgroundColor: sticker.bg }}
                      >
                        <span className="text-3xl leading-none">{sticker.emoji}</span>
                        <span className="text-[10px] font-extrabold text-[#3d2614] mt-0.5">
                          {sticker.label}
                        </span>
                      </div>
                    ) : null}
                    {m.invite ? (
                      <div className="rounded-xl bg-[#fff8dc] border border-[#d97706] px-2.5 py-1.5 mb-1 text-[#3d2614] flex items-center gap-2">
                        <Store className="w-5 h-5 text-[#c2410c] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[11px] font-extrabold truncate">
                            {m.invite.type === 'visit_farm'
                              ? isEn
                                ? `Visit ${m.invite.farmName}`
                                : `ชวนเยี่ยม ${m.invite.farmName}`
                              : isEn
                                ? `Shop at ${m.invite.farmName}`
                                : `แวะซื้อของที่ ${m.invite.farmName}`}
                          </div>
                          <div className="text-[9px] text-[#7a5638]">LV.{m.invite.level}</div>
                        </div>
                      </div>
                    ) : null}
                    {m.text ? <p className="leading-snug break-words">{m.text}</p> : null}
                  </div>
                  <div className="flex items-center gap-1 text-[9px] text-[#8a6845] mt-0.5 px-1">
                    <span className="tabular-nums">{formatMessageTimestamp(m.createdAtMs, isEn)}</span>
                    {isMe ? (
                      m.status === 'read' || m.isRead ? (
                        <CheckCheck className="w-3 h-3 text-[#0284c7]" />
                      ) : m.status === 'delivered' ? (
                        <CheckCheck className="w-3 h-3 text-[#8a6845]" />
                      ) : (
                        <Check className="w-3 h-3 text-[#8a6845]" />
                      )
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
          {peerIsTyping ? (
            <div className="self-start bg-white border border-[#d6bc94] rounded-2xl rounded-bl-md px-3 py-1.5 text-[10px] font-bold text-[#7a5638] animate-pulse">
              {activeContact.avatar} {isEn ? 'typing...' : 'กำลังพิมพ์...'}
            </div>
          ) : null}
          <div ref={bottomSentinelRef} className="h-px shrink-0" />
        </div>

        {/* Sticker Picker Drawer */}
        {showStickers ? (
          <div className="px-2 py-1.5 bg-[#f4e4c1] border-t border-[#c8a372] grid grid-cols-3 gap-1 shrink-0">
            {FARM_STICKERS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  dispatchChatPayload(activeContact, { text: '', stickerId: s.id });
                  setShowStickers(false);
                }}
                className="rounded-xl py-1 px-1 flex flex-col items-center border border-[#8c5a2b]/30 cursor-pointer active:scale-95 transition touch-manipulation"
                style={{ backgroundColor: s.bg }}
              >
                <span className="text-xl leading-none">{s.emoji}</span>
                <span className="text-[9px] font-extrabold text-[#3d2614] truncate">{s.label}</span>
              </button>
            ))}
          </div>
        ) : null}

        {/* Quick Invite Cards Row */}
        <div className="px-2 py-1 bg-[#f8edd5] border-t border-[#d6bc94] flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
          <button
            type="button"
            onClick={() =>
              dispatchChatPayload(activeContact, {
                text: isEn ? 'Come visit my farm!' : 'แวะมาเที่ยวฟาร์มเราสิ!',
                invite: { type: 'visit_farm', farmName, level: farmLevel },
              })
            }
            className="px-2 py-1 rounded-lg bg-[#dcfce7] border border-[#16a34a] text-[#166534] text-[10px] font-extrabold whitespace-nowrap cursor-pointer touch-manipulation"
          >
            + {isEn ? 'Invite Visit' : 'ชวนเยี่ยมฟาร์ม'}
          </button>
          <button
            type="button"
            onClick={() =>
              dispatchChatPayload(activeContact, {
                text: isEn ? 'Check out my roadside stand!' : 'มีของดีวางขายที่แผงแล้วนะ!',
                invite: { type: 'buy_stand', farmName, level: farmLevel },
              })
            }
            className="px-2 py-1 rounded-lg bg-[#fef3c7] border border-[#d97706] text-[#92400e] text-[10px] font-extrabold whitespace-nowrap cursor-pointer touch-manipulation"
          >
            + {isEn ? 'Invite Shop' : 'ชวนดูแผงขาย'}
          </button>
        </div>

        {/* Input Row */}
        <form onSubmit={sendText} className="p-1.5 bg-[#f4e4c1] border-t border-[#c8a372] flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowStickers((v) => !v)}
            className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer touch-manipulation shrink-0 ${
              showStickers
                ? 'bg-[#ffde7a] border-[#6b4226] text-[#3d2614]'
                : 'bg-[#fff8ea] border-[#c8a372] text-[#7a4b25]'
            }`}
            aria-label="Stickers"
          >
            <Smile className="w-4 h-4" />
          </button>
          <input
            type="text"
            data-testid="chat-input"
            value={draft}
            onChange={(e) => handleDraftChange(e.target.value)}
            placeholder={isEn ? 'Type a message...' : 'พิมพ์ข้อความ...'}
            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white border border-[#c8a372] text-xs font-semibold text-[#3d2614] outline-none"
          />
          <button
            type="submit"
            data-testid="chat-send-btn"
            disabled={!draft.trim()}
            className={`w-8 h-8 rounded-xl green-btn text-white flex items-center justify-center touch-manipulation shrink-0 ${
              draft.trim() ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
            }`}
            aria-label="Send"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    );
  }

  const filteredContacts = contacts.filter((c) => {
    const q = recipientSearch.trim().toLowerCase();
    if (!q) return true;
    const phone = (c.phoneNumber || derivePhoneNumber(c.id)).toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.role.toLowerCase().includes(q) ||
      phone.includes(q) ||
      c.id.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-1.5 bg-[#fff8ea] rounded-2xl border-2 border-[#8c5a2b] p-2.5 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] shadow-md">
      <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#d6bc94]">
        <span className="text-[11px] font-extrabold text-[#5c391b] flex items-center gap-1.5">
          <span>{isEn ? 'Chats' : 'แชทผู้เล่น & ลุงมอมแมม'}</span>
          <span
            className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-[#22c55e]' : 'bg-[#94a3b8]'}`}
            title={wsConnected ? (isEn ? 'Real-time connected' : 'เชื่อมต่อเรียลไทม์แล้ว') : isEn ? 'Local mode' : 'โหมดผู้มาเยือน'}
          />
        </span>
        <span className="text-[9px] font-bold text-[#7a5638]">
          {filteredContacts.length} {isEn ? 'users' : 'รายชื่อ'}
        </span>
      </div>
      <input
        type="text"
        value={recipientSearch}
        onChange={(e) => setRecipientSearch(e.target.value)}
        placeholder={isEn ? 'Search name or phone...' : 'ค้นหาชื่อหรือเบอร์โทร...'}
        className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-[#c8a372] text-[11px] font-semibold text-[#3d2614] outline-none shrink-0"
      />
      {filteredContacts.length === 0 ? (
        <div className="text-center py-6 text-xs font-bold text-[#8a6845]">
          {isEn ? 'No matching contacts' : 'ไม่พบรายชื่อที่ค้นหา'}
        </div>
      ) : (
        filteredContacts.map((c) => {
          const isDm = isPlayerContact(c.id);
          const convId = makeConversationId(myId, c.id);
          const srvLast = isDm ? serverDmLastByPeer?.[c.id] : undefined;
          const srvUnread = isDm ? serverDmUnreadByPeer?.[c.id] || 0 : 0;
          const dmMsgs = !wsConnected && isDm ? localDirectMessages.filter((m) => m.conversationId === convId) : [];
          const dmLast = dmMsgs[dmMsgs.length - 1];
          const dmUnread = dmMsgs.filter((m) => m.receiverId === myId && !m.isRead).length;
          const th = threads.find((t) => t.contactId === c.id);

          const last = isDm
            ? wsConnected
              ? srvLast
                ? {
                    text: srvLast.text,
                    stickerId: srvLast.stickerId,
                    invite: srvLast.invite,
                    createdAtMs: srvLast.createdAtMs,
                  }
                : null
              : dmLast
                ? {
                    text: dmLast.text,
                    stickerId: dmLast.stickerId,
                    invite: dmLast.invite,
                    createdAtMs: dmLast.timestamp,
                  }
                : null
            : th?.messages[th.messages.length - 1] || null;
          const unread = isDm ? (wsConnected ? srvUnread : dmUnread) : th?.unread || 0;
          const preview = typingByPeer?.[c.id]
            ? isEn
              ? 'typing...'
              : 'กำลังพิมพ์...'
            : last
              ? last.text ||
                (last.stickerId
                  ? FARM_STICKERS.find((s) => s.id === last.stickerId)?.label || 'Sticker'
                  : last.invite
                    ? isEn
                      ? 'Sent an invite card'
                      : 'ส่งการ์ดคำเชิญ'
                    : '')
              : c.isAi
                ? `${LUNG_PHONE_NUMBER} · ${isEn ? 'Ask anything' : 'คุยได้ตลอดเวลา'}`
                : c.phoneNumber || derivePhoneNumber(c.id);

          return (
            <button
              key={c.id}
              type="button"
              data-testid={`dm-recipient-${c.id}`}
              onClick={() => openChat(c.id)}
              className="w-full rounded-xl bg-white hover:bg-[#fff3d6] border border-[#d6bc94] px-2.5 py-2 flex items-center gap-2 text-left cursor-pointer active:scale-[0.98] transition touch-manipulation"
            >
              <div className="relative text-2xl shrink-0">
                {c.avatar}
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-white ${
                    c.online ? 'bg-[#22c55e]' : 'bg-[#94a3b8]'
                  }`}
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-extrabold text-[#3d2614] truncate flex items-center gap-1">
                    <span className="truncate">{c.name}</span>
                    {c.isAi ? (
                      <span className="px-1 py-0.5 rounded bg-amber-400 text-[#3d2614] text-[8px] font-black leading-none shrink-0">
                        AI
                      </span>
                    ) : null}
                  </span>
                  {last ? (
                    <span className="text-[9px] text-[#8a6845] shrink-0 tabular-nums">
                      {formatClockHHMM(last.createdAtMs)}
                    </span>
                  ) : null}
                </div>
                <div className={`text-[11px] font-semibold truncate ${typingByPeer?.[c.id] ? 'text-[#16a34a]' : 'text-[#7a5638]'}`}>
                  {preview}
                </div>
              </div>
              {unread > 0 ? (
                <span className="min-w-[20px] h-5 px-1 rounded-full bg-[#ef4444] text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums shrink-0">
                  {unread}
                </span>
              ) : null}
            </button>
          );
        })
      )}
    </div>
  );
}

/* ==========================================================================
   3. FARM SOCIAL FEED APP (Photo, Marketplace, Poll + Like/Comment)
   ========================================================================== */
export function SocialFeedApp({
  posts,
  currentUserId,
  state,
  isEn,
  onCaptureScreenshot,
  onCreatePost,
  onToggleLike,
  onAddComment,
  onVotePoll,
  onBuyMarketPost,
}: {
  posts: GlobalSocialPost[];
  currentUserId?: string;
  state: SaveState;
  isEn: boolean;
  onCaptureScreenshot: () => string | null;
  onCreatePost: (input: {
    kind: SocialPostKind;
    caption: string;
    imageDataUrl?: string;
    market?: { productId: ProductId; qty: number; price: number };
    poll?: { question: string; options: string[] };
  }) => { ok: boolean; error?: string };
  onToggleLike: (postId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onVotePoll: (postId: string, optionId: string) => void;
  onBuyMarketPost: (postId: string) => void;
}) {
  const myId = (currentUserId || 'local_player').trim();
  const [composerKind, setComposerKind] = useState<SocialPostKind>('photo');
  const [composerOpen, setComposerOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const barnProducts = useMemo(
    () =>
      (Object.entries(state.inventory || {}) as Array<[ProductId, number]>).filter(
        ([pid, qty]) => qty > 0 && Boolean(PRODUCTS[pid])
      ),
    [state.inventory]
  );

  const [marketPid, setMarketPid] = useState<ProductId>(barnProducts[0]?.[0] || 'wheat');
  const [marketQty, setMarketQty] = useState(1);
  const [marketPrice, setMarketPrice] = useState(15);

  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOpts, setPollOpts] = useState<string[]>(['', '']);

  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const rawUrl = reader.result;
      // Compress uploaded photo to fit cleanly inside localStorage across tabs
      const img = new Image();
      img.onload = () => {
        try {
          const maxW = 640;
          const scale = Math.min(1, maxW / Math.max(1, img.width));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            setPhotoPreview(canvas.toDataURL('image/jpeg', 0.72));
            return;
          }
        } catch {
          // fallback to raw preview
        }
        setPhotoPreview(rawUrl);
      };
      img.onerror = () => setPhotoPreview(rawUrl);
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  const handlePublish = () => {
    setErrorMsg(null);
    if (composerKind === 'photo') {
      if (!photoPreview && !caption.trim()) {
        setErrorMsg(isEn ? 'Add a photo or caption' : 'กรุณาแนบรูปหรือเขียนคำบรรยาย');
        return;
      }
      const res = onCreatePost({
        kind: 'photo',
        caption: caption.trim() || (isEn ? 'Sunny day at my farm!' : 'บรรยากาศฟาร์มวันนี้!'),
        imageDataUrl: photoPreview || undefined,
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Error');
        return;
      }
    } else if (composerKind === 'market') {
      const selected = barnProducts.some(([p]) => p === marketPid)
        ? marketPid
        : barnProducts[0]?.[0];
      if (!selected) {
        setErrorMsg(isEn ? 'No items in Barn to sell' : 'ไม่มีสินค้าในโรงนาให้ลงขาย');
        return;
      }
      const res = onCreatePost({
        kind: 'market',
        caption:
          caption.trim() ||
          (isEn ? `Selling ${PRODUCTS[selected].name}!` : `เปิดขาย ${PRODUCTS[selected].name} สดๆ จากฟาร์ม!`),
        market: { productId: selected, qty: Math.max(1, marketQty), price: Math.max(1, marketPrice) },
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Error');
        return;
      }
    } else {
      const cleanOpts = pollOpts.map((o) => o.trim()).filter(Boolean);
      if (!pollQuestion.trim() || cleanOpts.length < 2) {
        setErrorMsg(isEn ? 'Enter a question and at least 2 options' : 'กรุณากรอกคำถามและตัวเลือกอย่างน้อย 2 ข้อ');
        return;
      }
      const res = onCreatePost({
        kind: 'poll',
        caption: caption.trim() || pollQuestion.trim(),
        poll: { question: pollQuestion.trim(), options: cleanOpts },
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Error');
        return;
      }
    }
    setCaption('');
    setPhotoPreview(null);
    setPollQuestion('');
    setPollOpts(['', '']);
    setComposerOpen(false);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] pr-0.5">
      {/* Composer Toggle Bar */}
      <div className="bg-[#fff8ea] rounded-2xl border-2 border-[#8c5a2b] p-2 shadow-md shrink-0">
        {!composerOpen ? (
          <div className="grid grid-cols-3 gap-1">
            {[
              { id: 'photo' as const, label: isEn ? 'Photo' : 'โพสต์รูป', icon: <Camera className="w-3.5 h-3.5" /> },
              { id: 'market' as const, label: isEn ? 'Sell' : 'ขายของ', icon: <ShoppingBag className="w-3.5 h-3.5" /> },
              { id: 'poll' as const, label: isEn ? 'Poll' : 'สร้างโพล', icon: <BarChart2 className="w-3.5 h-3.5" /> },
            ].map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  setComposerKind(b.id);
                  setErrorMsg(null);
                  setComposerOpen(true);
                }}
                className="py-1.5 px-1.5 rounded-xl bg-[#f4e4c1] hover:bg-[#ffefc9] border border-[#c8a372] text-[11px] font-extrabold text-[#3d2614] flex items-center justify-center gap-1 cursor-pointer touch-manipulation"
              >
                {b.icon}
                <span>{b.label}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-1">
              <div className="flex gap-1">
                {(['photo', 'market', 'poll'] as SocialPostKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setComposerKind(k);
                      setErrorMsg(null);
                    }}
                    className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border cursor-pointer touch-manipulation ${
                      composerKind === k
                        ? 'bg-[#63b330] text-white border-[#2e6612]'
                        : 'bg-[#f4e4c1] text-[#4b2d15] border-[#b08652]'
                    }`}
                  >
                    {k === 'photo'
                      ? isEn ? 'Photo' : 'รูป'
                      : k === 'market'
                        ? isEn ? 'Sell' : 'ขายของ'
                        : isEn ? 'Poll' : 'โพล'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="text-[10px] font-extrabold text-[#b91c1c] cursor-pointer px-1.5"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
            </div>

            {composerKind === 'photo' ? (
              <div className="flex flex-col gap-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const shot = onCaptureScreenshot();
                      if (shot) setPhotoPreview(shot);
                      else setErrorMsg(isEn ? 'Could not capture canvas' : 'แคปหน้าจอฟาร์มไม่สำเร็จ');
                    }}
                    className="green-btn py-1.5 rounded-xl text-[10px] font-extrabold flex items-center justify-center gap-1 cursor-pointer touch-manipulation"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Snap 3D Farm' : 'ถ่ายจอฟาร์ม 3D'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="wood-btn py-1.5 rounded-xl text-[10px] font-extrabold flex items-center justify-center gap-1 cursor-pointer touch-manipulation"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Upload Image' : 'อัปโหลดรูป'}</span>
                  </button>
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />
                </div>
                {photoPreview ? (
                  <img
                    src={photoPreview}
                    alt="Preview"
                    className="w-full h-28 object-cover rounded-xl border border-[#c8a372]"
                  />
                ) : null}
              </div>
            ) : null}

            {composerKind === 'market' ? (
              <div className="flex flex-col gap-1.5">
                {barnProducts.length === 0 ? (
                  <div className="text-[11px] font-bold text-[#9a3412] bg-[#ffedd5] p-2 rounded-xl">
                    {isEn ? 'No products in Barn right now.' : 'ยังไม่มีสินค้าในโรงนาให้ลงขาย'}
                  </div>
                ) : (
                  <>
                    <select
                      value={marketPid}
                      onChange={(e) => setMarketPid(e.target.value as ProductId)}
                      className="w-full px-2 py-1.5 rounded-xl bg-white border border-[#c8a372] text-xs font-bold text-[#3d2614]"
                    >
                      {barnProducts.map(([pid, qty]) => (
                        <option key={pid} value={pid}>
                          {PRODUCTS[pid].name} (มี {qty})
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="text-[10px] font-bold text-[#5c391b] flex flex-col gap-0.5">
                        {isEn ? 'Qty' : 'จำนวน'}
                        <input
                          type="number"
                          min={1}
                          max={Math.max(1, state.inventory[marketPid] || 1)}
                          value={marketQty}
                          onChange={(e) => {
                            const maxStock = Math.max(1, state.inventory[marketPid] || 1);
                            setMarketQty(Math.max(1, Math.min(maxStock, Number(e.target.value) || 1)));
                          }}
                          className="px-2 py-1 rounded-lg bg-white border border-[#c8a372] text-xs font-bold"
                        />
                      </label>
                      <label className="text-[10px] font-bold text-[#5c391b] flex flex-col gap-0.5">
                        {isEn ? 'Price (coins)' : 'ราคา (เหรียญ)'}
                        <input
                          type="number"
                          min={1}
                          value={marketPrice}
                          onChange={(e) => setMarketPrice(Math.max(1, Number(e.target.value) || 1))}
                          className="px-2 py-1 rounded-lg bg-white border border-[#c8a372] text-xs font-bold"
                        />
                      </label>
                    </div>
                    <div className="text-[9.5px] font-bold text-[#92400e] bg-[#fef3c7] border border-[#f59e0b]/60 rounded-lg px-2 py-1">
                      {isEn
                        ? 'Items are immediately deducted from your Barn/Silo when posted to prevent double-spending.'
                        : 'ระบบจะหักสินค้าออกจากโรงนา/ยุ้งฉางทันทีเมื่อโพสต์เพื่อป้องกันการขายซ้ำ'}
                    </div>
                  </>
                )}
              </div>
            ) : null}

            {composerKind === 'poll' ? (
              <div className="flex flex-col gap-1">
                <input
                  type="text"
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  placeholder={isEn ? 'Poll question...' : 'คำถามโพล...'}
                  className="px-2.5 py-1.5 rounded-xl bg-white border border-[#c8a372] text-xs font-bold text-[#3d2614]"
                />
                {pollOpts.map((opt, idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={opt}
                    onChange={(e) => {
                      const next = [...pollOpts];
                      next[idx] = e.target.value;
                      setPollOpts(next);
                    }}
                    placeholder={isEn ? `Option ${idx + 1}` : `ตัวเลือกที่ ${idx + 1}`}
                    className="px-2.5 py-1 rounded-lg bg-white border border-[#d6bc94] text-[11px] font-semibold text-[#3d2614]"
                  />
                ))}
                {pollOpts.length < 4 ? (
                  <button
                    type="button"
                    onClick={() => setPollOpts((p) => [...p, ''])}
                    className="text-[10px] font-extrabold text-[#166534] self-start px-1 cursor-pointer"
                  >
                    + {isEn ? 'Add option' : 'เพิ่มตัวเลือก'}
                  </button>
                ) : null}
              </div>
            ) : null}

            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={isEn ? 'Write a caption...' : 'เขียนคำบรรยาย...'}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-[#c8a372] text-xs font-semibold text-[#3d2614]"
            />
            {errorMsg ? <div className="text-[10px] font-bold text-[#b91c1c]">{errorMsg}</div> : null}
            <button
              type="button"
              onClick={handlePublish}
              className="green-btn py-1.5 rounded-xl text-xs font-extrabold cursor-pointer touch-manipulation"
            >
              {isEn ? 'Publish Post' : 'โพสต์ลงฟีด'}
            </button>
          </div>
        )}
      </div>

      {/* Feed Post Cards */}
      {sortGlobalFeedPosts(posts).map((post) => {
        const totalVotes = post.poll
          ? post.poll.options.reduce((s, o) => s + o.votes, 0)
          : 0;
        const commentsOpen = openCommentsPostId === post.id;

        return (
          <div
            key={post.id}
            className="bg-[#fff8ea] rounded-2xl border-2 border-[#8c5a2b]/80 p-2.5 flex flex-col gap-2 shadow-md shrink-0"
          >
            {post.pinned || post.isAdminOfficial ? (
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#92400e] border-b border-[#c8a372]/50 pb-1">
                <span>
                  {post.pinned ? (isEn ? 'Pinned' : 'ปักหมุด') : ''}
                  {post.pinned && post.isAdminOfficial ? ' · ' : ''}
                  {post.isAdminOfficial ? (isEn ? 'Official Notice' : 'ประกาศทางการ') : ''}
                </span>
              </div>
            ) : null}

            {/* Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-full bg-[#f4e4c1] border border-[#8c5a2b] flex items-center justify-center text-lg shrink-0">
                  {post.authorAvatar}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#3d2614] truncate">{post.authorName}</div>
                  <div className="text-[9px] font-bold text-[#7a5638]">
                    LV.{post.authorLevel} · {formatRelativeTime(post.createdAtMs, isEn)}
                  </div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#f4e4c1] text-[#5c391b] text-[9px] font-extrabold border border-[#c8a372] shrink-0">
                {post.kind === 'photo'
                  ? isEn ? 'Photo' : 'รูป'
                  : post.kind === 'market'
                    ? isEn ? 'Market' : 'ขายของ'
                    : isEn ? 'Poll' : 'โพล'}
              </span>
            </div>

            {/* Caption */}
            {post.caption ? (
              <p className="text-xs font-semibold text-[#3d2614] leading-snug">{post.caption}</p>
            ) : null}

            {/* Photo Content */}
            {post.imageDataUrl ? (
              <img
                src={post.imageDataUrl}
                alt={post.caption}
                className="w-full max-h-48 object-cover rounded-xl border border-[#c8a372]"
              />
            ) : null}

            {/* Market Listing Content */}
            {post.market || post.itemId ? (() => {
              const itemId = (post.itemId || post.market?.productId || 'wheat') as ProductId;
              const itemName = post.itemName || PRODUCTS[itemId]?.name || itemId;
              const qty = post.quantity ?? post.market?.qty ?? 1;
              const priceCoins = post.priceCoins ?? post.market?.price ?? 0;
              const sellerId = post.sellerId || post.authorId;
              const isSold = post.status === 'sold' || Boolean(post.market?.sold);
              const isMine = sellerId === myId;
              const buyerName = post.buyerName || post.market?.buyerName;
              return (
                <div className="rounded-xl bg-[#fef3c7] border-2 border-[#d97706] p-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <ProductIcon id={itemId} className="w-9 h-9 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#3d2614] truncate">
                        {itemName} ×{qty}
                      </div>
                      <div className="text-[11px] font-extrabold text-[#92400e] flex items-center gap-1 tabular-nums">
                        <CoinIcon className="w-3.5 h-3.5" />
                        {priceCoins.toLocaleString()} {isEn ? 'Coins' : 'เหรียญ'}
                      </div>
                    </div>
                  </div>
                  {isSold ? (
                    <span className="px-2.5 py-1 rounded-xl bg-[#d1d5db] text-[#374151] text-[10px] font-extrabold shrink-0 text-center">
                      {isEn ? 'Sold' : 'ขายแล้ว'}
                      {buyerName ? ` · ${buyerName}` : ''}
                    </span>
                  ) : isMine ? (
                    <span className="px-2.5 py-1 rounded-xl bg-[#fde68a] text-[#92400e] text-[10px] font-extrabold shrink-0">
                      {isEn ? 'Your Listing' : 'สินค้าของคุณ'}
                    </span>
                  ) : (
                    <button
                      type="button"
                      data-testid={`btn-buy-post-${post.postId || post.id}`}
                      onClick={() => onBuyMarketPost(post.postId || post.id)}
                      className="green-btn px-3 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer touch-manipulation shrink-0"
                    >
                      {isEn
                        ? `Buy (${priceCoins.toLocaleString()} Coins)`
                        : `ซื้อเลย (${priceCoins.toLocaleString()} Coins)`}
                    </button>
                  )}
                </div>
              );
            })() : null}

            {/* Poll Content */}
            {post.poll ? (
              <div className="flex flex-col gap-1.5 bg-[#f8edd5] rounded-xl p-2 border border-[#d6bc94]">
                <div className="text-[11px] font-extrabold text-[#3d2614]">{post.poll.question}</div>
                {post.poll.options.map((opt) => {
                  const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                  const picked = post.poll?.votedOptionId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onVotePoll(post.id, opt.id)}
                      className={`relative overflow-hidden rounded-xl border px-2.5 py-1.5 text-left text-[11px] font-bold flex items-center justify-between cursor-pointer touch-manipulation ${
                        picked ? 'border-[#16a34a] bg-white' : 'border-[#c8a372] bg-white/80'
                      }`}
                    >
                      <span
                        className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                          picked ? 'bg-[#86efac]/60' : 'bg-[#fde68a]/60'
                        }`}
                        style={{ width: `${post.poll?.votedOptionId ? pct : 0}%` }}
                      />
                      <span className="relative z-10 truncate pr-2">{opt.label}</span>
                      <span className="relative z-10 text-[10px] font-extrabold tabular-nums shrink-0 text-[#3d2614]">
                        {post.poll?.votedOptionId ? `${pct}% (${opt.votes})` : ''}
                      </span>
                    </button>
                  );
                })}
                <div className="text-[9px] font-bold text-[#7a5638] text-right tabular-nums">
                  {totalVotes} {isEn ? 'votes' : 'โหวต'}
                </div>
              </div>
            ) : null}

            {/* Like & Comment Actions */}
            <div className="flex items-center gap-2 pt-1 border-t border-[#e6d5b8]">
              {(() => {
                const isLiked = Array.isArray(post.likedByUserIds)
                  ? post.likedByUserIds.includes(myId)
                  : Boolean(post.likedByMe);
                return (
                  <button
                    type="button"
                    onClick={() => onToggleLike(post.id)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold flex items-center gap-1 cursor-pointer touch-manipulation ${
                      isLiked
                        ? 'bg-[#ffe4e6] text-[#be123c]'
                        : 'bg-[#f4e4c1] text-[#5c391b]'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#e11d48]' : ''}`} />
                    <span className="tabular-nums">{post.likeCount}</span>
                  </button>
                );
              })()}
              <button
                type="button"
                onClick={() => setOpenCommentsPostId(commentsOpen ? null : post.id)}
                className="px-2.5 py-1 rounded-xl bg-[#f4e4c1] text-[#5c391b] text-[11px] font-extrabold flex items-center gap-1 cursor-pointer touch-manipulation"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span className="tabular-nums">{post.comments.length}</span>
              </button>
            </div>

            {/* Comments Drawer */}
            {commentsOpen ? (
              <div className="flex flex-col gap-1.5 pt-1">
                {post.comments.map((cm) => (
                  <div key={cm.id} className="rounded-xl bg-white border border-[#e6d5b8] px-2 py-1 text-[11px]">
                    <span className="font-extrabold text-[#3d2614] mr-1">
                      {cm.authorAvatar} {cm.authorName}:
                    </span>
                    <span className="text-[#5c391b]">{cm.text}</span>
                  </div>
                ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!commentDraft.trim()) return;
                    onAddComment(post.id, commentDraft.trim());
                    setCommentDraft('');
                  }}
                  className="flex gap-1"
                >
                  <input
                    type="text"
                    value={commentDraft}
                    onChange={(e) => setCommentDraft(e.target.value)}
                    placeholder={isEn ? 'Write a comment...' : 'แสดงความคิดเห็น...'}
                    className="flex-1 min-w-0 px-2 py-1 rounded-xl bg-white border border-[#c8a372] text-[11px]"
                  />
                  <button
                    type="submit"
                    className="green-btn px-2.5 py-1 rounded-xl text-[10px] font-extrabold cursor-pointer touch-manipulation"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/* ==========================================================================
   4. ENHANCED PLAYER PROFILE APP
   ========================================================================== */
export function EnhancedProfileApp({
  state,
  profile,
  displayName,
  expPct,
  expNeeded,
  posts,
  adminUnlocked,
  isEn,
  onUpdateProfile,
  onOpenAccount,
  onOpenAdmin,
}: {
  state: SaveState;
  profile: PlayerPhoneProfile;
  displayName: string;
  expPct: number;
  expNeeded: number;
  posts: SocialPost[];
  adminUnlocked: boolean;
  isEn: boolean;
  onUpdateProfile: (next: PlayerPhoneProfile) => void;
  onOpenAccount: () => void;
  onOpenAdmin: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const frameDef = AVATAR_FRAMES.find((f) => f.id === profile.frameId) || AVATAR_FRAMES[0];
  const titleDef = TITLE_OPTIONS.find((t) => t.id === profile.titleId) || TITLE_OPTIONS[0];
  const farmValue = useMemo(() => calculateFarmValue(state), [state]);
  const myPhotos = useMemo(
    () => posts.filter((p) => p.authorId === 'me' && p.imageDataUrl),
    [posts]
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] pr-0.5">
      {/* Hero Card */}
      <div className="bg-[#fff8ea] rounded-2xl border-2 border-[#8c5a2b] p-3 shadow-md flex flex-col gap-2.5">
        <div className="flex items-center gap-3">
          <div
            className={`relative w-16 h-16 rounded-full bg-[#fef3c7] flex items-center justify-center text-3xl shrink-0 shadow-md ${frameDef.ringClass}`}
          >
            {profile.avatar}
            <span
              className="absolute -bottom-1 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold text-white shadow tabular-nums"
              style={{ backgroundColor: frameDef.badgeBg }}
            >
              LV.{state.level}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-extrabold text-[#3d2614] truncate">{displayName}</div>
            <div className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#fef3c7] border border-[#d97706]/60 text-[10px] font-extrabold text-[#92400e] mt-0.5">
              {isEn ? titleDef.en : titleDef.th}
            </div>
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="block mt-1 text-[10px] font-extrabold text-[#0284c7] underline cursor-pointer touch-manipulation"
            >
              {editing
                ? isEn ? 'Done Customizing' : 'เสร็จสิ้น'
                : isEn ? 'Customize Avatar / Frame' : 'แต่งรูปโปรไฟล์ / กรอบ / ฉายา'}
            </button>
          </div>
        </div>

        {/* EXP bar */}
        <div>
          <div className="flex justify-between text-[10px] font-bold text-[#5c391b] mb-0.5 tabular-nums">
            <span>EXP</span>
            <span>
              {Math.round(state.exp).toLocaleString()} / {expNeeded.toLocaleString()} ({expPct}%)
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#dfd0b4] border border-[#9e7448] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#38bdf8] to-[#0284c7]"
              style={{ width: `${expPct}%` }}
            />
          </div>
        </div>

        {/* Customization Panel */}
        {editing ? (
          <div className="flex flex-col gap-2 pt-1.5 border-t border-[#d6bc94]">
            <div>
              <div className="text-[10px] font-extrabold text-[#5c391b] mb-1">
                {isEn ? 'Choose Avatar' : 'เลือกรูปโปรไฟล์'}
              </div>
              <div className="grid grid-cols-5 gap-1">
                {AVATAR_OPTIONS.map((av) => (
                  <button
                    key={av}
                    type="button"
                    onClick={() => onUpdateProfile({ ...profile, avatar: av })}
                    className={`h-9 rounded-xl text-xl flex items-center justify-center border-2 cursor-pointer touch-manipulation ${
                      profile.avatar === av
                        ? 'bg-[#ffde7a] border-[#6b4226]'
                        : 'bg-white border-[#d6bc94]'
                    }`}
                  >
                    {av}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-extrabold text-[#5c391b] mb-1">
                {isEn ? 'Level Avatar Frames' : 'กรอบรูปตามเลเวล'}
              </div>
              <div className="flex flex-wrap gap-1">
                {AVATAR_FRAMES.map((fr) => {
                  const locked = state.level < fr.unlockLevel;
                  return (
                    <button
                      key={fr.id}
                      type="button"
                      disabled={locked}
                      onClick={() => onUpdateProfile({ ...profile, frameId: fr.id })}
                      className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border-2 cursor-pointer disabled:opacity-45 touch-manipulation ${
                        profile.frameId === fr.id
                          ? 'bg-[#63b330] text-white border-[#2e6612]'
                          : 'bg-white text-[#3d2614] border-[#c8a372]'
                      }`}
                    >
                      {isEn ? fr.labelEn : fr.labelTh} {locked ? `(LV.${fr.unlockLevel})` : ''}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-extrabold text-[#5c391b] mb-1">
                {isEn ? 'Player Title' : 'ฉายาผู้เล่น'}
              </div>
              <div className="flex flex-wrap gap-1">
                {TITLE_OPTIONS.map((tl) => {
                  const locked = state.level < tl.unlockLevel;
                  return (
                    <button
                      key={tl.id}
                      type="button"
                      disabled={locked}
                      onClick={() => onUpdateProfile({ ...profile, titleId: tl.id })}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer disabled:opacity-45 touch-manipulation ${
                        profile.titleId === tl.id
                          ? 'bg-[#fef3c7] border-[#d97706] text-[#92400e]'
                          : 'bg-white border-[#d6bc94] text-[#5c391b]'
                      }`}
                    >
                      {isEn ? tl.en : tl.th} {locked ? `(LV.${tl.unlockLevel})` : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {/* Key Farming Stats */}
        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          <div className="rounded-xl bg-[#fef3c7] border border-[#d97706]/40 px-2 py-1.5 flex items-center justify-between font-extrabold text-[#92400e] tabular-nums">
            <span className="flex items-center gap-1"><CoinIcon className="w-3.5 h-3.5" />{isEn ? 'Coins' : 'เหรียญ'}</span>
            <span>{Math.round(state.coins).toLocaleString()}</span>
          </div>
          <div className="rounded-xl bg-[#e0f2fe] border border-[#0284c7]/40 px-2 py-1.5 flex items-center justify-between font-extrabold text-[#075985] tabular-nums">
            <span className="flex items-center gap-1"><DiamondIcon className="w-3.5 h-3.5" />{isEn ? 'Gems' : 'เพชร'}</span>
            <span>{(state.diamonds ?? 0).toLocaleString()}</span>
          </div>
          <div className="rounded-xl bg-white border border-[#d6bc94] px-2 py-1.5">
            <div className="text-[9px] font-bold text-[#7a5638]">{isEn ? 'Harvests' : 'เก็บเกี่ยวรวม'}</div>
            <div className="font-extrabold text-[#166534] tabular-nums">{state.stats.harvests || 0}</div>
          </div>
          <div className="rounded-xl bg-white border border-[#d6bc94] px-2 py-1.5">
            <div className="text-[9px] font-bold text-[#7a5638]">{isEn ? 'Trades & Orders' : 'การขาย/ออเดอร์'}</div>
            <div className="font-extrabold text-[#92400e] tabular-nums">
              {(state.stats.ordersCompleted || 0) + (state.stats.npcTrades || 0)}
            </div>
          </div>
          <div className="col-span-2 rounded-xl bg-[#dcfce7] border border-[#16a34a]/50 px-2.5 py-1.5 flex items-center justify-between font-extrabold text-[#166534] tabular-nums">
            <span>{isEn ? 'Estimated Farm Value' : 'มูลค่าฟาร์มโดยประมาณ'}</span>
            <span>{farmValue.toLocaleString()} 🪙</span>
          </div>
        </div>
      </div>

      {/* Account & Admin Buttons */}
      <div className={`grid ${adminUnlocked ? 'grid-cols-2' : 'grid-cols-1'} gap-1.5 shrink-0`}>
        <button
          type="button"
          onClick={onOpenAccount}
          className="wood-btn py-2 px-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
        >
          <User className="w-4 h-4" />
          <span>{isEn ? 'Cloud Login' : 'บัญชี & คลาวด์'}</span>
        </button>
        {adminUnlocked ? (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="py-2 px-2 rounded-xl text-[11px] font-extrabold border-2 flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation bg-[#7e22ce] border-[#4c1d95] text-white"
          >
            <Shield className="w-4 h-4" />
            <span>{isEn ? 'Admin Panel' : 'แผงแอดมิน'}</span>
          </button>
        ) : null}
      </div>

      {/* Farm Photo Showcase Grid */}
      <div className="bg-[#fff8ea] rounded-2xl border-2 border-[#8c5a2b] p-2.5 shadow-md shrink-0">
        <div className="text-[11px] font-extrabold text-[#5c391b] mb-1.5">
          {isEn ? `My Farm Photos (${myPhotos.length})` : `แกลเลอรีรูปฟาร์มของฉัน (${myPhotos.length})`}
        </div>
        {myPhotos.length === 0 ? (
          <div className="text-center text-[10px] font-bold text-[#8a6845] py-4 rounded-xl border border-dashed border-[#c8a372]">
            {isEn
              ? 'Post a farm screenshot in the Social Feed to showcase it here!'
              : 'ลองถ่ายจอฟาร์มแล้วโพสต์ในแอป "ฟีดฟาร์ม" เพื่อโชว์รูปที่นี่!'}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1">
            {myPhotos.map((p) => (
              <img
                key={p.id}
                src={p.imageDataUrl}
                alt={p.caption}
                className="w-full aspect-square object-cover rounded-lg border border-[#c8a372]"
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ==========================================================================
   5. PLAYER BUG REPORT & SUPPORT APP
   ========================================================================== */
export function BugReportApp({
  state,
  reports,
  isEn,
  onSubmitReport,
}: {
  state: SaveState;
  reports: BugReport[];
  isEn: boolean;
  onSubmitReport: (category: BugCategory, description: string, snapshot?: string) => void;
}) {
  const [category, setCategory] = useState<BugCategory>('3d_glitch');
  const [description, setDescription] = useState('');
  const [attachState, setAttachState] = useState(true);
  const [submittedOk, setSubmittedOk] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    const snap = attachState ? buildCompactStateSnapshot(state) : undefined;
    onSubmitReport(category, description.trim(), snap);
    setDescription('');
    setSubmittedOk(true);
    window.setTimeout(() => setSubmittedOk(false), 2600);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] pr-0.5">
      <form
        onSubmit={handleSubmit}
        className="bg-[#fff8ea] rounded-2xl border-2 border-[#8c5a2b] p-2.5 flex flex-col gap-2 shadow-md shrink-0"
      >
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#3d2614]">
          <Bug className="w-4 h-4 text-[#dc2626]" />
          <span>{isEn ? 'Report a Bug / Support' : 'แจ้งปัญหา / ติดต่อแอดมิน'}</span>
        </div>

        <div className="grid grid-cols-2 gap-1">
          {(['3d_glitch', 'inventory_currency', 'ui_bug', 'player_report'] as BugCategory[]).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2 py-1.5 rounded-xl text-[10px] font-extrabold border-2 cursor-pointer touch-manipulation ${
                  category === cat
                    ? 'bg-[#dc2626] text-white border-[#7f1d1d]'
                    : 'bg-[#f4e4c1] text-[#4b2d15] border-[#c8a372]'
                }`}
              >
                {getBugCategoryLabel(cat, isEn)}
              </button>
            )
          )}
        </div>

        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={
            isEn
              ? 'Describe what happened and how to reproduce...'
              : 'อธิบายปัญหาที่พบและขั้นตอนที่เกิดขึ้น...'
          }
          className="w-full px-2.5 py-2 rounded-xl bg-white border border-[#c8a372] text-xs font-semibold text-[#3d2614] resize-none outline-none"
        />

        <label className="flex items-center gap-2 text-[11px] font-bold text-[#5c391b] cursor-pointer">
          <input
            type="checkbox"
            checked={attachState}
            onChange={(e) => setAttachState(e.target.checked)}
            className="w-4 h-4 accent-[#63b330]"
          />
          <span>
            {isEn
              ? 'Attach current game-state snapshot'
              : 'แนบข้อมูลสถานะฟาร์มปัจจุบันให้แอดมินตรวจสอบ'}
          </span>
        </label>

        <button
          type="submit"
          className="green-btn py-2 rounded-xl text-xs font-extrabold cursor-pointer touch-manipulation"
        >
          {isEn ? 'Submit Report' : 'ส่งรายงานปัญหา'}
        </button>

        {submittedOk ? (
          <div className="rounded-xl bg-[#dcfce7] border border-[#16a34a] px-2.5 py-1.5 text-[11px] font-bold text-[#166534] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {isEn
                ? 'Sent to Admin Debug Console!'
                : 'ส่งไปยังหน้า Debug ของแอดมินเรียบร้อยแล้ว'}
            </span>
          </div>
        ) : null}
      </form>

      {/* Submitted History & Admin Replies */}
      <div className="bg-[#fff8ea] rounded-2xl border-2 border-[#8c5a2b] p-2.5 flex flex-col gap-1.5 shadow-md shrink-0">
        <div className="text-[11px] font-extrabold text-[#5c391b]">
          {isEn ? `My Reports (${reports.length})` : `ประวัติการแจ้งปัญหา (${reports.length})`}
        </div>
        {reports.length === 0 ? (
          <div className="text-center text-[10px] font-bold text-[#8a6845] py-3">
            {isEn ? 'No reports submitted yet.' : 'ยังไม่มีรายการแจ้งปัญหา'}
          </div>
        ) : (
          reports.map((r) => (
            <div key={r.id} className="rounded-xl bg-white border border-[#d6bc94] p-2 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-extrabold text-[#991b1b]">
                  {getBugCategoryLabel(r.category, isEn)}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold ${
                    r.status === 'resolved'
                      ? 'bg-[#dcfce7] text-[#166534]'
                      : r.status === 'in_progress'
                        ? 'bg-[#fef3c7] text-[#92400e]'
                        : 'bg-[#fee2e2] text-[#991b1b]'
                  }`}
                >
                  {getBugStatusLabel(r.status, isEn)}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-[#3d2614] leading-snug">{r.description}</p>
              {r.replies.map((rep) => (
                <div
                  key={rep.id}
                  className="rounded-lg bg-[#ede9fe] border border-[#a78bfa] px-2 py-1 text-[10px] text-[#4c1d95]"
                >
                  <strong>{rep.author}:</strong> {rep.text}
                </div>
              ))}
              <span className="text-[9px] text-[#8a6845]">
                {formatRelativeTime(r.createdAtMs, isEn)}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
