import React, { useEffect, useState } from 'react';
import {
  Boxes,
  Bug,
  Coins,
  Globe,
  History,
  LogOut,
  Megaphone,
  Package,
  RefreshCw,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  AdminAuditEntry,
  AdminOverview,
  AdminStatus,
  AdminUserRow,
  AuthUserProfile,
  FriendFarmSnapshot,
  MailboxReward,
  ServerAnnouncement,
  adminDeleteChatMessage,
  adminDeleteMarketListing,
  deleteAdminUser,
  fetchAdminOverview,
  fetchAdminStatus,
  fetchAdminUserSnapshot,
  isSessionExpiredError,
  performAdminUserAction,
  postAdminAnnouncement,
  sendAdminGift,
  updateEconomyConfig,
} from '../game/api';
import { FirebaseProfile, publishFirebaseAnnouncement } from '../game/firebase';
import {
  NPC_LUNG_CODE,
  NPC_LUNG_ID,
  NPC_LUNG_USERNAME,
  editNpcUncleMommamStats,
  loadNpcUncleMommamData,
} from '../game/npcFriend';
import { BugReport, BugStatus, DebugErrorLog, SocialPost } from '../game/phoneSocial';
import { MaterialId, SaveState, ZoneId } from '../game/types';
import {
  DEFAULT_ECONOMY_CONFIG,
  GlobalEconomyConfig,
  saveGlobalEconomyConfig,
} from '../shared/economyConfig';
import { AdminAuditLogPanel } from './admin/AdminAuditLogPanel';
import { ClawbackRequest } from './admin/AdminClawbackPanel';
import { AdminDebugTab } from './admin/AdminDebugTab';
import { AdminEconomyBankOverride } from './admin/AdminEconomyBankOverride';
import { AdminEconomyTab } from './admin/AdminEconomyTab';
import { AdminErrorBoundary } from './admin/AdminErrorBoundary';
import { AdminEventsTab } from './admin/AdminEventsTab';
import { ADMIN_TABS, AdminLang, AdminTabId, adminCopy } from './admin/adminI18n';
import { AdminPlayersTab } from './admin/AdminPlayersTab';
import { AdminSocialTab } from './admin/AdminSocialTab';
import { AdminSpawnerTab } from './admin/AdminSpawnerTab';
import { AdminStudioTab } from './admin/AdminStudioTab';
import { AdminWorldNpcTab } from './admin/AdminWorldNpcTab';
import {
  BanDurationKey,
  LocalAdminAuditEntry,
  LocalBanRecord,
  appendLocalAdminAuditLog,
  clearLocalPlayerBan,
  clearStaleAdminPinCache,
  computeBanExpiresAt,
  loadAdminPanelState,
  loadLocalAdminAuditLogs,
  loadLocalBanList,
  saveAdminPanelState,
  setLocalPlayerBan,
} from '../shared/adminAuth';
import {
  loadLocalRegisteredPlayersRaw,
  resolveActiveMailboxUserId,
} from '../shared/localMailbox';
import { adminSetPlayerCreditScore, loadBankAccount } from '../shared/globalBank';
import { StudioAsset, StudioFarmPlacement } from '../shared/studioAssets';

const TAB_ICON: Record<AdminTabId, React.ComponentType<{ className?: string }>> = {
  players: Users,
  spawner: Package,
  economy: SlidersHorizontal,
  events: Sparkles,
  world: Globe,
  social: Megaphone,
  studio: Boxes,
  audit: History,
};

