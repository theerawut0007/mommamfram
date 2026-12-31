import React, { useMemo, useState } from 'react';
import { Minus, Search, Trash2 } from 'lucide-react';
import { FERTILIZERS, MATERIALS, PLACEABLES, PRODUCTS } from '../../game/data';
import type { AdminInventorySnapshot } from '../../game/api';
import type { AdminLang } from './adminI18n';

export type ClawbackBucket =
  | 'inventory'
  | 'materials'
  | 'ores'
  | 'fertilizers'
  | 'storedDecor';

export interface ClawbackRequest {
  coins?: number;
  diamonds?: number;
  lures?: number;
  vouchers?: number;
  bucket?: ClawbackBucket;
  itemId?: string;
  qty?: number;
  removeAll?: boolean;
}

const ORE_NAMES: Record<string, { th: string; en: string }> = {
  coal: { th: 'ถ่านหิน', en: 'Coal' },
  iron: { th: 'แร่เหล็ก', en: 'Iron Ore' },
  silver: { th: 'แร่เงิน', en: 'Silver Ore' },
  gold: { th: 'แร่ทอง', en: 'Gold Ore' },
  platinum: { th: 'แร่แพลทินัม', en: 'Platinum Ore' },
};

const BUCKET_META: Record<
  ClawbackBucket,
  { th: string; en: string; badge: string }
