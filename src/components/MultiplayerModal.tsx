import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Droplets,
  Eye,
  Globe,
  Heart,
  MessageCircle,
  Send,
  Shield,
  ShoppingCart,
  Trash2,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  ChatMessage,
  FriendFarmSnapshot,
  LeaderboardData,
} from '../game/api';
import { MATERIALS, PLACEABLES, PRODUCTS } from '../game/data';
import { isAccountBoundItem } from '../shared/mommandaySet';
import { MaterialId, PlaceableKind, ProductId, SaveState } from '../game/types';
import {
  ExtendedMarketListing,
  FirebaseProfile,
  MarketItemCategory,
  MarketPayoutDoc,
  RichOnlinePlayer,
  TradeDoc,
  TradeOffer,
  buyFirebaseMarketItem,
  cancelFirebaseMarketItem,
  cancelFirebaseTrade,
  claimFirebaseMarketPayout,
  createFirebaseTradeRequest,
  deleteFirebaseChat,
  emptyTradeOffer,
  executeFirebaseTrade,
  fetchFirebasePublicFarm,
  interactFirebaseFarm,
  listFirebaseMarketItem,
  saveFarmToFirebase,
  setFirebaseTradeAccept,
  subscribeFirebaseLeaderboard,
  updateFirebaseTradeOffer,
} from '../game/firebase';
import { CoinIcon, MaterialIcon, ProductIcon } from './Icons';

const QUICK_PHRASES = [
  'สวัสดีทุกคน!',
  'แวะชมฟาร์มได้นะ',
  'มีของลงตลาดแล้ว!',
  'มาแลกของกันไหม?',
  'ขอบคุณมากครับ/ค่ะ',
];

function getItemLabel(cat: MarketItemCategory, id: string): string {
  if (cat === 'product') return PRODUCTS[id as ProductId]?.name || id;
  if (cat === 'material') return MATERIALS[id as MaterialId]?.name || id;
  return PLACEABLES[id as PlaceableKind]?.name || id;
}

function summarizeOffer(offer: TradeOffer): string {
  const parts: string[] = [];
  if (offer.coins > 0) parts.push(`${offer.coins.toLocaleString()} เหรียญ`);
  for (const [k, q] of Object.entries(offer.products)) {
    if (q > 0) parts.push(`${getItemLabel('product', k)} ×${q}`);
  }
  for (const [k, q] of Object.entries(offer.materials)) {
    if (q > 0) parts.push(`${getItemLabel('material', k)} ×${q}`);
  }
  for (const [k, q] of Object.entries(offer.decor)) {
    if (q > 0) parts.push(`${getItemLabel('decor', k)} ×${q}`);
  }
  return parts.length > 0 ? parts.join(', ') : 'ยังไม่ได้เลือกของ';
}

