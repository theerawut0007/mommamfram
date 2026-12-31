import React, { useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Backpack,
  BatteryCharging,
  Bug,
  CalendarHeart,
  Camera,
  ChevronRight,
  CloudRain,
  FileJson,
  Flame,
  Flower2,
  Footprints,
  Globe,
  Grid3x3,
  Landmark,
  Languages,
  LayoutGrid,
  Mail,
  MessageCircle,
  Music,
  Music2,
  Newspaper,
  Package,
  Pause,
  Phone,
  Shield,
  ShoppingBag,
  Signal,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Store,
  Sun,
  Sunrise,
  Sunset,
  TrendingUp,
  Truck,
  User,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { CoinIcon, DiamondIcon, ProductIcon, StarIcon } from './Icons';
import { CallPhase } from './MinimizedCallBar';
import {
  BugReportApp,
  CallsApp,
  EnhancedProfileApp,
  MessengerApp,
  SocialFeedApp,
} from './PhoneApps';
import { GlobalBankApp, GlobalMarketApp } from './GlobalEconomyBankApps';
import { MATERIALS, PLACEABLES, PRODUCTS } from '../game/data';
import { Lang } from '../game/i18n';
import {
  BugCategory,
  BugReport,
  MessengerThread,
  PhoneContact,
  PlayerPhoneProfile,
  SocialPost,
  SocialPostKind,
} from '../game/phoneSocial';
import { getStorageUsed } from '../game/rules';
import { MaterialId, PlaceableKind, ProductId, SaveState } from '../game/types';
import { ServerClockSnapshot } from '../shared/worldClock';
import type { GlobalEconomyState } from '../shared/globalEconomy';
import type { BankAccount } from '../shared/globalBank';
import type { CallLogEntry, DirectMessageItem } from '../shared/phoneSystem';
import type { VoiceLinkState } from '../game/voiceCall';

export type PhoneAppId =
  | 'home'
  | 'calls'
  | 'messenger'
  | 'feed'
  | 'storage'
  | 'orders_market'
  | 'global_market'
  | 'global_bank'
  | 'settings'
  | 'profile'
  | 'bug_report';

export interface FarmSmartphoneProps {
  open: boolean;
  activeApp: PhoneAppId;
  onChangeApp: (app: PhoneAppId) => void;
  onClose: () => void;
  lang: Lang;
  onToggleLang: () => void;
  state: SaveState;
  clock: ServerClockSnapshot;
  expPct: number;
  expNeeded: number;
  readyOrdersCount: number;
  storedDecorCount: number;
  claimableQuestsCount: number;
  unreadMailboxCount: number;
  pendingFriendCount: number;
  onlineCount: number;
  loggedInName: string | null;
  adminUnlocked: boolean;
  onOpenShop: () => void;
  onOpenStorageModal: (tab: 'barn' | 'silo') => void;
  onOpenDecorStorage: () => void;
  onPlaceFromStorage: (kind: PlaceableKind) => void;
  onOpenOrdersModal: () => void;
  onOpenRoadsideModal: () => void;
  onOpenMultiplayer: (initialTab?: 'players' | 'chat' | 'trades' | 'market' | 'rank') => void;
  onOpenQuests: () => void;
  onOpenMailbox: () => void;
  onOpenDaily: () => void;
  onOpenFriends: () => void;
  onOpenAccount: () => void;
  onOpenAdmin: () => void;
  onOpenGraphics: () => void;
  onOpenLayoutJson: () => void;
  onOpenPause: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onToggleGrid: () => void;
  onEnterFpv: () => void;
  onEnterEditMode?: () => void;
  onEnterPhotoMode: () => void;
  onFastForward: (seconds: number) => void;
  // Social, Voice Call, Messenger, Profile & Bug Report props
  contacts: PhoneContact[];
  selfPhoneNumber: string;
  callHistory: CallLogEntry[];
  callContact: PhoneContact | null;
  callPhase: CallPhase;
  callDurationSec: number;
  callMuted: boolean;
  callSpeaker: boolean;
  peerHeld: boolean;
  voiceLinkState: VoiceLinkState;
  onStartCall: (contact: PhoneContact) => void;
  onDialNumber: (rawDigits: string) => void;
  onAcceptCall: () => void;
  onToggleCallHold: () => void;
  onToggleCallMute: () => void;
  onToggleCallSpeaker: () => void;
  onEndCall: () => void;
  onClearCallHistory: () => void;
  messengerThreads: MessengerThread[];
  unreadChatCount: number;
  currentUserId?: string;
  currentUserName?: string;
  wsConnected?: boolean;
  serverDmMessages?: Record<string, DirectMessageItem[]>;
  serverDmUnreadByPeer?: Record<string, number>;
  serverDmLastByPeer?: Record<string, DirectMessageItem>;
  typingByPeer?: Record<string, boolean>;
  onDirectMessagesChanged?: () => void;
  onActiveChatThreadChange?: (contactId: string | null) => void;
  onSelectChatThread: (contactId: string) => void;
  onTypingChange?: (contactId: string, isTyping: boolean) => void;
  onSendChatMessage: (
    contactId: string,
    payload: {
      text: string;
      stickerId?: string;
      invite?: { type: 'visit_farm' | 'buy_stand'; farmName: string; level: number };
    }
  ) => void;
  socialPosts: SocialPost[];
  onCaptureScreenshot: () => string | null;
  onCreateSocialPost: (input: {
    kind: SocialPostKind;
    caption: string;
    imageDataUrl?: string;
    market?: { productId: ProductId; qty: number; price: number };
    poll?: { question: string; options: string[] };
  }) => { ok: boolean; error?: string };
  onTogglePostLike: (postId: string) => void;
  onAddPostComment: (postId: string, text: string) => void;
  onVotePostPoll: (postId: string, optionId: string) => void;
  onBuyMarketPost: (postId: string) => void;
  phoneProfile: PlayerPhoneProfile;
  onUpdatePhoneProfile: (next: PlayerPhoneProfile) => void;
  bugReports: BugReport[];
  onSubmitBugReport: (category: BugCategory, description: string, snapshot?: string) => void;
  // Global Economy & Autonomous Bank props
  economyState: GlobalEconomyState;
  onEconomyChange: (eco: GlobalEconomyState) => void;
  bankAccount: BankAccount;
  onBankAccountChange: (acc: BankAccount) => void;
  onBankWalletDelta: (deltaCoins: number, deltaDiamonds?: number) => boolean;
  onSellEconomyItem: (params: {
    itemKind: 'product' | 'material';
    itemId: string;
    quantity: number;
    rewardType: 'coins' | 'diamonds';
    rewardAmount: number;
  }) => boolean;
  onEconomyNotify: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}

function formatClockTime(clock: ServerClockSnapshot): string {
  const secLeft = Math.max(0, Math.floor(clock.phaseRemainingSec));
  const mm = String(Math.floor(secLeft / 60)).padStart(2, '0');
  const ss = String(secLeft % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function FarmSmartphone({
  open,
  activeApp,
  onChangeApp,
  onClose,
  lang,
  onToggleLang,
  state,
  clock,
  expPct,
  expNeeded,
  readyOrdersCount,
  storedDecorCount,
  claimableQuestsCount,
  unreadMailboxCount,
  pendingFriendCount,
  onlineCount,
  loggedInName,
  adminUnlocked,
  onOpenShop,
  onOpenStorageModal,
  onOpenDecorStorage,
  onPlaceFromStorage,
  onOpenOrdersModal,
  onOpenRoadsideModal,
  onOpenMultiplayer,
  onOpenQuests,
  onOpenMailbox,
  onOpenDaily,
  onOpenFriends,
  onOpenAccount,
  onOpenAdmin,
  onOpenGraphics,
  onOpenLayoutJson,
  onOpenPause,
  onToggleMute,
  onToggleMusic,
  onToggleGrid,
  onEnterFpv,
  onEnterEditMode,
  onEnterPhotoMode,
  onFastForward,
  contacts,
  selfPhoneNumber,
  callHistory,
  callContact,
  callPhase,
  callDurationSec,
  callMuted,
  callSpeaker,
  peerHeld,
  voiceLinkState,
  onStartCall,
  onDialNumber,
  onAcceptCall,
  onToggleCallHold,
  onToggleCallMute,
  onToggleCallSpeaker,
  onEndCall,
  onClearCallHistory,
  messengerThreads,
  unreadChatCount,
  currentUserId,
  currentUserName,
  wsConnected,
  serverDmMessages,
  serverDmUnreadByPeer,
  serverDmLastByPeer,
  typingByPeer,
  onDirectMessagesChanged,
  onActiveChatThreadChange,
  onSelectChatThread,
  onTypingChange,
  onSendChatMessage,
  socialPosts,
  onCaptureScreenshot,
  onCreateSocialPost,
  onTogglePostLike,
  onAddPostComment,
  onVotePostPoll,
  onBuyMarketPost,
  phoneProfile,
  onUpdatePhoneProfile,
  bugReports,
  onSubmitBugReport,
  economyState,
  onEconomyChange,
  bankAccount,
  onBankAccountChange,
  onBankWalletDelta,
  onSellEconomyItem,
  onEconomyNotify,
}: FarmSmartphoneProps) {
  const isEn = lang === 'en';
  const [storageTab, setStorageTab] = useState<'barn' | 'silo' | 'decor'>('barn');
  const [pendingChatContactId, setPendingChatContactId] = useState<string | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDraggingSheet, setIsDraggingSheet] = useState(false);
  const dragStartYRef = useRef<number | null>(null);

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target instanceof HTMLElement && e.target.closest('button')) return;
    dragStartYRef.current = e.clientY;
    setIsDraggingSheet(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const delta = Math.max(0, e.clientY - dragStartYRef.current);
    setDragOffsetY(delta);
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const delta = Math.max(0, e.clientY - dragStartYRef.current);
    dragStartYRef.current = null;
    setIsDraggingSheet(false);
    setDragOffsetY(0);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (delta >= 72) {
      onClose();
    }
  };

  const barnUsed = getStorageUsed(state, 'barn');
  const siloUsed = getStorageUsed(state, 'silo');

  const barnEntries = (Object.entries(state.inventory || {}) as Array<[ProductId, number]>)
    .filter(([pid, qty]) => qty > 0 && Boolean(PRODUCTS[pid]))
    .sort((a, b) => b[1] - a[1]);

  const decorEntries = (Object.entries(state.storedDecor || {}) as Array<[PlaceableKind, number]>)
    .filter(([kind, qty]) => qty > 0 && Boolean(PLACEABLES[kind]))
    .sort((a, b) => b[1] - a[1]);

  const materialEntries = Object.entries(state.materials || {}).filter(([, qty]) => (qty || 0) > 0);

  const weatherBadgeIcon = clock.weatherActive ? (
    clock.weatherEffective === 'rain' ? (
      <CloudRain className="w-3.5 h-3.5 text-[#38bdf8]" />
    ) : clock.weatherEffective === 'snow' ? (
      <Snowflake className="w-3.5 h-3.5 text-[#7dd3fc]" />
    ) : clock.weatherEffective === 'spring' ? (
      <Flower2 className="w-3.5 h-3.5 text-[#f472b6]" />
    ) : (
      <Flame className="w-3.5 h-3.5 text-[#fb923c]" />
    )
  ) : null;

  const phaseIcon =
    clock.phase === 'morning' ? (
      <Sunrise className="w-3.5 h-3.5 text-[#fbbf24]" />
    ) : clock.phase === 'noon' ? (
      <Sun className="w-3.5 h-3.5 text-[#fde047]" />
    ) : (
      <Sunset className="w-3.5 h-3.5 text-[#fb923c]" />
    );

  const appTitle =
    activeApp === 'calls'
      ? isEn
        ? 'Phone Calls'
        : 'โทรศัพท์'
      : activeApp === 'messenger'
        ? isEn
          ? 'Messenger'
          : 'แชทเพื่อน'
        : activeApp === 'feed'
          ? isEn
            ? 'Farm Feed'
            : 'ฟีดฟาร์ม'
          : activeApp === 'bug_report'
            ? isEn
              ? 'Bug Report'
              : 'แจ้งบั๊ก & ช่วยเหลือ'
            : activeApp === 'storage'
              ? isEn
                ? 'Inventory & Bag'
                : 'คลังของ & กระเป๋า'
              : activeApp === 'orders_market'
                ? isEn
                  ? 'Orders & Market'
                  : 'ออเดอร์ & ตลาด'
                : activeApp === 'global_market'
                  ? isEn
                    ? 'Global Market'
                    : 'ตลาดกลางเศรษฐกิจโลก'
                  : activeApp === 'global_bank'
                    ? isEn
                      ? 'Global Bank'
                      : 'ธนาคารสากลอัตโนมัติ'
                    : activeApp === 'settings'
                      ? isEn
                        ? 'Settings'
                        : 'ตั้งค่า & ภาษา'
                      : activeApp === 'profile'
                        ? isEn
                          ? 'Player Profile'
                          : 'โปรไฟล์ผู้เล่น'
                        : isEn
                          ? 'Farm Phone'
                          : 'สมาร์ตโฟนฟาร์ม';

  const marketActiveCount = (state.roadside || []).filter((s) => s.productId !== null).length;

  return (
    <div
      aria-hidden={!open}
      inert={!open ? true : undefined}
      onWheel={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      className={`fixed inset-0 z-[60] pointer-events-none transition-opacity duration-250 ease-out ${
        open ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Clickable dim shield to put phone away without losing state */}
      <div
        onClick={onClose}
        onPointerDown={(e) => e.stopPropagation()}
        className={`fixed inset-0 bg-black/35 transition-opacity duration-250 touch-none ${
          open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      {/* Stylized Smartphone Positioner — Centered roomy sheet on mobile portrait, wide compact sheet on mobile landscape, bottom-right on desktop/tablet */}
      <div
        className={`fixed bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-[min(368px,calc(100vw-0.9rem))] h-[min(600px,calc(100dvh-max(1.2rem,env(safe-area-inset-top)+0.6rem)-env(safe-area-inset-bottom)))] sm:left-auto sm:translate-x-0 sm:bottom-[max(4.75rem,calc(env(safe-area-inset-bottom)+4.5rem))] sm:right-[max(1.1rem,env(safe-area-inset-right))] sm:w-[336px] sm:h-[min(560px,calc(100dvh-6rem))] [@media(max-height:500px)]:left-1/2 [@media(max-height:500px)]:-translate-x-1/2 [@media(max-height:500px)]:right-auto [@media(max-height:500px)]:bottom-[max(0.35rem,env(safe-area-inset-bottom))] [@media(max-height:500px)]:w-[min(580px,calc(100vw-1.5rem))] [@media(max-height:500px)]:h-[calc(100dvh-0.75rem)] pointer-events-none`}
      >
      <div
        data-testid="farm-smartphone"
        onPointerDown={(e) => e.stopPropagation()}
        style={
          open && dragOffsetY > 0
            ? { transform: `translateY(${dragOffsetY}px)`, transition: 'none' }
            : undefined
        }
        className={`relative w-full h-full select-none rounded-[34px] p-[8px] sm:rounded-[38px] sm:p-[9px] [@media(max-height:500px)]:rounded-[26px] [@media(max-height:500px)]:p-[6px] bg-[#2f1e12] border-[3px] border-[#b78a56] shadow-[0_24px_60px_rgba(20,10,0,0.62)] ${
          isDraggingSheet ? '' : 'transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
        } ${
          open
            ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
            : 'pointer-events-none translate-y-12 scale-95 opacity-0'
        }`}
      >
        {/* Subtle decorative side volume / power rails (desktop portrait only) */}
        <div className="hidden sm:block [@media(max-height:500px)]:hidden absolute -left-[4px] top-24 w-[3px] h-10 rounded-l bg-[#a87b47]" aria-hidden="true" />
        <div className="hidden sm:block [@media(max-height:500px)]:hidden absolute -left-[4px] top-36 w-[3px] h-10 rounded-l bg-[#a87b47]" aria-hidden="true" />
        <div className="hidden sm:block [@media(max-height:500px)]:hidden absolute -right-[4px] top-28 w-[3px] h-14 rounded-r bg-[#a87b47]" aria-hidden="true" />

        {/* Screen Container */}
        <div className="relative w-full h-full rounded-[26px] sm:rounded-[30px] [@media(max-height:500px)]:rounded-[20px] overflow-hidden flex flex-col bg-[#1f2937] border border-[#593a22]">
          {/* Farm-Themed Live Wallpaper (CSS + lightweight SVG hills, zero blur) */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                clock.phase === 'morning'
                  ? 'linear-gradient(180deg, #56b4e9 0%, #a8e0ff 42%, #ffe7b8 68%, #7cc45a 68%, #4e9a34 100%)'
                  : clock.phase === 'noon'
                    ? 'linear-gradient(180deg, #3298db 0%, #8cd2ff 46%, #d9f3ff 68%, #76c94c 68%, #448f2c 100%)'
                    : 'linear-gradient(180deg, #3b2d68 0%, #b85d79 40%, #f7a66a 68%, #5e9443 68%, #346624 100%)',
            }}
          >
            {/* Soft clouds */}
            <div className="absolute top-12 left-6 w-16 h-5 rounded-full bg-white/55" />
            <div className="absolute top-10 left-10 w-8 h-6 rounded-full bg-white/60" />
            <div className="absolute top-20 right-7 w-14 h-4 rounded-full bg-white/45" />
            {/* Sun / moon glow */}
            <div
              className="absolute top-11 right-10 w-9 h-9 rounded-full shadow-lg"
              style={{
                background:
                  clock.phase === 'evening' ? '#ffd1a3' : '#fff5b8',
              }}
            />
            {/* Layered farm hills silhouette */}
            <svg
              viewBox="0 0 320 140"
              preserveAspectRatio="none"
              className="absolute bottom-0 left-0 w-full h-36 opacity-95"
            >
              <path d="M0,70 Q80,30 165,68 T320,58 L320,140 L0,140 Z" fill="#6ab547" />
              <path d="M0,88 Q95,55 190,92 T320,84 L320,140 L0,140 Z" fill="#4f9931" />
              {/* Tiny cozy barn silhouette */}
              <g transform="translate(218,52)">
                <rect x="4" y="14" width="28" height="20" fill="#b8372c" />
                <polygon points="0,16 18,3 36,16" fill="#6d231b" />
                <rect x="13" y="21" width="10" height="13" fill="#ffe7c2" />
              </g>
              {/* Tiny silo */}
              <rect x="250" y="54" width="10" height="32" rx="3" fill="#dfd5c3" />
              <path d="M250,55 A5,5 0 0,1 260,55 Z" fill="#b8372c" />
            </svg>
          </div>

          {/* Status Bar (also supports swipe-down-to-close on touch screens!) */}
          <div
            onPointerDown={handleDragStart}
            onPointerMove={handleDragMove}
            onPointerUp={handleDragEnd}
            onPointerCancel={handleDragEnd}
            className="relative z-10 flex items-center justify-between px-4 pt-2 pb-1.5 [@media(max-height:500px)]:pt-1.5 [@media(max-height:500px)]:pb-1 text-white text-[11px] font-bold drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] touch-none cursor-grab active:cursor-grabbing"
          >
            <div className="flex items-center gap-1 tabular-nums">
              {phaseIcon}
              <span>{formatClockTime(clock)}</span>
              {weatherBadgeIcon}
            </div>

            {/* Dynamic Island / Swipe Handle */}
            <div className="w-16 h-4 rounded-full bg-[#1a120c] border border-white/15 flex items-center justify-center">
              <span className="w-7 h-1 rounded-full bg-white/40 sm:hidden [@media(max-height:500px)]:block" />
              <span className="hidden sm:block [@media(max-height:500px)]:hidden w-1.5 h-1.5 rounded-full bg-[#2e5d3a] ml-auto mr-1.5" />
            </div>

            <div className="flex items-center gap-1">
              <Signal className="w-3.5 h-3.5" />
              <Wifi className="w-3.5 h-3.5" />
              <span className="flex items-center gap-0.5 text-[10px] tabular-nums">
                <BatteryCharging className="w-4 h-4 text-[#86efac]" />
                94%
              </span>
            </div>
          </div>

          {/* Sub-App Header (when inside an in-phone app) */}
          {activeApp !== 'home' ? (
            <div className="relative z-10 mx-2.5 mt-1 mb-1.5 px-2 py-1.5 rounded-2xl bg-[#fff8e7] border-2 border-[#7a4b25] shadow-md flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onChangeApp('home')}
                className="w-9 h-9 sm:w-8 sm:h-8 rounded-xl bg-[#e8cfa3] hover:bg-[#dfc08b] border border-[#7a4b25]/50 text-[#3d2614] flex items-center justify-center cursor-pointer active:scale-95 transition touch-manipulation shrink-0"
                aria-label={isEn ? 'Back to Home' : 'กลับหน้าหลัก'}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <span className="text-xs sm:text-xs font-extrabold text-[#3d2614] truncate">{appTitle}</span>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 sm:w-8 sm:h-8 rounded-xl bg-[#d9534f] text-white border border-[#6e1f1c] flex items-center justify-center cursor-pointer active:scale-95 transition touch-manipulation shrink-0"
                aria-label={isEn ? 'Close Phone' : 'ปิดสมาร์ตโฟน'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="relative z-10 flex items-center justify-between px-4 pt-1 pb-1 shrink-0">
              <div className="px-2.5 py-1 rounded-full bg-[#2f1e12]/60 text-[#fff6df] text-[10px] font-bold flex items-center gap-1">
                <StarIcon className="w-3.5 h-3.5" />
                <span>
                  LV.{state.level} ·{' '}
                  {isEn
                    ? clock.phase === 'morning'
                      ? 'Morning'
                      : clock.phase === 'noon'
                        ? 'Noon'
                        : 'Evening'
                    : clock.phaseLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-[#2f1e12]/70 hover:bg-[#d9534f] text-white flex items-center justify-center cursor-pointer transition active:scale-95 touch-manipulation"
                aria-label={isEn ? 'Put phone away' : 'เก็บสมาร์ตโฟน'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Main Screen Body (momentum scrolling + overscroll contained so WebGL never pans) */}
          <div className="relative z-10 flex-1 min-h-0 flex flex-col overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] px-3 pb-2 [@media(max-height:500px)]:px-2.5 no-scrollbar">
            {/* ---------- HOME SCREEN ---------- */}
            <div className={activeApp === 'home' ? 'flex flex-col gap-3 [@media(max-height:500px)]:gap-2 pt-1' : 'hidden'}>
                {/* Compact Weather & Farm Summary Widget */}
                <div className="rounded-2xl bg-[#fff7e3]/95 border-2 border-[#8c5a2b]/70 px-3 py-2 shadow-md flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold text-[#3d2614] truncate">
                      {loggedInName || (isEn ? 'Sunnyvale Farmer' : 'ฟาร์มสุขใจ')}
                    </div>
                    <div className="text-[10px] font-bold text-[#7a5638] truncate">
                      {clock.weatherLabel} · {isEn ? `${onlineCount} online` : `ออนไลน์ ${onlineCount}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="flex items-center gap-1 text-[11px] font-extrabold text-[#5c3800] tabular-nums">
                      <CoinIcon className="w-3.5 h-3.5" />
                      <span>{Math.round(state.coins).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-0.5 text-[11px] font-extrabold text-[#144c6e] tabular-nums">
                      <DiamondIcon className="w-3.5 h-3.5" />
                      <span>{(state.diamonds ?? 0).toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {/* 16 Farm Apps Grid (4×4 portrait, 8×2 short mobile landscape) */}
                <div className="grid grid-cols-4 [@media(max-height:500px)]:grid-cols-8 gap-x-1.5 gap-y-2.5 [@media(max-height:500px)]:gap-y-2 pt-0.5">
                  <AppIconBtn
                    label={isEn ? 'Calls' : 'โทร'}
                    gradient={
                      callPhase === 'incoming'
                        ? 'from-[#22c55e] to-[#15803d]'
                        : callPhase !== 'idle'
                          ? 'from-[#0ea5e9] to-[#0369a1]'
                          : 'from-[#16a34a] to-[#14532d]'
                    }
                    icon={<Phone className={`w-5 h-5 ${callPhase === 'incoming' ? 'animate-pulse' : ''}`} />}
                    badge={callPhase === 'incoming' ? 1 : undefined}
                    dot={callPhase === 'active' || callPhase === 'held'}
                    onClick={() => onChangeApp('calls')}
                  />
                  <AppIconBtn
                    label={isEn ? 'Chat' : 'แชท'}
                    gradient="from-[#06b6d4] to-[#0e7490]"
                    icon={<MessageCircle className="w-5 h-5" />}
                    badge={unreadChatCount > 0 ? unreadChatCount : undefined}
                    onClick={() => onChangeApp('messenger')}
                  />
                  <AppIconBtn
                    label={isEn ? 'Feed' : 'ฟีด'}
                    gradient="from-[#f59e0b] to-[#b45309]"
                    icon={<Newspaper className="w-5 h-5" />}
                    onClick={() => onChangeApp('feed')}
                  />
                  <AppIconBtn
                    label={isEn ? 'Shop' : 'ร้านค้า'}
                    gradient="from-[#f97316] to-[#c2410c]"
                    icon={<ShoppingBag className="w-5 h-5" />}
                    onClick={onOpenShop}
                  />
                  <AppIconBtn
                    label={isEn ? 'Storage' : 'คลังของ'}
                    gradient="from-[#d97706] to-[#92400e]"
                    icon={<Package className="w-5 h-5" />}
                    badge={storedDecorCount > 0 ? storedDecorCount : undefined}
                    onClick={() => onChangeApp('storage')}
                  />
                  <AppIconBtn
                    label={isEn ? 'Orders' : 'ออเดอร์'}
                    gradient="from-[#22c55e] to-[#166534]"
                    icon={<Truck className="w-5 h-5" />}
                    badge={readyOrdersCount > 0 ? readyOrdersCount : undefined}
                    onClick={() => onChangeApp('orders_market')}
                  />
                  <AppIconBtn
                    label={isEn ? 'Profile' : 'โปรไฟล์'}
                    gradient="from-[#2563eb] to-[#1e3a8a]"
                    icon={<User className="w-5 h-5" />}
                    dot={Boolean(loggedInName)}
                    onClick={() => onChangeApp('profile')}
                  />
                  {adminUnlocked ? (
                    <AppIconBtn
                      label={isEn ? 'Admin Panel' : 'แผงแอดมิน'}
                      gradient="from-[#9333ea] to-[#581c87]"
                      icon={<Shield className="w-5 h-5 text-amber-200" />}
                      onClick={onOpenAdmin}
                    />
                  ) : null}
                  <AppIconBtn
                    label={isEn ? 'Settings' : 'ตั้งค่า'}
                    gradient="from-[#64748b] to-[#334155]"
                    icon={<SlidersHorizontal className="w-5 h-5" />}
                    onClick={() => onChangeApp('settings')}
                  />

                  <AppIconBtn
                    label={isEn ? 'Photo' : 'ถ่ายรูป'}
                    gradient="from-[#0ea5e9] to-[#0369a1]"
                    icon={<Camera className="w-5 h-5" />}
                    onClick={onEnterPhotoMode}
                  />
                  {onEnterEditMode ? (
                    <AppIconBtn
                      label={isEn ? 'Edit Farm' : 'จัดฟาร์ม'}
                      gradient="from-[#10b981] to-[#047857]"
                      icon={<LayoutGrid className="w-5 h-5" />}
                      onClick={onEnterEditMode}
                    />
                  ) : null}
                  <AppIconBtn
                    label={isEn ? 'Quests' : 'ภารกิจ'}
                    gradient="from-[#eab308] to-[#a16207]"
                    icon={<Sparkles className="w-5 h-5" />}
                    badge={claimableQuestsCount > 0 ? claimableQuestsCount : undefined}
                    onClick={onOpenQuests}
                  />
                  <AppIconBtn
                    label={isEn ? 'Mail' : 'จดหมาย'}
                    gradient="from-[#ec4899] to-[#be185d]"
                    icon={<Mail className="w-5 h-5" />}
                    badge={unreadMailboxCount > 0 ? unreadMailboxCount : undefined}
                    onClick={onOpenMailbox}
                  />
                  <AppIconBtn
                    label={isEn ? 'Daily' : 'รายวัน'}
                    gradient="from-[#f43f5e] to-[#9f1239]"
                    icon={<CalendarHeart className="w-5 h-5" />}
                    onClick={onOpenDaily}
                  />
                  <AppIconBtn
                    label={isEn ? 'Friends' : 'เพื่อน'}
                    gradient="from-[#14b8a6] to-[#0f766e]"
                    icon={<Users className="w-5 h-5" />}
                    badge={pendingFriendCount > 0 ? pendingFriendCount : undefined}
                    onClick={onOpenFriends}
                  />
                  <AppIconBtn
                    label={isEn ? 'Market' : 'ออนไลน์'}
                    gradient="from-[#6366f1] to-[#3730a3]"
                    icon={<Globe className="w-5 h-5" />}
                    onClick={() => onOpenMultiplayer('market')}
                  />
                  <AppIconBtn
                    label={isEn ? 'Walk' : 'เดินชม'}
                    gradient="from-[#84cc16] to-[#3f6212]"
                    icon={<Footprints className="w-5 h-5" />}
                    onClick={onEnterFpv}
                  />
                  <AppIconBtn
                    label={isEn ? 'Report' : 'แจ้งบั๊ก'}
                    gradient="from-[#ef4444] to-[#991b1b]"
                    icon={<Bug className="w-5 h-5" />}
                    badge={bugReports.filter((r) => r.status === 'resolved' && r.replies.length > 0).length || undefined}
                    onClick={() => onChangeApp('bug_report')}
                  />
                  <AppIconBtn
                    label={isEn ? 'Economy' : 'ตลาดโลก'}
                    gradient="from-[#0d9488] to-[#115e59]"
                    icon={<TrendingUp className="w-5 h-5" />}
                    badge={economyState.flashOrders.length > 0 ? economyState.flashOrders.length : undefined}
                    onClick={() => onChangeApp('global_market')}
                  />
                  <AppIconBtn
                    label={isEn ? 'Bank' : 'ธนาคาร'}
                    gradient="from-[#059669] to-[#064e3b]"
                    icon={<Landmark className="w-5 h-5" />}
                    badge={bankAccount.loans.filter((l) => l.status === 'overdue').length || undefined}
                    onClick={() => onChangeApp('global_bank')}
                  />
                </div>
              </div>

            {/* ---------- CALLS APP ---------- */}
            <div className={activeApp === 'calls' ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}>
              <CallsApp
                contacts={contacts}
                selfPhoneNumber={selfPhoneNumber}
                callHistory={callHistory}
                callContact={callContact}
                callPhase={callPhase}
                callDurationSec={callDurationSec}
                callMuted={callMuted}
                callSpeaker={callSpeaker}
                peerHeld={peerHeld}
                voiceLinkState={voiceLinkState}
                isEn={isEn}
                onStartCall={onStartCall}
                onDialNumber={onDialNumber}
                onAcceptCall={onAcceptCall}
                onToggleHold={onToggleCallHold}
                onToggleMute={onToggleCallMute}
                onToggleSpeaker={onToggleCallSpeaker}
                onEndCall={onEndCall}
                onMinimizeCall={onClose}
                onClearHistory={onClearCallHistory}
                onOpenChatWithContact={(contact) => {
                  setPendingChatContactId(contact.id);
                  onChangeApp('messenger');
                }}
              />
            </div>

            {/* ---------- MESSENGER APP ---------- */}
            <div className={activeApp === 'messenger' ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}>
              <MessengerApp
                contacts={contacts}
                threads={messengerThreads}
                currentUserId={currentUserId}
                currentUserName={currentUserName}
                farmName={loggedInName || (isEn ? 'Sunnyvale Farm' : 'ฟาร์มสุขใจ')}
                farmLevel={state.level}
                isEn={isEn}
                wsConnected={wsConnected}
                serverDmMessages={serverDmMessages}
                serverDmUnreadByPeer={serverDmUnreadByPeer}
                serverDmLastByPeer={serverDmLastByPeer}
                typingByPeer={typingByPeer}
                initialActiveContactId={pendingChatContactId}
                isVisible={open && activeApp === 'messenger'}
                onClearInitialActiveContact={() => setPendingChatContactId(null)}
                onActiveThreadChange={onActiveChatThreadChange}
                onSelectThread={onSelectChatThread}
                onTypingChange={onTypingChange}
                onSendMessage={onSendChatMessage}
                onDirectMessagesChanged={onDirectMessagesChanged}
                onStartCall={onStartCall}
              />
            </div>

            {/* ---------- SOCIAL FEED APP ---------- */}
            <div className={activeApp === 'feed' ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}>
              <SocialFeedApp
                posts={socialPosts}
                currentUserId={currentUserId}
                state={state}
                isEn={isEn}
                onCaptureScreenshot={onCaptureScreenshot}
                onCreatePost={onCreateSocialPost}
                onToggleLike={onTogglePostLike}
                onAddComment={onAddPostComment}
                onVotePoll={onVotePostPoll}
                onBuyMarketPost={onBuyMarketPost}
              />
            </div>

            {/* ---------- BUG REPORT APP ---------- */}
            <div className={activeApp === 'bug_report' ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}>
              <BugReportApp
                state={state}
                reports={bugReports}
                isEn={isEn}
                onSubmitReport={onSubmitBugReport}
              />
            </div>

            {/* ---------- STORAGE & DECOR BAG APP ---------- */}
            <div className={activeApp === 'storage' ? 'bg-[#fff8ea] rounded-2xl border-2 border-[#8c5a2b] p-2.5 flex flex-col gap-2 shadow-lg flex-1 min-h-0' : 'hidden'}>
                {/* Tab Switcher */}
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { id: 'barn' as const, label: isEn ? 'Barn' : 'โรงนา', icon: <Package className="w-3.5 h-3.5" /> },
                    { id: 'silo' as const, label: isEn ? 'Silo' : 'ยุ้งฉาง', icon: <Archive className="w-3.5 h-3.5" /> },
                    { id: 'decor' as const, label: isEn ? 'Bag' : 'ของแต่ง', icon: <Backpack className="w-3.5 h-3.5" /> },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setStorageTab(t.id)}
                      className={`py-1.5 px-1 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 border-2 cursor-pointer transition ${
                        storageTab === t.id
                          ? 'bg-[#63b330] text-white border-[#2e6612]'
                          : 'bg-[#f4e4c1] text-[#4b2d15] border-[#b08652]'
                      }`}
                    >
                      {t.icon}
                      <span className="truncate">{t.label}</span>
                    </button>
                  ))}
                </div>

                {storageTab === 'barn' ? (
                  <>
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#5c391b] bg-[#f4e4c1] px-2.5 py-1.5 rounded-xl border border-[#c8a372]">
                      <span>{isEn ? 'Barn Capacity' : 'ความจุโรงนา'}</span>
                      <span className="tabular-nums">
                        {barnUsed} / {state.barnCapacity}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 [@media(max-height:500px)]:grid-cols-5 gap-1.5 flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] pr-0.5 content-start">
                      {barnEntries.length === 0 ? (
                        <div className="col-span-3 text-center py-6 text-xs font-bold text-[#8a6845]">
                          {isEn ? 'Barn is empty' : 'ยังไม่มีผลผลิตในโรงนา'}
                        </div>
                      ) : (
                        barnEntries.map(([pid, qty]) => (
                          <div
                            key={pid}
                            className="rounded-xl bg-white border border-[#d6bc94] p-1.5 flex flex-col items-center text-center"
                          >
                            <ProductIcon id={pid} className="w-7 h-7" />
                            <span className="text-[10px] font-bold text-[#3d2614] truncate w-full mt-0.5">
                              {PRODUCTS[pid].name}
                            </span>
                            <span className="text-[10px] font-extrabold text-[#166534] tabular-nums">
                              ×{qty}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenStorageModal('barn')}
                      className="green-btn w-full py-2 rounded-xl text-xs font-extrabold cursor-pointer mt-auto"
                    >
                      {isEn ? 'Open Full Barn & Upgrade' : 'เปิดโรงนาเต็มจอ / อัปเกรด'}
                    </button>
                  </>
                ) : null}

                {storageTab === 'silo' ? (
                  <>
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#5c391b] bg-[#f4e4c1] px-2.5 py-1.5 rounded-xl border border-[#c8a372]">
                      <span>{isEn ? 'Silo Capacity' : 'ความจุยุ้งฉาง'}</span>
                      <span className="tabular-nums">
                        {siloUsed} / {state.siloCapacity}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1 flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] pr-0.5">
                      {materialEntries.length === 0 ? (
                        <div className="text-center py-6 text-xs font-bold text-[#8a6845]">
                          {isEn ? 'No upgrade parts yet' : 'ยังไม่มีชิ้นส่วนอัปเกรด'}
                        </div>
                      ) : (
                        materialEntries.map(([mid, qty]) => {
                          const matDef = MATERIALS[mid as MaterialId];
                          return (
                            <div
                              key={mid}
                              className="rounded-xl bg-white border border-[#d6bc94] px-2.5 py-1.5 flex items-center justify-between text-xs font-bold text-[#3d2614]"
                            >
                              <span className="truncate">{matDef ? matDef.name : mid}</span>
                              <span className="tabular-nums text-[#92400e]">×{qty}</span>
                            </div>
                          );
                        })
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenStorageModal('silo')}
                      className="green-btn w-full py-2 rounded-xl text-xs font-extrabold cursor-pointer mt-auto"
                    >
                      {isEn ? 'Open Full Silo & Upgrade' : 'เปิดยุ้งฉางเต็มจอ / อัปเกรด'}
                    </button>
                  </>
                ) : null}

                {storageTab === 'decor' ? (
                  <>
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#5c391b] bg-[#f4e4c1] px-2.5 py-1.5 rounded-xl border border-[#c8a372]">
                      <span>{isEn ? 'Stored Decorations' : 'ของตกแต่งในกระเป๋า'}</span>
                      <span className="tabular-nums">{storedDecorCount}</span>
                    </div>
                    <div className="flex flex-col gap-1.5 flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] pr-0.5">
                      {decorEntries.length === 0 ? (
                        <div className="text-center py-6 text-xs font-bold text-[#8a6845]">
                          {isEn ? 'Bag is empty' : 'ยังไม่มีของตกแต่งในคลัง'}
                        </div>
                      ) : (
                        decorEntries.map(([kind, qty]) => (
                          <div
                            key={kind}
                            className="rounded-xl bg-white border border-[#d6bc94] px-2.5 py-1.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-[#3d2614] truncate">
                                {PLACEABLES[kind].name}
                              </div>
                              <div className="text-[10px] font-bold text-[#7a5638] tabular-nums">
                                ×{qty}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onPlaceFromStorage(kind)}
                              className="green-btn px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer shrink-0"
                            >
                              {isEn ? 'Place' : 'วาง'}
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={onOpenDecorStorage}
                      className="wood-btn w-full py-2 rounded-xl text-xs font-extrabold cursor-pointer mt-auto"
                    >
                      {isEn ? 'Open Full 3D Decor Bag' : 'เปิดคลังของตกแต่งพร้อมภาพ 3D'}
                    </button>
                  </>
                ) : null}
              </div>

            {/* ---------- ORDERS & MARKET APP ---------- */}
            <div className={activeApp === 'orders_market' ? 'flex flex-col gap-2.5 pt-0.5' : 'hidden'}>
                <PhoneActionCard
                  icon={<Truck className="w-5 h-5" />}
                  iconBg="bg-[#16a34a]"
                  title={isEn ? 'Truck Orders' : 'ออเดอร์รถส่งของ'}
                  subtitle={
                    readyOrdersCount > 0
                      ? isEn
                        ? `${readyOrdersCount} ready to ship!`
                        : `พร้อมส่ง ${readyOrdersCount} รายการ!`
                      : isEn
                        ? `${state.orders.length} active orders`
                        : `มี ${state.orders.length} ออเดอร์`
                  }
                  badge={readyOrdersCount > 0 ? readyOrdersCount : undefined}
                  onClick={onOpenOrdersModal}
                />
                <PhoneActionCard
                  icon={<Store className="w-5 h-5" />}
                  iconBg="bg-[#e67e22]"
                  title={isEn ? 'Roadside Shop' : 'แผงขายของริมทาง'}
                  subtitle={
                    isEn
                      ? `${marketActiveCount} crates listed`
                      : `วางขายอยู่ ${marketActiveCount} ช่อง`
                  }
                  onClick={onOpenRoadsideModal}
                />
                <PhoneActionCard
                  icon={<Globe className="w-5 h-5" />}
                  iconBg="bg-[#4f46e5]"
                  title={isEn ? 'Global Market' : 'ตลาดกลางออนไลน์'}
                  subtitle={
                    isEn
                      ? `${onlineCount} farmers online`
                      : `ผู้เล่นออนไลน์ ${onlineCount} คน`
                  }
                  onClick={() => onOpenMultiplayer('market')}
                />
                <PhoneActionCard
                  icon={<Users className="w-5 h-5" />}
                  iconBg="bg-[#0d9488]"
                  title={isEn ? 'Player Trades' : 'แลกเปลี่ยนกับเพื่อน'}
                  subtitle={isEn ? 'Send trade offers & visit farms' : 'ยื่นข้อเสนอแลกของและเยี่ยมฟาร์ม'}
                  onClick={() => onOpenMultiplayer('trades')}
                />
            </div>

            {/* ---------- GLOBAL ECONOMY MARKET APP ---------- */}
            <div className={activeApp === 'global_market' ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}>
              <GlobalMarketApp
                isEn={isEn}
                userId={currentUserId || 'local_player'}
                state={state}
                economy={economyState}
                onEconomyChange={onEconomyChange}
                onSellEconomyItem={onSellEconomyItem}
                onNotify={onEconomyNotify}
              />
            </div>

            {/* ---------- AUTONOMOUS INTERNATIONAL BANK APP ---------- */}
            <div className={activeApp === 'global_bank' ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}>
              <GlobalBankApp
                isEn={isEn}
                userId={currentUserId || 'local_player'}
                userName={currentUserName || (isEn ? 'Farmer' : 'ชาวสวน')}
                state={state}
                economy={economyState}
                account={bankAccount}
                onAccountChange={onBankAccountChange}
                onWalletDelta={onBankWalletDelta}
                onNotify={onEconomyNotify}
              />
            </div>

            {/* ---------- SETTINGS & LANGUAGE APP ---------- */}
            <div className={activeApp === 'settings' ? 'flex flex-col gap-2 pt-0.5' : 'hidden'}>
                <div className="bg-[#fff8ea] rounded-2xl border-2 border-[#8c5a2b] p-2.5 flex flex-col gap-1.5 shadow-md">
                  <ToggleRow
                    icon={state.settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    label={isEn ? 'Sound Effects (SFX)' : 'เสียงเอฟเฟกต์ (SFX)'}
                    active={!state.settings.muted}
                    onClick={onToggleMute}
                  />
                  <ToggleRow
                    icon={state.settings.musicEnabled ? <Music className="w-4 h-4" /> : <Music2 className="w-4 h-4" />}
                    label={isEn ? 'Background Music' : 'ดนตรีประกอบ'}
                    active={state.settings.musicEnabled}
                    onClick={onToggleMusic}
                  />
                  <ToggleRow
                    icon={<Grid3x3 className="w-4 h-4" />}
                    label={isEn ? 'Farm Grid Lines' : 'เส้นกริดพื้นฟาร์ม'}
                    active={state.settings.showGrid}
                    onClick={onToggleGrid}
                  />
                  <button
                    type="button"
                    onClick={onToggleLang}
                    className="w-full px-2.5 py-2 rounded-xl bg-[#f4e4c1] hover:bg-[#faeecf] border border-[#c8a372] flex items-center justify-between text-xs font-extrabold text-[#3d2614] cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Languages className="w-4 h-4 text-[#92400e]" />
                      {isEn ? 'Language' : 'ภาษา'}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-[#3d2614] text-[#ffe082] text-[10px]">
                      {isEn ? 'EN / ไทย' : 'ไทย / EN'}
                    </span>
                  </button>
                </div>

                {/* Quick Fast-Forward Time Tool */}
                <div className="bg-[#fff8ea] rounded-2xl border-2 border-[#8c5a2b] p-2.5 shadow-md">
                  <div className="text-[11px] font-extrabold text-[#5c391b] mb-1.5">
                    {isEn ? 'Quick Fast-Forward' : 'เร่งเวลาทดสอบ'}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { label: '+1m', sec: 60 },
                      { label: '+5m', sec: 300 },
                      { label: '+1h', sec: 3600 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => onFastForward(opt.sec)}
                        className="wood-btn py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {onEnterEditMode ? (
                  <PhoneActionCard
                    icon={<LayoutGrid className="w-4 h-4" />}
                    iconBg="bg-[#059669]"
                    title={isEn ? 'Edit Farm Mode' : 'โหมดจัดฟาร์ม (Edit Mode)'}
                    subtitle={isEn ? 'Move, rotate & strip all layout' : 'ย้าย หมุน และจัดผังทั้งฟาร์ม'}
                    onClick={onEnterEditMode}
                  />
                ) : null}
                <PhoneActionCard
                  icon={<SlidersHorizontal className="w-4 h-4" />}
                  iconBg="bg-[#475569]"
                  title={isEn ? 'Graphics & UI Layout' : 'กราฟิก FPS & เลเอาต์'}
                  subtitle={isEn ? 'Quality, shadows & HUD setup' : 'ปรับคุณภาพภาพและตำแหน่งปุ่ม'}
                  onClick={onOpenGraphics}
                />
                <PhoneActionCard
                  icon={<FileJson className="w-4 h-4" />}
                  iconBg="bg-[#7c2d12]"
                  title={isEn ? 'Farm Layout JSON' : 'บันทึก/โหลดผัง JSON'}
                  subtitle={isEn ? 'Export or import farm layout' : 'ส่งออกหรือนำเข้าแผนผังฟาร์ม'}
                  onClick={onOpenLayoutJson}
                />
                <PhoneActionCard
                  icon={<Pause className="w-4 h-4" />}
                  iconBg="bg-[#b91c1c]"
                  title={isEn ? 'Pause Menu' : 'เมนูพักเกม / หน้าแรก'}
                  subtitle={isEn ? 'Resume, reset or return to title' : 'กลับหน้าไตเติลหรือรีเซ็ตฟาร์ม'}
                  onClick={onOpenPause}
                />
            </div>

            {/* ---------- ENHANCED PLAYER PROFILE APP ---------- */}
            <div className={activeApp === 'profile' ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}>
              <EnhancedProfileApp
                state={state}
                profile={phoneProfile}
                displayName={loggedInName || (isEn ? 'Guest Farmer' : 'ชาวสวนสุขใจ')}
                expPct={expPct}
                expNeeded={expNeeded}
                posts={socialPosts}
                adminUnlocked={adminUnlocked}
                isEn={isEn}
                onUpdateProfile={onUpdatePhoneProfile}
                onOpenAccount={onOpenAccount}
                onOpenAdmin={onOpenAdmin}
              />
            </div>
          </div>

          {/* Bottom Home Bar inside the Phone Frame (large mobile touch target) */}
          <div className="relative z-10 flex items-center justify-center bg-[#1a120c]/30 shrink-0">
            <button
              type="button"
              onClick={() => (activeApp === 'home' ? onClose() : onChangeApp('home'))}
              title={activeApp === 'home' ? (isEn ? 'Close phone' : 'ปิดสมาร์ตโฟน') : isEn ? 'Home' : 'หน้าหลัก'}
              aria-label={activeApp === 'home' ? (isEn ? 'Close phone' : 'ปิดสมาร์ตโฟน') : isEn ? 'Home' : 'หน้าหลัก'}
              className="py-3 [@media(max-height:500px)]:py-2 px-10 flex items-center justify-center cursor-pointer active:scale-95 transition touch-manipulation"
            >
              <span className="w-28 h-1.5 rounded-full bg-white/85 hover:bg-white shadow" />
            </button>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}

function AppIconBtn({
  label,
  gradient,
  icon,
  badge,
  dot,
  onClick,
}: {
  label: string;
  gradient: string;
  icon: React.ReactNode;
  badge?: number;
  dot?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col items-center gap-1 cursor-pointer active:scale-90 transition-transform touch-manipulation"
    >
      <div
        className={`relative w-12 h-12 sm:w-12 sm:h-12 [@media(max-height:500px)]:w-11 [@media(max-height:500px)]:h-11 rounded-2xl bg-gradient-to-br ${gradient} text-white border-2 border-white/70 shadow-[0_6px_14px_rgba(0,0,0,0.28)] flex items-center justify-center group-hover:scale-105 transition-transform`}
      >
        {icon}
        {badge ? (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ef4444] border-2 border-white text-white text-[9px] font-extrabold flex items-center justify-center tabular-nums shadow">
            {badge > 99 ? '99+' : badge}
          </span>
        ) : dot ? (
          <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#22c55e] border-2 border-white shadow" />
        ) : null}
      </div>
      <span className="text-[10px] [@media(max-height:500px)]:text-[9px] font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] leading-tight text-center truncate w-full px-0.5">
        {label}
      </span>
    </button>
  );
}

function PhoneActionCard({
  icon,
  iconBg,
  title,
  subtitle,
  badge,
  onClick,
}: {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  subtitle: string;
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full rounded-2xl bg-[#fff8ea] hover:bg-[#ffefc9] border-2 border-[#8c5a2b] p-2.5 shadow-md flex items-center gap-2.5 text-left cursor-pointer active:scale-[0.98] transition touch-manipulation"
    >
      <div className={`relative w-10 h-10 rounded-xl ${iconBg} text-white flex items-center justify-center shrink-0 shadow-inner`}>
        {icon}
        {badge ? (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ef4444] border border-white text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums">
            {badge}
          </span>
        ) : null}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-extrabold text-[#3d2614] truncate">{title}</div>
        <div className="text-[10px] font-bold text-[#7a5638] truncate">{subtitle}</div>
      </div>
      <ChevronRight className="w-4 h-4 text-[#8c5a2b] shrink-0" />
    </button>
  );
}

function ToggleRow({
  icon,
  label,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full px-2.5 py-2.5 sm:py-2 rounded-xl bg-[#f4e4c1] hover:bg-[#faeecf] border border-[#c8a372] flex items-center justify-between text-xs font-extrabold text-[#3d2614] cursor-pointer touch-manipulation"
    >
      <span className="flex items-center gap-2 truncate">
        <span className="text-[#7a4b25] shrink-0">{icon}</span>
        <span className="truncate">{label}</span>
      </span>
      <span
        className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
          active ? 'bg-[#63b330] justify-end' : 'bg-[#a8957a] justify-start'
        }`}
      >
        <span className="w-4 h-4 rounded-full bg-white shadow" />
      </span>
    </button>
  );
}
