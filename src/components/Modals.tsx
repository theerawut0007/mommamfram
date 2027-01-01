import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Gift,
  Lock,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Trash2,
  Truck,
  Upload,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { farmAudio } from '../game/audio';
import {
  ANIMAL_DURATION_SEC,
  ANIMAL_FEED_PRODUCT,
  ANIMAL_OUTPUT_PRODUCT,
  CROP_LIST,
  FERTILIZER_LIST,
  MACHINE_MASTERY_TIERS,
  MATERIALS,
  MATERIAL_LIST,
  ORDER_BOARD_SLOTS,
  PLACEABLES,
  PRODUCTS,
  RECIPES,
  ZONES,
} from '../game/data';
import { isExclusiveDecoration } from '../shared/mommandaySet';
import {
  BARN_SILO_UPGRADE_MATERIALS,
  canFulfillOrder,
  canUpgradeStorageWithParts,
  checkZoneUnlockEligibility,
  ensureTruckQueue,
  getDiscardSkipDiamondCost,
  getEffectiveRecipeDuration,
  getMachineMasteryInfo,
  getMissingMaterialsDiamondCost,
  getNextMachineSlotCost,
  getOrderDiscardCooldownSec,
  getRoadsideMaxPrice,
  getStorageCapacity,
  getStoragePartsUpgradeSpec,
  getStorageUpgradeTier,
  getStorageUsed,
  getUpgradeCost,
  isSpecialZoneUnlocked,
} from '../game/rules';
import { getSpeedUpDiamondCost } from '../shared/economyConfig';
import {
  CROP_HARVEST_YIELD_PER_PLOT,
  CropSortKey,
  buildCropEncyclopedia,
  formatGrowDuration,
} from '../shared/cropEncyclopedia';
import {
  STUDIO_ASSETS_UPDATED_EVENT,
  StudioAsset,
  buildPlaceableDefFromStudioAsset,
  getPublishedStudioShopItems,
  loadStudioAssets,
  resolveStudioShopTab,
} from '../shared/studioAssets';
import { CropId, FertilizerId, MaterialId, PlaceableDef, PlaceableKind, ProductId, SaveState } from '../game/types';
import { CoinIcon, DiamondIcon, FertilizerIcon, MaterialIcon, ProductIcon, StarIcon } from './Icons';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  widthClass?: string;
}

