import React, { useState } from 'react';
import {
  Check,
  Flower2,
  Gift,
  Heart,
  MessageSquareHeart,
  Send,
  Sparkles,
  Star,
  Store,
  Sun,
  Trophy,
  X,
} from 'lucide-react';
import { FriendFarmSnapshot, GuestbookEntry, buyFromFriendStand, postFriendGuestbook } from '../game/api';
import { FirebaseProfile, postFirebaseGuestbookEntry } from '../game/firebase';
import { ACHIEVEMENT_DEFS, DAILY_QUEST_DEFS, MATERIALS, PRODUCTS } from '../game/data';
import {
  NPC_LUNG_ID,
  buyUncleShopSlot,
  getNpcDisplayName,
  getNpcFarmName,
  loadOrRefreshUncleShop,
  postUncleGuestbookLocal,
} from '../game/npcFriend';
import { LevelUpInfo, MaterialId, ProductId, RoadsideSlot, SaveState } from '../game/types';
import { ServerClockSnapshot } from '../shared/worldClock';
import { CoinIcon, DiamondIcon, MaterialIcon, ProductIcon, StarIcon } from './Icons';

function Frame({
  title,
  subtitle,
  onClose,
  widthClass = 'max-w-xl',
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  widthClass?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 pb-20 bg-[#261609]/45 pointer-events-auto">
      <div className={`wood-panel rounded-2xl w-full ${widthClass} max-h-[78vh] flex flex-col overflow-hidden`}>
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#ead5ae] border-b-2 border-[#b58453]">
          <div>
            <h2 className="text-lg font-bold text-[#3d2614] leading-tight">{title}</h2>
            {subtitle ? <p className="text-xs text-[#6e492c]">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="w-8 h-8 rounded-lg bg-[#d9534f] border-2 border-[#6e1f1c] text-white flex items-center justify-center hover:brightness-110 active:translate-y-0.5 cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[3]" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto farm-scroll flex-1">{children}</div>
      </div>
    </div>
  );
}

const STICKERS = [
  { id: 'heart', label: 'หัวใจ', Icon: Heart, color: 'text-[#e11d48]' },
  { id: 'sun', label: 'แดดดี', Icon: Sun, color: 'text-[#d97706]' },
  { id: 'flower', label: 'ดอกไม้', Icon: Flower2, color: 'text-[#db2777]' },
  { id: 'star', label: 'ดาวเด่น', Icon: Star, color: 'text-[#ca8a04]' },
  { id: 'gift', label: 'ของขวัญ', Icon: Gift, color: 'text-[#2563eb]' },
] as const;

export const STICKER_ICON_MAP = Object.fromEntries(STICKERS.map((s) => [s.id, s]));

// ---------- DAILY QUESTS & ACHIEVEMENTS MODAL ----------

export const QuestsModal: React.FC<{
  state: SaveState;
  clock: ServerClockSnapshot;
  onClose: () => void;
  onClaimDaily: (questId: string) => void;
  onClaimAchievement: (achId: string) => void;
}> = ({ state, clock, onClose, onClaimDaily, onClaimAchievement }) => {
  const [tab, setTab] = useState<'daily' | 'ach'>('daily');
  const hh = Math.floor(clock.nextDailyResetSec / 3600);
  const mm = Math.floor((clock.nextDailyResetSec % 3600) / 60);
  const isSameDay = state.dailyQuestDayKey === clock.dayKey;

  return (
    <Frame
      title="ภารกิจรายวัน & ความสำเร็จ"
      subtitle={`รีเซ็ตภารกิจรายวันใน ${hh} ชม. ${mm} นาที (เวลาไทย ${clock.dayKey})`}
      onClose={onClose}
      widthClass="max-w-xl"
    >
      <div className="flex gap-2 mb-3">
        <button
          type="button"
          onClick={() => setTab('daily')}
          className={`flex-1 py-2 rounded-xl text-xs font-bold border-2 cursor-pointer flex items-center justify-center gap-1.5 ${
            tab === 'daily'
              ? 'bg-[#f5b638] border-[#6b4226] text-[#3d2614]'
              : 'bg-[#f0e2c6] border-[#c4a173] text-[#6b472a]'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          ภารกิจรายวัน
        </button>
        <button
          type="button"
          onClick={() => setTab('ach')}
          className={`flex-1 py-2 rounded-xl text-xs font-bold border-2 cursor-pointer flex items-center justify-center gap-1.5 ${
            tab === 'ach'
              ? 'bg-[#6bd5fa] border-[#164b6b] text-[#0c3047]'
              : 'bg-[#f0e2c6] border-[#c4a173] text-[#6b472a]'
          }`}
        >
          <Trophy className="w-4 h-4" />
          ความสำเร็จ (รับเพชรฟรี)
        </button>
      </div>

      <div className="space-y-2.5">
        {(tab === 'daily' ? DAILY_QUEST_DEFS : ACHIEVEMENT_DEFS).map((q) => {
          const prog =
            tab === 'daily'
              ? isSameDay
                ? state.dailyQuestProgress?.[q.metric] || 0
                : 0
              : state.stats[q.metric] || 0;
          const claimed =
            tab === 'daily'
              ? isSameDay && !!state.dailyQuestClaimed?.includes(q.id)
              : !!state.achievementsClaimed?.includes(q.id);
          const pct = Math.min(100, Math.round((prog / q.target) * 100));
          const ready = prog >= q.target && !claimed;

          return (
            <div
              key={q.id}
              className={`p-3 rounded-xl border-2 flex items-center justify-between gap-3 ${
                ready
                  ? 'bg-[#fff3bf] border-[#c98700]'
                  : claimed
                  ? 'bg-[#e3f7d8] border-[#6ca853]'
                  : 'bg-[#fff8ea] border-[#c8a372]'
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="font-bold text-sm text-[#3d2614] truncate">{q.title}</div>
                <div className="text-[11px] text-[#755032]">{q.desc}</div>
                <div className="flex items-center gap-2 mt-1.5">
                  <div className="flex-1 h-2 rounded-full bg-[#dfd0b4] border border-[#9e7448] overflow-hidden">
                    <div
                      className={`h-full ${claimed ? 'bg-[#56a839]' : ready ? 'bg-[#f59f00]' : 'bg-[#4cc9f0]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-[#5c391b] tabular-nums">
                    {Math.min(prog, q.target)}/{q.target}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 mt-1 text-[11px] font-bold">
                  <span className="flex items-center gap-0.5 text-[#8a5500]">
                    <CoinIcon className="w-3.5 h-3.5" /> {q.coinReward}
                  </span>
                  <span className="flex items-center gap-0.5 text-[#144c6e]">
                    <DiamondIcon className="w-3.5 h-3.5" /> {q.diamondReward}
                  </span>
                  <span className="text-[#3a6b24]">+{q.expReward} XP</span>
                </div>
              </div>

              {claimed ? (
                <span className="px-3 py-1.5 rounded-xl bg-[#d9f5c9] border border-[#6ca853] text-[#286614] text-xs font-bold flex items-center gap-1 shrink-0">
                  <Check className="w-3.5 h-3.5 stroke-[3]" /> รับแล้ว
                </span>
              ) : (
                <button
                  type="button"
                  disabled={!ready}
                  onClick={() => (tab === 'daily' ? onClaimDaily(q.id) : onClaimAchievement(q.id))}
                  className="green-btn px-3.5 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-40 disabled:grayscale shrink-0"
                >
                  {ready ? 'รับรางวัล!' : 'กำลังทำ'}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </Frame>
  );
};

// ---------- LEVEL UP CELEBRATION MODAL ----------

export const LevelUpModal: React.FC<{
  info: LevelUpInfo;
  onClose: () => void;
}> = ({ info, onClose }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1c1005]/55 pointer-events-auto">
    <div
      data-testid="levelup-modal"
      className="wood-panel rounded-3xl w-full max-w-sm p-6 text-center space-y-4 border-4 border-[#d99b1c] shadow-2xl"
    >
      <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
        <StarIcon className="w-20 h-20" />
        <span className="absolute text-2xl font-display font-bold text-[#143952] tabular-nums">
          {info.newLevel}
        </span>
      </div>

      <div>
        <h2 className="text-2xl font-bold text-[#6b3c00]">ยินดีด้วย! เลเวลอัป!</h2>
        <p className="text-xs font-bold text-[#7a5638] mt-0.5">
          LV.{info.oldLevel} → LV.{info.newLevel}
        </p>
      </div>

      <div className="flex items-center justify-center gap-3">
        <div className="wood-pill px-4 py-2 rounded-2xl flex items-center gap-1.5 font-bold text-[#6b3c00]">
          <CoinIcon className="w-6 h-6" />
          <span className="text-lg tabular-nums">+{info.coinsReward}</span>
        </div>
        <div className="wood-pill px-4 py-2 rounded-2xl flex items-center gap-1.5 font-bold text-[#144c6e]">
          <DiamondIcon className="w-6 h-6" />
          <span className="text-lg tabular-nums">+{info.diamondsReward}</span>
        </div>
      </div>

      {info.unlocks.length > 0 ? (
        <div className="p-3 rounded-2xl bg-[#fff8ea] border-2 border-[#c8a372] text-left">
          <div className="text-[11px] font-bold text-[#5c391b] mb-1.5 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-[#d97706]" />
            สิ่งที่ปลดล็อกใหม่:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {info.unlocks.map((u) => (
              <span
                key={u}
                className="px-2 py-0.5 rounded-lg bg-[#e3f7d8] border border-[#6ca853] text-[11px] font-bold text-[#286614]"
              >
                {u}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={onClose}
        className="green-btn w-full py-2.5 rounded-2xl text-base font-bold text-white cursor-pointer"
      >
        ยอดเยี่ยม!
      </button>
    </div>
  </div>
);

// ---------- FRIEND ROADSIDE STAND MODAL ----------

export const FriendStandModal: React.FC<{
  friend: FriendFarmSnapshot;
  coins: number;
  lang?: 'th' | 'en';
  onClose: () => void;
  onLocalPurchase: (productId: ProductId, qty: number, price: number) => { ok: boolean; error?: string };
  onLocalMaterialPurchase?: (materialId: MaterialId, qty: number, price: number) => { ok: boolean; error?: string };
  onStandUpdated: (nextStand: RoadsideSlot[]) => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}> = ({
  friend,
  coins,
  lang = 'th',
  onClose,
  onLocalPurchase,
  onLocalMaterialPurchase,
  onStandUpdated,
  onToast,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const isUncle = friend.userId === NPC_LUNG_ID;
  const uncleShop = isUncle ? loadOrRefreshUncleShop() : null;
  const crates = isUncle && uncleShop ? uncleShop.slots : friend.roadside || [];

  const restockCountdown = (() => {
    if (!uncleShop) return '';
    const remSec = Math.max(0, Math.ceil((uncleShop.nextRefreshAtMs - Date.now()) / 1000));
    const mm = Math.floor(remSec / 60);
    const ss = remSec % 60;
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  })();

  const handleBuy = async (slot: RoadsideSlot) => {
    if ((!slot.productId && !slot.materialId) || slot.sold) return;
    if (coins < slot.price) {
      onToast(lang === 'en' ? 'Not enough coins!' : 'เหรียญไม่พอซื้อสินค้านี้', 'warn');
      return;
    }

    if (isUncle) {
      // Check Barn/Silo capacity & coins before marking the NPC slot sold
      if (slot.materialId) {
        if (!onLocalMaterialPurchase) {
          onToast(lang === 'en' ? 'Storage unavailable' : 'คลังยังไม่พร้อมใช้งาน', 'warn');
          return;
        }
        const local = onLocalMaterialPurchase(slot.materialId, slot.qty, slot.price);
        if (!local.ok) {
          onToast(local.error || (lang === 'en' ? 'Storage full!' : 'คลังเต็มแล้ว'), 'warn');
          return;
        }
        const bought = buyUncleShopSlot(slot.id);
        onStandUpdated(bought.slots);
        onToast(
          lang === 'en'
            ? `Bought ${MATERIALS[slot.materialId].nameEn} ×${slot.qty}!`
            : `ซื้อ ${MATERIALS[slot.materialId].name} ×${slot.qty} จากลุงมอมแมมสำเร็จ!`,
          'gold'
        );
        return;
      }
      if (slot.productId) {
        const local = onLocalPurchase(slot.productId, slot.qty, slot.price);
        if (!local.ok) {
          onToast(local.error || (lang === 'en' ? 'Barn is full!' : 'คลังเต็มแล้ว'), 'warn');
          return;
        }
        const bought = buyUncleShopSlot(slot.id);
        onStandUpdated(bought.slots);
        onToast(
          lang === 'en'
            ? `Bought ${PRODUCTS[slot.productId].name} ×${slot.qty}!`
            : `ซื้อ ${PRODUCTS[slot.productId].name} ×${slot.qty} จากลุงมอมแมมสำเร็จ!`,
          'gold'
        );
      }
      return;
    }

    setBusyId(slot.id);
    const res = await buyFromFriendStand(friend.userId, slot.id);
    setBusyId(null);
    if (res.ok) {
      const local = onLocalPurchase(res.data.purchased.productId, res.data.purchased.qty, res.data.purchased.price);
      onStandUpdated(res.data.roadside);
      if (local.ok) {
        onToast(
          `ซื้อ ${PRODUCTS[res.data.purchased.productId].name} ×${res.data.purchased.qty} สำเร็จ!`,
          'gold'
        );
      } else {
        onToast(local.error || 'คลังเต็มแล้ว', 'warn');
      }
    } else {
      onToast(res.error, 'warn');
    }
  };

  const title = isUncle
    ? lang === 'en'
      ? `${getNpcDisplayName('en')}'s Roadside Shop`
      : `แผงขายของ${getNpcDisplayName('th')}`
    : lang === 'en'
      ? `${friend.displayName}'s Stand`
      : `แผงขายริมทางของ ${friend.displayName}`;

  const subtitle = isUncle
    ? lang === 'en'
      ? `${getNpcFarmName('en')} · Discounted daily goods · Restocks in ${restockCountdown}`
      : `${getNpcFarmName('th')} · สินค้าลดราคาพิเศษ · รีเฟรชอีก ${restockCountdown}`
    : `${friend.farmName} · เลือกซื้อผลผลิตเข้าไซโล/โรงนาของคุณได้ทันที`;

  return (
    <Frame
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      widthClass="max-w-lg"
    >
      {crates.length === 0 ? (
        <div className="py-10 text-center text-sm text-[#7a5638]">
          <Store className="w-10 h-10 mx-auto mb-2 opacity-60" />
          {lang === 'en' ? 'Nothing for sale right now.' : 'ขณะนี้ยังไม่มีสินค้าวางขายบนแผงของเพื่อน'}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {crates.map((slot) => {
            if (!slot.productId && !slot.materialId) return null;
            const isMat = Boolean(slot.materialId);
            const itemName = slot.materialId
              ? lang === 'en'
                ? MATERIALS[slot.materialId].nameEn
                : MATERIALS[slot.materialId].name
              : slot.productId
                ? PRODUCTS[slot.productId].name
                : '';
            return (
              <div
                key={slot.id}
                className={`relative p-3 rounded-xl border-2 flex flex-col items-center gap-1.5 text-center ${
                  slot.sold
                    ? 'bg-[#e8decb] border-[#b8a586] opacity-65'
                    : isMat
                      ? 'bg-[#eff6ff] border-[#60a5fa]'
                      : 'bg-[#fff8ea] border-[#c8a372]'
                }`}
              >
                {!slot.sold && slot.discountPct ? (
                  <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-[#dc2626] text-white text-[9px] font-extrabold">
                    -{slot.discountPct}%
                  </span>
                ) : null}
                <div className="w-14 h-14 rounded-xl bg-[#efe3c8] border border-[#c4a173] flex items-center justify-center relative">
                  {slot.materialId ? (
                    <MaterialIcon id={slot.materialId} className="w-10 h-10" />
                  ) : slot.productId ? (
                    <ProductIcon id={slot.productId} className="w-10 h-10" />
                  ) : null}
                  <span className="absolute bottom-0.5 right-0.5 text-[10px] font-bold px-1 rounded bg-[#6b4226] text-white tabular-nums">
                    ×{slot.qty}
                  </span>
                </div>
                <div className="font-bold text-xs text-[#3d2614] leading-tight">{itemName}</div>
                {slot.sold ? (
                  <span className="text-[11px] font-bold text-[#6e492c]">
                    {lang === 'en' ? 'SOLD' : 'ขายแล้ว'}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === slot.id || coins < slot.price}
                    onClick={() => handleBuy(slot)}
                    className="green-btn w-full py-1.5 rounded-lg text-xs font-bold text-white flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45"
                  >
                    <CoinIcon className="w-3.5 h-3.5" />
                    <span className="tabular-nums">{slot.price}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Frame>
  );
};

// ---------- FRIEND GUESTBOOK MODAL ----------

export const FriendGuestbookModal: React.FC<{
  friend: FriendFarmSnapshot;
  firebaseProfile?: FirebaseProfile | null;
  onClose: () => void;
  onGuestbookUpdated: (nextEntries: GuestbookEntry[]) => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}> = ({ friend, firebaseProfile, onClose, onGuestbookUpdated, onToast }) => {
  const [sticker, setSticker] = useState<string>('heart');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    if (friend.userId === NPC_LUNG_ID) {
      const next = postUncleGuestbookLocal(
        firebaseProfile?.uid || 'local_player',
        firebaseProfile?.displayName || 'คุณ',
        sticker,
        message.trim()
      );
      setMessage('');
      onGuestbookUpdated(next);
      onToast('ฝากข้อความให้ลุงมอมแมมเรียบร้อย!', 'gold');
      return;
    }
    setBusy(true);
    if (firebaseProfile) {
      const fbRes = await postFirebaseGuestbookEntry(friend.userId, firebaseProfile, sticker, message.trim());
      setBusy(false);
      if (fbRes.ok) {
        setMessage('');
        onGuestbookUpdated(fbRes.guestbook);
        onToast('ฝากข้อความทักทายเรียบร้อย!', 'gold');
      } else {
        onToast(fbRes.error, 'warn');
      }
      return;
    }
    const res = await postFriendGuestbook(friend.userId, sticker, message.trim());
    setBusy(false);
    if (res.ok) {
      setMessage('');
      onGuestbookUpdated(res.data.guestbook);
      onToast('ฝากข้อความทักทายเรียบร้อย!', 'gold');
    } else {
      onToast(res.error, 'warn');
    }
  };

  return (
    <Frame
      title={`สมุดเยี่ยมฟาร์มของ ${friend.displayName}`}
      subtitle="ฝากข้อความสั้นๆ พร้อมสติกเกอร์น่ารักทักทายเพื่อนบ้าน"
      onClose={onClose}
      widthClass="max-w-lg"
    >
      <form onSubmit={handlePost} className="space-y-2.5 mb-4 pb-4 border-b-2 border-[#d4b68c]">
        <div className="flex items-center gap-1.5 flex-wrap">
          {STICKERS.map((s) => {
            const Icon = s.Icon;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSticker(s.id)}
                className={`px-2.5 py-1 rounded-xl border-2 text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  sticker === s.id
                    ? 'bg-[#ffde7a] border-[#6b4226] text-[#3d2614]'
                    : 'bg-[#fff8ea] border-[#c8a372] text-[#6b472a]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${s.color}`} />
                {s.label}
              </button>
            );
          })}
        </div>
        <div className="flex gap-2">
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={120}
            placeholder="พิมพ์คำทักทาย (เช่น ฟาร์มสวยมากครับ!)"
            className="flex-1 px-3 py-2 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-xs text-[#3d2614]"
          />
          <button
            type="submit"
            disabled={busy || !message.trim()}
            className="green-btn px-3.5 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1 cursor-pointer disabled:opacity-45"
          >
            <Send className="w-3.5 h-3.5" /> ส่ง
          </button>
        </div>
      </form>

      <div className="space-y-2">
        {(friend.guestbook || []).length === 0 ? (
          <div className="py-6 text-center text-xs text-[#7a5638]">
            <MessageSquareHeart className="w-8 h-8 mx-auto mb-1 opacity-60" />
            ยังไม่มีข้อความฝากไว้ มาเป็นคนแรกกันเลย!
          </div>
        ) : (
          (friend.guestbook || []).map((entry) => {
            const st = STICKER_ICON_MAP[entry.sticker] || STICKERS[0];
            const StIcon = st.Icon;
            return (
              <div
                key={entry.id}
                className="p-2.5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex items-start gap-2.5"
              >
                <div className="w-8 h-8 rounded-full bg-[#efe3c8] border border-[#c4a173] flex items-center justify-center shrink-0">
                  <StIcon className={`w-4 h-4 ${st.color}`} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold text-[#4a2e16]">{entry.fromName}</div>
                  <div className="text-xs text-[#3d2614] break-words">{entry.message}</div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </Frame>
  );
};