export const AdminModal: React.FC<{
  lang?: AdminLang;
  user: AuthUserProfile | null;
  firebaseProfile?: FirebaseProfile | null;
  economyConfig?: GlobalEconomyConfig;
  onApplyEconomyConfig?: (cfg: GlobalEconomyConfig) => void;
  onUnlockAllAreas?: () => void;
  onToggleZone?: (zoneId: ZoneId, unlock: boolean) => void;
  onRefreshAllOrders?: () => void;
  onResetMysteryBoxQuota?: () => void;
  onForceSpawnMysteryBox?: () => void;
  onInstantFinishAll?: () => void;
  onClearAllDebris?: () => void;
  onFillAllMachines?: () => void;
  onInjectItem?: (target: {
    kind: 'product' | 'material' | 'ore' | 'lure' | 'placeable';
    id: string;
    qty: number;
    storage?: 'auto' | 'barn' | 'silo' | 'decor';
  }) => { ok: boolean; msg: string };
  onEditActiveStats?: (
    patch: Partial<{
      level: number;
      exp: number;
      coins: number;
      diamonds: number;
      barnCapacity: number;
      siloCapacity: number;
    }>
  ) => void;
  onResetActiveFarm?: () => void;
  onImportFullState?: (nextState: SaveState) => void;
  onRefreshUncleShop?: () => void;
  onLevelUpUncleFarm?: () => void;
  onUncleShopUpdated?: () => void;
  onInspectFarmSnapshot?: (snap: FriendFarmSnapshot) => void;
  announcement?: ServerAnnouncement | null;
  onLocalAnnouncementChange?: (ann: ServerAnnouncement | null) => void;
  socialPosts?: SocialPost[];
  onDeleteSocialPost?: (postId: string) => void;
  onTogglePinSocialPost?: (postId: string) => void;
  onCreateOfficialPost?: (caption: string) => void;
  onClose: () => void;
  onOpenAccount?: () => void;
  onAdminStateChange: (unlocked: boolean, nextUser?: AuthUserProfile) => void;
  adminEmail?: string | null;
  onLogoutAdmin?: () => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
  farmState?: SaveState;
  errorLogs?: DebugErrorLog[];
  bugReports?: BugReport[];
  onClearDebugLogs?: () => void;
  onUpdateBugStatus?: (reportId: string, status: BugStatus) => void;
  onReplyBugReport?: (reportId: string, text: string) => void;
  onSpawnStudioInFarm?: (asset: StudioAsset) => { ok: boolean; msg: string };
  onClearStudioInFarm?: () => void;
  onSyncStudioInFarm?: () => void;
  onUpdateStudioPlacement?: (
    placementId: string,
    patch: Partial<Pick<StudioFarmPlacement, 'gx' | 'gz' | 'rotationDeg' | 'scale'>>
  ) => void;
  onRemoveStudioPlacement?: (placementId: string) => void;
  onFocusStudioPlacement?: (placementId: string) => void;
  onOpenShopTab?: (tab: 'deco' | 'diamond' | 'machine' | 'farm' | 'orchard' | 'all') => void;
  onRevokeActive?: (req: ClawbackRequest, summaryLabel: string) => Promise<void>;
  onEnterNpcAdminEditMode?: () => void;
  onTabError?: (tabName: string, error: Error) => void;
}> = ({
  lang: initialLang = 'th',
  user,
  firebaseProfile,
  economyConfig,
  onApplyEconomyConfig,
  onUnlockAllAreas,
  onToggleZone,
  onRefreshAllOrders,
  onResetMysteryBoxQuota,
  onForceSpawnMysteryBox,
  onInstantFinishAll,
  onClearAllDebris,
  onFillAllMachines,
  onInjectItem,
  onEditActiveStats,
  onResetActiveFarm,
  onImportFullState,
  onRefreshUncleShop,
  onLevelUpUncleFarm,
  onUncleShopUpdated,
  onInspectFarmSnapshot,
  announcement = null,
  onLocalAnnouncementChange,
  socialPosts = [],
  onDeleteSocialPost,
  onTogglePinSocialPost,
  onCreateOfficialPost,
  onClose,
  onAdminStateChange,
  adminEmail = null,
  onLogoutAdmin,
  onToast,
  farmState,
  errorLogs = [],
  bugReports = [],
  onClearDebugLogs,
  onUpdateBugStatus,
  onReplyBugReport,
  onSpawnStudioInFarm,
  onClearStudioInFarm,
  onSyncStudioInFarm,
  onUpdateStudioPlacement,
  onRemoveStudioPlacement,
  onFocusStudioPlacement,
  onOpenShopTab,
  onRevokeActive,
  onEnterNpcAdminEditMode,
  onTabError,
}) => {
  const [adminLang, setAdminLang] = useState<AdminLang>(initialLang);
  const t = adminCopy(adminLang);
  const en = adminLang === 'en';

  const [activeTab, setActiveTab] = useState<AdminTabId>(() => {
    const persisted = loadAdminPanelState().tab as AdminTabId;
    return ADMIN_TABS.some((item) => item.id === persisted) ? persisted : 'players';
  });
  const [socialSubTab, setSocialSubTab] = useState<'social' | 'debug'>('social');
  const [localAuditLogs, setLocalAuditLogs] = useState<LocalAdminAuditEntry[]>(() =>
    loadLocalAdminAuditLogs()
  );

  useEffect(() => {
    clearStaleAdminPinCache();
  }, []);

  useEffect(() => {
    saveAdminPanelState({ open: true, tab: activeTab });
  }, [activeTab]);

  const activeActorName =
    user?.username || firebaseProfile?.username || adminEmail || 'admin';

  const logLocalAudit = (action: string, target: string, detail: string) => {
    const entry = appendLocalAdminAuditLog({
      actorUsername: activeActorName,
      action,
      target,
      detail,
    });
    setLocalAuditLogs((prev) => [entry, ...prev].slice(0, 120));
  };

  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [busy, setBusy] = useState(false);
  const [localBanList, setLocalBanList] = useState<Record<string, LocalBanRecord>>(() =>
    loadLocalBanList()
  );
  const [localPlayersVersion, setLocalPlayersVersion] = useState(0);
  const [npcState, setNpcState] = useState<SaveState>(() => loadNpcUncleMommamData());
  const [spawnerInitialTarget, setSpawnerInitialTarget] = useState<string | undefined>(undefined);

  const mergedAuditLogs: AdminAuditEntry[] = React.useMemo(() => {
    const map = new Map<string, AdminAuditEntry>();
    for (const entry of Array.isArray(overview?.auditLogs) ? overview.auditLogs : []) {
      if (entry && typeof entry.id === 'string') map.set(entry.id, entry);
    }
    for (const entry of localAuditLogs) {
      if (entry && typeof entry.id === 'string') map.set(entry.id, entry);
    }
    return Array.from(map.values()).sort(
      (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
    );
  }, [overview?.auditLogs, localAuditLogs]);

  const activePlayerUid = resolveActiveMailboxUserId({
    authUserId: user?.id,
    firebaseUid: firebaseProfile?.uid,
    adminEmail,
  });
  const [activeCreditDraft, setActiveCreditDraft] = useState<number>(() =>
    loadBankAccount(activePlayerUid).creditScore
  );

  // Merge server users (when live) with localStorage player registry + local ban list
  const effectiveUsers: AdminUserRow[] = React.useMemo(() => {
    const byId = new Map<string, AdminUserRow>();
    const serverList = Array.isArray(overview?.users) ? overview.users : [];
    for (const row of serverList) {
      if (!row || typeof row.id !== 'string') continue;
      const localBan = localBanList[row.id];
      const mergedBanned = localBan ? localBan.isBanned : Boolean(row.isBanned ?? row.banned);
      byId.set(row.id, {
        ...row,
        banned: mergedBanned,
        isBanned: mergedBanned,
        banReason: localBan ? localBan.banReason : row.banReason || '',
        banExpiresAt: localBan ? localBan.banExpiresAt : (row.banExpiresAt ?? null),
        mutedUntilMs: Math.max(row.mutedUntilMs || 0, localBan?.mutedUntilMs || 0),
      });
    }
    for (const p of loadLocalRegisteredPlayersRaw()) {
      if (!p || !p.id || byId.has(p.id)) continue;
      const localBan = localBanList[p.id];
      const isActive = p.id === activePlayerUid;
      byId.set(p.id, {
        id: p.id,
        username: p.username || p.id,
        displayName: p.displayName || p.username || 'ชาวสวน',
        farmName: p.farmName || 'ฟาร์มสุขใจ',
        friendCode: p.friendCode || 'LOCAL',
        role: p.role === 'admin' ? 'admin' : 'player',
        banned: Boolean(localBan?.isBanned),
        isBanned: Boolean(localBan?.isBanned),
        banReason: localBan?.banReason || '',
        banExpiresAt: localBan?.banExpiresAt ?? null,
        mutedUntilMs: localBan?.mutedUntilMs || 0,
        level: isActive ? Math.max(1, farmState?.level || p.level || 1) : Math.max(1, p.level || 1),
        exp: isActive ? Math.round(farmState?.exp || 0) : 0,
        coins: isActive ? Math.round(farmState?.coins || 0) : 0,
        diamonds: isActive ? Math.round(farmState?.diamonds || 0) : 0,
        barnCapacity: isActive ? farmState?.barnCapacity || 80 : 80,
        siloCapacity: isActive ? farmState?.siloCapacity || 50 : 50,
        pendingCoins: 0,
        friendsCount: 0,
        likesCount: 0,
        online: isActive,
        createdAtMs: p.lastSeenMs || Date.now(),
        lastSeenMs: p.lastSeenMs || Date.now(),
      });
    }
    if (activePlayerUid && !byId.has(activePlayerUid)) {
      const localBan = localBanList[activePlayerUid];
      byId.set(activePlayerUid, {
        id: activePlayerUid,
        username:
          user?.username ||
          firebaseProfile?.username ||
          (adminEmail ? adminEmail.split('@')[0] : 'local_player'),
        displayName:
          user?.displayName ||
          firebaseProfile?.displayName ||
          adminEmail ||
          (en ? 'Active Player' : 'ผู้เล่นปัจจุบัน'),
        farmName: user?.farmName || firebaseProfile?.farmName || (en ? 'Sunnyvale Farm' : 'ฟาร์มสุขใจ'),
        friendCode: user?.friendCode || firebaseProfile?.friendCode || 'LOCAL',
        role: 'admin',
        banned: Boolean(localBan?.isBanned),
        isBanned: Boolean(localBan?.isBanned),
        banReason: localBan?.banReason || '',
        banExpiresAt: localBan?.banExpiresAt ?? null,
        mutedUntilMs: localBan?.mutedUntilMs || 0,
        level: Math.max(1, farmState?.level || user?.level || 1),
        exp: Math.round(farmState?.exp || 0),
        coins: Math.round(farmState?.coins || 0),
        diamonds: Math.round(farmState?.diamonds || 0),
        barnCapacity: farmState?.barnCapacity || 80,
        siloCapacity: farmState?.siloCapacity || 50,
        pendingCoins: 0,
        friendsCount: 0,
        likesCount: 0,
        online: true,
        createdAtMs: Date.now(),
        lastSeenMs: Date.now(),
      });
    }
    const list = Array.from(byId.values()).filter((u) => u.id !== NPC_LUNG_ID);
    const npcRow: AdminUserRow = {
      id: NPC_LUNG_ID,
      username: NPC_LUNG_USERNAME,
      displayName: en ? 'Uncle Mommam' : 'ลุงมอมแมม',
      farmName: en ? "Uncle Mommam's Farm" : 'ฟาร์มลุงมอมแมม',
      friendCode: NPC_LUNG_CODE,
      role: 'player',
      banned: false,
      isBanned: false,
      banReason: '',
      banExpiresAt: null,
      mutedUntilMs: 0,
      level: Math.max(1, npcState.level || 45),
      exp: Math.round(npcState.exp || 0),
      coins: Math.round(npcState.coins || 0),
      diamonds: Math.round(npcState.diamonds || 0),
      barnCapacity: npcState.barnCapacity || 500,
      siloCapacity: npcState.siloCapacity || 500,
      pendingCoins: 0,
      friendsCount: 0,
      likesCount: 0,
      online: true,
      createdAtMs: 0,
      lastSeenMs: npcState.savedAtMs || Date.now(),
    };
    return [npcRow, ...list];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overview?.users, localBanList, activePlayerUid, farmState, user, firebaseProfile, adminEmail, en, localPlayersVersion, npcState]);

  const effectiveEconomy: GlobalEconomyConfig = economyConfig || { ...DEFAULT_ECONOMY_CONFIG };

  const loadStatusAndData = async () => {
    setStatusError(null);
    setLocalBanList(loadLocalBanList());
    setNpcState(loadNpcUncleMommamData());
    setLocalPlayersVersion((v) => v + 1);
    setStatusLoading(false);
    try {
      const st = await fetchAdminStatus();
      if (!st.ok) return;
      setStatus(st.data);
      if (st.data.adminUnlocked) {
        const ov = await fetchAdminOverview();
        if (ov.ok) {
          setOverview(ov.data);
        }
      }
      onAdminStateChange(true);
    } catch {
      // Offline / local-first mode stays active without error banners or blocking loaders
    } finally {
      setStatusLoading(false);
      setBusy(false);
    }
  };

  useEffect(() => {
    // Non-blocking background sync — never delays rendering the Admin Dashboard
    try {
      void loadStatusAndData();
    } catch {
      // ignore sync errors in local-first mode
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleApplyConfig = async (cfg: GlobalEconomyConfig) => {
    try {
      const saved = saveGlobalEconomyConfig(cfg);
      onApplyEconomyConfig?.(saved);
      logLocalAudit('economy.update_local', 'local', 'Updated global economy config');
      onToast(
        en ? 'Economy config saved' : 'บันทึกค่าสมดุลลงเครื่องเรียบร้อยแล้ว',
        'gold'
      );
      if (status?.adminUnlocked) {
        // Non-blocking background sync to server
        void updateEconomyConfig(saved).catch(() => {});
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err), 'warn');
    } finally {
      setBusy(false);
    }
  };

  const applyLocalModerationFallback = (
    targetId: string,
    payload: Record<string, unknown>,
    label: string
  ) => {
    const actionType = String(payload.action || 'action');
    const targetRow = effectiveUsers.find((u) => u.id === targetId);
    if (actionType === 'ban') {
      const duration = (payload.banDuration as BanDurationKey) || '24h';
      const expiresAt = computeBanExpiresAt(duration, Date.now());
      const next = setLocalPlayerBan(targetId, {
        isBanned: true,
        banReason: String(payload.banReason || ''),
        banExpiresAt: expiresAt,
      });
      setLocalBanList(next);
    } else if (actionType === 'unban') {
      setLocalBanList(clearLocalPlayerBan(targetId));
    } else if (actionType === 'mute') {
      const minutes = Math.max(0, Number(payload.minutes || 0));
      const next = setLocalPlayerBan(targetId, {
        mutedUntilMs: minutes > 0 ? Date.now() + minutes * 60_000 : 0,
      });
      setLocalBanList(next);
    }
    logLocalAudit(`user.${actionType}_local`, targetRow?.username || targetId, label);
    onToast(en ? `${label} (saved locally)` : `${label} เรียบร้อย (บันทึกในเครื่อง)`, 'ok');
  };

  const handleServerUserAction = async (
    targetId: string,
    payload: Record<string, unknown>,
    label: string
  ) => {
    try {
      const actionType = String(payload.action || 'action');
      const targetRow = effectiveUsers.find((u) => u.id === targetId);
      if (targetId === NPC_LUNG_ID) {
        if (actionType === 'edit_account') {
          const updated = editNpcUncleMommamStats({
            level: Number(payload.level),
            exp: Number(payload.exp),
            coins: Number(payload.coins),
            diamonds: Number(payload.diamonds),
            barnCapacity: Number(payload.barnCapacity),
            siloCapacity: Number(payload.siloCapacity),
          });
          setNpcState(updated);
          logLocalAudit('npc.edit_account', NPC_LUNG_USERNAME, label);
          onToast(en ? 'Updated Uncle Mommam stats' : 'อัปเดตข้อมูลลุงมอมแมมแล้ว', 'gold');
          return;
        }
        onToast(
          en ? 'Main NPC cannot be banned/kicked. Use the NPC card to edit or revoke items.' : 'ลุงมอมแมมเป็น [NPC หลัก] ไม่สามารถแบนหรือเตะออกได้ กรุณาแก้ไขหรือดึงของคืนผ่านการ์ด NPC',
          'warn'
        );
        return;
      }
      if (!status?.adminUnlocked) {
        applyLocalModerationFallback(targetId, payload, label);
        return;
      }
      setBusy(true);
      const res = await performAdminUserAction(targetId, payload);
      if (res.ok) {
        if (actionType === 'unban') {
          setLocalBanList(clearLocalPlayerBan(targetId));
        } else if (actionType === 'ban') {
          const duration = (payload.banDuration as BanDurationKey) || '24h';
          setLocalBanList(
            setLocalPlayerBan(targetId, {
              isBanned: true,
              banReason: String(payload.banReason || ''),
              banExpiresAt: computeBanExpiresAt(duration, Date.now()),
            })
          );
        }
        logLocalAudit(
          `user.${actionType}`,
          targetRow?.username || targetId,
          label
        );
        onToast(en ? `${label} completed` : `${label} สำเร็จ`, 'ok');
        void loadStatusAndData();
      } else if (isSessionExpiredError(res)) {
        applyLocalModerationFallback(targetId, payload, label);
      } else {
        onToast(res.error, 'warn');
      }
    } catch {
      applyLocalModerationFallback(targetId, payload, label);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteServerUser = async (targetId: string, username: string) => {
    if (targetId === NPC_LUNG_ID) {
      onToast(
        en ? 'Main NPC cannot be deleted.' : 'ไม่สามารถลบบัญชี NPC หลักได้',
        'warn'
      );
      return;
    }
    if (user?.id && targetId === user.id) {
      onToast(
        en ? 'You cannot delete your own account.' : 'ไม่สามารถลบบัญชีของตัวเองได้',
        'warn'
      );
      return;
    }
    setBusy(true);
    try {
      const res = await deleteAdminUser(targetId);
      if (res.ok) {
        setLocalBanList(clearLocalPlayerBan(targetId));
        setOverview((prev) =>
          prev
            ? {
                ...prev,
                users: prev.users.filter((u) => u.id !== targetId),
                online: prev.online.filter((o) => o.userId !== targetId),
                stats: {
                  ...prev.stats,
                  totalUsers: Math.max(0, prev.stats.totalUsers - 1),
                },
              }
            : prev
        );
        try {
          for (const key of ['sunnyvale_registered_players_v1', 'registeredUsers']) {
            const raw = window.localStorage.getItem(key);
            if (raw) {
              const parsed = JSON.parse(raw);
              if (Array.isArray(parsed)) {
                window.localStorage.setItem(
                  key,
                  JSON.stringify(parsed.filter((p) => p?.id !== targetId))
                );
              }
            }
          }
        } catch {
          // ignore localStorage cleanup issues
        }
        setLocalPlayersVersion((v) => v + 1);
        logLocalAudit('user.delete', username, `Permanently deleted account (${targetId})`);
        onToast(
          en
            ? `Permanently deleted @${username}`
            : `ลบบัญชี @${username} และข้อมูลในฐานข้อมูลถาวรแล้ว`,
          'gold'
        );
        void loadStatusAndData();
      } else {
        onToast(res.error, 'warn');
      }
    } catch {
      onToast(
        en ? 'Failed to delete account' : 'ลบบัญชีไม่สำเร็จ กรุณาลองใหม่',
        'warn'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleInspectServerFarm = async (targetId: string, displayName: string) => {
    if (targetId === NPC_LUNG_ID) {
      if (onEnterNpcAdminEditMode) {
        onEnterNpcAdminEditMode();
        return;
      }
    }
    setBusy(true);
    try {
      const res = await fetchAdminUserSnapshot(targetId);
      if (!res.ok) {
        onToast(res.error, 'warn');
        return;
      }
      onInspectFarmSnapshot?.(res.data.snapshot);
      onClose();
      onToast(
        en ? `Inspecting ${displayName}'s 3D farm` : `กำลังเข้าชมฟาร์ม 3D ของ ${displayName}`,
        'gold'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err), 'warn');
    } finally {
      setBusy(false);
    }
  };

  const handleSendServerGift = async (payload: {
    targetUserId: string | 'all';
    title: string;
    body: string;
    rewards: MailboxReward;
    clientId?: string;
  }): Promise<boolean> => {
    setBusy(true);
    try {
      const res = await sendAdminGift(payload);
      if (res.ok) {
        await loadStatusAndData();
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleBroadcastAnnouncement = async (payload: {
    message: string;
    tone: 'info' | 'gold' | 'warn';
    displayMode: 'banner' | 'popup';
    expiresAtMs: number | null;
    clear?: boolean;
  }) => {
    const cleanMsg = payload.clear ? '' : payload.message.trim();
    const localAnn: ServerAnnouncement | null = cleanMsg
      ? {
          id: `gm_${Date.now()}`,
          message: cleanMsg,
          tone: payload.tone,
          displayMode: payload.displayMode,
          expiresAtMs: payload.expiresAtMs,
          byName: user?.displayName || firebaseProfile?.displayName || 'Game Master',
          createdAtMs: Date.now(),
        }
      : null;

    // Always update active session immediately for preview/local testing
    onLocalAnnouncementChange?.(localAnn);

    if (status?.adminUnlocked) {
      setBusy(true);
      try {
        const res = await postAdminAnnouncement(cleanMsg, payload.tone, {
          displayMode: payload.displayMode,
          expiresAtMs: payload.expiresAtMs,
        });
        if (firebaseProfile?.isAdmin) {
          try {
            await publishFirebaseAnnouncement(firebaseProfile, cleanMsg, payload.tone, !payload.clear);
          } catch {
            // non-fatal when Firebase session differs from server admin session
          }
        }
        if (res.ok) {
          logLocalAudit(
            payload.clear ? 'announcement.clear' : 'announcement.post',
            'all',
            cleanMsg || 'Cleared announcement'
          );
          onToast(
            payload.clear
              ? en ? 'Announcement cleared globally' : 'ล้างประกาศทั่วเซิร์ฟเวอร์แล้ว'
              : en ? 'Broadcast sent to all players!' : 'ส่งประกาศถึงผู้เล่นทุกคนแล้ว!',
            'gold'
          );
          await loadStatusAndData();
        } else if (isSessionExpiredError(res)) {
          logLocalAudit(
            payload.clear ? 'announcement.clear_local' : 'announcement.post_local',
            'local',
            cleanMsg || 'Cleared announcement locally'
          );
          onToast(
            en ? 'Announcement saved locally' : 'บันทึกประกาศในเครื่องเรียบร้อยแล้ว',
            'gold'
          );
        } else {
          onToast(res.error, 'warn');
        }
      } catch (err) {
        onToast(err instanceof Error ? err.message : String(err), 'warn');
      } finally {
        setBusy(false);
      }
    } else {
      onToast(
        payload.clear
          ? en ? 'Cleared local announcement' : 'ล้างประกาศเรียบร้อย'
          : en ? 'Announcement active locally' : 'แสดงประกาศในเซสชันนี้แล้ว',
        'gold'
      );
    }
  };

  const handleDeleteServerChat = async (msgId: string) => {
    setBusy(true);
    try {
      const res = await adminDeleteChatMessage(msgId);
      if (res.ok) {
        logLocalAudit('chat.delete', msgId, 'Deleted global chat message');
        onToast(en ? 'Deleted chat message' : 'ลบข้อความแชทแล้ว', 'ok');
        void loadStatusAndData();
      } else if (isSessionExpiredError(res)) {
        onToast(
          en ? 'Offline mode — server chat unchanged.' : 'โหมดเครื่อง — ไม่ได้เปลี่ยนข้อความแชทฝั่งเซิร์ฟเวอร์',
          'gold'
        );
      } else {
        onToast(res.error, 'warn');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err), 'warn');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteServerMarket = async (listingId: string) => {
    setBusy(true);
    try {
      const res = await adminDeleteMarketListing(listingId);
      if (res.ok) {
        logLocalAudit('market.delete', listingId, 'Removed market listing');
        onToast(en ? 'Removed market listing' : 'ลบรายการตลาดแล้ว', 'ok');
        void loadStatusAndData();
      } else if (isSessionExpiredError(res)) {
        onToast(
          en ? 'Offline mode — server market unchanged.' : 'โหมดเครื่อง — ไม่ได้เปลี่ยนรายการตลาดฝั่งเซิร์ฟเวอร์',
          'gold'
        );
      } else {
        onToast(res.error, 'warn');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err), 'warn');
    } finally {
      setBusy(false);
    }
  };

  const currentAnnouncement = overview?.announcement ?? announcement;

  return (
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center p-2 pt-14 sm:p-4 sm:pt-16 bg-slate-950/65 pointer-events-auto"
      data-testid="admin-modal"
    >
      <div
        className={`bg-slate-50 border border-slate-300 rounded-xl shadow-2xl w-full ${
          activeTab === 'studio' ? 'max-w-[1400px]' : 'max-w-6xl'
        } h-[calc(100dvh-4.25rem)] sm:h-[calc(92dvh-3rem)] max-h-[90dvh] flex flex-col overflow-hidden text-slate-900`}
      >
        {/* Top Header */}
        <header className="bg-white border-b border-slate-200 px-3 sm:px-5 py-2.5 sm:py-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 leading-tight truncate">
                <span className="sm:hidden">{en ? 'GM Console' : 'แอดมิน'}</span>
                <span className="hidden sm:inline">{t.title}</span>
              </h2>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {adminEmail ? `${adminEmail} · ${t.subtitle}` : t.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="gm-lang-toggle"
              onClick={() => setAdminLang((l) => (l === 'th' ? 'en' : 'th'))}
              className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
            >
              {adminLang === 'th' ? 'EN' : 'TH'}
            </button>

            <span
              data-testid="gm-server-status-badge"
              className={`px-2.5 py-1.5 rounded-md border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                status?.adminUnlocked
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-slate-300 bg-slate-100 text-slate-700'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {status?.adminUnlocked ? t.serverConnected : en ? 'Local Mode' : 'โหมดเครื่อง'}
              </span>
              <span className="sm:hidden">
                {status?.adminUnlocked ? (en ? 'Live' : 'ออนไลน์') : (en ? 'Local' : 'เครื่อง')}
              </span>
            </span>

            <button
              type="button"
              onClick={loadStatusAndData}
              disabled={statusLoading}
              title={t.refresh}
              aria-label={t.refresh}
              className="p-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${statusLoading ? 'animate-spin' : ''}`} />
            </button>

            {onLogoutAdmin ? (
              <button
                type="button"
                data-testid="gm-logout-admin-btn"
                onClick={onLogoutAdmin}
                title={en ? 'Logout Admin' : 'ออกจากระบบแอดมิน'}
                aria-label={en ? 'Logout Admin' : 'ออกจากระบบแอดมิน'}
                className="px-2.5 py-1.5 rounded-md border border-red-300 bg-red-50 hover:bg-red-100 text-xs font-medium text-red-700 cursor-pointer whitespace-nowrap flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{en ? 'Logout Admin' : 'ออกจากระบบแอดมิน'}</span>
                <span className="sm:hidden">{en ? 'Logout' : 'ออก'}</span>
              </button>
            ) : null}

            <button
              type="button"
              data-testid="gm-close-btn"
              onClick={onClose}
              aria-label={t.close}
              className="p-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Quiet Metadata Telemetry Strip */}
        <div className="bg-white border-b border-slate-200 px-3 sm:px-5 py-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 tabular-nums shrink-0">
          <span className="font-medium text-slate-900">
            LV.{farmState?.level ?? 1}
          </span>
          <span aria-hidden>·</span>
          <span>
            {t.coins}: <strong className="font-mono text-slate-900">{Math.round(farmState?.coins ?? 0).toLocaleString()}</strong>
          </span>
          <span aria-hidden>·</span>
          <span>
            {t.diamonds}: <strong className="font-mono text-slate-900">{Math.round(farmState?.diamonds ?? 0).toLocaleString()}</strong>
          </span>
          <span aria-hidden>·</span>
          <span>
            {en ? 'Barn' : 'โรงนา'}: <strong className="font-mono text-slate-900">{farmState?.barnCapacity ?? 0}</strong>
          </span>
          <span aria-hidden>·</span>
          <span>
            {en ? 'Silo' : 'ยุ้ง'}: <strong className="font-mono text-slate-900">{farmState?.siloCapacity ?? 0}</strong>
          </span>
          {overview ? (
            <>
              <span aria-hidden>·</span>
              <span>
                {en ? 'Server Online' : 'ออนไลน์เซิร์ฟเวอร์'}:{' '}
                <strong className="font-mono text-emerald-700">{overview.stats.onlineUsers}</strong> /{' '}
                <strong className="font-mono text-slate-900">{overview.stats.totalUsers}</strong>
              </span>
            </>
          ) : null}
          {bugReports.filter((b) => b.status === 'open').length > 0 ? (
            <>
              <span aria-hidden>·</span>
              <span className="text-amber-700 font-medium">
                {bugReports.filter((b) => b.status === 'open').length} {en ? 'open bugs' : 'บั๊กรอตรวจ'}
              </span>
            </>
          ) : null}
        </div>

        {statusError ? (
          <div className="bg-red-50 border-b border-red-200 px-3 sm:px-5 py-2 text-xs text-red-700 font-medium shrink-0">
            {statusError}
          </div>
        ) : null}

        {/* Mobile Horizontal Tab Bar */}
        <nav
          aria-label="Admin sections"
          className="md:hidden bg-white border-b border-slate-200 px-2 py-1.5 flex gap-1 overflow-x-auto no-scrollbar shrink-0"
        >
          {ADMIN_TABS.map((item) => {
            const Icon = TAB_ICON[item.id];
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`gm-tab-mobile-${item.id}`}
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {en ? item.shortEn : item.shortTh}
              </button>
            );
          })}
        </nav>

        {/* Body Layout: Sidebar + Content */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Desktop Sidebar Rail */}
          <aside className="hidden md:flex flex-col w-[220px] shrink-0 bg-white border-r border-slate-200 p-2.5 gap-1 overflow-y-auto">
            {ADMIN_TABS.map((item) => {
              const Icon = TAB_ICON[item.id];
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`gm-tab-${item.id}`}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full px-3 py-2 rounded-md text-xs font-medium flex items-center gap-2.5 text-left cursor-pointer whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{en ? item.labelEn : item.labelTh}</span>
                </button>
              );
            })}

            <div className="mt-auto pt-3 border-t border-slate-200 px-2 text-[11px] text-slate-500 space-y-1">
              <div className="flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{status?.adminUnlocked ? t.serverConnected : t.serverLocked}</span>
              </div>
            </div>
          </aside>

          {/* Main Tab Content */}
          <main className="flex-1 min-w-0 overflow-y-auto p-3 sm:p-5">
            <AdminErrorBoundary tabName={activeTab} lang={adminLang} onError={onTabError}>
            {activeTab === 'players' ? (
              <div className="space-y-4">
                <AdminPlayersTab
                  lang={adminLang}
                  farmState={farmState}
                  npcState={npcState}
                  onNpcStateChange={setNpcState}
                  onEditNpcFarm={() => {
                    if (onEnterNpcAdminEditMode) {
                      onEnterNpcAdminEditMode();
                    }
                  }}
                  onOpenSpawnerForNpc={() => {
                    setSpawnerInitialTarget(NPC_LUNG_ID);
                    setActiveTab('spawner');
                  }}
                  serverUnlocked={true}
                  serverUsers={effectiveUsers}
                  currentServerUserId={user?.id}
                  busy={busy}
                  onEditActiveStats={(patch) => {
                    onEditActiveStats?.(patch);
                    logLocalAudit('user.edit_local', activePlayerUid, JSON.stringify(patch));
                  }}
                  onRevokeActive={
                    onRevokeActive
                      ? async (req, summaryLabel) => {
                          await onRevokeActive(req, summaryLabel);
                          logLocalAudit('user.revoke_local', activePlayerUid, summaryLabel);
                        }
                      : undefined
                  }
                  onResetActiveFarm={() => {
                    onResetActiveFarm?.();
                    logLocalAudit('user.wipe_local', activePlayerUid, 'Reset active farm');
                  }}
                  onServerUserAction={handleServerUserAction}
                  onDeleteServerUser={handleDeleteServerUser}
                  onServerDataChanged={loadStatusAndData}
                  onLocalAudit={logLocalAudit}
                  onInspectServerFarm={handleInspectServerFarm}
                  onOpenServerUnlock={() => {
                    void loadStatusAndData();
                    onToast(
                      en
                        ? 'Refreshed local player data.'
                        : 'รีเฟรชข้อมูลผู้เล่นในเครื่องแล้ว',
                      'ok'
                    );
                  }}
                  onToast={onToast}
                />
                <section className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {en ? 'Active Player Bank Credit Score (300–850)' : 'คะแนนเครดิตธนาคารของผู้เล่นปัจจุบัน (300–850)'}
                    </div>
                    <div className="text-xs text-slate-500">
                      {en ? 'Scales borrowing capacity up to the strict 100,000 Coin cap.' : 'กำหนดวงเงินกู้ธนาคารสูงสุดไม่เกิน 100,000 เหรียญ'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={300}
                      max={850}
                      value={activeCreditDraft}
                      onChange={(e) => setActiveCreditDraft(Math.max(300, Math.min(850, Number(e.target.value) || 650)))}
                      className="w-24 px-2.5 py-1.5 rounded-md border border-slate-300 text-xs font-mono tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        adminSetPlayerCreditScore(activePlayerUid, activeCreditDraft);
                        logLocalAudit('user.credit_score', activePlayerUid, `Set credit score to ${activeCreditDraft}`);
                        onToast(en ? `Credit score set to ${activeCreditDraft}` : `ปรับคะแนนเครดิตเป็น ${activeCreditDraft} แล้ว`, 'gold');
                      }}
                      className="px-3 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      {en ? 'Save Score' : 'บันทึกเครดิต'}
                    </button>
                  </div>
                </section>
              </div>
            ) : null}

            {activeTab === 'spawner' ? (
              <AdminSpawnerTab
                lang={adminLang}
                serverUnlocked={Boolean(status?.adminUnlocked)}
                serverUsers={effectiveUsers}
                initialTarget={spawnerInitialTarget}
                onNpcStateChange={setNpcState}
                activePlayer={{
                  id: activePlayerUid,
                  username:
                    user?.username ||
                    firebaseProfile?.username ||
                    (adminEmail ? adminEmail.split('@')[0] : 'local_player'),
                  displayName:
                    user?.displayName ||
                    firebaseProfile?.displayName ||
                    adminEmail ||
                    (en ? 'Active Player' : 'ผู้เล่นปัจจุบัน'),
                  farmName:
                    user?.farmName ||
                    firebaseProfile?.farmName ||
                    (en ? 'Sunnyvale Farm' : 'ฟาร์มสุขใจ'),
                  level: Math.max(1, farmState?.level || user?.level || firebaseProfile?.level || 1),
                  role:
                    user?.role === 'admin' ||
                    firebaseProfile?.isAdmin ||
                    firebaseProfile?.role === 'admin' ||
                    Boolean(adminEmail)
                      ? 'admin'
                      : 'player',
                  friendCode: user?.friendCode || firebaseProfile?.friendCode,
                }}
                adminDisplayName={
                  user?.displayName || firebaseProfile?.displayName || adminEmail || 'Game Master'
                }
                busy={busy}
                onInjectLocal={(target) => {
                  if (onInjectItem) {
                    const out = onInjectItem(target);
                    if (out.ok) {
                      logLocalAudit(
                        'item.grant_local',
                        activePlayerUid,
                        `Granted ${target.qty}x ${target.id} (${target.kind})`
                      );
                    }
                    return out;
                  }
                  return { ok: false, msg: en ? 'Spawner not wired' : 'ระบบเสกของยังไม่พร้อม' };
                }}
                onSendServerGift={async (payload) => {
                  const ok = await handleSendServerGift(payload);
                  if (ok) {
                    logLocalAudit(
                      'item.grant_gift',
                      payload.targetUserId,
                      `${payload.title} (${JSON.stringify(payload.rewards)})`
                    );
                  }
                  return ok;
                }}
                onToast={onToast}
              />
            ) : null}

            {activeTab === 'economy' ? (
              <div className="space-y-5">
                <AdminEconomyBankOverride lang={adminLang} onToast={onToast} />
                <AdminEconomyTab
                  lang={adminLang}
                  economyConfig={effectiveEconomy}
                  busy={busy}
                  onApplyConfig={handleApplyConfig}
                  onInstantFinishAll={() => onInstantFinishAll?.()}
                />
              </div>
            ) : null}

            {activeTab === 'events' ? (
              <AdminEventsTab
                lang={adminLang}
                onToast={onToast}
              />
            ) : null}

            {activeTab === 'world' ? (
              <AdminWorldNpcTab
                lang={adminLang}
                farmState={farmState}
                economyConfig={effectiveEconomy}
                onApplyConfig={handleApplyConfig}
                onForceSpawnMysteryBox={() => onForceSpawnMysteryBox?.()}
                onResetMysteryBoxQuota={() => onResetMysteryBoxQuota?.()}
                onRefreshUncleShop={() => onRefreshUncleShop?.()}
                onLevelUpUncleFarm={() => onLevelUpUncleFarm?.()}
                onUncleShopUpdated={() => onUncleShopUpdated?.()}
                onToast={onToast}
              />
            ) : null}

            {activeTab === 'social' ? (
              <div className="space-y-4">
                <div className="inline-flex rounded-lg bg-slate-200/80 p-1 gap-1">
                  <button
                    type="button"
                    onClick={() => setSocialSubTab('social')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                      socialSubTab === 'social' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    <Megaphone className="w-3.5 h-3.5" />
                    {en ? 'Social Feed & Bug Reports' : 'โซเชียลและรายงานบั๊ก'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSocialSubTab('debug')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                      socialSubTab === 'debug' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    <Bug className="w-3.5 h-3.5" />
                    {en ? `System Debug & Logs (${errorLogs.length})` : `ตรวจสอบระบบและ Error (${errorLogs.length})`}
                  </button>
                </div>

                {socialSubTab === 'social' ? (
                  <AdminSocialTab
                    lang={adminLang}
                    serverUnlocked={Boolean(status?.adminUnlocked)}
                    busy={busy}
                    currentAnnouncement={currentAnnouncement}
                    serverChat={overview?.chat || []}
                    serverMarket={overview?.market || []}
                    socialPosts={socialPosts}
                    bugReports={bugReports}
                    onBroadcastAnnouncement={handleBroadcastAnnouncement}
                    onDeleteSocialPost={(postId) => onDeleteSocialPost?.(postId)}
                    onTogglePinSocialPost={(postId) => onTogglePinSocialPost?.(postId)}
                    onCreateOfficialPost={(caption) => onCreateOfficialPost?.(caption)}
                    onDeleteServerChat={handleDeleteServerChat}
                    onDeleteServerMarket={handleDeleteServerMarket}
                    onUpdateBugStatus={(id, st) => onUpdateBugStatus?.(id, st)}
                    onReplyBugReport={(id, text) => onReplyBugReport?.(id, text)}
                    onToast={onToast}
                  />
                ) : (
                  <AdminDebugTab
                    lang={adminLang}
                    farmState={farmState}
                    errorLogs={errorLogs}
                    bugReports={bugReports}
                    onClearLogs={() => onClearDebugLogs?.()}
                    onUpdateBugStatus={(id, st) => onUpdateBugStatus?.(id, st)}
                    onReplyBugReport={(id, text) => onReplyBugReport?.(id, text)}
                    onUnlockAllAreas={() => onUnlockAllAreas?.()}
                    onToggleZone={(zoneId, unlock) => onToggleZone?.(zoneId, unlock)}
                    onGrantExpansionMaterial={
                      onInjectItem
                        ? (id: MaterialId, qty: number) => {
                            const res = onInjectItem({
                              kind: 'material',
                              id,
                              qty,
                              storage: 'silo',
                            });
                            onToast(res.msg, res.ok ? 'gold' : 'warn');
                          }
                        : undefined
                    }
                    onClearAllDebris={() => onClearAllDebris?.()}
                    onFillAllMachines={() => onFillAllMachines?.()}
                    onRefreshAllOrders={() => onRefreshAllOrders?.()}
                    onImportFullState={(next) => onImportFullState?.(next)}
                    onToast={onToast}
                  />
                )}
              </div>
            ) : null}

            {activeTab === 'studio' ? (
              <AdminStudioTab
                lang={adminLang}
                onSpawnStudioInFarm={onSpawnStudioInFarm}
                onClearStudioInFarm={onClearStudioInFarm}
                onSyncStudioInFarm={onSyncStudioInFarm}
                onUpdateStudioPlacement={onUpdateStudioPlacement}
                onRemoveStudioPlacement={onRemoveStudioPlacement}
                onFocusStudioPlacement={onFocusStudioPlacement}
                onOpenShopTab={onOpenShopTab}
                onToast={onToast}
              />
            ) : null}

            {activeTab === 'audit' ? (
              <AdminAuditLogPanel lang={adminLang} logs={mergedAuditLogs} />
            ) : null}
            </AdminErrorBoundary>
          </main>
        </div>
      </div>
    </div>
  );
};
