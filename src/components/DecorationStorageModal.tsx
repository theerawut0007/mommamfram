import React, { useMemo, useState } from 'react';
import { Archive, Backpack, Lock, PackageOpen, Sparkles, Trees, Fence, Armchair, X } from 'lucide-react';
import { PLACEABLES } from '../game/data';
import { Lang } from '../game/i18n';
import { resolvePlaceableDef } from '../game/rules';
import { PlaceableKind, SaveState } from '../game/types';
import { MOMMANDAY_KINDS, getMommandayMeta, isAccountBoundItem } from '../shared/mommandaySet';
import { getStudioPlaceableDef, isStudioPlaceableKind } from '../shared/studioAssets';

type DecorCategory = 'all' | 'fence_path' | 'nature' | 'decor' | 'other';

const FENCE_PATH_KINDS = new Set<PlaceableKind>(['fence', 'xmas_fence', 'path_stone', 'arch']);
const NATURE_KINDS = new Set<PlaceableKind>([
  'tree_oak',
  'tree_pine',
  'sakura_tree',
  'flower_bed',
  'bush',
  'xmas_tree',
  'apple_tree',
  'orange_tree',
  'strawberry_bush',
]);
const DECOR_KINDS = new Set<PlaceableKind>([
  'bench',
  'lantern',
  'fountain',
  'gazebo',
  'golden_rooster',
  ...MOMMANDAY_KINDS,
  'neon_sign',
  'xmas_gifts',
  'xmas_lantern',
  'xmas_stocking',
]);

function getDecorCategory(kind: PlaceableKind): Exclude<DecorCategory, 'all'> {
  if (isStudioPlaceableKind(kind)) return 'decor';
  if (FENCE_PATH_KINDS.has(kind)) return 'fence_path';
  if (NATURE_KINDS.has(kind)) return 'nature';
  if (DECOR_KINDS.has(kind)) return 'decor';
  return 'other';
}

interface DecorationStorageModalProps {
  state: SaveState;
  thumbnails: Record<string, string>;
  lang?: Lang;
  onPlaceFromStorage: (kind: PlaceableKind) => void;
  onClose: () => void;
}

