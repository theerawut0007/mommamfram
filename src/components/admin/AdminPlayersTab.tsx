import React, { useEffect, useState } from 'react';
import {
  Ban,
  Eye,
  KeyRound,
  PackageMinus,
  RotateCcw,
  Save,
  Search,
  Shield,
  Trash2,
  UserCheck,
  UserX,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AdminInventorySnapshot,
  AdminUserRow,
  fetchAdminUserInventory,
  performAdminUserAction,
} from '../../game/api';
import { SaveState } from '../../game/types';
import {
  BanDurationKey,
  formatBanRemaining,
  isBanActive,
} from '../../shared/adminAuth';
import { NPC_LUNG_ID } from '../../game/npcFriend';
import { AdminClawbackPanel, ClawbackRequest } from './AdminClawbackPanel';
import { AdminNpcCard } from './AdminNpcCard';
import { AdminLang, adminCopy } from './adminI18n';

interface PlayerEditDraft {
  level: number;
  exp: number;
  coins: number;
  diamonds: number;
  barnCapacity: number;
  siloCapacity: number;
}

const BAN_PRESETS_TH = ['ส่งสแปมในแชท', 'ใช้โปรแกรมช่วยเล่น / โกงเกม', 'ใช้ถ้อยคำไม่เหมาะสม', 'ละเมิดกติกาชุมชน'];
const BAN_PRESETS_EN = ['Chat spam', 'Cheating / exploiting', 'Harassment / abuse', 'Community rule violation'];

const BAN_DURATIONS: Array<{ key: BanDurationKey; th: string; en: string }> = [
  { key: '1h', th: '1 ชั่วโมง', en: '1 Hour' },
  { key: '24h', th: '24 ชั่วโมง', en: '24 Hours' },
  { key: '7d', th: '7 วัน', en: '7 Days' },
  { key: 'permanent', th: 'ถาวร', en: 'Permanent' },
];

