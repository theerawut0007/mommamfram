import React, { useEffect, useState } from 'react';
import {
  Crown,
  Gift,
  PackageMinus,
  Paintbrush,
  Save,
  Sparkles,
} from 'lucide-react';
import {
  editNpcUncleMommamStats,
  grantNpcUncleMommamRewards,
  loadNpcUncleMommamData,
  revokeNpcUncleMommam,
} from '../../game/npcFriend';
import { PlaceableKind, SaveState } from '../../game/types';
import { MOMMANDAY_KINDS } from '../../shared/mommandaySet';
import { AdminClawbackPanel, ClawbackRequest } from './AdminClawbackPanel';
import { AdminLang } from './adminI18n';

export const AdminNpcCard: React.FC<{
  lang: AdminLang;
  npcState: SaveState;
  onNpcStateChange: (next: SaveState) => void;
  onEditFarm: () => void;
  onOpenSpawnerForNpc: () => void;
  onLocalAudit?: (action: string, target: string, detail: string) => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}> = ({
  lang,
  npcState,
  onNpcStateChange,
  onEditFarm,
  onOpenSpawnerForNpc,
  onLocalAudit,
  onToast,
}) => {
  const en = lang === 'en';
  const [draft, setDraft] = useState({
    level: npcState.level,
    exp: Math.round(npcState.exp || 0),
    coins: Math.round(npcState.coins || 0),
    diamonds: Math.round(npcState.diamonds || 0),
    barnCapacity: npcState.barnCapacity || 500,
    siloCapacity: npcState.siloCapacity || 500,
  });
  const [clawbackOpen, setClawbackOpen] = useState(false);

  useEffect(() => {
    setDraft({
      level: npcState.level,
      exp: Math.round(npcState.exp || 0),
      coins: Math.round(npcState.coins || 0),
      diamonds: Math.round(npcState.diamonds || 0),
      barnCapacity: npcState.barnCapacity || 500,
      siloCapacity: npcState.siloCapacity || 500,
    });
  }, [npcState.level, npcState.exp, npcState.coins, npcState.diamonds, npcState.barnCapacity, npcState.siloCapacity]);

  const storedDecorCount = Object.values(npcState.storedDecor || {}).reduce(
    (acc, n) => acc + (Number(n) || 0),
    0
  );
  const mommandayOwned = MOMMANDAY_KINDS.filter(
    (k) =>
      (npcState.storedDecor?.[k] || 0) > 0 ||
      (npcState.items || []).some((it) => it.kind === k)
  ).length;

  const handleSaveStats = () => {
    const next = editNpcUncleMommamStats(draft);
    onNpcStateChange(next);
    onLocalAudit?.('npc.edit_stats', 'lung_mommaem', JSON.stringify(draft));
    onToast(
      en ? 'Updated Uncle Mommam stats' : 'บันทึกข้อมูลลุงมอมแมมเรียบร้อยแล้ว',
      'ok'
    );
  };

  const handleQuickGrant = (patch: { coins?: number; diamonds?: number; levelDelta?: number; exp?: number }, label: string) => {
    const cur = loadNpcUncleMommamData();
    const next = editNpcUncleMommamStats({
      coins: cur.coins + (patch.coins || 0),
      diamonds: cur.diamonds + (patch.diamonds || 0),
      exp: cur.exp + (patch.exp || 0),
      level: Math.min(500, cur.level + (patch.levelDelta || 0)),
    });
    onNpcStateChange(next);
    onLocalAudit?.('npc.quick_grant', 'lung_mommaem', label);
    onToast(label, 'gold');
  };

  const handleGrantMommandaySet = () => {
    const placeables: Partial<Record<PlaceableKind, number>> = {};
    for (const k of MOMMANDAY_KINDS) {
      placeables[k] = 1;
    }
    const res = grantNpcUncleMommamRewards({ placeables });
    onNpcStateChange(res.state);
    onLocalAudit?.('npc.grant_mommanday', 'lung_mommaem', 'Granted full MOMMANDAY golden stone letter set (9)');
    onToast(
      en
        ? 'Granted all 9 golden MOMMANDAY letters to Uncle Mommam!'
        : 'มอบชุดรูปปั้นหินทองคำ MOMMANDAY ครบทั้ง 9 ตัวให้ลุงมอมแมมแล้ว!',
      'gold'
    );
  };

  const handleRevoke = async (req: ClawbackRequest, summaryLabel: string) => {
    const res = revokeNpcUncleMommam({
      coins: req.coins,
      diamonds: req.diamonds,
      lures: req.lures,
      vouchers: req.vouchers,
      bucket: req.bucket,
      itemId: req.itemId,
      qty: req.qty,
      removeAll: req.removeAll,
    });
    onNpcStateChange(res.state);
    onLocalAudit?.('npc.revoke', 'lung_mommaem', `${summaryLabel} (${res.summary})`);
    onToast(summaryLabel, 'warn');
  };

  return (
    <section
      data-testid="admin-npc-uncle-card"
      className="bg-amber-50/70 border-2 border-amber-300 rounded-xl p-4 space-y-3 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-600 text-white text-[11px] font-bold tracking-wide">
              <Crown className="w-3 h-3" />
              {en ? '[Main NPC]' : '[NPC หลัก]'}
            </span>
            <h3 className="text-base font-bold text-slate-900">
              {en ? 'Uncle Mommam (ลุงมอมแมม)' : 'ลุงมอมแมม (Uncle Mommam)'}
            </h3>
            <span className="text-xs font-mono text-amber-800">@lung_mommaem · SV-LUNG</span>
          </div>
          <p className="text-xs text-slate-700 tabular-nums">
            LV.{npcState.level} · EXP {Math.round(npcState.exp || 0).toLocaleString()} ·{' '}
            {Math.round(npcState.coins || 0).toLocaleString()} {en ? 'coins' : 'เหรียญ'} ·{' '}
            {Math.round(npcState.diamonds || 0).toLocaleString()} {en ? 'diamonds' : 'เพชร'} ·{' '}
            {(npcState.items || []).length} {en ? 'placed' : 'สิ่งของในสวน'} ·{' '}
            {storedDecorCount} {en ? 'stored decor' : 'ของแต่งในคลัง'} ·{' '}
            MOMMANDAY {mommandayOwned}/9
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="btn-edit-uncle-farm"
            onClick={onEditFarm}
            className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
          >
            <Paintbrush className="w-4 h-4" />
            {en ? 'Edit Uncle Mommam Farm' : 'แต่งสวนลุงมอมแมม (Edit Farm)'}
          </button>
          <button
            type="button"
            data-testid="btn-spawn-for-uncle"
            onClick={onOpenSpawnerForNpc}
            className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Gift className="w-3.5 h-3.5" />
            {en ? 'Grant Items' : 'เสกไอเทมให้ลุง'}
          </button>
          <button
            type="button"
            onClick={() => setClawbackOpen((v) => !v)}
            className="px-3 py-2 rounded-lg border border-amber-400 bg-white hover:bg-amber-100 text-amber-900 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <PackageMinus className="w-3.5 h-3.5" />
            {en ? 'Revoke' : 'ดึงของคืน'}
          </button>
        </div>
      </div>

      {/* Quick stat editor */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
        {(
          [
            ['level', en ? 'Level' : 'เลเวล'],
            ['exp', 'EXP'],
            ['coins', en ? 'Coins' : 'เหรียญ'],
            ['diamonds', en ? 'Diamonds' : 'เพชร'],
            ['barnCapacity', en ? 'Barn' : 'โรงนา'],
            ['siloCapacity', en ? 'Silo' : 'ยุ้งฉาง'],
          ] as const
        ).map(([field, label]) => (
          <label key={field} className="block">
            <span className="block text-[10px] font-semibold text-slate-600 mb-0.5">{label}</span>
            <input
              type="number"
              min={field === 'level' ? 1 : 0}
              value={draft[field]}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  [field]: Math.max(field === 'level' ? 1 : 0, Math.floor(Number(e.target.value) || 0)),
                }))
              }
              className="w-full px-2 py-1.5 rounded-md border border-amber-300 bg-white text-xs font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
            />
          </label>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              handleQuickGrant(
                { coins: 50_000 },
                en ? '+50,000 coins to Uncle Mommam' : 'เพิ่ม 50,000 เหรียญให้ลุงมอมแมม'
              )
            }
            className="px-2.5 py-1 rounded-md border border-amber-300 bg-white hover:bg-amber-100 text-[11px] font-semibold text-amber-900 cursor-pointer"
          >
            +50,000 {en ? 'Coins' : 'เหรียญ'}
          </button>
          <button
            type="button"
            onClick={() =>
              handleQuickGrant(
                { diamonds: 500 },
                en ? '+500 diamonds to Uncle Mommam' : 'เพิ่ม 500 เพชรให้ลุงมอมแมม'
              )
            }
            className="px-2.5 py-1 rounded-md border border-sky-300 bg-white hover:bg-sky-50 text-[11px] font-semibold text-sky-900 cursor-pointer"
          >
            +500 {en ? 'Diamonds' : 'เพชร'}
          </button>
          <button
            type="button"
            onClick={() =>
              handleQuickGrant(
                { levelDelta: 10 },
                en ? '+10 Levels to Uncle Mommam' : 'เพิ่มเลเวลลุงมอมแมม +10'
              )
            }
            className="px-2.5 py-1 rounded-md border border-emerald-300 bg-white hover:bg-emerald-50 text-[11px] font-semibold text-emerald-900 cursor-pointer"
          >
            +10 LV
          </button>
          <button
            type="button"
            data-testid="btn-grant-mommanday-uncle"
            onClick={handleGrantMommandaySet}
            className="px-2.5 py-1 rounded-md border border-amber-500 bg-amber-100 hover:bg-amber-200 text-[11px] font-bold text-amber-950 flex items-center gap-1 cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            {en ? 'Grant MOMMANDAY (9)' : 'มอบชุด MOMMANDAY (9 ตัว)'}
          </button>
        </div>
        <button
          type="button"
          onClick={handleSaveStats}
          className="px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          {en ? 'Save NPC Stats' : 'บันทึกค่า NPC'}
        </button>
      </div>

      {clawbackOpen ? (
        <AdminClawbackPanel
          lang={lang}
          targetLabel={en ? 'Uncle Mommam (npcUncleMommamData)' : 'ลุงมอมแมม (npcUncleMommamData)'}
          snapshot={{
            coins: npcState.coins,
            pendingCoins: 0,
            diamonds: npcState.diamonds,
            lures: npcState.lures || 0,
            vouchers: npcState.vouchers || 0,
            inventory: { ...(npcState.inventory || {}) } as Record<string, number>,
            materials: { ...(npcState.materials || {}) } as Record<string, number>,
            ores: { ...(npcState.ores || {}) } as Record<string, number>,
            fertilizers: { ...(npcState.fertilizers || {}) } as Record<string, number>,
            storedDecor: { ...(npcState.storedDecor || {}) } as Record<string, number>,
          }}
          busy={false}
          onRevoke={handleRevoke}
        />
      ) : null}
    </section>
  );
};
