import React from 'react';
import { Anchor, Lock, Mountain, Sparkles, Train, UserCheck, X } from 'lucide-react';
import { MATERIALS, PLACEABLES, PRODUCTS, SPECIAL_ZONES, ZONES } from '../game/data';
import { Lang, MATERIAL_EN, ORE_INFO, ZONE_EN, t } from '../game/i18n';
import {
  checkZoneUnlockEligibility,
  getMissingMaterialsDiamondCost,
  isSpecialZoneUnlocked,
} from '../game/rules';
import { MaterialId, OreId, ProductId, SaveState, ZoneId } from '../game/types';
import { CoinIcon, DiamondIcon, MaterialIcon, ProductIcon } from './Icons';

function ModalFrame({
  title,
  icon,
  onClose,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3"
      onClick={onClose}
    >
      <div
        className="wood-panel w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl max-h-[86vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#5c391b] px-4 py-3 flex items-center justify-between text-[#fff8ea] border-b-2 border-[#3b2310]">
          <div className="flex items-center gap-2 font-display font-bold text-base">
            {icon}
            <span>{title}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#3b2310]/70 hover:bg-[#3b2310] flex items-center justify-center text-[#fff8ea] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto farm-scroll bg-[#f7ebd4] text-[#3d2614] space-y-3">
          {children}
        </div>
      </div>
    </div>
  );
}