export const AdminPlayersTab: React.FC<{
  lang: AdminLang;
  farmState?: SaveState;
  npcState?: SaveState;
  onNpcStateChange?: (next: SaveState) => void;
  onEditNpcFarm?: () => void;
  onOpenSpawnerForNpc?: () => void;
  serverUnlocked: boolean;
  serverUsers: AdminUserRow[];
  currentServerUserId?: string;
  busy: boolean;
  onEditActiveStats: (patch: Partial<PlayerEditDraft>) => void;
  onRevokeActive?: (req: ClawbackRequest, summaryLabel: string) => Promise<void>;
  onResetActiveFarm: () => void;
  onServerUserAction: (userId: string, payload: Record<string, unknown>, label: string) => Promise<void>;
  onDeleteServerUser?: (userId: string, username: string) => Promise<void>;
  onServerDataChanged?: () => Promise<void>;
  onLocalAudit?: (action: string, target: string, detail: string) => void;
  onInspectServerFarm: (userId: string, displayName: string) => Promise<void>;
  onOpenServerUnlock: () => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}> = ({
  lang,
  farmState,
  npcState,
  onNpcStateChange,
  onEditNpcFarm,
  onOpenSpawnerForNpc,
  serverUnlocked,
  serverUsers,
  currentServerUserId,
  busy,
  onEditActiveStats,
  onRevokeActive,
  onResetActiveFarm,
  onServerUserAction,
  onDeleteServerUser,
  onServerDataChanged,
  onLocalAudit,
  onInspectServerFarm,
  onOpenServerUnlock,
  onToast,
}) => {
  const t = adminCopy(lang);
  const en = lang === 'en';
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'banned'>('all');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeDraft, setActiveDraft] = useState<PlayerEditDraft>({
    level: farmState?.level ?? 1,
    exp: Math.round(farmState?.exp ?? 0),
    coins: Math.round(farmState?.coins ?? 0),
    diamonds: Math.round(farmState?.diamonds ?? 0),
    barnCapacity: farmState?.barnCapacity ?? 80,
    siloCapacity: farmState?.siloCapacity ?? 50,
  });
  const [activeClawbackOpen, setActiveClawbackOpen] = useState(false);
  const [confirmActiveWipe, setConfirmActiveWipe] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userDraft, setUserDraft] = useState<PlayerEditDraft>({
    level: 1,
    exp: 0,
    coins: 0,
    diamonds: 0,
    barnCapacity: 80,
    siloCapacity: 50,
  });
  const [pinDraftMap, setPinDraftMap] = useState<Record<string, string>>({});
  const [confirmWipeId, setConfirmWipeId] = useState<string | null>(null);

  // Ban modal state
  const [banTarget, setBanTarget] = useState<AdminUserRow | null>(null);
  const [banReason, setBanReason] = useState('');
  const [banDuration, setBanDuration] = useState<BanDurationKey>('24h');

  // Delete account modal state
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  // Server inventory clawback state
  const [clawbackUserId, setClawbackUserId] = useState<string | null>(null);
  const [clawbackSnapshot, setClawbackSnapshot] = useState<AdminInventorySnapshot | null>(null);
  const [clawbackLoading, setClawbackLoading] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!farmState) return;
    setActiveDraft({
      level: farmState.level ?? 1,
      exp: Math.round(farmState.exp ?? 0),
      coins: Math.round(farmState.coins ?? 0),
      diamonds: Math.round(farmState.diamonds ?? 0),
      barnCapacity: farmState.barnCapacity ?? 80,
      siloCapacity: farmState.siloCapacity ?? 50,
    });
  }, [
    farmState?.level,
    farmState?.exp,
    farmState?.coins,
    farmState?.diamonds,
    farmState?.barnCapacity,
    farmState?.siloCapacity,
  ]);

  const safeUsers = Array.isArray(serverUsers) ? serverUsers.filter(Boolean) : [];
  const filteredUsers = safeUsers.filter((u) => {
    const bannedNow = isBanActive(Boolean(u.isBanned ?? u.banned), u.banExpiresAt, nowMs);
    if (statusFilter === 'online' && !u.online) return false;
    if (statusFilter === 'banned' && !bannedNow) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(u.username || '').toLowerCase().includes(q) ||
      String(u.displayName || '').toLowerCase().includes(q) ||
      String(u.farmName || '').toLowerCase().includes(q) ||
      String(u.friendCode || '').toLowerCase().includes(q)
    );
  });

  const startEditUser = (u: AdminUserRow) => {
    if (editingUserId === u.id) {
      setEditingUserId(null);
      return;
    }
    setClawbackUserId(null);
    setEditingUserId(u.id);
    setUserDraft({
      level: Number(u.level) || 1,
      exp: Math.round(Number(u.exp) || 0),
      coins: Math.round(Number(u.coins) || 0),
      diamonds: Math.round(Number(u.diamonds) || 0),
      barnCapacity: Number(u.barnCapacity) || 80,
      siloCapacity: Number(u.siloCapacity) || 50,
    });
  };

  const toggleServerClawback = async (u: AdminUserRow) => {
    if (clawbackUserId === u.id) {
      setClawbackUserId(null);
      setClawbackSnapshot(null);
      return;
    }
    setEditingUserId(null);
    setClawbackUserId(u.id);
    setClawbackSnapshot(null);
    setClawbackLoading(true);
    try {
      const res = await fetchAdminUserInventory(u.id);
      if (res.ok) {
        setClawbackSnapshot(res.data);
      } else {
        onToast(res.error, 'warn');
        setClawbackUserId(null);
      }
    } catch {
      onToast(en ? 'Failed to load player inventory' : 'โหลดคลังไอเทมผู้เล่นไม่สำเร็จ', 'warn');
      setClawbackUserId(null);
    } finally {
      setClawbackLoading(false);
    }
  };

  const handleServerRevoke = async (u: AdminUserRow, req: ClawbackRequest, summaryLabel: string) => {
    try {
      const res = await performAdminUserAction(u.id, { action: 'revoke', ...req });
      if (res.ok) {
        if (res.data.inventorySnapshot) {
          setClawbackSnapshot(res.data.inventorySnapshot);
        }
        onLocalAudit?.('user.revoke', u.username, (res.data.revoked || [summaryLabel]).join(', '));
        onToast(summaryLabel, 'gold');
        await onServerDataChanged?.();
      } else {
        onToast(res.error, 'warn');
      }
    } catch {
      onToast(en ? 'Revoke request failed' : 'ดึงของคืนไม่สำเร็จ', 'warn');
    }
  };

  const activeInventorySnapshot: AdminInventorySnapshot = {
    coins: Math.max(0, Math.round(farmState?.coins ?? 0)),
    pendingCoins: 0,
    diamonds: Math.max(0, Math.round(farmState?.diamonds ?? 0)),
    lures: Math.max(0, Math.round(farmState?.lures ?? 0)),
    vouchers: Math.max(0, Math.round(farmState?.vouchers ?? 0)),
    inventory: (farmState?.inventory || {}) as Record<string, number>,
    materials: (farmState?.materials || {}) as Record<string, number>,
    ores: (farmState?.ores || {}) as Record<string, number>,
    fertilizers: (farmState?.fertilizers || {}) as Record<string, number>,
    storedDecor: (farmState?.storedDecor || {}) as Record<string, number>,
  };

  const openBanModal = (u: AdminUserRow) => {
    setBanTarget(u);
    setBanReason('');
    setBanDuration('24h');
  };

  const confirmBanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!banTarget) return;
    const reason =
      banReason.trim() || (en ? 'Violation of community rules' : 'ละเมิดกติกาชุมชน');
    const target = banTarget;
    setBanTarget(null);
    await onServerUserAction(
      target.id,
      { action: 'ban', reason, duration: banDuration },
      en ? `Banned @${target.username}` : `ระงับบัญชี @${target.username}`
    );
  };

  return (
    <div className="space-y-6">
      {/* Pinned main NPC card: Uncle Mommam */}
      {npcState && onNpcStateChange && onEditNpcFarm && onOpenSpawnerForNpc ? (
        <AdminNpcCard
          lang={lang}
          npcState={npcState}
          onNpcStateChange={onNpcStateChange}
          onEditFarm={onEditNpcFarm}
          onOpenSpawnerForNpc={onOpenSpawnerForNpc}
          onLocalAudit={onLocalAudit}
          onToast={onToast}
        />
      ) : null}

      {/* Active local session direct editor */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">{t.activeFarmTitle}</h3>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              LV.{farmState?.level ?? 1} · {Math.round(farmState?.coins ?? 0).toLocaleString()} {t.coins} ·{' '}
              {farmState?.diamonds ?? 0} {t.diamonds} · {farmState?.items?.length ?? 0}{' '}
              {en ? 'objects placed' : 'สิ่งของในฟาร์ม'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onRevokeActive ? (
              <button
                type="button"
                data-testid="gm-active-clawback-toggle"
                onClick={() => setActiveClawbackOpen((o) => !o)}
                className={`px-3 py-1.5 rounded-md border text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  activeClawbackOpen
                    ? 'bg-orange-600 text-white border-orange-600'
                    : 'border-orange-200 text-orange-800 bg-orange-50 hover:bg-orange-100'
                }`}
              >
                <PackageMinus className="w-3.5 h-3.5" />
                {en ? 'Revoke / Clawback' : 'ดึงของคืน'}
              </button>
            ) : null}
            {confirmActiveWipe ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onResetActiveFarm();
                    setConfirmActiveWipe(false);
                    onToast(en ? 'Active farm wiped to Level 1' : 'รีเซ็ตฟาร์มเป็น LV.1 แล้ว', 'warn');
                  }}
                  className="px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  {t.confirmWipe}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmActiveWipe(false)}
                  className="px-2.5 py-1.5 rounded-md border border-slate-300 text-slate-700 text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  {t.cancel}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmActiveWipe(true)}
                className="px-3 py-1.5 rounded-md border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.wipeFarm}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {(
            [
              { key: 'level', label: t.level, min: 1, max: 500 },
              { key: 'exp', label: t.exp, min: 0, max: 100000000 },
              { key: 'coins', label: t.coins, min: 0, max: 1000000000 },
              { key: 'diamonds', label: t.diamonds, min: 0, max: 10000000 },
              { key: 'barnCapacity', label: t.barnCap, min: 25, max: 10000 },
              { key: 'siloCapacity', label: t.siloCap, min: 25, max: 10000 },
            ] as const
          ).map((field) => (
            <label key={field.key} className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">{field.label}</span>
              <input
                type="number"
                data-testid={`gm-active-${field.key}`}
                min={field.min}
                max={field.max}
                value={activeDraft[field.key]}
                onChange={(e) =>
                  setActiveDraft((prev) => ({
                    ...prev,
                    [field.key]: Math.max(field.min, Number(e.target.value) || 0),
                  }))
                }
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-slate-50 text-sm font-mono tabular-nums text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onEditActiveStats({ coins: (farmState?.coins ?? 0) + 10000 })}
              className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium tabular-nums cursor-pointer whitespace-nowrap"
            >
              +10,000 {t.coins}
            </button>
            <button
              type="button"
              onClick={() => onEditActiveStats({ diamonds: (farmState?.diamonds ?? 0) + 100 })}
              className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium tabular-nums cursor-pointer whitespace-nowrap"
            >
              +100 {t.diamonds}
            </button>
            <button
              type="button"
              onClick={() =>
                onEditActiveStats({
                  barnCapacity: (farmState?.barnCapacity ?? 80) + 100,
                  siloCapacity: (farmState?.siloCapacity ?? 50) + 100,
                })
              }
              className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium tabular-nums cursor-pointer whitespace-nowrap"
            >
              +100 Barn &amp; Silo
            </button>
          </div>
          <button
            type="button"
            data-testid="gm-save-active-stats"
            onClick={() => {
              onEditActiveStats(activeDraft);
              onToast(en ? 'Active farm stats updated' : 'บันทึกข้อมูลฟาร์มปัจจุบันเรียบร้อย', 'gold');
            }}
            className="px-4 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            {t.applyStats}
          </button>
        </div>

        {activeClawbackOpen && onRevokeActive ? (
          <AdminClawbackPanel
            lang={lang}
            targetLabel={en ? 'Active Farm' : 'ฟาร์มปัจจุบัน'}
            snapshot={activeInventorySnapshot}
            busy={busy}
            onRevoke={onRevokeActive}
          />
        ) : null}
      </section>

      {/* Server Registered Accounts Table */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">{t.registeredAccounts}</h3>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {serverUnlocked
                ? `${safeUsers.length} ${en ? 'accounts' : 'บัญชี'} · ${safeUsers.filter((u) => u.online).length} ${t.online} · ${safeUsers.filter((u) => isBanActive(Boolean(u.isBanned ?? u.banned), u.banExpiresAt, nowMs)).length} ${t.banned}`
                : t.serverLocked}
            </p>
          </div>
          {!serverUnlocked ? (
            <button
              type="button"
              onClick={onOpenServerUnlock}
              className="px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5" />
              {t.unlockServer}
            </button>
          ) : null}
        </div>

        {!serverUnlocked ? (
          <div className="bg-slate-50 border border-dashed border-slate-300 rounded-lg p-6 text-center space-y-2">
            <p className="text-sm text-slate-600 max-w-lg mx-auto">{t.serverRequiredNote}</p>
            <button
              type="button"
              onClick={onOpenServerUnlock}
              className="px-4 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
            >
              {en ? 'Unlock Server Admin Access' : 'เข้าสู่ระบบ / ปลดล็อกสิทธิ์แอดมินเซิร์ฟเวอร์'}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={en ? 'Search username, name, or friend code...' : 'ค้นหา username, ชื่อ, รหัสเพื่อน...'}
                  className="w-full pl-9 pr-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                />
              </div>
              <div className="flex items-center gap-1 p-0.5 rounded-md bg-slate-100 border border-slate-200">
                {(['all', 'online', 'banned'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer whitespace-nowrap ${
                      statusFilter === st ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'all' ? (en ? 'All' : 'ทั้งหมด') : st === 'online' ? t.online : t.banned}
                  </button>
                ))}
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-xs text-slate-500">
                {t.empty}
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 overflow-hidden">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentServerUserId;
                  const isMuted = (Number(u.mutedUntilMs) || 0) > nowMs;
                  const bannedNow = isBanActive(Boolean(u.isBanned ?? u.banned), u.banExpiresAt, nowMs);
                  const isEditing = editingUserId === u.id;
                  const isClawbackOpen = clawbackUserId === u.id;
                  return (
                    <div key={u.id} className="p-3.5 space-y-3 hover:bg-slate-50/70 transition-colors">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="font-semibold text-slate-900">{u.displayName || u.username}</span>
                            {u.id === NPC_LUNG_ID ? (
                              <span
                                data-testid="npc-main-row-badge"
                                className="px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold"
                              >
                                {en ? '[Main NPC]' : '[NPC หลัก]'}
                              </span>
                            ) : null}
                            <span className="text-xs font-mono text-slate-500">@{u.username}</span>
                            <span className="text-xs text-slate-400">·</span>
                            <span className="text-xs font-mono text-slate-500">{u.friendCode || '-'}</span>
                            <span className="text-xs text-slate-400">·</span>
                            <span
                              className={`text-xs font-medium ${
                                bannedNow
                                  ? 'text-red-700'
                                  : u.online
                                    ? 'text-emerald-700'
                                    : 'text-slate-500'
                              }`}
                            >
                              {bannedNow ? t.banned : u.online ? t.online : t.offline}
                            </span>
                            {isMuted ? (
                              <>
                                <span className="text-xs text-slate-400">·</span>
                                <span className="text-xs font-medium text-amber-700">{t.muted}</span>
                              </>
                            ) : null}
                            {u.isAdmin || u.role === 'admin' ? (
                              <>
                                <span className="text-xs text-slate-400">·</span>
                                <span className="text-xs font-semibold text-purple-800 bg-purple-100 border border-purple-300 rounded px-1.5 py-0.5">
                                  {en ? 'Admin (Permanent)' : 'Admin ถาวร'}
                                </span>
                              </>
                            ) : null}
                          </div>
                          {bannedNow ? (
                            <div className="text-[11px] font-medium text-red-700 bg-red-50 border border-red-200 rounded px-2 py-0.5 inline-flex flex-wrap items-center gap-1.5">
                              <span>
                                {en ? 'Reason' : 'เหตุผล'}: {u.banReason || '-'}
                              </span>
                              <span>·</span>
                              <span className="tabular-nums">
                                {formatBanRemaining(u.banExpiresAt, nowMs, lang)}
                              </span>
                            </div>
                          ) : null}
                          <div className="text-xs text-slate-500 tabular-nums">
                            {u.farmName} · LV.{Number(u.level) || 1} · EXP {Math.round(Number(u.exp) || 0).toLocaleString()} ·{' '}
                            {(Number(u.coins) || 0).toLocaleString()} {t.coins} · {Number(u.diamonds) || 0} {t.diamonds} · Barn {Number(u.barnCapacity) || 80} / Silo {Number(u.siloCapacity) || 50}
                          </div>
                          <div className="text-[11px] text-slate-400 tabular-nums">
                            {t.lastLogin}: {u.lastSeenMs ? new Date(u.lastSeenMs).toLocaleString(en ? 'en-US' : 'th-TH') : '-'}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditUser(u)}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer whitespace-nowrap ${
                              isEditing
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {isEditing ? t.cancel : en ? 'Edit Stats' : 'แก้ไขค่า'}
                          </button>
                          <button
                            type="button"
                            data-testid={`gm-user-clawback-${u.id}`}
                            onClick={() => void toggleServerClawback(u)}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium border flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                              isClawbackOpen
                                ? 'bg-orange-600 text-white border-orange-600'
                                : 'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100'
                            }`}
                          >
                            <PackageMinus className="w-3.5 h-3.5" />
                            {isClawbackOpen ? t.cancel : en ? 'Revoke Items' : 'ดึงของคืน'}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onInspectServerFarm(u.id, u.displayName)}
                            className="px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            {t.inspectFarm}
                          </button>
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="pt-2 border-t border-slate-200 space-y-2.5">
                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                            {(
                              [
                                { key: 'level', label: t.level, min: 1 },
                                { key: 'exp', label: t.exp, min: 0 },
                                { key: 'coins', label: t.coins, min: 0 },
                                { key: 'diamonds', label: t.diamonds, min: 0 },
                                { key: 'barnCapacity', label: t.barnCap, min: 25 },
                                { key: 'siloCapacity', label: t.siloCap, min: 25 },
                              ] as const
                            ).map((field) => (
                              <label key={field.key} className="block space-y-0.5">
                                <span className="text-[11px] font-medium text-slate-600">{field.label}</span>
                                <input
                                  type="number"
                                  min={field.min}
                                  value={userDraft[field.key]}
                                  onChange={(e) =>
                                    setUserDraft((d) => ({
                                      ...d,
                                      [field.key]: Math.max(field.min, Number(e.target.value) || 0),
                                    }))
                                  }
                                  className="w-full px-2 py-1 rounded-md border border-slate-300 bg-white text-xs font-mono tabular-nums"
                                />
                              </label>
                            ))}
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                await onServerUserAction(
                                  u.id,
                                  { action: 'edit_account', ...userDraft },
                                  en ? `Updated @${u.username}` : `แก้ไขบัญชี @${u.username}`
                                );
                                setEditingUserId(null);
                              }}
                              className="px-3.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
                            >
                              {t.applyStats}
                            </button>
                          </div>
                        </div>
                      ) : null}

                      {isClawbackOpen ? (
                        <div className="pt-2 border-t border-slate-200">
                          {clawbackLoading ? (
                            <div className="p-4 text-center text-xs text-slate-500">
                              {en ? 'Loading live inventory...' : 'กำลังโหลดรายการคลังไอเทม...'}
                            </div>
                          ) : clawbackSnapshot ? (
                            <AdminClawbackPanel
                              lang={lang}
                              targetLabel={`@${u.username}`}
                              snapshot={clawbackSnapshot}
                              busy={busy}
                              onRevoke={(req, label) => handleServerRevoke(u, req, label)}
                            />
                          ) : null}
                        </div>
                      ) : null}

                      {/* Moderation row */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onServerUserAction(
                              u.id,
                              isMuted ? { action: 'unmute' } : { action: 'mute', minutes: 15 },
                              isMuted ? t.unmute : t.mute
                            )
                          }
                          className="px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <VolumeX className="w-3 h-3" />
                          {isMuted ? t.unmute : t.mute}
                        </button>
                        {u.online ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onServerUserAction(u.id, { action: 'kick' }, t.kick)}
                            className="px-2 py-1 rounded-md border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <UserX className="w-3 h-3" />
                            {t.kick}
                          </button>
                        ) : null}
                        {!isSelf ? (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              title={en ? 'Updates permanent is_admin field in database' : 'อัปเดตสิทธิ์ is_admin แบบถาวรในฐานข้อมูล'}
                              onClick={() =>
                                onServerUserAction(
                                  u.id,
                                  { action: 'role', role: u.isAdmin || u.role === 'admin' ? 'player' : 'admin' },
                                  en ? 'Updated permanent admin role' : 'อัปเดตสิทธิ์แอดมินถาวร'
                                )
                              }
                              className="px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <UserCheck className="w-3 h-3" />
                              {u.isAdmin || u.role === 'admin' ? t.makePlayer : t.makeAdmin}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              data-testid={`gm-user-ban-btn-${u.id}`}
                              onClick={() => {
                                if (bannedNow) {
                                  void onServerUserAction(
                                    u.id,
                                    { action: 'unban' },
                                    en ? `Unbanned @${u.username}` : `ปลดแบน @${u.username}`
                                  );
                                } else {
                                  openBanModal(u);
                                }
                              }}
                              className={`px-2 py-1 rounded-md border text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                                bannedNow
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                  : 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                              }`}
                            >
                              <Ban className="w-3 h-3" />
                              {bannedNow ? t.unban : t.ban}
                            </button>
                            {onDeleteServerUser && u.id !== NPC_LUNG_ID ? (
                              <button
                                type="button"
                                disabled={busy}
                                data-testid={`gm-user-delete-btn-${u.id}`}
                                onClick={() => {
                                  setDeleteTarget(u);
                                  setDeleteConfirmText('');
                                }}
                                className="px-2 py-1 rounded-md border border-red-300 bg-red-600/10 hover:bg-red-600 hover:text-white text-red-800 text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
                              >
                                <Trash2 className="w-3 h-3" />
                                {en ? 'Delete Account' : 'ลบบัญชี'}
                              </button>
                            ) : null}
                          </>
                        ) : null}

                        {confirmWipeId === u.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                await onServerUserAction(
                                  u.id,
                                  { action: 'wipe_farm' },
                                  en ? `Wiped @${u.username}` : `ล้างฟาร์ม @${u.username}`
                                );
                                setConfirmWipeId(null);
                              }}
                              className="px-2 py-1 rounded-md bg-red-600 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                            >
                              {t.confirmWipe}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmWipeId(null)}
                              className="px-2 py-1 rounded-md border border-slate-300 text-slate-600 text-xs cursor-pointer"
                            >
                              {t.cancel}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmWipeId(u.id)}
                            className="px-2 py-1 rounded-md border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <RotateCcw className="w-3 h-3" />
                            {t.wipeFarm}
                          </button>
                        )}

                        <div className="flex items-center gap-1 ml-auto">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            placeholder={en ? 'New 6-digit PIN' : 'PIN 6 หลักใหม่'}
                            value={pinDraftMap[u.id] || ''}
                            onChange={(e) =>
                              setPinDraftMap((prev) => ({
                                ...prev,
                                [u.id]: e.target.value.replace(/\D/g, '').slice(0, 6),
                              }))
                            }
                            className="w-28 px-2 py-1 rounded-md border border-slate-300 bg-white text-xs font-mono"
                          />
                          <button
                            type="button"
                            disabled={busy || (pinDraftMap[u.id] || '').length !== 6}
                            onClick={async () => {
                              await onServerUserAction(
                                u.id,
                                { action: 'reset_pin', newPin: pinDraftMap[u.id] },
                                en ? `Reset PIN for @${u.username}` : `รีเซ็ต PIN ของ @${u.username}`
                              );
                              setPinDraftMap((prev) => ({ ...prev, [u.id]: '' }));
                            }}
                            className="px-2 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-medium flex items-center gap-1 cursor-pointer disabled:opacity-40 whitespace-nowrap"
                          >
                            <KeyRound className="w-3 h-3" />
                            {t.resetPin}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Ban Player Modal */}
      {banTarget ? (
        <div
          className="fixed inset-0 z-[10000] bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center p-4"
          data-testid="admin-ban-modal"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={confirmBanSubmit}
            className="w-full max-w-md bg-white border border-slate-300 rounded-xl shadow-2xl overflow-hidden text-slate-900"
          >
            <header className="px-4 py-3 bg-red-50 border-b border-red-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Ban className="w-4 h-4 text-red-700" />
                <h3 className="text-sm font-bold text-red-900">
                  {en
                    ? `Ban Player @${banTarget.username}`
                    : `ระงับบัญชีผู้เล่น @${banTarget.username}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setBanTarget(null)}
                className="p-1 rounded hover:bg-red-100 text-red-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <div className="p-4 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 block">
                  {en ? 'Ban Duration' : 'ระยะเวลาการระงับบัญชี'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {BAN_DURATIONS.map((d) => (
                    <button
                      key={d.key}
                      type="button"
                      data-testid={`ban-duration-${d.key}`}
                      onClick={() => setBanDuration(d.key)}
                      className={`px-2 py-2 rounded-md border text-xs font-semibold cursor-pointer ${
                        banDuration === d.key
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {en ? d.en : d.th}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 block">
                  {en ? 'Ban Reason' : 'เหตุผลในการระงับ'}
                </label>
                <textarea
                  rows={2}
                  maxLength={160}
                  data-testid="ban-reason-input"
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder={en ? 'Enter reason shown to player...' : 'ระบุเหตุผลที่จะแสดงให้ผู้เล่นเห็น...'}
                  className="w-full px-3 py-2 rounded-md border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-red-500/30"
                />
                <div className="flex flex-wrap gap-1">
                  {(en ? BAN_PRESETS_EN : BAN_PRESETS_TH).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setBanReason(preset)}
                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <footer className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBanTarget(null)}
                className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={busy}
                data-testid="ban-confirm-submit"
                className="px-4 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {en ? 'Confirm Ban' : 'ยืนยันการระงับบัญชี'}
              </button>
            </footer>
          </form>
        </div>
      ) : null}

      {/* Delete Account Confirmation Modal */}
      {deleteTarget ? (
        <div
          className="fixed inset-0 z-[10001] bg-slate-950/70 backdrop-blur-[1px] flex items-center justify-center p-4"
          data-testid="admin-delete-user-modal"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!onDeleteServerUser) return;
              if (deleteConfirmText.trim().toLowerCase() !== deleteTarget.username.toLowerCase()) return;
              const target = deleteTarget;
              setDeleteTarget(null);
              setDeleteConfirmText('');
              await onDeleteServerUser(target.id, target.username);
            }}
            className="w-full max-w-md bg-white border-2 border-red-300 rounded-xl shadow-2xl overflow-hidden text-slate-900"
          >
            <header className="px-4 py-3 bg-red-600 text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trash2 className="w-4 h-4 shrink-0" />
                <h3 className="text-sm font-bold">
                  {en
                    ? `Delete Account @${deleteTarget.username}`
                    : `ลบบัญชีถาวร @${deleteTarget.username}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteConfirmText('');
                }}
                className="p-1 rounded hover:bg-red-700 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <div className="p-4 space-y-3">
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 space-y-1">
                <div className="font-bold">
                  {deleteTarget.displayName} (@{deleteTarget.username}) · LV.{Number(deleteTarget.level) || 1}
                </div>
                <p className="text-[11px] leading-relaxed">
                  {en
                    ? 'This will permanently delete the user account and all related records (farm, bank, messages, market listings, trades, friends, and active sessions) from Neon PostgreSQL. This action cannot be undone.'
                    : 'การดำเนินการนี้จะลบบัญชีและข้อมูลที่เกี่ยวข้องทั้งหมดออกจากฐานข้อมูล Neon PostgreSQL อย่างถาวร (ฟาร์ม, ธนาคาร, ข้อความ, รายการตลาด, การเทรด, เพื่อน และเซสชันทั้งหมด) และไม่สามารถกู้คืนได้'}
                </p>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">
                  {en
                    ? `Type "${deleteTarget.username}" to confirm deletion:`
                    : `พิมพ์ "${deleteTarget.username}" เพื่อยืนยันการลบบัญชี:`}
                </span>
                <input
                  type="text"
                  autoComplete="off"
                  data-testid="delete-user-confirm-input"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder={deleteTarget.username}
                  className="w-full px-3 py-2 rounded-md border border-slate-300 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-red-500/40"
                />
              </label>
            </div>

            <footer className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteConfirmText('');
                }}
                className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={
                  busy ||
                  deleteConfirmText.trim().toLowerCase() !== deleteTarget.username.toLowerCase()
                }
                data-testid="delete-user-confirm-submit"
                className="px-4 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                {en ? 'Delete Permanently' : 'ยืนยันลบบัญชีถาวร'}
              </button>
            </footer>
          </form>
        </div>
      ) : null}
    </div>
  );
};