> = {
  inventory: {
    th: 'ผลผลิต/พืช',
    en: 'Product/Crop',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  materials: {
    th: 'วัสดุ/อุปกรณ์',
    en: 'Material/Tool',
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  ores: {
    th: 'แร่',
    en: 'Ore',
    badge: 'bg-slate-100 text-slate-700 border-slate-300',
  },
  fertilizers: {
    th: 'ปุ๋ย',
    en: 'Fertilizer',
    badge: 'bg-lime-50 text-lime-700 border-lime-200',
  },
  storedDecor: {
    th: 'ของแต่ง/อาคาร',
    en: 'Decor/Item',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
  },
};

function resolveItemLabel(bucket: ClawbackBucket, id: string, en: boolean): string {
  try {
    if (bucket === 'inventory' && id in PRODUCTS) {
      const def = PRODUCTS[id as keyof typeof PRODUCTS];
      return def.name;
    }
    if (bucket === 'materials' && id in MATERIALS) {
      const def = MATERIALS[id as keyof typeof MATERIALS];
      return en ? def.nameEn || def.name : def.name;
    }
    if (bucket === 'fertilizers' && id in FERTILIZERS) {
      const def = FERTILIZERS[id as keyof typeof FERTILIZERS];
      return def.name;
    }
    if (bucket === 'storedDecor' && id in PLACEABLES) {
      const def = PLACEABLES[id as keyof typeof PLACEABLES];
      return def.name;
    }
    if (bucket === 'ores' && id in ORE_NAMES) {
      return en ? ORE_NAMES[id].en : ORE_NAMES[id].th;
    }
  } catch {
    // fallback to raw ID
  }
  return id;
}

export const AdminClawbackPanel: React.FC<{
  lang: AdminLang;
  targetLabel: string;
  snapshot: AdminInventorySnapshot;
  busy?: boolean;
  onRevoke: (req: ClawbackRequest, summaryLabel: string) => Promise<void>;
}> = ({ lang, targetLabel, snapshot, busy = false, onRevoke }) => {
  const en = lang === 'en';
  const [coinsInput, setCoinsInput] = useState('0');
  const [diamondsInput, setDiamondsInput] = useState('0');
  const [search, setSearch] = useState('');
  const [qtyDraft, setQtyDraft] = useState<Record<string, string>>({});

  const rows = useMemo(() => {
    const out: Array<{
      key: string;
      bucket: ClawbackBucket;
      id: string;
      label: string;
      qty: number;
    }> = [];
    const buckets: ClawbackBucket[] = [
      'inventory',
      'materials',
      'ores',
      'fertilizers',
      'storedDecor',
    ];
    for (const bucket of buckets) {
      const mapObj = snapshot[bucket] || {};
      for (const [id, rawQty] of Object.entries(mapObj)) {
        const qty = Math.max(0, Math.floor(Number(rawQty) || 0));
        if (qty <= 0) continue;
        out.push({
          key: `${bucket}:${id}`,
          bucket,
          id,
          label: resolveItemLabel(bucket, id, en),
          qty,
        });
      }
    }
    const q = search.trim().toLowerCase();
    return out
      .filter((r) => !q || r.label.toLowerCase().includes(q) || r.id.toLowerCase().includes(q))
      .sort((a, b) => a.bucket.localeCompare(b.bucket) || b.qty - a.qty);
  }, [snapshot, search, en]);

  const parsedCoins = Math.max(0, Math.floor(Number(coinsInput) || 0));
  const parsedDiamonds = Math.max(0, Math.floor(Number(diamondsInput) || 0));

  return (
    <div
      data-testid="admin-clawback-panel"
      className="rounded-lg border border-orange-200 bg-orange-50/50 p-3.5 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-orange-950">
            {en
              ? `Revoke / Clawback — ${targetLabel}`
              : `ดึงไอเทมและสกุลเงินคืน (Clawback) — ${targetLabel}`}
          </h4>
          <p className="text-[11px] text-orange-800/80 tabular-nums">
            {en ? 'Balances clamp safely at 0.' : 'ยอดคงเหลือจะไม่ติดลบ (ต่ำสุดที่ 0)'} ·{' '}
            {Math.round(snapshot.coins || 0).toLocaleString()} {en ? 'Coins' : 'เหรียญ'} ·{' '}
            {Math.round(snapshot.diamonds || 0).toLocaleString()} {en ? 'Diamonds' : 'เพชร'} ·{' '}
            {Math.round(snapshot.lures || 0)} {en ? 'Lures' : 'เหยื่อตกปลา'} ·{' '}
            {Math.round(snapshot.vouchers || 0)} {en ? 'Vouchers' : 'คูปอง'}
          </p>
        </div>
      </div>

      {/* Currency Clawback */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-white border border-orange-200/80 rounded-lg p-3">
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-slate-700 block">
            {en ? 'Deduct Coins' : 'หักเหรียญ (Coins)'}
          </label>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              data-testid="clawback-coins-input"
              value={coinsInput}
              onChange={(e) => setCoinsInput(e.target.value)}
              className="flex-1 min-w-0 px-2 py-1 rounded border border-slate-300 text-xs font-mono tabular-nums"
            />
            <button
              type="button"
              disabled={busy || parsedCoins <= 0}
              data-testid="clawback-coins-btn"
              onClick={async () => {
                await onRevoke(
                  { coins: parsedCoins },
                  en
                    ? `Deducted ${parsedCoins} coins from ${targetLabel}`
                    : `หักเหรียญ ${parsedCoins.toLocaleString()} จาก ${targetLabel}`
                );
                setCoinsInput('0');
              }}
              className="px-2.5 py-1 rounded bg-orange-600 hover:bg-orange-700 text-white text-xs font-medium cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              {en ? 'Deduct' : 'หักออก'}
            </button>
          </div>
          <div className="flex gap-1">
            {[100, 1000, 10000].map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={busy}
                onClick={() =>
                  onRevoke(
                    { coins: amt },
                    en
                      ? `Deducted ${amt} coins from ${targetLabel}`
                      : `หักเหรียญ ${amt.toLocaleString()} จาก ${targetLabel}`
                  )
                }
                className="px-1.5 py-0.5 rounded bg-orange-100 hover:bg-orange-200 text-orange-900 text-[10px] font-semibold cursor-pointer tabular-nums"
              >
                -{amt.toLocaleString()}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-slate-700 block">
            {en ? 'Deduct Diamonds' : 'หักเพชร (Diamonds)'}
          </label>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              data-testid="clawback-diamonds-input"
              value={diamondsInput}
              onChange={(e) => setDiamondsInput(e.target.value)}
              className="flex-1 min-w-0 px-2 py-1 rounded border border-slate-300 text-xs font-mono tabular-nums"
            />
            <button
              type="button"
              disabled={busy || parsedDiamonds <= 0}
              data-testid="clawback-diamonds-btn"
              onClick={async () => {
                await onRevoke(
                  { diamonds: parsedDiamonds },
                  en
                    ? `Deducted ${parsedDiamonds} diamonds from ${targetLabel}`
                    : `หักเพชร ${parsedDiamonds.toLocaleString()} จาก ${targetLabel}`
                );
                setDiamondsInput('0');
              }}
              className="px-2.5 py-1 rounded bg-orange-600 hover:bg-orange-700 text-white text-xs font-medium cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              {en ? 'Deduct' : 'หักออก'}
            </button>
          </div>
          <div className="flex gap-1">
            {[5, 25, 100].map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={busy}
                onClick={() =>
                  onRevoke(
                    { diamonds: amt },
                    en
                      ? `Deducted ${amt} diamonds from ${targetLabel}`
                      : `หักเพชร ${amt} จาก ${targetLabel}`
                  )
                }
                className="px-1.5 py-0.5 rounded bg-orange-100 hover:bg-orange-200 text-orange-900 text-[10px] font-semibold cursor-pointer tabular-nums"
              >
                -{amt}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Inventory & Equipment Clawback */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-semibold text-slate-800">
            {en
              ? `Current Inventory (${rows.length} stacks)`
              : `รายการไอเทมในคลัง (${rows.length} ชนิด)`}
          </div>
          <div className="relative min-w-[160px]">
            <Search className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={en ? 'Filter items...' : 'ค้นหาไอเทม...'}
              className="w-full pl-7 pr-2.5 py-1 rounded border border-slate-300 bg-white text-[11px]"
            />
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="bg-white border border-dashed border-orange-200 rounded-lg p-4 text-center text-xs text-slate-500">
            {en ? 'Inventory is currently empty.' : 'ไม่มีไอเทมในคลังนี้'}
          </div>
        ) : (
          <div className="bg-white border border-orange-200/80 rounded-lg divide-y divide-slate-100 max-h-60 overflow-y-auto">
            {rows.map((row) => {
              const meta = BUCKET_META[row.bucket];
              const customQty = Math.max(1, Math.floor(Number(qtyDraft[row.key] || '1') || 1));
              return (
                <div
                  key={row.key}
                  className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-orange-50/40"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-medium whitespace-nowrap ${meta.badge}`}
                    >
                      {en ? meta.en : meta.th}
                    </span>
                    <span className="font-medium text-slate-900 truncate">{row.label}</span>
                    <span className="font-mono text-[11px] font-bold text-slate-700 tabular-nums">
                      x{row.qty}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        onRevoke(
                          { bucket: row.bucket, itemId: row.id, qty: 1 },
                          en
                            ? `Removed 1 ${row.label} from ${targetLabel}`
                            : `ดึง ${row.label} คืน 1 ชิ้น จาก ${targetLabel}`
                        )
                      }
                      className="px-2 py-0.5 rounded border border-orange-300 bg-white hover:bg-orange-100 text-orange-800 text-[11px] font-medium inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <Minus className="w-2.5 h-2.5" />1
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={row.qty}
                      value={qtyDraft[row.key] ?? '1'}
                      onChange={(e) =>
                        setQtyDraft((prev) => ({ ...prev, [row.key]: e.target.value }))
                      }
                      className="w-12 px-1 py-0.5 rounded border border-slate-300 text-[11px] font-mono text-center tabular-nums"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        onRevoke(
                          { bucket: row.bucket, itemId: row.id, qty: customQty },
                          en
                            ? `Removed ${customQty} ${row.label} from ${targetLabel}`
                            : `ดึง ${row.label} คืน ${customQty} ชิ้น จาก ${targetLabel}`
                        )
                      }
                      className="px-2 py-0.5 rounded bg-orange-600 hover:bg-orange-700 text-white text-[11px] font-medium cursor-pointer"
                    >
                      {en ? 'Remove' : 'ดึงคืน'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        onRevoke(
                          { bucket: row.bucket, itemId: row.id, removeAll: true },
                          en
                            ? `Removed all ${row.label} from ${targetLabel}`
                            : `ลบ ${row.label} ทั้งหมดจาก ${targetLabel}`
                        )
                      }
                      className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                      {en ? 'Remove All' : 'ลบทั้งหมด'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
