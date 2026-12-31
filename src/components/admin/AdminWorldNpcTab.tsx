import React, { useState } from 'react';
import {
  CloudRain,
  Flame,
  Flower2,
  Gift,
  Moon,
  Plus,
  RefreshCw,
  Snowflake,
  Sun,
  Sunrise,
  Sunset,
  Trash2,
} from 'lucide-react';
import { MATERIALS, PRODUCTS } from '../../game/data';
import { MATERIAL_EN } from '../../game/i18n';
import {
  addUncleShopSlot,
  getUncleCurrentLevel,
  loadOrRefreshUncleShop,
  removeUncleShopSlot,
} from '../../game/npcFriend';
import { MaterialId, ProductId, SaveState } from '../../game/types';
import {
  GlobalEconomyConfig,
  WorldTimeOverride,
  WorldWeatherOverride,
} from '../../shared/economyConfig';
import { AdminLang, adminCopy } from './adminI18n';

export const AdminWorldNpcTab: React.FC<{
  lang: AdminLang;
  farmState?: SaveState;
  economyConfig: GlobalEconomyConfig;
  onApplyConfig: (cfg: GlobalEconomyConfig) => Promise<void>;
  onForceSpawnMysteryBox: () => void;
  onResetMysteryBoxQuota: () => void;
  onRefreshUncleShop: () => void;
  onLevelUpUncleFarm: () => void;
  onUncleShopUpdated: () => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}> = ({
  lang,
  farmState,
  economyConfig,
  onApplyConfig,
  onForceSpawnMysteryBox,
  onResetMysteryBoxQuota,
  onRefreshUncleShop,
  onLevelUpUncleFarm,
  onUncleShopUpdated,
  onToast,
}) => {
  const t = adminCopy(lang);
  const en = lang === 'en';
  const [uncleShop, setUncleShop] = useState(() => loadOrRefreshUncleShop(Date.now()));
  const [uncleLevel, setUncleLevel] = useState(() => getUncleCurrentLevel(Date.now()));
  const [addKind, setAddKind] = useState<'product' | 'material'>('product');
  const [addItemId, setAddItemId] = useState<string>('wheat');
  const [addQty, setAddQty] = useState(5);
  const [addPrice, setAddPrice] = useState(20);

  const patchConfig = (patch: Partial<GlobalEconomyConfig>) => {
    onApplyConfig({ ...economyConfig, ...patch });
  };

  const handleAddUncleSlot = () => {
    const next = addUncleShopSlot(
      addKind === 'material'
        ? { materialId: addItemId as MaterialId, qty: addQty, price: addPrice, discountPct: 20 }
        : { productId: addItemId as ProductId, qty: addQty, price: addPrice, discountPct: 20 }
    );
    setUncleShop(next);
    onUncleShopUpdated();
    onToast(en ? "Added custom item to Uncle's shop" : 'เพิ่มสินค้าเข้าร้านลุงมอมแมมแล้ว', 'gold');
  };

  const handleRemoveUncleSlot = (slotId: string) => {
    const next = removeUncleShopSlot(slotId);
    setUncleShop(next);
    onUncleShopUpdated();
    onToast(en ? 'Removed shop slot' : 'ลบรายการออกจากร้านลุงแล้ว', 'ok');
  };

  return (
    <div className="space-y-6">
      {/* Red Mystery Box Manager */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">{t.mysteryBoxTitle}</h3>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {en ? 'Opened today' : 'เปิดวันนี้แล้ว'}: {farmState?.mysteryBoxQuota?.openedToday ?? 0} /{' '}
              {economyConfig.mysteryBoxDailyLimit ?? 3}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="gm-force-spawn-box"
              onClick={onForceSpawnMysteryBox}
              className="px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Gift className="w-3.5 h-3.5" />
              {t.forceSpawnBox}
            </button>
            <button
              type="button"
              onClick={onResetMysteryBoxQuota}
              className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              {t.resetBoxQuota}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-slate-700">{t.dailyBoxLimit}</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {economyConfig.mysteryBoxDailyLimit ?? 3} / {en ? 'day' : 'วัน'}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={20}
              step={1}
              value={economyConfig.mysteryBoxDailyLimit ?? 3}
              onChange={(e) => patchConfig({ mysteryBoxDailyLimit: Number(e.target.value) })}
              className="w-full accent-red-600"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-slate-700">{t.boxCooldownMin}</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {economyConfig.mysteryBoxCooldownMin ?? 0} {en ? 'min' : 'นาที'}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={180}
              step={5}
              value={economyConfig.mysteryBoxCooldownMin ?? 0}
              onChange={(e) => patchConfig({ mysteryBoxCooldownMin: Number(e.target.value) })}
              className="w-full accent-slate-900"
            />
          </label>
        </div>
      </section>

      {/* Environment & Weather Override */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">{t.envOverrideTitle}</h3>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              data-testid="gm-freeze-time"
              checked={Boolean(economyConfig.worldTimeFrozen)}
              onChange={(e) => patchConfig({ worldTimeFrozen: e.target.checked })}
              className="w-4 h-4 accent-slate-900"
            />
            <span>{t.freezeTime}</span>
          </label>
        </div>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-600">{t.timeOfDayLabel}</span>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'auto', label: en ? 'Auto Cycle' : 'อัตโนมัติ', Icon: RefreshCw },
                  { id: 'morning', label: en ? 'Morning' : 'เช้า', Icon: Sunrise },
                  { id: 'noon', label: en ? 'Noon' : 'กลางวัน', Icon: Sun },
                  { id: 'golden', label: en ? 'Golden Hour' : 'เย็น', Icon: Sunset },
                  { id: 'night', label: en ? 'Night' : 'กลางคืน', Icon: Moon },
                ] as Array<{ id: WorldTimeOverride; label: string; Icon: React.ElementType }>
              ).map(({ id, label, Icon }) => {
                const active = (economyConfig.worldTimeOverride || 'auto') === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`gm-time-${id}`}
                    onClick={() => patchConfig({ worldTimeOverride: id })}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-600">{t.weatherLabel}</span>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'auto', label: en ? 'Auto Weather' : 'อัตโนมัติ', Icon: RefreshCw },
                  { id: 'clear', label: en ? 'Clear' : 'แจ่มใส', Icon: Sun },
                  { id: 'rain', label: en ? 'Rain' : 'ฝนตก', Icon: CloudRain },
                  { id: 'snow', label: en ? 'Snow' : 'หิมะ', Icon: Snowflake },
                  { id: 'spring', label: en ? 'Spring Bloom' : 'ใบไม้ผลิ', Icon: Flower2 },
                  { id: 'heat', label: en ? 'Heatwave' : 'แดดแรง', Icon: Flame },
                ] as Array<{ id: WorldWeatherOverride; label: string; Icon: React.ElementType }>
              ).map(({ id, label, Icon }) => {
                const active = (economyConfig.worldWeatherOverride || 'auto') === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`gm-weather-${id}`}
                    onClick={() => patchConfig({ worldWeatherOverride: id })}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Uncle Mhom-Maem NPC Controls */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">{t.npcUncleTitle}</h3>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              LV.{uncleLevel} / 99 · {uncleShop.slots.length} {en ? 'shop slots' : 'รายการในแผง'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onRefreshUncleShop();
                setUncleShop(loadOrRefreshUncleShop(Date.now()));
              }}
              className="px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {t.refreshUncleShop}
            </button>
            <button
              type="button"
              onClick={() => {
                onLevelUpUncleFarm();
                setUncleLevel(getUncleCurrentLevel(Date.now()));
              }}
              className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              {t.levelUpUncle}
            </button>
          </div>
        </div>

        <label className="block space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="font-medium text-slate-700">{t.npcBuyerDelay}</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {economyConfig.npcBuyerDelayMin ?? 12} {en ? 'min' : 'นาที'}
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={60}
            step={1}
            value={economyConfig.npcBuyerDelayMin ?? 12}
            onChange={(e) => patchConfig({ npcBuyerDelayMin: Number(e.target.value) })}
            className="w-full accent-slate-900"
          />
        </label>

        {/* Add Custom Item to Uncle's Shop */}
        <div className="pt-3 border-t border-slate-100 space-y-2.5">
          <h4 className="text-xs font-semibold text-slate-800">{t.addShopSlot}</h4>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <select
              value={addKind}
              onChange={(e) => {
                const k = e.target.value as 'product' | 'material';
                setAddKind(k);
                setAddItemId(k === 'product' ? 'wheat' : 'bolt');
              }}
              className="px-2 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
            >
              <option value="product">{en ? 'Product' : 'สินค้า'}</option>
              <option value="material">{en ? 'Material' : 'วัสดุ/เครื่องมือ'}</option>
            </select>
            <select
              value={addItemId}
              onChange={(e) => setAddItemId(e.target.value)}
              className="px-2 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
            >
              {addKind === 'product'
                ? Object.values(PRODUCTS).map((p) => (
                    <option key={p.id} value={p.id}>
                      {en ? p.id.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : p.name}
                    </option>
                  ))
                : Object.values(MATERIALS).map((m) => (
                    <option key={m.id} value={m.id}>
                      {en ? MATERIAL_EN[m.id]?.name || m.nameEn || m.name : m.name}
                    </option>
                  ))}
            </select>
            <input
              type="number"
              min={1}
              max={99}
              value={addQty}
              onChange={(e) => setAddQty(Math.max(1, Number(e.target.value) || 1))}
              placeholder={en ? 'Qty' : 'จำนวน'}
              className="px-2 py-1.5 rounded-md border border-slate-300 text-xs font-mono tabular-nums"
            />
            <input
              type="number"
              min={1}
              max={100000}
              value={addPrice}
              onChange={(e) => setAddPrice(Math.max(1, Number(e.target.value) || 1))}
              placeholder={en ? 'Price' : 'ราคา'}
              className="px-2 py-1.5 rounded-md border border-slate-300 text-xs font-mono tabular-nums"
            />
            <button
              type="button"
              onClick={handleAddUncleSlot}
              className="px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {en ? 'Add' : 'เพิ่ม'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto farm-scroll pr-1">
            {uncleShop.slots.map((slot) => {
              const name = slot.materialId
                ? en
                  ? MATERIAL_EN[slot.materialId]?.name || MATERIALS[slot.materialId]?.nameEn || slot.materialId
                  : MATERIALS[slot.materialId]?.name || slot.materialId
                : slot.productId
                  ? en
                    ? slot.productId.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
                    : PRODUCTS[slot.productId]?.name || slot.productId
                  : '-';
              return (
                <div
                  key={slot.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-md border border-slate-200 bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-900 truncate">
                      {name} ×{slot.qty}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                      {slot.price} {t.coins} · {slot.sold ? (en ? 'Sold' : 'ขายแล้ว') : en ? 'Open' : 'วางขาย'}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={en ? `Remove ${name}` : `ลบ ${name}`}
                    onClick={() => handleRemoveUncleSlot(slot.id)}
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