export function DecorationStorageModal({
  state,
  thumbnails,
  lang = 'th',
  onPlaceFromStorage,
  onClose,
}: DecorationStorageModalProps) {
  const [category, setCategory] = useState<DecorCategory>('all');
  const isEn = lang === 'en';

  const entries = useMemo(() => {
    const raw = state.storedDecor || {};
    return (Object.entries(raw) as Array<[PlaceableKind, number | undefined]>)
      .map(([kind, qty]) => {
        const def = resolvePlaceableDef(kind);
        if (!def || (qty || 0) <= 0) return null;
        return {
          kind,
          qty: qty || 0,
          def,
          cat: getDecorCategory(kind),
          studioThumb: isStudioPlaceableKind(kind) ? getStudioPlaceableDef(kind)?.thumbnailDataUrl : undefined,
        };
      })
      .filter((e): e is NonNullable<typeof e> => Boolean(e))
      .sort((a, b) => a.def.name.localeCompare(b.def.name, 'th'));
  }, [state.storedDecor]);

  const totalCount = useMemo(() => entries.reduce((sum, e) => sum + e.qty, 0), [entries]);

  const filtered = useMemo(() => {
    if (category === 'all') return entries;
    return entries.filter((e) => e.cat === category);
  }, [entries, category]);

  const tabs: Array<{ id: DecorCategory; label: string; count: number; icon: React.ReactNode }> = [
    {
      id: 'all',
      label: isEn ? 'All' : 'ทั้งหมด',
      count: totalCount,
      icon: <Backpack className="w-3.5 h-3.5" />,
    },
    {
      id: 'fence_path',
      label: isEn ? 'Fences' : 'รั้ว & ทางเดิน',
      count: entries.filter((e) => e.cat === 'fence_path').reduce((s, e) => s + e.qty, 0),
      icon: <Fence className="w-3.5 h-3.5" />,
    },
    {
      id: 'nature',
      label: isEn ? 'Trees' : 'ต้นไม้ & สวน',
      count: entries.filter((e) => e.cat === 'nature').reduce((s, e) => s + e.qty, 0),
      icon: <Trees className="w-3.5 h-3.5" />,
    },
    {
      id: 'decor',
      label: isEn ? 'Decor' : 'ของตกแต่ง',
      count: entries.filter((e) => e.cat === 'decor').reduce((s, e) => s + e.qty, 0),
      icon: <Armchair className="w-3.5 h-3.5" />,
    },
    {
      id: 'other',
      label: isEn ? 'Other' : 'อื่นๆ',
      count: entries.filter((e) => e.cat === 'other').reduce((s, e) => s + e.qty, 0),
      icon: <Sparkles className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="wood-panel w-full max-w-2xl max-h-[85vh] rounded-2xl p-4 sm:p-5 flex flex-col gap-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#7b4d25]/35">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#a45c26] border-2 border-[#592b0c] flex items-center justify-center text-[#fff3d6] shadow-inner shrink-0">
              <Archive className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-extrabold text-[#3d2614] leading-tight truncate">
                {isEn ? 'Decoration Storage' : 'คลังเก็บของตกแต่ง'}
              </h2>
              <p className="text-xs font-bold text-[#6e4727] tabular-nums">
                {isEn
                  ? `${totalCount} items · ${entries.length} kinds stored`
                  : `ทั้งหมด ${totalCount} ชิ้น · ${entries.length} ประเภท`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิด'}
            className="w-9 h-9 rounded-xl bg-[#d9534f] text-white border-2 border-[#6e1f1c] flex items-center justify-center cursor-pointer hover:brightness-105 active:scale-95 transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {tabs.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border-2 transition cursor-pointer shrink-0 tabular-nums ${
                  active
                    ? 'bg-[#63b330] text-white border-[#2e6612] shadow-sm'
                    : 'bg-[#f4e4c1] text-[#4b2d15] border-[#a57c4b] hover:bg-[#faeecf]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] leading-none ${
                    active ? 'bg-black/20 text-white' : 'bg-[#d8bc8f] text-[#4b2d15]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Item Grid */}
        <div className="flex-1 overflow-y-auto pr-1 min-h-[200px]">
          {filtered.length === 0 ? (
            <div className="h-full min-h-[210px] flex flex-col items-center justify-center text-center px-6 py-8 rounded-2xl bg-[#f5e7cb]/70 border-2 border-dashed border-[#a57c4b]/70">
              <PackageOpen className="w-12 h-12 text-[#8c5a2b] mb-2 opacity-80" />
              <div className="text-sm font-extrabold text-[#4b2d15]">
                {entries.length === 0
                  ? isEn
                    ? 'Your decoration storage is empty'
                    : 'ยังไม่มีของตกแต่งในคลัง'
                  : isEn
                    ? 'No items in this category'
                    : 'ไม่มีของตกแต่งในหมวดนี้'}
              </div>
              <p className="text-xs font-semibold text-[#7a5638] mt-1 max-w-sm leading-relaxed">
                {isEn
                  ? 'Click any placed decoration in the farm or use Edit Mode and press "Store" to save items here without selling them.'
                  : 'คลิกที่ของตกแต่งที่วางอยู่ในฟาร์ม หรือเข้าโหมดตกแต่ง (Edit Mode) แล้วกด "เก็บเข้าคลัง" เพื่อนำมาเก็บไว้ที่นี่โดยไม่ต้องขายทิ้ง'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {filtered.map(({ kind, qty, def, studioThumb }) => {
                const thumb = thumbnails[kind] || studioThumb;
                const mommandayMeta = getMommandayMeta(kind);
                const accountBound = isAccountBoundItem(kind);
                return (
                  <div
                    key={kind}
                    className={`group relative rounded-2xl border-2 p-2.5 flex flex-col gap-2 shadow-sm transition ${
                      accountBound
                        ? 'bg-gradient-to-b from-[#fffbeb] to-[#fef3c7] border-[#d97706] hover:border-[#b45309]'
                        : 'bg-[#fff6e3] border-[#b08652] hover:border-[#63b330] hover:shadow-md'
                    }`}
                  >
                    {/* Account-Bound Exclusivity Badge */}
                    {accountBound ? (
                      <div
                        className="absolute top-2 left-2 z-10 px-1.5 py-0.5 rounded-lg bg-[#92400e] text-[#fde68a] text-[9px] font-extrabold border border-[#f59e0b]/60 flex items-center gap-0.5 shadow"
                        title={
                          isEn
                            ? 'Account-Bound: cannot be sold, traded, or deleted'
                            : 'ล็อกเฉพาะบัญชี: ห้ามขาย แลกเปลี่ยน หรือลบทิ้ง'
                        }
                      >
                        <Lock className="w-2.5 h-2.5" />
                        <span>{isEn ? 'Bound' : 'ล็อก'}</span>
                      </div>
                    ) : null}

                    {/* Quantity badge */}
                    <div className="absolute top-2 right-2 z-10 px-2 py-0.5 rounded-lg bg-[#3d2614] text-[#ffe082] text-[11px] font-extrabold border border-[#8f6030] tabular-nums shadow">
                      ×{qty}
                    </div>

                    {/* 3D Thumbnail / Golden Letter Emblem Fallback */}
                    <button
                      type="button"
                      onClick={() => onPlaceFromStorage(kind)}
                      className={`w-full aspect-square rounded-xl border flex items-center justify-center overflow-hidden cursor-pointer relative ${
                        accountBound
                          ? 'bg-gradient-to-b from-[#fef08a]/50 to-[#e5e7eb] border-[#d97706]/50'
                          : 'bg-[#e8d5b0] border-[#c7a97b]'
                      }`}
                    >
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={def.name}
                          className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                          draggable={false}
                        />
                      ) : mommandayMeta ? (
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-b from-[#fde047] to-[#d97706] border-2 border-[#78350f]/50 shadow-md flex items-center justify-center text-[#78350f] text-3xl font-black">
                          {mommandayMeta.letter}
                        </div>
                      ) : (
                        <div
                          className="w-12 h-12 rounded-2xl border-2 border-[#4b2d15]/30 shadow-inner flex items-center justify-center text-white"
                          style={{ backgroundColor: def.color || '#8d6e63' }}
                        >
                          <Archive className="w-6 h-6 drop-shadow" />
                        </div>
                      )}
                    </button>

                    {/* Info */}
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#3d2614] truncate" title={def.name}>
                        {isEn && def.nameEn ? def.nameEn : def.name}
                      </div>
                      <div className="text-[10px] font-bold text-[#7a5638] tabular-nums">
                        {accountBound
                          ? isEn
                            ? 'Protected • No sell/delete'
                            : 'คุ้มครองพิเศษ • ห้ามขาย/ลบ'
                          : isEn
                            ? `Size ${def.width}×${def.depth}`
                            : `ขนาด ${def.width}×${def.depth}`}
                      </div>
                    </div>

                    {/* Action Button */}
                    <button
                      type="button"
                      onClick={() => onPlaceFromStorage(kind)}
                      className="green-btn w-full py-1.5 rounded-xl text-xs font-extrabold cursor-pointer active:scale-95 transition"
                    >
                      {isEn ? 'Place' : 'นำไปวาง'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer tip */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#7b4d25]/25 text-[11px] font-bold text-[#6e4727]">
          <span>
            {isEn
              ? 'Tip: Click the wooden Decoration Shed in the farm anytime to open this bag.'
              : 'เคล็ดลับ: คลิกที่โกดังเก็บของตกแต่งในฟาร์มเพื่อเปิดคลังนี้ได้ตลอดเวลา แม้ตอนซ่อนเมนู'}
          </span>
        </div>
      </div>
    </div>
  );
}
