import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  Hand,
  MapPin,
  RotateCcw,
  RotateCw,
  Zap,
} from 'lucide-react';
import {
  FARM_TOUR_SPOTS,
  FpInteractTarget,
  TourSpot,
} from '../game/firstPersonController';
import { InventorySlot } from '../game/inventorySystem';
import { FpHotbar } from './InventoryAndHotbar';

interface FirstPersonHudProps {
  interactTarget: FpInteractTarget | null;
  hotbar: InventorySlot[];
  activeSlot: number;
  onSelectHotbar: (idx: number) => void;
  onToggleInventory: () => void;
  onInteract: () => void;
  onExit: () => void;
  onStickMove: (x: number, y: number) => void;
  onTurnChange: (dir: number) => void;
  onJump: () => void;
  onSprintChange: (sprinting: boolean) => void;
  onTeleportSpot: (spot: TourSpot['id']) => void;
}

export const FirstPersonHud: React.FC<FirstPersonHudProps> = ({
  interactTarget,
  hotbar,
  activeSlot,
  onSelectHotbar,
  onToggleInventory,
  onInteract,
  onExit,
  onStickMove,
  onTurnChange,
  onJump,
  onSprintChange,
  onTeleportSpot,
}) => {
  const [sprintOn, setSprintOn] = useState(false);
  const [activeSpot, setActiveSpot] = useState<TourSpot['id']>('gate');
  const [turnDir, setTurnDir] = useState<-1 | 0 | 1>(0);
  const [pulseActive, setPulseActive] = useState(false);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const turnPointerIdRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number>(0);

  const onStickMoveRef = useRef(onStickMove);
  const onTurnChangeRef = useRef(onTurnChange);
  const onSprintChangeRef = useRef(onSprintChange);
  onStickMoveRef.current = onStickMove;
  onTurnChangeRef.current = onTurnChange;
  onSprintChangeRef.current = onSprintChange;

  const MAX_RADIUS = 36;

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onStickMoveRef.current(0, 0);
  };

  const resetTurn = () => {
    turnPointerIdRef.current = null;
    setTurnDir(0);
    onTurnChangeRef.current(0);
  };

  const triggerPulse = () => {
    setPulseActive(true);
    window.clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = window.setTimeout(() => setPulseActive(false), 180);
  };

  const handleInteractPress = () => {
    if (!interactTarget) return;
    triggerPulse();
    onInteract();
  };

  // Global safety net: guarantee thumbstick, camera turn & sprint NEVER stay stuck after tab switch, blur, or iframe release
  useEffect(() => {
    const onGlobalRelease = (e: PointerEvent) => {
      if (pointerIdRef.current !== null && e.pointerId === pointerIdRef.current) {
        resetStick();
      }
      if (turnPointerIdRef.current !== null && e.pointerId === turnPointerIdRef.current) {
        resetTurn();
      }
    };
    const onSafetyReset = () => {
      resetStick();
      resetTurn();
      setSprintOn(false);
      onSprintChangeRef.current(false);
    };
    const onVisibility = () => {
      if (document.hidden) onSafetyReset();
    };
    const blockContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };

    window.addEventListener('pointerup', onGlobalRelease);
    window.addEventListener('pointercancel', onGlobalRelease);
    window.addEventListener('blur', onSafetyReset);
    window.addEventListener('pagehide', onSafetyReset);
    window.addEventListener('contextmenu', blockContextMenu, true);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pointerup', onGlobalRelease);
      window.removeEventListener('pointercancel', onGlobalRelease);
      window.removeEventListener('blur', onSafetyReset);
      window.removeEventListener('pagehide', onSafetyReset);
      window.removeEventListener('contextmenu', blockContextMenu, true);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(pulseTimerRef.current);
      onStickMoveRef.current(0, 0);
      onTurnChangeRef.current(0);
      onSprintChangeRef.current(false);
    };
  }, []);

  const updateStickFromEvent = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    setKnob({ x: dx, y: dy });
    onStickMoveRef.current(dx / MAX_RADIUS, dy / MAX_RADIUS);
  };

  const startTurn = (dir: -1 | 1, e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    turnPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // handled by global release listener
    }
    setTurnDir(dir);
    onTurnChangeRef.current(dir);
  };

  const endTurn = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (turnPointerIdRef.current === e.pointerId) {
      e.stopPropagation();
      resetTurn();
    }
  };

  const hasTarget = !!interactTarget;

  return (
    <div
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      className="pointer-events-none fixed inset-0 z-30 select-none"
    >
      {/* Center crosshair dot — warm highlight + tactile pulse on interact */}
      <div
        className={`fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform duration-150 ${
          pulseActive
            ? 'w-5 h-5 bg-[#ffe999]/75 border-2 border-[#3d2614] scale-125'
            : hasTarget
              ? 'w-3.5 h-3.5 bg-[#ffde7a] border-2 border-[#3d2614] scale-110 shadow-md'
              : 'w-2 h-2 bg-white/85 border border-[#3d2614]/65 shadow-sm'
        }`}
      />

      {/* Contextual Interact Prompt right below crosshair */}
      {interactTarget ? (
        <button
          type="button"
          data-testid="fpv-interact-btn"
          onContextMenu={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            handleInteractPress();
          }}
          className={`pointer-events-auto fixed top-[calc(50%+1.35rem)] left-1/2 -translate-x-1/2 wood-pill px-3 py-1.5 rounded-2xl flex items-center gap-2 cursor-pointer hover:bg-[#fff6dc] transition-transform duration-100 max-w-[calc(100vw-2rem)] touch-none ${
            pulseActive ? 'scale-95 bg-[#fff2c2]' : 'active:scale-95'
          }`}
        >
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#3d2614] text-[#ffde7a] text-[10px] font-bold shrink-0">
            F
          </span>
          <div className="text-left leading-tight">
            <div className="text-[10px] font-bold text-[#7c532d]">{interactTarget.label}</div>
            <div className="text-xs font-bold text-[#2f1c0e] whitespace-nowrap">
              {interactTarget.action}
            </div>
          </div>
          <Hand className="w-4 h-4 text-[#2d7a22] shrink-0" />
        </button>
      ) : null}

      {/* Top center FPV badge + quick exit button + compact tour teleport pills */}
      <div className="pointer-events-auto fixed top-[max(0.65rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 max-w-[calc(100vw-0.75rem)]">
        <div className="flex items-center gap-2 wood-pill px-3 py-1.5 rounded-2xl">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#3d2614] whitespace-nowrap">
            <Eye className="w-4 h-4 text-[#2d7a22]" />
            <span>เดินชมฟาร์ม (FPV)</span>
          </div>
          <button
            type="button"
            data-testid="btn-exit-fpv"
            onContextMenu={(e) => e.preventDefault()}
            onClick={(e) => {
              e.currentTarget.blur();
              resetStick();
              resetTurn();
              onExit();
            }}
            className="green-btn px-3 py-1 rounded-xl text-[11px] font-bold text-white cursor-pointer whitespace-nowrap touch-none"
          >
            กลับมุมสูง (V)
          </button>
        </div>

        <div className="flex items-center gap-1 px-2 py-1 rounded-2xl bg-[#fff9ec]/72 backdrop-blur-md border border-[#fff4dc]/80 shadow-sm max-w-[calc(100vw-1rem)] overflow-x-auto no-scrollbar">
          <MapPin className="w-3.5 h-3.5 text-[#8c5a2b] shrink-0 mx-0.5 hidden sm:block" />
          {FARM_TOUR_SPOTS.map((spot) => {
            const active = activeSpot === spot.id;
            return (
              <button
                key={spot.id}
                type="button"
                data-testid={`fpv-spot-${spot.id}`}
                onContextMenu={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  resetStick();
                  resetTurn();
                  setActiveSpot(spot.id);
                  onTeleportSpot(spot.id);
                }}
                className={`px-2.5 py-0.5 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap transition-colors touch-none ${
                  active
                    ? 'bg-[#ffde7a]/95 border border-[#a87528]/60 text-[#3d2614]'
                    : 'bg-[#fffcf5]/65 border border-[#e3d1b2]/70 text-[#5c391b] hover:bg-[#fae8c3]/85'
                }`}
              >
                {spot.label}
              </button>
            );
          })}
        </div>

        <div className="hidden lg:block text-[10px] font-semibold text-white bg-[#261609]/60 backdrop-blur-sm px-2.5 py-0.5 rounded-full whitespace-nowrap">
          WASD เดิน · ลากหันมอง · 1–9/ลูกกลิ้ง สลับช่อง · I/E กระเป๋า · F/คลิก ใช้ · Esc กลับมุมสูง
        </div>
      </div>

      {/* Minimalist Glassmorphic 9-slot Hotbar Dock + Inventory Button (Bottom Center) */}
      <FpHotbar
        hotbar={hotbar}
        activeSlot={activeSlot}
        onSelectSlot={onSelectHotbar}
        onToggleInventory={() => {
          resetStick();
          resetTurn();
          onToggleInventory();
        }}
      />

      {/* Bottom-left Virtual Analog Thumbstick (large thumb target with directional guides) */}
      <div
        ref={padRef}
        role="application"
        aria-label="จอยสติ๊กเดินชมฟาร์ม"
        data-testid="fpv-joystick"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          if (pointerIdRef.current !== null) return;
          pointerIdRef.current = e.pointerId;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // fallback handled by window listeners
          }
          updateStickFromEvent(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          if (e.pointerType === 'mouse' && e.buttons === 0) {
            resetStick();
            return;
          }
          updateStickFromEvent(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          resetStick();
        }}
        onPointerCancel={(e) => {
          if (pointerIdRef.current === e.pointerId) resetStick();
        }}
        onLostPointerCapture={resetStick}
        className="pointer-events-auto fixed bottom-[max(6.2rem,calc(env(safe-area-inset-bottom)+5.6rem))] sm:bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-[max(0.75rem,env(safe-area-inset-left))] w-[6.5rem] h-[6.5rem] sm:w-28 sm:h-28 rounded-full bg-[#3d2614]/45 border-2 border-[#f5e7cb]/85 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
      >
        {/* Subtle 4-way mobile movement arrows */}
        <ChevronUp className="absolute top-1.5 left-1/2 -translate-x-1/2 w-3.5 h-3.5 text-[#fff8ea]/70 pointer-events-none" />
        <ChevronDown className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-3.5 h-3.5 text-[#fff8ea]/70 pointer-events-none" />
        <ChevronLeft className="absolute left-1.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#fff8ea]/70 pointer-events-none" />
        <ChevronRight className="absolute right-1.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#fff8ea]/70 pointer-events-none" />
        <div
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          className="w-11 h-11 rounded-full bg-[#ffde7a] border-2 border-[#6b4226] shadow-md pointer-events-none"
        />
      </div>

      {/* Bottom-right Mobile Camera Turn + Action Cluster */}
      <div className="pointer-events-auto fixed bottom-[max(6.2rem,calc(env(safe-area-inset-bottom)+5.6rem))] sm:bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-[max(0.75rem,env(safe-area-inset-right))] flex items-end gap-2 touch-none">
        {/* Camera Look Turn Buttons for comfortable one-thumb mobile rotation */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="fpv-turn-left"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => startTurn(1, e)}
            onPointerUp={endTurn}
            onPointerCancel={endTurn}
            onLostPointerCapture={resetTurn}
            className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl border-2 flex flex-col items-center justify-center touch-none cursor-pointer transition-colors ${
              turnDir === 1
                ? 'bg-[#ffde7a] border-[#6b4226] text-[#3d2614]'
                : 'bg-[#3d2614]/55 border-[#f5e7cb]/80 text-[#fff8ea]'
            }`}
            title="หันซ้าย (Q)"
            aria-label="หันกล้องซ้าย"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="text-[9px] font-bold leading-none mt-0.5">ซ้าย</span>
          </button>
          <button
            type="button"
            data-testid="fpv-turn-right"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => startTurn(-1, e)}
            onPointerUp={endTurn}
            onPointerCancel={endTurn}
            onLostPointerCapture={resetTurn}
            className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl border-2 flex flex-col items-center justify-center touch-none cursor-pointer transition-colors ${
              turnDir === -1
                ? 'bg-[#ffde7a] border-[#6b4226] text-[#3d2614]'
                : 'bg-[#3d2614]/55 border-[#f5e7cb]/80 text-[#fff8ea]'
            }`}
            title="หันขวา (E)"
            aria-label="หันกล้องขวา"
          >
            <RotateCw className="w-4 h-4" />
            <span className="text-[9px] font-bold leading-none mt-0.5">ขวา</span>
          </button>
        </div>

        {/* Vertical Action Buttons: Interact, Sprint, Jump */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            data-testid="fpv-action-btn"
            disabled={!hasTarget}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (e.pointerType === 'mouse' && e.button !== 0) return;
              handleInteractPress();
            }}
            className={`w-12 h-12 sm:w-[3.25rem] sm:h-[3.25rem] rounded-2xl border-2 flex flex-col items-center justify-center touch-none transition-transform duration-100 ${
              hasTarget
                ? `bg-[#ffde7a] border-[#6b4226] text-[#3d2614] cursor-pointer ${
                    pulseActive ? 'scale-90 bg-[#ffe999]' : 'active:scale-95'
                  }`
                : 'bg-[#3d2614]/35 border-[#f5e7cb]/40 text-[#fff8ea]/55 cursor-default'
            }`}
            title="โต้ตอบกับสิ่งของตรงหน้า (F)"
            aria-label="โต้ตอบกับสิ่งของ"
          >
            <Hand className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="text-[9px] font-bold leading-none mt-0.5">ใช้</span>
          </button>
          <button
            type="button"
            data-testid="fpv-sprint-btn"
            onContextMenu={(e) => e.preventDefault()}
            onClick={(e) => {
              e.currentTarget.blur();
              const next = !sprintOn;
              setSprintOn(next);
              onSprintChangeRef.current(next);
            }}
            className={`w-12 h-12 sm:w-[3.25rem] sm:h-[3.25rem] rounded-2xl border-2 flex flex-col items-center justify-center touch-none cursor-pointer transition-colors ${
              sprintOn
                ? 'bg-[#f5b638] border-[#6b4226] text-[#3d2614]'
                : 'bg-[#3d2614]/55 border-[#f5e7cb]/80 text-[#fff8ea]'
            }`}
            title="วิ่งเร็ว (Shift)"
            aria-label="วิ่งเร็ว"
          >
            <Zap className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="text-[9px] font-bold leading-none mt-0.5">วิ่ง</span>
          </button>
          <button
            type="button"
            data-testid="fpv-jump-btn"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (e.pointerType === 'mouse' && e.button !== 0) return;
              onJump();
            }}
            className="w-12 h-12 sm:w-[3.25rem] sm:h-[3.25rem] rounded-2xl border-2 bg-[#4eab2a]/85 border-[#eefce6] text-white flex flex-col items-center justify-center touch-none cursor-pointer active:scale-95 transition-transform duration-100"
            title="กระโดด (Space)"
            aria-label="กระโดด"
          >
            <ArrowUp className="w-4 h-4 sm:w-5 sm:h-5 stroke-[3]" />
            <span className="text-[9px] font-bold leading-none mt-0.5">โดด</span>
          </button>
        </div>
      </div>
    </div>
  );
};
