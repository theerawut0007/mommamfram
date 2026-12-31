import React, { useEffect, useMemo, useState } from 'react';
import {
  Globe,
  Gift,
  Lock,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { AdminUserRow, MailboxReward } from '../../game/api';
import { MATERIALS, PLACEABLES, PRODUCTS } from '../../game/data';
import { MATERIAL_EN, ORE_INFO } from '../../game/i18n';
import {
  NPC_LUNG_CODE,
  NPC_LUNG_ID,
  NPC_LUNG_USERNAME,
  getUncleCurrentLevel,
  grantNpcUncleMommamItem,
  grantNpcUncleMommamRewards,
} from '../../game/npcFriend';
import { MaterialId, OreId, PlaceableKind, ProductId, SaveState } from '../../game/types';
import {
  GLOBAL_ADMIN_MAILS_STORAGE_KEY,
  MAILBOX_UPDATED_EVENT,
  REGISTERED_PLAYERS_STORAGE_KEY,
  getAllTargetPlayers,
  hasAnyReward,
  loadGlobalAdminMails,
  sanitizeRewards,
  sendLocalGlobalGift,
  sendLocalPersonalGift,
} from '../../shared/localMailbox';
import {
  MOMMANDAY_SET,
  MommandayKind,
  getMommandayBundleRewards,
  isExclusiveDecoration,
} from '../../shared/mommandaySet';
import { AdminLang, adminCopy } from './adminI18n';

type CatalogFilter =
  | 'all'
  | 'crop'
  | 'animal_product'
  | 'processed'
  | 'storage_parts'
  | 'expansion'
  | 'tool'
  | 'ore'
  | 'lure'
  | 'deco';

interface CatalogEntry {
  kind: 'product' | 'material' | 'ore' | 'lure' | 'placeable';
  id: string;
  nameTh: string;
  nameEn: string;
  filter: CatalogFilter;
  storage: 'barn' | 'silo' | 'decor' | 'misc';
}

export interface ActivePlayerInfo {
  id: string;
  username: string;
  displayName: string;
  farmName: string;
  level: number;
  role: 'player' | 'admin';
  friendCode?: string;
}

export const AdminSpawnerTab: React.FC<{
  lang: AdminLang;
  serverUnlocked: boolean;
  serverUsers: AdminUserRow[];
  activePlayer?: ActivePlayerInfo | null;
  adminDisplayName?: string;
  initialTarget?: string;
  onNpcStateChange?: (next: SaveState) => void;
  busy: boolean;
  onInjectLocal: (target: {
    kind: 'product' | 'material' | 'ore' | 'lure' | 'placeable';
    id: string;
    qty: number;
    storage?: 'auto' | 'barn' | 'silo' | 'decor';
  }) => { ok: boolean; msg: string };
  onSendServerGift: (payload: {
    targetUserId: string | 'all';
    title: string;
    body: string;
    rewards: MailboxReward;
    clientId?: string;
  }) => Promise<boolean>;
  onGiftDispatched?: () => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}> = ({
  lang,
  serverUnlocked,
  serverUsers,
  activePlayer,
  adminDisplayName,
  initialTarget,
  onNpcStateChange,
  busy,
  onInjectLocal,
  onSendServerGift,
  onGiftDispatched,
  onToast,
}) => {
  const t = adminCopy(lang);
  const en = lang === 'en';
  const [filter, setFilter] = useState<CatalogFilter>('all');
  const [search, setSearch] = useState('');
  const [playerSearch, setPlayerSearch] = useState('');
  const [qty, setQty] = useState<number>(10);
  const [target, setTarget] = useState<string>(initialTarget || activePlayer?.id || 'all');
  const [storagePref, setStoragePref] = useState<'auto' | 'barn' | 'silo' | 'decor'>('auto');
  const [storageTick, setStorageTick] = useState(0);

  useEffect(() => {
    if (initialTarget) {
      setTarget(initialTarget);
    }
  }, [initialTarget]);

  // Gift mail composer state
  const [mailTitle, setMailTitle] = useState(
    en ? 'Special Gift from Game Master' : 'ของขวัญพิเศษจากผู้ดูแลเกม'
  );
  const [mailBody, setMailBody] = useState(
    en ? 'Thank you for playing Sunnyvale Farm 3D!' : 'ขอบคุณที่ร่วมสนุกใน Sunnyvale Farm 3D!'
  );
  const [mailCoins, setMailCoins] = useState(0);
  const [mailDiamonds, setMailDiamonds] = useState(0);
  const [mailExp, setMailExp] = useState(0);
  const [mailLures, setMailLures] = useState(0);
  const [cartProducts, setCartProducts] = useState<Partial<Record<ProductId, number>>>({});
  const [cartMaterials, setCartMaterials] = useState<Partial<Record<MaterialId, number>>>({});
  const [cartOres, setCartOres] = useState<Partial<Record<OreId, number>>>({});
  const [cartPlaceables, setCartPlaceables] = useState<Partial<Record<PlaceableKind, number>>>({});

  useEffect(() => {
    const bump = () => setStorageTick((v) => v + 1);
    const onStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key === REGISTERED_PLAYERS_STORAGE_KEY ||
        e.key === GLOBAL_ADMIN_MAILS_STORAGE_KEY
      ) {
        bump();
      }
    };
    window.addEventListener(MAILBOX_UPDATED_EVENT, bump);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(MAILBOX_UPDATED_EVENT, bump);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const targetPlayers = useMemo(() => {
    const base = getAllTargetPlayers({
      activePlayer: activePlayer || null,
      serverUsers,
    }).filter((p) => p.id !== NPC_LUNG_ID);
    const npcRow = {
      id: NPC_LUNG_ID,
      username: NPC_LUNG_USERNAME,
      displayName: en ? 'Uncle Mommam [Main NPC]' : 'ลุงมอมแมม [NPC หลัก]',
      farmName: en ? "Uncle Mommam's Farm" : 'ฟาร์มลุงมอมแมม',
      level: getUncleCurrentLevel(),
      role: 'player' as const,
      friendCode: NPC_LUNG_CODE,
      source: 'local' as const,
      lastSeenMs: Date.now(),
    };
    return [npcRow, ...base];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePlayer, serverUsers, storageTick, en]);

  const filteredPlayers = useMemo(() => {
    const q = playerSearch.trim().toLowerCase();
    if (!q) return targetPlayers;
    return targetPlayers.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.username.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.farmName.toLowerCase().includes(q) ||
        (p.friendCode && p.friendCode.toLowerCase().includes(q))
    );
  }, [playerSearch, targetPlayers]);

  const recentGlobalMails = useMemo(
    () => loadGlobalAdminMails().slice(0, 5),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [storageTick]
  );

  const selectedPlayer = useMemo(
    () => (target === 'all' ? null : targetPlayers.find((p) => p.id === target) || null),
    [target, targetPlayers]
  );

  const catalog = useMemo<CatalogEntry[]>(() => {
    const list: CatalogEntry[] = [];
    for (const p of Object.values(PRODUCTS)) {
      list.push({
        kind: 'product',
        id: p.id,
        nameTh: p.name,
        nameEn: p.id.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        filter: p.category,
        storage: p.storage,
      });
    }
    for (const m of Object.values(MATERIALS)) {
      const mFilter: CatalogFilter =
        m.category === 'silo' || m.category === 'barn'
          ? 'storage_parts'
          : m.category === 'expansion'
            ? 'expansion'
            : 'tool';
      list.push({
        kind: 'material',
        id: m.id,
        nameTh: m.name,
        nameEn: MATERIAL_EN[m.id]?.name || m.nameEn || m.name,
        filter: mFilter,
        storage: 'barn',
      });
    }
    for (const oid of ['coal', 'iron', 'silver', 'gold', 'platinum'] as OreId[]) {
      const info = ORE_INFO[oid];
      list.push({
        kind: 'ore',
        id: oid,
        nameTh: info?.nameTh || oid,
        nameEn: info?.nameEn || oid,
        filter: 'ore',
        storage: 'barn',
      });
    }
    list.push({
      kind: 'lure',
      id: 'fishing_lure',
      nameTh: 'เหยื่อตกปลา',
      nameEn: 'Fishing Lure',
      filter: 'lure',
      storage: 'misc',
    });
    for (const pl of Object.values(PLACEABLES)) {
      if (pl.exclusiveAdminOnly || isExclusiveDecoration(pl.kind)) continue;
      list.push({
        kind: 'placeable',
        id: pl.kind,
        nameTh: pl.name,
        nameEn: pl.nameEn || pl.kind.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        filter: 'deco',
        storage: 'decor',
      });
    }
    return list;
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((entry) => {
      if (filter !== 'all' && entry.filter !== filter) return false;
      if (!q) return true;
      return (
        entry.nameTh.toLowerCase().includes(q) ||
        entry.nameEn.toLowerCase().includes(q) ||
        entry.id.toLowerCase().includes(q)
      );
    });
  }, [catalog, filter, search]);

  const handleAddToGiftCart = (entry: CatalogEntry, amount: number) => {
    const cleanQty = Math.max(1, Math.min(9999, Math.round(amount) || 1));
    if (entry.kind === 'product') {
      const pid = entry.id as ProductId;
      setCartProducts((p) => ({ ...p, [pid]: (p[pid] || 0) + cleanQty }));
    } else if (entry.kind === 'material') {
      const mid = entry.id as MaterialId;
      setCartMaterials((p) => ({ ...p, [mid]: (p[mid] || 0) + cleanQty }));
    } else if (entry.kind === 'ore') {
      const oid = entry.id as OreId;
      setCartOres((p) => ({ ...p, [oid]: (p[oid] || 0) + cleanQty }));
    } else if (entry.kind === 'lure') {
      setMailLures((prev) => prev + cleanQty);
    } else if (entry.kind === 'placeable') {
      const pk = entry.id as PlaceableKind;
      setCartPlaceables((p) => ({ ...p, [pk]: (p[pk] || 0) + cleanQty }));
    }
    onToast(
      `${en ? 'Added to gift box' : 'เพิ่มลงแพ็คของขวัญ'} +${cleanQty} ${en ? entry.nameEn : entry.nameTh}`,
      'ok'
    );
  };

  const handleQuickInjectActive = (entry: CatalogEntry, amount: number) => {
    const cleanQty = Math.max(1, Math.min(9999, Math.round(amount) || 1));
    if (target === NPC_LUNG_ID) {
      const npcRes = grantNpcUncleMommamItem({
        kind: entry.kind,
        id: entry.id,
        qty: cleanQty,
        storage: storagePref,
      });
      if (npcRes.ok) {
        onNpcStateChange?.(npcRes.state);
        setStorageTick((v) => v + 1);
      }
      onToast(
        npcRes.ok
          ? `${en ? 'Granted to Uncle Mommam' : 'มอบให้ลุงมอมแมมทันที'} +${cleanQty} ${en ? entry.nameEn : entry.nameTh}`
          : npcRes.msg,
        npcRes.ok ? 'gold' : 'warn'
      );
      return;
    }
    const res = onInjectLocal({
      kind: entry.kind,
      id: entry.id,
      qty: cleanQty,
      storage: storagePref,
    });
    onToast(
      res.ok
        ? `${en ? 'Spawned' : 'เสกเข้าฟาร์มทันที'} +${cleanQty} ${en ? entry.nameEn : entry.nameTh}`
        : res.msg,
      res.ok ? 'gold' : 'warn'
    );
  };

  const clearCart = () => {
    setMailCoins(0);
    setMailDiamonds(0);
    setMailExp(0);
    setMailLures(0);
    setCartProducts({});
    setCartMaterials({});
    setCartOres({});
    setCartPlaceables({});
  };

  const handleSendMail = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawRewards: MailboxReward = {};
    if (mailCoins > 0) rawRewards.coins = Math.round(mailCoins);
    if (mailDiamonds > 0) rawRewards.diamonds = Math.round(mailDiamonds);
    if (mailExp > 0) rawRewards.exp = Math.round(mailExp);
    if (mailLures > 0) rawRewards.lures = Math.round(mailLures);
    if (Object.keys(cartProducts).length > 0) rawRewards.products = cartProducts;
    if (Object.keys(cartMaterials).length > 0) rawRewards.materials = cartMaterials;
    if (Object.keys(cartOres).length > 0) rawRewards.ores = cartOres;
    if (Object.keys(cartPlaceables).length > 0) rawRewards.placeables = cartPlaceables;

    const rewards = sanitizeRewards(rawRewards);
    if (!hasAnyReward(rewards)) {
      onToast(
        en
          ? 'Add at least one reward item or currency.'
          : 'กรุณาเพิ่มไอเทมหรือเงินรางวัลอย่างน้อย 1 อย่าง',
        'warn'
      );
      return;
    }

    const fromName = adminDisplayName || activePlayer?.displayName || 'Game Master';
    const title =
      mailTitle.trim() || (target === 'all' ? 'ของขวัญทั่วเซิร์ฟเวอร์' : 'ของขวัญพิเศษจากผู้ดูแล');
    const body = mailBody.trim();

    if (target === 'all') {
      const localRes = sendLocalGlobalGift({ fromName, title, message: body, rewards });
      if (!localRes.ok) {
        onToast(localRes.error || 'ส่งของขวัญไม่สำเร็จ', 'warn');
        return;
      }
      if (serverUnlocked) {
        await onSendServerGift({
          targetUserId: 'all',
          title,
          body,
          rewards,
          clientId: localRes.mail?.id,
        }).catch(() => false);
      }
      setStorageTick((v) => v + 1);
      onGiftDispatched?.();
      onToast(
        en
          ? `Global gift "${title}" sent to ALL players!`
          : `ส่งของขวัญให้ทุกคนในเกมเรียบร้อย: "${title}"`,
        'gold'
      );
      clearCart();
      return;
    }

    if (target === NPC_LUNG_ID) {
      const npcRes = grantNpcUncleMommamRewards(rewards);
      if (npcRes.ok) {
        onNpcStateChange?.(npcRes.state);
      }
      setStorageTick((v) => v + 1);
      onGiftDispatched?.();
      onToast(
        en
          ? `Granted rewards directly to Uncle Mommam: ${npcRes.summary}`
          : `มอบไอเทม/เงินให้ลุงมอมแมม (npcUncleMommamData) สำเร็จ: ${npcRes.summary}`,
        'gold'
      );
      clearCart();
      return;
    }

    const personalRes = sendLocalPersonalGift(target, {
      fromName,
      title,
      message: body,
      rewards,
    });
    if (!personalRes.ok) {
      onToast(personalRes.error || 'ส่งของขวัญไม่สำเร็จ', 'warn');
      return;
    }

    if (serverUnlocked && serverUsers.some((u) => u.id === target)) {
      await onSendServerGift({
        targetUserId: target,
        title,
        body,
        rewards,
        clientId: personalRes.mail?.id,
      }).catch(() => false);
    }

    setStorageTick((v) => v + 1);
    onGiftDispatched?.();
    const label = selectedPlayer
      ? `${selectedPlayer.displayName} (@${selectedPlayer.username})`
      : target;
    onToast(
      en ? `Gift "${title}" sent to ${label}!` : `ส่งของขวัญ "${title}" ให้ ${label} เรียบร้อยแล้ว!`,
      'gold'
    );
    clearCart();
  };

  const handleGrantMommanday = async (options: {
    kinds: MommandayKind[];
    forceGlobal?: boolean;
    labelTh: string;
    labelEn: string;
  }) => {
    const placeables: Partial<Record<PlaceableKind, number>> = {};
    for (const k of options.kinds) {
      placeables[k] = 1;
    }
    const fromName = adminDisplayName || activePlayer?.displayName || 'Game Master';
    const isGlobal = Boolean(options.forceGlobal || target === 'all');
    const title = isGlobal
      ? en
        ? `Exclusive Gift: ${options.labelEn}`
        : `ของขวัญสุดพิเศษ: ${options.labelTh}`
      : en
        ? `Admin Grant: ${options.labelEn}`
        : `ของขวัญเฉพาะแอดมิน: ${options.labelTh}`;
    const body = en
      ? 'Account-bound golden MOMMANDAY statue(s). Place, move, rotate & store freely (cannot be sold, traded, or deleted).'
      : 'รูปปั้นทองคำชุดพิเศษ MOMMANDAY (ผูกบัญชีถาวร — วาง ย้าย หมุน เก็บเข้าคลังได้อิสระ ห้ามขาย/แลกเปลี่ยน/ลบ)';

    if (isGlobal) {
      const localRes = sendLocalGlobalGift({
        fromName,
        title,
        message: body,
        rewards: { placeables },
      });
      if (!localRes.ok) {
        onToast(localRes.error || (en ? 'Failed to send global gift' : 'ส่งของขวัญให้ทุกคนไม่สำเร็จ'), 'warn');
        return;
      }
      if (serverUnlocked) {
        await onSendServerGift({
          targetUserId: 'all',
          title,
          body,
          rewards: { placeables },
          clientId: localRes.mail?.id,
        }).catch(() => false);
      }
      setStorageTick((v) => v + 1);
      onGiftDispatched?.();
      onToast(
        en
          ? `Sent ${options.labelEn} globally to ALL players!`
          : `ส่ง ${options.labelTh} ให้ผู้เล่นทุกคนเรียบร้อยแล้ว!`,
        'gold'
      );
      return;
    }

    // NPC Uncle Mommam: grant straight into npcUncleMommamData storage
    if (target === NPC_LUNG_ID) {
      const npcRes = grantNpcUncleMommamRewards({ placeables });
      if (npcRes.ok) {
        onNpcStateChange?.(npcRes.state);
      }
      setStorageTick((v) => v + 1);
      onGiftDispatched?.();
      onToast(
        en
          ? `Granted ${options.labelEn} directly to Uncle Mommam's storage!`
          : `มอบ ${options.labelTh} เข้าคลังลุงมอมแมมเรียบร้อยแล้ว!`,
        'gold'
      );
      return;
    }

    // Active player: grant straight into Decoration Storage immediately
    if (activePlayer && target === activePlayer.id) {
      let okCount = 0;
      let lastErr = '';
      for (const kind of options.kinds) {
        const res = onInjectLocal({
          kind: 'placeable',
          id: kind,
          qty: 1,
          storage: 'decor',
        });
        if (res.ok) okCount += 1;
        else lastErr = res.msg;
      }
      if (okCount === 0) {
        onToast(lastErr || (en ? 'Grant failed' : 'ไม่สามารถส่งเข้าคลังได้'), 'warn');
        return;
      }
      setStorageTick((v) => v + 1);
      onGiftDispatched?.();
      onToast(
        en
          ? `Granted ${options.labelEn} (${okCount}) directly to Decoration Storage!`
          : `ส่ง ${options.labelTh} (${okCount} ชิ้น) เข้าคลังของตกแต่งเรียบร้อย!`,
        'gold'
      );
      return;
    }

    // Specific non-active player: deliver via personal mailbox
    const personalRes = sendLocalPersonalGift(target, {
      fromName,
      title,
      message: body,
      rewards: { placeables },
    });
    if (!personalRes.ok) {
      onToast(personalRes.error || (en ? 'Failed to send gift' : 'ส่งของขวัญไม่สำเร็จ'), 'warn');
      return;
    }
    if (serverUnlocked && serverUsers.some((u) => u.id === target)) {
      await onSendServerGift({
        targetUserId: target,
        title,
        body,
        rewards: { placeables },
        clientId: personalRes.mail?.id,
      }).catch(() => false);
    }
    setStorageTick((v) => v + 1);
    onGiftDispatched?.();
    const recipientLabel = selectedPlayer
      ? `${selectedPlayer.displayName} (@${selectedPlayer.username})`
      : target;
    onToast(
      en
        ? `Sent ${options.labelEn} to ${recipientLabel}'s mailbox!`
        : `ส่ง ${options.labelTh} ให้ ${recipientLabel} เรียบร้อยแล้ว!`,
      'gold'
    );
  };

  const hasCart =
    mailCoins > 0 ||
    mailDiamonds > 0 ||
    mailExp > 0 ||
    mailLures > 0 ||
    Object.keys(cartProducts).length > 0 ||
    Object.keys(cartMaterials).length > 0 ||
    Object.keys(cartOres).length > 0 ||
    Object.keys(cartPlaceables).length > 0;

  return (
    <div className="space-y-5">
      {/* 1. Target Player Selector (Search + Clickable Accounts + Send to All) */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              {en ? 'Select Recipient Player' : 'เลือกผู้เล่นปลายทาง'}
            </h3>
            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-mono tabular-nums">
              {targetPlayers.length} {en ? 'accounts' : 'บัญชี'}
            </span>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              data-testid="gm-player-search"
              value={playerSearch}
              onChange={(e) => setPlayerSearch(e.target.value)}
              placeholder={en ? 'Search username, ID, level...' : 'ค้นหาชื่อ, username, ID...'}
              className="w-full pl-8 pr-2.5 py-1.5 rounded-md border border-slate-300 bg-slate-50 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto farm-scroll pr-1">
          {/* Global Broadcast Card */}
          <button
            type="button"
            data-testid="gm-target-all"
            onClick={() => setTarget('all')}
            className={`text-left px-3 py-2.5 rounded-md border transition-colors cursor-pointer flex items-center gap-2.5 ${
              target === 'all'
                ? 'bg-blue-600 text-white border-blue-700 shadow-sm'
                : 'bg-blue-50/70 text-blue-900 border-blue-200 hover:bg-blue-100'
            }`}
          >
            <Globe className="w-4 h-4 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">
                {en ? 'Send to All Players' : 'ส่งให้ทุกคนในเกม'}
              </div>
              <div
                className={`text-[11px] truncate ${target === 'all' ? 'text-blue-100' : 'text-blue-700'}`}
              >
                {en ? 'Global Broadcast Mail' : 'กล่องจดหมายกลาง (globalAdminMails)'}
              </div>
            </div>
          </button>

          {/* Individual Registered Players */}
          {filteredPlayers.map((p) => {
            const isSelected = target === p.id;
            const isActive = activePlayer?.id === p.id || p.source === 'active';
            return (
              <button
                key={p.id}
                type="button"
                data-testid={`gm-target-player-${p.id}`}
                onClick={() => setTarget(p.id)}
                className={`text-left px-3 py-2 rounded-md border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : 'bg-white text-slate-900 border-slate-200 hover:border-slate-400 hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold truncate">{p.displayName}</span>
                    {p.id === NPC_LUNG_ID ? (
                      <span
                        className={`px-1 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                          isSelected ? 'bg-amber-400 text-slate-950' : 'bg-amber-100 text-amber-900 border border-amber-300'
                        }`}
                      >
                        {en ? 'NPC' : 'NPC หลัก'}
                      </span>
                    ) : null}
                    {isActive ? (
                      <span
                        className={`px-1 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                          isSelected ? 'bg-emerald-500 text-white' : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        Active
                      </span>
                    ) : null}
                    {p.role === 'admin' ? (
                      <span
                        className={`px-1 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                          isSelected ? 'bg-amber-400 text-slate-900' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        Admin
                      </span>
                    ) : null}
                  </div>
                  <div
                    className={`text-[11px] font-mono truncate ${
                      isSelected ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    @{p.username} · ID:{p.id}
                  </div>
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 tabular-nums ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  LV.{p.level}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Target Summary Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md bg-slate-50 border border-slate-200 text-xs">
          <div className="flex items-center gap-2 text-slate-700 min-w-0">
            <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            {target === 'all' ? (
              <span className="font-semibold text-blue-800">
                {en
                  ? 'Mode: Global Broadcast Mail (Every player receives once)'
                  : 'ปลายทาง: ส่งให้ผู้เล่นทุกคนในเกม (รับได้คนละ 1 ครั้ง)'}
              </span>
            ) : selectedPlayer ? (
              <span className="truncate">
                {en ? 'Recipient: ' : 'ปลายทาง: '}
                <strong className="text-slate-900">{selectedPlayer.displayName}</strong>{' '}
                <span className="font-mono text-slate-500">
                  (@{selectedPlayer.username} · ID:{selectedPlayer.id} · LV.{selectedPlayer.level})
                </span>
              </span>
            ) : (
              <span className="font-mono text-slate-700">ID: {target}</span>
            )}
          </div>
          <select
            value={storagePref}
            onChange={(e) => setStoragePref(e.target.value as typeof storagePref)}
            className="px-2 py-1 rounded border border-slate-300 bg-white text-[11px] font-medium text-slate-800"
            title={t.targetStorage}
          >
            <option value="auto">{en ? 'Quick Inject: Auto' : 'เสกทันที: อัตโนมัติ'}</option>
            <option value="barn">{en ? 'Quick Inject: Barn' : 'เสกทันที: โรงนา'}</option>
            <option value="silo">{en ? 'Quick Inject: Silo' : 'เสกทันที: ยุ้งฉาง'}</option>
            <option value="decor">{en ? 'Quick Inject: Decor' : 'เสกทันที: ของตกแต่ง'}</option>
          </select>
        </div>
      </section>

      {/* 1.5 Exclusive Admin-Only MOMMANDAY 9-Letter Statue Set */}
      <section
        data-testid="gm-mommanday-section"
        className="bg-amber-50/90 border-2 border-amber-300 rounded-lg p-4 space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
              <h3 className="text-sm font-bold text-amber-950">
                {en
                  ? 'Grant Exclusive Letters: "MOMMANDAY" (9 Pieces)'
                  : 'ส่งรูปปั้นทองคำชุดพิเศษ "MOMMANDAY" (ครบ 9 ตัวอักษร)'}
              </h3>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 text-[10px] font-bold">
                <Lock className="w-2.5 h-2.5" />
                {en ? 'Admin Only • Account-Bound' : 'เฉพาะแอดมิน • ห้ามขาย/ลบ'}
              </span>
            </div>
            <p className="text-[11px] text-amber-900/80">
              {en
                ? 'Hidden from all shops, mystery boxes, and P2P trades. Grant any single letter or the full 9-piece M-O-M-M-A-N-D-A-Y bundle.'
                : 'ซ่อนจากร้านค้า กล่องสุ่ม และตลาดแลกเปลี่ยนทั้งหมด เลือกส่งทีละตัว หรือส่งเหมาชุด M-O-M-M-A-N-D-A-Y ครบ 9 ตัวได้ทันที'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="gm-mommanday-grant-bundle"
              disabled={busy}
              onClick={() =>
                handleGrantMommanday({
                  kinds: MOMMANDAY_SET.map((s) => s.kind),
                  labelTh: 'ชุด MOMMANDAY ครบ 9 ตัว',
                  labelEn: 'Full MOMMANDAY Set (9 Statues)',
                })
              }
              className="px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 shadow-sm"
            >
              <Gift className="w-3.5 h-3.5" />
              {target === 'all'
                ? en
                  ? 'Grant Full Bundle (9) to ALL'
                  : 'ส่งครบ 9 ตัวให้ทุกคน'
                : activePlayer && target === activePlayer.id
                  ? en
                    ? 'Grant Full Bundle (9) to Storage'
                    : 'เสกครบ 9 ตัวเข้าคลังทันที'
                  : en
                    ? 'Grant Full Bundle (9)'
                    : 'ส่งครบ 9 ตัวให้ผู้เล่น'}
            </button>
            {target !== 'all' ? (
              <button
                type="button"
                data-testid="gm-mommanday-grant-global"
                disabled={busy}
                onClick={() =>
                  handleGrantMommanday({
                    kinds: Object.keys(getMommandayBundleRewards(1)) as MommandayKind[],
                    forceGlobal: true,
                    labelTh: 'ชุด MOMMANDAY ครบ 9 ตัว',
                    labelEn: 'Full MOMMANDAY Set (9 Statues)',
                  })
                }
                className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 shadow-sm"
              >
                <Globe className="w-3.5 h-3.5" />
                {en ? 'Broadcast All 9' : 'ส่งทั้ง 9 ให้ทุกคน'}
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
          {MOMMANDAY_SET.map((statue) => (
            <div
              key={statue.kind}
              className="rounded-lg bg-white border border-amber-300/90 p-2 flex flex-col items-center text-center gap-1.5 shadow-sm"
            >
              <div
                className="w-10 h-10 rounded-lg border-2 border-amber-500 flex items-center justify-center font-black text-xl text-amber-950 shadow-inner"
                style={{
                  background: `linear-gradient(145deg, #fef08a 0%, #f5b82e 65%, #d97706 100%)`,
                }}
              >
                {statue.letter}
              </div>
              <div className="min-w-0 w-full">
                <div className="text-[11px] font-bold text-slate-900 truncate">
                  {en ? statue.animalEn : statue.animalTh}
                </div>
                <div className="text-[9px] text-amber-800 truncate">
                  {en ? statue.poseLabelEn : statue.poseLabelTh}
                </div>
                <div className="text-[9px] font-mono text-slate-400 truncate">
                  {statue.kind.replace('mommanday_', '#')}
                </div>
              </div>
              <button
                type="button"
                data-testid={`gm-mommanday-send-${statue.kind}`}
                disabled={busy}
                onClick={() =>
                  handleGrantMommanday({
                    kinds: [statue.kind],
                    labelTh: statue.nameTh,
                    labelEn: statue.nameEn,
                  })
                }
                className="w-full px-1.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-semibold cursor-pointer disabled:opacity-40"
              >
                {target === 'all'
                  ? en
                    ? 'Send All'
                    : 'ส่งทุกคน'
                  : activePlayer && target === activePlayer.id
                    ? en
                      ? 'Grant +1'
                      : 'เสก +1'
                    : en
                      ? 'Send +1'
                      : 'ส่ง +1'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Multi-Item Gift Builder Catalog */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            {en ? 'Pick Items for Gift Package' : 'เลือกไอเทมใส่กล่องของขวัญ'}
          </h3>
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-slate-600">{t.quantity}:</span>
            {[1, 10, 50, 100].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setQty(preset)}
                className={`px-2 py-1 rounded-md text-xs font-mono font-medium border cursor-pointer tabular-nums ${
                  qty === preset
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                +{preset}
              </button>
            ))}
            <input
              type="number"
              min={1}
              max={9999}
              value={qty}
              onChange={(e) => setQty(Math.max(1, Math.min(9999, Number(e.target.value) || 1)))}
              className="w-16 px-2 py-1 rounded-md border border-slate-300 bg-white text-xs font-mono tabular-nums text-center"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              data-testid="gm-spawner-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                en
                  ? 'Search crops, nails, planks, tools, lures, ores, decor...'
                  : 'ค้นหาพืช, ตะปู, ไม้กระดาน, เครื่องมือ, เหยื่อ, แร่, ของตกแต่ง...'
              }
              className="w-full pl-9 pr-3 py-2 rounded-md border border-slate-300 bg-slate-50 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                ['all', en ? 'All' : 'ทั้งหมด'],
                ['crop', en ? 'Crops' : 'พืชไร่'],
                ['animal_product', en ? 'Animal Goods' : 'ผลผลิตสัตว์'],
                ['processed', en ? 'Crafted' : 'แปรรูป'],
                ['storage_parts', en ? 'Barn/Silo Parts' : 'วัสดุโรงนา/ยุ้ง'],
                ['expansion', en ? 'Expansion' : 'ขยายที่ดิน'],
                ['tool', en ? 'Tools' : 'เครื่องมือ'],
                ['ore', en ? 'Ores' : 'แร่เหมือง'],
                ['lure', en ? 'Lures' : 'เหยื่อตกปลา'],
                ['deco', en ? 'Decorations' : 'ของตกแต่ง'],
              ] as Array<[CatalogFilter, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-64 overflow-y-auto farm-scroll pr-1">
          {filtered.length === 0 ? (
            <div className="col-span-full py-8 text-center text-xs text-slate-500">{t.empty}</div>
          ) : (
            filtered.map((entry) => (
              <div
                key={`${entry.kind}_${entry.id}`}
                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-md border border-slate-200 hover:border-slate-300 bg-white"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {en ? entry.nameEn : entry.nameTh}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono truncate">
                    {entry.id} · {entry.storage}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    data-testid={`gm-add-gift-${entry.kind}-${entry.id}`}
                    onClick={() => handleAddToGiftCart(entry, qty)}
                    title={en ? 'Add to gift mail package' : 'เพิ่มลงกล่องของขวัญ'}
                    className="px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-mono font-medium flex items-center gap-0.5 cursor-pointer tabular-nums"
                  >
                    <Plus className="w-3 h-3" />
                    {qty}
                  </button>
                  {activePlayer && target === activePlayer.id ? (
                    <button
                      type="button"
                      data-testid={`gm-spawn-${entry.kind}-${entry.id}`}
                      onClick={() => handleQuickInjectActive(entry, qty)}
                      title={en ? 'Instant spawn into active farm' : 'เสกเข้าฟาร์มปัจจุบันทันที'}
                      className="p-1 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 3. Gift Mail Composer & Send Action */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gift className="w-4 h-4 text-amber-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              {target === 'all'
                ? en
                  ? 'Global Broadcast Gift Mail'
                  : 'ส่งของขวัญให้ทุกคนในเกม'
                : en
                  ? 'Personal Gift Mail Package'
                  : 'กล่องของขวัญรายบุคคล'}
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            {target === 'all' ? 'globalAdminMails' : `playerMailbox_${target}`}
          </span>
        </div>

        <form onSubmit={handleSendMail} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">{t.mailSubject}</span>
              <input
                type="text"
                data-testid="gm-mail-title"
                maxLength={80}
                value={mailTitle}
                onChange={(e) => setMailTitle(e.target.value)}
                className="w-full px-3 py-1.5 rounded-md border border-slate-300 text-xs text-slate-900"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">{t.mailMessage}</span>
              <input
                type="text"
                data-testid="gm-mail-body"
                maxLength={280}
                value={mailBody}
                onChange={(e) => setMailBody(e.target.value)}
                className="w-full px-3 py-1.5 rounded-md border border-slate-300 text-xs text-slate-900"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">{t.coins}</span>
              <input
                type="number"
                data-testid="gm-mail-coins"
                min={0}
                value={mailCoins}
                onChange={(e) => setMailCoins(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs font-mono tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">{t.diamonds}</span>
              <input
                type="number"
                data-testid="gm-mail-diamonds"
                min={0}
                value={mailDiamonds}
                onChange={(e) => setMailDiamonds(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs font-mono tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">{t.exp}</span>
              <input
                type="number"
                data-testid="gm-mail-exp"
                min={0}
                value={mailExp}
                onChange={(e) => setMailExp(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs font-mono tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">
                {en ? 'Fishing Lures' : 'เหยื่อตกปลา'}
              </span>
              <input
                type="number"
                data-testid="gm-mail-lures"
                min={0}
                value={mailLures}
                onChange={(e) => setMailLures(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs font-mono tabular-nums"
              />
            </label>
          </div>

          <div className="p-3 rounded-md bg-slate-50 border border-slate-200 min-h-[46px] flex flex-wrap items-center gap-1.5">
            {!hasCart ? (
              <span className="text-xs text-slate-500">{t.cartEmpty}</span>
            ) : (
              <>
                {mailCoins > 0 ? (
                  <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-xs font-mono text-amber-900">
                    +{mailCoins.toLocaleString()} {t.coins}
                  </span>
                ) : null}
                {mailDiamonds > 0 ? (
                  <span className="px-2 py-0.5 rounded bg-sky-100 border border-sky-300 text-xs font-mono text-sky-900">
                    +{mailDiamonds.toLocaleString()} {t.diamonds}
                  </span>
                ) : null}
                {mailExp > 0 ? (
                  <span className="px-2 py-0.5 rounded bg-lime-100 border border-lime-300 text-xs font-mono text-lime-900">
                    +{mailExp.toLocaleString()} EXP
                  </span>
                ) : null}
                {mailLures > 0 ? (
                  <span className="px-2 py-0.5 rounded bg-cyan-100 border border-cyan-300 text-xs font-mono text-cyan-900">
                    +{mailLures.toLocaleString()} {en ? 'Lures' : 'เหยื่อ'}
                  </span>
                ) : null}
                {Object.entries(cartProducts).map(([id, n]) => (
                  <div
                    key={`p_${id}`}
                    className="px-2 py-0.5 rounded bg-white border border-slate-300 text-xs text-slate-800 inline-flex items-center gap-1"
                  >
                    <span>{PRODUCTS[id as ProductId]?.name || id}</span>
                    <input
                      type="number"
                      min={1}
                      max={9999}
                      value={n || 1}
                      onChange={(e) => {
                        const val = Math.max(1, Math.min(9999, Math.round(Number(e.target.value) || 1)));
                        setCartProducts((prev) => ({ ...prev, [id as ProductId]: val }));
                      }}
                      className="w-12 px-1 py-0 text-center font-mono border border-slate-200 rounded"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setCartProducts((prev) => {
                          const c = { ...prev };
                          delete c[id as ProductId];
                          return c;
                        })
                      }
                      className="cursor-pointer"
                    >
                      <X className="w-3 h-3 text-slate-400 hover:text-red-500" />
                    </button>
                  </div>
                ))}
                {Object.entries(cartMaterials).map(([id, n]) => (
                  <div
                    key={`m_${id}`}
                    className="px-2 py-0.5 rounded bg-white border border-slate-300 text-xs text-slate-800 inline-flex items-center gap-1"
                  >
                    <span>{MATERIALS[id as MaterialId]?.name || id}</span>
                    <input
                      type="number"
                      min={1}
                      max={9999}
                      value={n || 1}
                      onChange={(e) => {
                        const val = Math.max(1, Math.min(9999, Math.round(Number(e.target.value) || 1)));
                        setCartMaterials((prev) => ({ ...prev, [id as MaterialId]: val }));
                      }}
                      className="w-12 px-1 py-0 text-center font-mono border border-slate-200 rounded"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setCartMaterials((prev) => {
                          const c = { ...prev };
                          delete c[id as MaterialId];
                          return c;
                        })
                      }
                      className="cursor-pointer"
                    >
                      <X className="w-3 h-3 text-slate-400 hover:text-red-500" />
                    </button>
                  </div>
                ))}
                {Object.entries(cartOres).map(([id, n]) => (
                  <div
                    key={`o_${id}`}
                    className="px-2 py-0.5 rounded bg-white border border-slate-300 text-xs text-slate-800 inline-flex items-center gap-1"
                  >
                    <span>{ORE_INFO[id]?.nameTh || id}</span>
                    <input
                      type="number"
                      min={1}
                      max={9999}
                      value={n || 1}
                      onChange={(e) => {
                        const val = Math.max(1, Math.min(9999, Math.round(Number(e.target.value) || 1)));
                        setCartOres((prev) => ({ ...prev, [id as OreId]: val }));
                      }}
                      className="w-12 px-1 py-0 text-center font-mono border border-slate-200 rounded"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setCartOres((prev) => {
                          const c = { ...prev };
                          delete c[id as OreId];
                          return c;
                        })
                      }
                      className="cursor-pointer"
                    >
                      <X className="w-3 h-3 text-slate-400 hover:text-red-500" />
                    </button>
                  </div>
                ))}
                {Object.entries(cartPlaceables).map(([id, n]) => (
                  <div
                    key={`d_${id}`}
                    className="px-2 py-0.5 rounded bg-white border border-slate-300 text-xs text-slate-800 inline-flex items-center gap-1"
                  >
                    <span>{PLACEABLES[id as PlaceableKind]?.name || id}</span>
                    <input
                      type="number"
                      min={1}
                      max={9999}
                      value={n || 1}
                      onChange={(e) => {
                        const val = Math.max(1, Math.min(9999, Math.round(Number(e.target.value) || 1)));
                        setCartPlaceables((prev) => ({ ...prev, [id as PlaceableKind]: val }));
                      }}
                      className="w-12 px-1 py-0 text-center font-mono border border-slate-200 rounded"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setCartPlaceables((prev) => {
                          const c = { ...prev };
                          delete c[id as PlaceableKind];
                          return c;
                        })
                      }
                      className="cursor-pointer"
                    >
                      <X className="w-3 h-3 text-slate-400 hover:text-red-500" />
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {hasCart ? (
              <button
                type="button"
                onClick={clearCart}
                className="px-3 py-1.5 rounded-md border border-slate-300 text-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t.clearCart}
              </button>
            ) : null}
            <button
              type="submit"
              data-testid="gm-send-gift-submit"
              disabled={busy}
              className={`px-4 py-2 rounded-md text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                target === 'all' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-slate-900 hover:bg-slate-800'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              {target === 'all'
                ? en
                  ? 'Send to All Players'
                  : 'ส่งให้ทุกคนในเกม'
                : en
                  ? 'Send Gift'
                  : 'ส่งของให้ผู้เล่น'}
            </button>
          </div>
        </form>
      </section>

      {/* 4. Recent Global Broadcast Mails */}
      {recentGlobalMails.length > 0 ? (
        <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Globe className="w-3.5 h-3.5 text-blue-600" />
            {en ? 'Recent Global Broadcast Gifts' : 'ประวัติของขวัญที่ส่งให้ทุกคนล่าสุด'}
          </div>
          <div className="space-y-1.5">
            {recentGlobalMails.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-slate-50 border border-slate-200 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">{m.title}</div>
                  <div className="text-[11px] text-slate-500 truncate">{m.message || m.body}</div>
                </div>
                <span className="text-[10px] font-mono text-slate-500 shrink-0">
                  {new Date(m.timestamp || m.createdAtMs).toLocaleTimeString('th-TH', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
};
