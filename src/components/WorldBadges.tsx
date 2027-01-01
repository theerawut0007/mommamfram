import React from 'react';
import { ScreenPopup } from '../game/farmEngine';
import { WorldBadgeData } from '../game/types';

interface Props {
  badges: WorldBadgeData[];
  popups: ScreenPopup[];
  showBadges?: boolean;
}

export const WorldBadges: React.FC<Props> = ({ badges, popups, showBadges = true }) => {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-10">
      <div
        className={`absolute inset-0 transition-opacity duration-300 ease-out ${
          showBadges ? 'opacity-100' : 'opacity-0'
        }`}
        aria-hidden={!showBadges}
      >
        {badges.map((b) => {
          if (!b.visible) return null;
          if (b.kind === 'crop_growing') {
            return (
              <div
                key={b.itemId}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                style={{ left: b.x, top: b.y }}
              >
                <div className="w-10 h-2 rounded-full bg-[#3d2614]/80 p-[1.5px] shadow-sm">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.round(b.progress * 100)}%`,
                      backgroundColor: b.color,
                    }}
                  />
                </div>
              </div>
            );
          }

          if (b.kind === 'crop_ready') {
            return (
              <div
                key={b.itemId}
                className="absolute -translate-x-1/2 -translate-y-full"
                style={{ left: b.x, top: b.y }}
              >
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shadow-md border-2"
                  style={{
                    backgroundColor: '#fff3a6',
                    borderColor: '#9e6200',
                    color: '#7a4700',
                  }}
                  title={b.label}
                >
                  ★
                </div>
              </div>
            );
          }

          const isReady = b.kind === 'animal_ready' || b.kind === 'machine_ready';
          const isHungry = b.kind === 'animal_hungry';

          return (
            <div
              key={b.itemId}
              className="absolute -translate-x-1/2 -translate-y-full"
              style={{ left: b.x, top: b.y }}
            >
              <div
                className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold shadow-md border-2 whitespace-nowrap"
                style={{
                  backgroundColor: isReady ? '#fff7d6' : isHungry ? '#ffe3e3' : '#f8eed9',
                  borderColor: isReady ? '#a36b00' : isHungry ? '#b02a2a' : '#6b4226',
                  color: isReady ? '#5c3800' : isHungry ? '#7a1919' : '#4a2b14',
                }}
              >
                <span>{isReady ? '★' : isHungry ? '!' : '⏳'}</span>
                <span>{b.label}</span>
                {b.count && b.count > 1 ? (
                  <span className="tabular-nums opacity-85">×{b.count}</span>
                ) : null}
                {b.kind === 'machine_ready' && b.masteryStars && b.masteryStars > 0 ? (
                  <span
                    className="ml-0.5 text-[10px] leading-none text-[#d97706] tracking-[-1px]"
                    aria-label={`ความชำนาญ ${b.masteryStars} ดาว`}
                  >
                    {'★'.repeat(b.masteryStars)}
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {popups.map((p) => (
        <div
          key={p.id}
          className="absolute -translate-x-1/2 -translate-y-1/2 font-display font-bold text-sm hud-stroke-sm whitespace-nowrap"
          style={{
            left: p.x,
            top: p.y,
            color: p.color,
            opacity: Math.max(0, Math.min(1, p.alpha)),
          }}
        >
          {p.text}
        </div>
      ))}
    </div>
  );
};
