import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  Landmark,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { CoinIcon, DiamondIcon } from './Icons';
import type { MaterialId, ProductId, SaveState } from '../game/types';
import {
  type EconomyCategory,
  type EconomyItemState,
  type FlashBulkOrder,
  type GlobalEconomyState,
  forceNextEconomyCycle,
  markFlashOrderFulfilled,
} from '../shared/globalEconomy';
import {
  type BankAccount,
  MAX_CREDIT_LIMIT_COINS,
  MAX_CREDIT_SCORE,
  MIN_CREDIT_SCORE,
  applyAutonomousInterest,
  borrowCoins,
  computeCreditLimit,
  depositToVault,
  executeWireTransfer,
  getOverdueLoans,
  getTotalActiveDebt,
  recordBankStatement,
  repayLoan,
  withdrawFromVault,
} from '../shared/globalBank';
import {
  REGISTERED_USERS_UPDATED_EVENT,
  type RegisteredUserEntry,
  loadRegisteredUsers,
} from '../shared/localSocial';

function formatCountdown(msRemaining: number): string {
  const sec = Math.max(0, Math.floor(msRemaining / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatShortTime(ts: number, isEn: boolean): string {
  try {
    return new Date(ts).toLocaleString(isEn ? 'en-US' : 'th-TH', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function MiniSparkline({ history, positive }: { history: number[]; positive: boolean }) {
  const pts = history.length >= 2 ? history : [1, history[0] ?? 1];
  const min = 0.55;
  const max = 1.85;
  const w = 68;
  const h = 24;
  const coords = pts.map((v, i) => {
    const x = (i / Math.max(1, pts.length - 1)) * (w - 4) + 2;
    const norm = Math.max(0, Math.min(1, (v - min) / (max - min)));
    const y = h - 2 - norm * (h - 4);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const baseY = h - 2 - ((1.0 - min) / (max - min)) * (h - 4);
  const stroke = positive ? '#15803d' : '#b91c1c';
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0 overflow-visible">
      <line
        x1={0}
        x2={w}
        y1={baseY}
        y2={baseY}
        stroke="#94a3b8"
        strokeWidth={0.8}
        strokeDasharray="2,2"
      />
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords.join(' ')}
      />
      {coords.length > 0 ? (() => {
        const last = coords[coords.length - 1].split(',');
        return <circle cx={Number(last[0])} cy={Number(last[1])} r={2.2} fill={stroke} />;
      })() : null}
    </svg>
  );
}

// ============================================================================
// GLOBAL MARKET APP (ตลาดกลางเศรษฐกิจโลก)
// ============================================================================

export interface GlobalMarketAppProps {
  isEn: boolean;
  userId: string;
  state: SaveState;
  economy: GlobalEconomyState;
  onEconomyChange: (eco: GlobalEconomyState) => void;
  onSellEconomyItem: (params: {
    itemKind: 'product' | 'material';
    itemId: string;
    quantity: number;
    rewardType: 'coins' | 'diamonds';
    rewardAmount: number;
  }) => boolean;
  onNotify: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}

export function GlobalMarketApp({
  isEn,
  userId,
  state,
  economy,
  onEconomyChange,
  onSellEconomyItem,
  onNotify,
}: GlobalMarketAppProps) {
  const [tab, setTab] = useState<'prices' | 'flash'>('prices');
  const [cat, setCat] = useState<'all' | EconomyCategory>('all');
  const [search, setSearch] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const ownedCount = (item: EconomyItemState): number => {
    if (item.kind === 'product') return Math.max(0, state.inventory[item.id as ProductId] || 0);
    return Math.max(0, state.materials[item.id as MaterialId] || 0);
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return Object.values(economy.items)
      .filter((it) => (cat === 'all' ? true : it.category === cat))
      .filter((it) => {
        if (!q) return true;
        return (
          it.nameTh.toLowerCase().includes(q) ||
          it.nameEn.toLowerCase().includes(q) ||
          it.id.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));
  }, [economy.items, cat, search]);

  const activeFlashOrders = useMemo(
    () => (economy.flashOrders || []).filter((o) => o.expiresAtMs > nowMs),
    [economy.flashOrders, nowMs]
  );

  const handleSellItem = (item: EconomyItemState, qty: number) => {
    const have = ownedCount(item);
    const sellQty = Math.min(have, Math.max(1, qty));
    if (sellQty <= 0) return;
    const totalCoins = sellQty * item.livePrice;
    const ok = onSellEconomyItem({
      itemKind: item.kind,
      itemId: item.id,
      quantity: sellQty,
      rewardType: 'coins',
      rewardAmount: totalCoins,
    });
    if (!ok) {
      onNotify(isEn ? 'Not enough items in inventory' : 'สินค้าในคลังไม่เพียงพอ', 'warn');
      return;
    }
    recordBankStatement(userId, {
      type: 'market_sale',
      currency: 'coins',
      amount: totalCoins,
      memo: isEn
        ? `Sold ${sellQty}× ${item.nameEn} on Global Market`
        : `ขาย ${item.nameTh} ×${sellQty} ในตลาดกลางโลก`,
      timestamp: Date.now(),
    });
    onNotify(
      isEn
        ? `Sold ${sellQty}× ${item.nameEn} for +${totalCoins.toLocaleString()} Coins`
        : `ขาย ${item.nameTh} ×${sellQty} รับ +${totalCoins.toLocaleString()} เหรียญ`,
      'gold'
    );
  };

  const handleFulfillFlash = (order: FlashBulkOrder) => {
    const have =
      order.itemKind === 'product'
        ? state.inventory[order.itemId as ProductId] || 0
        : state.materials[order.itemId as MaterialId] || 0;
    if (have < order.quantity) {
      onNotify(
        isEn
          ? `Need ${order.quantity}× ${order.itemNameEn} (have ${have})`
          : `ต้องใช้ ${order.itemNameTh} ×${order.quantity} (มี ${have})`,
        'warn'
      );
      return;
    }
    const markRes = markFlashOrderFulfilled(order.id, userId, Date.now());
    if (!markRes.ok) {
      onNotify(isEn ? markRes.errorEn : markRes.errorTh, 'warn');
      return;
    }
    const ok = onSellEconomyItem({
      itemKind: order.itemKind,
      itemId: order.itemId,
      quantity: order.quantity,
      rewardType: order.rewardType,
      rewardAmount: order.rewardAmount,
    });
    if (!ok) {
      onNotify(isEn ? 'Failed to deduct items' : 'ไม่สามารถหักสินค้าจากคลังได้', 'warn');
      return;
    }
    onEconomyChange(markRes.state);
    recordBankStatement(userId, {
      type: 'flash_order',
      currency: order.rewardType,
      amount: order.rewardAmount,
      counterparty: isEn ? order.buyerNameEn : order.buyerNameTh,
      memo: isEn
        ? `Flash Bulk Order ${order.quantity}× ${order.itemNameEn} (${order.multiplier.toFixed(1)}x)`
        : `ส่งเหมาด่วน ${order.itemNameTh} ×${order.quantity} (${order.multiplier.toFixed(1)}x)`,
      timestamp: Date.now(),
    });
    onNotify(
      order.rewardType === 'diamonds'
        ? isEn
          ? `Flash order complete! +${order.rewardAmount} Diamonds`
          : `ส่งเหมาด่วนสำเร็จ! รับ +${order.rewardAmount} เพชร`
        : isEn
          ? `Flash order complete! +${order.rewardAmount.toLocaleString()} Coins`
          : `ส่งเหมาด่วนสำเร็จ! รับ +${order.rewardAmount.toLocaleString()} เหรียญ`,
      'gold'
    );
  };

  const regimeStyle =
    economy.regime === 'boom'
      ? 'bg-emerald-600 text-white'
      : economy.regime === 'recession'
        ? 'bg-rose-600 text-white'
        : 'bg-amber-600 text-white';

  const regimeLabel =
    economy.regime === 'boom'
      ? isEn
        ? 'BOOM'
        : 'ขาขึ้น'
      : economy.regime === 'recession'
        ? isEn
          ? 'CRASH'
          : 'ขาลง'
        : isEn
          ? 'STEADY'
          : 'ทรงตัว';

  return (
    <div className="flex flex-col gap-2 pt-0.5 text-[#2f1e12]">
      {/* Global Economy Regime Card */}
      <div className="rounded-2xl bg-[#fff8e7] border-2 border-[#7a4b25] p-2.5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black tracking-wide shrink-0 ${regimeStyle}`}>
              {regimeLabel}
            </span>
            <span className="text-[11px] font-extrabold truncate">
              {isEn ? `Cycle #${economy.cycleIndex}` : `รอบตลาด #${economy.cycleIndex}`}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#efe0bf] text-[10px] font-extrabold tabular-nums">
              <Clock className="w-3 h-3" />
              {formatCountdown(economy.nextUpdateMs - nowMs)}
            </span>
            <button
              type="button"
              onClick={() => {
                const next = forceNextEconomyCycle(Date.now());
                onEconomyChange(next);
                onNotify(isEn ? 'Global market prices updated!' : 'อัปเดตราคาตลาดโลกเรียบร้อย!', 'ok');
              }}
              title={isEn ? 'Refresh cycle now' : 'รีเฟรชรอบราคา'}
              className="w-6 h-6 rounded-lg bg-[#e8cfa3] hover:bg-[#dfc08b] border border-[#7a4b25]/40 flex items-center justify-center cursor-pointer active:scale-95"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          </div>
        </div>
        <div className="text-[10px] font-semibold text-[#5a3b20] mt-1 leading-snug">
          {isEn ? economy.headlineEn : economy.headlineTh}
        </div>
        <div className="mt-1.5 grid grid-cols-3 gap-1 text-[9.5px] font-bold">
          <div className="rounded-lg bg-[#f3e7cb] px-1.5 py-1 text-center">
            <div className="text-[#7a5a38]">{isEn ? 'Vault Rate' : 'ดอกฝาก'}</div>
            <div className="text-emerald-700 font-black tabular-nums">{economy.savingsRatePct.toFixed(1)}%</div>
          </div>
          <div className="rounded-lg bg-[#f3e7cb] px-1.5 py-1 text-center">
            <div className="text-[#7a5a38]">{isEn ? 'Loan APR' : 'ดอกกู้'}</div>
            <div className="text-amber-700 font-black tabular-nums">{economy.loanRatePct.toFixed(1)}%</div>
          </div>
          <div className="rounded-lg bg-[#f3e7cb] px-1.5 py-1 text-center">
            <div className="text-[#7a5a38]">{isEn ? 'Wire Fee' : 'ค่าโอน'}</div>
            <div className="text-sky-700 font-black tabular-nums">{economy.transferFeePct.toFixed(1)}%</div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => setTab('prices')}
          className={`py-1.5 rounded-xl text-[11px] font-extrabold border cursor-pointer transition ${
            tab === 'prices'
              ? 'bg-[#0f766e] text-white border-[#115e59] shadow-sm'
              : 'bg-[#fff8e7] text-[#3d2614] border-[#7a4b25]/50'
          }`}
        >
          {isEn ? 'Live Prices' : 'ราคาตลาดสด'}
        </button>
        <button
          type="button"
          onClick={() => setTab('flash')}
          className={`py-1.5 rounded-xl text-[11px] font-extrabold border cursor-pointer transition flex items-center justify-center gap-1 ${
            tab === 'flash'
              ? 'bg-[#ea580c] text-white border-[#9a3412] shadow-sm'
              : 'bg-[#fff8e7] text-[#3d2614] border-[#7a4b25]/50'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>{isEn ? `Flash Orders (${activeFlashOrders.length})` : `เหมาด่วน (${activeFlashOrders.length})`}</span>
        </button>
      </div>

      {tab === 'prices' ? (
        <>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#7a5a38] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isEn ? 'Search crops, goods, tools...' : 'ค้นหาพืช สินค้า หรือเครื่องมือ...'}
              className="w-full pl-8 pr-2.5 py-1.5 rounded-xl bg-[#fff8e7] border border-[#7a4b25]/50 text-[11px] font-semibold focus:outline-none focus:ring-2 focus:ring-[#0f766e]"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar">
            {(
              [
                ['all', isEn ? 'All' : 'ทั้งหมด'],
                ['crop', isEn ? 'Crops' : 'พืช'],
                ['animal_product', isEn ? 'Animal' : 'ปศุสัตว์'],
                ['processed', isEn ? 'Crafted' : 'แปรรูป'],
                ['tool', isEn ? 'Tools' : 'เครื่องมือ'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setCat(k)}
                className={`px-2 py-1 rounded-lg text-[10px] font-extrabold whitespace-nowrap border cursor-pointer ${
                  cat === k
                    ? 'bg-[#3d2614] text-[#fff6df] border-[#26160a]'
                    : 'bg-[#fff8e7] text-[#5a3b20] border-[#7a4b25]/35'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-1.5">
            {filteredItems.map((item) => {
              const have = ownedCount(item);
              const isUp = item.changePct > 0;
              const isDown = item.changePct < 0;
              return (
                <div
                  key={item.id}
                  className="rounded-xl bg-[#fff8e7]/95 border border-[#7a4b25]/45 px-2.5 py-2 flex flex-col gap-1.5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-6 h-6 rounded-lg border border-black/15 shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <div className="min-w-0">
                        <div className="text-[11px] font-extrabold truncate">
                          {isEn ? item.nameEn : item.nameTh}
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] tabular-nums">
                          <span className="font-black text-[#5c3800] flex items-center gap-0.5">
                            <CoinIcon className="w-3 h-3" />
                            {item.livePrice.toLocaleString()}
                          </span>
                          <span className="line-through text-[#8c6e4d]">
                            {item.basePrice.toLocaleString()}
                          </span>
                          {have > 0 ? (
                            <span className="text-emerald-700 font-bold">
                              · {isEn ? `x${have}` : `มี ${have}`}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-0.5 shrink-0">
                      <span
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9.5px] font-black tabular-nums ${
                          isUp
                            ? 'bg-emerald-100 text-emerald-800'
                            : isDown
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {isUp ? (
                          <TrendingUp className="w-2.5 h-2.5" />
                        ) : isDown ? (
                          <TrendingDown className="w-2.5 h-2.5" />
                        ) : null}
                        {isUp ? `▲ +${item.changePct}%` : isDown ? `▼ ${item.changePct}%` : '• 0%'}
                      </span>
                      <MiniSparkline history={item.history} positive={!isDown} />
                    </div>
                  </div>

                  {have > 0 ? (
                    <div className="flex items-center justify-end gap-1.5 pt-0.5 border-t border-[#7a4b25]/15">
                      <button
                        type="button"
                        onClick={() => handleSellItem(item, 1)}
                        className="px-2 py-0.5 rounded-lg bg-[#e8cfa3] hover:bg-[#dfc08b] border border-[#7a4b25]/40 text-[9.5px] font-extrabold cursor-pointer active:scale-95"
                      >
                        {isEn ? 'Sell 1' : 'ขาย 1'}
                      </button>
                      {have > 1 ? (
                        <button
                          type="button"
                          onClick={() => handleSellItem(item, have)}
                          className="px-2 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-800 text-[9.5px] font-extrabold cursor-pointer active:scale-95"
                        >
                          {isEn ? `Sell All (${have})` : `ขายทั้งหมด (${have})`}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-2">
          {activeFlashOrders.length === 0 ? (
            <div className="rounded-xl bg-[#fff8e7] border border-[#7a4b25]/40 p-4 text-center text-[11px] font-bold text-[#6e4c2e]">
              {isEn ? 'No active flash orders right now.' : 'ยังไม่มีคำสั่งซื้อเหมาด่วนในขณะนี้'}
            </div>
          ) : (
            activeFlashOrders.map((order) => {
              const have =
                order.itemKind === 'product'
                  ? state.inventory[order.itemId as ProductId] || 0
                  : state.materials[order.itemId as MaterialId] || 0;
              const done = order.fulfilledByUserIds.includes(userId);
              const canFulfill = !done && have >= order.quantity;
              return (
                <div
                  key={order.id}
                  className="rounded-2xl bg-[#fff8e7] border-2 border-[#c2410c]/70 p-2.5 shadow-sm flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded-md bg-orange-600 text-white text-[9px] font-black">
                          {order.multiplier.toFixed(1)}x
                        </span>
                        <span className="text-[11px] font-extrabold truncate">
                          {isEn ? order.buyerNameEn : order.buyerNameTh}
                        </span>
                      </div>
                      <div className="text-[10.5px] font-bold text-[#5a3b20] mt-1 flex items-center gap-1.5">
                        <span
                          className="w-3.5 h-3.5 rounded border border-black/15 inline-block shrink-0"
                          style={{ backgroundColor: order.color }}
                        />
                        <span>
                          {isEn
                            ? `${order.itemNameEn} ×${order.quantity}`
                            : `${order.itemNameTh} ×${order.quantity}`}
                        </span>
                      </div>
                    </div>
                    <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg bg-[#fee2e2] text-[#991b1b] text-[9.5px] font-black tabular-nums shrink-0">
                      <Clock className="w-2.5 h-2.5" />
                      {formatCountdown(order.expiresAtMs - nowMs)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#7a4b25]/20">
                    <div className="flex items-center gap-1 text-[11px] font-black tabular-nums">
                      {order.rewardType === 'diamonds' ? (
                        <>
                          <DiamondIcon className="w-4 h-4" />
                          <span className="text-sky-700">+{order.rewardAmount.toLocaleString()}</span>
                        </>
                      ) : (
                        <>
                          <CoinIcon className="w-4 h-4" />
                          <span className="text-amber-700">+{order.rewardAmount.toLocaleString()}</span>
                        </>
                      )}
                      <span className="text-[9.5px] text-[#7a5a38] font-bold ml-1">
                        ({have}/{order.quantity})
                      </span>
                    </div>

                    {done ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {isEn ? 'Completed' : 'ส่งแล้ว'}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!canFulfill}
                        onClick={() => handleFulfillFlash(order)}
                        className={`px-2.5 py-1 rounded-xl text-[10.5px] font-extrabold border transition ${
                          canFulfill
                            ? 'bg-orange-600 hover:bg-orange-700 text-white border-orange-900 cursor-pointer active:scale-95'
                            : 'bg-[#e5d8c0] text-[#8c7456] border-[#b7a080] cursor-not-allowed'
                        }`}
                      >
                        {isEn ? 'Fulfill' : 'ส่งเหมาด่วน'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// GLOBAL BANK APP (ธนาคารสากลอัตโนมัติ)
// ============================================================================

export interface GlobalBankAppProps {
  isEn: boolean;
  userId: string;
  userName: string;
  state: SaveState;
  economy: GlobalEconomyState;
  account: BankAccount;
  onAccountChange: (acc: BankAccount) => void;
  onWalletDelta: (deltaCoins: number, deltaDiamonds?: number) => boolean;
  onNotify: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}

export function GlobalBankApp({
  isEn,
  userId,
  userName,
  state,
  economy,
  account,
  onAccountChange,
  onWalletDelta,
  onNotify,
}: GlobalBankAppProps) {
  const [tab, setTab] = useState<'vault' | 'loans' | 'transfer' | 'statement'>('vault');
  const [vaultCurrency, setVaultCurrency] = useState<'coins' | 'diamonds'>('coins');
  const [vaultAmountStr, setVaultAmountStr] = useState('500');
  const [loanAmountStr, setLoanAmountStr] = useState('5000');
  const [transferSearch, setTransferSearch] = useState('');
  const [transferRecipientId, setTransferRecipientId] = useState('');
  const [transferAmountStr, setTransferAmountStr] = useState('250');
  const [transferMemo, setTransferMemo] = useState('');
  const [players, setPlayers] = useState<RegisteredUserEntry[]>(() => loadRegisteredUsers());
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    const refreshUsers = () => setPlayers(loadRegisteredUsers());
    refreshUsers();
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key.includes('registered')) refreshUsers();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(REGISTERED_USERS_UPDATED_EVENT, refreshUsers);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(REGISTERED_USERS_UPDATED_EVENT, refreshUsers);
    };
  }, []);

  const creditLimit = Math.min(MAX_CREDIT_LIMIT_COINS, computeCreditLimit(state.level, account.creditScore));
  const totalDebt = getTotalActiveDebt(account);
  const availableCredit = Math.max(0, Math.min(MAX_CREDIT_LIMIT_COINS, creditLimit) - totalDebt);
  const overdueLoans = getOverdueLoans(account);

  const otherPlayers = useMemo(() => {
    const q = transferSearch.trim().toLowerCase();
    return players
      .filter((p) => p.id !== userId)
      .filter((p) => {
        if (!q) return true;
        return (
          p.displayName.toLowerCase().includes(q) ||
          p.username.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q)
        );
      });
  }, [players, userId, transferSearch]);

  const selectedRecipient = useMemo(
    () => otherPlayers.find((p) => p.id === transferRecipientId) || null,
    [otherPlayers, transferRecipientId]
  );

  const transferAmt = Math.max(0, Math.floor(Number(transferAmountStr) || 0));
  const transferFee = transferAmt > 0 ? Math.max(1, Math.round(transferAmt * (economy.transferFeePct / 100))) : 0;
  const transferTotal = transferAmt + transferFee;

  const handleDeposit = () => {
    const amt = Math.floor(Number(vaultAmountStr) || 0);
    if (amt <= 0) {
      onNotify(isEn ? 'Enter amount > 0' : 'กรุณาระบุจำนวนมากกว่า 0', 'warn');
      return;
    }
    const walletAvail = vaultCurrency === 'coins' ? state.coins : state.diamonds || 0;
    if (amt > walletAvail) {
      onNotify(isEn ? 'Not enough funds in wallet' : 'ยอดในกระเป๋าไม่พอสำหรับฝาก', 'warn');
      return;
    }
    const ok = onWalletDelta(vaultCurrency === 'coins' ? -amt : 0, vaultCurrency === 'diamonds' ? -amt : 0);
    if (!ok) return;
    const res = depositToVault(userId, vaultCurrency, amt, Date.now());
    if (res.ok) {
      onAccountChange(res.account);
      onNotify(
        isEn
          ? `Deposited ${amt.toLocaleString()} ${vaultCurrency}`
          : `ฝาก ${amt.toLocaleString()} ${vaultCurrency === 'coins' ? 'เหรียญ' : 'เพชร'} สำเร็จ`,
        'ok'
      );
    }
  };

  const handleWithdraw = () => {
    const amt = Math.floor(Number(vaultAmountStr) || 0);
    const res = withdrawFromVault(userId, vaultCurrency, amt, Date.now());
    if (!res.ok) {
      onNotify(isEn ? res.errorEn : res.errorTh, 'warn');
      return;
    }
    onWalletDelta(vaultCurrency === 'coins' ? amt : 0, vaultCurrency === 'diamonds' ? amt : 0);
    onAccountChange(res.account);
    onNotify(
      isEn
        ? `Withdrew ${amt.toLocaleString()} ${vaultCurrency}`
        : `ถอน ${amt.toLocaleString()} ${vaultCurrency === 'coins' ? 'เหรียญ' : 'เพชร'} สำเร็จ`,
      'ok'
    );
  };

  const handleClaimInterest = () => {
    const res = applyAutonomousInterest(userId, economy, Date.now());
    onAccountChange(res.account);
    if (res.coinsInterest > 0 || res.diamondsInterest > 0) {
      onNotify(
        isEn
          ? `Compounded +${res.coinsInterest.toLocaleString()} Coins`
          : `รับดอกเบี้ยทบต้น +${res.coinsInterest.toLocaleString()} เหรียญ`,
        'gold'
      );
    } else {
      onNotify(isEn ? 'Interest pays automatically each 3m cycle' : 'ดอกเบี้ยจะจ่ายอัตโนมัติทุก 3 นาที', 'ok');
    }
  };

  const handleBorrow = () => {
    const amt = Math.floor(Number(loanAmountStr) || 0);
    const res = borrowCoins(userId, amt, state.level, economy, Date.now());
    if (!res.ok) {
      onNotify(isEn ? res.errorEn : res.errorTh, 'warn');
      return;
    }
    onWalletDelta(amt, 0);
    onAccountChange(res.account);
    onNotify(
      isEn ? `Approved! +${amt.toLocaleString()} Coins borrowed` : `อนุมัติสินเชื่อ +${amt.toLocaleString()} เหรียญ`,
      'gold'
    );
  };

  const handleRepay = (loanId: string, desiredAmt: number) => {
    const payAmt = Math.min(Math.floor(state.coins), Math.floor(desiredAmt));
    if (payAmt <= 0) {
      onNotify(isEn ? 'Not enough Coins to repay' : 'เหรียญไม่พอสำหรับชำระหนี้', 'warn');
      return;
    }
    const res = repayLoan(userId, loanId, payAmt, Date.now());
    if (!res.ok) {
      onNotify(isEn ? res.errorEn : res.errorTh, 'warn');
      return;
    }
    onWalletDelta(-res.paid, 0);
    onAccountChange(res.account);
    onNotify(
      res.fullyPaid
        ? isEn
          ? 'Loan fully repaid! Credit Score increased'
          : 'ปิดหนี้สำเร็จ! คะแนนเครดิตเพิ่มขึ้น'
        : isEn
          ? `Paid ${res.paid.toLocaleString()} Coins toward loan`
          : `ชำระหนี้แล้ว ${res.paid.toLocaleString()} เหรียญ`,
      res.fullyPaid ? 'gold' : 'ok'
    );
  };

  const handleTransfer = () => {
    if (!selectedRecipient) {
      onNotify(isEn ? 'Select a recipient player' : 'กรุณาเลือกผู้เล่นผู้รับโอน', 'warn');
      return;
    }
    if (transferAmt <= 0) {
      onNotify(isEn ? 'Enter amount > 0' : 'กรุณาระบุจำนวนเงินโอน', 'warn');
      return;
    }
    if (state.coins < transferTotal) {
      onNotify(
        isEn
          ? `Need ${transferTotal.toLocaleString()} Coins (incl. fee)`
          : `ต้องการ ${transferTotal.toLocaleString()} เหรียญ (รวมค่าธรรมเนียม)`,
        'warn'
      );
      return;
    }
    const res = executeWireTransfer({
      senderId: userId,
      senderName: userName,
      receiverId: selectedRecipient.id,
      receiverName: selectedRecipient.displayName,
      amount: transferAmt,
      feePct: economy.transferFeePct,
      memo: transferMemo,
      nowMs: Date.now(),
    });
    if (!res.ok) {
      onNotify(isEn ? res.errorEn : res.errorTh, 'warn');
      return;
    }
    onWalletDelta(-res.totalDebit, 0);
    onAccountChange(res.senderAccount);
    setTransferMemo('');
    onNotify(
      isEn
        ? `Sent ${res.amount.toLocaleString()} Coins to ${selectedRecipient.displayName}`
        : `โอน ${res.amount.toLocaleString()} เหรียญให้ ${selectedRecipient.displayName} แล้ว`,
      'gold'
    );
  };

  const scorePct = Math.max(
    0,
    Math.min(100, ((account.creditScore - MIN_CREDIT_SCORE) / (MAX_CREDIT_SCORE - MIN_CREDIT_SCORE)) * 100)
  );
  const creditUsedPct = Math.min(100, (totalDebt / MAX_CREDIT_LIMIT_COINS) * 100);

  return (
    <div className="flex flex-col gap-2 pt-0.5 text-[#1e293b]">
      {/* Emerald & Gold Bank Card */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0f766e] via-[#115e59] to-[#064e3b] border-2 border-[#f5b942] p-2.5 text-white shadow-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Landmark className="w-4 h-4 text-[#fde68a]" />
            <span className="text-[11px] font-black tracking-wide">
              {isEn ? 'INTERNATIONAL BANK' : 'ธนาคารสากลอัตโนมัติ'}
            </span>
          </div>
          <span className="px-1.5 py-0.5 rounded-full bg-white/15 text-[9.5px] font-extrabold tabular-nums">
            {isEn ? `Score ${account.creditScore}` : `เครดิต ${account.creditScore}`}
          </span>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-black/20 px-2 py-1.5">
            <div className="text-[9px] text-emerald-100/80 font-bold">
              {isEn ? 'Vault Coins' : 'เงินฝากเหรียญ'}
            </div>
            <div className="text-[13px] font-black flex items-center gap-1 tabular-nums text-[#fde68a]">
              <CoinIcon className="w-3.5 h-3.5" />
              {account.savingsCoins.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl bg-black/20 px-2 py-1.5">
            <div className="text-[9px] text-emerald-100/80 font-bold">
              {isEn ? 'Vault Diamonds' : 'เงินฝากเพชร'}
            </div>
            <div className="text-[13px] font-black flex items-center gap-1 tabular-nums text-sky-200">
              <DiamondIcon className="w-3.5 h-3.5" />
              {account.savingsDiamonds.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Credit Score & 100k Cap Bar */}
        <div className="mt-2 space-y-1">
          <div className="flex items-center justify-between text-[9px] font-bold text-emerald-100">
            <span>{isEn ? 'Credit Health' : 'ระดับเครดิต'}</span>
            <span className="tabular-nums">{account.creditScore} / {MAX_CREDIT_SCORE}</span>
          </div>
          <div className="h-1.5 rounded-full bg-black/30 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                account.creditScore >= 680 ? 'bg-emerald-300' : account.creditScore >= 520 ? 'bg-amber-300' : 'bg-rose-400'
              }`}
              style={{ width: `${scorePct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[9px] font-bold text-emerald-100">
            <span>{isEn ? 'Debt / Max Cap' : 'หนี้สิน / วงเงินสูงสุด'}</span>
            <span className="tabular-nums">
              {totalDebt.toLocaleString()} / {MAX_CREDIT_LIMIT_COINS.toLocaleString()}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-black/30 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${overdueLoans.length > 0 ? 'bg-rose-400' : 'bg-[#fde68a]'}`}
              style={{ width: `${creditUsedPct}%` }}
            />
          </div>
        </div>
      </div>

      {overdueLoans.length > 0 ? (
        <div className="rounded-xl bg-rose-100 border border-rose-500 px-2.5 py-1.5 flex items-center gap-1.5 text-[10px] font-extrabold text-rose-800">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>
            {isEn
              ? `${overdueLoans.length} overdue loan! Truck/Shop earnings auto-deduct until paid.`
              : `มีหนี้เกินกำหนด ${overdueLoans.length} สัญญา ระบบจะหักอัตโนมัติจากรายได้รถส่งของ/ร้านริมทาง`}
          </span>
        </div>
      ) : null}

      {/* 4 Tabs */}
      <div className="grid grid-cols-4 gap-1">
        {(
          [
            ['vault', isEn ? 'Vault' : 'เงินฝาก'],
            ['loans', isEn ? 'Loans' : 'สินเชื่อ'],
            ['transfer', isEn ? 'Transfer' : 'โอนเงิน'],
            ['statement', isEn ? 'History' : 'ประวัติ'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`py-1.5 rounded-xl text-[10px] font-extrabold border cursor-pointer transition ${
              tab === k
                ? 'bg-[#0f766e] text-white border-[#064e3b] shadow-sm'
                : 'bg-[#fff8e7] text-[#3d2614] border-[#7a4b25]/45'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ---------- VAULT TAB ---------- */}
      {tab === 'vault' ? (
        <div className="rounded-2xl bg-[#fff8e7] border border-[#7a4b25]/50 p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between text-[10px] font-bold text-[#5a3b20]">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
              {isEn ? `Auto-interest ${economy.savingsRatePct.toFixed(2)}% / cycle` : `ดอกเบี้ยทบต้น ${economy.savingsRatePct.toFixed(2)}% / รอบ`}
            </span>
            <button
              type="button"
              onClick={handleClaimInterest}
              className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-400 text-[9px] font-extrabold cursor-pointer"
            >
              {isEn ? 'Compound' : 'เช็กดอก'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setVaultCurrency('coins')}
              className={`py-1 rounded-lg text-[10.5px] font-extrabold border cursor-pointer flex items-center justify-center gap-1 ${
                vaultCurrency === 'coins' ? 'bg-amber-100 border-amber-600 text-amber-900' : 'bg-white border-slate-300 text-slate-600'
              }`}
            >
              <CoinIcon className="w-3.5 h-3.5" />
              {isEn ? 'Coins' : 'เหรียญ'}
            </button>
            <button
              type="button"
              onClick={() => setVaultCurrency('diamonds')}
              className={`py-1 rounded-lg text-[10.5px] font-extrabold border cursor-pointer flex items-center justify-center gap-1 ${
                vaultCurrency === 'diamonds' ? 'bg-sky-100 border-sky-600 text-sky-900' : 'bg-white border-slate-300 text-slate-600'
              }`}
            >
              <DiamondIcon className="w-3.5 h-3.5" />
              {isEn ? 'Diamonds' : 'เพชร'}
            </button>
          </div>

          <input
            type="number"
            min={1}
            value={vaultAmountStr}
            onChange={(e) => setVaultAmountStr(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-[#7a4b25]/45 text-xs font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />

          <div className="grid grid-cols-3 gap-1">
            {[25, 50, 100].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => {
                  const base = vaultCurrency === 'coins' ? state.coins : state.diamonds || 0;
                  setVaultAmountStr(String(Math.max(1, Math.floor((base * pct) / 100))));
                }}
                className="py-1 rounded-lg bg-[#efe0bf] border border-[#7a4b25]/30 text-[9.5px] font-extrabold text-[#3d2614] cursor-pointer"
              >
                {pct}% {isEn ? 'Wallet' : 'กระเป๋า'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={handleDeposit}
              className="py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[11px] border border-emerald-900 cursor-pointer active:scale-95"
            >
              {isEn ? 'Deposit' : 'ฝากเงิน'}
            </button>
            <button
              type="button"
              onClick={handleWithdraw}
              className="py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-[11px] border border-amber-800 cursor-pointer active:scale-95"
            >
              {isEn ? 'Withdraw' : 'ถอนเงิน'}
            </button>
          </div>
          <div className="text-[9.5px] text-center font-bold text-[#7a5a38] tabular-nums">
            {isEn
              ? `Next economy rate cycle in ${formatCountdown(economy.nextUpdateMs - nowMs)}`
              : `รอบดอกเบี้ยถัดไปใน ${formatCountdown(economy.nextUpdateMs - nowMs)}`}
          </div>
        </div>
      ) : null}

      {/* ---------- LOANS TAB ---------- */}
      {tab === 'loans' ? (
        <div className="flex flex-col gap-2">
          <div className="rounded-2xl bg-[#fff8e7] border border-[#7a4b25]/50 p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between text-[10px] font-extrabold">
              <span className="flex items-center gap-1 text-[#3d2614]">
                <Building2 className="w-3.5 h-3.5 text-[#0f766e]" />
                {isEn ? 'Credit Cap: 100,000' : 'วงเงินสูงสุด 100,000 เหรียญ'}
              </span>
              <span className="text-emerald-700 tabular-nums">
                {isEn ? `Left ${availableCredit.toLocaleString()}` : `กู้ได้ ${availableCredit.toLocaleString()}`}
              </span>
            </div>

            <input
              type="range"
              min={500}
              max={Math.max(500, availableCredit)}
              step={500}
              disabled={availableCredit < 500}
              value={Math.min(Math.max(500, availableCredit), Math.max(500, Math.floor(Number(loanAmountStr) || 500)))}
              onChange={(e) => setLoanAmountStr(e.target.value)}
              className="w-full accent-[#0f766e]"
            />

            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                max={MAX_CREDIT_LIMIT_COINS}
                value={loanAmountStr}
                onChange={(e) => setLoanAmountStr(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-xl bg-white border border-[#7a4b25]/45 text-xs font-extrabold tabular-nums"
              />
              <button
                type="button"
                onClick={handleBorrow}
                className="px-3 py-1.5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-[11px] font-extrabold border border-[#064e3b] cursor-pointer active:scale-95 shrink-0"
              >
                {isEn ? 'Borrow' : 'กู้เลย'}
              </button>
            </div>
            <div className="text-[9.5px] font-bold text-[#6e4c2e]">
              {isEn
                ? `Interest rate ${economy.loanRatePct.toFixed(2)}% · Max cap strictly 100,000 Coins`
                : `อัตราดอกเบี้ย ${economy.loanRatePct.toFixed(2)}% · กู้ได้รวมไม่เกิน 100,000 เหรียญต่อผู้เล่น`}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            {account.loans.filter((l) => l.status !== 'paid').length === 0 ? (
              <div className="rounded-xl bg-[#fff8e7] border border-[#7a4b25]/35 p-3 text-center text-[10.5px] font-bold text-[#6e4c2e]">
                {isEn ? 'No active loans. Clean credit!' : 'ไม่มีหนี้ค้างชำระ เครดิตสะอาด!'}
              </div>
            ) : (
              account.loans
                .filter((l) => l.status !== 'paid')
                .map((loan) => {
                  const isOverdue = loan.status === 'overdue' || nowMs > loan.dueDate;
                  return (
                    <div
                      key={loan.id}
                      className={`rounded-xl p-2 border-2 flex flex-col gap-1.5 ${
                        isOverdue ? 'bg-rose-50 border-rose-500' : 'bg-[#fff8e7] border-[#7a4b25]/45'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10.5px] font-extrabold">
                        <span className="tabular-nums">
                          {isEn ? `Debt ${loan.remainingDebt.toLocaleString()}` : `คงเหลือ ${loan.remainingDebt.toLocaleString()}`}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-black ${
                            isOverdue ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {isOverdue ? (isEn ? 'OVERDUE' : 'เกินกำหนด') : isEn ? 'ACTIVE' : 'ปกติ'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[9.5px] font-semibold text-[#5a3b20] tabular-nums">
                        <span>
                          {isEn
                            ? `Principal ${loan.principal.toLocaleString()} · ${loan.interestRate}%`
                            : `เงินต้น ${loan.principal.toLocaleString()} · ดอก ${loan.interestRate}%`}
                        </span>
                        <span>
                          {isOverdue
                            ? isEn
                              ? 'Auto-deducting'
                              : 'กำลังหักอัตโนมัติ'
                            : formatCountdown(loan.dueDate - nowMs)}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleRepay(loan.id, Math.ceil(loan.remainingDebt * 0.5))}
                          className="py-1 rounded-lg bg-[#e8cfa3] border border-[#7a4b25]/40 text-[9.5px] font-extrabold cursor-pointer"
                        >
                          {isEn ? 'Pay 50%' : 'จ่าย 50%'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRepay(loan.id, loan.remainingDebt)}
                          className="py-1 rounded-lg bg-emerald-600 text-white border border-emerald-800 text-[9.5px] font-extrabold cursor-pointer"
                        >
                          {isEn ? 'Pay Full' : 'ปิดยอดทั้งหมด'}
                        </button>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>
      ) : null}

      {/* ---------- WIRE TRANSFER TAB ---------- */}
      {tab === 'transfer' ? (
        <div className="rounded-2xl bg-[#fff8e7] border border-[#7a4b25]/50 p-2.5 flex flex-col gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#7a5a38] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={transferSearch}
              onChange={(e) => setTransferSearch(e.target.value)}
              placeholder={isEn ? 'Search player username / ID...' : 'ค้นหาชื่อหรือ ID ผู้เล่น...'}
              className="w-full pl-8 pr-2.5 py-1.5 rounded-xl bg-white border border-[#7a4b25]/45 text-[11px] font-semibold"
            />
          </div>

          <div className="max-h-28 overflow-y-auto rounded-xl border border-[#7a4b25]/30 bg-white divide-y divide-slate-100">
            {otherPlayers.length === 0 ? (
              <div className="p-2.5 text-center text-[10px] font-bold text-slate-500">
                {isEn ? 'No other registered players found' : 'ไม่พบบัญชีผู้เล่นอื่น'}
              </div>
            ) : (
              otherPlayers.map((p) => {
                const selected = p.id === transferRecipientId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setTransferRecipientId(p.id)}
                    className={`w-full px-2.5 py-1.5 flex items-center justify-between text-left text-[10.5px] cursor-pointer ${
                      selected ? 'bg-emerald-100 text-emerald-900 font-black' : 'hover:bg-amber-50 font-bold text-slate-700'
                    }`}
                  >
                    <span className="truncate">
                      {p.displayName} <span className="text-[9px] opacity-70">@{p.username}</span>
                    </span>
                    <span className="text-[9.5px] shrink-0">LV.{p.level}</span>
                  </button>
                );
              })
            )}
          </div>

          <input
            type="number"
            min={1}
            value={transferAmountStr}
            onChange={(e) => setTransferAmountStr(e.target.value)}
            placeholder={isEn ? 'Coins amount' : 'จำนวนเหรียญ'}
            className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-[#7a4b25]/45 text-xs font-extrabold tabular-nums"
          />
          <input
            type="text"
            value={transferMemo}
            onChange={(e) => setTransferMemo(e.target.value)}
            placeholder={isEn ? 'Memo (optional)' : 'บันทึกช่วยจำ (ไม่บังคับ)'}
            className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-[#7a4b25]/45 text-[11px] font-semibold"
          />

          <div className="flex items-center justify-between text-[10px] font-bold text-[#5a3b20] tabular-nums">
            <span>
              {isEn ? `Fee (${economy.transferFeePct.toFixed(1)}%)` : `ค่าธรรมเนียม (${economy.transferFeePct.toFixed(1)}%)`}: {transferFee.toLocaleString()}
            </span>
            <span className="font-black text-[#0f766e]">
              {isEn ? 'Total' : 'รวมหัก'}: {transferTotal.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={handleTransfer}
            className="w-full py-2 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-[11px] font-extrabold border border-[#064e3b] flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isEn ? 'Send Wire Transfer' : 'ยืนยันการโอนเงิน'}</span>
          </button>
        </div>
      ) : null}

      {/* ---------- STATEMENT TAB ---------- */}
      {tab === 'statement' ? (
        <div className="flex flex-col gap-1.5">
          {account.statements.length === 0 ? (
            <div className="rounded-xl bg-[#fff8e7] border border-[#7a4b25]/35 p-4 text-center text-[10.5px] font-bold text-[#6e4c2e]">
              {isEn ? 'No bank transactions yet.' : 'ยังไม่มีประวัติธุรกรรม'}
            </div>
          ) : (
            account.statements.map((tx) => {
              const isCredit = tx.amount >= 0;
              return (
                <div
                  key={tx.id}
                  className="rounded-xl bg-[#fff8e7] border border-[#7a4b25]/35 px-2.5 py-2 flex items-start justify-between gap-2"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                        isCredit ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {isCredit ? (
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-extrabold text-[#2f1e12] leading-snug break-words">
                        {tx.memo}
                      </div>
                      <div className="text-[9px] text-[#7a5a38] font-semibold">
                        {tx.counterparty ? `${tx.counterparty} · ` : ''}
                        {formatShortTime(tx.timestamp, isEn)}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`text-[10.5px] font-black tabular-nums shrink-0 ${
                      isCredit ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {isCredit ? '+' : ''}
                    {tx.amount.toLocaleString()} {tx.currency === 'diamonds' ? '💎' : '🪙'}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}
