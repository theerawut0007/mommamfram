import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Ban,
  Check,
  Copy,
  Eye,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { FriendFarmSnapshot } from '../game/api';
import {
  FirebaseBlockedUser,
  FirebaseFriendLink,
  FirebasePlayerCard,
  FirebaseProfile,
  MAX_FIREBASE_FRIENDS,
  MAX_FIREBASE_OUTGOING,
  RichOnlinePlayer,
  blockFirebaseUser,
  createFirebaseTradeRequest,
  fetchFirebasePublicFarm,
  removeFirebaseFriendLink,
  respondFirebaseFriendRequest,
  searchFirebasePlayers,
  sendFirebaseFriendRequest,
  unblockFirebaseUser,
} from '../game/firebase';
import {
  NPC_LUNG_CODE,
  NPC_LUNG_ID,
  NPC_LUNG_MAX_LEVEL,
  NPC_LUNG_USERNAME,
  getNpcDisplayName,
  getNpcFarmName,
  getUncleCurrentLevel,
  getUncleFriendSnapshot,
} from '../game/npcFriend';

type FriendsTab = 'friends' | 'search' | 'requests' | 'blocked';

interface ResolvedFriendRow {
  pairId: string;
  uid: string;
  username: string;
  displayName: string;
  farmName: string;
  friendCode: string;
  level: number;
  online: boolean;
  likesCount: number;
  ordersCompleted: number;
}

