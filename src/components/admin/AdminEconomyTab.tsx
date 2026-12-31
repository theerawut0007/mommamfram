import React, { useEffect, useState } from 'react';
import { FastForward, RotateCcw, Save } from 'lucide-react';
import {
  DEFAULT_ECONOMY_CONFIG,
  DEFAULT_MYSTERY_BOX_RATES,
  GlobalEconomyConfig,
  MysteryBoxRates,
} from '../../shared/economyConfig';
import { AdminLang, adminCopy } from './adminI18n';

export const AdminEconomyTab: React.FC<{
  lang: AdminLang;
  economyConfig: GlobalEconomyConfig;
  busy: boolean;
  onApplyConfig: (cfg: GlobalEconomyConfig) => Promise<void>;
  onInstantFinishAll: () => void;
}> = ({ lang, economyConfig, busy, onApplyConfig, onInstantFinishAll }) => {
  const t = adminCopy(lang);
  const en = lang === 'en';
  const [draft, setDraft] = useState<GlobalEconomyConfig>({
    ...DEFAULT_ECONOMY_CONFIG,
    ...economyConfig,
    mysteryBoxRates: {
      ...DEFAULT_MYSTERY_BOX_RATES,
      ...(economyConfig.mysteryBoxRates || {}),
    },
  });

  useEffect(() => {
    setDraft({
      ...DEFAULT_ECONOMY_CONFIG,
      ...economyConfig,
      mysteryBoxRates: {
        ...DEFAULT_MYSTERY_BOX_RATES,
        ...(economyConfig.mysteryBoxRates || {}),
      },
    });
  }, [economyConfig]);

  const rates = draft.mysteryBoxRates || DEFAULT_MYSTERY_BOX_RATES;
  const totalRate =
    rates.diamonds + rates.vouchers + rates.upgradeParts + rates.expansionParts + rates.coins;

  const setRate = (key: keyof MysteryBoxRates, val: number) => {
    setDraft((d) => ({
      ...d,
      mysteryBoxRates: {
        ...DEFAULT_MYSTERY_BOX_RATES,
        ...(d.mysteryBoxRates || {}),
        [key]: Math.max(0, Math.min(100, Math.round(val))),
      },
    }));
  };

  return (
    <div className="space-y-6">
      {/* Growth & Production Speed */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">{t.speedMultipliers}</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {en ? 'Changes apply in real time and persist to localStorage.' : 'ปรับความเร็วแบบเรียลไทม์และบันทึกลง localStorage อัตโนมัติ'}
            </p>
          </div>
          <button
            type="button"
            data-testid="gm-instant-finish-all"
            onClick={onInstantFinishAll}
            className="px-3.5 py-2 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FastForward className="w-3.5 h-3.5" />
            {t.instantFinishAll}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-slate-700">{t.growthSpeed}</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {(draft.growthSpeedMultiplier ?? 1).toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={20}
              step={0.5}
              value={draft.growthSpeedMultiplier ?? 1}
              onChange={(e) => setDraft((d) => ({ ...d, growthSpeedMultiplier: Number(e.target.value) }))}
              className="w-full accent-slate-900"
            />
            <div className="flex gap-1.5">
              {[1, 2, 5, 10, 20].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, growthSpeedMultiplier: v }))}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono border cursor-pointer ${
                    (draft.growthSpeedMultiplier ?? 1) === v
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-300'
                  }`}
                >
                  {v}×
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-slate-700">{t.prodSpeed}</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {(draft.productionSpeedMultiplier ?? 1).toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={20}
              step={0.5}
              value={draft.productionSpeedMultiplier ?? 1}
              onChange={(e) => setDraft((d) => ({ ...d, productionSpeedMultiplier: Number(e.target.value) }))}
              className="w-full accent-slate-900"
            />
            <div className="flex gap-1.5">
              {[1, 2, 5, 10, 20].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, productionSpeedMultiplier: v }))}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono border cursor-pointer ${
                    (draft.productionSpeedMultiplier ?? 1) === v
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-300'
                  }`}
                >
                  {v}×
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2 pt-2 border-t border-slate-100 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(draft.fastTestMode)}
            onChange={(e) => setDraft((d) => ({ ...d, fastTestMode: e.target.checked }))}
            className="w-4 h-4 accent-slate-900"
          />
          <span>{t.fastTestMode}</span>
        </label>
      </section>

      {/* Reward Multipliers */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900">{t.rewardMultipliers}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(
            [
              { key: 'expMultiplier', label: t.globalExp, max: 10 },
              { key: 'coinMultiplier', label: t.globalCoin, max: 10 },
              { key: 'truckExpMultiplier', label: t.truckExp, max: 10 },
              { key: 'truckCoinMultiplier', label: t.truckCoin, max: 10 },
              { key: 'boatExpMultiplier', label: t.boatExp, max: 10 },
              { key: 'boatCoinMultiplier', label: t.boatCoin, max: 10 },
              { key: 'visitorExpMultiplier', label: t.visitorExp, max: 10 },
              { key: 'visitorCoinMultiplier', label: t.visitorCoin, max: 10 },
            ] as const
          ).map((item) => {
            const val = Number(draft[item.key] ?? 1);
            return (
              <label key={item.key} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-700 font-medium truncate">{item.label}</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {val.toFixed(1)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.25}
                  max={item.max}
                  step={0.25}
                  value={val}
                  onChange={(e) => setDraft((d) => ({ ...d, [item.key]: Number(e.target.value) }))}
                  className="w-full accent-slate-900"
                />
              </label>
            );
          })}
        </div>
      </section>

      {/* Drop Rates */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900">{t.dropRatesTitle}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-700 font-medium">{t.barnSiloDropRate}</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">{draft.dropRatePct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={draft.dropRatePct}
              onChange={(e) => setDraft((d) => ({ ...d, dropRatePct: Number(e.target.value) }))}
              className="w-full accent-emerald-700"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-700 font-medium">{t.fishingDropRate}</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">{draft.fishingLootDropPct ?? 15}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={draft.fishingLootDropPct ?? 15}
              onChange={(e) => setDraft((d) => ({ ...d, fishingLootDropPct: Number(e.target.value) }))}
              className="w-full accent-sky-700"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-700 font-medium">{t.miningDiamondPct}</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">{draft.miningDiamondChancePct ?? 20}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={draft.miningDiamondChancePct ?? 20}
              onChange={(e) => setDraft((d) => ({ ...d, miningDiamondChancePct: Number(e.target.value) }))}
              className="w-full accent-amber-600"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-700 font-medium">{t.miningRareMult}</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">{(draft.miningOreRareMult ?? 1).toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.25}
              max={5}
              step={0.25}
              value={draft.miningOreRareMult ?? 1}
              onChange={(e) => setDraft((d) => ({ ...d, miningOreRareMult: Number(e.target.value) }))}
              className="w-full accent-slate-900"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-700 font-medium">{t.actionsPerDrop}</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">{draft.actionsPerDrop ?? 20}</span>
            </div>
            <input
              type="range"
              min={3}
              max={60}
              step={1}
              value={draft.actionsPerDrop ?? 20}
              onChange={(e) => setDraft((d) => ({ ...d, actionsPerDrop: Number(e.target.value) }))}
              className="w-full accent-slate-900"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-700 font-medium">{t.speedUpDiscount}</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">{draft.speedUpDiscountPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={80}
              step={5}
              value={draft.speedUpDiscountPct}
              onChange={(e) => setDraft((d) => ({ ...d, speedUpDiscountPct: Number(e.target.value) }))}
              className="w-full accent-slate-900"
            />
          </label>
        </div>

        {/* Red Mystery Box Weights */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold text-slate-900">{t.mysteryRatesTitle}</h4>
            <span
              className={`text-xs font-mono tabular-nums font-medium ${
                totalRate === 100 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {en ? 'Total Weight' : 'รวมสัดส่วน'}: {totalRate}%
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {(
              [
                ['diamonds', en ? 'Diamonds' : 'เพชร'],
                ['vouchers', en ? 'Vouchers' : 'บัตรแลก'],
                ['upgradeParts', en ? 'Barn/Silo Parts' : 'วัสดุโรงนา/ยุ้ง'],
                ['expansionParts', en ? 'Expansion Parts' : 'วัสดุขยายที่'],
                ['coins', en ? 'Coins' : 'เหรียญ'],
              ] as Array<[keyof MysteryBoxRates, string]>
            ).map(([k, label]) => (
              <label key={k} className="space-y-1">
                <span className="block text-[11px] font-medium text-slate-600">{label}</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={rates[k]}
                  onChange={(e) => setRate(k, Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-slate-50 text-xs font-mono tabular-nums text-slate-900"
                />
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() =>
            setDraft({
              ...DEFAULT_ECONOMY_CONFIG,
              mysteryBoxRates: { ...DEFAULT_MYSTERY_BOX_RATES },
            })
          }
          className="px-3.5 py-2 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {t.resetDefaults}
        </button>
        <button
          type="button"
          data-testid="gm-save-economy"
          disabled={busy}
          onClick={() => onApplyConfig(draft)}
          className="px-5 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" />
          {t.saveEconomy}
        </button>
      </div>
    </div>
  );
};