export const ZoneExpandModal: React.FC<{
  state: SaveState;
  zoneId: ZoneId;
  lang: Lang;
  onUnlock: (zoneId: ZoneId, useDiamonds: boolean) => void;
  onClose: () => void;
}> = ({ state, zoneId, lang, onUnlock, onClose }) => {
  const zDef = ZONES.find((z) => z.id === zoneId);
  if (!zDef) return null;
  const reqs = zDef.materials || {};
  const { missingCost } = getMissingMaterialsDiamondCost(state, reqs);
  const elig = checkZoneUnlockEligibility(state, zoneId);
  const overrideAll = Boolean(state.economyConfig?.unlockAllAreasOverride);
  const levelOk = overrideAll || state.level >= zDef.unlockLevel;
  const coinCost = overrideAll ? 0 : Math.max(0, Math.round(zDef.cost || 0));
  const coinsOk = state.coins >= coinCost;
  const zoneName = lang === 'en' ? zDef.nameEn || ZONE_EN[zDef.id] || zDef.name : zDef.name;
  const sizeText = `${zDef.maxX - zDef.minX + 1}×${zDef.maxZ - zDef.minZ + 1}`;
  const isAcross = zDef.side === 'across_road';
  const hiddenDecorDef = zDef.hiddenDecor ? PLACEABLES[zDef.hiddenDecor.kind] : null;
  const matEntries = Object.entries(reqs) as Array<[MaterialId, number]>;

  return (
    <ModalFrame
      title={`${t(lang, 'expandLandTitle')} · ${zoneName}`}
      icon={<span className="text-lg">{isAcross ? '🛣️' : '🗺️'}</span>}
      onClose={onClose}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="text-[#6b4226] leading-relaxed flex-1 min-w-0">
          {isAcross
            ? lang === 'en'
              ? 'Across-the-road expansion zone — unlock to clear obstacles and build freely.'
              : 'พื้นที่ฝั่งตรงข้ามถนน — ปลดล็อกเพื่อเคลียร์ต้นไม้/หินและเริ่มตกแต่งได้ทันที'
            : t(lang, 'expandLandSubtitle')}
        </p>
        <span className="px-2 py-0.5 rounded-lg bg-[#e8d5b3] border border-[#b89262] text-[10px] font-bold text-[#4a2e16] shrink-0">
          {isAcross ? (lang === 'en' ? 'Across Road' : 'อีกฝั่งถนน') : lang === 'en' ? 'Main Farm' : 'ฟาร์มหลัก'} · {sizeText}
        </span>
      </div>

      {!elig.eligible ? (
        <div className="p-2.5 rounded-xl bg-[#fee2e2] border-2 border-[#dc2626] text-xs font-bold text-[#991b1b] flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>{lang === 'en' ? elig.messageEn || elig.message : elig.message}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <div className="p-2.5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex flex-col items-center justify-center text-center">
          <div className="text-[10px] font-bold text-[#755032]">
            {t(lang, 'needLevel')} {zDef.unlockLevel}
          </div>
          <div className={`text-xs font-bold mt-0.5 ${levelOk ? 'text-[#2d7a32]' : 'text-[#b91c1c]'}`}>
            LV.{state.level} / {zDef.unlockLevel} {levelOk ? '✓' : '🔒'}
          </div>
        </div>
        <div className="p-2.5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex flex-col items-center justify-center text-center">
          <div className="text-[10px] font-bold text-[#755032]">
            {lang === 'en' ? 'Coin Cost' : 'ค่าขยายพื้นที่'}
          </div>
          <div
            className={`text-xs font-bold mt-0.5 flex items-center gap-1 tabular-nums ${
              coinsOk ? 'text-[#4a2e16]' : 'text-[#b91c1c]'
            }`}
          >
            <CoinIcon className="w-3.5 h-3.5" />
            <span>{coinCost.toLocaleString()}</span>
          </div>
        </div>
        <div className="p-2.5 rounded-xl bg-[#ecfdf5] border-2 border-[#6ee7b7] flex flex-col items-center justify-center text-center col-span-2 sm:col-span-1">
          <div className="text-[10px] font-bold text-[#065f46]">
            {lang === 'en' ? 'Reward' : 'รางวัลที่ได้รับ'}
          </div>
          <div className="text-xs font-bold text-[#047857] mt-0.5 tabular-nums">
            +{zDef.expReward || 0} EXP
          </div>
        </div>
      </div>

      {hiddenDecorDef ? (
        <div className="p-2.5 rounded-xl bg-[#fef3c7] border-2 border-[#d97706] flex items-center gap-2.5 text-xs">
          <Sparkles className="w-5 h-5 text-[#b45309] shrink-0" />
          <div>
            <div className="font-bold text-[#92400e]">
              {lang === 'en' ? 'Hidden Special Decoration Unlocked!' : 'ปลดล็อกของตกแต่งพิเศษประจำพื้นที่!'}
            </div>
            <div className="text-[11px] text-[#78350f]">
              {hiddenDecorDef.name} — {lang === 'en' ? 'Move, rotate, or store freely after unlocking' : 'ย้าย หมุน หรือเก็บเข้าคลังได้ทันทีหลังซื้อพื้นที่'}
            </div>
          </div>
        </div>
      ) : null}

      <div className={`grid gap-2 ${matEntries.length >= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
        {matEntries.map(([mid, need]) => {
          const have = state.materials[mid] || 0;
          const ok = have >= need;
          const mDef = MATERIALS[mid];
          const label = lang === 'en' ? MATERIAL_EN[mid]?.name || mDef.name : mDef.name;
          const isPermit = mid === 'expansion_permit';
          return (
            <div
              key={mid}
              className={`p-2.5 rounded-xl border-2 flex flex-col items-center gap-1 text-center ${
                ok
                  ? 'bg-[#e7f7dc] border-[#52a347]'
                  : isPermit
                    ? 'bg-[#fef3c7] border-[#d97706]'
                    : 'bg-[#fff3eb] border-[#d97706]'
              }`}
            >
              <MaterialIcon id={mid} className="w-8 h-8" />
              <div className="text-[11px] font-bold leading-tight">{label}</div>
              <div className={`text-xs font-mono font-bold ${ok ? 'text-[#2d7a32]' : 'text-[#b45309]'}`}>
                {have}/{need}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row gap-2 pt-1">
        <button
          type="button"
          disabled={!elig.eligible || !coinsOk || missingCost > 0}
          onClick={() => {
            onUnlock(zoneId, false);
            onClose();
          }}
          className="flex-1 green-btn py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-45 cursor-pointer"
        >
          {t(lang, 'unlock')} ({zoneName})
        </button>
        {missingCost > 0 ? (
          <button
            type="button"
            disabled={!elig.eligible || !coinsOk || state.diamonds < missingCost}
            onClick={() => {
              onUnlock(zoneId, true);
              onClose();
            }}
            className="flex-1 py-2.5 px-3 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] border-2 border-[#075985] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer"
          >
            <DiamondIcon className="w-4 h-4" />
            <span>
              {t(lang, 'unlockWithDiamonds')} ({missingCost})
            </span>
          </button>
        ) : null}
      </div>
    </ModalFrame>
  );
};

export const MineModal: React.FC<{
  state: SaveState;
  lang: Lang;
  onExtract: (tool: 'shovel' | 'dynamite' | 'tnt' | 'pickaxe') => void;
  onClose: () => void;
}> = ({ state, lang, onExtract, onClose }) => {
  const unlocked = isSpecialZoneUnlocked(state, 'mine');
  const def = SPECIAL_ZONES.find((z) => z.id === 'mine')!;
  const tools: Array<'shovel' | 'dynamite' | 'tnt' | 'pickaxe'> = ['shovel', 'dynamite', 'tnt', 'pickaxe'];
  const ores: OreId[] = ['coal', 'iron', 'silver', 'gold', 'platinum'];

  return (
    <ModalFrame
      title={`${lang === 'en' ? def.nameEn : def.name} (LV.${def.unlockLevel})`}
      icon={<Mountain className="w-5 h-5 text-[#fde047]" />}
      onClose={onClose}
    >
      {!unlocked ? (
        <div className="p-5 rounded-2xl bg-[#fff8ea] border-2 border-[#c8a372] text-center space-y-2">
          <Lock className="w-8 h-8 mx-auto text-[#9a6a38]" />
          <div className="font-bold text-sm">{t(lang, 'mineLockedHint')}</div>
          <div className="text-xs text-[#7a5638]">
            LV.{state.level} / {def.unlockLevel}
          </div>
        </div>
      ) : (
        <>
          <p className="text-xs text-[#6b4226]">{t(lang, 'mineSubtitle')}</p>
          <div className="grid grid-cols-2 gap-2">
            {tools.map((tool) => {
              const count = state.materials[tool] || 0;
              const mDef = MATERIALS[tool];
              const label = lang === 'en' ? MATERIAL_EN[tool]?.name || mDef.name : mDef.name;
              const pulls = tool === 'tnt' || tool === 'pickaxe' ? 3 : tool === 'dynamite' ? 2 : 1;
              return (
                <button
                  key={tool}
                  type="button"
                  disabled={count <= 0}
                  onClick={() => onExtract(tool)}
                  className="p-3 rounded-xl bg-[#fff8ea] hover:bg-[#fef3c7] border-2 border-[#c8a372] flex items-center gap-2.5 text-left disabled:opacity-45 cursor-pointer"
                >
                  <MaterialIcon id={tool} className="w-9 h-9 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{label}</div>
                    <div className="text-[11px] text-[#7a5638]">
                      {t(lang, 'owned')}: <strong>{count}</strong> · +{pulls} {lang === 'en' ? 'ores' : 'แร่'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="pt-2 border-t border-[#d7be98]">
            <div className="text-xs font-bold mb-1.5">{t(lang, 'oresOwned')}</div>
            <div className="grid grid-cols-5 gap-1.5">
              {ores.map((oid) => {
                const info = ORE_INFO[oid];
                return (
                  <div
                    key={oid}
                    className="p-2 rounded-lg bg-[#fffdf7] border border-[#c8a372] text-center"
                  >
                    <div
                      className="w-4 h-4 rounded-full mx-auto mb-1 border border-black/20"
                      style={{ backgroundColor: info.color }}
                    />
                    <div className="text-[9px] font-bold truncate">
                      {lang === 'en' ? info.nameEn.split(' ')[0] : info.nameTh}
                    </div>
                    <div className="text-xs font-mono font-bold">{state.ores?.[oid] || 0}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </ModalFrame>
  );
};

export const FishingLakeModal: React.FC<{
  state: SaveState;
  lang: Lang;
  onCraftLure: () => void;
  onFish: () => void;
  onClose: () => void;
}> = ({ state, lang, onCraftLure, onFish, onClose }) => {
  const unlocked = isSpecialZoneUnlocked(state, 'fishing_lake');
  const def = SPECIAL_ZONES.find((z) => z.id === 'fishing_lake')!;
  const lures = state.lures || 0;

  return (
    <ModalFrame
      title={`${lang === 'en' ? def.nameEn : def.name} (LV.${def.unlockLevel})`}
      icon={<Anchor className="w-5 h-5 text-[#7dd3fc]" />}
      onClose={onClose}
    >
      {!unlocked ? (
        <div className="p-5 rounded-2xl bg-[#fff8ea] border-2 border-[#c8a372] text-center space-y-2">
          <Lock className="w-8 h-8 mx-auto text-[#9a6a38]" />
          <div className="font-bold text-sm">{t(lang, 'fishingLockedHint')}</div>
          <div className="text-xs text-[#7a5638]">
            LV.{state.level} / {def.unlockLevel}
          </div>
        </div>
      ) : (
        <>
          <p className="text-xs text-[#6b4226]">{t(lang, 'fishingSubtitle')}</p>
          <div className="grid grid-cols-2 gap-2.5 text-center">
            <div className="p-3 rounded-xl bg-[#e0f2fe] border-2 border-[#0284c7]">
              <div className="text-[11px] font-bold text-[#075985]">{t(lang, 'luresOwned')}</div>
              <div className="text-2xl font-display font-bold text-[#0369a1] tabular-nums">{lures}</div>
            </div>
            <div className="p-3 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372]">
              <div className="text-[11px] font-bold text-[#6b4226]">
                {lang === 'en' ? 'Fresh Fish' : 'ปลาสดในโรงนา'}
              </div>
              <div className="text-2xl font-display font-bold text-[#3d2614] tabular-nums">
                {state.inventory.fish || 0}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={state.coins < 25}
              onClick={onCraftLure}
              className="flex-1 wood-btn py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              <CoinIcon className="w-4 h-4" />
              <span>
                {t(lang, 'craftLure')} (25)
              </span>
            </button>
            <button
              type="button"
              disabled={lures <= 0}
              onClick={onFish}
              className="flex-1 green-btn py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-45"
            >
              🎣 {t(lang, 'castLine')}
            </button>
          </div>
        </>
      )}
    </ModalFrame>
  );
};

export const TownModal: React.FC<{
  state: SaveState;
  lang: Lang;
  onServe: (building: 'grocery' | 'diner') => void;
  onClose: () => void;
}> = ({ state, lang, onServe, onClose }) => {
  const unlocked = isSpecialZoneUnlocked(state, 'town');
  const def = SPECIAL_ZONES.find((z) => z.id === 'town')!;

  return (
    <ModalFrame
      title={`${lang === 'en' ? def.nameEn : def.name} (LV.${def.unlockLevel})`}
      icon={<Train className="w-5 h-5 text-[#fda4af]" />}
      onClose={onClose}
    >
      {!unlocked ? (
        <div className="p-5 rounded-2xl bg-[#fff8ea] border-2 border-[#c8a372] text-center space-y-2">
          <Lock className="w-8 h-8 mx-auto text-[#9a6a38]" />
          <div className="font-bold text-sm">{t(lang, 'townLockedHint')}</div>
          <div className="text-xs text-[#7a5638]">
            LV.{state.level} / {def.unlockLevel}
          </div>
        </div>
      ) : (
        <>
          <p className="text-xs text-[#6b4226]">
            {t(lang, 'townSubtitle')} ({lang === 'en' ? 'Served' : 'เสิร์ฟแล้ว'}: {state.townVisitorsServed || 0})
          </p>
          <div className="space-y-2">
            <div className="p-3 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <ProductIcon id="bread" className="w-8 h-8" />
                <div>
                  <div className="text-xs font-bold">{t(lang, 'groceryOrder')}</div>
                  <div className="text-[11px] text-[#7a5638]">
                    {PRODUCTS.bread.name} ×1 ({state.inventory.bread || 0}) → +95 {t(lang, 'coins')} · +28 EXP
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={(state.inventory.bread || 0) < 1}
                onClick={() => onServe('grocery')}
                className="green-btn px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer disabled:opacity-45"
              >
                {t(lang, 'serveVisitor')}
              </button>
            </div>
            <div className="p-3 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <ProductIcon id="apple_juice" className="w-8 h-8" />
                <div>
                  <div className="text-xs font-bold">{t(lang, 'dinerOrder')}</div>
                  <div className="text-[11px] text-[#7a5638]">
                    {PRODUCTS.apple_juice.name} ×1 ({state.inventory.apple_juice || 0}) → +145 {t(lang, 'coins')} · +42 EXP
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={(state.inventory.apple_juice || 0) < 1}
                onClick={() => onServe('diner')}
                className="green-btn px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer disabled:opacity-45"
              >
                {t(lang, 'serveVisitor')}
              </button>
            </div>
          </div>
        </>
      )}
    </ModalFrame>
  );
};

export const TomHelperModal: React.FC<{
  state: SaveState;
  lang: Lang;
  onHire: (mode: 'trial' | 'day') => void;
  onFetch: (target: { materialId?: MaterialId; productId?: ProductId }) => void;
  onAcceptOffer: () => void;
  onDismissOffer: () => void;
  onClose: () => void;
}> = ({ state, lang, onHire, onFetch, onAcceptOffer, onDismissOffer, onClose }) => {
  const tom = state.tomHelper;
  const now = Date.now();
  const isHired = !!tom && tom.hiredUntilMs > now;
  const isCooling = isHired && tom.nextFetchAtMs > now;
  const offer = tom?.pendingOffer || null;

  const toolTargets: MaterialId[] = ['saw', 'axe', 'dynamite', 'tnt', 'shovel', 'pickaxe', 'land_deed', 'mallet', 'marker_stake'];

  return (
    <ModalFrame
      title={t(lang, 'tomHelper')}
      icon={<UserCheck className="w-5 h-5 text-[#fde047]" />}
      onClose={onClose}
    >
      <p className="text-xs text-[#6b4226]">{t(lang, 'tomSubtitle')}</p>

      {offer ? (
        <div className="p-3.5 rounded-2xl bg-[#fef3c7] border-2 border-[#d97706] space-y-2.5">
          <div className="flex items-center gap-3">
            {offer.materialId ? (
              <MaterialIcon id={offer.materialId} className="w-10 h-10" />
            ) : offer.productId ? (
              <ProductIcon id={offer.productId} className="w-10 h-10" />
            ) : null}
            <div>
              <div className="text-sm font-bold">
                {offer.materialId
                  ? (lang === 'en' ? MATERIAL_EN[offer.materialId]?.name : MATERIALS[offer.materialId].name)
                  : offer.productId
                    ? PRODUCTS[offer.productId].name
                    : ''}{' '}
                ×{offer.qty}
              </div>
              <div className="text-xs text-[#92400e] flex items-center gap-1">
                <CoinIcon className="w-3.5 h-3.5" /> {offer.coinCost} {t(lang, 'coins')}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={state.coins < offer.coinCost}
              onClick={onAcceptOffer}
              className="flex-1 green-btn py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-45"
            >
              {t(lang, 'tomAcceptOffer')}
            </button>
            <button
              type="button"
              onClick={onDismissOffer}
              className="px-4 py-2 rounded-xl bg-white border border-[#c8a372] text-xs font-bold cursor-pointer"
            >
              {t(lang, 'tomDismissOffer')}
            </button>
          </div>
        </div>
      ) : null}

      {!isHired ? (
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={state.diamonds < 1}
            onClick={() => onHire('trial')}
            className="p-3 rounded-xl bg-[#e0f2fe] hover:bg-[#bae6fd] border-2 border-[#0284c7] flex flex-col items-center gap-1 cursor-pointer disabled:opacity-45"
          >
            <div className="text-xs font-bold text-[#075985]">{t(lang, 'tomTrial')}</div>
            <div className="flex items-center gap-1 text-sm font-bold text-[#0369a1]">
              <DiamondIcon className="w-4 h-4" /> 1
            </div>
          </button>
          <button
            type="button"
            disabled={state.diamonds < 15}
            onClick={() => onHire('day')}
            className="p-3 rounded-xl bg-[#fef3c7] hover:bg-[#fde68a] border-2 border-[#d97706] flex flex-col items-center gap-1 cursor-pointer disabled:opacity-45"
          >
            <div className="text-xs font-bold text-[#92400e]">{t(lang, 'tomFullDay')}</div>
            <div className="flex items-center gap-1 text-sm font-bold text-[#b45309]">
              <DiamondIcon className="w-4 h-4" /> 15
            </div>
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="p-2.5 rounded-xl bg-[#e7f7dc] border border-[#52a347] text-xs font-bold text-[#2d7a32] flex justify-between">
            <span>{t(lang, 'tomActive')}</span>
            <span>
              {Math.max(1, Math.ceil((tom.hiredUntilMs - now) / 60000))}m{' '}
              {lang === 'en' ? 'left' : 'ที่เหลือ'}
            </span>
          </div>
          {isCooling ? (
            <div className="p-3 rounded-xl bg-[#fff8ea] border border-[#c8a372] text-xs text-center text-[#7a5638]">
              {t(lang, 'tomCooldown')} ({Math.max(1, Math.ceil((tom.nextFetchAtMs - now) / 60000))}m)
            </div>
          ) : (
            <>
              <div className="text-xs font-bold">{t(lang, 'tomReadyHint')}</div>
              <div className="grid grid-cols-3 gap-1.5">
                {toolTargets.map((mid) => (
                  <button
                    key={mid}
                    type="button"
                    onClick={() => onFetch({ materialId: mid })}
                    className="p-2 rounded-xl bg-[#fffdf7] hover:bg-[#fef3c7] border border-[#c8a372] flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <MaterialIcon id={mid} className="w-6 h-6" />
                    <span className="text-[10px] font-bold truncate w-full text-center">
                      {lang === 'en' ? MATERIAL_EN[mid]?.name : MATERIALS[mid].name}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </ModalFrame>
  );
};
