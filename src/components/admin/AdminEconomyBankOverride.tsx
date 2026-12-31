import React, { useEffect, useMemo, useState } from 'react';
import {
  Landmark,
  Lock,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Unlock,
} from 'lucide-react';
import {
  type GlobalEconomyState,
  adminForceMarketRegime,
  adminSetItemPriceOverride,
  adminUpdateBankRates,
  loadGlobalEconomy,
  subscribeGlobalEconomy,
} from '../../shared/globalEconomy';
import {
  adminForgivePlayerDebts,
  adminSetPlayerCreditScore,
  getTotalActiveDebt,
  loadAllBankAccounts,
} from '../../shared/globalBank';
import { loadRegisteredUsers } from '../../shared/localSocial';
import type { AdminLang } from './adminI18n';

export const AdminEconomyBankOverride: React.FC<{
  lang: AdminLang;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}> = ({ lang, onToast }) => {
  const en = lang === 'en';
  const [eco, setEco] = useState<GlobalEconomyState>(() => loadGlobalEconomy());
  const [savingsRate, setSavingsRate] = useState(eco.savingsRatePct);
  const [loanRate, setLoanRate] = useState(eco.loanRatePct);
  const [transferFee, setTransferFee] = useState(eco.transferFeePct);
  const [itemSearch, setItemSearch] = useState('');
  const [bankTick, setBankTick] = useState(0);

  useEffect(() => {
    const sync = (next: GlobalEconomyState) => {
      setEco(next);
      setSavingsRate(next.savingsRatePct);
      setLoanRate(next.loanRatePct);
      setTransferFee(next.transferFeePct);
    };
    return subscribeGlobalEconomy(sync);
  }, []);

  const filteredItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return Object.values(eco.items)
      .filter((it) => {
        if (!q) return true;
        return (
          it.nameTh.toLowerCase().includes(q) ||
          it.nameEn.toLowerCase().includes(q) ||
          it.id.toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [eco.items, itemSearch]);

  const bankPlayers = useMemo(() => {
    void bankTick;
    const accs = loadAllBankAccounts();
    const users = loadRegisteredUsers();
    const ids = new Set<string>([...users.map((u) => u.id), ...Object.keys(accs)]);
    return Array.from(ids).map((id) => {
      const u = users.find((x) => x.id === id);
      const acc = accs[id];
      return {
        id,
        name: u?.displayName || id,
        creditScore: acc?.creditScore ?? 650,
        debt: acc ? getTotalActiveDebt(acc) : 0,
      };
    });
  }, [bankTick]);

  return (
    <div className="space-y-4">
      {/* Market Boom / Crash Trigger */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Landmark className="w-4 h-4 text-emerald-700" />
              {en ? 'Global Market & International Bank Override' : 'ควบคุมตลาดโลกและธนาคารสากล'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {en
                ? `Current cycle #${eco.cycleIndex} · Regime: ${eco.regime.toUpperCase()}`
                : `รอบตลาด #${eco.cycleIndex} · สภาวะปัจจุบัน: ${eco.regime === 'boom' ? 'ขาขึ้น (BOOM)' : eco.regime === 'recession' ? 'ขาลง (CRASH)' : 'ทรงตัว (NORMAL)'}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setEco(adminForceMarketRegime('boom'));
                onToast(en ? 'Triggered Market Boom!' : 'เปิดสภาวะตลาดขาขึ้น (BOOM) แล้ว!', 'gold');
              }}
              className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              {en ? 'Trigger Boom' : 'สั่งตลาดพุ่ง'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEco(adminForceMarketRegime('normal'));
                onToast(en ? 'Reset market to Steady' : 'รีเซ็ตตลาดกลับสู่ปกติแล้ว', 'ok');
              }}
              className="px-3 py-1.5 rounded-md bg-slate-700 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
            >
              {en ? 'Normal' : 'ทรงตัว'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEco(adminForceMarketRegime('recession'));
                onToast(en ? 'Triggered Market Crash!' : 'เปิดสภาวะตลาดขาลง (CRASH) แล้ว!', 'warn');
              }}
              className="px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <TrendingDown className="w-3.5 h-3.5" />
              {en ? 'Trigger Crash' : 'สั่งตลาดดิ่ง'}
            </button>
          </div>
        </div>

        {/* Global Bank Interest Rates */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100 items-end">
          <label className="text-xs space-y-1">
            <span className="font-medium text-slate-700">{en ? 'Vault Rate %' : 'ดอกเบี้ยฝาก %'}</span>
            <input
              type="number"
              min={0.5}
              max={25}
              step={0.5}
              value={savingsRate}
              onChange={(e) => setSavingsRate(Number(e.target.value) || 0)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 tabular-nums"
            />
          </label>
          <label className="text-xs space-y-1">
            <span className="font-medium text-slate-700">{en ? 'Loan Rate %' : 'ดอกเบี้ยกู้ %'}</span>
            <input
              type="number"
              min={1}
              max={30}
              step={0.5}
              value={loanRate}
              onChange={(e) => setLoanRate(Number(e.target.value) || 0)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 tabular-nums"
            />
          </label>
          <label className="text-xs space-y-1">
            <span className="font-medium text-slate-700">{en ? 'Wire Fee %' : 'ค่าธรรมเนียมโอน %'}</span>
            <input
              type="number"
              min={0}
              max={15}
              step={0.2}
              value={transferFee}
              onChange={(e) => setTransferFee(Number(e.target.value) || 0)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 tabular-nums"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setEco(
                adminUpdateBankRates({
                  savingsRatePct: savingsRate,
                  loanRatePct: loanRate,
                  transferFeePct: transferFee,
                })
              );
              onToast(en ? 'Bank rates updated!' : 'อัปเดตอัตราดอกเบี้ยธนาคารแล้ว!', 'ok');
            }}
            className="px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer h-[34px]"
          >
            {en ? 'Apply Bank Rates' : 'บันทึกดอกเบี้ย'}
          </button>
        </div>

        {/* Item Price Lock / Override */}
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={itemSearch}
              onChange={(e) => setItemSearch(e.target.value)}
              placeholder={en ? 'Search item to override/lock price...' : 'ค้นหาสินค้าเพื่อปรับหรือล็อกราคาตลาด...'}
              className="w-full pl-8 pr-3 py-1.5 rounded-md border border-slate-300 text-xs"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-slate-50 border border-slate-200 text-xs"
              >
                <span className="truncate font-medium text-slate-800">
                  {en ? item.nameEn : item.nameTh} ({item.multiplier.toFixed(2)}×)
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {[0.6, 1.0, 1.8].map((mult) => (
                    <button
                      key={mult}
                      type="button"
                      onClick={() => setEco(adminSetItemPriceOverride(item.id, mult, true))}
                      className="px-1.5 py-0.5 rounded bg-white border border-slate-300 text-[10px] font-mono cursor-pointer hover:bg-slate-100"
                    >
                      {mult}×
                    </button>
                  ))}
                  <button
                    type="button"
                    title={item.locked ? (en ? 'Unlock' : 'ปลดล็อก') : en ? 'Lock' : 'ล็อกราคา'}
                    onClick={() => setEco(adminSetItemPriceOverride(item.id, item.multiplier, !item.locked))}
                    className={`p-1 rounded border cursor-pointer ${
                      item.locked
                        ? 'bg-amber-100 border-amber-400 text-amber-800'
                        : 'bg-white border-slate-300 text-slate-500'
                    }`}
                  >
                    {item.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Player Debt Forgiveness & Credit Score */}
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
            {en ? 'Player Bank Debts & Credit Scores' : 'จัดการหนี้สินและคะแนนเครดิตผู้เล่น'}
          </div>
          {bankPlayers.length === 0 ? (
            <div className="text-xs text-slate-500">{en ? 'No player bank records yet.' : 'ยังไม่มีข้อมูลบัญชีธนาคารผู้เล่น'}</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto">
              {bankPlayers.map((bp) => (
                <div
                  key={bp.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-slate-50 border border-slate-200 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 truncate">{bp.name}</div>
                    <div className="text-[10px] text-slate-500 tabular-nums">
                      {en ? `Score ${bp.creditScore} · Debt ${bp.debt.toLocaleString()}` : `เครดิต ${bp.creditScore} · หนี้ ${bp.debt.toLocaleString()}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        adminSetPlayerCreditScore(bp.id, 850);
                        setBankTick((v) => v + 1);
                        onToast(en ? `Maxed credit for ${bp.name}` : `ปรับเครดิต ${bp.name} เป็น 850 แล้ว`, 'ok');
                      }}
                      className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-300 text-emerald-800 text-[10px] font-semibold cursor-pointer"
                    >
                      850
                    </button>
                    <button
                      type="button"
                      disabled={bp.debt <= 0}
                      onClick={() => {
                        const res = adminForgivePlayerDebts(bp.id);
                        setBankTick((v) => v + 1);
                        onToast(
                          en
                            ? `Forgave ${res.forgivenAmount.toLocaleString()} Coins debt`
                            : `ล้างหนี้ ${res.forgivenAmount.toLocaleString()} เหรียญแล้ว`,
                          'gold'
                        );
                      }}
                      className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white text-[10px] font-semibold cursor-pointer"
                    >
                      {en ? 'Clear Debt' : 'ล้างหนี้'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