export const MultiplayerModal: React.FC<{
  firebaseProfile: FirebaseProfile | null;
  connected: boolean;
  onlinePlayers: RichOnlinePlayer[];
  chatMessages: ChatMessage[];
  marketListings: ExtendedMarketListing[];
  pendingPayouts: MarketPayoutDoc[];
  trades: TradeDoc[];
  farmState: SaveState;
  dayKey: string;
  onClose: () => void;
  onOpenAccount: () => void;
  onSendChat: (text: string) => void;
  onVisitSnapshot: (snap: FriendFarmSnapshot) => void;
  onEconomySync: (patch: {
    coins?: number;
    inventory?: Partial<Record<ProductId, number>>;
    materials?: Partial<Record<MaterialId, number>>;
    storedDecor?: Partial<Record<PlaceableKind, number>>;
  }) => void;
  onInteractReward: (action: 'like' | 'water', coins: number, exp: number) => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
  initialTab?: 'players' | 'chat' | 'trades' | 'market' | 'rank';
  initialTradeId?: string | null;
}> = ({
  firebaseProfile,
  connected,
  onlinePlayers,
  chatMessages,
  marketListings,
  pendingPayouts,
  trades,
  farmState,
  dayKey,
  onClose,
  onOpenAccount,
  onSendChat,
  onVisitSnapshot,
  onEconomySync,
  onInteractReward,
  onToast,
  initialTab,
  initialTradeId,
}) => {
  const activeSelfId = firebaseProfile?.uid || '';
  const [tab, setTab] = useState<'players' | 'chat' | 'trades' | 'market' | 'rank'>(initialTab || 'players');
  const [chatInput, setChatInput] = useState('');
  const [leaderboard, setLeaderboard] = useState<LeaderboardData | null>(null);
  const [rankMode, setRankMode] = useState<'byLevel' | 'byCoins' | 'byOrders' | 'byLikes'>('byLevel');

  // Market listing & filter state
  const [marketFilter, setMarketFilter] = useState<'all' | MarketItemCategory>('all');
  const [listCat, setListCat] = useState<MarketItemCategory>('product');
  const [listItemId, setListItemId] = useState<string>('wheat');
  const [listQty, setListQty] = useState(1);
  const [listPrice, setListPrice] = useState(15);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Active P2P Trade editor state
  const [selectedTradeId, setSelectedTradeId] = useState<string | null>(initialTradeId || null);
  const [draftOffer, setDraftOffer] = useState<TradeOffer>(emptyTradeOffer());
  const [offerAddCat, setOfferAddCat] = useState<MarketItemCategory>('product');
  const [offerAddId, setOfferAddId] = useState<string>('wheat');
  const [offerAddQty, setOfferAddQty] = useState(1);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const ownedProducts = (Object.entries(farmState.inventory || {}) as Array<[ProductId, number]>).filter(
    ([id, q]) => q > 0 && id in PRODUCTS
  );
  const ownedMaterials = (Object.entries(farmState.materials || {}) as Array<[MaterialId, number]>).filter(
    ([id, q]) => q > 0 && id in MATERIALS
  );
  const ownedDecor = (Object.entries(farmState.storedDecor || {}) as Array<[PlaceableKind, number]>).filter(
    ([id, q]) => q > 0 && id in PLACEABLES && !isAccountBoundItem(id)
  );

  const getOwnedByCat = (cat: MarketItemCategory): Array<[string, number]> => {
    if (cat === 'product') return ownedProducts;
    if (cat === 'material') return ownedMaterials;
    return ownedDecor;
  };

  useEffect(() => {
    const entries = getOwnedByCat(listCat);
    if (entries.length > 0 && !entries.some(([id]) => id === listItemId)) {
      setListItemId(entries[0][0]);
      const basePrice = listCat === 'product' ? PRODUCTS[entries[0][0] as ProductId]?.sellPrice || 10 : 100;
      setListPrice(basePrice);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listCat, tab]);

  useEffect(() => {
    const entries = getOwnedByCat(offerAddCat);
    if (entries.length > 0 && !entries.some(([id]) => id === offerAddId)) {
      setOfferAddId(entries[0][0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offerAddCat, tab]);

  useEffect(() => {
    if (tab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [tab, chatMessages.length]);

  // Live Leaderboard Subscription while tab is open
  useEffect(() => {
    if (tab !== 'rank' || !firebaseProfile) return;
    const onlineIds = new Set(onlinePlayers.map((p) => p.userId));
    const unsub = subscribeFirebaseLeaderboard(onlineIds, (data) => {
      setLeaderboard(data);
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, firebaseProfile?.uid, onlinePlayers.length]);

  // Sync draft offer when selecting a trade
  const activeTrade = trades.find((t) => t.id === selectedTradeId) || trades.find((t) => t.status === 'open') || null;
  useEffect(() => {
    if (!activeTrade || !activeSelfId) return;
    const side: 'from' | 'to' = activeTrade.fromUid === activeSelfId ? 'from' : 'to';
    setDraftOffer(side === 'from' ? activeTrade.fromOffer : activeTrade.toOffer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTrade?.id]);

  const openTradesCount = trades.filter((t) => t.status === 'open').length;

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = chatInput.trim();
    if (!txt || !connected) return;
    onSendChat(txt);
    setChatInput('');
  };

  const handleVisitPlayer = async (targetUserId: string) => {
    if (!firebaseProfile) return;
    setBusyId(`visit_${targetUserId}`);
    try {
      const snap = await fetchFirebasePublicFarm(targetUserId, firebaseProfile.uid, dayKey);
      if (snap) {
        onVisitSnapshot(snap);
        onClose();
      } else {
        onToast('ผู้เล่นนี้ยังไม่ได้อัปโหลดฟาร์มขึ้นคลาวด์', 'warn');
      }
    } catch {
      onToast('โหลดฟาร์มจากคลาวด์ไม่สำเร็จ', 'warn');
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickInteract = async (target: RichOnlinePlayer, action: 'like' | 'water') => {
    if (!firebaseProfile) return;
    setBusyId(`${action}_${target.userId}`);
    const res = await interactFirebaseFarm(target.userId, action, firebaseProfile.uid, dayKey);
    setBusyId(null);
    if (res.ok) {
      onInteractReward(action, res.coins, res.exp);
      onToast(
        action === 'like'
          ? `กดถูกใจฟาร์ม ${target.displayName} แล้ว! +${res.coins} เหรียญ +${res.exp} XP`
          : `ช่วยรดน้ำฟาร์ม ${target.displayName} แล้ว! +${res.coins} เหรียญ +${res.exp} XP`,
        'gold'
      );
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleRequestTrade = async (target: RichOnlinePlayer) => {
    if (!firebaseProfile) return;
    setBusyId(`trade_${target.userId}`);
    // Ensure latest local economy is saved on Firestore before opening trade
    await saveFarmToFirebase(firebaseProfile, farmState).catch(() => {});
    const res = await createFirebaseTradeRequest(firebaseProfile, {
      userId: target.userId,
      username: target.username,
      displayName: target.displayName,
    });
    setBusyId(null);
    if (res.ok) {
      setSelectedTradeId(res.tradeId);
      setTab('trades');
      onToast(`ส่งคำขอแลกเปลี่ยนถึง @${target.username} แล้ว!`, 'gold');
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleAddDraftItem = () => {
    const owned = getOwnedByCat(offerAddCat);
    const maxHave = owned.find(([id]) => id === offerAddId)?.[1] || 0;
    const qty = Math.max(1, Math.min(maxHave, Math.round(offerAddQty) || 1));
    if (maxHave <= 0 || qty <= 0) {
      onToast('ไม่มีไอเท็มชนิดนี้ในคลัง', 'warn');
      return;
    }
    setDraftOffer((prev) => {
      const bucketKey = offerAddCat === 'product' ? 'products' : offerAddCat === 'material' ? 'materials' : 'decor';
      return {
        ...prev,
        [bucketKey]: {
          ...prev[bucketKey],
          [offerAddId]: qty,
        },
      };
    });
  };

  const handleSaveTradeOffer = async (trade: TradeDoc) => {
    if (!firebaseProfile) return;
    setBusyId('save_offer');
    await saveFarmToFirebase(firebaseProfile, farmState).catch(() => {});
    const side: 'from' | 'to' = trade.fromUid === firebaseProfile.uid ? 'from' : 'to';
    const res = await updateFirebaseTradeOffer(trade.id, firebaseProfile.uid, side, draftOffer);
    setBusyId(null);
    if (res.ok) {
      onToast('อัปเดตข้อเสนอแล้ว (ต้องให้ทั้งสองฝ่ายกดยืนยันใหม่)', 'ok');
    } else {
      onToast(res.error || 'อัปเดตไม่สำเร็จ', 'warn');
    }
  };

  const handleToggleTradeAccept = async (trade: TradeDoc) => {
    if (!firebaseProfile) return;
    const side: 'from' | 'to' = trade.fromUid === firebaseProfile.uid ? 'from' : 'to';
    const currentlyAccepted = side === 'from' ? trade.fromAccepted : trade.toAccepted;
    setBusyId('accept_trade');
    await saveFarmToFirebase(firebaseProfile, farmState).catch(() => {});
    const res = await setFirebaseTradeAccept(trade.id, side, !currentlyAccepted);
    setBusyId(null);
    if (res.ok) {
      onToast(!currentlyAccepted ? 'ยืนยันข้อเสนอแล้ว รออีกฝ่ายยืนยัน' : 'ยกเลิกการยืนยันแล้ว', 'ok');
    } else {
      onToast(res.error || 'เปลี่ยนสถานะไม่สำเร็จ', 'warn');
    }
  };

  const handleCommitTrade = async (trade: TradeDoc) => {
    setBusyId('commit_trade');
    if (firebaseProfile) {
      await saveFarmToFirebase(firebaseProfile, farmState).catch(() => {});
    }
    const res = await executeFirebaseTrade(trade.id);
    setBusyId(null);
    if (res.ok) {
      onEconomySync(res.myFarm);
      onToast('แลกเปลี่ยนสำเร็จแบบปลอดภัย (Atomic Transaction)!', 'gold');
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleListMarket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseProfile) return;
    const owned = getOwnedByCat(listCat);
    const have = owned.find(([id]) => id === listItemId)?.[1] || 0;
    if (have < listQty) {
      onToast('ไอเท็มในคลังไม่พอลงขาย', 'warn');
      return;
    }
    setBusyId('listing');
    // Save latest farm state first so Firestore transaction reads exact inventory
    await saveFarmToFirebase(firebaseProfile, farmState).catch(() => {});
    const res = await listFirebaseMarketItem(firebaseProfile, listCat, listItemId, listQty, listPrice);
    setBusyId(null);
    if (res.ok) {
      onEconomySync(res.updatedFarm);
      onToast(`ลงขาย ${getItemLabel(listCat, listItemId)} ×${listQty} ในตลาดโลกแล้ว!`, 'gold');
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleBuyMarket = async (m: ExtendedMarketListing) => {
    if (!firebaseProfile) return;
    if (farmState.coins < m.price) {
      onToast('เหรียญไม่พอซื้อสินค้านี้', 'warn');
      return;
    }
    setBusyId(m.id);
    await saveFarmToFirebase(firebaseProfile, farmState).catch(() => {});
    const res = await buyFirebaseMarketItem(firebaseProfile, m.id);
    setBusyId(null);
    if (res.ok) {
      onEconomySync(res.updatedFarm);
      onToast(`ซื้อ ${getItemLabel(m.itemCategory, m.itemId)} ×${m.qty} จาก @${m.sellerUsername} สำเร็จ!`, 'gold');
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleCancelListing = async (m: ExtendedMarketListing) => {
    if (!firebaseProfile) return;
    setBusyId(m.id);
    const res = await cancelFirebaseMarketItem(firebaseProfile.uid, m.id);
    setBusyId(null);
    if (res.ok) {
      onEconomySync(res.updatedFarm);
      onToast(`ยกเลิกและคืน ${getItemLabel(m.itemCategory, m.itemId)} ×${m.qty} เข้าคลังแล้ว`, 'ok');
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleClaimPayout = async (p: MarketPayoutDoc) => {
    if (!firebaseProfile) return;
    setBusyId(`pay_${p.listingId}`);
    const res = await claimFirebaseMarketPayout(firebaseProfile.uid, p.listingId);
    setBusyId(null);
    if (res.ok) {
      onEconomySync({ coins: res.nextCoins });
      onToast(`รับรายได้ขายของ +${res.amount.toLocaleString()} เหรียญแล้ว!`, 'gold');
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleDeleteChat = async (msgId: string) => {
    try {
      await deleteFirebaseChat(msgId);
      onToast('ลบข้อความแชทเรียบร้อย', 'ok');
    } catch {
      onToast('ไม่มีสิทธิ์ลบข้อความนี้', 'warn');
    }
  };

  const filteredMarket = marketListings.filter((m) =>
    marketFilter === 'all' ? true : m.itemCategory === marketFilter
  );
  const rankRows = leaderboard ? leaderboard[rankMode] : [];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 pb-20 bg-[#261609]/50 pointer-events-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="wood-panel rounded-2xl w-full max-w-3xl max-h-[84dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-[#ead5ae] border-b-2 border-[#b58453] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#2f7c4f] border-2 border-[#1b4a2f] text-white flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#3d2614] leading-tight flex flex-wrap items-center gap-2">
                <span>ศูนย์รวมออนไลน์</span>
                {firebaseProfile ? (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      connected ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]'
                    }`}
                  >
                    {connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                    {connected ? `ออนไลน์ ${onlinePlayers.length}` : 'กำลังเชื่อมต่อ...'}
                  </span>
                ) : null}
              </h2>
              <p className="text-[11px] text-[#6e492c] truncate">
                ผู้เล่นจริง · แชทโลก · แลกเปลี่ยน P2P (กันของเบิ้ล) · ตลาดโลก · อันดับสด
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างออนไลน์"
            className="w-8 h-8 rounded-lg bg-[#d9534f] border-2 border-[#6e1f1c] text-white flex items-center justify-center hover:brightness-110 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4 stroke-[3]" />
          </button>
        </div>

        {/* Body */}
        <div className="p-3.5 sm:p-4 overflow-y-auto farm-scroll flex-1">
          {!firebaseProfile ? (
            <div className="p-6 rounded-2xl bg-[#fff8ea] border-2 border-[#c8a372] text-center space-y-3">
              <Globe className="w-12 h-12 text-[#2f7c4f] mx-auto" />
              <div className="font-bold text-base text-[#3d2614]">
                เข้าสู่ระบบด้วย Username + PIN 6 หลัก เพื่อเล่นออนไลน์กับผู้เล่นจริง
              </div>
              <p className="text-xs text-[#755032]">
                เยี่ยมชมฟาร์ม 3D ของผู้เล่นอื่น กดถูกใจ ช่วยรดน้ำ แชทโลก แลกเปลี่ยนไอเท็ม P2P และซื้อขายในตลาดโลก!
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAccount();
                }}
                className="green-btn px-6 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer"
              >
                เข้าสู่ระบบ / สร้างบัญชี
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Tabs */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'players', label: `ออนไลน์ (${onlinePlayers.length})`, Icon: Users },
                  { id: 'chat', label: 'แชทโลก', Icon: MessageCircle },
                  { id: 'trades', label: openTradesCount > 0 ? `แลกเปลี่ยน (${openTradesCount})` : 'แลกเปลี่ยน P2P', Icon: ArrowLeftRight },
                  { id: 'market', label: `ตลาดโลก (${marketListings.length})`, Icon: ShoppingCart },
                  { id: 'rank', label: 'อันดับสด', Icon: Trophy },
                ].map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id as typeof tab)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 flex items-center gap-1.5 cursor-pointer ${
                      tab === id
                        ? 'bg-[#f5b638] border-[#6b4226] text-[#3d2614]'
                        : 'bg-[#f0e2c6] border-[#c4a173] text-[#6b472a]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>

              {/* TAB 1: LIVE NEIGHBORHOOD */}
              {tab === 'players' ? (
                <div className="space-y-2">
                  {onlinePlayers.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#7a5638]">ยังไม่มีผู้เล่นออนไลน์ในขณะนี้</div>
                  ) : (
                    onlinePlayers.map((p) => {
                      const isSelf = p.userId === activeSelfId;
                      return (
                        <div
                          key={p.userId}
                          className="p-3 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="w-10 h-10 rounded-full border-2 border-[#3d2614] text-white font-bold text-sm flex items-center justify-center shrink-0"
                              style={{ backgroundColor: p.avatarColor }}
                            >
                              {p.displayName.slice(0, 1).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-sm text-[#3d2614] flex flex-wrap items-center gap-1.5">
                                <span className="truncate">{p.displayName}</span>
                                <span className="text-[11px] font-mono text-[#7a5638]">@{p.username}</span>
                                {isSelf ? (
                                  <span className="px-1.5 py-0.5 rounded bg-[#e3f7d8] text-[#286614] text-[9px] font-bold">
                                    คุณ
                                  </span>
                                ) : null}
                              </div>
                              <div className="text-[11px] text-[#755032] flex flex-wrap items-center gap-2">
                                <span>{p.farmName}</span>
                                <span>· LV.{p.level}</span>
                                <span className="inline-flex items-center gap-0.5 text-[#9f1239]">
                                  <Heart className="w-3 h-3" /> {p.likesCount}
                                </span>
                                <span>· {p.ordersCompleted} ออเดอร์</span>
                              </div>
                            </div>
                          </div>
                          {!isSelf ? (
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busyId === `visit_${p.userId}`}
                                onClick={() => handleVisitPlayer(p.userId)}
                                className="green-btn px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <Eye className="w-3.5 h-3.5" /> เยี่ยมชม 3D
                              </button>
                              <button
                                type="button"
                                disabled={busyId === `like_${p.userId}`}
                                onClick={() => handleQuickInteract(p, 'like')}
                                title="กดถูกใจ (+20 เหรียญ +8 XP)"
                                className="px-2 py-1.5 rounded-lg bg-[#ffe4e6] border border-[#e11d48] text-[#9f1239] text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <Heart className="w-3.5 h-3.5" /> ถูกใจ
                              </button>
                              <button
                                type="button"
                                disabled={busyId === `water_${p.userId}`}
                                onClick={() => handleQuickInteract(p, 'water')}
                                title="ช่วยรดน้ำ (+30 เหรียญ +12 XP)"
                                className="px-2 py-1.5 rounded-lg bg-[#e0f2fe] border border-[#0284c7] text-[#075985] text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <Droplets className="w-3.5 h-3.5" /> รดน้ำ
                              </button>
                              <button
                                type="button"
                                disabled={busyId === `trade_${p.userId}`}
                                onClick={() => handleRequestTrade(p)}
                                className="wood-btn px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <ArrowLeftRight className="w-3.5 h-3.5" /> แลกของ
                              </button>
                            </div>
                          ) : null}
                        </div>
                      );
                    })
                  )}
                </div>
              ) : null}

              {/* TAB 2: GLOBAL CHAT */}
              {tab === 'chat' ? (
                <div className="flex flex-col h-[50vh] bg-[#fff8ea] border-2 border-[#c8a372] rounded-xl overflow-hidden">
                  <div className="flex-1 overflow-y-auto farm-scroll p-3 space-y-2">
                    {chatMessages.length === 0 ? (
                      <div className="py-10 text-center text-xs text-[#7a5638]">ยังไม่มีข้อความ มาเริ่มแชทกันเลย!</div>
                    ) : (
                      chatMessages.map((m) => {
                        const isMine = m.fromUserId === activeSelfId;
                        return (
                          <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                            <div className="flex items-center gap-1.5 text-[10px] text-[#7a5638] mb-0.5 px-1">
                              <span className="font-bold text-[#4a2e16]">{m.displayName}</span>
                              <span className="font-mono opacity-80">@{m.username}</span>
                              {m.role === 'admin' ? (
                                <span className="inline-flex items-center gap-0.5 px-1 rounded bg-[#3b2f63] text-[#ffde7a] font-bold">
                                  <Shield className="w-2.5 h-2.5" /> ADMIN
                                </span>
                              ) : null}
                              <span>
                                {new Date(m.createdAtMs).toLocaleTimeString('th-TH', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              {firebaseProfile.isAdmin || isMine ? (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteChat(m.id)}
                                  title="ลบข้อความ"
                                  className="text-[#b91c1c] hover:underline cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              ) : null}
                            </div>
                            <div
                              className={`px-3 py-1.5 rounded-2xl text-xs max-w-[82%] break-words border ${
                                isMine
                                  ? 'bg-[#dcfce7] border-[#4d9c3f] text-[#14532d]'
                                  : 'bg-white border-[#d6b990] text-[#3d2614]'
                              }`}
                            >
                              {m.text}
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={chatEndRef} />
                  </div>
                  <div className="px-2.5 py-1.5 bg-[#f2e4c7] border-t border-[#d4b68c] flex gap-1.5 overflow-x-auto">
                    {QUICK_PHRASES.map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        disabled={!connected}
                        onClick={() => onSendChat(phrase)}
                        className="px-2 py-0.5 rounded-full bg-[#fffaf0] border border-[#c4a173] text-[10px] font-bold text-[#5c391b] whitespace-nowrap hover:bg-[#ffefc7] cursor-pointer"
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>
                  <form onSubmit={handleChatSubmit} className="p-2 bg-[#ead5ae] border-t-2 border-[#c4a173] flex gap-2">
                    <input
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      maxLength={240}
                      placeholder={connected ? 'พิมพ์ข้อความแชทโลก...' : 'กำลังเชื่อมต่อแชท...'}
                      className="flex-1 px-3 py-1.5 rounded-xl bg-[#fffdf7] border-2 border-[#b58453] text-xs text-[#3d2614]"
                    />
                    <button
                      type="submit"
                      disabled={!connected || !chatInput.trim()}
                      className="green-btn px-3.5 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1 cursor-pointer disabled:opacity-45"
                    >
                      <Send className="w-3.5 h-3.5" /> ส่ง
                    </button>
                  </form>
                </div>
              ) : null}

              {/* TAB 3: REAL P2P DIRECT TRADING */}
              {tab === 'trades' ? (
                <div className="space-y-3">
                  {trades.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#7a5638] bg-[#fff8ea] rounded-xl border-2 border-[#c8a372]">
                      ยังไม่มีคำขอแลกเปลี่ยน ไปที่แท็บ “ออนไลน์” แล้วกดปุ่ม “แลกของ” ข้างชื่อผู้เล่นที่ต้องการได้เลย!
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap gap-1.5">
                        {trades.map((tr) => {
                          const partner = tr.fromUid === activeSelfId ? tr.toName : tr.fromName;
                          const isSelected = activeTrade?.id === tr.id;
                          return (
                            <button
                              key={tr.id}
                              type="button"
                              onClick={() => setSelectedTradeId(tr.id)}
                              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border-2 cursor-pointer ${
                                isSelected
                                  ? 'bg-[#ffde7a] border-[#6b4226] text-[#3d2614]'
                                  : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b]'
                              }`}
                            >
                              {partner} ·{' '}
                              {tr.status === 'completed'
                                ? 'สำเร็จ'
                                : tr.status === 'cancelled'
                                  ? 'ยกเลิก'
                                  : 'กำลังแลก'}
                            </button>
                          );
                        })}
                      </div>

                      {activeTrade ? (() => {
                        const mySide: 'from' | 'to' = activeTrade.fromUid === activeSelfId ? 'from' : 'to';
                        const partnerName = mySide === 'from' ? activeTrade.toName : activeTrade.fromName;
                        const partnerUser = mySide === 'from' ? activeTrade.toUsername : activeTrade.fromUsername;
                        const myAccepted = mySide === 'from' ? activeTrade.fromAccepted : activeTrade.toAccepted;
                        const partnerAccepted = mySide === 'from' ? activeTrade.toAccepted : activeTrade.fromAccepted;
                        const partnerOffer = mySide === 'from' ? activeTrade.toOffer : activeTrade.fromOffer;
                        const isOpen = activeTrade.status === 'open';
                        const addOwned = getOwnedByCat(offerAddCat);

                        return (
                          <div className="p-3.5 rounded-2xl bg-[#fff8ea] border-2 border-[#b58453] space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="font-bold text-sm text-[#3d2614]">
                                  ห้องแลกเปลี่ยนกับ {partnerName}{' '}
                                  <span className="font-mono text-xs text-[#755032]">@{partnerUser}</span>
                                </div>
                                <div className="text-[11px] text-[#755032]">
                                  สถานะ:{' '}
                                  {activeTrade.status === 'completed'
                                    ? 'แลกเปลี่ยนสำเร็จแล้ว!'
                                    : activeTrade.status === 'cancelled'
                                      ? 'ถูกยกเลิกแล้ว'
                                      : 'ยืนยันครบ 2 ฝ่ายเพื่อแลกเปลี่ยนแบบปลอดภัย (Atomic)'}
                                </div>
                              </div>
                              {isOpen ? (
                                <button
                                  type="button"
                                  onClick={() => cancelFirebaseTrade(activeTrade.id)}
                                  className="px-2.5 py-1 rounded-lg bg-[#ffe3e3] border border-[#c9534d] text-[#8c1f19] text-[11px] font-bold cursor-pointer"
                                >
                                  ยกเลิกดีล
                                </button>
                              ) : null}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {/* My Offer */}
                              <div
                                className={`p-3 rounded-xl border-2 space-y-2 ${
                                  myAccepted ? 'bg-[#e8f5e0] border-[#4d9c3f]' : 'bg-[#f8efe0] border-[#c8a372]'
                                }`}
                              >
                                <div className="flex items-center justify-between text-xs font-bold text-[#3d2614]">
                                  <span>ข้อเสนอของคุณ</span>
                                  {myAccepted ? (
                                    <span className="text-[#166534] flex items-center gap-0.5">
                                      <Check className="w-3.5 h-3.5" /> ยืนยันแล้ว
                                    </span>
                                  ) : null}
                                </div>
                                <div className="text-[11px] text-[#5c391b] min-h-[34px]">
                                  {summarizeOffer(isOpen ? draftOffer : mySide === 'from' ? activeTrade.fromOffer : activeTrade.toOffer)}
                                </div>

                                {isOpen ? (
                                  <div className="space-y-1.5 pt-1 border-t border-[#d6b990]">
                                    <label className="flex items-center gap-2 text-[11px] font-bold text-[#5c391b]">
                                      <span>เหรียญ:</span>
                                      <input
                                        type="number"
                                        min={0}
                                        max={Math.floor(farmState.coins)}
                                        value={draftOffer.coins}
                                        onChange={(e) =>
                                          setDraftOffer((prev) => ({
                                            ...prev,
                                            coins: Math.max(0, Math.min(Math.floor(farmState.coins), Number(e.target.value) || 0)),
                                          }))
                                        }
                                        className="w-24 px-2 py-1 rounded-lg bg-white border border-[#b58453] text-xs"
                                      />
                                    </label>
                                    <div className="flex flex-wrap gap-1">
                                      <select
                                        value={offerAddCat}
                                        onChange={(e) => setOfferAddCat(e.target.value as MarketItemCategory)}
                                        className="px-1.5 py-1 rounded-lg bg-white border border-[#b58453] text-[11px]"
                                      >
                                        <option value="product">ผลผลิต</option>
                                        <option value="material">วัตถุดิบ</option>
                                        <option value="decor">ของตกแต่ง</option>
                                      </select>
                                      <select
                                        value={offerAddId}
                                        onChange={(e) => setOfferAddId(e.target.value)}
                                        className="flex-1 min-w-[90px] px-1.5 py-1 rounded-lg bg-white border border-[#b58453] text-[11px]"
                                      >
                                        {addOwned.length === 0 ? (
                                          <option value="">(ว่าง)</option>
                                        ) : (
                                          addOwned.map(([id, q]) => (
                                            <option key={id} value={id}>
                                              {getItemLabel(offerAddCat, id)} ({q})
                                            </option>
                                          ))
                                        )}
                                      </select>
                                      <input
                                        type="number"
                                        min={1}
                                        max={99}
                                        value={offerAddQty}
                                        onChange={(e) => setOfferAddQty(Math.max(1, Number(e.target.value) || 1))}
                                        className="w-12 px-1.5 py-1 rounded-lg bg-white border border-[#b58453] text-[11px]"
                                      />
                                      <button
                                        type="button"
                                        onClick={handleAddDraftItem}
                                        className="wood-btn px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer"
                                      >
                                        +ใส่
                                      </button>
                                    </div>
                                    <div className="flex gap-1.5">
                                      <button
                                        type="button"
                                        disabled={busyId === 'save_offer'}
                                        onClick={() => handleSaveTradeOffer(activeTrade)}
                                        className="wood-btn flex-1 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer"
                                      >
                                        ส่งข้อเสนอ
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setDraftOffer(emptyTradeOffer())}
                                        className="px-2 py-1.5 rounded-lg bg-white border border-[#c8a372] text-[11px] font-bold text-[#6e492c] cursor-pointer"
                                      >
                                        ล้าง
                                      </button>
                                    </div>
                                  </div>
                                ) : null}
                              </div>

                              {/* Partner Offer */}
                              <div
                                className={`p-3 rounded-xl border-2 space-y-2 ${
                                  partnerAccepted ? 'bg-[#e8f5e0] border-[#4d9c3f]' : 'bg-[#f8efe0] border-[#c8a372]'
                                }`}
                              >
                                <div className="flex items-center justify-between text-xs font-bold text-[#3d2614]">
                                  <span>ข้อเสนอของ {partnerName}</span>
                                  {partnerAccepted ? (
                                    <span className="text-[#166534] flex items-center gap-0.5">
                                      <Check className="w-3.5 h-3.5" /> ยืนยันแล้ว
                                    </span>
                                  ) : (
                                    <span className="text-[10px] text-[#755032]">รอการยืนยัน</span>
                                  )}
                                </div>
                                <div className="text-[11px] text-[#5c391b] min-h-[34px]">
                                  {summarizeOffer(partnerOffer)}
                                </div>
                              </div>
                            </div>

                            {isOpen ? (
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  disabled={busyId === 'accept_trade'}
                                  onClick={() => handleToggleTradeAccept(activeTrade)}
                                  className="wood-btn flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer"
                                >
                                  {myAccepted ? 'ยกเลิกการยืนยัน (ขั้นที่ 1)' : 'ยืนยันข้อเสนอ (ขั้นที่ 1)'}
                                </button>
                                <button
                                  type="button"
                                  disabled={!(activeTrade.fromAccepted && activeTrade.toAccepted) || busyId === 'commit_trade'}
                                  onClick={() => handleCommitTrade(activeTrade)}
                                  className="green-btn flex-1 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-45"
                                >
                                  {busyId === 'commit_trade' ? 'กำลังแลกเปลี่ยน...' : 'แลกเปลี่ยนทันที (ขั้นที่ 2)'}
                                </button>
                              </div>
                            ) : null}
                          </div>
                        );
                      })() : null}
                    </>
                  )}
                </div>
              ) : null}

              {/* TAB 4: GLOBAL MARKETPLACE */}
              {tab === 'market' ? (
                <div className="space-y-3">
                  {/* Unclaimed Offline Market Payouts */}
                  {pendingPayouts.length > 0 ? (
                    <div className="p-3 rounded-xl bg-[#fff3bf] border-2 border-[#c98700] space-y-1.5">
                      <div className="text-xs font-bold text-[#613d00]">
                        รายได้จากการขายของขณะออฟไลน์ ({pendingPayouts.length} รายการ)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {pendingPayouts.map((p) => (
                          <button
                            key={p.listingId}
                            type="button"
                            disabled={busyId === `pay_${p.listingId}`}
                            onClick={() => handleClaimPayout(p)}
                            className="green-btn px-2.5 py-1 rounded-lg text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                          >
                            รับ +{p.amount} ({getItemLabel(p.itemCategory, p.itemId)} ×{p.qty})
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {/* List Item Form */}
                  <form
                    onSubmit={handleListMarket}
                    className="p-3 rounded-xl bg-[#f3e5cb] border-2 border-[#c4a173] space-y-2"
                  >
                    <div className="text-xs font-bold text-[#3d2614]">ลงขายไอเท็มในตลาดโลก (ซื้อได้แม้ผู้ขายออฟไลน์)</div>
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-end">
                      <label className="block">
                        <span className="text-[10px] font-bold text-[#5c391b]">หมวด</span>
                        <select
                          value={listCat}
                          onChange={(e) => setListCat(e.target.value as MarketItemCategory)}
                          className="w-full mt-0.5 px-2 py-1.5 rounded-lg bg-[#fffdf7] border border-[#b58453] text-xs text-[#3d2614]"
                        >
                          <option value="product">ผลผลิต</option>
                          <option value="material">วัตถุดิบ</option>
                          <option value="decor">ของตกแต่ง</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className="text-[10px] font-bold text-[#5c391b]">ไอเท็ม</span>
                        <select
                          value={listItemId}
                          onChange={(e) => {
                            setListItemId(e.target.value);
                            if (listCat === 'product') {
                              setListPrice((PRODUCTS[e.target.value as ProductId]?.sellPrice || 10) * listQty);
                            }
                          }}
                          className="w-full mt-0.5 px-2 py-1.5 rounded-lg bg-[#fffdf7] border border-[#b58453] text-xs text-[#3d2614]"
                        >
                          {getOwnedByCat(listCat).length === 0 ? (
                            <option value="">ไม่มีในคลัง</option>
                          ) : (
                            getOwnedByCat(listCat).map(([id, q]) => (
                              <option key={id} value={id}>
                                {getItemLabel(listCat, id)} ({q})
                              </option>
                            ))
                          )}
                        </select>
                      </label>
                      <label className="block">
                        <span className="text-[10px] font-bold text-[#5c391b]">จำนวน</span>
                        <input
                          type="number"
                          min={1}
                          max={Math.max(1, getOwnedByCat(listCat).find(([id]) => id === listItemId)?.[1] || 1)}
                          value={listQty}
                          onChange={(e) => setListQty(Math.max(1, Math.min(99, Number(e.target.value) || 1)))}
                          className="w-full mt-0.5 px-2 py-1.5 rounded-lg bg-[#fffdf7] border border-[#b58453] text-xs text-[#3d2614]"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[10px] font-bold text-[#5c391b]">ราคาขาย (เหรียญ)</span>
                        <input
                          type="number"
                          min={1}
                          value={listPrice}
                          onChange={(e) => setListPrice(Math.max(1, Number(e.target.value) || 1))}
                          className="w-full mt-0.5 px-2 py-1.5 rounded-lg bg-[#fffdf7] border border-[#b58453] text-xs text-[#3d2614]"
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={busyId === 'listing' || getOwnedByCat(listCat).length === 0}
                        className="green-btn py-1.5 px-3 rounded-lg text-xs font-bold text-white cursor-pointer disabled:opacity-45"
                      >
                        ลงขายทันที
                      </button>
                    </div>
                  </form>

                  {/* Category Filter */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'all', label: 'ทั้งหมด' },
                      { id: 'product', label: 'ผลผลิต' },
                      { id: 'material', label: 'วัตถุดิบ' },
                      { id: 'decor', label: 'ของตกแต่ง' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setMarketFilter(f.id as typeof marketFilter)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          marketFilter === f.id
                            ? 'bg-[#6bd5fa] border-[#164b6b] text-[#0c3047]'
                            : 'bg-[#fff8ea] border-[#c8a372] text-[#6b472a]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {/* Listings */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {filteredMarket.length === 0 ? (
                      <div className="col-span-full py-8 text-center text-xs text-[#7a5638]">
                        ยังไม่มีสินค้าในหมวดนี้ มาเป็นคนแรกที่ลงขายกันเลย!
                      </div>
                    ) : (
                      filteredMarket.map((m) => {
                        const isMine = m.sellerId === activeSelfId;
                        return (
                          <div
                            key={m.id}
                            className="p-2.5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-11 h-11 rounded-xl bg-[#efe3c8] border border-[#c4a173] flex items-center justify-center relative shrink-0">
                                {m.itemCategory === 'product' ? (
                                  <ProductIcon id={m.itemId as ProductId} className="w-7 h-7" />
                                ) : m.itemCategory === 'material' ? (
                                  <MaterialIcon id={m.itemId as MaterialId} className="w-7 h-7" />
                                ) : (
                                  <span className="text-lg">🏡</span>
                                )}
                                <span className="absolute -bottom-1 -right-1 text-[9px] font-bold px-1 rounded bg-[#6b4226] text-white">
                                  ×{m.qty}
                                </span>
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-xs text-[#3d2614] truncate">
                                  {getItemLabel(m.itemCategory, m.itemId)}
                                </div>
                                <div className="text-[10px] text-[#755032] truncate">
                                  ผู้ขาย: @{m.sellerUsername}
                                </div>
                              </div>
                            </div>
                            {isMine ? (
                              <button
                                type="button"
                                disabled={busyId === m.id}
                                onClick={() => handleCancelListing(m)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#ffe3e3] border border-[#c9534d] text-[#8c1f19] text-[11px] font-bold cursor-pointer shrink-0"
                              >
                                ยกเลิก
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busyId === m.id || farmState.coins < m.price}
                                onClick={() => handleBuyMarket(m)}
                                className="green-btn px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-45"
                              >
                                <CoinIcon className="w-3.5 h-3.5" />
                                <span className="tabular-nums">{m.price.toLocaleString()}</span>
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : null}

              {/* TAB 5: LIVE LEADERBOARD */}
              {tab === 'rank' ? (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'byLevel', label: 'เลเวลสูงสุด' },
                      { id: 'byCoins', label: 'เศรษฐีเหรียญ' },
                      { id: 'byOrders', label: 'ส่งออเดอร์สำเร็จ' },
                      { id: 'byLikes', label: 'ยอดถูกใจ' },
                    ].map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setRankMode(r.id as typeof rankMode)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          rankMode === r.id
                            ? 'bg-[#6bd5fa] border-[#164b6b] text-[#0c3047]'
                            : 'bg-[#fff8ea] border-[#c8a372] text-[#6b472a]'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    {rankRows.length === 0 ? (
                      <div className="py-8 text-center text-xs text-[#7a5638]">กำลังโหลดอันดับสด...</div>
                    ) : (
                      rankRows.map((entry, idx) => (
                        <div
                          key={entry.userId}
                          className="px-3 py-2 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                                idx === 0
                                  ? 'bg-[#ffd166] text-[#5c3c00] border border-[#b57b00]'
                                  : idx === 1
                                    ? 'bg-[#e2e8f0] text-[#334155]'
                                    : idx === 2
                                      ? 'bg-[#f4b183] text-[#5c2c0e]'
                                      : 'bg-[#ead5ae] text-[#5c391b]'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="font-bold text-xs text-[#3d2614] truncate flex items-center gap-1.5">
                                {entry.online ? <span className="w-2 h-2 rounded-full bg-[#22c55e] shrink-0" /> : null}
                                <span className="truncate">{entry.displayName}</span>
                                <span className="font-mono text-[10px] text-[#7a5638]">@{entry.username}</span>
                              </div>
                              <div className="text-[10px] text-[#755032] truncate">{entry.farmName}</div>
                            </div>
                          </div>
                          <div className="text-xs font-bold text-[#4a2e16] tabular-nums shrink-0">
                            {rankMode === 'byLevel'
                              ? `LV.${entry.level}`
                              : rankMode === 'byCoins'
                                ? `${entry.coins.toLocaleString()} เหรียญ`
                                : rankMode === 'byOrders'
                                  ? `${entry.ordersCompleted} ออเดอร์`
                                  : `${entry.likesCount} ถูกใจ`}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
