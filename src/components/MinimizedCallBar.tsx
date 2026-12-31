import React from 'react';
import { Mic, MicOff, Pause, Phone, PhoneOff, Play, Maximize2 } from 'lucide-react';
import { PhoneContact } from '../game/phoneSocial';

export type CallPhase = 'idle' | 'outgoing' | 'incoming' | 'active' | 'held';

export function formatCallDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function MinimizedCallBar({
  contact,
  phase,
  durationSec,
  muted,
  peerHeld,
  isEn,
  onAccept,
  onToggleHold,
  onToggleMute,
  onEnd,
  onReopenPhone,
}: {
  contact: PhoneContact;
  phase: Exclude<CallPhase, 'idle'>;
  durationSec: number;
  muted: boolean;
  peerHeld?: boolean;
  isEn: boolean;
  onAccept: () => void;
  onToggleHold: () => void;
  onToggleMute: () => void;
  onEnd: () => void;
  onReopenPhone: () => void;
}) {
  const isIncoming = phase === 'incoming';
  const isOutgoing = phase === 'outgoing';
  const isHeld = phase === 'held';
  const formattedTime = formatCallDuration(durationSec);

  const titleText = isIncoming
    ? isEn
      ? `Incoming: ${contact.name}`
      : `สายเข้าจาก ${contact.name}`
    : isOutgoing
      ? isEn
        ? `Calling ${contact.name}`
        : `กำลังโทรหา ${contact.name}`
      : isHeld
        ? isEn
          ? peerHeld
            ? `On hold by ${contact.name}`
            : `On Hold: ${contact.name}`
          : peerHeld
            ? `${contact.name} พักสายอยู่`
            : `พักสาย ${contact.name}`
        : isEn
          ? `In call: ${contact.name}`
          : `กำลังคุยกับ ${contact.name}`;

  const subText = isIncoming
    ? isEn
      ? 'Ringing...'
      : 'กำลังเรียกเข้า...'
    : isOutgoing
      ? isEn
        ? 'Dialing...'
        : 'กำลังรอรับสาย...'
      : `${isHeld ? (isEn ? 'HOLD' : 'พักสาย') : isEn ? 'LIVE' : 'สด'} • ${formattedTime}`;

  return (
    <div
      data-testid="minimized-call-bar"
      className="fixed top-[max(0.65rem,env(safe-area-inset-top))] sm:top-[max(0.9rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[90] pointer-events-auto"
    >
      <div
        className={`flex items-center gap-2 pl-2.5 pr-2 py-1.5 rounded-full border-2 shadow-[0_14px_34px_rgba(0,0,0,0.48)] max-w-[calc(100vw-0.75rem)] ${
          isIncoming
            ? 'bg-[#14532d] border-[#86efac] text-white'
            : isOutgoing
              ? 'bg-[#1e3a8a] border-[#93c5fd] text-white'
              : isHeld
                ? 'bg-[#78350f] border-[#fde047] text-[#fffbeb]'
                : 'bg-[#0f172a] border-[#38bdf8] text-white'
        }`}
      >
        <button
          type="button"
          onClick={onReopenPhone}
          className="flex items-center gap-2 min-w-0 cursor-pointer touch-manipulation"
          title={isEn ? 'Reopen Call Screen' : 'เปิดหน้าจอสาย'}
        >
          <span
            className={`relative w-8 h-8 rounded-full bg-white/15 flex items-center justify-center text-base shrink-0 ${
              isIncoming || isOutgoing ? 'animate-pulse' : ''
            }`}
          >
            {contact.avatar}
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-white ${
                isIncoming
                  ? 'bg-[#4ade80] animate-ping'
                  : isOutgoing
                    ? 'bg-[#60a5fa] animate-ping'
                    : isHeld
                      ? 'bg-[#fde047]'
                      : 'bg-[#4ade80]'
              }`}
            />
          </span>
          <div className="text-left leading-tight min-w-0">
            <div className="text-[11px] font-extrabold truncate max-w-[145px] sm:max-w-[230px] flex items-center gap-1">
              <span className="truncate">{titleText}</span>
              {contact.isAi ? (
                <span className="px-1 py-0.5 rounded bg-amber-400 text-[#3d2614] text-[8px] font-black leading-none shrink-0">
                  AI
                </span>
              ) : null}
            </div>
            <div className="text-[10px] font-bold opacity-90 tabular-nums whitespace-nowrap flex items-center gap-1.5">
              <span>{subText}</span>
              {contact.phoneNumber ? (
                <span className="hidden sm:inline opacity-75 font-mono">{contact.phoneNumber}</span>
              ) : null}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0 pl-0.5">
          {isIncoming ? (
            <button
              type="button"
              onClick={onAccept}
              aria-label={isEn ? 'Accept call' : 'รับสาย'}
              className="px-2.5 h-8 rounded-full bg-[#22c55e] hover:bg-[#16a34a] text-white text-[10px] font-extrabold flex items-center gap-1 cursor-pointer active:scale-95 transition touch-manipulation"
            >
              <Phone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isEn ? 'Accept' : 'รับสาย'}</span>
            </button>
          ) : isOutgoing ? null : (
            <>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? (isEn ? 'Unmute' : 'เปิดไมค์') : isEn ? 'Mute' : 'ปิดไมค์'}
                className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition touch-manipulation ${
                  muted ? 'bg-[#f59e0b] text-[#3d2614]' : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={onToggleHold}
                aria-label={isHeld ? (isEn ? 'Resume' : 'คุยต่อ') : isEn ? 'Hold' : 'พักสาย'}
                className={`px-2.5 h-7 rounded-full text-[10px] font-extrabold flex items-center gap-1 cursor-pointer active:scale-95 transition touch-manipulation ${
                  isHeld
                    ? 'bg-[#fde047] text-[#3d2614]'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {isHeld ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                <span>{isHeld ? (isEn ? 'Resume' : 'คุยต่อ') : isEn ? 'Hold' : 'พักสาย'}</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onReopenPhone}
            aria-label={isEn ? 'Open Phone' : 'เปิดมือถือ'}
            className="hidden sm:flex w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center cursor-pointer active:scale-90 transition touch-manipulation"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onEnd}
            aria-label={isEn ? 'End call' : 'วางสาย'}
            className="px-2.5 h-8 rounded-full bg-[#ef4444] hover:bg-[#dc2626] text-white text-[10px] font-extrabold flex items-center gap-1 cursor-pointer active:scale-95 transition touch-manipulation"
          >
            <PhoneOff className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isEn ? 'End' : 'วางสาย'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