const ModalShell: React.FC<ModalShellProps> = ({
  title,
  subtitle,
  onClose,
  children,
  widthClass = 'max-w-xl',
}) => (
  <div
    className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-2 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[#261609]/50 pointer-events-auto"
    onClick={onClose}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => e.stopPropagation()}
      className={`wood-panel rounded-2xl w-full ${widthClass} max-h-[84dvh] sm:max-h-[80dvh] flex flex-col overflow-hidden`}
    >
      <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-[#ead5ae] border-b-2 border-[#b58453] shrink-0">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-bold text-[#3d2614] leading-tight truncate">{title}</h2>
          {subtitle ? <p className="text-[11px] sm:text-xs text-[#6e492c] leading-snug">{subtitle}</p> : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดหน้าต่าง"
          className="w-9 h-9 sm:w-8 sm:h-8 shrink-0 rounded-xl bg-[#d9534f] border-2 border-[#6e1f1c] text-white flex items-center justify-center hover:brightness-110 active:translate-y-0.5 cursor-pointer"
        >
          <X className="w-4 h-4 stroke-[3]" />
        </button>
      </div>
      <div className="p-3.5 sm:p-4 overflow-y-auto farm-scroll flex-1 overscroll-contain">{children}</div>
    </div>
  </div>
);

// ---------- SHOP / BUILD ----------

export type ShopTabId =
  | 'all'
  | 'seeds'
  | 'rare_seeds'
  | 'fertilizer'
  | 'farm'
  | 'orchard'
  | 'animal'
  | 'machine'
  | 'pet'
  | 'deco'
  | 'diamond'
  | 'stored'
  | 'zones';

export const ShopModal: React.FC<{
  state: SaveState;
  thumbnails: Record<string, string>;
  initialTab?: ShopTabId;
  onClose: () => void;
  onSelectPlaceable: (kind: PlaceableKind, fromStorage: boolean) => void;
  onSelectSeed: (cropId: CropId) => void;
  onBuyFertilizer?: (fertId: FertilizerId, qty: number) => void;
  onApplyFertilizerAll?: (fertId: FertilizerId) => void;
  onUnlockZone: (zoneId: SaveState['unlockedZones'][number]) => void;
}> = ({
  state,
  thumbnails,
  initialTab = 'all',
  onClose,
  onSelectPlaceable,
  onSelectSeed,
  onBuyFertilizer,
  onApplyFertilizerAll,
  onUnlockZone,
}) => {
  const [tab, setTab] = useState<ShopTabId>(initialTab);
  const [studioAssets, setStudioAssets] = useState<StudioAsset[]>(() => loadStudioAssets());

  useEffect(() => {
    const sync = () => setStudioAssets(loadStudioAssets());
    window.addEventListener(STUDIO_ASSETS_UPDATED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(STUDIO_ASSETS_UPDATED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const studioPlaceableDefs = getPublishedStudioShopItems(studioAssets).map(buildPlaceableDefFromStudioAsset);
  const studioDefByKind = new Map(studioPlaceableDefs.map((d) => [d.kind, d]));

  const tabs: Array<{ id: ShopTabId; label: string }> = [
    { id: 'all', label: 'ทั้งหมด' },
    { id: 'seeds', label: 'เมล็ดพันธุ์' },
    { id: 'rare_seeds', label: 'เมล็ดหายาก' },
    { id: 'fertilizer', label: 'ปุ๋ยเร่งโต' },
    { id: 'farm', label: 'แปลงดิน' },
    { id: 'orchard', label: 'สวนผลไม้' },
    { id: 'animal', label: 'ปศุสัตว์' },
    { id: 'machine', label: 'แปรรูป' },
    { id: 'pet', label: 'สัตว์เลี้ยง' },
    { id: 'deco', label: 'ของแต่ง' },
    { id: 'diamond', label: 'ของแต่งเพชร' },
    { id: 'stored', label: 'ในคลัง' },
    { id: 'zones', label: 'ขยายพื้นที่' },
  ];

  const allPlaceablesList: Array<PlaceableDef & { isStudioCustom?: boolean; thumbnailDataUrl?: string }> = [
    ...studioPlaceableDefs.map((d) => ({
      kind: d.kind as PlaceableKind,
      name: d.name,
      nameEn: d.nameEn,
      shopTab: d.shopTab,
      width: d.width,
      depth: d.depth,
      cost: d.cost,
      currency: d.currency,
      unlockLevel: d.unlockLevel,
      rotatable: d.rotatable,
      storable: d.storable,
      accountBound: d.accountBound,
      desc: d.desc,
      color: d.color,
      isStudioCustom: true,
      thumbnailDataUrl: d.thumbnailDataUrl,
    })),
    ...Object.values(PLACEABLES).filter(
      (p) => !p.exclusiveAdminOnly && !isExclusiveDecoration(p.kind)
    ),
  ];

  const list =
    tab === 'all'
      ? allPlaceablesList.filter((p) => p.shopTab !== 'landmark')
      : tab === 'diamond'
      ? allPlaceablesList.filter((p) => p.currency === 'diamond')
      : allPlaceablesList.filter((p) => {
          if (p.isStudioCustom) {
            const asset = studioAssets.find((a) => `studio:${a.id}` === p.kind);
            if (!asset) return false;
            return resolveStudioShopTab(asset.meta) === tab;
          }
          return p.shopTab === tab && (tab !== 'deco' || p.currency !== 'diamond');
        });

  const ownedCount = (kind: PlaceableKind) =>
    state.items.filter((i) => i.kind === kind).length + (state.storedDecor[kind] || 0);

  const commonSeeds = CROP_LIST.filter((c) => !c.rarity || c.rarity === 'common');
  const rareSeeds = CROP_LIST.filter((c) => c.rarity === 'rare' || c.rarity === 'epic');
  const growingPlotsCount = state.items.filter(
    (it) => it.kind === 'plot' && it.plot && state.simTime < it.plot.readyAt
  ).length;

  const handleCardDragStart = (kind: PlaceableKind, fromStorage: boolean) => {
    onSelectPlaceable(kind, fromStorage);
    onClose();
  };

  return (
    <ModalShell
      title="ร้านค้าและก่อสร้าง"
      subtitle="คลิกหรือลากการ์ดออกจากหน้าต่างเพื่อวางเป็น Ghost Preview 3D บนฟาร์มทันที (กด R หมุนได้)"
      onClose={onClose}
      widthClass="max-w-3xl"
    >
      <div className="flex flex-wrap gap-1.5 mb-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 cursor-pointer transition-colors flex items-center gap-1 ${
              tab === t.id
                ? t.id === 'diamond'
                  ? 'bg-[#6bd5fa] border-[#164b6b] text-[#0c3047]'
                  : t.id === 'rare_seeds'
                    ? 'bg-[#f5d0fe] border-[#7e22ce] text-[#581c87]'
                    : t.id === 'fertilizer'
                      ? 'bg-[#bbf7d0] border-[#15803d] text-[#14532d]'
                      : 'bg-[#f5b638] border-[#6b4226] text-[#3d2614]'
                : t.id === 'rare_seeds'
                  ? 'bg-[#faf5ff] border-[#d8b4fe] text-[#6b21a8] hover:bg-[#f3e8ff]'
                  : t.id === 'fertilizer'
                    ? 'bg-[#f0fdf4] border-[#86efac] text-[#166534] hover:bg-[#dcfce7]'
                    : 'bg-[#f0e2c6] border-[#c4a173] text-[#6b472a] hover:bg-[#fae8c3]'
            }`}
          >
            {t.id === 'rare_seeds' ? <Sparkles className="w-3.5 h-3.5" /> : null}
            {t.id === 'fertilizer' ? <Zap className="w-3.5 h-3.5" /> : null}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {tab === 'zones' ? (
        <div className="space-y-4">
          {(['main', 'across_road'] as const).map((side) => {
            const list = ZONES.filter((z) => z.id !== 'starter' && (z.side ?? 'main') === side);
            if (list.length === 0) return null;
            return (
              <div key={side} className="space-y-2">
                <div className="text-xs font-bold text-[#5c391b] px-1 flex items-center justify-between">
                  <span>
                    {side === 'main' ? '🌾 โซนฝั่งฟาร์มหลัก' : '🛣️ โซนอีกฝั่งของถนน (Across the Road)'}
                  </span>
                  <span className="text-[10px] opacity-80">
                    {list.filter((z) => state.unlockedZones.includes(z.id)).length}/{list.length} ปลดล็อกแล้ว
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {list.map((z) => {
                    const unlocked = state.unlockedZones.includes(z.id);
                    const elig = checkZoneUnlockEligibility(state, z.id);
                    const mats = z.materials || {};
                    const hasAllMats = Object.entries(mats).every(
                      ([mid, need]) => (state.materials[mid as MaterialId] || 0) >= (need || 0)
                    );
                    const missingDia = getMissingMaterialsDiamondCost(state, mats).missingCost;
                    const coinsOk = state.coins >= (z.cost || 0) || Boolean(state.economyConfig?.unlockAllAreasOverride);
                    const canBuy = !unlocked && elig.eligible && coinsOk && (hasAllMats || state.diamonds >= missingDia);
                    const decorName = z.hiddenDecor ? PLACEABLES[z.hiddenDecor.kind]?.name : null;
                    return (
                      <div
                        key={z.id}
                        className={`p-3 rounded-xl border-2 flex flex-col gap-2 ${
                          z.requiresPermit
                            ? 'bg-[#fffbeb] border-[#d97706]'
                            : 'bg-[#fff8ea] border-[#c8a372]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-sm text-[#3d2614] flex items-center gap-1 flex-wrap">
                              <span>{z.name}</span>
                              {z.requiresPermit ? (
                                <span className="text-[9px] px-1.5 py-[1px] rounded bg-[#fef3c7] border border-[#d97706] text-[#92400e]">
                                  Permit
                                </span>
                              ) : null}
                            </div>
                            <div className="text-[11px] text-[#755032]">
                              LV.{z.unlockLevel} · {z.maxX - z.minX + 1}×{z.maxZ - z.minZ + 1} ช่อง
                              {z.cost > 0 ? ` · ${z.cost.toLocaleString()} เหรียญ` : ''}
                              {z.expReward ? ` · +${z.expReward} EXP` : ''}
                            </div>
                            {decorName ? (
                              <div className="text-[10px] font-bold text-[#b45309] mt-0.5">
                                ★ ของตกแต่งพิเศษ: {decorName}
                              </div>
                            ) : null}
                            {!unlocked && !elig.eligible && elig.message ? (
                              <div className="text-[10px] font-semibold text-[#b91c1c] mt-0.5">
                                {elig.message}
                              </div>
                            ) : null}
                          </div>
                          {unlocked ? (
                            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#d9f5c9] text-[#2c6619] border border-[#6ca853] shrink-0">
                              เปิดแล้ว
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!elig.eligible || !canBuy}
                              onClick={() => {
                                onUnlockZone(z.id);
                                onClose();
                              }}
                              className={`${
                                !hasAllMats && elig.eligible
                                  ? 'bg-[#2ba4e0] border-2 border-[#134c6e] text-white'
                                  : 'green-btn text-white'
                              } px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-45 shrink-0`}
                            >
                              {!elig.eligible ? (
                                <>
                                  <Lock className="w-3.5 h-3.5" />
                                  <span>{elig.reason === 'level_locked' ? `LV.${z.unlockLevel}` : 'ล็อก'}</span>
                                </>
                              ) : hasAllMats ? (
                                <span>ปลดล็อก</span>
                              ) : (
                                <>
                                  <DiamondIcon className="w-3.5 h-3.5" />
                                  <span className="tabular-nums">{missingDia}</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                        {!unlocked && Object.keys(mats).length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {(Object.entries(mats) as Array<[MaterialId, number]>).map(([mid, need]) => {
                              const have = state.materials[mid] || 0;
                              const ok = have >= need;
                              return (
                                <span
                                  key={mid}
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-bold tabular-nums ${
                                    ok
                                      ? 'bg-[#e3f7d8] border-[#6ba651] text-[#265414]'
                                      : 'bg-[#ffe8e6] border-[#d97e79] text-[#7a211d]'
                                  }`}
                                >
                                  <MaterialIcon id={mid} className="w-3.5 h-3.5" />
                                  <span>{MATERIALS[mid]?.name}</span>
                                  <span>
                                    {have}/{need}
                                  </span>
                                </span>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : tab === 'seeds' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {commonSeeds.map((seed) => {
            const locked = state.level < seed.unlockLevel;
            const have = state.inventory[seed.id] || 0;
            const thumb = thumbnails[`seed_${seed.id}`];
            const netProfit = seed.sellPrice * 2 - seed.seedCost;
            return (
              <div
                key={seed.id}
                className="p-3 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex items-center gap-3"
              >
                <div className="w-16 h-16 rounded-xl bg-[#efe3c8] border border-[#c4a173] shrink-0 flex items-center justify-center overflow-hidden">
                  {thumb ? (
                    <img src={thumb} alt={seed.name} className="w-full h-full object-contain" />
                  ) : (
                    <ProductIcon id={seed.id} className="w-10 h-10" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-sm text-[#3d2614] truncate">เมล็ด{seed.name}</div>
                  <div className="text-[11px] text-[#755032] tabular-nums">
                    ขายได้ {seed.sellPrice}🪙 ×2 · กำไร +{netProfit}🪙
                  </div>
                  <div className="text-[10px] font-bold text-[#3f7a24] mt-0.5 tabular-nums">
                    มีในโรงนา: {have} · โต {seed.growSeconds}s · +{seed.exp} XP
                  </div>
                </div>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    onSelectSeed(seed.id);
                    onClose();
                  }}
                  className="green-btn px-3 py-1.5 rounded-xl text-xs font-bold text-white shrink-0 flex items-center gap-1 cursor-pointer disabled:opacity-45"
                >
                  {locked ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>LV.{seed.unlockLevel}</span>
                    </>
                  ) : seed.seedCost === 0 ? (
                    <span>ฟรี!</span>
                  ) : (
                    <>
                      <CoinIcon className="w-4 h-4" />
                      <span className="tabular-nums">{seed.seedCost}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      ) : tab === 'rare_seeds' ? (
        <div className="space-y-2.5">
          <div className="px-3 py-2 rounded-xl bg-[#faf5ff] border-2 border-[#d8b4fe] text-xs font-semibold text-[#581c87] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#9333ea] shrink-0" />
            <span>เมล็ดหายากให้กำไรต่อแปลงสูงกว่าพืชทั่วไปหลายเท่า และมีโอกาสกลายพันธุ์ (×2–×4) สูงเป็นพิเศษ</span>
          </div>
          <div className="grid grid-cols-1 gap-2.5">
            {rareSeeds.map((seed) => {
              const locked = state.level < seed.unlockLevel;
              const have = state.inventory[seed.id] || 0;
              const thumb = thumbnails[`seed_${seed.id}`];
              const isEpic = seed.rarity === 'epic';
              const netProfit = seed.sellPrice * 2 - seed.seedCost;
              return (
                <div
                  key={seed.id}
                  className={`p-3 rounded-xl border-2 flex items-center gap-3 ${
                    isEpic
                      ? 'bg-[#ecfeff] border-[#22d3ee]'
                      : 'bg-[#fffbeb] border-[#f59e0b]'
                  }`}
                >
                  <div
                    className={`w-16 h-16 rounded-xl border-2 shrink-0 flex items-center justify-center overflow-hidden ${
                      isEpic
                        ? 'bg-[#cffafe] border-[#06b6d4]'
                        : 'bg-[#fef3c7] border-[#d97706]'
                    }`}
                  >
                    {thumb ? (
                      <img src={thumb} alt={seed.name} className="w-full h-full object-contain" />
                    ) : (
                      <ProductIcon id={seed.id} className="w-10 h-10" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-sm text-[#3d2614]">เมล็ด{seed.name}</span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border leading-none ${
                          isEpic
                            ? 'bg-[#cffafe] text-[#155e75] border-[#06b6d4]'
                            : 'bg-[#fef3c7] text-[#92400e] border-[#d97706]'
                        }`}
                      >
                        {isEpic ? 'มหากาพย์' : 'หายาก'}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#5c3d22] mt-0.5">
                      {seed.desc || 'พืชผลมูลค่าสูงพิเศษ'}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] font-bold mt-1 tabular-nums">
                      <span className="text-[#15803d]">กำไร +{netProfit}🪙/แปลง (×2)</span>
                      <span className="text-[#755032]">โต {seed.growSeconds}s</span>
                      <span className="text-[#0369a1]">+{seed.exp} XP</span>
                      <span className="text-[#6b21a8]">มีในโรงนา: {have}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      onSelectSeed(seed.id);
                      onClose();
                    }}
                    className="green-btn px-3 py-2 rounded-xl text-xs font-bold text-white shrink-0 flex items-center gap-1 cursor-pointer disabled:opacity-45"
                  >
                    {locked ? (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>LV.{seed.unlockLevel}</span>
                      </>
                    ) : (
                      <>
                        <CoinIcon className="w-4 h-4" />
                        <span className="tabular-nums">{seed.seedCost}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : tab === 'fertilizer' ? (
        <div className="space-y-2.5">
          <div className="px-3 py-2 rounded-xl bg-[#f0fdf4] border-2 border-[#86efac] text-xs font-semibold text-[#14532d] flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#16a34a] shrink-0" />
              <span>ซื้อปุ๋ยเก็บไว้แล้วแตะแปลงพืชที่กำลังโตเพื่อใช้ได้ทันที หรือกดใช้ทีเดียวกับทุกแปลง</span>
            </div>
            <span className="text-[11px] font-bold text-[#166534] tabular-nums">
              แปลงกำลังโต: {growingPlotsCount} แปลง
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5">
            {FERTILIZER_LIST.map((fert) => {
              const locked = state.level < fert.unlockLevel;
              const owned = state.fertilizers?.[fert.id] || 0;
              const canBuy1 = !locked && state.coins >= fert.cost;
              const canBuy5 = !locked && state.coins >= fert.cost * 5;
              return (
                <div
                  key={fert.id}
                  className="p-3 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex flex-col sm:flex-row sm:items-center gap-3"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div
                      className="w-14 h-14 rounded-xl border-2 shrink-0 flex items-center justify-center"
                      style={{ backgroundColor: `${fert.accent}66`, borderColor: fert.color }}
                    >
                      <FertilizerIcon id={fert.id} className="w-10 h-10" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-sm text-[#3d2614]">{fert.name}</span>
                        <span
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded-full border leading-none text-[#1e293b]"
                          style={{ backgroundColor: fert.accent, borderColor: fert.color }}
                        >
                          {fert.badgeText}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#755032] mt-0.5">{fert.desc}</div>
                      <div className="text-[10px] font-bold text-[#166534] mt-0.5 tabular-nums">
                        มีในคลัง: {owned} ถุง
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    {locked ? (
                      <div className="px-3 py-1.5 rounded-xl bg-[#e5d8c0] border border-[#b59d78] text-[#6b4c2d] text-xs font-bold flex items-center gap-1">
                        <Lock className="w-3.5 h-3.5" />
                        <span>LV.{fert.unlockLevel}</span>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={!canBuy1}
                          onClick={() => onBuyFertilizer?.(fert.id, 1)}
                          className="green-btn px-2.5 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1 cursor-pointer disabled:opacity-45"
                        >
                          <span>+1</span>
                          <CoinIcon className="w-3.5 h-3.5" />
                          <span className="tabular-nums">{fert.cost}</span>
                        </button>
                        <button
                          type="button"
                          disabled={!canBuy5}
                          onClick={() => onBuyFertilizer?.(fert.id, 5)}
                          className="wood-btn px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-45"
                        >
                          <span>+5</span>
                          <CoinIcon className="w-3.5 h-3.5" />
                          <span className="tabular-nums">{fert.cost * 5}</span>
                        </button>
                        {owned > 0 && growingPlotsCount > 0 ? (
                          <button
                            type="button"
                            onClick={() => onApplyFertilizerAll?.(fert.id)}
                            className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[#dcfce7] border-2 border-[#16a34a] text-[#14532d] hover:bg-[#bbf7d0] cursor-pointer"
                          >
                            ใช้เลย ({Math.min(owned, growingPlotsCount)})
                          </button>
                        ) : null}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : tab === 'stored' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {Object.entries(state.storedDecor).filter(([, q]) => (q || 0) > 0).length === 0 ? (
            <div className="col-span-full py-10 text-center text-sm text-[#7a5638]">
              ยังไม่มีของตกแต่งที่เก็บเข้าคลัง (ใช้โหมดแก้ไขเพื่อเก็บได้)
            </div>
          ) : (
            Object.entries(state.storedDecor)
              .filter(([k, q]) => {
                if ((q || 0) <= 0) return false;
                return Boolean(PLACEABLES[k as PlaceableKind] || studioDefByKind.get(k));
              })
              .map(([k, q]) => {
                const kind = k as PlaceableKind;
                const studioDef = studioDefByKind.get(k);
                const def = PLACEABLES[kind] || studioDef!;
                const thumb = thumbnails[kind] || studioDef?.thumbnailDataUrl;
                return (
                  <button
                    key={k}
                    type="button"
                    draggable
                    onDragStart={() => handleCardDragStart(kind, true)}
                    onClick={() => {
                      onSelectPlaceable(kind, true);
                      onClose();
                    }}
                    className="p-3 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] hover:border-[#6b4226] text-left cursor-pointer flex flex-col gap-1.5"
                  >
                    <div className="w-full h-20 rounded-lg bg-[#efe3c8] border border-[#d1b48c] flex items-center justify-center overflow-hidden relative">
                      {thumb ? (
                        <img src={thumb} alt={def.name} className="w-full h-full object-contain pointer-events-none" />
                      ) : null}
                      <span className="absolute top-1 right-1 text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded-md bg-[#6b4226] text-white">
                        ×{q}
                      </span>
                    </div>
                    <div className="font-bold text-xs text-[#3d2614] truncate">{def.name}</div>
                    <div className="text-[10px] text-[#755032]">ลากหรือคลิกวางฟรีจากคลัง</div>
                  </button>
                );
              })
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {list.map((def) => {
            const isDiamond = def.currency === 'diamond';
            const locked = state.level < def.unlockLevel;
            const cantAfford = isDiamond ? state.diamonds < def.cost : state.coins < def.cost;
            const have = ownedCount(def.kind);
            const thumb = thumbnails[def.kind] || def.thumbnailDataUrl;
            return (
              <div
                key={def.kind}
                data-testid={def.isStudioCustom ? `shop-studio-item-${def.kind.replace('studio:', '')}` : undefined}
                draggable={!locked && !cantAfford}
                onDragStart={(e) => {
                  if (locked || cantAfford) {
                    e.preventDefault();
                    return;
                  }
                  handleCardDragStart(def.kind, false);
                }}
                onPointerLeave={(e) => {
                  if (e.buttons === 1 && !locked && !cantAfford) {
                    handleCardDragStart(def.kind, false);
                  }
                }}
                className={`p-2.5 rounded-xl border-2 flex items-center gap-3 select-none ${
                  isDiamond
                    ? 'bg-[#f0faff] border-[#6bb6e0]'
                    : 'bg-[#fff8ea] border-[#c8a372]'
                } ${!locked && !cantAfford ? 'cursor-grab active:cursor-grabbing hover:border-[#6b4226]' : 'opacity-80'}`}
              >
                <div
                  className={`w-16 h-16 rounded-xl border shrink-0 flex items-center justify-center overflow-hidden relative ${
                    isDiamond ? 'bg-[#dcf3ff] border-[#78b8db]' : 'bg-[#efe3c8] border-[#c4a173]'
                  }`}
                >
                  {thumb ? (
                    <img src={thumb} alt={def.name} className="w-full h-full object-cover pointer-events-none" />
                  ) : (
                    <div
                      className="w-10 h-10 rounded-lg border border-black/15 shadow-inner flex items-center justify-center text-[10px] font-bold"
                      style={{
                        backgroundColor: def.color || '#a46b39',
                        color: (() => {
                          const hex = (def.color || '#a46b39').replace('#', '');
                          if (hex.length !== 6) return '#ffffff';
                          const r = parseInt(hex.slice(0, 2), 16);
                          const g = parseInt(hex.slice(2, 4), 16);
                          const b = parseInt(hex.slice(4, 6), 16);
                          return r * 0.299 + g * 0.587 + b * 0.114 > 170 ? '#1e293b' : '#ffffff';
                        })(),
                      }}
                    >
                      3D
                    </div>
                  )}
                  <span className="absolute bottom-0.5 right-0.5 text-[9px] font-bold px-1 rounded bg-[#3d2614]/80 text-white tabular-nums">
                    {def.width}×{def.depth}
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="font-bold text-sm text-[#3d2614] truncate">{def.name}</div>
                  <div className="text-[11px] text-[#755032] line-clamp-2">{def.desc}</div>
                  <div className="text-[10px] font-bold text-[#526e28] mt-0.5 tabular-nums flex items-center gap-1.5">
                    <span>มีแล้ว: {have}</span>
                    {def.isStudioCustom ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#7c3aed]">Studio</span>
                      </>
                    ) : null}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={locked || cantAfford}
                  onClick={() => {
                    onSelectPlaceable(def.kind, false);
                    onClose();
                  }}
                  className={`${
                    isDiamond
                      ? 'bg-[#2ba4e0] border-2 border-[#134c6e] text-white hover:brightness-110 disabled:bg-[#c5e2f2] disabled:border-[#5f8ca8] disabled:text-[#1b4661] disabled:cursor-not-allowed'
                      : 'wood-btn'
                  } px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1 cursor-pointer`}
                >
                  {locked ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>LV.{def.unlockLevel}</span>
                    </>
                  ) : isDiamond ? (
                    <>
                      <DiamondIcon className="w-4 h-4" />
                      <span className="tabular-nums">{def.cost}</span>
                    </>
                  ) : (
                    <>
                      <CoinIcon className="w-4 h-4" />
                      <span className="tabular-nums">{def.cost}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ModalShell>
  );
};

// ---------- STORAGE (BARN = CROPS & FOODS, GRANARY/SILO = UPGRADE PARTS) ----------

export const StorageModal: React.FC<{
  state: SaveState;
  lang?: 'th' | 'en';
  initialTab?: 'barn' | 'silo' | 'encyclopedia';
  onClose: () => void;
  onUpgrade: (storage: 'silo' | 'barn', method: 'coins' | 'parts', useDiamondsForMissing?: boolean) => void;
}> = ({ state, lang = 'th', initialTab = 'barn', onClose, onUpgrade }) => {
  const isEn = lang === 'en';
  const [tab, setTab] = useState<'barn' | 'silo' | 'encyclopedia'>(initialTab);
  const [filter, setFilter] = useState<'all' | 'crop' | 'animal_product' | 'processed'>('all');
  const [cropSearch, setCropSearch] = useState('');
  const [cropSort, setCropSort] = useState<CropSortKey>('unlockLevel');

  const barnUsed = getStorageUsed(state, 'barn');
  const barnCap = getStorageCapacity(state, 'barn');
  const siloUsed = getStorageUsed(state, 'silo');
  const siloCap = getStorageCapacity(state, 'silo');

  const storageTab: 'barn' | 'silo' = tab === 'silo' ? 'silo' : 'barn';
  const used = storageTab === 'barn' ? barnUsed : siloUsed;
  const cap = storageTab === 'barn' ? barnCap : siloCap;
  const pct = Math.min(100, Math.round((used / Math.max(1, cap)) * 100));
  const coinCost = getUpgradeCost(cap, storageTab);
  const upgradeTier = getStorageUpgradeTier(state, storageTab);
  const partsSpec = getStoragePartsUpgradeSpec(storageTab, upgradeTier);
  const canUseParts = canUpgradeStorageWithParts(state, storageTab);
  const missingDiaCost = getMissingMaterialsDiamondCost(state, partsSpec.parts).missingCost;
  const dailyCap = state.economyConfig?.dailyDropCap ?? 80;
  const dropsToday = state.materialDropTracker?.dropsToday ?? 0;
  const actionCount = state.materialDropTracker?.actionsCount ?? 0;
  const nextDropAt = state.materialDropTracker?.nextDropAtActions ?? (state.economyConfig?.actionsPerDrop ?? 20);

  const barnItems = Object.entries(state.inventory)
    .filter(([id, qty]) => {
      const def = PRODUCTS[id as ProductId];
      if (!def || !qty || qty <= 0) return false;
      if (filter === 'all') return true;
      return def.category === filter;
    })
    .map(([id, qty]) => ({ def: PRODUCTS[id as ProductId], qty: qty || 0 }))
    .sort((a, b) => a.def.category.localeCompare(b.def.category) || b.qty - a.qty);

  const encyclopediaRows = buildCropEncyclopedia(CROP_LIST, {
    query: cropSearch,
    sortBy: cropSort,
  });
  const bestCoinsPerMinRow = buildCropEncyclopedia(CROP_LIST, {
    sortBy: 'coinsPerMin',
    sortDir: 'desc',
  })[0];

  const modalTitle =
    tab === 'barn'
      ? isEn ? 'Barn' : 'โรงนา (Barn)'
      : tab === 'silo'
        ? isEn ? 'Silo' : 'ยุ้งฉาง (Silo)'
        : isEn ? 'Crop Encyclopedia' : 'สารานุกรมพืช (Crop Encyclopedia)';
  const modalSubtitle =
    tab === 'barn'
      ? isEn
        ? `Crops, fruits, animal products & crafted foods · ${barnUsed} / ${barnCap}`
        : `เก็บพืชผล ผลไม้ ผลผลิตสัตว์ และอาหารแปรรูป · ความจุ ${barnUsed} / ${barnCap}`
      : tab === 'silo'
        ? isEn
          ? `Upgrade parts & tools · ${siloUsed} / ${siloCap}`
          : `เก็บอุปกรณ์และชิ้นส่วนสำหรับอัปเกรดต่างๆ · ความจุ ${siloUsed} / ${siloCap}`
        : isEn
          ? `Growth times, profit margins & harvest yields for all ${CROP_LIST.length} crops (×${CROP_HARVEST_YIELD_PER_PLOT}/plot)`
          : `เวลาเติบโต อัตรากำไร และผลผลิตต่อแปลงครบทั้ง ${CROP_LIST.length} ชนิด (เก็บเกี่ยว ×${CROP_HARVEST_YIELD_PER_PLOT}/แปลง)`;

  return (
    <ModalShell
      title={modalTitle}
      subtitle={modalSubtitle}
      onClose={onClose}
      widthClass="max-w-2xl"
    >
      {/* Main Tabs */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2 mb-3">
        <button
          type="button"
          data-testid="storage-tab-barn"
          onClick={() => setTab('barn')}
          className={`px-2 sm:px-3 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-sm font-bold border-2 cursor-pointer transition-colors flex flex-col items-center justify-center ${
            tab === 'barn'
              ? 'bg-[#e66c5c] border-[#6b261e] text-white shadow-sm'
              : 'bg-[#f0e2c6] border-[#c4a173] text-[#6b472a] hover:bg-[#f7ebd0]'
          }`}
        >
          <span className="truncate max-w-full">{isEn ? 'Barn' : 'โรงนา'}</span>
          <span className="text-[10px] sm:text-[11px] opacity-90 tabular-nums">
            {barnUsed} / {barnCap}
          </span>
        </button>
        <button
          type="button"
          data-testid="storage-tab-silo"
          onClick={() => setTab('silo')}
          className={`px-2 sm:px-3 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-sm font-bold border-2 cursor-pointer transition-colors flex flex-col items-center justify-center ${
            tab === 'silo'
              ? 'bg-[#f5b638] border-[#6b4226] text-[#3d2614] shadow-sm'
              : 'bg-[#f0e2c6] border-[#c4a173] text-[#6b472a] hover:bg-[#f7ebd0]'
          }`}
        >
          <span className="truncate max-w-full">{isEn ? 'Silo' : 'ยุ้งฉาง'}</span>
          <span className="text-[10px] sm:text-[11px] opacity-90 tabular-nums">
            {siloUsed} / {siloCap}
          </span>
        </button>
        <button
          type="button"
          data-testid="storage-tab-encyclopedia"
          onClick={() => setTab('encyclopedia')}
          className={`px-2 sm:px-3 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-sm font-bold border-2 cursor-pointer transition-colors flex flex-col items-center justify-center ${
            tab === 'encyclopedia'
              ? 'bg-[#4f9d3a] border-[#265414] text-white shadow-sm'
              : 'bg-[#f0e2c6] border-[#c4a173] text-[#6b472a] hover:bg-[#f7ebd0]'
          }`}
        >
          <span className="flex items-center gap-1 truncate max-w-full">
            <BookOpen className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
            <span className="sm:hidden">{isEn ? 'Crops' : 'สารานุกรม'}</span>
            <span className="hidden sm:inline">{isEn ? 'Crop Guide' : 'สารานุกรมพืช'}</span>
          </span>
          <span className="text-[10px] sm:text-[11px] opacity-90 tabular-nums">
            {CROP_LIST.length} {isEn ? 'crops' : 'ชนิด'}
          </span>
        </button>
      </div>

      {tab === 'encyclopedia' ? (
        <div className="space-y-3" data-testid="crop-encyclopedia-panel">
          {/* Summary Strip */}
          <div className="grid grid-cols-3 gap-2">
            <div className="p-2.5 rounded-xl bg-[#f0e2c6] border border-[#c8a372]">
              <div className="text-[10px] font-bold text-[#755032]">
                {isEn ? 'Total Crops' : 'ชนิดพืชทั้งหมด'}
              </div>
              <div className="text-sm sm:text-base font-extrabold text-[#3d2614] tabular-nums">
                {CROP_LIST.length}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#f0e2c6] border border-[#c8a372]">
              <div className="text-[10px] font-bold text-[#755032]">
                {isEn ? 'Yield / Plot' : 'ผลผลิต / แปลง'}
              </div>
              <div className="text-sm sm:text-base font-extrabold text-[#265414] tabular-nums">
                ×{CROP_HARVEST_YIELD_PER_PLOT}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#e3f7d8] border border-[#6ca853]">
              <div className="text-[10px] font-bold text-[#2f5d1a]">
                {isEn ? 'Top Coins/Min' : 'คุ้มสุด / นาที'}
              </div>
              <div className="text-xs sm:text-sm font-extrabold text-[#245912] truncate">
                {bestCoinsPerMinRow
                  ? `${isEn ? bestCoinsPerMinRow.crop.enName : bestCoinsPerMinRow.crop.name}`
                  : '-'}
              </div>
            </div>
          </div>

          {/* Search & Sort Controls */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8c6b47] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                data-testid="crop-encyclopedia-search"
                value={cropSearch}
                onChange={(e) => setCropSearch(e.target.value)}
                placeholder={isEn ? 'Search crops...' : 'ค้นหาชื่อพืช...'}
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] text-xs font-medium text-[#3d2614] placeholder:text-[#a0805d] focus:outline-none focus:border-[#6b4226]"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: 'unlockLevel', label: isEn ? 'Level' : 'เลเวล' },
                  { id: 'growSeconds', label: isEn ? 'Time' : 'เวลาโต' },
                  { id: 'profitPerPlot', label: isEn ? 'Profit' : 'กำไร' },
                  { id: 'coinsPerMin', label: isEn ? 'Coin/m' : 'เหรียญ/น.' },
                  { id: 'expPerMin', label: 'EXP/m' },
                ] as Array<{ id: CropSortKey; label: string }>
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  data-testid={`crop-sort-${s.id}`}
                  onClick={() => setCropSort(s.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border-2 cursor-pointer transition-colors ${
                    cropSort === s.id
                      ? 'bg-[#6b4226] border-[#3d2614] text-[#fff8ea]'
                      : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b] hover:bg-[#fae8c3]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Crop List */}
          {encyclopediaRows.length === 0 ? (
            <div className="py-8 text-center text-xs font-medium text-[#7a5638]">
              {isEn ? 'No crops match your search.' : 'ไม่พบพืชที่ตรงกับคำค้นหา'}
            </div>
          ) : (
            <div className="space-y-2">
              {encyclopediaRows.map((row) => {
                const { crop } = row;
                const locked = state.level < crop.unlockLevel;
                const ownedQty = state.inventory[crop.id] || 0;
                return (
                  <div
                    key={crop.id}
                    data-testid={`crop-row-${crop.id}`}
                    className={`p-2.5 rounded-xl border-2 flex flex-col sm:flex-row sm:items-center gap-2.5 ${
                      locked
                        ? 'bg-[#f3ead8] border-[#c4a173]/70 opacity-85'
                        : 'bg-[#fff8ea] border-[#c8a372]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 sm:w-44 shrink-0">
                      <div className="w-10 h-10 rounded-xl bg-[#f3e4c8] border border-[#c4a173] flex items-center justify-center shrink-0">
                        <ProductIcon id={crop.id} className="w-7 h-7" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-bold text-xs sm:text-sm text-[#3d2614] truncate">
                            {isEn ? crop.enName : crop.name}
                          </span>
                          {locked ? <Lock className="w-3 h-3 text-[#8c6b47] shrink-0" /> : null}
                        </div>
                        <div className="text-[10px] text-[#755032] flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold">LV.{crop.unlockLevel}</span>
                          {crop.rarity === 'rare' ? (
                            <span className="text-[#9a6300] font-bold">· {isEn ? 'Rare' : 'หายาก'}</span>
                          ) : crop.rarity === 'epic' ? (
                            <span className="text-[#0c6882] font-bold">· {isEn ? 'Epic' : 'มหากาพย์'}</span>
                          ) : null}
                          {ownedQty > 0 ? (
                            <span className="tabular-nums text-[#265414] font-bold">
                              · {isEn ? `In barn ${ownedQty}` : `ในคลัง ${ownedQty}`}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 flex-1 text-center">
                      <div className="rounded-lg bg-[#f3e4c8]/70 px-1.5 py-1">
                        <div className="text-[9px] font-bold text-[#755032] flex items-center justify-center gap-0.5">
                          <Clock className="w-2.5 h-2.5" />
                          {isEn ? 'Grow' : 'เวลาโต'}
                        </div>
                        <div className="text-[11px] font-extrabold text-[#3d2614] tabular-nums">
                          {formatGrowDuration(crop.growSeconds)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#f3e4c8]/70 px-1.5 py-1">
                        <div className="text-[9px] font-bold text-[#755032]">
                          {isEn ? 'Seed / Sell' : 'ทุน / ขาย'}
                        </div>
                        <div className="text-[11px] font-extrabold text-[#3d2614] tabular-nums">
                          {crop.seedCost}/{crop.sellPrice}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#e3f7d8] px-1.5 py-1">
                        <div className="text-[9px] font-bold text-[#2f5d1a]">
                          {isEn ? 'Profit (×2)' : 'กำไร (×2)'}
                        </div>
                        <div className="text-[11px] font-extrabold text-[#245912] tabular-nums">
                          +{row.profitPerPlot}
                          {row.profitMarginPct !== null ? (
                            <span className="text-[9px] font-bold ml-0.5 opacity-85">
                              ({row.profitMarginPct}%)
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold ml-0.5 opacity-85">
                              ({isEn ? 'Free' : 'ฟรี'})
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#fef3c7] px-1.5 py-1">
                        <div className="text-[9px] font-bold text-[#92400e]">
                          {isEn ? 'Rate / EXP' : 'นาที / EXP'}
                        </div>
                        <div className="text-[11px] font-extrabold text-[#78350f] tabular-nums">
                          {row.coinsPerMin}🪙
                          <span className="text-[9px] font-bold text-[#5c391b] block leading-none mt-0.5">
                            +{crop.exp} EXP
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <p className="text-[10px] text-[#7a5638] leading-snug pt-0.5">
            {isEn
              ? `Note: Profit and margin are calculated per plot using base sell price × ${CROP_HARVEST_YIELD_PER_PLOT} harvest yield minus seed cost. Weather and mutations grant bonus EXP and coins.`
              : `หมายเหตุ: คำนวณกำไรและอัตรากำไรต่อแปลงจากราคาขายพื้นฐาน × ผลผลิต ${CROP_HARVEST_YIELD_PER_PLOT} ชิ้น หักค่าเมล็ดพันธุ์แล้ว สภาพอากาศและพืชกลายพันธุ์จะให้โบนัส EXP และเหรียญเพิ่ม`}
          </p>
        </div>
      ) : (
        <>
          {/* Capacity Bar */}
          <div className="mb-3">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#5c391b] mb-1">
              <span>{isEn ? 'Used Capacity' : 'พื้นที่ใช้งาน'}</span>
              <span className="tabular-nums">
                {used} / {cap} ({pct}%)
              </span>
            </div>
            <div className="w-full h-3.5 rounded-full bg-[#e3d0ad] border-2 border-[#8f663c] overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${pct}%`,
                  backgroundColor: used >= cap ? '#d9483b' : storageTab === 'barn' ? '#d65a4c' : '#e8a829',
                }}
              />
            </div>
          </div>

          {/* Upgrade Card (Coin + Parts Options) */}
          <div className="mb-3 p-3 rounded-xl bg-[#f0e2c6] border-2 border-[#b58955] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#5c391b]">
              <span>
                ระดับอัปเกรด {storageTab === 'barn' ? 'โรงนา' : 'ยุ้งฉาง'}: Tier {upgradeTier} → {upgradeTier + 1} (ใช้ชิ้นส่วนละ {partsSpec.requiredEach})
              </span>
              <span className="tabular-nums px-2 py-0.5 rounded-lg bg-[#fff8ea] border border-[#c8a372] text-[#6b4226]">
                ดรอปวันนี้: {dropsToday}/{dailyCap} · ก้าวต่อไป {actionCount}/{nextDropAt}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                data-testid={`upgrade-${storageTab}-coins`}
                disabled={state.coins < coinCost}
                onClick={() => onUpgrade(storageTab, 'coins')}
                className="wood-btn py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-between gap-2 cursor-pointer disabled:opacity-50"
              >
                <span className="flex items-center gap-1">
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>อัปเกรด +20 ช่อง</span>
                </span>
                <span className="flex items-center gap-1 tabular-nums">
                  <CoinIcon className="w-4 h-4" />
                  {coinCost}
                </span>
              </button>

              <button
                type="button"
                data-testid={`upgrade-${storageTab}-parts`}
                disabled={!canUseParts && state.diamonds < missingDiaCost}
                onClick={() => onUpgrade(storageTab, 'parts', !canUseParts)}
                className={`${
                  canUseParts
                    ? 'green-btn text-white'
                    : 'bg-[#2ba4e0] border-2 border-[#134c6e] text-white hover:brightness-110'
                } py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-between gap-2 cursor-pointer disabled:opacity-45 disabled:grayscale`}
              >
                <span className="flex items-center gap-1">
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>อัปเกรด +{partsSpec.gain} ช่อง</span>
                </span>
                <span className="flex items-center gap-1.5 tabular-nums flex-wrap justify-end">
                  {(Object.entries(partsSpec.parts) as Array<[MaterialId, number]>).map(([mid, need]) => (
                    <span key={mid} className="flex items-center gap-0.5 text-[10px]">
                      <MaterialIcon id={mid} className="w-3.5 h-3.5" />
                      {state.materials[mid] || 0}/{need}
                    </span>
                  ))}
                  {!canUseParts && missingDiaCost > 0 ? (
                    <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black/20 text-[10px]">
                      <DiamondIcon className="w-3 h-3" />
                      ซื้อส่วนขาด {missingDiaCost}
                    </span>
                  ) : null}
                </span>
              </button>
            </div>
          </div>

          {tab === 'silo' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {MATERIAL_LIST.map((mat) => {
                const qty = state.materials[mat.id] || 0;
                return (
                  <div
                    key={mat.id}
                    className="p-3 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex items-center gap-3"
                  >
                    <div className="w-11 h-11 rounded-xl bg-[#f3e4c8] border border-[#c4a173] flex items-center justify-center shrink-0">
                      <MaterialIcon id={mat.id} className="w-7 h-7" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-xs sm:text-sm text-[#3d2614] truncate">{mat.name}</div>
                      <div className="text-[11px] text-[#755032] leading-tight">{MATERIALS[mat.id].desc}</div>
                    </div>
                    <span
                      className={`text-sm font-bold tabular-nums px-2.5 py-1 rounded-lg ${
                        qty > 0 ? 'bg-[#e3f7d8] text-[#265414]' : 'bg-[#f0dec0] text-[#8c6b47]'
                      }`}
                    >
                      {qty}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {[
              { id: 'all', label: 'ทั้งหมด' },
              { id: 'crop', label: 'พืชผล & ผลไม้' },
              { id: 'animal_product', label: 'ผลผลิตสัตว์' },
              { id: 'processed', label: 'อาหารแปรรูป' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id as typeof filter)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border-2 cursor-pointer ${
                  filter === f.id
                    ? 'bg-[#6b4226] border-[#3d2614] text-[#fff8ea]'
                    : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b] hover:bg-[#fae8c3]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {barnItems.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#7a5638]">
              ยังไม่มีสินค้าในหมวดนี้
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {barnItems.map(({ def, qty }) => (
                <div
                  key={def.id}
                  className="p-2.5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex items-center gap-2.5"
                >
                  <ProductIcon id={def.id} className="w-8 h-8 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-xs text-[#3d2614] truncate">{def.name}</div>
                    <div className="text-[11px] text-[#755032] tabular-nums">ขาย {def.sellPrice}🪙</div>
                  </div>
                  <span className="text-sm font-bold tabular-nums px-2 py-0.5 rounded-lg bg-[#f0dec0] text-[#3d2614]">
                    {qty}
                  </span>
                </div>
              ))}
            </div>
          )}
            </>
          )}
        </>
      )}
    </ModalShell>
  );
};

// ---------- ORDER BOARD ----------

function formatMmSs(totalSec: number): string {
  const s = Math.max(0, Math.ceil(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const OrdersModal: React.FC<{
  state: SaveState;
  onClose: () => void;
  onFulfill: (orderId: string) => void;
  onDiscard?: (orderId: string) => void;
  onSkipDiscard?: (slotIndex: number) => void;
  onCollectTruck?: () => void;
}> = ({ state, onClose, onFulfill, onDiscard, onSkipDiscard, onCollectTruck }) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  const fastTest = Boolean(state.economyConfig?.fastTestMode);
  const discardCooldownSec = getOrderDiscardCooldownSec(state.level, fastTest);
  const q = ensureTruckQueue(state);
  const truckAway = q.pendingOrders > 0 && !q.readyToCollect && nowMs < q.returnsAtMs;
  const truckRemSec = truckAway ? Math.max(0, (q.returnsAtMs - nowMs) / 1000) : 0;
  const truckReady = q.pendingOrders > 0 && (q.readyToCollect || nowMs >= q.returnsAtMs);

  const slots = Array.from({ length: ORDER_BOARD_SLOTS }, (_, slotIndex) => {
    const ord = state.orders.find((o) => o.slotIndex === slotIndex) || null;
    const disc = (state.discardedOrderSlots || []).find((d) => d.slotIndex === slotIndex) || null;
    return { slotIndex, ord, disc };
  });

  const readyCount = slots.filter((s) => s.ord && canFulfillOrder(state, s.ord)).length;
  const discardLabel = `${Math.floor(discardCooldownSec / 60)}:${String(discardCooldownSec % 60).padStart(2, '0')}`;

  return (
    <ModalShell
      title="กระดานคำสั่งซื้อ (Order Board)"
      subtitle={`ส่งสินค้าต่อเนื่องได้ทันทีไม่ต้องรอรถกลับ · พร้อมส่ง ${readyCount}/9 · บัตรกำนัล ${state.vouchers || 0}`}
      onClose={onClose}
      widthClass="max-w-4xl"
    >
      {/* Live Truck Status / Faster Trucks Queue Bar */}
      <div
        className={`mb-3 p-3 rounded-xl border-2 flex flex-wrap items-center justify-between gap-2.5 ${
          truckReady
            ? 'bg-gradient-to-r from-[#fef08a] via-[#fde047] to-[#fcd34d] border-[#a16207]'
            : truckAway
            ? 'bg-[#e0f2fe] border-[#0284c7]'
            : 'bg-[#f3e4c8] border-[#b58955]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center border-2 shrink-0 ${
              truckReady
                ? 'bg-[#f59e0b] border-[#78350f] text-white animate-bounce'
                : truckAway
                ? 'bg-[#0284c7] border-[#075985] text-white'
                : 'bg-[#cf382d] border-[#6e1f1c] text-white'
            }`}
          >
            <Truck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-extrabold text-[#3d2614] flex items-center gap-1.5 flex-wrap">
              <span>
                {truckReady
                  ? `รถกระบะกลับมาแล้ว! (${q.pendingOrders} ออเดอร์)`
                  : truckAway
                  ? `กำลังส่งของ ${q.pendingOrders} ออเดอร์ (กลับใน ${Math.ceil(truckRemSec)}s)`
                  : 'รถกระบะจอดพร้อมออกส่ง!'}
              </span>
              {fastTest ? (
                <span className="px-1.5 py-0.5 rounded bg-[#7c3aed] text-white text-[10px]">
                  FAST 10x
                </span>
              ) : null}
            </div>
            <div className="text-[11px] font-bold text-[#6b472a] flex flex-wrap items-center gap-2 tabular-nums">
              {q.pendingOrders > 0 ? (
                <>
                  <span className="flex items-center gap-0.5 text-[#8a5500]">
                    <CoinIcon className="w-3.5 h-3.5" />+{q.stackedCoins}
                  </span>
                  <span className="flex items-center gap-0.5 text-[#0369a1]">
                    <StarIcon className="w-3.5 h-3.5" />+{q.stackedExp} XP
                  </span>
                  {q.stackedVouchers > 0 ? (
                    <span className="text-[#9d174d]">+{q.stackedVouchers} บัตรกำนัล</span>
                  ) : null}
                  {Object.entries(q.stackedMaterials || {}).map(([mid, qty]) =>
                    qty && qty > 0 ? (
                      <span key={mid} className="flex items-center gap-0.5 text-[#15803d]">
                        <MaterialIcon id={mid as MaterialId} className="w-3.5 h-3.5" />+{qty}
                      </span>
                    ) : null
                  )}
                </>
              ) : (
                <span>ส่งหลายออเดอร์ต่อกันได้ทันที รางวัลจะรวมกองไว้บนรถเมื่อกลับมา</span>
              )}
            </div>
          </div>
        </div>

        {truckReady && onCollectTruck ? (
          <button
            type="button"
            data-testid="collect-truck-rewards"
            onClick={onCollectTruck}
            className="green-btn px-4 py-2 rounded-xl text-xs font-extrabold text-white flex items-center gap-1.5 cursor-pointer shadow-md"
          >
            <Gift className="w-4 h-4" />
            <span>รับรางวัลกองโต!</span>
          </button>
        ) : (
          <div className="text-[11px] font-bold text-[#6e492c] tabular-nums">
            ฉีกใบใหม่รอ {discardLabel} (ตาม LV.{state.level})
          </div>
        )}
      </div>

      {/* Authentic 9-Slot Cork/Wooden Order Board */}
      <div className="p-3 rounded-2xl bg-[#9e6a3b] border-4 border-[#5c3618] shadow-inner">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {slots.map(({ slotIndex, ord, disc }) => {
            if (!ord || disc) {
              const remSec = disc ? Math.max(0, (disc.expiresAtMs - nowMs) / 1000) : 0;
              const skipCost = getDiscardSkipDiamondCost(remSec, fastTest);
              return (
                <div
                  key={`slot-empty-${slotIndex}`}
                  data-testid={`order-slot-empty-${slotIndex}`}
                  className="min-h-[178px] p-3 rounded-xl bg-[#7f5129]/80 border-2 border-dashed border-[#d9b382]/60 flex flex-col items-center justify-center gap-2 text-center text-[#fff3d6]"
                >
                  <Clock className="w-6 h-6 text-[#ffe082]" />
                  <div className="text-xs font-bold">รอคำสั่งซื้อใหม่</div>
                  <div className="text-lg font-extrabold tabular-nums tracking-wide text-[#ffe066]">
                    {formatMmSs(remSec)}
                  </div>
                  {onSkipDiscard && disc ? (
                    <button
                      type="button"
                      data-testid={`skip-discard-${slotIndex}`}
                      disabled={state.diamonds < skipCost}
                      onClick={() => onSkipDiscard(slotIndex)}
                      className="px-3 py-1.5 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] border-2 border-[#082f49] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-45"
                    >
                      <DiamondIcon className="w-3.5 h-3.5" />
                      <span>ข้ามด้วย {skipCost} เพชร</span>
                    </button>
                  ) : null}
                </div>
              );
            }

            const ready = canFulfillOrder(state, ord);
            const isSpecial = Boolean(ord.isSpecial);
            return (
              <div
                key={ord.id}
                data-testid={`order-slot-${slotIndex}`}
                className={`relative min-h-[178px] p-3 rounded-xl border-2 flex flex-col justify-between gap-2 shadow-md transition-transform ${
                  ready
                    ? 'bg-[#f0fdf4] border-[#16a34a] ring-2 ring-[#86efac]/70'
                    : isSpecial
                    ? 'bg-[#fffbeb] border-[#d97706] ring-2 ring-[#fde68a]/80'
                    : 'bg-[#fff8ea] border-[#c8a372]'
                }`}
              >
                {/* Thumbtack pin + Ready badge */}
                <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[#dc2626] border-2 border-[#7f1d1d] shadow-sm" />
                {ready ? (
                  <span
                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#16a34a] text-white flex items-center justify-center border-2 border-white shadow"
                    title="สินค้าครบพร้อมส่ง!"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </span>
                ) : null}

                {/* Header: Customer portrait & tear-off button */}
                <div className="flex items-start justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-extrabold border-2 border-white shadow-sm shrink-0"
                      style={{ backgroundColor: ord.customerColor || '#d97706' }}
                    >
                      {ord.customerInitial || ord.customer.slice(0, 1)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#3d2614] truncate">{ord.customer}</div>
                      <div
                        className={`text-[10px] font-bold truncate ${
                          isSpecial ? 'text-[#b45309]' : 'text-[#7a5638]'
                        }`}
                      >
                        {isSpecial ? (
                          <span className="inline-flex items-center gap-0.5">
                            <Sparkles className="w-3 h-3" />
                            {ord.specialType === 'double_event' ? 'อีเวนต์ ×2!' : 'ออเดอร์พิเศษ!'}
                          </span>
                        ) : (
                          ord.title
                        )}
                      </div>
                    </div>
                  </div>
                  {onDiscard ? (
                    <button
                      type="button"
                      title="ฉีกออเดอร์ทิ้ง"
                      data-testid={`discard-order-${slotIndex}`}
                      onClick={() => onDiscard(ord.id)}
                      className="w-6 h-6 rounded-lg bg-[#fee2e2] hover:bg-[#fecaca] border border-[#f87171] text-[#b91c1c] flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  ) : null}
                </div>

                {/* Required items (1-3) */}
                <div className="flex flex-col gap-1">
                  {ord.items.map((req) => {
                    const have = state.inventory[req.productId] || 0;
                    const enough = have >= req.qty;
                    return (
                      <div
                        key={req.productId}
                        className={`flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-bold ${
                          enough
                            ? 'bg-[#dcfce7] border-[#4ade80] text-[#14532d]'
                            : 'bg-[#fff1f2] border-[#fda4af] text-[#881337]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <ProductIcon id={req.productId} className="w-4 h-4 shrink-0" />
                          <span className="truncate">{PRODUCTS[req.productId].name}</span>
                        </span>
                        <span className="tabular-nums shrink-0">
                          {have}/{req.qty}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Rewards & Send Truck CTA */}
                <div className="space-y-1.5 pt-1 border-t border-[#d4b48c]/60">
                  <div className="flex items-center justify-between gap-1 text-[11px] font-extrabold tabular-nums">
                    <div className="flex items-center gap-2">
                      <span className="flex items-center gap-0.5 text-[#8a5500]">
                        <CoinIcon className="w-3.5 h-3.5" />
                        {ord.coinReward}
                      </span>
                      <span className="flex items-center gap-0.5 text-[#0369a1]">
                        <StarIcon className="w-3.5 h-3.5" />
                        {ord.expReward}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {ord.bonusMaterial ? (
                        <span
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#fef3c7] border border-[#f59e0b] text-[#92400e] text-[10px]"
                          title={`โบนัส: ${MATERIALS[ord.bonusMaterial].name}`}
                        >
                          <MaterialIcon id={ord.bonusMaterial} className="w-3.5 h-3.5" />+1
                        </span>
                      ) : null}
                      {ord.bonusVouchers ? (
                        <span className="px-1.5 py-0.5 rounded bg-[#fce7f3] border border-[#ec4899] text-[#9d174d] text-[10px]">
                          🎫 +{ord.bonusVouchers}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`send-truck-${slotIndex}`}
                    disabled={!ready}
                    onClick={() => onFulfill(ord.id)}
                    className="green-btn w-full py-1.5 rounded-xl text-[11px] font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:grayscale"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span>{truckAway ? 'โหลดขึ้นรถต่อทันที!' : 'ส่งรถบรรทุก!'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </ModalShell>
  );
};

// ---------- ROADSIDE STAND ----------

export const RoadsideModal: React.FC<{
  state: SaveState;
  onClose: () => void;
  onSell: (slotId: string, productId: ProductId, qty: number) => void;
  onSellCustom?: (
    slotId: string,
    productId: ProductId,
    qty: number,
    customPrice: number,
    advertise: boolean,
    useDiamondForAd: boolean
  ) => void;
  onSellMaterial?: (slotId: string, materialId: MaterialId, qty: number, customPrice: number) => void;
  onCollect: (slotId: string) => void;
}> = ({ state, onClose, onSell, onSellCustom, onSellMaterial, onCollect }) => {
  const [activeSlot, setActiveSlot] = useState<string | null>(null);
  const [sellTab, setSellTab] = useState<'product' | 'material'>('product');
  const [pickedProduct, setPickedProduct] = useState<ProductId | null>(null);
  const [pickedMaterial, setPickedMaterial] = useState<MaterialId | null>(null);
  const [pickQty, setPickQty] = useState(1);
  const [pickPrice, setPickPrice] = useState(1);
  const [advertise, setAdvertise] = useState(false);

  const unlocked = isSpecialZoneUnlocked(state, 'roadside_shop');
  const adCooldownMs = 5 * 60 * 1000;
  const lastAdAt = state.dailyDirtAdvertAtMs || 0;
  const freeAdReady = Date.now() - lastAdAt >= adCooldownMs;
  const owned = Object.entries(state.inventory)
    .filter(([, qty]) => (qty || 0) > 0)
    .map(([id, qty]) => ({ def: PRODUCTS[id as ProductId], qty: qty || 0 }));
  const ownedMaterials = BARN_SILO_UPGRADE_MATERIALS.filter((id) => (state.materials[id] || 0) > 0).map((id) => ({
    def: MATERIALS[id],
    qty: state.materials[id] || 0,
  }));

  if (!unlocked) {
    return (
      <ModalShell
        title="แผงขายของริมทาง (Roadside Shop)"
        subtitle="ปลดล็อกที่เลเวล 7"
        onClose={onClose}
      >
        <div className="py-10 text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-[#f3e3c3] border-2 border-[#b58453] flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8 text-[#7a4b25]" />
          </div>
          <div className="text-base font-bold text-[#3d2614]">แผงขายของริมทางปลดล็อกที่ LV.7</div>
          <p className="text-xs text-[#6e492c] max-w-sm mx-auto">
            เลเวลปัจจุบันของคุณคือ LV.{state.level} เมื่อถึงเลเวล 7 จะสามารถตั้งราคาขายเอง (1 ถึง Max Price) และลงโฆษณาในหนังสือพิมพ์ Daily Dirt ได้
          </p>
        </div>
      </ModalShell>
    );
  }

  const pickedDef = pickedProduct ? PRODUCTS[pickedProduct] : null;
  const maxStock = pickedProduct ? state.inventory[pickedProduct] || 1 : 1;
  const maxAllowedPrice = pickedProduct ? getRoadsideMaxPrice(pickedProduct, pickQty) : 10;

  return (
    <ModalShell
      title="แผงขายของริมทาง (Roadside Shop)"
      subtitle="ตั้งราคาขายเองได้ตั้งแต่ 1 เหรียญถึง Max Price พร้อมโฆษณาใน Daily Dirt"
      onClose={onClose}
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
        {state.roadside.map((slot) => {
          const isMat = !!slot.materialId;
          const isSelling = (!!slot.productId || isMat) && !slot.sold;
          const rem = isSelling ? Math.max(0, Math.ceil(slot.sellsAt - state.simTime)) : 0;
          return (
            <div
              key={slot.id}
              className={`p-3 rounded-xl border-2 flex flex-col items-center justify-between gap-2 min-h-[130px] relative ${
                slot.sold
                  ? 'bg-[#fff3bf] border-[#d99b1e]'
                  : isSelling
                  ? 'bg-[#f4f8ff] border-[#78a2cc]'
                  : activeSlot === slot.id
                  ? 'bg-[#ffefd1] border-[#6b4226]'
                  : 'bg-[#fff8ea] border-[#c8a372]'
              }`}
            >
              {slot.advertised && !slot.sold ? (
                <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-[#f59e0b] text-white text-[9px] font-bold">
                  AD
                </span>
              ) : null}
              {!slot.productId && !slot.materialId ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveSlot(slot.id);
                    setPickedProduct(null);
                    setPickedMaterial(null);
                  }}
                  className="w-full h-full flex flex-col items-center justify-center gap-1 text-[#7a5638] hover:text-[#3d2614] cursor-pointer"
                >
                  <Plus className="w-6 h-6" />
                  <span className="text-xs font-bold">วางขายสินค้า</span>
                </button>
              ) : (
                <>
                  {slot.materialId ? (
                    <MaterialIcon id={slot.materialId} className="w-9 h-9" />
                  ) : slot.productId ? (
                    <ProductIcon id={slot.productId} className="w-9 h-9" />
                  ) : null}
                  <div className="text-center">
                    <div className="text-xs font-bold text-[#3d2614]">
                      {slot.materialId
                        ? MATERIALS[slot.materialId].name
                        : slot.productId
                        ? PRODUCTS[slot.productId].name
                        : ''}{' '}
                      ×{slot.qty}
                    </div>
                    <div className="text-[11px] font-bold text-[#8a5500] tabular-nums flex items-center justify-center gap-1">
                      <CoinIcon className="w-3.5 h-3.5" />
                      {slot.price}
                    </div>
                  </div>
                  {slot.sold ? (
                    <div className="w-full space-y-1 text-center">
                      {slot.buyerName ? (
                        <div className="text-[10px] font-bold text-[#92400e] truncate">
                          ซื้อโดย {slot.buyerName}
                        </div>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => onCollect(slot.id)}
                        className="green-btn w-full py-1 rounded-lg text-[11px] font-bold text-white cursor-pointer"
                      >
                        เก็บเหรียญ!
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] text-[#45688a] tabular-nums">กำลังขาย {rem}s</span>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>

      {activeSlot ? (
        <div className="p-3 rounded-xl bg-[#f0e1c2] border-2 border-[#b58955] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#3d2614]">
              {pickedDef ? `ตั้งราคา: ${pickedDef.name}` : 'เลือกสินค้าเพื่อวางขาย'}
            </span>
            <button
              type="button"
              onClick={() => {
                if (pickedProduct) setPickedProduct(null);
                else setActiveSlot(null);
              }}
              className="text-xs text-[#6e492c] underline cursor-pointer"
            >
              {pickedProduct ? 'เปลี่ยนสินค้า' : 'ยกเลิก'}
            </button>
          </div>

          {!pickedProduct && !pickedMaterial ? (
            <div className="space-y-2.5">
              {onSellMaterial ? (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSellTab('product')}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      sellTab === 'product'
                        ? 'bg-[#6b4226] border-[#3d2614] text-white'
                        : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b]'
                    }`}
                  >
                    พืช &amp; อาหาร
                  </button>
                  <button
                    type="button"
                    onClick={() => setSellTab('material')}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      sellTab === 'material'
                        ? 'bg-[#6b4226] border-[#3d2614] text-white'
                        : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b]'
                    }`}
                  >
                    อุปกรณ์อัปเกรด (Barn/Silo)
                  </button>
                </div>
              ) : null}

              {sellTab === 'material' && onSellMaterial ? (
                ownedMaterials.length === 0 ? (
                  <p className="text-xs text-[#7a5638]">ไม่มีชิ้นส่วนอัปเกรด Barn/Silo ในคลัง</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {ownedMaterials.map(({ def, qty }) => (
                      <button
                        key={def.id}
                        type="button"
                        onClick={() => {
                          setPickedMaterial(def.id);
                          setPickQty(1);
                          setPickPrice(def.diamondCost * 60);
                        }}
                        className="p-2 rounded-lg bg-[#fff8ea] border border-[#b89262] hover:border-[#6b4226] flex items-center gap-2 text-left cursor-pointer"
                      >
                        <MaterialIcon id={def.id} className="w-6 h-6 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#3d2614] truncate">{def.name}</div>
                          <div className="text-[10px] text-[#7a5638] tabular-nums">
                            มี {qty} · Max {def.diamondCost * 60}🪙/ชิ้น
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )
              ) : owned.length === 0 ? (
                <p className="text-xs text-[#7a5638]">ไม่มีสินค้าในคลัง</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {owned.map(({ def, qty }) => (
                    <button
                      key={def.id}
                      type="button"
                      onClick={() => {
                        const defaultQty = Math.min(qty, 3);
                        setPickedProduct(def.id);
                        setPickQty(defaultQty);
                        setPickPrice(getRoadsideMaxPrice(def.id, defaultQty));
                        setAdvertise(freeAdReady);
                      }}
                      className="p-2 rounded-lg bg-[#fff8ea] border border-[#b89262] hover:border-[#6b4226] flex items-center gap-2 text-left cursor-pointer"
                    >
                      <ProductIcon id={def.id} className="w-6 h-6 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#3d2614] truncate">{def.name}</div>
                        <div className="text-[10px] text-[#7a5638] tabular-nums">
                          มี {qty} · Max {getRoadsideMaxPrice(def.id, Math.min(qty, 3))}🪙
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : pickedMaterial && onSellMaterial ? (
            <div className="space-y-2.5 bg-[#fff8ea] border border-[#c8a372] rounded-xl p-3">
              <div className="flex items-center gap-3">
                <MaterialIcon id={pickedMaterial} className="w-9 h-9 shrink-0" />
                <div className="flex-1 space-y-1">
                  <div className="flex justify-between text-xs font-bold text-[#3d2614]">
                    <span>{MATERIALS[pickedMaterial].name}</span>
                    <span className="tabular-nums">
                      {pickQty} / {state.materials[pickedMaterial] || 1}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={Math.max(1, Math.min(10, state.materials[pickedMaterial] || 1))}
                    value={pickQty}
                    onChange={(e) => {
                      const nextQ = Number(e.target.value);
                      setPickQty(nextQ);
                      setPickPrice(MATERIALS[pickedMaterial].diamondCost * 60 * nextQ);
                    }}
                    className="w-full accent-[#6b4226]"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between text-xs font-bold text-[#3d2614]">
                <span>ราคาขายรวม</span>
                <span className="flex items-center gap-1 text-[#8a5500] tabular-nums">
                  <CoinIcon className="w-3.5 h-3.5" />
                  {pickPrice}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPickedMaterial(null)}
                  className="wood-btn px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                >
                  ย้อนกลับ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSellMaterial(activeSlot, pickedMaterial, pickQty, pickPrice);
                    setPickedMaterial(null);
                    setActiveSlot(null);
                  }}
                  className="green-btn flex-1 py-1.5 rounded-xl text-xs font-bold text-white cursor-pointer"
                >
                  วางขายอุปกรณ์นี้!
                </button>
              </div>
            </div>
          ) : pickedProduct ? (
            <div className="space-y-2.5 bg-[#fff8ea] border border-[#c8a372] rounded-xl p-3">
              <div className="flex items-center gap-3">
                <ProductIcon id={pickedProduct} className="w-9 h-9 shrink-0" />
                <div className="flex-1 space-y-1">
                  <div className="flex justify-between text-xs font-bold text-[#3d2614]">
                    <span>จำนวน</span>
                    <span className="tabular-nums">
                      {pickQty} / {maxStock}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={Math.max(1, Math.min(10, maxStock))}
                    value={pickQty}
                    onChange={(e) => {
                      const nextQ = Number(e.target.value);
                      setPickQty(nextQ);
                      const nextMax = getRoadsideMaxPrice(pickedProduct, nextQ);
                      setPickPrice(Math.min(nextMax, Math.max(1, Math.round((nextMax * 0.85)))));
                    }}
                    className="w-full accent-[#6b4226]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-[#3d2614]">
                  <span>ราคาขาย (1 – {maxAllowedPrice})</span>
                  <span className="flex items-center gap-1 text-[#8a5500] tabular-nums">
                    <CoinIcon className="w-3.5 h-3.5" />
                    {pickPrice}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={Math.max(1, maxAllowedPrice)}
                  value={Math.min(maxAllowedPrice, Math.max(1, pickPrice))}
                  onChange={(e) => setPickPrice(Number(e.target.value))}
                  className="w-full accent-[#e6a42b]"
                />
              </div>

              <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#fff3d6] border border-[#d6b174] text-xs font-bold text-[#4a2e16] cursor-pointer">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={advertise}
                    onChange={(e) => setAdvertise(e.target.checked)}
                    className="w-4 h-4 accent-[#16a34a]"
                  />
                  <span>ลงโฆษณา Daily Dirt (ขายไวขึ้น!)</span>
                </span>
                <span className="text-[11px] flex items-center gap-1">
                  {freeAdReady ? (
                    <span className="text-[#15803d]">ฟรี</span>
                  ) : (
                    <>
                      <DiamondIcon className="w-3.5 h-3.5" />
                      <span>1</span>
                    </>
                  )}
                </span>
              </label>

              <button
                type="button"
                disabled={advertise && !freeAdReady && state.diamonds < 1}
                onClick={() => {
                  const safePrice = Math.min(maxAllowedPrice, Math.max(1, Math.round(pickPrice)));
                  if (onSellCustom) {
                    onSellCustom(activeSlot, pickedProduct, pickQty, safePrice, advertise, !freeAdReady);
                  } else {
                    onSell(activeSlot, pickedProduct, pickQty);
                  }
                  setPickedProduct(null);
                  setActiveSlot(null);
                }}
                className="green-btn w-full py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-45"
              >
                วางขายเลย! ({pickPrice} เหรียญ)
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </ModalShell>
  );
};

// ---------- PRODUCTION MACHINE ----------

export const MachineModal: React.FC<{
  state: SaveState;
  itemId: string;
  onClose: () => void;
  onProduce: (itemId: string, recipeId: string) => void;
  onCollect: (itemId: string) => void;
  onUnlockSlot: (itemId: string) => void;
  onSpeedUp?: (itemId: string, jobId?: string) => void;
}> = ({ state, itemId, onClose, onProduce, onCollect, onUnlockSlot, onSpeedUp }) => {
  const item = state.items.find((i) => i.id === itemId);
  if (!item) return null;
  const def = PLACEABLES[item.kind];
  const recipes = RECIPES.filter((r) => r.machine === def.machineKind);
  const queue = item.queue || [];
  const maxSlots = item.maxSlots ?? 2;
  const nextSlotCost = getNextMachineSlotCost(maxSlots);
  const canUnlockMore = maxSlots < 9;
  const canAffordUnlock = state.diamonds >= nextSlotCost;
  const readyCount = queue.filter((j) => state.simTime >= j.readyAt).length;
  const discountPct = state.economyConfig?.speedUpDiscountPct || 0;
  const mastery = def.machineKind ? getMachineMasteryInfo(state, def.machineKind) : null;

  return (
    <ModalShell
      title={def.name}
      subtitle={`คิวผลิต ${queue.length} / ${maxSlots} ช่อง (ปลดล็อกได้สูงสุด 9)`}
      onClose={onClose}
    >
      {/* Subtle Machine Mastery (1–3 Stars) bar */}
      {mastery ? (
        <div className="mb-3 px-3 py-2 rounded-xl bg-[#fbf2de] border-2 border-[#d4ab6a] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex items-center gap-0.5 shrink-0" aria-label={`ความชำนาญ ${mastery.stars} จาก 3 ดาว`}>
              {[1, 2, 3].map((n) => {
                const earned = mastery.stars >= n;
                return (
                  <Star
                    key={n}
                    className={
                      earned
                        ? 'w-4 h-4 fill-[#f59e0b] text-[#b45309]'
                        : 'w-4 h-4 text-[#c2a47a]'
                    }
                  />
                );
              })}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-[#4a2e16] leading-tight">
                ความชำนาญเครื่อง {mastery.stars}/3
              </div>
              <div className="flex flex-wrap items-center gap-1 mt-0.5">
                {MACHINE_MASTERY_TIERS.map((tier) => {
                  const active = mastery.stars >= tier.stars;
                  return (
                    <span
                      key={tier.stars}
                      className={`text-[10px] font-semibold px-1.5 py-[1px] rounded-md border leading-tight ${
                        active
                          ? 'bg-[#fef3c7] border-[#d97706] text-[#92400e]'
                          : 'bg-[#f4ead5] border-[#d6bf9c] text-[#8d6d49]'
                      }`}
                    >
                      {tier.stars === 1 ? '+10% เหรียญ' : tier.stars === 2 ? '+15% EXP' : '-15% เวลา'}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {mastery.nextTier ? (
              <div className="flex flex-col items-end">
                <div className="w-24 h-2 rounded-full bg-[#e4d2b4] overflow-hidden border border-[#c5a373]">
                  <div
                    className="h-full rounded-full bg-[#f59e0b] transition-all duration-300"
                    style={{ width: `${Math.round(mastery.progress * 100)}%` }}
                  />
                </div>
                <span className="text-[10px] font-bold text-[#755032] tabular-nums mt-0.5">
                  {mastery.producedCount}/{mastery.nextTier.requiredProduced} ชิ้น ·{' '}
                  {Math.round(mastery.totalProdSec)}/{mastery.nextTier.requiredProdSec}s
                </span>
              </div>
            ) : (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#fef3c7] border border-[#d97706] text-[#92400e]">
                เต็มระดับแล้ว
              </span>
            )}
          </div>
        </div>
      ) : null}

      {/* Production queue slots + diamond unlock button */}
      <div className="mb-4 p-3 rounded-xl bg-[#f0e2c6] border-2 border-[#b58955] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: maxSlots }).map((_, slotIdx) => {
              const j = queue[slotIdx];
              if (!j) {
                return (
                  <div
                    key={`empty_${slotIdx}`}
                    className="w-20 h-12 rounded-lg border-2 border-dashed border-[#b89262] bg-[#fff8ea]/60 flex items-center justify-center text-[10px] font-bold text-[#9c7850]"
                  >
                    ช่องว่าง
                  </div>
                );
              }
              const r = RECIPES.find((rc) => rc.id === j.recipeId);
              const done = state.simTime >= j.readyAt;
              const rem = Math.max(0, Math.ceil(j.readyAt - state.simTime));
              const speedCost = getSpeedUpDiamondCost(rem, discountPct);
              return (
                <div
                  key={j.id}
                  className={`px-2 h-12 rounded-lg border-2 text-xs font-bold flex items-center gap-1.5 ${
                    done
                      ? 'bg-[#d9f5c9] border-[#4f9431] text-[#224d10]'
                      : 'bg-[#fff8ea] border-[#c4a173] text-[#4a2e16]'
                  }`}
                >
                  {r ? <ProductIcon id={r.output} className="w-5 h-5" /> : null}
                  <div className="leading-tight">
                    <div className="text-[11px]">{r?.name}</div>
                    <div className="text-[10px] tabular-nums opacity-80">
                      {done ? 'เสร็จ!' : `${rem}s`}
                    </div>
                  </div>
                  {!done && onSpeedUp ? (
                    <button
                      type="button"
                      disabled={state.diamonds < speedCost}
                      onClick={() => onSpeedUp(item.id, j.id)}
                      className="ml-1 px-1.5 py-0.5 rounded bg-[#2ba4e0] border border-[#134c6e] text-white text-[10px] font-bold flex items-center gap-0.5 cursor-pointer disabled:opacity-45"
                      title="เร่งผลิตทันที"
                    >
                      <Zap className="w-2.5 h-2.5" />
                      <DiamondIcon className="w-3 h-3" />
                      <span className="tabular-nums">{speedCost}</span>
                    </button>
                  ) : null}
                </div>
              );
            })}

            {canUnlockMore ? (
              <button
                type="button"
                disabled={!canAffordUnlock}
                onClick={() => onUnlockSlot(item.id)}
                className="h-12 px-2.5 rounded-lg border-2 border-[#1f5d85] bg-[#d8f3ff] hover:bg-[#bfeaff] disabled:opacity-50 disabled:cursor-not-allowed text-[#154563] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                title="ปลดล็อกช่องคิวผลิตเพิ่ม"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
                <DiamondIcon className="w-4 h-4" />
                <span className="tabular-nums">{nextSlotCost}</span>
              </button>
            ) : null}
          </div>

          {readyCount > 0 ? (
            <button
              type="button"
              onClick={() => onCollect(item.id)}
              className="green-btn px-3 py-1.5 rounded-xl text-xs font-bold text-white cursor-pointer"
            >
              เก็บผลผลิต ({readyCount})
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5">
        {recipes.map((r) => {
          const locked = state.level < r.unlockLevel;
          const effSec = getEffectiveRecipeDuration(state, r);
          const hasTimeBonus = effSec < r.durationSec;
          const canCraft =
            !locked &&
            queue.length < maxSlots &&
            Object.entries(r.inputs).every(
              ([id, need]) => (state.inventory[id as ProductId] || 0) >= (need || 0)
            );
          return (
            <div
              key={r.id}
              className="p-3 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <ProductIcon id={r.output} className="w-9 h-9 shrink-0" />
                <div>
                  <div className="font-bold text-sm text-[#3d2614]">
                    {r.name}{' '}
                    {hasTimeBonus ? (
                      <span className="text-[11px] font-bold text-[#2f7d1c]">
                        <span className="line-through text-[#9c7850] font-medium mr-1">
                          {r.durationSec}s
                        </span>
                        ({effSec}s)
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-[#755032]">({effSec}s)</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 mt-0.5 text-[11px]">
                    {Object.entries(r.inputs).map(([pid, need]) => {
                      const have = state.inventory[pid as ProductId] || 0;
                      const ok = have >= (need || 0);
                      return (
                        <span
                          key={pid}
                          className={ok ? 'text-[#2c6619] font-semibold' : 'text-[#a62d26] font-semibold'}
                        >
                          {PRODUCTS[pid as ProductId].name} {have}/{need}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={!canCraft}
                onClick={() => onProduce(item.id, r.id)}
                className="wood-btn px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer"
              >
                {locked ? `LV.${r.unlockLevel}` : 'ผลิต'}
              </button>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
};

// ---------- ANIMAL PEN ----------

interface FeedModalParticle {
  id: number;
  xPct: number;
  yPct: number;
  tx: number;
  ty: number;
  rot: number;
  scale: number;
  color: string;
  shape: 'dot' | 'spark' | 'heart' | 'grain';
  delay: number;
  dur: number;
}

const FEED_PARTICLE_COLORS = ['#f7c948', '#86e056', '#ffde7a', '#ff87ab', '#a9f578', '#fff4b8'];
const COLLECT_PARTICLE_COLORS = ['#ffe066', '#fff5b8', '#f59e0b', '#ff87ab', '#9ef06e'];

const FeedParticleGlyph: React.FC<{ shape: FeedModalParticle['shape']; color: string }> = ({ shape, color }) => {
  if (shape === 'heart') {
    return (
      <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" aria-hidden="true">
        <path
          d="M8 14s-5.8-3.4-5.8-7.4C2.2 4.3 3.9 2.8 5.8 2.8c1 0 1.8.5 2.2 1.2.4-.7 1.2-1.2 2.2-1.2 1.9 0 3.6 1.5 3.6 3.8C13.8 10.6 8 14 8 14z"
          fill={color}
          stroke="#4d2d18"
          strokeWidth="0.9"
        />
      </svg>
    );
  }
  if (shape === 'spark') {
    return (
      <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" aria-hidden="true">
        <path
          d="M8 1l1.9 4.7L14.8 8l-4.9 2.3L8 15l-1.9-4.7L1.2 8l4.9-2.3z"
          fill={color}
          stroke="#5c3718"
          strokeWidth="0.7"
        />
      </svg>
    );
  }
  if (shape === 'grain') {
    return (
      <svg viewBox="0 0 12 16" className="w-2.5 h-3" aria-hidden="true">
        <ellipse cx="6" cy="8" rx="4" ry="6" fill={color} stroke="#6b4226" strokeWidth="1" />
      </svg>
    );
  }
  return (
    <span
      className="block w-2.5 h-2.5 rounded-full border border-[#6b4226]/50"
      style={{ backgroundColor: color }}
    />
  );
};

export const AnimalPenModal: React.FC<{
  state: SaveState;
  itemId: string;
  onClose: () => void;
  onFeed: (itemId: string) => void;
  onCollect: (itemId: string) => void;
  onSpeedUp?: (itemId: string) => void;
}> = ({ state, itemId, onClose, onFeed, onCollect, onSpeedUp }) => {
  const [fedAnimIds, setFedAnimIds] = useState<Record<string, number>>({});
  const [particles, setParticles] = useState<FeedModalParticle[]>([]);
  const [feedBtnPulse, setFeedBtnPulse] = useState(0);
  const [collectBtnPulse, setCollectBtnPulse] = useState(0);
  const particleSeqRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.length = 0;
    };
  }, []);

  const item = state.items.find((i) => i.id === itemId);
  if (!item || !item.animals) return null;
  const def = PLACEABLES[item.kind];
  const kind = item.animals[0].kind;
  const feedId = ANIMAL_FEED_PRODUCT[kind];
  const outId = ANIMAL_OUTPUT_PRODUCT[kind];
  const durationSec = Math.max(1, ANIMAL_DURATION_SEC[kind] || 30);
  const feedHave = state.inventory[feedId] || 0;
  const readyCount = item.animals.filter((a) => a.produced).length;
  const hungryCount = item.animals.filter((a) => !a.fed && !a.produced).length;
  const maxRem = Math.max(
    0,
    ...item.animals.filter((a) => a.fed && !a.produced).map((a) => Math.ceil(a.readyAt - state.simTime))
  );
  const workingCount = item.animals.filter((a) => a.fed && !a.produced).length;
  const speedCost = getSpeedUpDiamondCost(maxRem, state.economyConfig?.speedUpDiscountPct || 0);

  const scheduleCleanup = (batchIds: number[], delayMs: number) => {
    const timer = window.setTimeout(() => {
      setParticles((prev) => prev.filter((p) => !batchIds.includes(p.id)));
    }, delayMs);
    timersRef.current.push(timer);
  };

  const spawnBurstAt = (
    originXPct: number,
    originYPct: number,
    count: number,
    palette: string[],
    shapes: FeedModalParticle['shape'][],
    spreadX: number,
    riseY: number,
    baseDelay = 0
  ) => {
    const created: FeedModalParticle[] = [];
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI + Math.random() * Math.PI * 2;
      const dist = 0.45 + Math.random() * 0.75;
      const id = ++particleSeqRef.current;
      created.push({
        id,
        xPct: originXPct + (Math.random() - 0.5) * 16,
        yPct: originYPct + (Math.random() - 0.5) * 6,
        tx: Math.cos(ang) * spreadX * dist,
        ty: -Math.abs(Math.sin(ang)) * riseY * dist - 14 - Math.random() * 24,
        rot: (Math.random() - 0.5) * 260,
        scale: 0.8 + Math.random() * 0.55,
        color: palette[i % palette.length],
        shape: shapes[i % shapes.length],
        delay: baseDelay + Math.floor(Math.random() * 120),
        dur: 620 + Math.floor(Math.random() * 280),
      });
    }
    setParticles((prev) => [...prev, ...created]);
    scheduleCleanup(created.map((p) => p.id), baseDelay + 1100);
  };

  const handleFeedClick = () => {
    if (hungryCount === 0 || feedHave === 0) return;
    const hungryIndices: Array<{ id: string; idx: number }> = [];
    let quota = feedHave;
    item.animals?.forEach((a, idx) => {
      if (!a.fed && !a.produced && quota > 0) {
        hungryIndices.push({ id: a.id, idx });
        quota--;
      }
    });
    const stamp = Date.now();
    const totalRows = Math.max(1, item.animals?.length || 4);

    // Stagger row scale + icon bounce + warm feed particle bursts
    hungryIndices.forEach(({ id, idx }, order) => {
      const rowDelay = order * 65;
      const t = window.setTimeout(() => {
        setFedAnimIds((prev) => ({ ...prev, [id]: stamp + order }));
      }, rowDelay);
      timersRef.current.push(t);

      const yPct = ((idx + 0.5) / totalRows) * 64 + 8;
      spawnBurstAt(
        22,
        yPct,
        6,
        FEED_PARTICLE_COLORS,
        ['grain', 'spark', 'heart', 'dot'],
        54,
        42,
        rowDelay
      );
      spawnBurstAt(
        76,
        yPct,
        4,
        FEED_PARTICLE_COLORS,
        ['spark', 'dot'],
        42,
        36,
        rowDelay + 40
      );
    });

    // Celebratory burst right over the Feed button
    setFeedBtnPulse((v) => v + 1);
    spawnBurstAt(
      46,
      86,
      10,
      FEED_PARTICLE_COLORS,
      ['grain', 'spark', 'heart', 'dot'],
      76,
      58,
      0
    );

    // Clear row highlight flags after animation settles
    const clearTimer = window.setTimeout(() => {
      setFedAnimIds((prev) => {
        const next = { ...prev };
        hungryIndices.forEach(({ id, idx }) => {
          if (next[id] === stamp + hungryIndices.findIndex((h) => h.idx === idx)) {
            delete next[id];
          }
        });
        return next;
      });
    }, 1050);
    timersRef.current.push(clearTimer);

    onFeed(item.id);
  };

  const handleCollectClick = () => {
    if (readyCount === 0) return;
    setCollectBtnPulse((v) => v + 1);
    spawnBurstAt(
      76,
      86,
      12,
      COLLECT_PARTICLE_COLORS,
      ['spark', 'heart', 'dot'],
      74,
      62,
      0
    );
    onCollect(item.id);
  };

  return (
    <ModalShell
      title={def.name}
      subtitle={`อาหารคงเหลือ: ${PRODUCTS[feedId].name} (${feedHave})`}
      onClose={onClose}
    >
      <div className="relative">
        {/* Smooth GPU-composited particle burst layer */}
        <div className="pointer-events-none absolute inset-0 overflow-visible z-20" aria-hidden="true">
          {particles.map((p) => (
            <div
              key={p.id}
              className="absolute animate-animal-feed-particle will-change-transform"
              style={
                {
                  left: `${p.xPct}%`,
                  top: `${p.yPct}%`,
                  '--tx': `${p.tx.toFixed(1)}px`,
                  '--ty': `${p.ty.toFixed(1)}px`,
                  '--rot': `${p.rot.toFixed(0)}deg`,
                  '--pscale': `${p.scale.toFixed(2)}`,
                  '--delay': `${p.delay}ms`,
                  '--dur': `${p.dur}ms`,
                } as React.CSSProperties
              }
            >
              <FeedParticleGlyph shape={p.shape} color={p.color} />
            </div>
          ))}
        </div>

        <div className="space-y-2 mb-4">
          {item.animals.map((a, idx) => {
            const rem = a.fed && !a.produced ? Math.max(0, Math.ceil(a.readyAt - state.simTime)) : 0;
            const progressPct = a.produced
              ? 100
              : a.fed
                ? Math.max(4, Math.min(99, Math.round((1 - rem / durationSec) * 100)))
                : 0;
            const animKey = fedAnimIds[a.id];
            const isFlashing = animKey !== undefined;
            return (
              <div
                key={isFlashing ? `${a.id}_${animKey}` : a.id}
                className={`p-2.5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex flex-col gap-1.5 transition-transform duration-200 ${
                  isFlashing ? 'animate-animal-feed-pop animate-animal-feed-glow' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center border shrink-0 transition-transform duration-200 ${
                        a.produced
                          ? 'bg-[#fff2a6] border-[#d99b1e]'
                          : a.fed
                            ? 'bg-[#e7f8d4] border-[#6ca843]'
                            : 'bg-[#f4e5cd] border-[#c8a372]'
                      } ${isFlashing ? 'animate-animal-icon-bounce' : ''}`}
                    >
                      <ProductIcon id={outId} className="w-5 h-5" />
                    </div>
                    <span className="font-bold text-sm text-[#3d2614] truncate">
                      {def.name} #{idx + 1}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-bold tabular-nums px-2.5 py-0.5 rounded-full shrink-0 ${
                      a.produced
                        ? 'bg-[#ffe47a] text-[#593409]'
                        : a.fed
                          ? 'bg-[#d9f5c9] text-[#285e16]'
                          : 'bg-[#eedcbe] text-[#4a2e16]'
                    } ${isFlashing ? 'animate-animal-badge-pop' : ''}`}
                  >
                    {a.produced ? 'พร้อมเก็บ!' : a.fed ? `กำลังผลิต ${rem}s` : 'หิวอาหาร'}
                  </span>
                </div>
                {a.fed || a.produced ? (
                  <div className="w-full h-1.5 rounded-full bg-[#e8d6b8] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        a.produced ? 'bg-[#eab308]' : 'bg-[#63bd37]'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              farmAudio.unlock();
              farmAudio.playAnimal(kind);
            }}
            className="wood-btn px-3 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            aria-label={`ฟังเสียง${def.name}`}
          >
            <Volume2 className="w-4 h-4" />
            <span>ฟังเสียง</span>
          </button>
          <button
            key={`feed_${feedBtnPulse}`}
            type="button"
            disabled={hungryCount === 0 || feedHave === 0}
            onClick={handleFeedClick}
            className={`wood-btn flex-1 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
              feedBtnPulse > 0 ? 'animate-animal-btn-pop' : ''
            }`}
          >
            ให้อาหารทั้งหมด ({hungryCount})
          </button>
          {workingCount > 0 && onSpeedUp ? (
            <button
              type="button"
              disabled={state.diamonds < speedCost}
              onClick={() => onSpeedUp(item.id)}
              className="bg-[#2ba4e0] border-2 border-[#134c6e] text-white px-3 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-45"
            >
              <Zap className="w-3.5 h-3.5" />
              <DiamondIcon className="w-3.5 h-3.5" />
              <span className="tabular-nums">{speedCost}</span>
            </button>
          ) : null}
          <button
            key={`collect_${collectBtnPulse}`}
            type="button"
            disabled={readyCount === 0}
            onClick={handleCollectClick}
            className={`green-btn flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-45 ${
              collectBtnPulse > 0 ? 'animate-animal-btn-pop' : ''
            }`}
          >
            เก็บ {PRODUCTS[outId].name} ({readyCount})
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

// ---------- JSON LAYOUT SAVE / LOAD ----------

export const LayoutJsonModal: React.FC<{
  onClose: () => void;
  onExport: () => string;
  onImport: (raw: string) => { ok: boolean; error?: string };
}> = ({ onClose, onExport, onImport }) => {
  const [text, setText] = useState(() => onExport());
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const handleCopy = () => {
    navigator.clipboard?.writeText(text).then(
      () => setMsg({ text: 'คัดลอก JSON แล้ว!', ok: true }),
      () => setMsg({ text: 'คัดลอกไม่สำเร็จ กรุณาคัดลอกเองจากกล่องด้านบน', ok: false })
    );
  };

  const handleImport = () => {
    const res = onImport(text);
    if (res.ok) {
      setMsg({ text: 'โหลดเลย์เอาต์ฟาร์มเรียบร้อย!', ok: true });
    } else {
      setMsg({ text: res.error || 'โหลดไม่สำเร็จ', ok: false });
    }
  };

  return (
    <ModalShell
      title="บันทึก / โหลดเลย์เอาต์ JSON"
      subtitle="สำรองการจัดวางสิ่งปลูกสร้างและของตกแต่งในฟาร์ม"
      onClose={onClose}
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="ข้อมูลเลย์เอาต์ JSON"
        className="w-full h-52 p-3 rounded-xl bg-[#fffdf7] border-2 border-[#b58955] font-mono text-base sm:text-[11px] text-[#3d2614] resize-none focus:outline-none focus:border-[#6b4226]"
      />
      {msg ? (
        <div
          className={`mt-2 text-xs font-bold ${msg.ok ? 'text-[#2b6b18]' : 'text-[#b52a24]'}`}
        >
          {msg.text}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2 mt-3">
        <button
          type="button"
          onClick={() => setText(onExport())}
          className="wood-btn px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>ดึงข้อมูลปัจจุบัน</span>
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="wood-btn px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>คัดลอก JSON</span>
        </button>
        <button
          type="button"
          onClick={handleImport}
          className="green-btn px-3.5 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer ml-auto"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>โหลดเลย์เอาต์นี้</span>
        </button>
      </div>
    </ModalShell>
  );
};

// ---------- PAUSE MODAL ----------

export const PauseModal: React.FC<{
  state: SaveState;
  onResume: () => void;
  onOpenGraphics?: () => void;
  onReset: () => void;
  onTitle: () => void;
}> = ({ state, onResume, onOpenGraphics, onReset, onTitle }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#261609]/50 pointer-events-auto">
    <div className="wood-panel rounded-2xl w-full max-w-sm p-6 text-center space-y-4">
      <h2 className="text-2xl font-display font-bold text-[#3d2614]">พักเกมชั่วคราว</h2>
      <div className="grid grid-cols-3 gap-2">
        <div className="p-2.5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372]">
          <div className="text-[10px] font-bold text-[#7a5638]">LEVEL</div>
          <div className="text-lg font-bold tabular-nums text-[#3d2614]">{state.level}</div>
        </div>
        <div className="p-2.5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372]">
          <div className="text-[10px] font-bold text-[#7a5638]">เก็บเกี่ยว</div>
          <div className="text-lg font-bold tabular-nums text-[#3d2614]">{state.stats.harvests}</div>
        </div>
        <div className="p-2.5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372]">
          <div className="text-[10px] font-bold text-[#7a5638]">ส่งออเดอร์</div>
          <div className="text-lg font-bold tabular-nums text-[#3d2614]">{state.stats.ordersCompleted}</div>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onResume}
          className="green-btn py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer"
        >
          กลับไปทำฟาร์ม
        </button>
        {onOpenGraphics ? (
          <button
            type="button"
            onClick={onOpenGraphics}
            className="wood-btn py-2 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>ตั้งค่ากราฟิก &amp; เลเอาต์ UI</span>
          </button>
        ) : null}
        <button
          type="button"
          onClick={onTitle}
          className="wood-btn py-2 rounded-xl text-sm font-bold cursor-pointer"
        >
          กลับหน้าแรก
        </button>
        <button
          type="button"
          onClick={onReset}
          className="py-1.5 rounded-xl text-xs font-bold text-[#9c2a24] hover:bg-[#f2dedc] cursor-pointer"
        >
          รีเซ็ตเริ่มฟาร์มใหม่
        </button>
      </div>
    </div>
  </div>
);

export const DockIconRefs = { Package, ShoppingBag, Store, Truck };