export const FriendsModal: React.FC<{
  firebaseProfile: FirebaseProfile | null;
  myLevel: number;
  dayKey: string;
  onlinePlayers: RichOnlinePlayer[];
  friendLinks: FirebaseFriendLink[];
  blockedUsers: FirebaseBlockedUser[];
  onClose: () => void;
  onOpenAccount: () => void;
  onVisitSnapshot: (snap: FriendFarmSnapshot) => void;
  onOpenTrade: (tradeId: string) => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
  lang?: 'th' | 'en';
}> = ({
  firebaseProfile,
  myLevel,
  dayKey,
  onlinePlayers,
  friendLinks,
  blockedUsers,
  onClose,
  onOpenAccount,
  onVisitSnapshot,
  onOpenTrade,
  onToast,
  lang = 'th',
}) => {
  const [tab, setTab] = useState<FriendsTab>('friends');
  const [searchText, setSearchText] = useState('');
  const [results, setResults] = useState<FirebasePlayerCard[]>([]);
  const [searching, setSearching] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const myUid = firebaseProfile?.uid || '';

  const onlineMap = useMemo(() => {
    const map = new Map<string, RichOnlinePlayer>();
    for (const p of onlinePlayers) map.set(p.userId, p);
    return map;
  }, [onlinePlayers]);

  const onlineIds = useMemo(() => new Set(onlineMap.keys()), [onlineMap]);
  const blockedIds = useMemo(() => new Set(blockedUsers.map((b) => b.uid)), [blockedUsers]);

  const { friends, incoming, outgoing } = useMemo(() => {
    const accepted: ResolvedFriendRow[] = [];
    const inc: FirebaseFriendLink[] = [];
    const out: FirebaseFriendLink[] = [];

    for (const link of friendLinks) {
      const otherUid = link.fromUid === myUid ? link.toUid : link.fromUid;
      if (blockedIds.has(otherUid)) continue;

      if (link.status === 'accepted') {
        const isFromMe = link.fromUid === myUid;
        const live = onlineMap.get(otherUid);
        accepted.push({
          pairId: link.pairId,
          uid: otherUid,
          username: live?.username || (isFromMe ? link.toUsername : link.fromUsername),
          displayName: live?.displayName || (isFromMe ? link.toName : link.fromName),
          farmName: live?.farmName || (isFromMe ? link.toFarmName : link.fromFarmName),
          friendCode: isFromMe ? link.toCode : link.fromCode,
          level: live?.level || (isFromMe ? link.toLevel : link.fromLevel),
          online: Boolean(live),
          likesCount: live?.likesCount || 0,
          ordersCompleted: live?.ordersCompleted || 0,
        });
      } else if (link.toUid === myUid) {
        inc.push(link);
      } else {
        out.push(link);
      }
    }

    accepted.sort((a, b) => Number(b.online) - Number(a.online) || b.level - a.level);
    const uncleLevel = getUncleCurrentLevel();
    // Automatically include Uncle Mhom-Maem at the top — cannot be unfriended or blocked
    const uncleRow: ResolvedFriendRow = {
      pairId: NPC_LUNG_ID,
      uid: NPC_LUNG_ID,
      username: NPC_LUNG_USERNAME,
      displayName: getNpcDisplayName(lang),
      farmName: getNpcFarmName(lang),
      friendCode: NPC_LUNG_CODE,
      level: uncleLevel,
      online: true,
      likesCount: 0,
      ordersCompleted: 0,
    };
    return { friends: [uncleRow, ...accepted], incoming: inc, outgoing: out };
  }, [friendLinks, myUid, onlineMap, blockedIds, lang]);

  const linkByOtherUid = useMemo(() => {
    const map = new Map<string, FirebaseFriendLink>();
    for (const link of friendLinks) {
      const otherUid = link.fromUid === myUid ? link.toUid : link.fromUid;
      map.set(otherUid, link);
    }
    return map;
  }, [friendLinks, myUid]);

  const runSearch = async (raw: string) => {
    if (!firebaseProfile) return;
    setSearching(true);
    try {
      const found = await searchFirebasePlayers(raw, firebaseProfile.uid, onlineIds, blockedIds);
      setResults(found);
    } catch {
      onToast('ค้นหาผู้เล่นไม่สำเร็จ กรุณาลองใหม่', 'warn');
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (firebaseProfile && tab === 'search') {
      void runSearch(searchText);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseProfile?.uid, tab]);

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).then(
      () => onToast(`คัดลอก${label}แล้ว!`, 'ok'),
      () => onToast('ไม่สามารถคัดลอกได้ กรุณาคัดลอกเอง', 'warn')
    );
  };

  const handleAddFriend = async (target: FirebasePlayerCard) => {
    if (!firebaseProfile) return;
    setBusyKey(`add:${target.uid}`);
    const res = await sendFirebaseFriendRequest(
      firebaseProfile,
      myLevel,
      target,
      { friends: friends.length, outgoing: outgoing.length }
    );
    setBusyKey(null);
    if (res.ok) {
      onToast(
        res.autoAccepted
          ? `เป็นเพื่อนกับ ${target.displayName} แล้ว!`
          : `ส่งคำขอเป็นเพื่อนไปยัง @${target.username} แล้ว`,
        'gold'
      );
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleRespond = async (pairId: string, action: 'accept' | 'decline', name: string) => {
    setBusyKey(`res:${pairId}`);
    const res = await respondFirebaseFriendRequest(pairId, action, friends.length);
    setBusyKey(null);
    if (res.ok) {
      onToast(
        action === 'accept' ? `เป็นเพื่อนกับ ${name} เรียบร้อย!` : `ปฏิเสธคำขอของ ${name} แล้ว`,
        action === 'accept' ? 'gold' : 'ok'
      );
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleRemove = async (pairId: string, label: string, isCancel = false) => {
    setBusyKey(`rm:${pairId}`);
    const res = await removeFirebaseFriendLink(pairId);
    setBusyKey(null);
    if (res.ok) {
      onToast(isCancel ? `ยกเลิกคำขอไปยัง ${label} แล้ว` : `ลบ ${label} ออกจากรายชื่อเพื่อนแล้ว`, 'ok');
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleBlock = async (target: {
    uid: string;
    username: string;
    displayName: string;
    farmName: string;
    friendCode: string;
  }) => {
    if (!firebaseProfile) return;
    setBusyKey(`blk:${target.uid}`);
    const res = await blockFirebaseUser(firebaseProfile.uid, target);
    setBusyKey(null);
    if (res.ok) {
      onToast(`บล็อก ${target.displayName} เรียบร้อย`, 'ok');
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleUnblock = async (b: FirebaseBlockedUser) => {
    if (!firebaseProfile) return;
    setBusyKey(`ublk:${b.uid}`);
    const res = await unblockFirebaseUser(firebaseProfile.uid, b.uid);
    setBusyKey(null);
    if (res.ok) {
      onToast(`ปลดบล็อก ${b.displayName} แล้ว`, 'ok');
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleVisit = async (uid: string, displayName: string) => {
    if (uid === NPC_LUNG_ID) {
      const snap = getUncleFriendSnapshot(lang, Date.now());
      onVisitSnapshot(snap);
      onClose();
      return;
    }
    if (!firebaseProfile) return;
    setBusyKey(`vis:${uid}`);
    try {
      const snap = await fetchFirebasePublicFarm(uid, firebaseProfile.uid, dayKey);
      if (snap) {
        onVisitSnapshot(snap);
        onClose();
      } else {
        onToast(`${displayName} ยังไม่ได้บันทึกฟาร์มขึ้นคลาวด์`, 'warn');
      }
    } catch {
      onToast('โหลดข้อมูลฟาร์มของเพื่อนไม่สำเร็จ', 'warn');
    } finally {
      setBusyKey(null);
    }
  };

  const handleStartTrade = async (f: ResolvedFriendRow) => {
    if (!firebaseProfile) return;
    setBusyKey(`trd:${f.uid}`);
    const res = await createFirebaseTradeRequest(firebaseProfile, {
      userId: f.uid,
      username: f.username,
      displayName: f.displayName,
    });
    setBusyKey(null);
    if (res.ok) {
      onToast(`ส่งคำขอแลกเปลี่ยนไปยัง ${f.displayName} แล้ว`, 'gold');
      onOpenTrade(res.tradeId);
    } else {
      onToast(res.error, 'warn');
    }
  };

  const onlineFriendCount = friends.filter((f) => f.online).length;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-2 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-20 bg-[#261609]/45 pointer-events-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="เพื่อนบ้าน (Friends)"
        className="wood-panel rounded-2xl w-full max-w-2xl max-h-[85dvh] sm:max-h-[80dvh] flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-[#ead5ae] border-b-2 border-[#b58453] shrink-0">
          <div className="min-w-0 pr-2">
            <h2 className="text-base sm:text-lg font-bold text-[#3d2614] leading-tight truncate flex items-center gap-1.5">
              <Users className="w-5 h-5 text-[#6b4226] shrink-0" />
              <span>เพื่อนบ้าน (Friends)</span>
            </h2>
            <p className="text-[11px] sm:text-xs text-[#6e492c] truncate">
              {firebaseProfile
                ? `เพื่อน ${friends.length}/${MAX_FIREBASE_FRIENDS} คน · ออนไลน์ ${onlineFriendCount} คน · ซิงค์เรียลไทม์`
                : 'เข้าสู่ระบบด้วย Username + PIN เพื่อเพิ่มเพื่อนและเยี่ยมชมฟาร์ม'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="w-9 h-9 rounded-lg bg-[#d9534f] border-2 border-[#6e1f1c] text-white flex items-center justify-center hover:brightness-110 active:translate-y-0.5 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4 stroke-[3]" />
          </button>
        </div>

        <div className="p-3.5 sm:p-4 overflow-y-auto farm-scroll overscroll-contain flex-1 space-y-3">
          {!firebaseProfile ? (
            <div className="space-y-3">
              {/* Uncle Mhom-Maem is ALWAYS available even before login */}
              <div className="p-3 rounded-xl bg-[#fff8ea] border-2 border-[#d97706] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[#3d2614] truncate flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0 bg-[#22c55e] border border-black/15" />
                    <span className="truncate">{getNpcDisplayName(lang)}</span>
                    <span className="px-1.5 py-0.5 rounded bg-[#fef3c7] border border-[#d97706] text-[#92400e] text-[9px] font-bold shrink-0">
                      NPC
                    </span>
                  </div>
                  <div className="text-[11px] text-[#755032] truncate mt-0.5">
                    {getNpcFarmName(lang)} · LV.{getUncleCurrentLevel()}/{NPC_LUNG_MAX_LEVEL} ·{' '}
                    {lang === 'en'
                      ? 'Refreshes every 30m · Auto-grows to LV.99'
                      : 'แผงสุ่มใหม่ทุก 30 นาที · โตเองถึง LV.99'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleVisit(NPC_LUNG_ID, getNpcDisplayName(lang))}
                  className="green-btn px-3 py-1.5 rounded-lg text-xs font-bold text-white flex items-center justify-center gap-1 cursor-pointer shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" /> {lang === 'en' ? 'Visit' : 'เยี่ยมชม'}
                </button>
              </div>
              <div className="p-5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] text-center space-y-3">
                <Users className="w-10 h-10 text-[#6b4226] mx-auto" />
                <div className="font-bold text-sm text-[#3d2614]">
                  {lang === 'en'
                    ? 'Sign in to add online friends'
                    : 'กรุณาเข้าสู่ระบบเพื่อใช้งานระบบเพื่อนบ้านออนไลน์'}
                </div>
                <p className="text-xs text-[#755032]">
                  {lang === 'en'
                    ? 'Add friends by Username or Friend Code, visit 3D farms, water crops, and trade P2P.'
                    : 'เพิ่มเพื่อนด้วย Username หรือรหัสเพื่อน เยี่ยมฟาร์ม 3D ช่วยรดน้ำ ฝากข้อความในสมุดเยี่ยม และแลกของ P2P ได้ทันที'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAccount();
                  }}
                  className="green-btn px-5 py-2 rounded-xl text-sm font-bold text-white cursor-pointer"
                >
                  {lang === 'en' ? 'Sign In / Create Account' : 'เข้าสู่ระบบ / สร้างบัญชี'}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Shareable Identity Bar */}
              <div className="p-2.5 rounded-xl bg-[#f5e7cb] border-2 border-[#c8a372] flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-bold text-[#4a2e16] flex items-center gap-1.5 flex-wrap">
                  <span>บัญชีของคุณ:</span>
                  <button
                    type="button"
                    onClick={() => copyText(`@${firebaseProfile.username}`, ' Username ')}
                    className="px-2 py-0.5 rounded-lg bg-[#fffdf7] border border-[#b58955] font-mono text-[#3d2614] flex items-center gap-1 hover:bg-[#fff3bf] cursor-pointer"
                  >
                    @{firebaseProfile.username} <Copy className="w-3 h-3" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(firebaseProfile.friendCode, 'รหัสเพื่อน')}
                  className="px-2.5 py-0.5 rounded-lg bg-[#e3f4ff] border border-[#3d7ea6] text-[#144c6e] font-mono text-[11px] font-bold flex items-center gap-1 hover:brightness-95 cursor-pointer"
                >
                  รหัส: {firebaseProfile.friendCode} <Copy className="w-3 h-3" />
                </button>
              </div>

              {/* Navigation Tabs */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'friends', label: `เพื่อน (${friends.length}/${MAX_FIREBASE_FRIENDS})` },
                  { id: 'search', label: 'ค้นหา / เพิ่มเพื่อน' },
                  {
                    id: 'requests',
                    label: `คำขอ (${incoming.length})`,
                    highlight: incoming.length > 0,
                  },
                  { id: 'blocked', label: `บล็อก (${blockedUsers.length})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id as FriendsTab)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 cursor-pointer flex items-center gap-1.5 ${
                      tab === t.id
                        ? 'bg-[#f5b638] border-[#6b4226] text-[#3d2614]'
                        : 'bg-[#f0e2c6] border-[#c4a173] text-[#6b472a]'
                    }`}
                  >
                    <span>{t.label}</span>
                    {'highlight' in t && t.highlight ? (
                      <span className="w-2 h-2 rounded-full bg-[#d9534f]" />
                    ) : null}
                  </button>
                ))}
              </div>

              {tab === 'friends' ? (
                <div className="space-y-2">
                  {friends.length === 0 ? (
                    <div className="py-8 px-4 rounded-xl bg-[#fff8ea] border-2 border-dashed border-[#c8a372] text-center space-y-2">
                      <div className="text-xs font-bold text-[#4a2e16]">ยังไม่มีเพื่อนในรายชื่อ</div>
                      <p className="text-[11px] text-[#7a5638]">
                        ค้นหาเพื่อนด้วย Username หรือรหัสเพื่อน (SV-XXXXX) เพื่อเยี่ยมชมฟาร์มและแลกของกันได้เลย
                      </p>
                      <button
                        type="button"
                        onClick={() => setTab('search')}
                        className="green-btn px-4 py-1.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" /> ไปค้นหาเพื่อน
                      </button>
                    </div>
                  ) : (
                    friends.map((f) => {
                      const isNpc = f.uid === NPC_LUNG_ID;
                      return (
                        <div
                          key={f.pairId}
                          className={`p-3 rounded-xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                            isNpc ? 'bg-[#fef9e7] border-[#d97706]' : 'bg-[#fff8ea] border-[#c8a372]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-[#3d2614] truncate flex items-center gap-1.5">
                              <span
                                className={`w-2.5 h-2.5 rounded-full shrink-0 border border-black/15 ${
                                  f.online ? 'bg-[#22c55e]' : 'bg-[#b8a586]'
                                }`}
                                title={f.online ? 'ออนไลน์' : 'ออฟไลน์'}
                              />
                              <span className="truncate">{f.displayName}</span>
                              {isNpc ? (
                                <span className="px-1.5 py-0.5 rounded bg-[#fef3c7] border border-[#d97706] text-[#92400e] text-[9px] font-bold shrink-0">
                                  NPC
                                </span>
                              ) : (
                                <span className="text-[11px] font-mono text-[#7a5638] shrink-0">
                                  @{f.username}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#755032] truncate mt-0.5">
                              {f.farmName} · LV.{f.level} ·{' '}
                              {isNpc ? (
                                <span className="text-[#b45309] font-bold">
                                  {f.level >= NPC_LUNG_MAX_LEVEL
                                    ? lang === 'en'
                                      ? 'MAX LV.99 · Restocks every 30m'
                                      : 'LV.99 MAX · แผงสุ่มใหม่ทุก 30 นาที'
                                    : lang === 'en'
                                      ? 'Auto-grows to LV.99 · Restocks every 30m'
                                      : 'โตเองถึง LV.99 · แผงสุ่มใหม่ทุก 30 นาที'}
                                </span>
                              ) : (
                                <>
                                  <span className={f.online ? 'text-[#245912] font-bold' : 'text-[#8a6845]'}>
                                    {f.online
                                      ? lang === 'en'
                                        ? 'Online'
                                        : 'กำลังออนไลน์'
                                      : lang === 'en'
                                        ? 'Offline'
                                        : 'ออฟไลน์'}
                                  </span>
                                  {f.friendCode ? ` · ${f.friendCode}` : ''}
                                </>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                            <button
                              type="button"
                              disabled={busyKey === `vis:${f.uid}`}
                              onClick={() => handleVisit(f.uid, f.displayName)}
                              className="green-btn px-2.5 py-1.5 rounded-lg text-xs font-bold text-white flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <Eye className="w-3.5 h-3.5" /> {lang === 'en' ? 'Visit' : 'เยี่ยมชม'}
                            </button>
                            {!isNpc ? (
                              <>
                                <button
                                  type="button"
                                  disabled={busyKey === `trd:${f.uid}`}
                                  onClick={() => handleStartTrade(f)}
                                  title="ขอแลกเปลี่ยน P2P"
                                  className="wood-btn px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                >
                                  <ArrowLeftRight className="w-3.5 h-3.5" /> แลกของ
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey === `rm:${f.pairId}`}
                                  onClick={() => handleRemove(f.pairId, f.displayName)}
                                  title="ลบเพื่อน"
                                  className="p-1.5 rounded-lg bg-[#f0e2c6] border border-[#b58955] text-[#6e492c] hover:bg-[#ffe3e3] cursor-pointer disabled:opacity-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey === `blk:${f.uid}`}
                                  onClick={() => handleBlock(f)}
                                  title="บล็อก"
                                  className="p-1.5 rounded-lg bg-[#ffe3e3] border border-[#c9534d] text-[#8c1f19] cursor-pointer disabled:opacity-50"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : null}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : tab === 'search' ? (
                <div className="space-y-2.5">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void runSearch(searchText);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      placeholder="ค้นหา @username, ชื่อผู้เล่น, ชื่อฟาร์ม หรือ SV-XXXXX"
                      className="flex-1 px-3 py-2 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-xs text-[#3d2614]"
                    />
                    <button
                      type="submit"
                      disabled={searching}
                      className="wood-btn px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Search className="w-3.5 h-3.5" /> ค้นหา
                    </button>
                  </form>

                  {searching ? (
                    <div className="py-6 text-center text-xs text-[#7a5638]">กำลังค้นหาผู้เล่น...</div>
                  ) : results.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[#7a5638]">
                      ไม่พบผู้เล่นที่ตรงกับคำค้นหา
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {results.map((r) => {
                        const existingLink = linkByOtherUid.get(r.uid);
                        const isFriend = existingLink?.status === 'accepted';
                        const isOutgoing = existingLink?.status === 'pending' && existingLink.fromUid === myUid;
                        const isIncoming = existingLink?.status === 'pending' && existingLink.toUid === myUid;
                        return (
                          <div
                            key={r.uid}
                            className="p-2.5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-xs text-[#3d2614] truncate flex items-center gap-1.5">
                                <span
                                  className={`w-2 h-2 rounded-full shrink-0 ${
                                    r.online ? 'bg-[#22c55e]' : 'bg-[#b8a586]'
                                  }`}
                                />
                                <span className="truncate">{r.displayName}</span>
                                <span className="font-mono text-[#7a5638] shrink-0">@{r.username}</span>
                              </div>
                              <div className="text-[11px] text-[#755032] truncate">
                                {r.farmName} · LV.{r.level} · {r.friendCode}
                                {r.online ? ' · ออนไลน์' : ''}
                              </div>
                            </div>
                            <div className="flex gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busyKey === `vis:${r.uid}`}
                                onClick={() => handleVisit(r.uid, r.displayName)}
                                className="wood-btn px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <Eye className="w-3 h-3" /> ชมฟาร์ม
                              </button>
                              {isFriend ? (
                                <span className="px-2.5 py-1 rounded-lg bg-[#e3f7d8] border border-[#6ca853] text-[#286614] text-[11px] font-bold flex items-center gap-1">
                                  <Check className="w-3 h-3" /> เพื่อน
                                </span>
                              ) : isOutgoing ? (
                                <span className="px-2.5 py-1 rounded-lg bg-[#f3e5cb] border border-[#c4a173] text-[#6e492c] text-[11px] font-bold">
                                  ส่งแล้ว
                                </span>
                              ) : isIncoming && existingLink ? (
                                <button
                                  type="button"
                                  disabled={busyKey === `res:${existingLink.pairId}`}
                                  onClick={() => handleRespond(existingLink.pairId, 'accept', r.displayName)}
                                  className="green-btn px-2.5 py-1 rounded-lg text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                                >
                                  รับคำขอ
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busyKey === `add:${r.uid}`}
                                  onClick={() => handleAddFriend(r)}
                                  className="green-btn px-2.5 py-1 rounded-lg text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                >
                                  <UserPlus className="w-3 h-3" /> เพิ่ม
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : tab === 'requests' ? (
                <div className="space-y-3">
                  <div>
                    <div className="text-xs font-bold text-[#4a2e16] mb-1.5">
                      คำขอขาเข้า ({incoming.length})
                    </div>
                    {incoming.length === 0 ? (
                      <div className="p-3 rounded-xl bg-[#fff8ea] border border-[#d8be92] text-xs text-[#7a5638]">
                        ไม่มีคำขอเป็นเพื่อนที่รอตอบรับ
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {incoming.map((req) => (
                          <div
                            key={req.pairId}
                            className="p-2.5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0 text-xs">
                              <div className="font-bold text-[#3d2614] truncate">
                                {req.fromName}{' '}
                                <span className="font-mono text-[#7a5638]">@{req.fromUsername}</span>
                              </div>
                              <div className="text-[11px] text-[#755032] truncate">
                                {req.fromFarmName} · LV.{req.fromLevel} · {req.fromCode}
                              </div>
                            </div>
                            <div className="flex gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busyKey === `res:${req.pairId}`}
                                onClick={() => handleRespond(req.pairId, 'accept', req.fromName)}
                                className="green-btn px-2.5 py-1 rounded-lg text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                              >
                                ยอมรับ
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `res:${req.pairId}`}
                                onClick={() => handleRespond(req.pairId, 'decline', req.fromName)}
                                className="px-2.5 py-1 rounded-lg bg-[#e5d2b0] border border-[#b58955] text-[11px] font-bold text-[#5c391b] cursor-pointer disabled:opacity-50"
                              >
                                ปฏิเสธ
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-xs font-bold text-[#4a2e16] mb-1.5">
                      คำขอขาออก ({outgoing.length}/{MAX_FIREBASE_OUTGOING})
                    </div>
                    {outgoing.length === 0 ? (
                      <div className="p-3 rounded-xl bg-[#f3e5cb] border border-[#d8be92] text-xs text-[#7a5638]">
                        ไม่มีคำขอที่ส่งค้างไว้
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {outgoing.map((req) => (
                          <div
                            key={req.pairId}
                            className="p-2.5 rounded-xl bg-[#f3e5cb] border border-[#c4a173] flex items-center justify-between gap-2 text-xs text-[#5c391b]"
                          >
                            <div className="min-w-0 truncate">
                              รอตอบรับจาก <strong>{req.toName}</strong>{' '}
                              <span className="font-mono text-[#7a5638]">@{req.toUsername}</span> ({req.toCode})
                            </div>
                            <button
                              type="button"
                              disabled={busyKey === `rm:${req.pairId}`}
                              onClick={() => handleRemove(req.pairId, req.toName, true)}
                              className="px-2 py-1 rounded-lg bg-[#fff8ea] border border-[#b58955] text-[11px] font-bold text-[#6e492c] shrink-0 cursor-pointer disabled:opacity-50"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {blockedUsers.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#7a5638]">
                      ไม่มีผู้ใช้ที่ถูกบล็อก
                    </div>
                  ) : (
                    blockedUsers.map((b) => (
                      <div
                        key={b.uid}
                        className="p-2.5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 text-xs">
                          <div className="font-bold text-[#3d2614] truncate">
                            {b.displayName}{' '}
                            <span className="font-mono text-[#7a5638]">@{b.username}</span>
                          </div>
                          <div className="text-[11px] text-[#755032] truncate">
                            {b.farmName} · {b.friendCode}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busyKey === `ublk:${b.uid}`}
                          onClick={() => handleUnblock(b)}
                          className="wood-btn px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          ปลดบล็อก
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
