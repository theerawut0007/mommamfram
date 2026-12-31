import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Fish,
  Gem,
  Gift,
  Mail,
  PackageCheck,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AuthUserProfile,
  MailboxMessage,
  MailboxReward,
  claimAllMailbox,
  claimMailboxMessage,
  deleteMailboxMessage,
  fetchMailbox,
} from '../game/api';
import { MATERIALS, PLACEABLES, PRODUCTS, isEventPlaceable } from '../game/data';
import { ORE_INFO } from '../game/i18n';
import { MaterialId, OreId, PlaceableKind, ProductId } from '../game/types';
import {
  GLOBAL_ADMIN_MAILS_STORAGE_KEY,
  MAILBOX_UPDATED_EVENT,
  claimAllLocalMailboxMessages,
  claimLocalMailboxMessage,
  claimedMailIdsKey,
  deleteLocalMailboxMessage,
  getMergedLocalMailbox,
  hasAnyReward,
  mergeMailboxRewards,
  playerMailboxKey,
} from '../shared/localMailbox';
import { CoinIcon, DiamondIcon, MaterialIcon, ProductIcon, StarIcon } from './Icons';

function renderRewardChips(rewards: MailboxReward) {
  const chips: React.ReactNode[] = [];

  if (rewards.coins && rewards.coins > 0) {
    chips.push(
      <span
        key="coins"
        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#fff3bf] border border-[#d97706] text-[11px] font-bold text-[#613d00] tabular-nums"
      >
        <CoinIcon className="w-3.5 h-3.5" />+{rewards.coins.toLocaleString()}
      </span>
    );
  }
  if (rewards.diamonds && rewards.diamonds > 0) {
    chips.push(
      <span
        key="diamonds"
        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#e0f2fe] border border-[#0284c7] text-[11px] font-bold text-[#075985] tabular-nums"
      >
        <DiamondIcon className="w-3.5 h-3.5" />+{rewards.diamonds.toLocaleString()}
      </span>
    );
  }
  if (rewards.exp && rewards.exp > 0) {
    chips.push(
      <span
        key="exp"
        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#ecfccb] border border-[#65a30d] text-[11px] font-bold text-[#365314] tabular-nums"
      >
        <StarIcon className="w-3.5 h-3.5" />+{rewards.exp.toLocaleString()} EXP
      </span>
    );
  }
  if (rewards.level && rewards.level > 0) {
    chips.push(
      <span
        key="level"
        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#ede9fe] border border-[#7c3aed] text-[11px] font-bold text-[#4c1d95] tabular-nums"
      >
        <Sparkles className="w-3.5 h-3.5" />LV.{rewards.level}
      </span>
    );
  }
  if (rewards.lures && rewards.lures > 0) {
    chips.push(
      <span
        key="lures"
        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#e0f2fe] border border-[#0369a1] text-[11px] font-bold text-[#0c4a6e] tabular-nums"
      >
        <Fish className="w-3.5 h-3.5" />
        เหยื่อตกปลา ×{rewards.lures.toLocaleString()}
      </span>
    );
  }
  if (rewards.products) {
    for (const [k, qty] of Object.entries(rewards.products)) {
      const pid = k as ProductId;
      const def = PRODUCTS[pid];
      if (!def || !qty) continue;
      chips.push(
        <span
          key={`p_${pid}`}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#fff8ea] border border-[#c8a372] text-[11px] font-bold text-[#3d2614] tabular-nums"
        >
          <ProductIcon id={pid} className="w-4 h-4" />
          {def.name} ×{qty}
        </span>
      );
    }
  }
  if (rewards.materials) {
    for (const [k, qty] of Object.entries(rewards.materials)) {
      const mid = k as MaterialId;
      const def = MATERIALS[mid];
      if (!def || !qty) continue;
      chips.push(
        <span
          key={`m_${mid}`}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#f3e5cb] border border-[#b58955] text-[11px] font-bold text-[#3d2614] tabular-nums"
        >
          <MaterialIcon id={mid} className="w-4 h-4" />
          {def.name} ×{qty}
        </span>
      );
    }
  }
  if (rewards.ores) {
    for (const [k, qty] of Object.entries(rewards.ores)) {
      const oid = k as OreId;
      const info = ORE_INFO[oid];
      if (!qty) continue;
      chips.push(
        <span
          key={`o_${oid}`}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#f1f5f9] border border-[#64748b] text-[11px] font-bold text-[#1e293b] tabular-nums"
        >
          <Gem className="w-3.5 h-3.5" style={{ color: info?.color || '#475569' }} />
          {info?.nameTh || oid} ×{qty}
        </span>
      );
    }
  }
  if (rewards.placeables) {
    for (const [k, qty] of Object.entries(rewards.placeables)) {
      const pk = k as PlaceableKind;
      const def = PLACEABLES[pk];
      if (!def || !qty) continue;
      const isEvent = isEventPlaceable(pk);
      chips.push(
        <span
          key={`d_${pk}`}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold tabular-nums ${
            isEvent
              ? 'bg-[#ffe4e6] border-[#e11d48] text-[#881337]'
              : 'bg-[#dcfce7] border-[#16a34a] text-[#14532d]'
          }`}
        >
          <Gift className="w-3.5 h-3.5" />
          {def.name} ×{qty}
          {isEvent ? <span className="text-[9px] px-1 rounded bg-[#e11d48] text-white">กิจกรรม</span> : null}
        </span>
      );
    }
  }

  return chips;
}

export const MailboxModal: React.FC<{
  user: AuthUserProfile | null;
  mailboxUserId?: string;
  onClose: () => void;
  onOpenAccount?: () => void;
  onClaimRewards: (rewards: MailboxReward) => void;
  onUnreadCountChange: (count: number) => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}> = ({ user, mailboxUserId = 'local_player', onClose, onClaimRewards, onUnreadCountChange, onToast }) => {
  const [messages, setMessages] = useState<MailboxMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const serverIdsRef = useRef<Set<string>>(new Set());
  const bothIdsRef = useRef<Set<string>>(new Set());
  const serverAllUnclaimedRef = useRef<Set<string>>(new Set());

  const applyMergedMessages = useCallback(
    (localMessages: MailboxMessage[], serverMessages: MailboxMessage[]) => {
      const localIds = new Set(localMessages.map((m) => m.id));
      const both = new Set<string>();
      const srvUnclaimed = new Set<string>();
      for (const sm of serverMessages) {
        if (localIds.has(sm.id)) both.add(sm.id);
        if (sm.claimedAtMs === null) srvUnclaimed.add(sm.id);
      }
      bothIdsRef.current = both;
      serverAllUnclaimedRef.current = srvUnclaimed;
      const serverOnly = serverMessages.filter((m) => !localIds.has(m.id));
      serverIdsRef.current = new Set(serverOnly.map((m) => m.id));
      const merged = [...localMessages, ...serverOnly].sort((a, b) => b.createdAtMs - a.createdAtMs);
      const unread = merged.filter((m) => m.claimedAtMs === null).length;
      setMessages(merged);
      onUnreadCountChange(unread);
      return { merged, unread };
    },
    [onUnreadCountChange]
  );

  const reload = useCallback(
    async (withSpinner = true) => {
      const local = getMergedLocalMailbox(mailboxUserId);
      // Immediately render local + global admin mails with zero latency
      applyMergedMessages(local.messages, []);

      if (!user) return;
      if (withSpinner) setLoading(true);
      try {
        const res = await fetchMailbox();
        if (res.ok) {
          applyMergedMessages(getMergedLocalMailbox(mailboxUserId).messages, res.data.messages);
        }
      } catch {
        // Keep local mailbox visible even if backend is offline
      } finally {
        if (withSpinner) setLoading(false);
      }
    },
    [applyMergedMessages, mailboxUserId, user]
  );

  useEffect(() => {
    reload(true);
  }, [reload]);

  // Live refresh when an Admin sends a gift or another tab updates localStorage
  useEffect(() => {
    const onMailboxUpdated = () => {
      reload(false);
    };
    const onStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key === GLOBAL_ADMIN_MAILS_STORAGE_KEY ||
        e.key === playerMailboxKey(mailboxUserId) ||
        e.key === claimedMailIdsKey(mailboxUserId)
      ) {
        reload(false);
      }
    };
    window.addEventListener(MAILBOX_UPDATED_EVENT, onMailboxUpdated);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(MAILBOX_UPDATED_EVENT, onMailboxUpdated);
      window.removeEventListener('storage', onStorage);
    };
  }, [mailboxUserId, reload]);

  const unclaimedCount = messages.filter((m) => m.claimedAtMs === null).length;

  const handleClaim = async (msg: MailboxMessage) => {
    setBusyId(msg.id);
    try {
      const isServerOnly = serverIdsRef.current.has(msg.id);
      if (!isServerOnly) {
        const res = claimLocalMailboxMessage(mailboxUserId, msg.id);
        if (res.ok) {
          onClaimRewards(res.rewards);
          if (user && bothIdsRef.current.has(msg.id)) {
            await claimMailboxMessage(msg.id).catch(() => null);
            serverAllUnclaimedRef.current.delete(msg.id);
          }
          const serverOnlyMsgs = messages.filter((m) => serverIdsRef.current.has(m.id));
          applyMergedMessages(res.messages, serverOnlyMsgs);
          onToast(`รับของรางวัล "${msg.title}" เรียบร้อยแล้ว!`, 'gold');
        } else {
          onToast(res.error || 'ไม่สามารถรับของรางวัลได้', 'warn');
          reload(false);
        }
        return;
      }

      const res = await claimMailboxMessage(msg.id);
      if (res.ok) {
        onClaimRewards(res.data.rewards);
        applyMergedMessages(getMergedLocalMailbox(mailboxUserId).messages, res.data.messages);
        onToast(`รับของรางวัล "${msg.title}" เรียบร้อยแล้ว!`, 'gold');
      } else {
        onToast(res.error, 'warn');
        reload(false);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleClaimAll = async () => {
    setBusyId('__all__');
    try {
      const rewardBundles: MailboxReward[] = [];
      let totalClaimed = 0;

      const localUnclaimed = getMergedLocalMailbox(mailboxUserId).messages.filter(
        (m) => m.claimedAtMs === null
      );
      if (localUnclaimed.length > 0) {
        const localRes = claimAllLocalMailboxMessages(mailboxUserId);
        if (localRes.ok) {
          rewardBundles.push(localRes.rewards);
          totalClaimed += localRes.claimedCount;
        }
      }

      const hasServerOnlyUnclaimed = messages.some(
        (m) => serverIdsRef.current.has(m.id) && m.claimedAtMs === null
      );
      const hasSharedServerUnclaimed = Array.from(serverAllUnclaimedRef.current).some((id) =>
        bothIdsRef.current.has(id)
      );
      let serverMessages: MailboxMessage[] = messages.filter((m) => serverIdsRef.current.has(m.id));
      if (user && (hasServerOnlyUnclaimed || hasSharedServerUnclaimed)) {
        const srvRes = await claimAllMailbox();
        if (srvRes.ok) {
          // Only add server-only rewards (shared IDs were already included from local claim)
          if (hasServerOnlyUnclaimed && !hasSharedServerUnclaimed) {
            rewardBundles.push(srvRes.data.rewards);
            totalClaimed += srvRes.data.claimedCount;
          } else if (hasServerOnlyUnclaimed && hasSharedServerUnclaimed) {
            const localUnclaimedIds = new Set(localUnclaimed.map((m) => m.id));
            const serverOnlyJustClaimed = serverMessages.filter(
              (m) => m.claimedAtMs === null && !localUnclaimedIds.has(m.id)
            );
            rewardBundles.push(mergeMailboxRewards(serverOnlyJustClaimed.map((m) => m.rewards)));
            totalClaimed += serverOnlyJustClaimed.length;
          }
          serverMessages = srvRes.data.messages;
        }
      }

      const mergedRewards = mergeMailboxRewards(rewardBundles);
      if (totalClaimed > 0 && hasAnyReward(mergedRewards)) {
        onClaimRewards(mergedRewards);
        onToast(`รับของรางวัลทั้งหมด ${totalClaimed} ฉบับเรียบร้อย!`, 'gold');
      } else {
        onToast('ไม่มีของขวัญค้างรับ', 'warn');
      }

      applyMergedMessages(getMergedLocalMailbox(mailboxUserId).messages, serverMessages);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (msg: MailboxMessage) => {
    setBusyId(msg.id);
    try {
      const isServerOnly = serverIdsRef.current.has(msg.id);
      if (!isServerOnly) {
        const res = deleteLocalMailboxMessage(mailboxUserId, msg.id);
        if (res.ok) {
          if (user && bothIdsRef.current.has(msg.id)) {
            await deleteMailboxMessage(msg.id).catch(() => null);
            bothIdsRef.current.delete(msg.id);
          }
          const serverOnlyMsgs = messages.filter((m) => serverIdsRef.current.has(m.id));
          applyMergedMessages(res.messages, serverOnlyMsgs);
          onToast('ลบข้อความแล้ว', 'ok');
        } else {
          onToast(res.error || 'ลบข้อความไม่สำเร็จ', 'warn');
        }
        return;
      }

      const res = await deleteMailboxMessage(msg.id);
      if (res.ok) {
        applyMergedMessages(getMergedLocalMailbox(mailboxUserId).messages, res.data.messages);
        onToast('ลบข้อความแล้ว', 'ok');
      } else {
        onToast(res.error, 'warn');
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pb-20 bg-[#2b1a0c]/55 pointer-events-auto">
      <div className="wood-panel rounded-2xl w-full max-w-2xl max-h-[82vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#6b4226] border-b-2 border-[#472812] text-[#fff8ea]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#f5b638] text-[#3d2614] flex items-center justify-center border-2 border-[#fff3c4]">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold leading-tight">กล่องข้อความ & พัสดุ</h2>
              <p className="text-[11px] text-[#f0dec0]">
                {unclaimedCount > 0
                  ? `มีของขวัญรอรับ ${unclaimedCount} ฉบับ`
                  : 'รับของขวัญและประกาศพิเศษจากผู้ดูแลระบบได้ที่นี่'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => reload(true)}
              title="รีเฟรชกล่องข้อความ"
              className="w-8 h-8 rounded-lg bg-[#8c5a34] hover:bg-[#a1693e] text-white flex items-center justify-center cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดกล่องข้อความ"
              className="w-8 h-8 rounded-lg bg-[#d9534f] border-2 border-[#6e1f1c] text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[3]" />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto farm-scroll flex-1 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-[#5c391b]">
              ทั้งหมด {messages.length} ฉบับ · รอรับ {unclaimedCount} ฉบับ
            </div>
            {unclaimedCount > 0 ? (
              <button
                type="button"
                data-testid="btn-mailbox-claim-all"
                disabled={busyId !== null}
                onClick={handleClaimAll}
                className="green-btn px-3.5 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <PackageCheck className="w-4 h-4" />
                {busyId === '__all__' ? 'กำลังรับของ...' : `รับทั้งหมด (${unclaimedCount})`}
              </button>
            ) : null}
          </div>

          {loading && messages.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#7a5638]">กำลังเปิดกล่องข้อความ...</div>
          ) : messages.length === 0 ? (
            <div className="py-12 rounded-xl bg-[#fff8ea] border-2 border-dashed border-[#c8a372] text-center space-y-1">
              <Gift className="w-9 h-9 text-[#c4a173] mx-auto" />
              <div className="text-sm font-bold text-[#5c391b]">ยังไม่มีข้อความหรือพัสดุในขณะนี้</div>
              <div className="text-[11px] text-[#7a5638]">ของขวัญที่แอดมินแจกจะมาส่งที่กล่องนี้ทันที</div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {messages.map((msg) => {
                const claimed = msg.claimedAtMs !== null;
                const busy = busyId === msg.id || busyId === '__all__';
                const isGlobal = msg.id.startsWith('global_');
                return (
                  <div
                    key={msg.id}
                    data-testid={`mailbox-item-${msg.id}`}
                    className={`p-3.5 rounded-xl border-2 space-y-2.5 ${
                      claimed
                        ? 'bg-[#f4ead5] border-[#c8b28c]'
                        : 'bg-[#fffdf7] border-[#d97706] shadow-sm'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {!claimed ? (
                            <span className="px-1.5 py-0.5 rounded bg-[#e0463a] text-white text-[9px] font-bold">
                              ใหม่
                            </span>
                          ) : (
                            <CheckCircle2 className="w-4 h-4 text-[#16a34a] shrink-0" />
                          )}
                          {isGlobal ? (
                            <span className="px-1.5 py-0.5 rounded bg-[#2563eb] text-white text-[9px] font-bold">
                              ทั้งเซิร์ฟเวอร์
                            </span>
                          ) : null}
                          <h3 className="font-bold text-sm text-[#3d2614]">{msg.title}</h3>
                        </div>
                        <div className="text-[11px] text-[#7a5638] mt-0.5">
                          จาก: <strong className="text-[#5c391b]">{msg.fromName}</strong> ·{' '}
                          {new Date(msg.createdAtMs).toLocaleString('th-TH', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!claimed ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleClaim(msg)}
                            className="green-btn px-3 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Gift className="w-3.5 h-3.5" />
                            {busyId === msg.id ? 'กำลังรับ...' : 'รับของรางวัล / Claim'}
                          </button>
                        ) : (
                          <>
                            <span className="px-2 py-1 rounded-lg bg-[#e2d4ba] text-[#6e492c] text-[10px] font-bold">
                              รับแล้ว
                            </span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDelete(msg)}
                              title="ลบข้อความ"
                              className="p-1.5 rounded-lg bg-[#fee2e2] border border-[#dc2626] text-[#991b1b] cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {msg.body ? (
                      <p className="text-xs text-[#5c391b] leading-relaxed bg-[#fff8ea] px-3 py-2 rounded-lg border border-[#e3d1af]">
                        {msg.body}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap gap-1.5">
                      {renderRewardChips(msg.rewards)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
