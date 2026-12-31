import React, { useEffect, useRef, useState } from 'react';
import { Gift, Sparkles, Ticket, X } from 'lucide-react';
import { farmAudio } from '../game/audio';
import { MATERIALS } from '../game/data';
import {
  MYSTERY_BOX_EXTRA_DIAMOND_COST,
  MysteryBoxRewardResult,
  getMysteryBoxRemainingFree,
} from '../game/rules';
import { SaveState } from '../game/types';
import { CoinIcon, DiamondIcon, MaterialIcon } from './Icons';

interface MysteryBoxModalProps {
  state: SaveState;
  onClose: () => void;
  onOpenBox: (useDiamonds?: boolean) => MysteryBoxRewardResult | undefined;
  onSyncReset?: () => void;
}

type ModalPhase = 'ready' | 'opening' | 'revealed' | 'limit_reached';

const SHAKE_DURATION_MS = 1200; // Strict deterministic 1.2s shake timer

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hh = Math.floor(totalSec / 3600);
  const mm = Math.floor((totalSec % 3600) / 60);
  const ss = totalSec % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export const MysteryBoxModal: React.FC<MysteryBoxModalProps> = ({
  state,
  onClose,
  onOpenBox,
  onSyncReset,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const quota = getMysteryBoxRemainingFree(state, nowMs);

  const [phase, setPhase] = useState<ModalPhase>(() =>
    quota.remaining > 0 ? 'ready' : 'limit_reached'
  );
  const [isOpening, setIsOpening] = useState(false);
  const [shakeTick, setShakeTick] = useState(0);
  const [shakeElapsedMs, setShakeElapsedMs] = useState(0);
  const [reward, setReward] = useState<MysteryBoxRewardResult | null>(null);

  // Refs prevent stale closures & prevent parent re-renders from canceling timers
  const openingLockRef = useRef(false);
  const onOpenBoxRef = useRef(onOpenBox);
  onOpenBoxRef.current = onOpenBox;
  const onSyncResetRef = useRef(onSyncReset);
  onSyncResetRef.current = onSyncReset;
  const openingPaidRef = useRef(false);
  const shakeIntervalRef = useRef<number | null>(null);
  const finishTimeoutRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const didAutoResetRef = useRef(false);

  const clearOpenTimers = () => {
    if (shakeIntervalRef.current !== null) {
      window.clearInterval(shakeIntervalRef.current);
      shakeIntervalRef.current = null;
    }
    if (finishTimeoutRef.current !== null) {
      window.clearTimeout(finishTimeoutRef.current);
      finishTimeoutRef.current = null;
    }
  };

  // Cleanup any active animation timers on unmount
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearOpenTimers();
    };
  }, []);

  // Clean 1-second real-time Unix timestamp countdown & auto-reset trigger
  useEffect(() => {
    const targetReset = state.mysteryBoxQuota?.mysteryBoxNextResetTime || quota.resetsAtMs;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      if (targetReset > 0 && t >= targetReset && !didAutoResetRef.current) {
        didAutoResetRef.current = true;
        onSyncResetRef.current?.();
      } else if (targetReset > t) {
        didAutoResetRef.current = false;
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.mysteryBoxQuota?.mysteryBoxNextResetTime, quota.resetsAtMs]);

  // Automatically return to ready when quota resets at midnight / next 24h cycle
  useEffect(() => {
    if (phase === 'limit_reached' && quota.remaining > 0 && !isOpening) {
      setPhase('ready');
    }
  }, [phase, quota.remaining, isOpening]);

  const startOpen = (useDiamonds: boolean) => {
    // Immediate synchronous lock prevents duplicate/rapid click exploits
    if (openingLockRef.current || isOpening || phase === 'opening') return;
    openingLockRef.current = true;
    openingPaidRef.current = useDiamonds;
    clearOpenTimers();
    setIsOpening(true);
    setReward(null);
    setShakeTick(0);
    setShakeElapsedMs(0);
    setPhase('opening');
    farmAudio.playClick();

    // Phase 1 (0ms - 1200ms): Deterministic shake animation loop
    const startedAt = Date.now();
    shakeIntervalRef.current = window.setInterval(() => {
      if (!mountedRef.current) return;
      setShakeTick((t) => t + 1);
      setShakeElapsedMs(Math.min(SHAKE_DURATION_MS, Date.now() - startedAt));
    }, 60);

    // Phase 2 (at exactly 1200ms): Force-stop shake, grant reward immediately, persist & show popup
    finishTimeoutRef.current = window.setTimeout(() => {
      clearOpenTimers();
      if (!mountedRef.current) return;
      setShakeElapsedMs(SHAKE_DURATION_MS);

      const res = onOpenBoxRef.current(openingPaidRef.current);
      openingLockRef.current = false;
      setIsOpening(false);

      if (res && res.ok) {
        setReward(res);
        setPhase('revealed');
      } else if (res && res.reason === 'daily_limit') {
        setPhase('limit_reached');
      } else {
        const latest = getMysteryBoxRemainingFree(state, Date.now());
        setPhase(latest.remaining > 0 ? 'ready' : 'limit_reached');
      }
    }, SHAKE_DURATION_MS);
  };

  const handleContinue = () => {
    if (openingLockRef.current || isOpening) return;
    if (quota.remaining > 0) {
      setReward(null);
      setPhase('ready');
    } else {
      setPhase('limit_reached');
    }
  };

  const shakeOffsetClass =
    phase === 'opening'
      ? [
          '-rotate-6 -translate-x-2 scale-105',
          'rotate-6 translate-x-2 scale-105',
          '-rotate-3 translate-y-1 scale-110',
          'rotate-3 -translate-y-1 scale-110',
        ][shakeTick % 4]
      : phase === 'ready'
        ? 'animate-bounce'
        : '';

  const isLidOpen = phase === 'revealed';
  const remainingText = `Free opens left today: ${quota.remaining}/${quota.limit}`;
  const remainingMs = Math.max(0, quota.resetsAtMs - nowMs);
  const canAffordExtra = (state.diamonds || 0) >= MYSTERY_BOX_EXTRA_DIAMOND_COST;

  const rarityStyle =
    reward?.rarity === 'epic'
      ? { label: 'EPIC!', cls: 'bg-sky-500 text-white border-sky-200' }
      : reward?.rarity === 'rare'
        ? { label: 'RARE!', cls: 'bg-amber-500 text-white border-amber-200' }
        : { label: 'COMMON', cls: 'bg-emerald-600 text-white border-emerald-200' };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 pointer-events-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isOpening && phase !== 'opening') onClose();
      }}
    >
      <div className="relative w-full max-w-md rounded-3xl border-4 border-[#6d411c] bg-gradient-to-b from-[#fffaf0] to-[#f4e4c1] shadow-2xl overflow-hidden">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-[#b91c1c] via-[#dc2626] to-[#b91c1c] border-b-4 border-[#7f1d1d] text-white">
          <div className="flex items-center gap-2 min-w-0">
            <Gift className="w-5 h-5 text-amber-300 shrink-0" />
            <div className="min-w-0">
              <div className="font-extrabold text-base leading-tight truncate drop-shadow-xs">
                Red Mystery Box
              </div>
              <div className="text-[11px] text-amber-100/95 font-semibold">
                กล่องแดงลึกลับประจำวัน
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Corner Quota Badge */}
            <div className="px-2.5 py-1 rounded-xl bg-black/30 border border-amber-200/50 text-right leading-tight">
              <div className="text-[11px] font-extrabold text-amber-200 whitespace-nowrap">
                {remainingText}
              </div>
              <div className="text-[9px] text-white/90 tabular-nums">
                เปิดฟรีเหลือ {quota.remaining}/{quota.limit} · รีเซ็ต {formatCountdown(remainingMs)}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isOpening || phase === 'opening'}
              className="w-8 h-8 rounded-full bg-black/25 hover:bg-black/40 flex items-center justify-center border border-white/30 cursor-pointer disabled:opacity-40"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="relative px-5 py-6 flex flex-col items-center text-center overflow-hidden">
          {(phase === 'opening' || phase === 'revealed') && (
            <div
              className={`pointer-events-none absolute inset-0 flex items-center justify-center ${
                phase === 'revealed' ? 'opacity-100' : 'opacity-80 animate-pulse'
              }`}
            >
              <div className="w-64 h-64 rounded-full bg-gradient-to-tr from-amber-300/60 via-yellow-200/80 to-orange-300/50 blur-2xl" />
            </div>
          )}

          {/* Animated Red Mystery Box Illustration */}
          <div className="relative z-10 my-2 flex items-center justify-center h-36 w-40">
            <div
              className={`relative w-32 h-28 transition-transform duration-75 ${shakeOffsetClass}`}
            >
              <div
                className={`absolute left-0 right-0 top-1 h-9 rounded-t-xl border-3 border-[#7f1d1d] bg-gradient-to-b from-[#ef4444] to-[#dc2626] shadow-md transition-all duration-300 origin-bottom-left ${
                  isLidOpen ? '-translate-y-7 -rotate-35 opacity-95' : ''
                }`}
              >
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-10 h-4 rounded-t-full border-4 border-b-0 border-amber-400" />
                <div className="absolute left-2 right-2 top-1.5 h-1.5 rounded-full bg-white/30" />
              </div>

              <div className="absolute left-1 right-1 bottom-0 top-9 rounded-b-xl border-3 border-[#7f1d1d] bg-gradient-to-b from-[#dc2626] to-[#991b1b] shadow-lg overflow-hidden">
                <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-5 bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 opacity-90" />
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-6 rounded-b-md bg-gradient-to-b from-amber-200 to-amber-500 border-2 border-[#78350f] shadow-xs flex items-center justify-center">
                  <div className="w-2 h-2 rounded-full bg-[#78350f]" />
                </div>
                <div className="absolute bottom-0 inset-x-0 h-2 bg-black/20" />
              </div>

              {(phase === 'ready' || phase === 'opening') && (
                <>
                  <Sparkles className="w-5 h-5 text-amber-400 absolute -top-2 -left-3 animate-pulse" />
                  <Sparkles className="w-4 h-4 text-yellow-300 absolute top-2 -right-4 animate-ping" />
                </>
              )}
            </div>
          </div>

          {phase === 'ready' && (
            <div className="relative z-10 space-y-3 w-full">
              <div className="text-sm font-bold text-[#5c3614]">
                Tap to shake open a surprise reward!
              </div>
              <div className="text-xs text-[#7c4a1d]">
                ลุ้นวัสดุอัปเกรด Barn/Silo, ของขยายที่ดิน, เหรียญ, Voucher และเพชรหายาก!
              </div>
              <button
                type="button"
                disabled={isOpening}
                onClick={() => startOpen(false)}
                className="green-btn w-full py-3 rounded-2xl text-base font-extrabold text-white shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Gift className="w-5 h-5" />
                <span>Open Mystery Box! (Free)</span>
              </button>
            </div>
          )}

          {phase === 'opening' && (
            <div className="relative z-10 w-full space-y-2 py-2">
              <div className="text-lg font-extrabold text-[#b45309] animate-pulse">
                Opening... กำลังเปิดกล่อง!
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#e6d5b8] border border-[#b58955] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#dc2626] via-[#f59e0b] to-[#fde047] transition-all duration-75"
                  style={{ width: `${Math.min(100, (shakeElapsedMs / SHAKE_DURATION_MS) * 100)}%` }}
                />
              </div>
              <div className="text-xs font-semibold text-[#7c4a1d]">
                เขย่าลุ้นของรางวัลสุดพิเศษ (1.2 วินาที)
              </div>
            </div>
          )}

          {phase === 'revealed' && reward && (
            <div className="relative z-10 w-full space-y-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full border-2 text-[11px] font-black tracking-wide shadow-xs mb-0.5">
                <span className={`px-2 py-0.5 rounded-full border ${rarityStyle.cls}`}>
                  {rarityStyle.label}
                </span>
              </div>

              <div className="rounded-2xl border-3 border-amber-400 bg-white/95 shadow-inner px-4 py-4 flex flex-col items-center gap-2">
                {reward.diamonds > 0 ? (
                  <>
                    <DiamondIcon className="w-12 h-12 drop-shadow-md" />
                    <div className="text-2xl font-black text-sky-600">
                      +{reward.diamonds} Diamonds
                    </div>
                    <div className="text-xs font-bold text-[#5c3614]">เพชรหายาก!</div>
                  </>
                ) : reward.vouchers > 0 ? (
                  <>
                    <div className="w-12 h-12 rounded-2xl bg-pink-100 border-2 border-pink-400 flex items-center justify-center">
                      <Ticket className="w-7 h-7 text-pink-600" />
                    </div>
                    <div className="text-2xl font-black text-pink-600">
                      +{reward.vouchers} Voucher{reward.vouchers > 1 ? 's' : ''}
                    </div>
                    <div className="text-xs font-bold text-[#5c3614]">บัตรแลกของรางวัล!</div>
                  </>
                ) : reward.materialId ? (
                  <>
                    <MaterialIcon id={reward.materialId} className="w-12 h-12 drop-shadow-sm" />
                    <div className="text-xl font-black text-[#5c3614]">
                      +1 {MATERIALS[reward.materialId].name}
                    </div>
                    <div className="text-xs font-bold text-emerald-700">
                      เพิ่มเข้า Barn เรียบร้อยแล้ว
                    </div>
                  </>
                ) : (
                  <>
                    <CoinIcon className="w-12 h-12 drop-shadow-sm" />
                    <div className="text-2xl font-black text-amber-600">
                      +{reward.coins.toLocaleString()} Coins
                    </div>
                    <div className="text-xs font-bold text-[#5c3614]">เหรียญทองสำหรับฟาร์มของคุณ</div>
                  </>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="green-btn flex-1 py-2.5 rounded-2xl text-sm font-extrabold text-white cursor-pointer"
                >
                  Collect / ตกลง
                </button>
                {quota.remaining > 0 ? (
                  <button
                    type="button"
                    onClick={handleContinue}
                    className="wood-btn px-4 py-2.5 rounded-2xl text-sm font-extrabold text-white cursor-pointer"
                  >
                    Open Next ({quota.remaining})
                  </button>
                ) : null}
              </div>
            </div>
          )}

          {phase === 'limit_reached' && (
            <div className="relative z-10 w-full space-y-3">
              <div className="rounded-2xl border-2 border-[#d4a373] bg-[#fef3c7]/90 px-4 py-3 space-y-1">
                <div className="text-sm font-extrabold text-[#7c2d12]">
                  You have opened all {quota.limit} mystery boxes for today. Come back tomorrow!
                </div>
                <div className="text-xs font-semibold text-[#9a3412]">
                  วันนี้คุณเปิดกล่องฟรีครบ {quota.limit} กล่องแล้ว กลับมาเปิดใหม่พรุ่งนี้ (รีเซ็ต 00:00 น.)
                </div>
                <div className="text-sm font-black text-[#b45309] tabular-nums pt-0.5">
                  Resets in {formatCountdown(remainingMs)}
                </div>
              </div>

              <button
                type="button"
                disabled={!canAffordExtra || isOpening}
                onClick={() => startOpen(true)}
                className="w-full py-2.5 px-4 rounded-2xl border-2 border-sky-700 bg-gradient-to-b from-sky-400 to-sky-600 hover:from-sky-300 hover:to-sky-500 disabled:opacity-50 text-white text-sm font-extrabold shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
              >
                <DiamondIcon className="w-4 h-4" />
                <span>Unlock Extra Box ({MYSTERY_BOX_EXTRA_DIAMOND_COST} Diamonds)</span>
              </button>
              {!canAffordExtra && (
                <div className="text-[11px] font-bold text-red-700">
                  เพชรไม่พอ (มี {state.diamonds || 0}/{MYSTERY_BOX_EXTRA_DIAMOND_COST})
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                className="wood-btn w-full py-2 rounded-2xl text-sm font-extrabold text-white cursor-pointer"
              >
                OK
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
