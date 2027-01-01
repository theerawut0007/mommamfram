import React, { useEffect, useRef, useState } from 'react';
import {
  Anchor,
  ArchiveRestore,
  ArrowLeft,
  Backpack,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  CloudRain,
  Droplets,
  Eye,
  EyeOff,
  FastForward,
  FileJson,
  Flame,
  Flower2,
  Footprints,
  Gift,
  Globe,
  Grid3x3,
  Hammer,
  Hand,
  Heart,
  Languages,
  Mail,
  Megaphone,
  MessageSquareHeart,
  Mountain,
  Move,
  Music,
  Music2,
  Package,
  Pause,
  RotateCw,
  Scissors,
  Shield,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Snowflake,
  Sparkles,
  Sprout,
  Store,
  Sun,
  Sunrise,
  Sunset,
  Train,
  Truck,
  User,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { CoinIcon, DiamondIcon, FertilizerIcon, ProductIcon, StarIcon, SunnyvaleLogo } from './components/Icons';
import { AccountSuspendedScreen } from './components/AccountSuspendedScreen';
import { AdminModal } from './components/AdminModal';
import { AdminPinLoginModal } from './components/AdminPinLoginModal';
import { GraphicsModal } from './components/GraphicsModal';
import { UiLayoutEditOverlay } from './components/UiLayoutEditor';
import { MailboxModal } from './components/MailboxModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { DecorationStorageModal } from './components/DecorationStorageModal';
import { FarmEditModeOverlay } from './components/FarmEditModeOverlay';
import {
  type EditModeUiState,
  createEmptyEditModeUiState,
} from './shared/farmEditMode';
import { MysteryBoxModal } from './components/MysteryBoxModal';
import {
  NPC_LUNG_ID,
  forceRefreshUncleShop,
  getUncleFriendSnapshot,
  interactUncleFarmLocal,
  levelUpUncleFarmForAdmin,
  loadNpcUncleMommamData,
} from './game/npcFriend';
import { NpcAdminEditHud } from './components/NpcAdminEditHud';
import { FarmSmartphone, PhoneAppId } from './components/FarmSmartphone';
import { CallPhase, MinimizedCallBar } from './components/MinimizedCallBar';
import {
  AnimalPenModal,
  LayoutJsonModal,
  MachineModal,
  OrdersModal,
  PauseModal,
  RoadsideModal,
  ShopModal,
  ShopTabId,
  StorageModal,
} from './components/Modals';
import {
  FriendGuestbookModal,
  FriendStandModal,
  LevelUpModal,
  QuestsModal,
} from './components/QuestsAndLevelModals';
import {
  FishingLakeModal,
  MineModal,
  TomHelperModal,
  TownModal,
  ZoneExpandModal,
} from './components/ExpansionAndZoneModals';
import { Lang, getSavedLang, saveLang, t } from './game/i18n';
import {
  DEFAULT_ECONOMY_CONFIG,
  type GlobalEconomyConfig,
  getSpeedUpDiamondCost,
  loadGlobalEconomyConfig,
} from './shared/economyConfig';
import {
  type LiveServerEvent,
  computeMergedEventConfig,
  getActiveLiveEvents,
  subscribeLiveEvents,
} from './shared/liveEvents';
import {
  type GlobalEconomyState,
  loadGlobalEconomy,
  subscribeGlobalEconomy,
  tickGlobalEconomyIfDue,
} from './shared/globalEconomy';
import {
  type BankAccount,
  applyAutonomousInterest,
  autoDeductFromEarnings,
  loadBankAccount,
  processOverdueLoanStatuses,
  subscribeGlobalBank,
} from './shared/globalBank';
import { AuthGateModal } from './components/AuthGateModal';
import { FriendsModal } from './components/FriendsModal';
import { AccountModal, DailyLoginModal } from './components/SocialModals';
import { FirstPersonHud } from './components/FirstPersonHud';
import { FpInventoryPanel } from './components/InventoryAndHotbar';
import { WorldBadges } from './components/WorldBadges';
import { CameraViewMode, FpInteractTarget } from './game/firstPersonController';
import { ensureAndSyncInventory } from './game/inventorySystem';
import {
  AuthUserProfile,
  ChatMessage,
  FriendFarmSnapshot,
  OnlinePlayer,
  ServerAnnouncement,
  fetchEconomyConfig,
  fetchFriendsOverview,
  fetchMe,
  fetchMultiplayerPublicStatus,
  fetchServerTime,
  getSessionToken,
  interactWithFriendFarm,
  adminPinLogout,
  loadFarmFromCloud,
  saveFarmToCloud,
  setAdminToken,
  setSessionToken,
} from './game/api';
import {
  AdminSessionMeta,
  BanInfo,
  EMPTY_ADMIN_SESSION,
  clearAdminPanelState,
  clearAdminSessionMeta,
  isAdminSessionValid,
  isBanActive,
  loadAdminPanelState,
  loadAdminSessionMeta,
  saveAdminPanelState,
  saveAdminSessionMeta,
} from './shared/adminAuth';
import {
  GLOBAL_ADMIN_MAILS_STORAGE_KEY,
  MAILBOX_UPDATED_EVENT,
  claimedMailIdsKey,
  clearPersistedAuthSession,
  getLocalUnreadMailboxCount,
  loadPersistedAuthSession,
  loadPersistedGuestMode,
  playerMailboxKey,
  resolveActiveMailboxUserId,
  savePersistedAuthSession,
  savePersistedGuestMode,
  upsertRegisteredPlayer,
} from './shared/localMailbox';
import { hydrateAllSharedStoresFromNeon } from './shared/neonBridge';
import { MultiplayerClient } from './game/multiplayer';
import {
  ExtendedMarketListing,
  FirebaseBlockedUser,
  FirebaseFriendLink,
  FirebaseProfile,
  MarketPayoutDoc,
  RichOnlinePlayer,
  TradeDoc,
  claimFirebaseMarketPayout,
  ensureFirebaseUserProfile,
  interactFirebaseFarm,
  loadFarmFromFirebase,
  removeFirebasePresence,
  saveFarmToFirebase,
  sendFirebaseChat,
  signOutFirebase,
  subscribeFirebaseAnnouncement,
  subscribeFirebaseAuth,
  subscribeFirebaseBlocked,
  subscribeFirebaseChat,
  subscribeFirebaseFriends,
  subscribeFirebaseMarket,
  subscribeFirebaseMarketPayouts,
  subscribeFirebasePresence,
  subscribeFirebaseTrades,
  upsertFirebasePresence,
} from './game/firebase';
import {
  ACHIEVEMENT_DEFS,
  CROPS,
  CROP_LIST,
  DAILY_QUEST_DEFS,
  FERTILIZER_LIST,
  PLACEABLES,
  PRODUCTS,
  createInitialSaveState,
} from './game/data';
import { farmAudio } from './game/audio';
import {
  DecorActionPrompt,
  FarmEngine,
  NpcBubblePos,
  RadialPlotPrompt,
  ScreenPopup,
} from './game/farmEngine';
import {
  GraphicsSettings,
  PerformanceTelemetry,
  loadGraphicsSettings,
} from './game/graphics';
import {
  UI_BUTTON_META,
  UI_BUTTON_ORDER,
  UiButtonId,
  UiLayoutConfig,
  UiLayoutProfile,
  UiLayoutStoreState,
  cloneLayoutConfig,
  createDefaultLayoutConfig,
  getButtonStyle,
  getDetachedWidgetStyle,
  loadUiLayoutState,
  saveUiLayoutState,
  shouldShowButtonLabel,
} from './game/uiLayout';
import { canFulfillOrder, expRequiredForLevel, getNpcFairPrice, resolvePlaceableDef } from './game/rules';
import {
  CropId,
  GameMode,
  LevelUpInfo,
  PlaceableKind,
  ProductId,
  SaveState,
  ToolMode,
  WorldBadgeData,
  ZoneId,
} from './game/types';
import {
  BugCategory,
  BugReport,
  BugStatus,
  DEFAULT_CONTACTS,
  DebugErrorLog,
  MessengerThread,
  PhoneContact,
  PlayerPhoneProfile,
  SocialPost,
  SocialPostKind,
  buildCompactStateSnapshot,
  clearDebugLogs,
  installGlobalErrorLogger,
  loadBugReports,
  loadDebugLogs,
  loadMessengerThreads,
  loadPhoneProfile,
  recordDebugLog,
  registerStateSnapshotGetter,
  saveBugReports,
  saveMessengerThreads,
  savePhoneProfile,
  subscribeDebugLogs,
} from './game/phoneSocial';
import {
  DIRECT_MESSAGES_STORAGE_KEY,
  DIRECT_MESSAGES_UPDATED_EVENT,
  GLOBAL_FEED_UPDATED_EVENT,
  GLOBAL_SOCIAL_FEED_STORAGE_KEY,
  GlobalSocialPost,
  REGISTERED_USERS_STORAGE_KEY,
  REGISTERED_USERS_UPDATED_EVENT,
  buildChatRecipients,
  completeGlobalTradePurchase,
  createGlobalTradeListing,
  getUnreadDirectCounts,
  loadGlobalSocialFeed,
  prependGlobalSocialPost,
  sendDirectMessage,
  toggleGlobalPostLike,
  updateGlobalSocialFeed,
} from './shared/localSocial';
import {
  CallDirection,
  CallLogEntry,
  DirectMessageItem,
  LUNG_PHONE_NUMBER,
  appendCallHistory,
  buildLungContact,
  clearCallHistory,
  derivePhoneNumber,
  findContactByDial,
  getLungAiReply,
  getLungVoiceGreeting,
  isLungDialNumber,
  loadCallHistory,
  loadCachedServerDms,
  loadLungChatMessages,
  normalizeDialDigits,
  saveCachedServerDms,
  saveLungChatMessages,
} from './shared/phoneSystem';
import { VoiceCallManager, VoiceLinkState } from './game/voiceCall';
import { ServerClockSnapshot, computeWorldClock } from './shared/worldClock';

type ActiveModal =
  | { type: 'none' }
  | { type: 'shop'; initialTab?: ShopTabId }
  | { type: 'storage'; initialTab?: 'barn' | 'silo' | 'encyclopedia' }
  | { type: 'decor_storage' }
  | { type: 'orders' }
  | { type: 'roadside' }
  | { type: 'layout' }
  | { type: 'daily' }
  | { type: 'quests' }
  | { type: 'account' }
  | { type: 'server_account' }
  | { type: 'friends' }
  | { type: 'multiplayer'; initialTab?: 'players' | 'chat' | 'trades' | 'market' | 'rank'; initialTradeId?: string }
  | { type: 'admin' }
  | { type: 'graphics'; initialTab?: 'graphics' | 'layout' }
  | { type: 'mailbox' }
  | { type: 'friend_stand' }
  | { type: 'friend_guestbook' }
  | { type: 'machine'; itemId: string }
  | { type: 'pen'; itemId: string }
  | { type: 'expand_zone'; zoneId: ZoneId }
  | { type: 'mine' }
  | { type: 'fishing_lake' }
  | { type: 'town' }
  | { type: 'tom' }
  | { type: 'mystery_box' };

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

const HUD_VISIBILITY_KEY = 'sunnyvale_full_hud_visible';

function loadFullHudVisible(): boolean {
  try {
    const raw = window.localStorage.getItem(HUD_VISIBILITY_KEY);
    if (raw === null) return true;
    return raw === '1';
  } catch {
    return true;
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FarmEngine | null>(null);

  const initialAutoStart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [mode, setMode] = useState<GameMode>(initialAutoStart ? 'playing' : 'title');
  const [cameraViewMode, setCameraViewMode] = useState<CameraViewMode>('orbit');
  const [fpTarget, setFpTarget] = useState<FpInteractTarget | null>(null);
  const [fpInventoryOpen, setFpInventoryOpen] = useState(false);
  const [state, setState] = useState<SaveState>(() => createInitialSaveState());
  const [badges, setBadges] = useState<WorldBadgeData[]>([]);
  const [popups, setPopups] = useState<ScreenPopup[]>([]);
  const [npcBubble, setNpcBubble] = useState<NpcBubblePos | null>(null);
  const [radialPlot, setRadialPlot] = useState<RadialPlotPrompt | null>(null);
  const [decorAction, setDecorAction] = useState<DecorActionPrompt | null>(null);
  const [tool, setTool] = useState<ToolMode>('interact');
  const [selectedCrop, setSelectedCrop] = useState<CropId>('wheat');
  const [placingKind, setPlacingKind] = useState<PlaceableKind | null>(null);
  const [lang, setLang] = useState<Lang>(() => getSavedLang());
  const toggleLang = () => {
    setLang((prev) => {
      const next: Lang = prev === 'th' ? 'en' : 'th';
      saveLang(next);
      return next;
    });
  };
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [editModeState, setEditModeState] = useState<EditModeUiState>(() =>
    createEmptyEditModeUiState()
  );
  const [activeModal, setActiveModal] = useState<ActiveModal>({ type: 'none' });
  const [dockOpen, setDockOpen] = useState(true);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneApp, setPhoneApp] = useState<PhoneAppId>('home');
  const [quickToolsOpen, setQuickToolsOpen] = useState(false);
  const [fullHudVisible, setFullHudVisible] = useState<boolean>(loadFullHudVisible);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [webglContextLost, setWebglContextLost] = useState(false);
  const [engineRetryKey, setEngineRetryKey] = useState(0);

  // Smartphone social, voice call, profile, bug reports & automated error logger state
  const [phoneProfile, setPhoneProfile] = useState<PlayerPhoneProfile>(() => loadPhoneProfile());
  const [messengerThreads, setMessengerThreads] = useState<MessengerThread[]>(() => loadMessengerThreads());
  const [socialPosts, setSocialPosts] = useState<GlobalSocialPost[]>(() => loadGlobalSocialFeed());
  const [unreadDmCount, setUnreadDmCount] = useState(0);
  const [socialSyncTick, setSocialSyncTick] = useState(0);
  const [economyState, setEconomyState] = useState<GlobalEconomyState>(() => loadGlobalEconomy());
  const [bankAccount, setBankAccount] = useState<BankAccount>(() => loadBankAccount('local_player'));
  const [bugReports, setBugReports] = useState<BugReport[]>(() => loadBugReports());
  const [errorLogs, setErrorLogs] = useState<DebugErrorLog[]>(() => loadDebugLogs());
  const [callContact, setCallContact] = useState<PhoneContact | null>(null);
  const [callPhase, setCallPhase] = useState<CallPhase>('idle');
  const [callDurationSec, setCallDurationSec] = useState(0);
  const [callMuted, setCallMuted] = useState(false);
  const [callSpeaker, setCallSpeaker] = useState(true);
  const [peerHeld, setPeerHeld] = useState(false);
  const [voiceLinkState, setVoiceLinkState] = useState<VoiceLinkState>('idle');
  const [selfPhoneNumber, setSelfPhoneNumber] = useState<string>(() => derivePhoneNumber('local_player'));
  const [callHistory, setCallHistory] = useState<CallLogEntry[]>(() => loadCallHistory('local_player'));
  // Real-time WebSocket 1:1 DM state
  const [serverDmMessages, setServerDmMessages] = useState<Record<string, DirectMessageItem[]>>({});
  const [serverDmUnreadByPeer, setServerDmUnreadByPeer] = useState<Record<string, number>>({});
  const [serverDmLastByPeer, setServerDmLastByPeer] = useState<Record<string, DirectMessageItem>>({});
  const [typingByPeer, setTypingByPeer] = useState<Record<string, boolean>>({});
  const activeCallIdRef = useRef<string | null>(null);
  const callDirectionRef = useRef<CallDirection>('outgoing');
  const callContactRef = useRef<PhoneContact | null>(null);
  const callDurationRef = useRef<number>(0);
  const callAccumulatedSecRef = useRef<number>(0);
  const callActiveSinceMsRef = useRef<number>(0);
  const callPhaseRef = useRef<CallPhase>('idle');
  const isCallCallerRef = useRef<boolean>(false);
  const voiceManagerRef = useRef<VoiceCallManager | null>(null);
  const typingClearTimersRef = useRef<Record<string, number>>({});
  const phoneOpenRef = useRef(phoneOpen);
  const phoneAppRef = useRef<PhoneAppId>(phoneApp);
  const activeChatContactIdRef = useRef<string | null>(null);
  const langRef = useRef<Lang>(lang);
  langRef.current = lang;
  const stateLevelRef = useRef<number>(state.level);
  stateLevelRef.current = state.level;
  const myDisplayNameRef = useRef<string>('ชาวสวนสุขใจ');
  const chatContactsRef = useRef<PhoneContact[]>([]);
  const handleStartCallRef = useRef<(contact: PhoneContact) => void>(() => {});
  const lastSentChatRef = useRef<{ sig: string; atMs: number }>({ sig: '', atMs: 0 });
  const npcReplyTimersRef = useRef<number[]>([]);
  const [toast, setToast] = useState<{ id: number; text: string; tone: 'ok' | 'warn' | 'gold' } | null>(null);
  const [clock, setClock] = useState<ServerClockSnapshot>(() => computeWorldClock(Date.now()));
  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(
    () => loadPersistedAuthSession()?.currentUser ?? null
  );
  const [pendingFriendCount, setPendingFriendCount] = useState(0);
  const [unreadMailboxCount, setUnreadMailboxCount] = useState(0);
  const serverUnreadMailboxRef = useRef(0);
  const [visitingFriend, setVisitingFriend] = useState<FriendFarmSnapshot | null>(null);
  const visitingFriendRef = useRef<FriendFarmSnapshot | null>(null);
  visitingFriendRef.current = visitingFriend;
  const [visitBusy, setVisitBusy] = useState<'like' | 'water' | null>(null);
  const [levelUpInfo, setLevelUpInfo] = useState<LevelUpInfo | null>(null);
  const [shopThumbs, setShopThumbs] = useState<Record<string, string>>({});
  const [mpConnected, setMpConnected] = useState(false);
  const [onlinePlayers, setOnlinePlayers] = useState<RichOnlinePlayer[]>([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [marketListings, setMarketListings] = useState<ExtendedMarketListing[]>([]);
  const [pendingPayouts, setPendingPayouts] = useState<MarketPayoutDoc[]>([]);
  const [trades, setTrades] = useState<TradeDoc[]>([]);
  const [friendLinks, setFriendLinks] = useState<FirebaseFriendLink[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<FirebaseBlockedUser[]>([]);
  const [announcement, setAnnouncement] = useState<ServerAnnouncement | null>(null);
  const [dismissedAnnId, setDismissedAnnId] = useState<string | null>(null);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminSession, setAdminSession] = useState<AdminSessionMeta>(() => loadAdminSessionMeta());
  const [adminPinLoginOpen, setAdminPinLoginOpen] = useState(false);
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState<boolean>(
    () => isAdminSessionValid(loadAdminSessionMeta()) && loadAdminPanelState().open
  );
  const [npcAdminEditActive, setNpcAdminEditActive] = useState(false);
  const npcAdminEditActiveRef = useRef(false);
  npcAdminEditActiveRef.current = npcAdminEditActive;
  const [suspendedBan, setSuspendedBan] = useState<BanInfo | null>(null);
  const logoTapRef = useRef<{ count: number; firstMs: number }>({ count: 0, firstMs: 0 });
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [firebaseProfile, setFirebaseProfile] = useState<FirebaseProfile | null>(null);
  const isPinAdminAuthenticated = isAdminSessionValid(adminSession);
  const isFirebaseAdmin = Boolean(firebaseProfile?.isAdmin || firebaseProfile?.role === 'admin');
  const isServerAdmin = Boolean(authUser?.isAdmin || authUser?.role === 'admin');
  const isAdminAuthenticated = isPinAdminAuthenticated || isFirebaseAdmin || isServerAdmin;
  const effectiveAuthUser =
    authUser && isAdminAuthenticated && (authUser.role !== 'admin' || !authUser.isAdmin)
      ? { ...authUser, role: 'admin' as const, isAdmin: true }
      : authUser;
  const effectiveFirebaseProfile =
    firebaseProfile && isAdminAuthenticated && (firebaseProfile.role !== 'admin' || !firebaseProfile.isAdmin)
      ? { ...firebaseProfile, role: 'admin' as const, isAdmin: true }
      : firebaseProfile;
  const [firebaseBusy, setFirebaseBusy] = useState(false);
  const [firebaseLive, setFirebaseLive] = useState(false);
  const [guestMode, setGuestMode] = useState<boolean>(
    () => initialAutoStart || loadPersistedGuestMode() || Boolean(loadPersistedAuthSession()?.isLoggedIn)
  );
  const activeMailboxUserId = resolveActiveMailboxUserId({
    authUserId: effectiveAuthUser?.id,
    firebaseUid: effectiveFirebaseProfile?.uid,
    adminEmail: adminSession.adminEmail,
  });
  const activeMailboxUserIdRef = useRef(activeMailboxUserId);
  activeMailboxUserIdRef.current = activeMailboxUserId;
  useEffect(() => {
    setBankAccount(loadBankAccount(activeMailboxUserId));
    const unsubEco = subscribeGlobalEconomy((next) => setEconomyState(next));
    const unsubBank = subscribeGlobalBank(activeMailboxUserId, (next) => setBankAccount(next));
    const timer = window.setInterval(() => {
      const tick = tickGlobalEconomyIfDue(Date.now());
      if (tick.updated) setEconomyState(tick.state);
      const interest = applyAutonomousInterest(activeMailboxUserId, tick.state, Date.now());
      const overdue = processOverdueLoanStatuses(activeMailboxUserId, Date.now());
      if (interest.cyclesPaid > 0 || overdue.newlyOverdue > 0) {
        setBankAccount(overdue.newlyOverdue > 0 ? overdue.account : interest.account);
      }
    }, 5000);
    return () => {
      unsubEco();
      unsubBank();
      window.clearInterval(timer);
    };
  }, [activeMailboxUserId]);
  const [baseEconomyConfig, setBaseEconomyConfig] = useState<GlobalEconomyConfig>(
    () => loadGlobalEconomyConfig() || { ...DEFAULT_ECONOMY_CONFIG }
  );
  const baseEconomyConfigRef = useRef<GlobalEconomyConfig>(baseEconomyConfig);
  baseEconomyConfigRef.current = baseEconomyConfig;
  const [activeLiveEvents, setActiveLiveEvents] = useState<LiveServerEvent[]>(() =>
    getActiveLiveEvents(Date.now())
  );
  const [eventNowMs, setEventNowMs] = useState<number>(() => Date.now());
  const applyBaseAndEventConfig = (nextBase?: GlobalEconomyConfig, nowMs: number = Date.now()) => {
    const base = nextBase ?? baseEconomyConfigRef.current;
    if (nextBase) {
      baseEconomyConfigRef.current = nextBase;
      setBaseEconomyConfig(nextBase);
    }
    const merged = computeMergedEventConfig(base, nowMs);
    engineRef.current?.setEconomyConfig(merged);
  };
  useEffect(() => {
    const syncEvents = () => {
      const now = Date.now();
      setEventNowMs(now);
      const nextActive = getActiveLiveEvents(now);
      setActiveLiveEvents(nextActive);
      engineRef.current?.setEconomyConfig(
        computeMergedEventConfig(baseEconomyConfigRef.current, now)
      );
    };
    const unsub = subscribeLiveEvents(syncEvents);
    const id = window.setInterval(syncEvents, 1000);
    return () => {
      unsub();
      window.clearInterval(id);
    };
  }, []);
  const syncedCompletedTradesRef = useRef<Set<string>>(new Set());
  const [graphicsSettings, setGraphicsSettings] = useState<GraphicsSettings>(() => loadGraphicsSettings());
  const [uiLayoutState, setUiLayoutState] = useState<UiLayoutStoreState>(() => loadUiLayoutState());
  const [layoutEditMode, setLayoutEditMode] = useState(false);
  const [layoutEditInitialMode, setLayoutEditInitialMode] = useState<'panels' | 'buttons'>('buttons');
  const [layoutDraft, setLayoutDraft] = useState<UiLayoutConfig | null>(null);
  const [perfTelemetry, setPerfTelemetry] = useState<PerformanceTelemetry>({
    fps: 60,
    frameMs: 16.6,
    renderWidth: 1280,
    renderHeight: 720,
    effectiveDpr: 1,
    bloomActive: false,
    isSoftwareGl: false,
    drawCalls: 0,
  });

  const toastTimerRef = useRef<number>(0);
  const serverOffsetRef = useRef<number>(0);
  const lastCloudSaveRef = useRef<number>(0);
  const lastFirebaseSaveRef = useRef<number>(0);
  const lastCloudFingerprintRef = useRef<string>('');
  const lastFirebaseFingerprintRef = useRef<string>('');
  const cloudFlushTimerRef = useRef<number>(0);
  const firebaseFlushTimerRef = useRef<number>(0);
  const cloudAutoLoadedUserRef = useRef<string | null>(null);
  const firebaseAutoLoadedUidRef = useRef<string | null>(null);
  const authUserRef = useRef<AuthUserProfile | null>(null);
  const firebaseProfileRef = useRef<FirebaseProfile | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);

  useEffect(() => {
    firebaseProfileRef.current = firebaseProfile;
  }, [firebaseProfile]);

  useEffect(() => {
    authUserRef.current = authUser;
  }, [authUser]);

  // Global first-gesture audio unlock for iOS Safari
  useEffect(() => {
    const unlock = () => farmAudio.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
    };
  }, []);

  useEffect(() => {
    phoneOpenRef.current = phoneOpen;
    phoneAppRef.current = phoneApp;
  }, [phoneOpen, phoneApp]);

  // Install global automated runtime / console / storage error logger once
  useEffect(() => {
    installGlobalErrorLogger();
    registerStateSnapshotGetter(() =>
      engineRef.current ? buildCompactStateSnapshot(engineRef.current.getStateSnapshot()) : undefined
    );
    const unsub = subscribeDebugLogs((next) => setErrorLogs(next));
    return () => {
      unsub();
      npcReplyTimersRef.current.forEach((id) => window.clearTimeout(id));
      npcReplyTimersRef.current = [];
    };
  }, []);

  // Protect authenticated Admin role in React state and sessionStorage against player state reloads
  useEffect(() => {
    if (!isPinAdminAuthenticated) return;
    if (adminSession.role !== 'admin') {
      const protectedMeta: AdminSessionMeta = {
        ...adminSession,
        isAdminAuthenticated: true,
        role: 'admin',
      };
      saveAdminSessionMeta(protectedMeta);
      setAdminSession(protectedMeta);
    }
    setAdminUnlocked(true);
    setAuthUser((prev) => (prev && prev.role !== 'admin' ? { ...prev, role: 'admin' } : prev));
    setFirebaseProfile((prev) =>
      prev && (prev.role !== 'admin' || !prev.isAdmin)
        ? { ...prev, role: 'admin', isAdmin: true }
        : prev
    );
  }, [isPinAdminAuthenticated, adminSession]);

  // Sync activeModal when Admin Panel is restored open across a page refresh
  useEffect(() => {
    if (isAdminPanelOpen && isAdminAuthenticated) {
      setActiveModal((prev) => (prev.type === 'none' ? { type: 'admin' } : prev));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Admin session remains valid in localStorage until explicit Logout.

  const openAdminPanel = () => {
    setPhoneOpen(false);
    setQuickToolsOpen(false);
    setIsAdminPanelOpen(true);
    saveAdminPanelState({ open: true, tab: loadAdminPanelState().tab });
    setActiveModal({ type: 'admin' });
  };

  const closeAdminPanel = () => {
    setIsAdminPanelOpen(false);
    saveAdminPanelState({ open: false, tab: loadAdminPanelState().tab });
    setActiveModal((prev) => (prev.type === 'admin' ? { type: 'none' } : prev));
  };

  const toggleAdminPanel = () => {
    setIsAdminPanelOpen((open) => {
      const next = !open;
      saveAdminPanelState({ open: next, tab: loadAdminPanelState().tab });
      if (next) {
        setPhoneOpen(false);
        setQuickToolsOpen(false);
        setActiveModal({ type: 'admin' });
      } else {
        setActiveModal((prev) => (prev.type === 'admin' ? { type: 'none' } : prev));
      }
      return next;
    });
  };

  // Secret keyboard trigger: Ctrl + Shift + A (works on title screen and in-game)
  const triggerHiddenAdminEntry = () => {
    if (isAdminAuthenticated) {
      openAdminPanel();
    } else {
      setAdminPinLoginOpen(true);
    }
  };

  const handleEnterNpcAdminEditMode = () => {
    const npcState = loadNpcUncleMommamData();
    closeAdminPanel();
    setVisitingFriend(null);
    setSelectedItemId(null);
    setPlacingKind(null);
    setNpcAdminEditActive(true);
    setMode('playing');
    engineRef.current?.setGameMode('playing');
    engineRef.current?.enterNpcAdminEditMode(NPC_LUNG_ID, npcState);
    showToast(
      lang === 'en'
        ? 'Entered Uncle Mommam Farm Admin Edit Mode (Free Unlimited Placement)'
        : 'เข้าสู่โหมดจัดการฟาร์ม NPC: ลุงมอมแมม (วางของฟรีไม่จำกัด)',
      'gold'
    );
  };

  const handleSaveAndExitNpcAdminEditMode = () => {
    engineRef.current?.exitNpcAdminEditMode();
    setNpcAdminEditActive(false);
    setSelectedItemId(null);
    setPlacingKind(null);
    showToast(
      lang === 'en'
        ? 'Saved Uncle Mommam farm layout to npcUncleMommamData!'
        : 'บันทึกฟาร์มลุงมอมแมมลง npcUncleMommamData เรียบร้อยแล้ว!',
      'gold'
    );
    openAdminPanel();
  };

  useEffect(() => {
    if (!npcAdminEditActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && placingKind) {
        engineRef.current?.cancelAdminPlacement();
        setPlacingKind(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [npcAdminEditActive, placingKind]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        if (isAdminAuthenticated) {
          openAdminPanel();
        } else {
          setAdminPinLoginOpen(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAdminAuthenticated]);

  // Secret logo trigger: 5 taps/clicks within 3 seconds
  const handleSecretLogoTap = () => {
    const now = Date.now();
    const cur = logoTapRef.current;
    if (now - cur.firstMs > 3000) {
      logoTapRef.current = { count: 1, firstMs: now };
      return;
    }
    const nextCount = cur.count + 1;
    if (nextCount >= 5) {
      logoTapRef.current = { count: 0, firstMs: 0 };
      triggerHiddenAdminEntry();
    } else {
      logoTapRef.current = { count: nextCount, firstMs: cur.firstMs };
    }
  };

  const handleAdminPinSuccess = (meta: AdminSessionMeta) => {
    const nextMeta: AdminSessionMeta = {
      isAdminAuthenticated: true,
      role: 'admin',
      adminEmail: meta.adminEmail,
      sessionExpiry: null,
    };
    saveAdminSessionMeta(nextMeta);
    setAdminSession(nextMeta);
    setAdminUnlocked(true);
    setAuthUser((prev) => (prev ? { ...prev, role: 'admin' } : prev));
    setFirebaseProfile((prev) => (prev ? { ...prev, role: 'admin', isAdmin: true } : prev));
    setAdminPinLoginOpen(false);
    setPhoneOpen(false);
    setQuickToolsOpen(false);
    setIsAdminPanelOpen(true);
    saveAdminPanelState({ open: true, tab: loadAdminPanelState().tab });
    setActiveModal({ type: 'admin' });
    showToast(
      lang === 'en' ? 'Admin Portal unlocked' : 'ยืนยันตัวตนเข้าสู่ระบบแอดมินสำเร็จ',
      'gold'
    );
  };

  const handleLogoutAdmin = () => {
    const hadPinSession = isAdminSessionValid(adminSession);
    if (hadPinSession) {
      try {
        void adminPinLogout().catch(() => {});
      } catch {
        // ignore network errors during logout cleanup
      }
    }
    setAdminToken(null);
    clearAdminSessionMeta();
    clearAdminPanelState();
    setAdminSession({ ...EMPTY_ADMIN_SESSION });
    setAdminUnlocked(false);
    setIsAdminPanelOpen(false);
    setActiveModal((prev) => (prev.type === 'admin' ? { type: 'none' } : prev));
    if (!hadPinSession && (isFirebaseAdmin || isServerAdmin)) {
      showToast(
        lang === 'en'
          ? 'Closed Admin Panel (sign out of your account to drop admin access)'
          : 'ปิดแผงแอดมินแล้ว (ออกจากระบบบัญชีเพื่อยกเลิกสิทธิ์แอดมิน)',
        'ok'
      );
      return;
    }
    showToast(
      lang === 'en' ? 'Logged out of Admin Portal' : 'ออกจากระบบแอดมินแล้ว',
      'ok'
    );
  };

  // Persist Smartphone social & support modules cleanly in localStorage
  useEffect(() => {
    savePhoneProfile(phoneProfile);
  }, [phoneProfile]);
  useEffect(() => {
    saveMessengerThreads(messengerThreads);
  }, [messengerThreads]);
  useEffect(() => {
    saveBugReports(bugReports);
  }, [bugReports]);

  // Cross-tab & live sync for global social feed, direct messages, and registeredUsers
  useEffect(() => {
    const syncSocial = () => {
      setSocialPosts(loadGlobalSocialFeed());
      setUnreadDmCount(getUnreadDirectCounts(activeMailboxUserId).total);
      setSocialSyncTick((v) => v + 1);
    };
    syncSocial();
    const onStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key === GLOBAL_SOCIAL_FEED_STORAGE_KEY ||
        e.key === DIRECT_MESSAGES_STORAGE_KEY ||
        e.key === REGISTERED_USERS_STORAGE_KEY ||
        e.key === 'sunnyvale_registered_players_v1'
      ) {
        syncSocial();
      }
    };
    const onFeedEvt = () => setSocialPosts(loadGlobalSocialFeed());
    const onDmEvt = () => setUnreadDmCount(getUnreadDirectCounts(activeMailboxUserId).total);
    const onUsersEvt = () => setSocialSyncTick((v) => v + 1);
    window.addEventListener('storage', onStorage);
    window.addEventListener(GLOBAL_FEED_UPDATED_EVENT, onFeedEvt);
    window.addEventListener(DIRECT_MESSAGES_UPDATED_EVENT, onDmEvt);
    window.addEventListener(REGISTERED_USERS_UPDATED_EVENT, onUsersEvt);
    const poll = window.setInterval(() => {
      setUnreadDmCount(getUnreadDirectCounts(activeMailboxUserId).total);
      if (phoneOpenRef.current && phoneAppRef.current === 'feed') {
        setSocialPosts(loadGlobalSocialFeed());
      }
    }, 2000);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(GLOBAL_FEED_UPDATED_EVENT, onFeedEvt);
      window.removeEventListener(DIRECT_MESSAGES_UPDATED_EVENT, onDmEvt);
      window.removeEventListener(REGISTERED_USERS_UPDATED_EVENT, onUsersEvt);
      window.clearInterval(poll);
    };
  }, [activeMailboxUserId]);

  // Keep refs fresh for WS callbacks and teardown logging
  useEffect(() => {
    callContactRef.current = callContact;
  }, [callContact]);
  useEffect(() => {
    callDurationRef.current = callDurationSec;
  }, [callDurationSec]);
  useEffect(() => {
    callPhaseRef.current = callPhase;
  }, [callPhase]);
  useEffect(() => {
    activeMailboxUserIdRef.current = activeMailboxUserId;
    setSelfPhoneNumber(derivePhoneNumber(activeMailboxUserId));
    setCallHistory(loadCallHistory(activeMailboxUserId));
    const cachedDms = loadCachedServerDms(activeMailboxUserId);
    if (Object.keys(cachedDms).length > 0) {
      setServerDmMessages((prev) => ({ ...cachedDms, ...prev }));
      setServerDmLastByPeer((prev) => {
        const merged = { ...prev };
        for (const [peerId, list] of Object.entries(cachedDms)) {
          if (!merged[peerId] && list.length > 0) {
            merged[peerId] = list[list.length - 1];
          }
        }
        return merged;
      });
    }
  }, [activeMailboxUserId]);

  useEffect(() => {
    if (Object.keys(serverDmMessages).length === 0) return;
    saveCachedServerDms(activeMailboxUserIdRef.current, serverDmMessages);
  }, [serverDmMessages]);

  // Seed persistent Uncle Mhom-Maem AI chat thread if missing
  useEffect(() => {
    const savedLung = loadLungChatMessages(activeMailboxUserId);
    if (savedLung.length === 0) return;
    setMessengerThreads((prev) => {
      if (prev.some((t) => t.contactId === NPC_LUNG_ID && t.messages.length > 0)) return prev;
      return [
        ...prev.filter((t) => t.contactId !== NPC_LUNG_ID),
        {
          contactId: NPC_LUNG_ID,
          unread: 0,
          messages: savedLung.map((m) => ({
            id: m.id,
            senderId: m.senderId === 'me' ? 'me' : NPC_LUNG_ID,
            text: m.text,
            stickerId: m.stickerId,
            invite: m.invite,
            createdAtMs: m.createdAtMs,
          })),
        },
      ];
    });
  }, [activeMailboxUserId]);

  // Lazy-init persistent WebRTC VoiceCallManager (lives outside FarmSmartphone so folding phone keeps call alive!)
  const getVoiceSender = () => ({
    sendRtcOffer: (callId: string, _toUserId: string, sdp: RTCSessionDescriptionInit) => {
      mpClientRef.current?.sendRtcOffer(callId, sdp);
    },
    sendRtcAnswer: (callId: string, _toUserId: string, sdp: RTCSessionDescriptionInit) => {
      mpClientRef.current?.sendRtcAnswer(callId, sdp);
    },
    sendRtcIce: (callId: string, _toUserId: string, candidate: RTCIceCandidateInit) => {
      mpClientRef.current?.sendRtcIce(callId, candidate);
    },
  });

  const getVoiceManager = (): VoiceCallManager => {
    if (!voiceManagerRef.current) {
      voiceManagerRef.current = new VoiceCallManager(
        (nextState) => setVoiceLinkState(nextState),
        (msg, err) => {
          recordDebugLog(
            'error',
            msg,
            err instanceof Error ? err.stack : String(err ?? ''),
            'VoiceCallManager'
          );
        }
      );
    }
    return voiceManagerRef.current;
  };

  useEffect(() => {
    return () => {
      voiceManagerRef.current?.destroy();
      voiceManagerRef.current = null;
      Object.values(typingClearTimersRef.current).forEach((t) => window.clearTimeout(t));
      npcReplyTimersRef.current.forEach((t) => window.clearTimeout(t));
      npcReplyTimersRef.current = [];
    };
  }, []);

  // Live voice call duration timer (timestamp-based so tab throttling/minimizing never drifts; pauses cleanly on hold)
  useEffect(() => {
    if (callPhase !== 'active') return;
    if (callActiveSinceMsRef.current <= 0) {
      callActiveSinceMsRef.current = Date.now();
    }
    const tick = () => {
      const elapsed =
        callAccumulatedSecRef.current +
        Math.max(0, Math.floor((Date.now() - callActiveSinceMsRef.current) / 1000));
      setCallDurationSec(elapsed);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [callPhase]);

  // Gentle incoming call ringtone alert while ringing
  useEffect(() => {
    if (callPhase !== 'incoming') return;
    farmAudio.playRingtone();
    const id = window.setInterval(() => {
      farmAudio.playRingtone();
    }, 3200);
    return () => window.clearInterval(id);
  }, [callPhase]);

  // Soft outgoing caller ringback tone while waiting for peer to pick up
  useEffect(() => {
    if (callPhase !== 'outgoing') return;
    farmAudio.playRingbackTone();
    const id = window.setInterval(() => {
      farmAudio.playRingbackTone();
    }, 2800);
    return () => window.clearInterval(id);
  }, [callPhase]);

  const recordCallOutcome = (
    contact: PhoneContact | null,
    direction: CallDirection,
    outcome: CallLogEntry['outcome'],
    durationSec: number
  ) => {
    if (!contact) return;
    const ownerId = activeMailboxUserIdRef.current || activeMailboxUserId;
    const next = appendCallHistory(ownerId, {
      id: `call_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      peerId: contact.id,
      peerName: contact.name,
      peerAvatar: contact.avatar,
      peerPhone: contact.phoneNumber || derivePhoneNumber(contact.id),
      direction,
      outcome,
      durationSec,
      createdAtMs: Date.now(),
      isAi: contact.isAi || contact.id === NPC_LUNG_ID,
    });
    setCallHistory(next);
  };

  const resetLocalCallState = () => {
    voiceManagerRef.current?.cleanup();
    activeCallIdRef.current = null;
    isCallCallerRef.current = false;
    callAccumulatedSecRef.current = 0;
    callActiveSinceMsRef.current = 0;
    setCallPhase('idle');
    setCallContact(null);
    setCallDurationSec(0);
    setCallMuted(false);
    setPeerHeld(false);
    setVoiceLinkState('idle');
  };

  const serverUnreadDmTotal = Object.values(serverDmUnreadByPeer).reduce((sum, n) => sum + (n || 0), 0);
  const unreadChatCount =
    messengerThreads.reduce((sum, th) => sum + (th.unread || 0), 0) +
    (mpConnected ? serverUnreadDmTotal : unreadDmCount);

  const chatContacts = buildChatRecipients({
    currentUserId: activeMailboxUserId,
    baseContacts: DEFAULT_CONTACTS,
    extraFriends: [
      ...friendLinks
        .filter((f) => f.status === 'accepted')
        .map((f) => {
          const isFromMe = f.fromUid === activeMailboxUserId;
          const fid = isFromMe ? f.toUid : f.fromUid;
          const onlineMatch = onlinePlayers.find((op) => op.userId === fid);
          return {
            id: fid,
            name: isFromMe ? f.toName : f.fromName,
            level: isFromMe ? f.toLevel : f.fromLevel,
            online: Boolean(onlineMatch),
            phoneNumber: derivePhoneNumber(fid),
          };
        }),
      ...onlinePlayers.map((op) => ({
        id: op.userId,
        name: op.displayName,
        level: op.level,
        online: true,
        phoneNumber: op.phoneNumber || derivePhoneNumber(op.userId),
      })),
    ],
  });
  // Keep reference fresh when storage/events update registeredUsers
  chatContactsRef.current = chatContacts;
  void socialSyncTick;

  const showToast = (text: string, tone: 'ok' | 'warn' | 'gold' = 'ok') => {
    window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), text, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  };

  // Real-time Voice Call handlers (WebRTC P2P for players, AI voice for universal Uncle Mhom-Maem)
  const handleStartCall = (contact: PhoneContact) => {
    farmAudio.unlock();
    if (callPhaseRef.current !== 'idle') {
      showToast(lang === 'en' ? 'You are already in a call' : 'คุณกำลังอยู่ในสายอื่น', 'warn');
      return;
    }
    const cleanPhone = contact.phoneNumber || derivePhoneNumber(contact.id);
    const enriched: PhoneContact = {
      ...contact,
      phoneNumber: cleanPhone,
      isAi: contact.isAi || contact.id === NPC_LUNG_ID,
    };

    // Universal AI account: Uncle Mhom-Maem (answers locally with AI greeting, hold/fold works identically!)
    if (enriched.id === NPC_LUNG_ID) {
      activeCallIdRef.current = `ai_lung_${Date.now()}`;
      callDirectionRef.current = 'outgoing';
      isCallCallerRef.current = true;
      callAccumulatedSecRef.current = 0;
      callActiveSinceMsRef.current = Date.now();
      setCallContact(enriched);
      setCallPhase('active');
      setCallDurationSec(0);
      setCallMuted(false);
      setPeerHeld(false);
      setVoiceLinkState('ai_voice');
      getVoiceManager().setSpeaker(callSpeaker);
      getVoiceManager().speakAiGreeting(getLungVoiceGreeting(lang === 'en' ? 'en' : 'th'), lang === 'en' ? 'en' : 'th');
      showToast(
        lang === 'en'
          ? 'Connected to Uncle Mhom-Maem (AI)'
          : 'เชื่อมต่อสายลุงมอมแมม (AI) แล้ว',
        'ok'
      );
      return;
    }

    // Real player call via WebSocket signaling + WebRTC
    if (!mpClientRef.current?.isOpen()) {
      recordCallOutcome(enriched, 'outgoing', 'unavailable', 0);
      showToast(
        lang === 'en'
          ? 'Sign in online to place real voice calls to players'
          : 'กรุณาเข้าสู่ระบบออนไลน์เพื่อโทรหาผู้เล่นอื่นแบบเรียลไทม์',
        'warn'
      );
      return;
    }

    callDirectionRef.current = 'outgoing';
    isCallCallerRef.current = true;
    setCallContact(enriched);
    setCallPhase('outgoing');
    setCallDurationSec(0);
    setCallMuted(false);
    setPeerHeld(false);
    setVoiceLinkState('connecting');
    mpClientRef.current.sendCallInvite({ toUserId: enriched.id, dialNumber: cleanPhone });
    showToast(
      lang === 'en' ? `Calling ${enriched.name}...` : `กำลังโทรหา ${enriched.name}...`,
      'ok'
    );
  };

  const handleDialNumber = (rawDigits: string) => {
    const clean = normalizeDialDigits(rawDigits);
    if (!clean) return;
    if (isLungDialNumber(clean)) {
      const lung = chatContacts.find((c) => c.id === NPC_LUNG_ID) || buildLungContact(lang === 'en' ? 'en' : 'th');
      handleStartCall(lung);
      return;
    }
    const matched = findContactByDial(clean, chatContacts);
    if (matched) {
      handleStartCall(matched);
      return;
    }
    if (mpClientRef.current?.isOpen()) {
      callDirectionRef.current = 'outgoing';
      isCallCallerRef.current = true;
      setCallContact({
        id: `dial_${clean}`,
        name: clean,
        role: lang === 'en' ? 'Dialing...' : 'กำลังค้นหาปลายทาง...',
        avatar: '📞',
        kind: 'friend',
        online: true,
        frameColor: '#38bdf8',
        phoneNumber: clean,
      });
      setCallPhase('outgoing');
      setCallDurationSec(0);
      setCallMuted(false);
      setPeerHeld(false);
      setVoiceLinkState('connecting');
      mpClientRef.current.sendCallInvite({ dialNumber: clean });
      return;
    }
    showToast(
      lang === 'en'
        ? 'Number not found (try 1001 for Uncle Mhom-Maem AI)'
        : 'ไม่พบหมายเลขนี้ (ลองกด 1001 เพื่อโทรหาลุงมอมแมม AI)',
      'warn'
    );
  };
  handleStartCallRef.current = handleStartCall;

  const handleAcceptCall = () => {
    farmAudio.unlock();
    const callId = activeCallIdRef.current;
    if (!callId) return;
    callAccumulatedSecRef.current = 0;
    callActiveSinceMsRef.current = Date.now();
    setCallPhase('active');
    setCallDurationSec(0);
    setPeerHeld(false);
    if (mpClientRef.current?.isOpen()) {
      mpClientRef.current.sendCallAccept(callId);
      const peerId = callContactRef.current?.id || '';
      void getVoiceManager().prepareAsCallee(callId, peerId, getVoiceSender());
    }
  };

  const handleToggleCallHold = () => {
    const phaseNow = callPhaseRef.current;
    // Ignore hold on idle/incoming/outgoing ringing calls so call state never corrupts
    if (phaseNow !== 'active' && phaseNow !== 'held') return;
    const callId = activeCallIdRef.current;
    const isAi = callContactRef.current?.id === NPC_LUNG_ID;
    const nextHeld = phaseNow === 'active';
    if (nextHeld) {
      if (callActiveSinceMsRef.current > 0) {
        callAccumulatedSecRef.current += Math.max(
          0,
          Math.floor((Date.now() - callActiveSinceMsRef.current) / 1000)
        );
        callActiveSinceMsRef.current = 0;
      }
      setCallDurationSec(callAccumulatedSecRef.current);
    } else {
      callActiveSinceMsRef.current = Date.now();
    }
    if (isAi) {
      setCallPhase(nextHeld ? 'held' : 'active');
      setPeerHeld(false);
      getVoiceManager().setHeld(nextHeld);
      return;
    }
    if (callId && mpClientRef.current?.isOpen()) {
      mpClientRef.current.sendCallHold(callId, nextHeld);
    }
    setCallPhase(nextHeld ? 'held' : 'active');
    getVoiceManager().setHeld(nextHeld);
  };

  const handleToggleCallMute = () => {
    setCallMuted((prev) => {
      const next = !prev;
      voiceManagerRef.current?.setMuted(next);
      return next;
    });
  };

  const handleToggleCallSpeaker = () => {
    setCallSpeaker((prev) => {
      const next = !prev;
      voiceManagerRef.current?.setSpeaker(next);
      return next;
    });
  };

  const handleEndCall = () => {
    farmAudio.playCallEnd();
    const callId = activeCallIdRef.current;
    const contact = callContactRef.current;
    const phase = callPhaseRef.current;
    const duration = callDurationRef.current;
    const isAi = contact?.id === NPC_LUNG_ID;

    if (!isAi && callId && mpClientRef.current?.isOpen()) {
      if (phase === 'incoming') {
        mpClientRef.current.sendCallReject(callId);
      } else {
        mpClientRef.current.sendCallEnd(callId);
      }
    }

    const outcome: CallLogEntry['outcome'] =
      phase === 'incoming'
        ? 'declined'
        : phase === 'outgoing'
          ? 'missed'
          : 'answered';
    recordCallOutcome(contact, callDirectionRef.current, outcome, duration);
    resetLocalCallState();
  };

  const handleClearCallHistory = () => {
    clearCallHistory(activeMailboxUserId);
    setCallHistory([]);
  };

  // Messenger handlers
  const handleSelectChatThread = (contactId: string) => {
    setMessengerThreads((prev) =>
      prev.map((th) => (th.contactId === contactId ? { ...th, unread: 0 } : th))
    );
    if (contactId !== NPC_LUNG_ID && mpClientRef.current?.isOpen()) {
      mpClientRef.current.requestDmHistory(contactId);
      mpClientRef.current.markDmRead(contactId);
      setServerDmUnreadByPeer((prev) => {
        if (!prev[contactId]) return prev;
        const copy = { ...prev };
        delete copy[contactId];
        return copy;
      });
    }
  };

  const handleTypingChange = (contactId: string, isTyping: boolean) => {
    if (contactId === NPC_LUNG_ID) return;
    mpClientRef.current?.sendDmTyping(contactId, isTyping);
  };

  const handleSendChatMessage = (
    contactId: string,
    payload: {
      text: string;
      stickerId?: string;
      invite?: { type: 'visit_farm' | 'buy_stand'; farmName: string; level: number };
    }
  ) => {
    const cleanText = String(payload.text || '').trim();
    if (!cleanText && !payload.stickerId && !payload.invite) return;
    const now = Date.now();
    const sig = `${contactId}|${cleanText}|${payload.stickerId || ''}|${payload.invite?.type || ''}`;
    if (lastSentChatRef.current.sig === sig && now - lastSentChatRef.current.atMs < 600) {
      return;
    }
    lastSentChatRef.current = { sig, atMs: now };
    const cleanPayload = { ...payload, text: cleanText };
    const ownerId = activeMailboxUserIdRef.current || activeMailboxUserId;
    const senderNameNow = myDisplayNameRef.current || myDisplayName;

    // Real player-to-player DM via WebSocket (with localStorage fallback if offline/guest)
    if (contactId !== NPC_LUNG_ID) {
      const target = chatContactsRef.current.find((c) => c.id === contactId);
      if (mpClientRef.current?.isOpen()) {
        const clientMsgId = `cm_${now}_${Math.random().toString(36).slice(2, 8)}`;
        const optimistic: DirectMessageItem = {
          id: clientMsgId,
          clientMsgId,
          conversationId: [ownerId, contactId].sort().join('_'),
          senderId: ownerId,
          senderName: senderNameNow,
          receiverId: contactId,
          receiverName: target?.name || 'ผู้เล่น',
          text: cleanPayload.text,
          stickerId: cleanPayload.stickerId,
          invite: cleanPayload.invite,
          createdAtMs: now,
          status: 'sending',
          isRead: false,
        };
        setServerDmMessages((prev) => ({
          ...prev,
          [contactId]: [...(prev[contactId] || []), optimistic],
        }));
        setServerDmLastByPeer((prev) => ({ ...prev, [contactId]: optimistic }));
        mpClientRef.current.sendDm({
          toUserId: contactId,
          text: cleanPayload.text,
          clientMsgId,
          stickerId: cleanPayload.stickerId,
          invite: cleanPayload.invite,
        });
        farmAudio.playClick();
      } else {
        const saved = sendDirectMessage({
          senderId: ownerId,
          senderName: senderNameNow,
          receiverId: contactId,
          receiverName: target?.name || 'ผู้เล่น',
          text: cleanPayload.text,
          stickerId: cleanPayload.stickerId,
          invite: cleanPayload.invite,
        });
        if (saved) {
          setUnreadDmCount(getUnreadDirectCounts(ownerId).total);
          farmAudio.playClick();
        }
      }
      return;
    }

    // Universal AI Uncle Mhom-Maem chat (persisted locally + realistic AI reply)
    const msgId = `m_${now}_${Math.random().toString(36).slice(2, 6)}`;
    const newMsg = {
      id: msgId,
      senderId: 'me' as const,
      text: cleanPayload.text,
      stickerId: cleanPayload.stickerId,
      invite: cleanPayload.invite,
      createdAtMs: now,
    };
    setMessengerThreads((prev) => {
      const exists = prev.some((t) => t.contactId === NPC_LUNG_ID);
      const next = exists
        ? prev.map((t) =>
            t.contactId === NPC_LUNG_ID
              ? { ...t, unread: 0, messages: [...t.messages, newMsg] }
              : t
          )
        : [...prev, { contactId: NPC_LUNG_ID, unread: 0, messages: [newMsg] }];
      const lungThread = next.find((t) => t.contactId === NPC_LUNG_ID);
      if (lungThread) {
        saveLungChatMessages(
          ownerId,
          lungThread.messages.map((m) => ({
            id: m.id,
            conversationId: `ai_${NPC_LUNG_ID}`,
            senderId: m.senderId === 'me' ? 'me' : NPC_LUNG_ID,
            senderName: m.senderId === 'me' ? senderNameNow : 'ลุงมอมแมม',
            receiverId: m.senderId === 'me' ? NPC_LUNG_ID : 'me',
            receiverName: m.senderId === 'me' ? 'ลุงมอมแมม' : senderNameNow,
            text: m.text,
            stickerId: m.stickerId,
            invite: m.invite,
            createdAtMs: m.createdAtMs,
            status: 'read',
            isRead: true,
          }))
        );
      }
      return next;
    });
    farmAudio.playClick();

    // Brief typing indicator then smart Hay Day Greg-style AI response
    setTypingByPeer((prev) => ({ ...prev, [NPC_LUNG_ID]: true }));
    const timer = window.setTimeout(() => {
      setTypingByPeer((prev) => ({ ...prev, [NPC_LUNG_ID]: false }));
      const replyLang = langRef.current === 'en' ? 'en' : 'th';
      const replyText = getLungAiReply(cleanPayload.text, replyLang, {
        inviteType: cleanPayload.invite?.type,
        level: stateLevelRef.current,
      });
      const replyMsg: {
        id: string;
        senderId: string;
        text: string;
        stickerId?: string;
        invite?: { type: 'visit_farm' | 'buy_stand'; farmName: string; level: number };
        createdAtMs: number;
      } = {
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        senderId: NPC_LUNG_ID,
        text: replyText,
        createdAtMs: Date.now(),
      };
      const isViewingLungThread =
        phoneOpenRef.current &&
        phoneAppRef.current === 'messenger' &&
        activeChatContactIdRef.current === NPC_LUNG_ID;
      const latestOwnerId = activeMailboxUserIdRef.current || ownerId;
      const latestSenderName = myDisplayNameRef.current || senderNameNow;
      setMessengerThreads((prev) => {
        const next = prev.map((t) =>
          t.contactId === NPC_LUNG_ID
            ? {
                ...t,
                unread: isViewingLungThread ? 0 : t.unread + 1,
                messages: [...t.messages, replyMsg],
              }
            : t
        );
        const lungThread = next.find((t) => t.contactId === NPC_LUNG_ID);
        if (lungThread) {
          saveLungChatMessages(
            latestOwnerId,
            lungThread.messages.map((m) => ({
              id: m.id,
              conversationId: `ai_${NPC_LUNG_ID}`,
              senderId: m.senderId === 'me' ? 'me' : NPC_LUNG_ID,
              senderName: m.senderId === 'me' ? latestSenderName : 'ลุงมอมแมม',
              receiverId: m.senderId === 'me' ? NPC_LUNG_ID : 'me',
              receiverName: m.senderId === 'me' ? 'ลุงมอมแมม' : latestSenderName,
              text: m.text,
              stickerId: m.stickerId,
              invite: m.invite,
              createdAtMs: m.createdAtMs,
              status: 'read',
              isRead: true,
            }))
          );
        }
        return next;
      });
      farmAudio.playMessagePop();
    }, 850);
    npcReplyTimersRef.current.push(timer);
  };

  // Social Feed handlers
  const myDisplayName =
    firebaseProfile?.displayName ||
    authUser?.displayName ||
    (lang === 'en' ? 'Sunnyvale Farmer' : 'ชาวสวนสุขใจ');
  myDisplayNameRef.current = myDisplayName;

  const handleCreateSocialPost = (input: {
    kind: SocialPostKind;
    caption: string;
    imageDataUrl?: string;
    market?: { productId: ProductId; qty: number; price: number };
    poll?: { question: string; options: string[] };
  }): { ok: boolean; error?: string } => {
    const now = Date.now();
    const id = `post_${now}_${Math.random().toString(36).slice(2, 6)}`;

    if (input.kind === 'photo') {
      if (!input.imageDataUrl && !input.caption.trim()) {
        return { ok: false, error: lang === 'en' ? 'Add a photo or caption' : 'กรุณาแนบรูปหรือเขียนคำบรรยาย' };
      }
      const post: GlobalSocialPost = {
        id,
        postId: id,
        kind: 'photo',
        authorId: activeMailboxUserId,
        authorName: myDisplayName,
        authorAvatar: phoneProfile.avatar,
        authorLevel: state.level,
        caption: input.caption.trim(),
        imageDataUrl: input.imageDataUrl,
        likeCount: 0,
        likedByMe: false,
        comments: [],
        createdAt: now,
        createdAtMs: now,
      };
      setSocialPosts(prependGlobalSocialPost(post));
      showToast(lang === 'en' ? 'Photo shared to feed!' : 'แชร์รูปลงฟีดฟาร์มแล้ว!', 'gold');
      return { ok: true };
    }

    if (input.kind === 'market') {
      if (!input.market) return { ok: false, error: 'Missing listing data' };
      const res = engineRef.current?.consumeProductForFeedListing(
        input.market.productId,
        input.market.qty
      );
      if (!res || !res.ok) {
        return { ok: false, error: res?.error || 'ไม่สามารถลงขายได้' };
      }
      const { feed } = createGlobalTradeListing({
        sellerId: activeMailboxUserId,
        sellerName: myDisplayName,
        sellerAvatar: phoneProfile.avatar,
        sellerLevel: state.level,
        itemId: input.market.productId,
        quantity: input.market.qty,
        priceCoins: input.market.price,
        caption: input.caption.trim(),
      });
      setSocialPosts(feed);
      showToast(lang === 'en' ? 'Trade listing published!' : 'โพสต์ประกาศขายลงฟีดแล้ว!', 'gold');
      return { ok: true };
    }

    // poll
    if (!input.poll || !input.poll.question.trim() || input.poll.options.length < 2) {
      return {
        ok: false,
        error: lang === 'en' ? 'Enter a question and at least 2 options' : 'กรุณาใส่คำถามและตัวเลือกอย่างน้อย 2 ข้อ',
      };
    }
    const post: GlobalSocialPost = {
      id,
      postId: id,
      kind: 'poll',
      authorId: activeMailboxUserId,
      authorName: myDisplayName,
      authorAvatar: phoneProfile.avatar,
      authorLevel: state.level,
      caption: input.caption.trim(),
      poll: {
        question: input.poll.question.trim(),
        votedOptionId: null,
        options: input.poll.options.map((text, idx) => ({
          id: `o_${now}_${idx}`,
          label: text.trim(),
          votes: 0,
        })),
      },
      likeCount: 0,
      likedByMe: false,
      comments: [],
      createdAt: now,
      createdAtMs: now,
    };
    setSocialPosts(prependGlobalSocialPost(post));
    showToast(lang === 'en' ? 'Poll posted!' : 'สร้างโพลลงฟีดแล้ว!', 'gold');
    return { ok: true };
  };

  const handleTogglePostLike = (postId: string) => {
    farmAudio.playClick();
    setSocialPosts(toggleGlobalPostLike(postId, activeMailboxUserId));
  };

  const handleAddPostComment = (postId: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    farmAudio.playMessagePop();
    setSocialPosts(
      updateGlobalSocialFeed((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                comments: [
                  ...p.comments,
                  {
                    id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                    authorId: activeMailboxUserId,
                    authorName: myDisplayName,
                    authorAvatar: phoneProfile.avatar,
                    text: clean,
                    createdAtMs: Date.now(),
                  },
                ],
              }
            : p
        )
      )
    );
  };

  const handleVotePostPoll = (postId: string, optionId: string) => {
    farmAudio.playClick();
    setSocialPosts(
      updateGlobalSocialFeed((prev) =>
        prev.map((p) => {
          if (p.id !== postId || !p.poll || p.poll.votedOptionId) return p;
          return {
            ...p,
            poll: {
              ...p.poll,
              votedOptionId: optionId,
              options: p.poll.options.map((o) =>
                o.id === optionId ? { ...o, votes: o.votes + 1 } : o
              ),
            },
          };
        })
      )
    );
  };

  const handleBuyMarketPost = (postId: string) => {
    const freshFeed = loadGlobalSocialFeed();
    const post = freshFeed.find((p) => p.id === postId || p.postId === postId);
    if (!post || (!post.market && !post.itemId)) {
      setSocialPosts(freshFeed);
      showToast(lang === 'en' ? 'Listing not found' : 'ไม่พบรายการขายนี้', 'warn');
      return;
    }
    const sellerId = post.sellerId || post.authorId;
    if (sellerId === activeMailboxUserId) {
      showToast(lang === 'en' ? 'You cannot buy your own listing' : 'ไม่สามารถซื้อสินค้าของตัวเองได้', 'warn');
      return;
    }
    if (post.status === 'sold' || post.market?.sold) {
      setSocialPosts(freshFeed);
      showToast(lang === 'en' ? 'This listing was already sold' : 'รายการนี้ถูกซื้อไปแล้ว', 'warn');
      return;
    }
    const itemId = (post.itemId || post.market?.productId || 'wheat') as ProductId;
    const qty = post.quantity ?? post.market?.qty ?? 1;
    const price = post.priceCoins ?? post.market?.price ?? 1;

    const buyRes = engineRef.current?.buyProductFromFeedListing(itemId, qty, price);
    if (!buyRes || !buyRes.ok) {
      showToast(buyRes?.error || 'ไม่สามารถซื้อรายการนี้ได้', 'warn');
      return;
    }

    const commit = completeGlobalTradePurchase({
      postId: post.postId || post.id,
      buyerId: activeMailboxUserId,
      buyerName: myDisplayName,
    });
    setSocialPosts(commit.feed);
    if (!commit.ok) {
      // Refund buyer immediately if another tab won the race
      engineRef.current?.adminAdjustResources({ coins: price });
      showToast(commit.error, 'warn');
      return;
    }

    const itemName = post.itemName || PRODUCTS[itemId]?.name || itemId;
    showToast(
      lang === 'en'
        ? `Bought ${itemName} ×${qty} for ${price.toLocaleString()} Coins!`
        : `ซื้อ ${itemName} ×${qty} ราคา ${price.toLocaleString()} เหรียญ สำเร็จ!`,
      'gold'
    );
  };

  const handleDeleteSocialPost = (postId: string) => {
    setSocialPosts(updateGlobalSocialFeed((prev) => prev.filter((p) => p.id !== postId)));
    showToast(lang === 'en' ? 'Post deleted from feed' : 'ลบโพสต์ออกจากฟีดแล้ว', 'ok');
  };

  const handleTogglePinSocialPost = (postId: string) => {
    setSocialPosts(
      updateGlobalSocialFeed((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, pinned: !p.pinned } : p))
      )
    );
    showToast(lang === 'en' ? 'Updated pin status' : 'อัปเดตสถานะปักหมุดแล้ว', 'ok');
  };

  const handleCreateOfficialPost = (caption: string) => {
    const clean = caption.trim().slice(0, 400);
    if (!clean) return;
    const now = Date.now();
    const id = `admin_post_${now}`;
    const post: GlobalSocialPost = {
      id,
      postId: id,
      authorId: 'admin_gm',
      authorName: lang === 'en' ? 'Game Master (Official)' : 'ผู้ดูแลเกม (ประกาศทางการ)',
      authorAvatar: '🛡️',
      authorLevel: 99,
      kind: 'poll',
      caption: clean,
      likeCount: 0,
      likedByMe: false,
      comments: [],
      createdAt: now,
      createdAtMs: now,
      pinned: true,
      isAdminOfficial: true,
    };
    setSocialPosts(prependGlobalSocialPost(post));
    showToast(lang === 'en' ? 'Posted & pinned official notice!' : 'โพสต์และปักหมุดประกาศทางการแล้ว!', 'gold');
  };

  useEffect(() => {
    if (!announcement?.expiresAtMs) return;
    const remaining = announcement.expiresAtMs - Date.now();
    if (remaining <= 0) {
      setAnnouncement(null);
      return;
    }
    const timer = window.setTimeout(() => setAnnouncement(null), Math.min(remaining, 2147483647));
    return () => window.clearTimeout(timer);
  }, [announcement?.id, announcement?.expiresAtMs]);

  // Bug Report & Admin Debug Console handlers
  const handleSubmitBugReport = (category: BugCategory, description: string, snapshot?: string) => {
    const report: BugReport = {
      id: `bug_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      reporterName: myDisplayName,
      category,
      description,
      stateSnapshot: snapshot,
      status: 'open',
      replies: [],
      createdAtMs: Date.now(),
    };
    setBugReports((prev) => [report, ...prev]);
    farmAudio.playMessagePop();
    showToast(lang === 'en' ? 'Bug report sent to Admin!' : 'ส่งรายงานบั๊กถึงแอดมินแล้ว!', 'gold');
  };

  const handleUpdateBugStatus = (reportId: string, status: BugStatus) => {
    setBugReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, status } : r)));
    showToast(`อัปเดตสถานะเป็น ${status} แล้ว`, 'ok');
  };

  const handleReplyBugReport = (reportId: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setBugReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? {
              ...r,
              replies: [
                ...r.replies,
                {
                  id: `br_${Date.now()}`,
                  author: 'Admin',
                  text: clean,
                  createdAtMs: Date.now(),
                },
              ],
            }
          : r
      )
    );
    farmAudio.playMessagePop();
    showToast('ส่งคำตอบถึงผู้เล่นแล้ว', 'gold');
  };

  const handleClearDebugLogs = () => {
    clearDebugLogs();
    showToast('ล้าง Error Log ทั้งหมดแล้ว', 'ok');
  };

  // Sync body state attribute for accessibility & verification
  useEffect(() => {
    document.body.dataset.state = mode;
  }, [mode]);

  // Initialize Three.js engine once (with graceful WebGL fallback instead of crashing the app)
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    setWebglError(null);
    setWebglContextLost(false);
    let engine: FarmEngine | null = null;
    try {
      engine = new FarmEngine(
        el,
        {
          onStateChange: (snapshot) => setState(snapshot),
          onBadgesUpdate: (nextBadges, nextPopups, nextNpcBubble) => {
            setBadges(nextBadges);
            setPopups(nextPopups);
            setNpcBubble(nextNpcBubble);
          },
          onOpenMachine: (itemId) => {
            setRadialPlot(null);
            setActiveModal({ type: 'machine', itemId });
          },
          onOpenAnimalPen: (itemId) => {
            setRadialPlot(null);
            setActiveModal({ type: 'pen', itemId });
          },
          onOpenOrders: () => {
            setRadialPlot(null);
            setActiveModal({ type: 'orders' });
          },
          onOpenRoadside: () => {
            setRadialPlot(null);
            if (visitingFriendRef.current) {
              setActiveModal({ type: 'friend_stand' });
            } else {
              setActiveModal({ type: 'roadside' });
            }
          },
          onOpenBank: () => {
            setRadialPlot(null);
            setDecorAction(null);
            setPhoneApp('global_bank');
            setPhoneOpen(true);
          },
          onBankAutoDeductEarnings: (grossCoins, source) => {
            const res = autoDeductFromEarnings(activeMailboxUserIdRef.current, grossCoins, source, Date.now());
            if (res.deducted > 0) {
              setBankAccount(res.account);
            }
            return res.deducted;
          },
          onOpenStorage: (tab) => {
            setRadialPlot(null);
            setDecorAction(null);
            setActiveModal({ type: 'storage', initialTab: tab });
          },
          onOpenDecorStorage: () => {
            setRadialPlot(null);
            setDecorAction(null);
            const eng = engineRef.current;
            if (eng) {
              const thumbs = eng.getShopThumbnails();
              setShopThumbs((prev) => (Object.keys(prev).length > 0 ? prev : thumbs));
            }
            setActiveModal({ type: 'decor_storage' });
          },
          onOpenExpandZone: (zoneId) => {
            setRadialPlot(null);
            setDecorAction(null);
            setActiveModal({ type: 'expand_zone', zoneId });
          },
          onOpenSpecialZone: (zoneId) => {
            setRadialPlot(null);
            setDecorAction(null);
            setActiveModal({ type: zoneId });
          },
          onOpenMysteryBox: () => {
            setRadialPlot(null);
            setDecorAction(null);
            setActiveModal({ type: 'mystery_box' });
          },
          onRadialPlot: (prompt) => setRadialPlot(prompt),
          onDecorAction: (prompt) => setDecorAction(prompt),
          onToolModeChange: (nextTool) => {
            setTool(nextTool);
            if (nextTool !== 'place') {
              setPlacingKind(null);
            }
            if (nextTool !== 'interact') {
              setDecorAction(null);
            }
          },
          onToast: showToast,
          onSelectionChange: (id) => setSelectedItemId(id),
          onLevelUp: (info) => setLevelUpInfo(info),
          onPerfUpdate: (telemetry) => setPerfTelemetry(telemetry),
          onCameraModeChange: (camMode) => {
            setCameraViewMode(camMode);
            if (camMode !== 'first_person') {
              setFpTarget(null);
              setFpInventoryOpen(false);
            }
          },
          onFpTargetChange: (target) => setFpTarget(target),
          onToggleFpInventory: () => setFpInventoryOpen((prev) => !prev),
          onContextLost: (lost) => setWebglContextLost(lost),
          onEditModeChange: (next) => setEditModeState(next),
          onOfflineSummary: (elapsedSec) => {
            const mins = Math.floor(elapsedSec / 60);
            showToast(
              mins >= 1
                ? `ยินดีต้อนรับกลับ! ฟาร์มเติบโตระหว่างไม่อยู่ ${mins} นาที`
                : `ยินดีต้อนรับกลับ! ฟาร์มเติบโตระหว่างไม่อยู่ ${Math.round(elapsedSec)} วินาที`,
              'gold'
            );
          },
        },
        initialAutoStart ? 'playing' : 'title'
      );
      engineRef.current = engine;
      engine.setEconomyConfig(
        computeMergedEventConfig(baseEconomyConfigRef.current, Date.now())
      );
      setGraphicsSettings(engine.getGraphicsSettings());
      setPerfTelemetry(engine.getPerformanceTelemetry());
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      recordDebugLog('error', `FarmEngine init failed: ${msg}`, err instanceof Error ? err.stack : undefined, 'FarmEngine.init');
      setWebglError(msg);
      engineRef.current = null;
      return;
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
      window.clearTimeout(toastTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engineRetryKey]);

  // Stream live FPS telemetry while the Graphics modal is open
  useEffect(() => {
    engineRef.current?.setTelemetryStream(activeModal.type === 'graphics');
  }, [activeModal.type]);

  // Persist customizable UI layout profiles & active config in localStorage
  useEffect(() => {
    saveUiLayoutState(uiLayoutState);
  }, [uiLayoutState]);

  // Persist HUD visibility preference across reloads
  useEffect(() => {
    try {
      window.localStorage.setItem(HUD_VISIBILITY_KEY, fullHudVisible ? '1' : '0');
    } catch {
      // ignore storage quota errors
    }
  }, [fullHudVisible]);

  const toggleFullHud = () => {
    setFullHudVisible((prev) => {
      const next = !prev;
      if (next) setDockOpen(true);
      return next;
    });
  };

  const handleUpdateUiLayout = (next: UiLayoutConfig, activeProfileId?: string) => {
    setUiLayoutState((prev) => ({
      ...prev,
      current: cloneLayoutConfig(next),
      activeProfileId: activeProfileId ?? 'custom',
    }));
  };

  const handleSaveUiLayoutProfile = (name: string) => {
    const trimmed = name.trim().slice(0, 40);
    if (!trimmed) return;
    const id = `custom_${Date.now().toString(36)}`;
    const profile: UiLayoutProfile = {
      id,
      name: trimmed,
      builtIn: false,
      updatedAtMs: Date.now(),
      config: cloneLayoutConfig(uiLayoutState.current),
    };
    setUiLayoutState((prev) => ({
      ...prev,
      activeProfileId: id,
      customProfiles: [profile, ...prev.customProfiles].slice(0, 20),
    }));
    showToast(
      lang === 'en' ? `Saved UI layout "${trimmed}"` : `บันทึกโปรไฟล์ UI "${trimmed}" แล้ว`,
      'ok'
    );
  };

  const handleDeleteUiLayoutProfile = (profileId: string) => {
    setUiLayoutState((prev) => {
      const customProfiles = prev.customProfiles.filter((p) => p.id !== profileId);
      const activeProfileId =
        prev.activeProfileId === profileId ? 'preset_default' : prev.activeProfileId;
      return { ...prev, customProfiles, activeProfileId };
    });
    showToast(lang === 'en' ? 'Deleted layout profile' : 'ลบโปรไฟล์ UI แล้ว', 'ok');
  };

  const handleApplyUiLayoutProfile = (profile: UiLayoutProfile) => {
    setUiLayoutState((prev) => ({
      ...prev,
      activeProfileId: profile.id,
      current: cloneLayoutConfig(profile.config),
    }));
    showToast(
      lang === 'en' ? `Applied "${profile.name}"` : `ใช้งานเลเอาต์ "${profile.name}" แล้ว`,
      'gold'
    );
  };

  const handleResetUiLayout = () => {
    setUiLayoutState((prev) => ({
      ...prev,
      activeProfileId: 'preset_default',
      current: createDefaultLayoutConfig(),
    }));
    showToast(lang === 'en' ? 'UI layout reset to default' : 'คืนค่าเลเอาต์ UI เริ่มต้นแล้ว', 'ok');
  };

  const handleEnterUiLayoutEdit = (initialMode: 'panels' | 'buttons' = 'buttons') => {
    setLayoutEditInitialMode(initialMode);
    setLayoutDraft(cloneLayoutConfig(uiLayoutState.current));
    setIsAdminPanelOpen(false);
    setActiveModal({ type: 'none' });
    setLayoutEditMode(true);
  };

  const handleSaveUiLayoutEdit = () => {
    if (layoutDraft) {
      setUiLayoutState((prev) => ({
        ...prev,
        activeProfileId: 'custom',
        current: cloneLayoutConfig(layoutDraft),
      }));
    }
    setLayoutEditMode(false);
    setLayoutDraft(null);
    showToast(lang === 'en' ? 'UI layout saved' : 'บันทึกตำแหน่งเลเอาต์ UI แล้ว', 'ok');
  };

  const handleCancelUiLayoutEdit = () => {
    setLayoutEditMode(false);
    setLayoutDraft(null);
  };

  // Sync authoritative server clock & weather (initial + every 60s), tick UI every 1s
  useEffect(() => {
    let active = true;
    const syncTime = async () => {
      const res = await fetchServerTime();
      if (active && res.ok) {
        serverOffsetRef.current = res.data.serverNowMs - Date.now();
        setClock(res.data);
        engineRef.current?.syncServerClock(res.data);
      }
    };
    syncTime();
    const resyncId = window.setInterval(syncTime, 60_000);
    const tickId = window.setInterval(() => {
      setClock(computeWorldClock(Date.now() + serverOffsetRef.current));
    }, 1000);
    return () => {
      active = false;
      window.clearInterval(resyncId);
      window.clearInterval(tickId);
    };
  }, []);

  // Fetch global economy config from server on mount
  useEffect(() => {
    let active = true;
    fetchEconomyConfig().then((res) => {
      if (active && res.ok && res.data.config) {
        applyBaseAndEventConfig(res.data.config);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Track pointer/drag position so cards dragged out of Shop immediately drive the 3D ghost preview
  useEffect(() => {
    if (tool !== 'place' || !placingKind) return;
    const onMove = (e: PointerEvent | DragEvent) => {
      if (typeof e.clientX === 'number' && typeof e.clientY === 'number') {
        engineRef.current?.updateGhostFromClientPos(e.clientX, e.clientY);
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('dragover', onMove);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('dragover', onMove);
    };
  }, [tool, placingKind]);

  // Load public multiplayer status (online count + active server announcement) even before login
  useEffect(() => {
    let alive = true;
    const loadPublic = async () => {
      const res = await fetchMultiplayerPublicStatus();
      if (!alive || !res.ok) return;
      setOnlineCount(res.data.onlineCount);
      setAnnouncement(res.data.announcement);
    };
    loadPublic();
    const timer = window.setInterval(loadPublic, 30_000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);

  // Connect real-time WebSocket multiplayer when authenticated
  useEffect(() => {
    if (!authUser) {
      setPendingFriendCount(0);
      if (!isAdminSessionValid(loadAdminSessionMeta())) {
        setAdminUnlocked(false);
      }
      mpClientRef.current?.disconnect();
      mpClientRef.current = null;
      setMpConnected(false);
      setOnlinePlayers([]);
      return;
    }

    let alive = true;
    fetchFriendsOverview().then((res) => {
      if (alive && res.ok) setPendingFriendCount(res.data.incoming.length);
    });

    const client = new MultiplayerClient({
      onConnectionChange: (connected) => {
        if (alive) setMpConnected(connected);
      },
      onInit: (payload) => {
        if (!alive) return;
        setOnlineCount(payload.onlineCount);
        setOnlinePlayers(
          payload.players.map((p: OnlinePlayer) => ({ ...p, likesCount: 0, ordersCompleted: 0, zonesUnlocked: 1 }))
        );
        setChatMessages(payload.chat);
        setMarketListings(
          payload.market.map((m) => ({ ...m, itemCategory: 'product' as const, itemId: m.productId }))
        );
        setAnnouncement(payload.announcement);
        if (payload.pendingCoins > 0) {
          setAuthUser((prev) => (prev ? { ...prev, pendingCoins: payload.pendingCoins } : prev));
        }
        if (typeof payload.selfPhoneNumber === 'string' && payload.selfPhoneNumber) {
          setSelfPhoneNumber(payload.selfPhoneNumber);
        }
        if (payload.dmUnreadByPeer) {
          setServerDmUnreadByPeer(payload.dmUnreadByPeer);
        }
        if (payload.dmLastByPeer) {
          setServerDmLastByPeer(payload.dmLastByPeer);
        }
        if (payload.activeCall) {
          const ac = payload.activeCall;
          const myUid = payload.selfUserId || activeMailboxUserIdRef.current;
          const amCaller = ac.callerId === myUid;
          activeCallIdRef.current = ac.callId;
          isCallCallerRef.current = amCaller;
          callDirectionRef.current = amCaller ? 'outgoing' : 'incoming';
          setCallContact({
            id: amCaller ? ac.calleeId : ac.callerId,
            name: amCaller ? ac.calleeName : ac.callerName,
            avatar: amCaller ? '🧑‍🌾' : ac.callerAvatar,
            role: amCaller ? 'ผู้เล่นออนไลน์' : 'สายเรียกเข้า',
            kind: 'friend',
            online: true,
            frameColor: '#22c55e',
            phoneNumber: amCaller ? ac.calleePhone : ac.callerPhone,
          });
          setPeerHeld(Boolean(ac.heldByUserId && ac.heldByUserId !== myUid));
          if (ac.status === 'ringing') {
            callAccumulatedSecRef.current = 0;
            callActiveSinceMsRef.current = 0;
            setCallPhase(amCaller ? 'outgoing' : 'incoming');
          } else {
            const elapsed = ac.acceptedAtMs ? Math.max(0, Math.floor((Date.now() - ac.acceptedAtMs) / 1000)) : 0;
            callAccumulatedSecRef.current = elapsed;
            callActiveSinceMsRef.current = ac.heldByUserId ? 0 : Date.now();
            setCallDurationSec(elapsed);
            setCallPhase(ac.heldByUserId ? 'held' : 'active');
          }
        }
        if (typeof payload.unreadMailboxCount === 'number') {
          serverUnreadMailboxRef.current = payload.unreadMailboxCount;
          setUnreadMailboxCount(
            getLocalUnreadMailboxCount(activeMailboxUserIdRef.current) + payload.unreadMailboxCount
          );
        }
      },
      onPresence: (players, count) => {
        if (!alive) return;
        setOnlinePlayers(
          players.map((p: OnlinePlayer) => ({ ...p, likesCount: 0, ordersCompleted: 0, zonesUnlocked: 1 }))
        );
        setOnlineCount(count);
      },
      onChatMessage: (message) => {
        if (!alive) return;
        setChatMessages((prev) => [...prev.slice(-99), message]);
      },
      onChatDeleted: (msgId) => {
        if (!alive) return;
        setChatMessages((prev) => prev.filter((m) => m.id !== msgId));
      },
      onChatError: (error) => {
        if (alive) showToast(error, 'warn');
      },
      onMarketUpdated: (market) => {
        if (alive) {
          setMarketListings(
            market.map((m) => ({ ...m, itemCategory: 'product' as const, itemId: m.productId }))
          );
        }
      },
      onAnnouncement: (ann) => {
        if (!alive) return;
        setAnnouncement(ann);
        if (ann?.message) {
          setDismissedAnnId(null);
          showToast(`ประกาศ: ${ann.message}`, ann.tone === 'warn' ? 'warn' : 'gold');
        }
      },
      onNotification: (payload) => {
        if (!alive) return;
        showToast(payload.text, payload.tone);
        if (typeof payload.pendingCoins === 'number') {
          setAuthUser((prev) => (prev ? { ...prev, pendingCoins: payload.pendingCoins! } : prev));
        }
        if (payload.grantDiamonds || payload.grantLevel) {
          engineRef.current?.applyAdminGrant(payload.grantDiamonds || 0, payload.grantLevel ?? null);
        }
        if (payload.syncState) {
          engineRef.current?.applyAdminStateSync(payload.syncState);
        }
        if (payload.fullState) {
          engineRef.current?.applyCloudState(payload.fullState);
        }
        if (payload.refreshFriends) {
          fetchFriendsOverview().then((res) => {
            if (alive && res.ok) setPendingFriendCount(res.data.incoming.length);
          });
        }
        if (typeof payload.unreadMailboxCount === 'number') {
          serverUnreadMailboxRef.current = payload.unreadMailboxCount;
          setUnreadMailboxCount(
            getLocalUnreadMailboxCount(activeMailboxUserId) + payload.unreadMailboxCount
          );
        }
      },
      onEconomyConfig: (cfg) => {
        if (!alive) return;
        applyBaseAndEventConfig(cfg);
      },
      onDmHistory: ({ peerId, messages }) => {
        if (!alive) return;
        setServerDmMessages((prev) => ({ ...prev, [peerId]: messages }));
        if (messages.length > 0) {
          setServerDmLastByPeer((prev) => ({ ...prev, [peerId]: messages[messages.length - 1] }));
        }
      },
      onDmMessage: (message) => {
        if (!alive) return;
        const myIdNow = activeMailboxUserIdRef.current;
        const peerId = message.senderId === myIdNow ? message.receiverId : message.senderId;
        setServerDmMessages((prev) => {
          const existing = prev[peerId] || [];
          const withoutOptimistic = existing.filter(
            (m) => m.id !== message.id && (!message.clientMsgId || m.clientMsgId !== message.clientMsgId)
          );
          return { ...prev, [peerId]: [...withoutOptimistic, message] };
        });
        setServerDmLastByPeer((prev) => ({ ...prev, [peerId]: message }));
        if (message.senderId !== myIdNow) {
          farmAudio.playMessagePop();
          const viewingThisThread =
            phoneOpenRef.current &&
            phoneAppRef.current === 'messenger' &&
            activeChatContactIdRef.current === peerId;
          if (viewingThisThread) {
            mpClientRef.current?.markDmRead(peerId);
          } else {
            setServerDmUnreadByPeer((prev) => ({ ...prev, [peerId]: (prev[peerId] || 0) + 1 }));
          }
        }
      },
      onDmRead: ({ peerId }) => {
        if (!alive) return;
        setServerDmMessages((prev) => {
          const list = prev[peerId];
          if (!list) return prev;
          return {
            ...prev,
            [peerId]: list.map((m) => ({ ...m, isRead: true, status: 'read' as const })),
          };
        });
      },
      onDmTyping: ({ fromUserId, isTyping }) => {
        if (!alive) return;
        setTypingByPeer((prev) => ({ ...prev, [fromUserId]: isTyping }));
        const prevT = typingClearTimersRef.current[fromUserId];
        if (prevT) window.clearTimeout(prevT);
        if (isTyping) {
          typingClearTimersRef.current[fromUserId] = window.setTimeout(() => {
            setTypingByPeer((prev) => ({ ...prev, [fromUserId]: false }));
          }, 3000);
        }
      },
      onDmError: (err) => {
        if (alive) showToast(err, 'warn');
      },
      onCallRinging: ({ callId, peerId, peerName, peerPhone, peerAvatar }) => {
        if (!alive) return;
        activeCallIdRef.current = callId;
        isCallCallerRef.current = true;
        callDirectionRef.current = 'outgoing';
        setCallContact({
          id: peerId,
          name: peerName,
          avatar: peerAvatar || '🧑‍🌾',
          role: langRef.current === 'en' ? 'Online Player' : 'ผู้เล่นออนไลน์',
          kind: 'friend',
          online: true,
          frameColor: '#22c55e',
          phoneNumber: peerPhone,
        });
        setCallPhase('outgoing');
      },
      onCallIncoming: ({ callId, callerId, callerName, callerPhone, callerAvatar }) => {
        if (!alive) return;
        activeCallIdRef.current = callId;
        isCallCallerRef.current = false;
        callDirectionRef.current = 'incoming';
        callAccumulatedSecRef.current = 0;
        callActiveSinceMsRef.current = 0;
        setCallContact({
          id: callerId,
          name: callerName,
          avatar: callerAvatar || '🧑‍🌾',
          role: langRef.current === 'en' ? 'Incoming call' : 'สายเรียกเข้า',
          kind: 'friend',
          online: true,
          frameColor: '#22c55e',
          phoneNumber: callerPhone,
        });
        setCallPhase('incoming');
        setCallDurationSec(0);
        setPeerHeld(false);
        showToast(
          langRef.current === 'en' ? `Incoming call from ${callerName}` : `มีสายเรียกเข้าจาก ${callerName}`,
          'gold'
        );
      },
      onCallAccepted: ({ callId }) => {
        if (!alive || activeCallIdRef.current !== callId) return;
        callAccumulatedSecRef.current = 0;
        callActiveSinceMsRef.current = Date.now();
        setCallPhase('active');
        setCallDurationSec(0);
        setPeerHeld(false);
        // Caller initiates WebRTC offer once call is accepted
        if (isCallCallerRef.current) {
          const peerId = callContactRef.current?.id || '';
          void getVoiceManager().startAsCaller(callId, peerId, getVoiceSender());
        }
      },
      onCallHold: ({ callId, held, heldByUserId }) => {
        if (!alive || activeCallIdRef.current !== callId) return;
        const myIdNow = activeMailboxUserIdRef.current;
        if (held) {
          if (callActiveSinceMsRef.current > 0) {
            callAccumulatedSecRef.current += Math.max(
              0,
              Math.floor((Date.now() - callActiveSinceMsRef.current) / 1000)
            );
            callActiveSinceMsRef.current = 0;
          }
          setCallDurationSec(callAccumulatedSecRef.current);
        } else {
          callActiveSinceMsRef.current = Date.now();
        }
        setCallPhase(held ? 'held' : 'active');
        setPeerHeld(Boolean(held && heldByUserId && heldByUserId !== myIdNow));
        voiceManagerRef.current?.setHeld(held);
      },
      onCallEnded: ({ callId, reason, durationSec }) => {
        if (!alive) return;
        if (activeCallIdRef.current !== callId) return;
        const contact = callContactRef.current;
        const outcome: CallLogEntry['outcome'] =
          reason === 'missed'
            ? 'missed'
            : reason === 'declined'
              ? 'declined'
              : reason === 'busy'
                ? 'unavailable'
                : 'answered';
        recordCallOutcome(contact, callDirectionRef.current, outcome, durationSec);
        farmAudio.playCallEnd();
        resetLocalCallState();
        if (reason === 'missed') {
          showToast(langRef.current === 'en' ? 'Call unanswered' : 'ไม่มีผู้รับสาย', 'warn');
        } else if (reason === 'declined') {
          showToast(langRef.current === 'en' ? 'Call declined' : 'สายถูกปฏิเสธ', 'warn');
        } else if (reason === 'disconnected') {
          showToast(langRef.current === 'en' ? 'Peer disconnected' : 'คู่สายหลุดการเชื่อมต่อ', 'warn');
        }
      },
      onCallUnavailable: ({ reason, message, targetId, targetName, targetPhone }) => {
        if (!alive) return;
        if (reason === 'ai_local') {
          const lung =
            chatContactsRef.current.find((c) => c.id === NPC_LUNG_ID) ||
            buildLungContact(langRef.current === 'en' ? 'en' : 'th');
          handleStartCallRef.current(lung);
          return;
        }
        if (targetId && targetName) {
          recordCallOutcome(
            {
              id: targetId,
              name: targetName,
              avatar: '🧑‍🌾',
              role: '',
              kind: 'friend',
              online: false,
              frameColor: '#94a3b8',
              phoneNumber: targetPhone || LUNG_PHONE_NUMBER,
            },
            'outgoing',
            'unavailable',
            0
          );
        }
        resetLocalCallState();
        showToast(message, 'warn');
      },
      onRtcOffer: ({ callId, fromUserId, sdp }) => {
        if (!alive || activeCallIdRef.current !== callId) return;
        void getVoiceManager().handleOffer(callId, fromUserId, sdp, getVoiceSender());
      },
      onRtcAnswer: ({ callId, sdp }) => {
        if (!alive || activeCallIdRef.current !== callId) return;
        void voiceManagerRef.current?.handleAnswer(callId, sdp);
      },
      onRtcIce: ({ callId, candidate }) => {
        if (!alive || activeCallIdRef.current !== callId) return;
        void voiceManagerRef.current?.handleIce(callId, candidate);
      },
      onKicked: (reason, ban) => {
        if (!alive) return;
        resetLocalCallState();
        setPhoneOpen(false);
        setSessionToken(null);
        const keepAdmin = isAdminSessionValid(loadAdminSessionMeta());
        if (!keepAdmin) {
          setAdminToken(null);
          setAdminUnlocked(false);
          setIsAdminPanelOpen(false);
          clearAdminPanelState();
          setActiveModal({ type: 'none' });
        } else {
          setActiveModal((prev) => (prev.type === 'admin' ? prev : { type: 'none' }));
        }
        setAuthUser(null);
        clearPersistedAuthSession();
        if (ban && isBanActive(ban.isBanned, ban.banExpiresAt)) {
          setSuspendedBan(ban);
        }
        showToast(reason || 'ถูกตัดการเชื่อมต่อจากระบบ', 'warn');
      },
    });
    mpClientRef.current = client;
    client.connect();

    return () => {
      alive = false;
      client.disconnect();
      if (mpClientRef.current === client) {
        mpClientRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser?.id]);

  // Auth readiness gate + automatic remembered session restore + public store hydration
  useEffect(() => {
    void hydrateAllSharedStoresFromNeon(null).catch(() => {});
    const unsub = subscribeFirebaseAuth(async (fbUser) => {
      setFirebaseReady(true);
      if (!fbUser) {
        setFirebaseProfile(null);
        setFirebaseLive(false);
        setPendingPayouts([]);
        setTrades([]);
        setFriendLinks([]);
        setBlockedUsers([]);
        setPendingFriendCount(0);
        return;
      }
      try {
        const snap = engineRef.current?.getStateSnapshot() || state;
        const currentAuth = authUserRef.current;
        const profile = await ensureFirebaseUserProfile(fbUser, snap, {
          username: currentAuth?.username,
          displayName: currentAuth?.displayName,
          farmName: currentAuth?.farmName,
        });
        const keepAdminRole = isAdminSessionValid(loadAdminSessionMeta());
        const resolvedProfile = keepAdminRole
          ? { ...profile, role: 'admin' as const, isAdmin: true }
          : profile;
        setFirebaseProfile(resolvedProfile);
        setGuestMode(false);
        void hydrateAllSharedStoresFromNeon(resolvedProfile.uid).catch(() => {});
        // Automatically load latest cloud save on session restore (once per UID)
        if (firebaseAutoLoadedUidRef.current !== resolvedProfile.uid) {
          firebaseAutoLoadedUidRef.current = resolvedProfile.uid;
          const cloudState = await loadFarmFromFirebase(resolvedProfile.uid).catch(() => null);
          if (cloudState && !visitingFriendRef.current) {
            const localNow = engineRef.current?.getStateSnapshot() || snap;
            const localTs = Number(localNow.savedAtMs || 0);
            const cloudTs = Number(cloudState.savedAtMs || 0);
            const localIsStarter =
              (localNow.level || 1) <= 1 &&
              (localNow.exp || 0) <= 0 &&
              (localNow.stats?.ordersCompleted || 0) <= 0 &&
              (localNow.stats?.harvests || 0) <= 0;
            const cloudHasProgress =
              (cloudState.level || 1) > 1 ||
              (cloudState.exp || 0) > 0 ||
              (cloudState.stats?.ordersCompleted || 0) > 0 ||
              (cloudState.stats?.harvests || 0) > 0;
            if (cloudTs > localTs + 2000 || (localIsStarter && cloudHasProgress)) {
              const merged = { ...localNow, ...cloudState };
              engineRef.current?.applyCloudState(merged);
              const applied = engineRef.current?.getStateSnapshot() || merged;
              lastFirebaseFingerprintRef.current = buildCloudFingerprint(applied);
            } else {
              // Local save is newer: flush it up automatically
              lastFirebaseSaveRef.current = Date.now();
              saveFarmToFirebase(resolvedProfile, localNow)
                .then(() => {
                  lastFirebaseFingerprintRef.current = buildCloudFingerprint(localNow);
                })
                .catch(() => {});
            }
          }
        }
      } catch (err) {
        recordDebugLog(
          'error',
          `Firebase auth/sync failed: ${err instanceof Error ? err.message : String(err)}`,
          err instanceof Error ? err.stack : undefined,
          'FirebaseAuth'
        );
      }
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Restore persisted single login session from localStorage without forcing re-login
  useEffect(() => {
    const persisted = loadPersistedAuthSession();
    if (!persisted) return;
    if (persisted.sessionToken) {
      setSessionToken(persisted.sessionToken);
    }
    const keepAdmin = isAdminSessionValid(loadAdminSessionMeta());
    const restoredUser =
      keepAdmin && persisted.currentUser.role !== 'admin'
        ? { ...persisted.currentUser, role: 'admin' as const }
        : persisted.currentUser;
    setAuthUser((prev) => prev || restoredUser);
    setGuestMode(true);
    if (!persisted.sessionToken) return;
    let alive = true;
    fetchMe()
      .then(async (res) => {
        if (!alive) return;
        if (!res.ok) {
          const meta = res.meta as { code?: string; ban?: BanInfo } | undefined;
          if (res.status === 403 && meta?.code === 'ACCOUNT_SUSPENDED' && meta?.ban) {
            resetLocalCallState();
            setPhoneOpen(false);
            setSessionToken(null);
            clearPersistedAuthSession();
            setAuthUser(null);
            if (isBanActive(meta.ban.isBanned, meta.ban.banExpiresAt)) {
              setSuspendedBan(meta.ban);
            }
          } else if (res.status === 401 && meta?.code === 'ACCOUNT_DELETED') {
            resetLocalCallState();
            setPhoneOpen(false);
            setSessionToken(null);
            clearPersistedAuthSession();
            setAuthUser(null);
            setAdminUnlocked(false);
            setIsAdminPanelOpen(false);
            showToast(
              lang === 'en'
                ? 'This account has been deleted from the database.'
                : 'บัญชีนี้ถูกลบออกจากฐานข้อมูลแล้ว',
              'warn'
            );
          }
          return;
        }
        const freshKeepAdmin = isAdminSessionValid(loadAdminSessionMeta());
        const isFreshDbAdmin = Boolean(res.data.user.isAdmin || res.data.user.role === 'admin');
        const nextUser =
          freshKeepAdmin && !isFreshDbAdmin
            ? { ...res.data.user, role: 'admin' as const, isAdmin: true }
            : { ...res.data.user, isAdmin: isFreshDbAdmin };
        setAuthUser(nextUser);
        if (isFreshDbAdmin || res.data.adminToken) {
          setAdminUnlocked(true);
        } else if (!freshKeepAdmin) {
          setAdminUnlocked(false);
        }
        savePersistedAuthSession(nextUser, getSessionToken() || persisted.sessionToken);
        // Automatically sync farm state from server on session restore (once per user)
        if (cloudAutoLoadedUserRef.current !== nextUser.id) {
          cloudAutoLoadedUserRef.current = nextUser.id;
          const loadedRes = await loadFarmFromCloud().catch(() => null);
          if (!alive || visitingFriendRef.current) return;
          const localNow = engineRef.current?.getStateSnapshot();
          if (localNow && loadedRes?.ok && loadedRes.data.state) {
            const cloudState = loadedRes.data.state;
            const localTs = Number(localNow.savedAtMs || 0);
            const cloudTs = Number(cloudState.savedAtMs || loadedRes.data.updatedAtMs || 0);
            const localIsStarter =
              (localNow.level || 1) <= 1 &&
              (localNow.exp || 0) <= 0 &&
              (localNow.stats?.ordersCompleted || 0) <= 0 &&
              (localNow.stats?.harvests || 0) <= 0;
            const cloudHasProgress =
              (cloudState.level || 1) > 1 ||
              (cloudState.exp || 0) > 0 ||
              (cloudState.stats?.ordersCompleted || 0) > 0 ||
              (cloudState.stats?.harvests || 0) > 0;
            if (cloudTs > localTs + 2000 || (localIsStarter && cloudHasProgress)) {
              engineRef.current?.applyCloudState(cloudState);
              const applied = engineRef.current?.getStateSnapshot() || cloudState;
              lastCloudFingerprintRef.current = buildCloudFingerprint(applied);
            } else {
              lastCloudSaveRef.current = Date.now();
              saveFarmToCloud(localNow)
                .then(() => {
                  lastCloudFingerprintRef.current = buildCloudFingerprint(localNow);
                })
                .catch(() => {});
            }
          }
        }
      })
      .catch(() => {
        // Never wipe persisted session on network errors or server restarts
      });
    return () => {
      alive = false;
    };
  }, []);

  // Keep active player registered in localStorage directory so Admin can select any player
  useEffect(() => {
    upsertRegisteredPlayer({
      id: activeMailboxUserId,
      username:
        effectiveAuthUser?.username ||
        effectiveFirebaseProfile?.username ||
        (adminSession.adminEmail ? adminSession.adminEmail.split('@')[0] : 'local_player'),
      displayName:
        effectiveAuthUser?.displayName ||
        effectiveFirebaseProfile?.displayName ||
        adminSession.adminEmail ||
        'ชาวสวน',
      farmName: effectiveAuthUser?.farmName || effectiveFirebaseProfile?.farmName || 'ฟาร์มสุขใจ',
      level: Math.max(
        1,
        state.level || effectiveAuthUser?.level || effectiveFirebaseProfile?.level || 1
      ),
      role: isAdminAuthenticated ? 'admin' : 'player',
      friendCode: effectiveAuthUser?.friendCode || effectiveFirebaseProfile?.friendCode,
      lastSeenMs: Date.now(),
      source: 'active',
    });
  }, [
    activeMailboxUserId,
    adminSession.adminEmail,
    effectiveAuthUser?.displayName,
    effectiveAuthUser?.farmName,
    effectiveAuthUser?.friendCode,
    effectiveAuthUser?.level,
    effectiveAuthUser?.username,
    effectiveFirebaseProfile?.displayName,
    effectiveFirebaseProfile?.farmName,
    effectiveFirebaseProfile?.friendCode,
    effectiveFirebaseProfile?.level,
    effectiveFirebaseProfile?.username,
    isAdminAuthenticated,
    state.level,
  ]);

  // Real-time mailbox unread count (merges personal local gifts + globalAdminMails + server count)
  const prevLocalUnreadRef = useRef<number | null>(null);
  useEffect(() => {
    const syncUnread = (notifyNew: boolean) => {
      const localUnread = getLocalUnreadMailboxCount(activeMailboxUserId);
      setUnreadMailboxCount(localUnread + serverUnreadMailboxRef.current);
      if (
        notifyNew &&
        prevLocalUnreadRef.current !== null &&
        localUnread > prevLocalUnreadRef.current
      ) {
        showToast('มีของขวัญใหม่ส่งมาในกล่องข้อความ!', 'gold');
      }
      prevLocalUnreadRef.current = localUnread;
    };
    syncUnread(false);
    const onMailboxUpdated = () => syncUnread(true);
    const onStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key === GLOBAL_ADMIN_MAILS_STORAGE_KEY ||
        e.key === playerMailboxKey(activeMailboxUserId) ||
        e.key === claimedMailIdsKey(activeMailboxUserId)
      ) {
        syncUnread(true);
      }
    };
    window.addEventListener(MAILBOX_UPDATED_EVENT, onMailboxUpdated);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(MAILBOX_UPDATED_EVENT, onMailboxUpdated);
      window.removeEventListener('storage', onStorage);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMailboxUserId]);

  // Attach real-time Firestore listeners strictly when auth is ready & connected
  useEffect(() => {
    if (!firebaseReady || !firebaseProfile) {
      setFirebaseLive(false);
      return;
    }
    setFirebaseLive(true);

    const currentSnap = engineRef.current?.getStateSnapshot() || state;
    upsertFirebasePresence(
      firebaseProfile,
      currentSnap.level,
      visitingFriend ? `farm:${visitingFriend.userId}` : 'lobby',
      {
        likesCount: firebaseProfile.likesCount,
        ordersCompleted: currentSnap.stats?.ordersCompleted || 0,
        zonesUnlocked: (currentSnap.unlockedZones || ['starter']).length,
      }
    ).catch(() => {});

    const unsubPresence = subscribeFirebasePresence((players) => {
      setOnlinePlayers(players);
      setOnlineCount(players.length);
    });
    const unsubChat = subscribeFirebaseChat((messages) => {
      setChatMessages(messages);
    });
    const unsubMarket = subscribeFirebaseMarket((listings) => {
      setMarketListings(listings);
    });
    const unsubPayouts = subscribeFirebaseMarketPayouts(firebaseProfile.uid, (payouts) => {
      setPendingPayouts(payouts);
    });
    const unsubTrades = subscribeFirebaseTrades(firebaseProfile.uid, (list) => {
      setTrades(list);
      // When another player commits a completed trade, sync our updated cloud economy
      for (const tr of list) {
        if (tr.status === 'completed' && !syncedCompletedTradesRef.current.has(tr.id)) {
          syncedCompletedTradesRef.current.add(tr.id);
          // Skip initial historical load older than 1 minute
          if (Date.now() - tr.updatedAtMs < 60_000) {
            loadFarmFromFirebase(firebaseProfile.uid)
              .then((loaded) => {
                if (loaded) {
                  engineRef.current?.applyCloudEconomySync({
                    coins: loaded.coins,
                    inventory: loaded.inventory,
                    materials: loaded.materials,
                    storedDecor: loaded.storedDecor,
                  });
                }
              })
              .catch(() => {});
          }
        }
      }
    });
    const unsubFriends = subscribeFirebaseFriends(firebaseProfile.uid, (links) => {
      setFriendLinks(links);
    });
    const unsubBlocked = subscribeFirebaseBlocked(firebaseProfile.uid, (list) => {
      setBlockedUsers(list);
    });
    const unsubAnn = subscribeFirebaseAnnouncement((ann) => {
      setAnnouncement(ann);
    });

    const onBeforeUnload = () => {
      void removeFirebasePresence(firebaseProfile.uid).catch(() => {});
    };
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      unsubPresence();
      unsubChat();
      unsubMarket();
      unsubPayouts();
      unsubTrades();
      unsubFriends();
      unsubBlocked();
      unsubAnn();
      void removeFirebasePresence(firebaseProfile.uid).catch(() => {});
      setFirebaseLive(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseReady, firebaseProfile?.uid]);

  // Keep live pending friend request badge synced from Firestore (excluding blocked users)
  useEffect(() => {
    if (!firebaseProfile) return;
    const blockedSet = new Set(blockedUsers.map((b) => b.uid));
    const count = friendLinks.filter(
      (l) => l.status === 'pending' && l.toUid === firebaseProfile.uid && !blockedSet.has(l.fromUid)
    ).length;
    setPendingFriendCount(count);
  }, [firebaseProfile, friendLinks, blockedUsers]);

  function buildCloudFingerprint(s: SaveState): string {
    const sumMap = (m: Record<string, number | undefined> | undefined) =>
      m
        ? Object.entries(m)
            .filter(([, v]) => (v || 0) > 0)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, v]) => `${k}:${v}`)
            .join(',')
        : '';
    const itemsSig = (s.items || [])
      .map(
        (it) =>
          `${it.id}:${it.kind}:${it.x}:${it.z}:${it.rotation}:${it.plot?.cropId || ''}:${it.orchard?.harvestCount ?? ''}:${it.queue?.length || 0}`
      )
      .join('|');
    const roadsideSig = (s.roadside || [])
      .map((r) => `${r.productId || ''}:${r.qty || 0}:${r.price || 0}:${r.sold ? 1 : 0}`)
      .join('|');
    return [
      s.level,
      s.exp,
      s.coins,
      s.diamonds,
      s.siloCapacity,
      s.barnCapacity,
      (s.unlockedZones || []).join(','),
      sumMap(s.inventory as Record<string, number | undefined>),
      sumMap(s.materials as Record<string, number | undefined>),
      sumMap(s.storedDecor as Record<string, number | undefined>),
      s.stats?.ordersCompleted || 0,
      s.stats?.harvests || 0,
      (s.dailyQuestClaimed || []).length,
      (s.achievementsClaimed || []).length,
      s.petDogExpDayKey || '',
      s.petDogExpCount || 0,
      itemsSig,
      roadsideSig,
    ].join('#');
  }

  const cloudSyncFingerprint = React.useMemo(
    () => buildCloudFingerprint(state),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      state.level,
      state.exp,
      state.coins,
      state.diamonds,
      state.siloCapacity,
      state.barnCapacity,
      state.unlockedZones,
      state.inventory,
      state.materials,
      state.storedDecor,
      state.items,
      state.roadside,
      state.stats?.ordersCompleted,
      state.stats?.harvests,
      state.dailyQuestClaimed,
      state.achievementsClaimed,
      state.petDogExpDayKey,
      state.petDogExpCount,
    ]
  );

  // Automatic trailing-debounced server cloud save (never drops changes, skips no-op writes)
  useEffect(() => {
    if (visitingFriend || npcAdminEditActive || !authUser) return;
    if (cloudSyncFingerprint === lastCloudFingerprintRef.current) return;
    if (cloudFlushTimerRef.current) {
      window.clearTimeout(cloudFlushTimerRef.current);
      cloudFlushTimerRef.current = 0;
    }
    const elapsed = Date.now() - lastCloudSaveRef.current;
    const waitMs = elapsed >= 15_000 ? 2500 : Math.max(2500, 15_000 - elapsed);
    cloudFlushTimerRef.current = window.setTimeout(() => {
      cloudFlushTimerRef.current = 0;
      const snap = engineRef.current?.getStateSnapshot();
      if (!snap || visitingFriendRef.current || npcAdminEditActiveRef.current) return;
      const fp = buildCloudFingerprint(snap);
      if (fp === lastCloudFingerprintRef.current) return;
      lastCloudSaveRef.current = Date.now();
      saveFarmToCloud(snap)
        .then((res) => {
          if (res.ok) lastCloudFingerprintRef.current = fp;
        })
        .catch(() => {});
    }, waitMs);
    return () => {
      if (cloudFlushTimerRef.current) {
        window.clearTimeout(cloudFlushTimerRef.current);
        cloudFlushTimerRef.current = 0;
      }
    };
  }, [cloudSyncFingerprint, authUser, visitingFriend, npcAdminEditActive]);

  // Automatic trailing-debounced Firebase Firestore sync (>= 20s min gap, never drops changes)
  useEffect(() => {
    if (visitingFriend || npcAdminEditActive || !firebaseProfile) return;
    if (cloudSyncFingerprint === lastFirebaseFingerprintRef.current) return;
    if (firebaseFlushTimerRef.current) {
      window.clearTimeout(firebaseFlushTimerRef.current);
      firebaseFlushTimerRef.current = 0;
    }
    const elapsed = Date.now() - lastFirebaseSaveRef.current;
    const waitMs = elapsed >= 20_000 ? 3500 : Math.max(3500, 20_000 - elapsed);
    firebaseFlushTimerRef.current = window.setTimeout(() => {
      firebaseFlushTimerRef.current = 0;
      const snap = engineRef.current?.getStateSnapshot();
      if (!snap || visitingFriendRef.current || npcAdminEditActiveRef.current) return;
      const fp = buildCloudFingerprint(snap);
      if (fp === lastFirebaseFingerprintRef.current) return;
      lastFirebaseSaveRef.current = Date.now();
      saveFarmToFirebase(firebaseProfile, snap)
        .then(() => {
          lastFirebaseFingerprintRef.current = fp;
        })
        .catch(() => {});
      upsertFirebasePresence(firebaseProfile, snap.level, 'lobby', {
        likesCount: firebaseProfile.likesCount,
        ordersCompleted: snap.stats?.ordersCompleted || 0,
        zonesUnlocked: (snap.unlockedZones || ['starter']).length,
      }).catch(() => {});
    }, waitMs);
    return () => {
      if (firebaseFlushTimerRef.current) {
        window.clearTimeout(firebaseFlushTimerRef.current);
        firebaseFlushTimerRef.current = 0;
      }
    };
  }, [cloudSyncFingerprint, firebaseProfile, visitingFriend, npcAdminEditActive]);

  // Flush dirty cloud saves automatically when tab hides, closes, or reconnects online
  useEffect(() => {
    const flushNow = () => {
      if (visitingFriendRef.current || npcAdminEditActiveRef.current) return;
      const snap = engineRef.current?.getStateSnapshot();
      if (!snap) return;
      const fp = buildCloudFingerprint(snap);
      if (authUserRef.current && fp !== lastCloudFingerprintRef.current) {
        lastCloudSaveRef.current = Date.now();
        saveFarmToCloud(snap)
          .then((res) => {
            if (res.ok) lastCloudFingerprintRef.current = fp;
          })
          .catch(() => {});
      }
      if (firebaseProfileRef.current && fp !== lastFirebaseFingerprintRef.current) {
        lastFirebaseSaveRef.current = Date.now();
        saveFarmToFirebase(firebaseProfileRef.current, snap)
          .then(() => {
            lastFirebaseFingerprintRef.current = fp;
          })
          .catch(() => {});
      }
    };
    const onVisibility = () => {
      if (document.hidden) flushNow();
    };
    const onPageHide = () => flushNow();
    const onOnline = () => flushNow();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const handleFirebaseAuthenticated = (
    profile: FirebaseProfile,
    cloudState: Partial<SaveState> | null,
    isNewAccount: boolean
  ) => {
    const keepAdminRole = isAdminSessionValid(loadAdminSessionMeta());
    const resolved = keepAdminRole ? { ...profile, role: 'admin' as const, isAdmin: true } : profile;
    firebaseAutoLoadedUidRef.current = resolved.uid;
    setFirebaseProfile(resolved);
    setGuestMode(false);
    if (!isNewAccount && cloudState) {
      const current = engineRef.current?.getStateSnapshot() || state;
      engineRef.current?.applyCloudState({ ...current, ...cloudState });
      const applied = engineRef.current?.getStateSnapshot();
      if (applied) lastFirebaseFingerprintRef.current = buildCloudFingerprint(applied);
    }
    if (activeModal.type === 'account') {
      setActiveModal({ type: 'none' });
    }
  };

  const handleClaimMarketPayout = async (listingId: string) => {
    if (!firebaseProfile) return;
    setFirebaseBusy(true);
    try {
      const res = await claimFirebaseMarketPayout(firebaseProfile.uid, listingId);
      if (res.ok) {
        engineRef.current?.applyCloudEconomySync({ coins: res.nextCoins });
        showToast(`รับรายได้จากตลาดโลก +${res.amount.toLocaleString()} เหรียญแล้ว!`, 'gold');
      } else {
        showToast(res.error, 'warn');
      }
    } finally {
      setFirebaseBusy(false);
    }
  };

  const handleFirebaseDisconnect = async () => {
    setFirebaseBusy(true);
    try {
      await signOutFirebase();
      setFirebaseProfile(null);
      setFirebaseLive(false);
      if (!authUserRef.current && !isAdminSessionValid(loadAdminSessionMeta())) {
        savePersistedGuestMode(false);
        setGuestMode(false);
      }
      showToast('ออกจาก Firebase แล้ว', 'ok');
    } catch {
      showToast('ออกจาก Firebase ไม่สำเร็จ', 'warn');
    } finally {
      setFirebaseBusy(false);
    }
  };

  // Keyboard shortcuts (Enter/Space on Title, Esc/P Pause, M Mute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleStart();
        return;
      }
      if (e.code === 'Escape') {
        if (isAdminPanelOpen) {
          closeAdminPanel();
        } else if (activeModal.type !== 'none') {
          setActiveModal({ type: 'none' });
        } else if (phoneOpen) {
          setPhoneOpen(false);
        } else if (quickToolsOpen) {
          setQuickToolsOpen(false);
        } else if (cameraViewMode === 'first_person' && fpInventoryOpen) {
          setFpInventoryOpen(false);
        } else if (cameraViewMode === 'first_person') {
          engineRef.current?.setCameraViewMode('orbit');
        } else if (tool === 'place') {
          selectTool('interact');
        } else if (radialPlot) {
          setRadialPlot(null);
        } else if (decorAction) {
          setDecorAction(null);
        } else if (mode === 'playing') {
          setMode('paused');
          engineRef.current?.setGameMode('paused');
        } else if (mode === 'paused') {
          setMode('playing');
          engineRef.current?.setGameMode('playing');
        }
      } else if ((e.code === 'KeyP' || e.code === 'Tab') && mode === 'playing') {
        e.preventDefault();
        setQuickToolsOpen(false);
        setDecorAction(null);
        setRadialPlot(null);
        setFullHudVisible(true);
        setPhoneOpen((prev) => !prev);
      } else if (e.code === 'KeyM') {
        toggleMute();
      } else if (e.code === 'KeyH' && mode === 'playing') {
        setPhoneOpen(false);
        setQuickToolsOpen(false);
        toggleFullHud();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Guarantee FPV movement keys & virtual stick reset whenever a modal or inventory opens
  useEffect(() => {
    if (activeModal.type !== 'none' || isAdminPanelOpen) {
      engineRef.current?.clearFpInputs();
      setFpInventoryOpen(false);
      setDecorAction(null);
    }
  }, [activeModal.type, isAdminPanelOpen]);

  useEffect(() => {
    engineRef.current?.setFpInventoryOpen(fpInventoryOpen);
  }, [fpInventoryOpen]);

  const handleStart = () => {
    farmAudio.unlock();
    (document.activeElement as HTMLElement | null)?.blur?.();
    setMode('playing');
    engineRef.current?.setGameMode('playing');
  };

  const handleEnterFarmEditMode = () => {
    setPhoneOpen(false);
    setQuickToolsOpen(false);
    setRadialPlot(null);
    setDecorAction(null);
    setActiveModal({ type: 'none' });
    engineRef.current?.enterFarmEditMode();
  };

  const selectTool = (nextTool: ToolMode) => {
    if (nextTool === 'edit') {
      handleEnterFarmEditMode();
      return;
    }
    if (editModeState.active) {
      return;
    }
    setRadialPlot(null);
    setTool(nextTool);
    if (nextTool !== 'place') {
      setPlacingKind(null);
    }
    if (nextTool !== 'interact') {
      setDecorAction(null);
    }
    engineRef.current?.setToolState({
      tool: nextTool,
      selectedCrop,
      placingKind: nextTool === 'place' ? placingKind : null,
      placeFromStorage: false,
      movingItemId: null,
    });
  };

  const handleSelectCrop = (cropId: CropId) => {
    setSelectedCrop(cropId);
    setTool('plant');
    setPlacingKind(null);
    engineRef.current?.setToolState({
      tool: 'plant',
      selectedCrop: cropId,
      placingKind: null,
      movingItemId: null,
    });
  };

  const handleSelectPlaceable = (kind: PlaceableKind, fromStorage: boolean) => {
    setTool('place');
    setPlacingKind(kind);
    engineRef.current?.setToolState({
      tool: 'place',
      placingKind: kind,
      placeFromStorage: fromStorage,
      movingItemId: null,
    });
    const label = resolvePlaceableDef(kind)?.name || kind;
    showToast(`แตะพื้นที่สีเขียวเพื่อวาง ${label} (กด R หมุน)`, 'ok');
  };

  const toggleMute = () => {
    engineRef.current?.updateSettings({ muted: !state.settings.muted });
  };

  const openShopModal = (initialTab: ShopTabId = 'all') => {
    if (visitingFriend) return;
    const engine = engineRef.current;
    if (engine && Object.keys(shopThumbs).length === 0) {
      setShopThumbs(engine.getShopThumbnails());
    }
    setFullHudVisible(true);
    setActiveModal({ type: 'shop', initialTab });
  };

  const openDecorStorageModal = () => {
    if (visitingFriend) return;
    setRadialPlot(null);
    setDecorAction(null);
    const engine = engineRef.current;
    if (engine && Object.keys(shopThumbs).length === 0) {
      setShopThumbs(engine.getShopThumbnails());
    }
    setActiveModal({ type: 'decor_storage' });
  };

  const handleExitVisit = () => {
    engineRef.current?.exitVisitMode();
    setVisitingFriend(null);
    mpClientRef.current?.joinRoom('lobby');
    if (firebaseProfile) {
      upsertFirebasePresence(firebaseProfile, state.level, 'lobby').catch(() => {});
    }
    if (activeModal.type === 'friend_stand' || activeModal.type === 'friend_guestbook') {
      setActiveModal({ type: 'none' });
    }
    showToast('กลับสู่ฟาร์มของคุณแล้ว', 'ok');
  };

  const handleFriendInteract = async (action: 'like' | 'water') => {
    if (!visitingFriend || visitBusy) return;
    if (visitingFriend.userId === NPC_LUNG_ID) {
      const res = interactUncleFarmLocal(action, Date.now());
      if (res.ok) {
        setVisitingFriend((prev) =>
          prev
            ? {
                ...prev,
                likesCount: res.likesCount,
                watersCount: res.watersCount,
                likedToday: action === 'like' ? true : prev.likedToday,
                wateredToday: action === 'water' ? true : prev.wateredToday,
              }
            : prev
        );
        engineRef.current?.applyFriendInteractReward(action, res.coins, res.exp);
        showToast(
          lang === 'en'
            ? action === 'like'
              ? `Liked Uncle's farm! +${res.coins} Coins +${res.exp} XP`
              : `Watered Uncle's crops! +${res.coins} Coins +${res.exp} XP`
            : action === 'like'
              ? `ถูกใจฟาร์มลุงมอมแมมแล้ว! +${res.coins} เหรียญ +${res.exp} XP`
              : `รดน้ำช่วยลุงมอมแมมแล้ว! +${res.coins} เหรียญ +${res.exp} XP`,
          'gold'
        );
      } else {
        showToast(res.error || 'วันนี้ทำรายการนี้ไปแล้ว', 'warn');
      }
      return;
    }
    setVisitBusy(action);
    if (firebaseProfile) {
      const res = await interactFirebaseFarm(visitingFriend.userId, action, firebaseProfile.uid, clock.dayKey);
      setVisitBusy(null);
      if (res.ok) {
        setVisitingFriend((prev) =>
          prev
            ? {
                ...prev,
                likesCount: res.likesCount,
                watersCount: res.watersCount,
                likedToday: action === 'like' ? true : prev.likedToday,
                wateredToday: action === 'water' ? true : prev.wateredToday,
              }
            : prev
        );
        engineRef.current?.applyFriendInteractReward(action, res.coins, res.exp);
        showToast(
          action === 'like'
            ? `ถูกใจฟาร์มแล้ว! +${res.coins} เหรียญ +${res.exp} XP`
            : `รดน้ำช่วยเพื่อนแล้ว! +${res.coins} เหรียญ +${res.exp} XP`,
          'gold'
        );
      } else {
        showToast(res.error, 'warn');
      }
      return;
    }
    const res = await interactWithFriendFarm(visitingFriend.userId, action);
    setVisitBusy(null);
    if (res.ok) {
      setVisitingFriend((prev) =>
        prev
          ? {
              ...prev,
              likesCount: res.data.likesCount,
              watersCount: res.data.watersCount,
              likedToday: action === 'like' ? true : prev.likedToday,
              wateredToday: action === 'water' ? true : prev.wateredToday,
            }
          : prev
      );
      engineRef.current?.applyFriendInteractReward(action, res.data.coins, res.data.exp);
      showToast(
        action === 'like'
          ? `ถูกใจฟาร์มแล้ว! +${res.data.coins} เหรียญ +${res.data.exp} XP`
          : `รดน้ำช่วยเพื่อนแล้ว! +${res.data.coins} เหรียญ +${res.data.exp} XP`,
        'gold'
      );
    } else {
      showToast(res.error, 'warn');
    }
  };

  const expNeeded = expRequiredForLevel(state.level);
  const expPct = Math.min(100, Math.round((state.exp / Math.max(1, expNeeded)) * 100));
  const readyOrdersCount = state.orders.filter((o) => canFulfillOrder(state, o)).length;
  const storedDecorCount = Object.values(state.storedDecor || {}).reduce(
    (sum, n) => sum + (n || 0),
    0
  );
  const selectedItem = selectedItemId ? state.items.find((i) => i.id === selectedItemId) : null;
  const isQuestSameDay = state.dailyQuestDayKey === clock.dayKey;
  const claimableDailyCount = DAILY_QUEST_DEFS.filter((q) => {
    const prog = isQuestSameDay ? state.dailyQuestProgress?.[q.metric] || 0 : 0;
    const claimed = isQuestSameDay && !!state.dailyQuestClaimed?.includes(q.id);
    return prog >= q.target && !claimed;
  }).length;
  const claimableAchCount = ACHIEVEMENT_DEFS.filter((a) => {
    const prog = state.stats[a.metric] || 0;
    const claimed = !!state.achievementsClaimed?.includes(a.id);
    return prog >= a.target && !claimed;
  }).length;
  const claimableQuestCount = claimableDailyCount + claimableAchCount;
  const availableStandCrates = visitingFriend
    ? (visitingFriend.roadside || []).filter((r) => r.productId && !r.sold).length
    : 0;
  const activeUiLayout = layoutEditMode && layoutDraft ? layoutDraft : uiLayoutState.current;
  const uiStatus = activeUiLayout.widgets.status;
  const uiTopActions = activeUiLayout.widgets.topActions;
  const uiDock = activeUiLayout.widgets.dock;
  const uiFps = activeUiLayout.widgets.fps;
  const uiAnn = activeUiLayout.widgets.announcement;
  const uiBtns = activeUiLayout.buttons;

  const sortGroupButtons = (group: 'status' | 'topActions' | 'dock', onlyDetached: boolean): UiButtonId[] =>
    UI_BUTTON_ORDER.filter((id) => UI_BUTTON_META[id].group === group && Boolean(uiBtns[id]?.detached) === onlyDetached).sort(
      (a, b) => (uiBtns[a]?.order ?? UI_BUTTON_META[a].defaultOrder) - (uiBtns[b]?.order ?? UI_BUTTON_META[b].defaultOrder)
    );

  const isDockOrderDefault = UI_BUTTON_ORDER.filter((id) => UI_BUTTON_META[id].group === 'dock').every(
    (id) => !uiBtns[id]?.detached && (uiBtns[id]?.order ?? UI_BUTTON_META[id].defaultOrder) === UI_BUTTON_META[id].defaultOrder
  );

  const renderHudButton = (id: UiButtonId): React.ReactNode => {
    const b = uiBtns[id];
    if (!b || !b.visible) return null;
    const style = getButtonStyle(b);
    const parentCompact =
      UI_BUTTON_META[id].group === 'dock' ? uiDock.compactLabels : uiTopActions.compactLabels;
    const showLbl = shouldShowButtonLabel(b, parentCompact);
    const lblOverride = b.customLabel?.trim() || '';

    switch (id) {
      case 'status_level':
        return (
          <div
            key={id}
            data-ui-btn={id}
            style={style}
            className="pointer-events-auto wood-pill rounded-2xl px-2.5 sm:px-3 py-1 sm:py-1.5 flex items-center gap-1.5 sm:gap-2.5 shrink-0"
          >
            <div className="relative flex items-center justify-center w-7 h-7 sm:w-9 sm:h-9 shrink-0">
              <StarIcon className="w-7 h-7 sm:w-9 sm:h-9" />
              <span className="absolute text-xs sm:text-sm font-display font-bold text-[#143952] tabular-nums">
                {state.level}
              </span>
            </div>
            <div className="w-16 sm:w-28">
              <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-bold text-[#6b4226]">
                <span>LV.{state.level}</span>
                <span className="tabular-nums hidden min-[380px]:inline">
                  {Math.round(state.exp)}/{expNeeded}
                </span>
              </div>
              <div className="w-full h-1.5 sm:h-2 rounded-full bg-[#dfd0b4] border border-[#9e7448] overflow-hidden mt-0.5">
                <div className="h-full bg-[#4cc9f0]" style={{ width: `${expPct}%` }} />
              </div>
            </div>
          </div>
        );
      case 'status_coins':
        return (
          <div
            key={id}
            data-ui-btn={id}
            style={style}
            className="pointer-events-auto wood-pill rounded-2xl px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex items-center gap-1.5 shrink-0"
          >
            <CoinIcon className="w-5 h-5 sm:w-6 sm:h-6" />
            <span
              data-testid="coins-readout"
              className="text-sm sm:text-lg font-display font-bold text-[#5c3800] tabular-nums leading-none"
            >
              {Math.round(state.coins)}
            </span>
          </div>
        );
      case 'status_diamonds':
        return (
          <div
            key={id}
            data-ui-btn={id}
            style={style}
            className="pointer-events-auto wood-pill rounded-2xl px-2.5 sm:px-3 py-1.5 sm:py-2 flex items-center gap-1 shrink-0"
          >
            <DiamondIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            <span
              data-testid="diamonds-readout"
              className="text-sm sm:text-base font-display font-bold text-[#144c6e] tabular-nums leading-none"
            >
              {state.diamonds ?? 0}
            </span>
          </div>
        );
      case 'top_clock':
        return (
          <div
            key={id}
            data-ui-btn={id}
            data-testid="server-clock-pill"
            style={style}
            title={`${clock.phaseLabel} (รีเฟรชใน ${formatMMSS(clock.phaseRemainingSec)}) · ${clock.weatherLabel}: ${clock.weatherEffect} (${clock.weatherActive ? `หมดผลใน ${formatMMSS(clock.weatherRemainingSec)}` : `สุ่มใหม่ใน ${formatMMSS(clock.nextWeatherSec)}`})`}
            className="pointer-events-auto wood-pill h-9 px-2.5 rounded-xl flex items-center gap-1.5 sm:gap-2 text-[11px] font-bold text-[#3d2614] shrink-0 whitespace-nowrap"
          >
            <span className="flex items-center gap-1">
              {clock.phase === 'morning' ? (
                <Sunrise className="w-3.5 h-3.5 text-[#d97706]" />
              ) : clock.phase === 'noon' ? (
                <Sun className="w-3.5 h-3.5 text-[#eab308]" />
              ) : (
                <Sunset className="w-3.5 h-3.5 text-[#c2410c]" />
              )}
              <span>{lblOverride || clock.phaseLabel}</span>
              {showLbl ? (
                <span className="hidden md:inline text-[#7a5638] tabular-nums">
                  {formatMMSS(clock.phaseRemainingSec)}
                </span>
              ) : null}
            </span>
            {uiTopActions.orientation !== 'column' || b.detached ? (
              <span className="w-[1px] h-4 bg-[#c4a173]" />
            ) : null}
            <span className="flex items-center gap-1">
              {clock.weatherEffective === 'clear' ? (
                <Sun className="w-3.5 h-3.5 text-[#f59e0b]" />
              ) : clock.weatherEffective === 'rain' ? (
                <CloudRain className="w-3.5 h-3.5 text-[#2563eb]" />
              ) : clock.weatherEffective === 'snow' ? (
                <Snowflake className="w-3.5 h-3.5 text-[#0284c7]" />
              ) : clock.weatherEffective === 'spring' ? (
                <Flower2 className="w-3.5 h-3.5 text-[#db2777]" />
              ) : (
                <Flame className="w-3.5 h-3.5 text-[#ea580c]" />
              )}
              <span>{clock.weatherLabel}</span>
              {showLbl ? (
                <span className="hidden lg:inline text-[#7a5638] tabular-nums">
                  {formatMMSS(clock.weatherRemainingSec)}
                </span>
              ) : null}
            </span>
          </div>
        );
      case 'top_lang':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            data-testid="btn-lang-toggle"
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              toggleLang();
            }}
            title="สลับภาษา ไทย / English"
            aria-label="Toggle language TH/EN"
            className="pointer-events-auto wood-pill h-10 sm:h-9 px-2 rounded-xl flex items-center gap-1 text-[11px] font-bold text-[#4d2d18] hover:bg-[#fff6dc] cursor-pointer shrink-0"
          >
            <Languages className="w-3.5 h-3.5" />
            {showLbl || lblOverride ? <span>{lblOverride || lang.toUpperCase()}</span> : null}
          </button>
        );
      case 'top_tom':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            data-testid="btn-tom"
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveModal({ type: 'tom' });
            }}
            title={t(lang, 'tomHelper')}
            aria-label={t(lang, 'tomHelper')}
            className="pointer-events-auto wood-pill h-10 sm:h-9 px-2 rounded-xl flex items-center gap-1 text-[11px] font-bold text-[#6b4226] hover:bg-[#fef3c7] cursor-pointer shrink-0"
          >
            <UserCheck className="w-3.5 h-3.5 text-[#d97706]" />
            {showLbl ? <span className={b.showLabel ? 'inline' : 'hidden lg:inline'}>{lblOverride || 'Tom'}</span> : null}
          </button>
        );
      case 'top_mine':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            data-testid="btn-mine"
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveModal({ type: 'mine' });
            }}
            title={`${lang === 'en' ? 'The Mine' : 'เหมืองแร่'} (LV.14)`}
            aria-label="The Mine"
            className={`pointer-events-auto wood-pill h-10 sm:h-9 px-2 rounded-xl flex items-center gap-1 text-[11px] font-bold cursor-pointer shrink-0 ${
              state.level >= 14 || state.economyConfig?.unlockAllAreasOverride
                ? 'text-[#3d2614] hover:bg-[#fef3c7]'
                : 'text-[#8a7055] opacity-75'
            }`}
          >
            <Mountain className="w-3.5 h-3.5 text-[#57534e]" />
            {showLbl ? (
              <span className={b.showLabel ? 'inline' : 'hidden xl:inline'}>
                {lblOverride || (lang === 'en' ? 'Mine' : 'เหมือง')}
              </span>
            ) : null}
          </button>
        );
      case 'top_lake':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            data-testid="btn-fishing-lake"
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveModal({ type: 'fishing_lake' });
            }}
            title={`${lang === 'en' ? 'Fishing Lake' : 'บ่อตกปลา'} (LV.27)`}
            aria-label="Fishing Lake"
            className={`pointer-events-auto wood-pill h-10 sm:h-9 px-2 rounded-xl flex items-center gap-1 text-[11px] font-bold cursor-pointer shrink-0 ${
              state.level >= 27 || state.economyConfig?.unlockAllAreasOverride
                ? 'text-[#0369a1] hover:bg-[#e0f2fe]'
                : 'text-[#8a7055] opacity-75'
            }`}
          >
            <Anchor className="w-3.5 h-3.5 text-[#0284c7]" />
            {showLbl ? (
              <span className={b.showLabel ? 'inline' : 'hidden xl:inline'}>
                {lblOverride || (lang === 'en' ? 'Lake' : 'ตกปลา')}
              </span>
            ) : null}
          </button>
        );
      case 'top_town':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            data-testid="btn-town"
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveModal({ type: 'town' });
            }}
            title={`${lang === 'en' ? 'The Town' : 'เมืองริมทะเล'} (LV.34)`}
            aria-label="The Town"
            className={`pointer-events-auto wood-pill h-10 sm:h-9 px-2 rounded-xl flex items-center gap-1 text-[11px] font-bold cursor-pointer shrink-0 ${
              state.level >= 34 || state.economyConfig?.unlockAllAreasOverride
                ? 'text-[#9f1239] hover:bg-[#ffe4e6]'
                : 'text-[#8a7055] opacity-75'
            }`}
          >
            <Train className="w-3.5 h-3.5 text-[#be123c]" />
            {showLbl ? (
              <span className={b.showLabel ? 'inline' : 'hidden xl:inline'}>
                {lblOverride || (lang === 'en' ? 'Town' : 'เมือง')}
              </span>
            ) : null}
          </button>
        );
      case 'top_quests':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            data-testid="btn-quests"
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveModal({ type: 'quests' });
            }}
            title="ภารกิจรายวัน & ความสำเร็จ"
            aria-label="ภารกิจรายวันและความสำเร็จ"
            className="pointer-events-auto relative wood-pill w-10 h-10 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-[#3d6b1e] hover:bg-[#e7f7dc] cursor-pointer shrink-0"
          >
            <ClipboardList className="w-4 h-4" />
            {claimableQuestCount > 0 ? (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#e0463a] border border-white text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {claimableQuestCount}
              </span>
            ) : null}
          </button>
        );
      case 'top_daily':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            data-testid="btn-daily-login"
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveModal({ type: 'daily' });
            }}
            title="รางวัลล็อกอินรายวัน"
            aria-label="รางวัลล็อกอินรายวัน"
            className="pointer-events-auto relative wood-pill w-10 h-10 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-[#b45309] hover:bg-[#fff3bf] cursor-pointer shrink-0"
          >
            <Gift className="w-4 h-4" />
            {authUser?.canClaimDaily ? (
              <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#e0463a] border border-white" />
            ) : null}
          </button>
        );
      case 'top_mailbox':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            data-testid="btn-mailbox"
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveModal({ type: 'mailbox' });
            }}
            title="กล่องข้อความ & รับของขวัญ"
            aria-label="กล่องข้อความ"
            className="pointer-events-auto relative wood-pill w-10 h-10 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-[#6b4226] hover:bg-[#fff3bf] cursor-pointer shrink-0"
          >
            <Mail className="w-4 h-4" />
            {unreadMailboxCount > 0 ? (
              <span
                data-testid="mailbox-badge"
                className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#e0463a] border border-white text-white text-[9px] font-bold flex items-center justify-center tabular-nums"
              >
                {unreadMailboxCount}
              </span>
            ) : null}
          </button>
        );
      case 'top_multiplayer':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            data-testid="btn-multiplayer"
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveModal({ type: 'multiplayer' });
            }}
            title="ศูนย์รวมออนไลน์ (แชท · ตลาดโลก · อันดับ)"
            aria-label="ศูนย์รวมออนไลน์"
            className={`pointer-events-auto relative wood-pill h-10 sm:h-9 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-bold cursor-pointer shrink-0 ${
              mpConnected || firebaseLive ? 'ring-2 ring-[#38bdf8] text-[#075985] bg-[#e0f2fe]' : 'text-[#4d2d18] hover:bg-[#fff6dc]'
            }`}
          >
            <Globe className="w-4 h-4" />
            <span className={`w-2 h-2 rounded-full ${mpConnected || firebaseLive ? 'bg-[#16a34a]' : 'bg-[#9ca3af]'}`} />
            <span className="tabular-nums text-[11px]">{onlineCount}</span>
          </button>
        );
      case 'top_admin':
        if (!isAdminAuthenticated) return null;
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            data-testid="btn-admin"
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              openAdminPanel();
            }}
            title={lang === 'en' ? 'Admin Console' : 'แผงแอดมิน'}
            aria-label={lang === 'en' ? 'Admin Console' : 'แผงแอดมิน'}
            className="pointer-events-auto relative wood-pill w-10 h-10 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0 ring-2 ring-[#d97706] bg-[#fef3c7] text-[#92400e]"
          >
            <Shield className="w-4 h-4" />
          </button>
        );
      case 'top_friends':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            data-testid="btn-friends"
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveModal({ type: 'friends' });
            }}
            title="เพื่อนบ้านและการเยี่ยมชมฟาร์ม"
            aria-label="เพื่อนบ้าน"
            className="pointer-events-auto relative wood-pill w-10 h-10 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-[#4d2d18] hover:bg-[#fff6dc] cursor-pointer shrink-0"
          >
            <Users className="w-4 h-4" />
            {pendingFriendCount > 0 ? (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#e0463a] border border-white text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {pendingFriendCount}
              </span>
            ) : null}
          </button>
        );
      case 'top_account':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            data-testid="btn-account"
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveModal({ type: 'account' });
            }}
            title={
              firebaseProfile
                ? `บัญชี: @${firebaseProfile.username} (${firebaseProfile.displayName})`
                : 'เข้าสู่ระบบ / สร้างบัญชี (Username + PIN 6 หลัก)'
            }
            aria-label="บัญชีผู้ใช้"
            className={`pointer-events-auto relative wood-pill h-10 sm:h-9 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-bold cursor-pointer shrink-0 ${
              firebaseProfile
                ? 'ring-2 ring-[#4ea832] text-[#244d15] bg-[#eef9e6]'
                : 'text-[#4d2d18] hover:bg-[#fff6dc]'
            }`}
          >
            <User className="w-4 h-4" />
            {showLbl && (firebaseProfile || lblOverride) ? (
              <span className={b.showLabel ? 'max-w-[96px] truncate' : 'hidden xl:inline max-w-[96px] truncate'}>
                {lblOverride || (firebaseProfile ? `@${firebaseProfile.username}` : '')}
              </span>
            ) : null}
            {pendingPayouts.length > 0 ? (
              <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#f59e0b] border border-white" />
            ) : null}
          </button>
        );
      case 'top_fpv':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            data-testid="btn-toggle-fpv"
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              engineRef.current?.setCameraViewMode('first_person');
            }}
            title="เดินชมฟาร์มมุมมองบุคคลที่ 1 (V)"
            aria-label="สลับไปโหมดเดินชมฟาร์ม"
            className="pointer-events-auto green-btn h-10 sm:h-9 px-2.5 sm:px-3 rounded-xl flex items-center justify-center gap-1.5 text-[11px] font-bold text-white cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Footprints className="w-4 h-4 shrink-0" />
            {showLbl ? <span>{lblOverride || 'เดินชม'}</span> : null}
          </button>
        );
      case 'top_grid':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              engineRef.current?.updateSettings({ showGrid: !state.settings.showGrid });
            }}
            title="เปิด/ปิดเส้นกริด (G)"
            aria-label="เปิดหรือปิดเส้นกริด"
            className={`pointer-events-auto wood-pill w-10 h-10 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0 ${
              state.settings.showGrid ? 'bg-[#ffde7a] text-[#3d2614]' : 'text-[#4d2d18]'
            }`}
          >
            <Grid3x3 className="w-4 h-4" />
          </button>
        );
      case 'top_graphics':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            data-testid="btn-graphics"
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveModal({ type: 'graphics' });
            }}
            title="ตั้งค่ากราฟิก FPS & เลเอาต์ UI"
            aria-label="ตั้งค่ากราฟิก เฟรมเรต และเลเอาต์ UI"
            className="pointer-events-auto wood-pill w-10 h-10 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-[#4d2d18] hover:bg-[#fff6dc] cursor-pointer shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        );
      case 'top_layout_json':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveModal({ type: 'layout' });
            }}
            title="บันทึก/โหลด JSON Layout"
            aria-label="บันทึกหรือโหลดเลย์เอาต์ JSON"
            className="pointer-events-auto wood-pill w-10 h-10 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-[#4d2d18] hover:bg-[#fff6dc] cursor-pointer shrink-0"
          >
            <FileJson className="w-4 h-4" />
          </button>
        );
      case 'top_music':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              engineRef.current?.updateSettings({ musicEnabled: !state.settings.musicEnabled });
            }}
            title="เปิด/ปิดดนตรีประกอบ"
            aria-label={state.settings.musicEnabled ? 'ปิดดนตรีประกอบ' : 'เปิดดนตรีประกอบ'}
            className={`pointer-events-auto wood-pill w-10 h-10 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0 ${
              state.settings.musicEnabled ? 'bg-[#ffde7a] text-[#3d2614]' : 'text-[#4d2d18] hover:bg-[#fff6dc]'
            }`}
          >
            {state.settings.musicEnabled ? <Music className="w-4 h-4" /> : <Music2 className="w-4 h-4 opacity-70" />}
          </button>
        );
      case 'top_mute':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              toggleMute();
            }}
            title="เปิด/ปิดเสียง (M)"
            aria-label={state.settings.muted ? 'เปิดเสียง' : 'ปิดเสียง'}
            className="pointer-events-auto wood-pill w-10 h-10 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-[#4d2d18] hover:bg-[#fff6dc] cursor-pointer shrink-0"
          >
            {state.settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        );
      case 'top_pause':
        return (
          <button
            key={id}
            data-ui-btn={id}
            type="button"
            tabIndex={-1}
            style={style}
            onClick={(e) => {
              e.currentTarget.blur();
              setRadialPlot(null);
              setMode('paused');
              engineRef.current?.setGameMode('paused');
            }}
            title="พักเกม (P / Esc)"
            aria-label="พักเกม"
            className="pointer-events-auto wood-pill w-10 h-10 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-[#4d2d18] hover:bg-[#fff6dc] cursor-pointer shrink-0"
          >
            <Pause className="w-4 h-4" />
          </button>
        );
      case 'dock_interact':
        return (
          <DockBtn
            key={id}
            dataUiBtn={id}
            style={style}
            active={tool === 'interact'}
            label={lblOverride || 'ทั่วไป'}
            compact={!showLbl}
            onClick={() => selectTool('interact')}
            icon={<Hand className="w-4 h-4" />}
          />
        );
      case 'dock_plant':
        return (
          <DockBtn
            key={id}
            dataUiBtn={id}
            style={style}
            active={tool === 'plant'}
            label={lblOverride || 'ปลูกผัก'}
            compact={!showLbl}
            onClick={() => selectTool('plant')}
            icon={<Sprout className="w-4 h-4" />}
          />
        );
      case 'dock_harvest':
        return (
          <DockBtn
            key={id}
            dataUiBtn={id}
            style={style}
            active={tool === 'harvest'}
            label={lblOverride || 'เก็บเกี่ยว'}
            compact={!showLbl}
            onClick={() => selectTool('harvest')}
            icon={<Scissors className="w-4 h-4" />}
          />
        );
      case 'dock_edit':
        return (
          <DockBtn
            key={id}
            dataUiBtn={id}
            style={style}
            active={editModeState.active || tool === 'edit'}
            label={lblOverride || (lang === 'en' ? 'Edit Farm' : 'จัดฟาร์ม')}
            compact={!showLbl}
            onClick={() => selectTool('edit')}
            icon={<Move className="w-4 h-4" />}
          />
        );
      case 'dock_shop':
        return (
          <DockBtn
            key={id}
            dataUiBtn={id}
            style={style}
            label={lblOverride || 'ร้านค้า'}
            compact={!showLbl}
            onClick={() => openShopModal()}
            icon={<ShoppingBag className="w-4 h-4" />}
          />
        );
      case 'dock_storage':
        return (
          <DockBtn
            key={id}
            dataUiBtn={id}
            style={style}
            label={lblOverride || 'คลัง'}
            compact={!showLbl}
            onClick={() => setActiveModal({ type: 'storage' })}
            icon={<Package className="w-4 h-4" />}
          />
        );
      case 'dock_orders':
        return (
          <DockBtn
            key={id}
            dataUiBtn={id}
            style={style}
            label={lblOverride || 'ออเดอร์'}
            compact={!showLbl}
            badge={readyOrdersCount > 0 ? readyOrdersCount : undefined}
            onClick={() => setActiveModal({ type: 'orders' })}
            icon={<Truck className="w-4 h-4" />}
          />
        );
      case 'dock_roadside':
        return (
          <DockBtn
            key={id}
            dataUiBtn={id}
            style={style}
            label={lblOverride || 'แผงขาย'}
            compact={!showLbl}
            onClick={() => setActiveModal({ type: 'roadside' })}
            icon={<Store className="w-4 h-4" />}
          />
        );
      case 'dock_bag':
        return (
          <DockBtn
            key={id}
            dataUiBtn={id}
            style={style}
            label={lblOverride || (lang === 'en' ? 'Bag' : 'กระเป๋า')}
            compact={!showLbl}
            badge={storedDecorCount > 0 ? storedDecorCount : undefined}
            onClick={openDecorStorageModal}
            icon={<Backpack className="w-4 h-4" />}
          />
        );
    }
  };

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden">
      {/* Isolated Three.js WebGL Mount (with cozy sky/meadow fallback if WebGL is unavailable) */}
      <div
        ref={mountRef}
        data-testid="farm-canvas-container"
        className="fixed inset-0 w-full h-full touch-none"
        style={
          webglError
            ? {
                background:
                  'linear-gradient(180deg, #56b4e9 0%, #a8e0ff 48%, #ffe9c4 72%, #7cc45a 72%, #4a9630 100%)',
              }
            : undefined
        }
      />

      {/* Mid-session WebGL context loss banner */}
      {webglContextLost && !webglError ? (
        <div className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[70] px-4 py-2 rounded-full bg-[#92400e] border-2 border-[#fde047] text-[#fffbeb] text-xs font-extrabold shadow-xl flex items-center gap-2">
          <span>
            {lang === 'en'
              ? '3D graphics paused — restoring WebGL...'
              : 'กราฟิก 3D หยุดชั่วคราว — กำลังกู้คืน WebGL...'}
          </span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-2 py-0.5 rounded-full bg-[#fde047] text-[#451a03] text-[10px] font-extrabold cursor-pointer"
          >
            {lang === 'en' ? 'Reload' : 'รีโหลด'}
          </button>
        </div>
      ) : null}

      {/* Graceful WebGL unavailable / blocked recovery screen */}
      {webglError && !phoneOpen ? (
        <div className="fixed inset-0 z-[65] flex items-center justify-center p-4 pointer-events-auto">
          <div className="wood-panel max-w-md w-full rounded-3xl p-6 text-center space-y-3 shadow-2xl border-2 border-[#8c5a2b]">
            <h2 className="text-lg font-extrabold text-[#3d2614]">
              {lang === 'en' ? '3D WebGL Temporarily Blocked' : 'เบราว์เซอร์พักระบบกราฟิก 3D ชั่วคราว'}
            </h2>
            <p className="text-xs font-bold text-[#6e492c] leading-relaxed">
              {lang === 'en'
                ? 'Your browser paused WebGL after a context loss or reload. Reload the tab to restore the 3D farm, or open the Farm Phone to continue using chat, feed, and reports.'
                : 'เบราว์เซอร์บล็อกการสร้าง WebGL ชั่วคราวหลังรีเซ็ตหรือรีโหลดหน้าเว็บ กดรีโหลดหน้าเพื่อกู้คืนฟาร์ม 3D หรือเปิดสมาร์ตโฟนฟาร์มเพื่อใช้งานแชท ฟีด และรายงานบั๊กต่อได้เลย'}
            </p>
            <div className="text-[10px] font-mono bg-[#f4e4c1] border border-[#c8a372] rounded-xl px-2.5 py-1.5 text-[#7a5638] break-words">
              {webglError}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="green-btn px-4 py-2 rounded-xl text-xs font-extrabold text-white cursor-pointer"
              >
                {lang === 'en' ? 'Reload Page' : 'รีโหลดหน้าเว็บ'}
              </button>
              <button
                type="button"
                onClick={() => setEngineRetryKey((k) => k + 1)}
                className="wood-btn px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer"
              >
                {lang === 'en' ? 'Retry 3D' : 'ลองเริ่ม 3D ใหม่'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('playing');
                  setFullHudVisible(true);
                  setPhoneOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] border-2 border-[#1e3a8a] text-white text-xs font-extrabold cursor-pointer"
              >
                {lang === 'en' ? 'Open Farm Phone' : 'เปิดสมาร์ตโฟนฟาร์ม'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* World-Space Projected Badges & Popups (static badges fade via CSS; transient popups stay visible) */}
      {mode === 'playing' && activeModal.type === 'none' && !visitingFriend ? (
        <WorldBadges
          badges={cameraViewMode === 'orbit' ? badges : []}
          popups={popups}
          showBadges={cameraViewMode === 'orbit' && fullHudVisible}
        />
      ) : null}

      {/* Live Admin Announcement Banner or Pop-up News */}
      {mode === 'playing' &&
      announcement?.message &&
      (!announcement.expiresAtMs || announcement.expiresAtMs > Date.now()) &&
      announcement.id !== dismissedAnnId &&
      !visitingFriend ? (
        announcement.displayMode === 'popup' ? (
          <div
            data-testid="server-announcement-popup"
            className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/55 pointer-events-auto"
          >
            <div className="bg-white border border-slate-200 rounded-xl shadow-2xl max-w-md w-full p-5 space-y-3 text-slate-900">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Megaphone className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>{lang === 'en' ? 'Official Announcement' : 'ประกาศข่าวสารจากทีมงาน'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDismissedAnnId(announcement.id)}
                  aria-label="Close"
                  className="p-1 rounded-md hover:bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                {announcement.message}
              </p>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-xs text-slate-500">
                  {announcement.byName || 'Game Master'}
                </span>
                <button
                  type="button"
                  onClick={() => setDismissedAnnId(announcement.id)}
                  className="px-4 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
                >
                  {lang === 'en' ? 'Got it' : 'รับทราบ'}
                </button>
              </div>
            </div>
          </div>
        ) : uiAnn.visible ? (
          <div
            data-testid="server-announcement-banner"
            aria-hidden={!fullHudVisible}
            style={
              uiAnn.detached
                ? { ...getDetachedWidgetStyle(uiAnn), zIndex: 30, opacity: fullHudVisible ? uiAnn.opacity : 0 }
                : {
                    transform: `translateX(-50%) translateY(${fullHudVisible ? '0px' : '-16px'}) scale(${uiAnn.scale})`,
                    transformOrigin: 'top center',
                    opacity: fullHudVisible ? uiAnn.opacity : 0,
                  }
            }
            className={`${
              uiAnn.detached
                ? 'max-w-[94vw]'
                : 'fixed top-[max(9.2rem,calc(env(safe-area-inset-top)+8.5rem))] sm:top-[max(6.4rem,calc(env(safe-area-inset-top)+5.7rem))] left-1/2 z-30 max-w-[94vw]'
            } transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              fullHudVisible
                ? 'pointer-events-auto'
                : 'pointer-events-none [&_*]:!pointer-events-none'
            }`}
          >
            <div
              className="flex items-center gap-2 px-3 py-1.5 rounded-2xl border-2 shadow-lg text-[11px] sm:text-xs font-bold"
              style={{
                backgroundColor:
                  announcement.tone === 'warn'
                    ? '#ffe3e3'
                    : announcement.tone === 'info'
                      ? '#e0f2fe'
                      : '#fff3bf',
                borderColor:
                  announcement.tone === 'warn'
                    ? '#b02a2a'
                    : announcement.tone === 'info'
                      ? '#0284c7'
                      : '#b57b00',
                color:
                  announcement.tone === 'warn'
                    ? '#701818'
                    : announcement.tone === 'info'
                      ? '#075985'
                      : '#5c3c00',
              }}
            >
              <Megaphone className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate max-w-[70vw]">{announcement.message}</span>
              <button
                type="button"
                onClick={() => setDismissedAnnId(announcement.id)}
                aria-label="ปิดประกาศ"
                className="w-5 h-5 rounded-full bg-black/10 hover:bg-black/20 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
        ) : null
      ) : null}

      {/* ---------- LIVE SERVER EVENT BANNER ---------- */}
      {mode === 'playing' && activeLiveEvents.length > 0 && activeModal.type === 'none' ? (
        <div
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-30 max-w-[92vw] flex flex-col items-center gap-1 ${
            announcement && announcement.id !== dismissedAnnId
              ? 'top-[max(11.6rem,calc(env(safe-area-inset-top)+10.8rem))] sm:top-[max(8.8rem,calc(env(safe-area-inset-top)+8rem))]'
              : 'top-[max(9.2rem,calc(env(safe-area-inset-top)+8.5rem))] sm:top-[max(6.4rem,calc(env(safe-area-inset-top)+5.7rem))]'
          }`}
        >
          {activeLiveEvents.slice(0, 2).map((ev) => {
            const remSec = Math.max(0, Math.floor((ev.endAtMs - eventNowMs) / 1000));
            const h = Math.floor(remSec / 3600);
            const m = Math.floor((remSec % 3600) / 60);
            const s = remSec % 60;
            const timeText =
              h > 0
                ? `${h}h ${String(m).padStart(2, '0')}m`
                : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
            const title = lang === 'en' ? ev.titleEn : ev.titleTh;
            return (
              <div
                key={ev.id}
                className="flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white border border-amber-200/80 shadow-lg text-[11px] font-bold"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0 text-amber-100" />
                <span className="truncate max-w-[44vw] sm:max-w-[260px]">{title}</span>
                <span className="hidden sm:inline-flex items-center gap-1">
                  {ev.expMultiplier > 1 ? (
                    <span className="px-1.5 py-0.5 rounded bg-black/20 text-[10px]">
                      EXP ×{ev.expMultiplier}
                    </span>
                  ) : null}
                  {ev.growthSpeedMultiplier > 1 ? (
                    <span className="px-1.5 py-0.5 rounded bg-black/20 text-[10px]">
                      {lang === 'en' ? 'Growth' : 'โตไว'} ×{ev.growthSpeedMultiplier}
                    </span>
                  ) : null}
                  {ev.mysteryBoxQuotaMultiplier > 1 ? (
                    <span className="px-1.5 py-0.5 rounded bg-black/20 text-[10px]">
                      {lang === 'en' ? 'Box' : 'กล่อง'} ×{ev.mysteryBoxQuotaMultiplier}
                    </span>
                  ) : null}
                  {ev.landDiscountPct > 0 ? (
                    <span className="px-1.5 py-0.5 rounded bg-black/20 text-[10px]">
                      {lang === 'en' ? 'Land' : 'ขยาย'} -{ev.landDiscountPct}%
                    </span>
                  ) : null}
                </span>
                <span className="px-1.5 py-0.5 rounded-full bg-black/25 font-mono text-[10px] tabular-nums shrink-0">
                  {timeText}
                </span>
              </div>
            );
          })}
          {activeLiveEvents.length > 2 ? (
            <div className="px-2 py-0.5 rounded-full bg-amber-900/80 text-amber-100 text-[10px] font-bold shadow">
              +{activeLiveEvents.length - 2} {lang === 'en' ? 'more active events' : 'อีเวนต์ที่กำลังเปิด'}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Toast Notification (Static, no backdrop-filter) */}
      {toast ? (
        <div className="pointer-events-none fixed top-20 sm:top-24 left-1/2 -translate-x-1/2 z-[10000]">
          <div
            className="px-4 py-1.5 rounded-full text-xs font-bold border-2 shadow-lg whitespace-nowrap"
            style={{
              backgroundColor:
                toast.tone === 'warn' ? '#ffe3e3' : toast.tone === 'gold' ? '#fff3bf' : '#eef9e6',
              borderColor:
                toast.tone === 'warn' ? '#b02a2a' : toast.tone === 'gold' ? '#b57b00' : '#3d7d24',
              color:
                toast.tone === 'warn' ? '#701818' : toast.tone === 'gold' ? '#5c3c00' : '#244d15',
            }}
          >
            {toast.text}
          </div>
        </div>
      ) : null}

      {/* ---------- TITLE SCREEN ---------- */}
      {mode === 'title' ? (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-between pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] px-4 pointer-events-none">
          <div
            className="flex flex-col items-center mt-2 pointer-events-auto select-none cursor-default"
            onClick={handleSecretLogoTap}
            data-testid="title-logo-trigger"
          >
            <SunnyvaleLogo className="w-[min(440px,90vw)] h-auto" />
          </div>

          <div className="flex flex-col items-center gap-3 sm:gap-4 mb-2 pointer-events-auto">
            <button
              type="button"
              data-start="true"
              onClick={handleStart}
              className="green-btn px-10 py-3.5 rounded-2xl text-xl font-bold text-white hud-stroke-sm cursor-pointer tracking-wide"
            >
              เริ่มทำฟาร์ม
            </button>
            <p className="hidden sm:block text-xs font-bold text-[#fff8e7] hud-stroke-sm text-center">
              ลากเมาส์หมุนกล้อง · ซูมด้วยล้อเมาส์ · คลิก/ลากปลูกเก็บเกี่ยว · R หมุนของ · G เส้นกริด
            </p>
            <p className="sm:hidden text-[11px] font-bold text-[#fff8e7] hud-stroke-sm text-center">
              แตะเพื่อปลูก/เก็บเกี่ยว · ใช้ 2 นิ้วซูมและหมุนมุมมอง
            </p>
          </div>
        </div>
      ) : null}

      {/* ---------- PLAYING HUD (Orbit vs First-Person Tour) ---------- */}
      {mode === 'playing' && cameraViewMode === 'first_person' && activeModal.type === 'none' ? (() => {
        const invData = ensureAndSyncInventory(state);
        return (
          <>
            {!fpInventoryOpen ? (
              <FirstPersonHud
                interactTarget={fpTarget}
                hotbar={invData.hotbar}
                activeSlot={invData.activeSlot}
                onSelectHotbar={(idx) => engineRef.current?.setFpActiveSlot(idx)}
                onToggleInventory={() => setFpInventoryOpen(true)}
                onInteract={() => engineRef.current?.triggerFpInteract()}
                onExit={() => engineRef.current?.setCameraViewMode('orbit')}
                onStickMove={(x, y) => engineRef.current?.setFpStickInput(x, y)}
                onTurnChange={(dir) => engineRef.current?.setFpTurnInput(dir)}
                onJump={() => engineRef.current?.triggerFpJump()}
                onSprintChange={(active) => engineRef.current?.setFpSprint(active)}
                onTeleportSpot={(spot) => engineRef.current?.teleportFpSpot(spot)}
              />
            ) : (
              <FpInventoryPanel
                hotbar={invData.hotbar}
                inventory={invData.inventory}
                activeSlot={invData.activeSlot}
                onClose={() => setFpInventoryOpen(false)}
                onSelectHotbar={(idx) => engineRef.current?.setFpActiveSlot(idx)}
                onMoveSlot={(from, to) => engineRef.current?.moveFpSlot(from, to)}
                onUseItem={(ref) => engineRef.current?.useFpInventorySlot(ref)}
                onDropItem={(ref) => engineRef.current?.dropFpSlotItem(ref, 1)}
              />
            )}
          </>
        );
      })() : null}

      {mode === 'playing' && cameraViewMode === 'orbit' ? (
        <>
          {/* ---------- STREAMLINED TOP HUD (4 Core Elements, CSS-hidden in Photo / Clean Mode) ---------- */}
          <div className="pointer-events-none fixed inset-0 z-[55]">
            <div
              aria-hidden={!fullHudVisible || npcAdminEditActive}
              inert={!fullHudVisible || npcAdminEditActive ? true : undefined}
              className={`fixed inset-0 pointer-events-none transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                fullHudVisible && !npcAdminEditActive
                  ? 'opacity-100 translate-y-0'
                  : 'opacity-0 -translate-y-4 [&_*]:!pointer-events-none'
              }`}
            >
              {/* 1. Level & EXP (Top-Left) + 2. Time right below Level on mobile (<640px) */}
              <div className="absolute top-[max(0.65rem,env(safe-area-inset-top))] left-[max(0.65rem,env(safe-area-inset-left))] flex flex-col items-start gap-1.5 pointer-events-none">
                <div
                  data-testid="minimal-hud-level"
                  onClick={handleSecretLogoTap}
                  className="pointer-events-auto relative flex items-center select-none"
                >
                  <div className="relative z-10 flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 shrink-0 drop-shadow-sm">
                    <StarIcon className="w-10 h-10 sm:w-11 sm:h-11" />
                    <span className="absolute text-sm sm:text-[15px] font-display font-bold text-[#143952] tabular-nums leading-none">
                      {state.level}
                    </span>
                  </div>
                  <div className="wood-pill -ml-3.5 pl-5 pr-3 py-1.5 rounded-r-2xl rounded-l-md min-w-[116px] sm:min-w-[144px]">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-[#5c391b] leading-none mb-1">
                      <span className="whitespace-nowrap">LV.{state.level}</span>
                      <span className="tabular-nums text-[#7a5638]">
                        {Math.round(state.exp).toLocaleString()}/{expNeeded.toLocaleString()}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#dfd0b4] border border-[#9e7448] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-b from-[#7be0ff] to-[#34b3e4] transition-all duration-300"
                        style={{ width: `${expPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Time (Mobile: neatly tucked right below Level bar) */}
                <div
                  data-testid="server-clock-pill"
                  title={`${clock.phaseLabel} · ${clock.weatherLabel}`}
                  className="sm:hidden pointer-events-auto wood-pill px-2.5 py-1 rounded-xl flex items-center gap-1.5 text-[11px] font-bold text-[#3d2614] whitespace-nowrap"
                >
                  {clock.phase === 'morning' ? (
                    <Sunrise className="w-3.5 h-3.5 text-[#d97706] shrink-0" />
                  ) : clock.phase === 'noon' ? (
                    <Sun className="w-3.5 h-3.5 text-[#eab308] shrink-0" />
                  ) : (
                    <Sunset className="w-3.5 h-3.5 text-[#c2410c] shrink-0" />
                  )}
                  <span>{lang === 'en' ? (clock.phase === 'morning' ? 'Morning' : clock.phase === 'noon' ? 'Noon' : 'Evening') : clock.phaseLabel}</span>
                  <span className="text-[#7a5638] tabular-nums">{formatMMSS(clock.phaseRemainingSec)}</span>
                  {clock.weatherActive ? (
                    clock.weatherEffective === 'rain' ? (
                      <CloudRain className="w-3.5 h-3.5 text-[#2563eb] shrink-0" />
                    ) : clock.weatherEffective === 'snow' ? (
                      <Snowflake className="w-3.5 h-3.5 text-[#0284c7] shrink-0" />
                    ) : clock.weatherEffective === 'spring' ? (
                      <Flower2 className="w-3.5 h-3.5 text-[#db2777] shrink-0" />
                    ) : (
                      <Flame className="w-3.5 h-3.5 text-[#ea580c] shrink-0" />
                    )
                  ) : null}
                </div>
              </div>

              {/* 2. Time (Desktop/Tablet sm+: Top-Center) */}
              <div
                data-testid="server-clock-pill-desktop"
                title={`${clock.phaseLabel} · ${clock.weatherLabel}`}
                className="hidden sm:flex pointer-events-auto fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 wood-pill px-3.5 py-1.5 rounded-2xl items-center gap-2 text-xs font-bold text-[#3d2614] whitespace-nowrap"
              >
                {clock.phase === 'morning' ? (
                  <Sunrise className="w-4 h-4 text-[#d97706] shrink-0" />
                ) : clock.phase === 'noon' ? (
                  <Sun className="w-4 h-4 text-[#eab308] shrink-0" />
                ) : (
                  <Sunset className="w-4 h-4 text-[#c2410c] shrink-0" />
                )}
                <span>{lang === 'en' ? (clock.phase === 'morning' ? 'Morning' : clock.phase === 'noon' ? 'Noon' : 'Evening') : clock.phaseLabel}</span>
                <span className="text-[#c4a173]" aria-hidden="true">·</span>
                <span className="text-[#6b472a] tabular-nums">{formatMMSS(clock.phaseRemainingSec)}</span>
                {clock.weatherActive ? (
                  <>
                    <span className="text-[#c4a173]" aria-hidden="true">·</span>
                    {clock.weatherEffective === 'rain' ? (
                      <CloudRain className="w-3.5 h-3.5 text-[#2563eb] shrink-0" />
                    ) : clock.weatherEffective === 'snow' ? (
                      <Snowflake className="w-3.5 h-3.5 text-[#0284c7] shrink-0" />
                    ) : clock.weatherEffective === 'spring' ? (
                      <Flower2 className="w-3.5 h-3.5 text-[#db2777] shrink-0" />
                    ) : (
                      <Flame className="w-3.5 h-3.5 text-[#ea580c] shrink-0" />
                    )}
                    <span className="text-[#5c391b]">{clock.weatherLabel}</span>
                  </>
                ) : null}
              </div>

              {/* 3. Coins & 4. Diamonds stacked neatly (Top-Right) */}
              <div
                data-testid="minimal-hud-currencies"
                className="pointer-events-none absolute top-[max(0.65rem,env(safe-area-inset-top))] right-[max(0.65rem,env(safe-area-inset-right))] flex flex-col items-end gap-1.5"
              >
                <div className="pointer-events-auto wood-pill rounded-2xl px-3 py-1.5 flex items-center justify-end gap-2 min-w-[104px] sm:min-w-[122px]">
                  <span
                    data-testid="coins-readout"
                    className="text-sm sm:text-base font-display font-bold text-[#5c3800] tabular-nums leading-none"
                  >
                    {Math.round(state.coins).toLocaleString()}
                  </span>
                  <CoinIcon className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                </div>
                <div className="pointer-events-auto wood-pill rounded-2xl px-3 py-1 flex items-center justify-end gap-2 min-w-[92px] sm:min-w-[108px]">
                  <span
                    data-testid="diamonds-readout"
                    className="text-sm sm:text-[15px] font-display font-bold text-[#144c6e] tabular-nums leading-none"
                  >
                    {(state.diamonds ?? 0).toLocaleString()}
                  </span>
                  <DiamondIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                </div>
              </div>
            </div>

            {/* Subtle Photo-Mode Restore Pill (shown in bottom-left ONLY when Photo/Clean Mode hides the HUD) */}
            <button
              type="button"
              data-testid="btn-toggle-full-hud"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleFullHud();
              }}
              title={lang === 'en' ? 'Exit Photo Mode (H)' : 'ออกจากโหมดถ่ายรูป (H)'}
              aria-label={lang === 'en' ? 'Show HUD' : 'แสดง UI'}
              className={`fixed bottom-[max(0.8rem,env(safe-area-inset-bottom))] left-[max(0.8rem,env(safe-area-inset-left))] h-9 px-3 rounded-2xl flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 bg-[#2f1e12]/65 text-white border border-white/35 ${
                !fullHudVisible
                  ? 'pointer-events-auto opacity-80 hover:opacity-100 scale-100'
                  : 'pointer-events-none opacity-0 scale-90'
              }`}
            >
              <Eye className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">{lang === 'en' ? 'Show HUD' : 'แสดง UI'}</span>
            </button>
          </div>

          {/* ---------- SECONDARY HUD LAYER (CSS slide-out / opacity toggle ONLY, never unmounts!) ---------- */}
          <div className="pointer-events-none fixed inset-0 z-20">

          {/* Interactive Social Friend Farm Visitor Banner (Farm Grid remains read-only) */}
          {visitingFriend && !npcAdminEditActive ? (
            <div
              data-testid="visitor-banner"
              className="pointer-events-auto fixed top-[max(6.4rem,calc(env(safe-area-inset-top)+5.6rem))] sm:top-[max(4.1rem,calc(env(safe-area-inset-top)+3.5rem))] left-1/2 -translate-x-1/2 z-30 wood-pill rounded-2xl px-3 py-2 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 shadow-xl border-2 border-[#3d7ea6] max-w-[95vw]"
            >
              <div className="text-xs font-bold text-[#144c6e] mr-1">
                {visitingFriend.displayName} · {visitingFriend.farmName} (LV.{visitingFriend.level})
                <span className="ml-1.5 text-[10px] font-normal text-[#5c391b]">(อ่านอย่างเดียว)</span>
              </div>

              <button
                type="button"
                data-testid="btn-friend-like"
                disabled={visitingFriend.likedToday || visitBusy !== null}
                onClick={() => handleFriendInteract('like')}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border-2 flex items-center gap-1 cursor-pointer disabled:opacity-65 disabled:cursor-default ${
                  visitingFriend.likedToday
                    ? 'bg-[#ffe4e6] border-[#e11d48] text-[#9f1239]'
                    : 'bg-[#fff8ea] border-[#c8a372] text-[#9f1239] hover:bg-[#ffe4e6]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${visitingFriend.likedToday ? 'fill-[#e11d48]' : ''}`} />
                <span>{visitingFriend.likedToday ? 'ถูกใจแล้ว' : 'ถูกใจ'}</span>
                <span className="tabular-nums opacity-80">({visitingFriend.likesCount ?? 0})</span>
              </button>

              <button
                type="button"
                data-testid="btn-friend-water"
                disabled={visitingFriend.wateredToday || visitBusy !== null}
                onClick={() => handleFriendInteract('water')}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border-2 flex items-center gap-1 cursor-pointer disabled:opacity-65 disabled:cursor-default ${
                  visitingFriend.wateredToday
                    ? 'bg-[#e0f2fe] border-[#0284c7] text-[#075985]'
                    : 'bg-[#fff8ea] border-[#c8a372] text-[#0369a1] hover:bg-[#e0f2fe]'
                }`}
              >
                <Droplets className="w-3.5 h-3.5" />
                <span>{visitingFriend.wateredToday ? 'รดน้ำแล้ว' : 'รดน้ำ'}</span>
                <span className="tabular-nums opacity-80">({visitingFriend.watersCount ?? 0})</span>
              </button>

              <button
                type="button"
                data-testid="btn-friend-stand"
                onClick={() => setActiveModal({ type: 'friend_stand' })}
                className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-[#fff3bf] border-2 border-[#b57b00] text-[#5c3c00] hover:bg-[#ffea8a] flex items-center gap-1 cursor-pointer"
              >
                <Store className="w-3.5 h-3.5" />
                <span>แผงขาย</span>
                <span className="tabular-nums">({availableStandCrates})</span>
              </button>

              <button
                type="button"
                data-testid="btn-friend-guestbook"
                onClick={() => setActiveModal({ type: 'friend_guestbook' })}
                className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-[#f3e8ff] border-2 border-[#7e22ce] text-[#581c87] hover:bg-[#e9d5ff] flex items-center gap-1 cursor-pointer"
              >
                <MessageSquareHeart className="w-3.5 h-3.5" />
                <span>สมุดเยี่ยม</span>
                <span className="tabular-nums">({(visitingFriend.guestbook || []).length})</span>
              </button>

              <button
                type="button"
                onClick={handleExitVisit}
                className="green-btn px-3 py-1 rounded-xl text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>กลับฟาร์มของฉัน</span>
              </button>
            </div>
          ) : null}

          {/* Clickable 3D NPC Visitor Speech Bubble (CSS-toggled, never unmounts) */}
          {activeModal.type === 'none' && !visitingFriend && !npcAdminEditActive && state.npcVisitor && npcBubble?.visible ? (() => {
            const npc = state.npcVisitor;
            const have = state.inventory[npc.productId] || 0;
            const enough = have >= npc.qty;
            const isPriceCheck = npc.inquiryMode === 'price_check';
            const fairPrice = getNpcFairPrice(npc.productId, npc.qty);
            const lowQuote = Math.max(2, Math.round(fairPrice * 0.9));
            const highQuote = Math.round(fairPrice * 1.18);
            const personalityLabel =
              npc.personality === 'generous'
                ? 'ใจดี'
                : npc.personality === 'thrifty'
                  ? 'ประหยัด'
                  : 'พอดี';
            const personalityTone =
              npc.personality === 'generous'
                ? 'bg-[#dcfce7] text-[#166534] border-[#86efac]'
                : npc.personality === 'thrifty'
                  ? 'bg-[#fef3c7] text-[#92400e] border-[#fcd34d]'
                  : 'bg-[#e0f2fe] text-[#075985] border-[#7dd3fc]';
            const bx = Math.max(122, Math.min(window.innerWidth - 122, npcBubble.x));
            const by = Math.max(138, Math.min(window.innerHeight - 165, npcBubble.y));
            return (
              <div
                aria-hidden={!fullHudVisible}
                inert={!fullHudVisible ? true : undefined}
                className={`fixed z-25 -translate-x-1/2 -translate-y-full transition-all duration-250 ease-out ${
                  fullHudVisible
                    ? 'pointer-events-auto opacity-100 scale-100'
                    : 'pointer-events-none opacity-0 scale-95 [&_*]:!pointer-events-none'
                }`}
                style={{ left: bx, top: by }}
              >
                <div className="wood-pill rounded-2xl px-2.5 py-2 shadow-lg min-w-[196px] max-w-[238px]">
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="text-[11px] font-bold text-[#3d2614] truncate">{npc.name}</span>
                      <span
                        className={`shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full border leading-none ${
                          isPriceCheck
                            ? 'bg-[#f3e8ff] text-[#6b21a8] border-[#d8b4fe]'
                            : personalityTone
                        }`}
                      >
                        {isPriceCheck ? 'ถามราคา' : personalityLabel}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.triggerDeclineNpc()}
                      aria-label="ปฏิเสธคำขอ"
                      className="w-4 h-4 shrink-0 rounded-full bg-[#e5d2b0] hover:bg-[#d9534f] hover:text-white text-[#5c391b] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3 stroke-[3]" />
                    </button>
                  </div>

                  {npc.askingText ? (
                    <p className="text-[10px] leading-snug text-[#5f3c1e] bg-[#fffaf0] border border-[#e6d5b8] rounded-lg px-2 py-1 mb-1.5">
                      {npc.askingText}
                    </p>
                  ) : null}

                  <div className="flex items-center gap-1.5 mb-1.5">
                    <ProductIcon id={npc.productId} className="w-5 h-5 shrink-0" />
                    <span className="text-[11px] font-bold text-[#4a2d15] truncate">
                      {PRODUCTS[npc.productId].name}
                    </span>
                    <span
                      className={`ml-auto text-[11px] font-bold tabular-nums ${
                        enough ? 'text-[#286614]' : 'text-[#b52a24]'
                      }`}
                    >
                      {have}/{npc.qty}
                    </span>
                  </div>

                  {isPriceCheck ? (
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        disabled={!enough}
                        onClick={() => engineRef.current?.triggerQuoteNpcPrice(lowQuote)}
                        className="py-1 px-1 rounded-lg border border-[#4f9d3a] bg-[#e9f8e2] hover:bg-[#d7f1cb] text-[#1f5c14] text-[9px] font-bold flex flex-col items-center leading-tight cursor-pointer disabled:opacity-45 disabled:grayscale"
                      >
                        <span>ย่อมเยา</span>
                        <span className="tabular-nums flex items-center gap-0.5 text-[10px]">
                          <CoinIcon className="w-2.5 h-2.5" />
                          {lowQuote}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={!enough}
                        onClick={() => engineRef.current?.triggerQuoteNpcPrice(fairPrice)}
                        className="green-btn py-1 px-1 rounded-lg text-white text-[9px] font-bold flex flex-col items-center leading-tight cursor-pointer disabled:opacity-45 disabled:grayscale"
                      >
                        <span>ราคากลาง</span>
                        <span className="tabular-nums flex items-center gap-0.5 text-[10px]">
                          <CoinIcon className="w-2.5 h-2.5" />
                          {fairPrice}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={!enough}
                        onClick={() => engineRef.current?.triggerQuoteNpcPrice(highQuote)}
                        className="py-1 px-1 rounded-lg border border-[#d97706] bg-[#fef3c7] hover:bg-[#fde68a] text-[#92400e] text-[9px] font-bold flex flex-col items-center leading-tight cursor-pointer disabled:opacity-45 disabled:grayscale"
                      >
                        <span>ราคาสูง</span>
                        <span className="tabular-nums flex items-center gap-0.5 text-[10px]">
                          <CoinIcon className="w-2.5 h-2.5" />
                          {highQuote}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={!enough}
                        onClick={() => engineRef.current?.triggerAcceptNpc()}
                        className={`green-btn flex-1 py-1 px-2 rounded-lg text-[11px] font-bold text-white flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 disabled:grayscale ${
                          npc.counterOffer ? 'ring-2 ring-[#f59e0b]' : ''
                        }`}
                      >
                        <span>{npc.counterOffer ? 'รับข้อเสนอ' : 'ขาย'}</span>
                        <CoinIcon className="w-3.5 h-3.5" />
                        <span className="tabular-nums">{npc.coinOffer}</span>
                      </button>
                      {!npc.haggled ? (
                        <button
                          type="button"
                          disabled={!enough}
                          onClick={() => engineRef.current?.triggerHaggleNpc()}
                          className="py-1 px-2 rounded-lg border border-[#d97706] bg-[#fef3c7] hover:bg-[#fde68a] text-[#92400e] text-[10px] font-bold whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:grayscale"
                          title="ต่อรองขอราคาเพิ่ม +18%"
                        >
                          ต่อราคา +18%
                        </button>
                      ) : null}
                    </div>
                  )}
                </div>
                <div className="w-3 h-3 bg-[#fff8ea] border-r-2 border-b-2 border-[#7a4b25] rotate-45 mx-auto -mt-1.5" />
              </div>
            );
          })() : null}

          {/* Radial / Pop-up Crop Planting Menu anchored over clicked empty plot */}
          {activeModal.type === 'none' && !visitingFriend && radialPlot ? (() => {
            const px = Math.max(135, Math.min(window.innerWidth - 135, radialPlot.x));
            const py = Math.max(115, Math.min(window.innerHeight - 150, radialPlot.y));
            return (
              <div
                className="pointer-events-auto fixed z-30 -translate-x-1/2 -translate-y-full"
                style={{ left: px, top: py - 10 }}
              >
                <div className="wood-panel rounded-2xl p-2 shadow-xl max-w-[260px]">
                  <div className="flex items-center justify-between gap-2 px-1 mb-1.5">
                    <span className="text-[11px] font-bold text-[#3d2614]">
                      {radialPlot.mode === 'fertilize' ? 'ใส่ปุ๋ยเร่งโต' : 'เลือกปลูกพืช'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setRadialPlot(null)}
                      aria-label={radialPlot.mode === 'fertilize' ? 'ปิดเมนูปุ๋ยเร่งโต' : 'ปิดเมนูปลูกพืช'}
                      className="w-5 h-5 rounded-md bg-[#e3cfb0] hover:bg-[#d9534f] hover:text-white text-[#5c391b] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3 stroke-[3]" />
                    </button>
                  </div>
                  {radialPlot.mode === 'fertilize' ? (() => {
                    const plotItem = state.items.find((it) => it.id === radialPlot.itemId);
                    const cropDef = plotItem?.plot ? CROPS[plotItem.plot.cropId] : null;
                    const rem = plotItem?.plot ? Math.max(0, Math.ceil(plotItem.plot.readyAt - state.simTime)) : 0;
                    return (
                      <div className="space-y-1.5 min-w-[210px]">
                        {cropDef ? (
                          <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#fff8ea] border border-[#dfc49b] text-[10px] font-bold text-[#5a371c]">
                            <ProductIcon id={cropDef.id} className="w-4 h-4 shrink-0" />
                            <span className="truncate">{cropDef.name}</span>
                            <span className="ml-auto tabular-nums text-[#15803d]">อีก {rem}s</span>
                          </div>
                        ) : null}
                        <div className="space-y-1">
                          {FERTILIZER_LIST.map((fert) => {
                            const owned = state.fertilizers?.[fert.id] || 0;
                            const locked = state.level < fert.unlockLevel;
                            return (
                              <button
                                key={fert.id}
                                type="button"
                                disabled={owned <= 0 || locked}
                                onClick={() => engineRef.current?.applyFertilizer(radialPlot.itemId, fert.id)}
                                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-xl bg-[#fff8ea] hover:bg-[#dcfce7] border-2 border-[#c8a372] hover:border-[#16a34a] disabled:opacity-45 disabled:cursor-not-allowed text-left cursor-pointer"
                              >
                                <FertilizerIcon id={fert.id} className="w-6 h-6 shrink-0" />
                                <div className="min-w-0 flex-1 leading-tight">
                                  <div className="text-[11px] font-bold text-[#3d2614] truncate">{fert.name}</div>
                                  <div className="text-[9px] font-semibold text-[#166534]">{fert.badgeText}</div>
                                </div>
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#efe3c8] text-[#4a2e16] tabular-nums">
                                  ×{owned}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          disabled={
                            state.diamonds <
                            getSpeedUpDiamondCost(rem, state.economyConfig?.speedUpDiscountPct || 0)
                          }
                          onClick={() => {
                            engineRef.current?.triggerSpeedUpPlot(radialPlot.itemId);
                            setRadialPlot(null);
                          }}
                          className="w-full py-1 px-2 rounded-lg bg-[#2ba4e0] border-2 border-[#134c6e] text-[10px] font-bold text-white flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45"
                        >
                          <Zap className="w-3 h-3" />
                          <span>{lang === 'en' ? 'Speed Up' : 'เร่งโตทันที'}</span>
                          <DiamondIcon className="w-3 h-3" />
                          <span className="tabular-nums">
                            {getSpeedUpDiamondCost(rem, state.economyConfig?.speedUpDiscountPct || 0)}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRadialPlot(null);
                            openShopModal('fertilizer');
                          }}
                          className="green-btn w-full py-1 px-2 rounded-lg text-[10px] font-bold text-white cursor-pointer"
                        >
                          ซื้อปุ๋ยเพิ่มในร้านค้า
                        </button>
                      </div>
                    );
                  })() : (
                    <div className="grid grid-cols-2 gap-1.5 max-h-[210px] overflow-y-auto pr-0.5">
                      {CROP_LIST.map((crop) => {
                        const locked = state.level < crop.unlockLevel;
                        const cantAfford = state.coins < crop.seedCost;
                        const isEpic = crop.rarity === 'epic';
                        const isRare = crop.rarity === 'rare';
                        return (
                          <button
                            key={crop.id}
                            type="button"
                            disabled={locked || cantAfford}
                            onClick={() => {
                              setSelectedCrop(crop.id);
                              engineRef.current?.plantCropById(radialPlot.itemId, crop.id);
                            }}
                            className={`flex items-center gap-1.5 px-2 py-1.5 rounded-xl border-2 disabled:opacity-45 disabled:cursor-not-allowed text-left cursor-pointer ${
                              isEpic
                                ? 'bg-[#ecfeff] hover:bg-[#cffafe] border-[#22d3ee]'
                                : isRare
                                  ? 'bg-[#fffbeb] hover:bg-[#fef3c7] border-[#f59e0b]'
                                  : 'bg-[#fff8ea] hover:bg-[#ffefc4] border-[#c8a372] hover:border-[#6b4226]'
                            }`}
                          >
                            <ProductIcon id={crop.id} className="w-5 h-5 shrink-0" />
                            <div className="leading-tight min-w-0">
                              <div className="text-[10px] font-bold text-[#3d2614] truncate">{crop.name}</div>
                              <div className="text-[9px] font-semibold text-[#7a5638] tabular-nums">
                                {locked ? `LV.${crop.unlockLevel}` : `${crop.seedCost}🪙 · ${crop.growSeconds}s`}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })() : null}

          {/* Direct Store Contextual Popup when clicking a placed decoration on the ground */}
          {activeModal.type === 'none' && !visitingFriend && decorAction ? (() => {
            const def = resolvePlaceableDef(decorAction.kind);
            if (!def) return null;
            const left = Math.min(Math.max(120, decorAction.x), window.innerWidth - 120);
            const top = Math.min(Math.max(115, decorAction.y - 36), window.innerHeight - 150);
            return (
              <div
                style={{ left, top }}
                className="fixed -translate-x-1/2 -translate-y-full pointer-events-auto z-30 wood-pill px-3 py-2 rounded-2xl shadow-2xl flex items-center gap-1.5 whitespace-nowrap"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="text-xs font-extrabold text-[#3d2614] mr-1 max-w-[140px] truncate">
                  {def.name}
                </span>
                <button
                  type="button"
                  onClick={() => engineRef.current?.storeItemById(decorAction.itemId)}
                  className="px-2.5 py-1 rounded-xl bg-[#e67e22] hover:bg-[#d35400] text-white border border-[#6e3609] text-[11px] font-extrabold flex items-center gap-1 cursor-pointer active:scale-95 transition shrink-0"
                >
                  <ArchiveRestore className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'Store' : 'เก็บเข้าคลัง'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.startMovingItemById(decorAction.itemId)}
                  className="wood-btn px-2 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition shrink-0"
                >
                  <Move className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'Move' : 'ย้าย'}</span>
                </button>
                {def.rotatable ? (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.rotateItemById(decorAction.itemId)}
                    className="wood-btn px-2 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition shrink-0"
                    title={lang === 'en' ? 'Rotate' : 'หมุน'}
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setDecorAction(null)}
                  className="w-6 h-6 rounded-lg bg-[#d9534f] text-white border border-[#6e1f1c] flex items-center justify-center cursor-pointer active:scale-95 transition shrink-0"
                  aria-label={lang === 'en' ? 'Close' : 'ปิด'}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })() : null}

          {/* Contextual Placement Strip (kept visible even when minimal HUD is active so placing from the 3D shed works cleanly) */}
          {tool === 'place' && placingKind && !editModeState.active ? (
            <div
              className={`fixed left-1/2 -translate-x-1/2 flex items-center gap-2 wood-pill px-3 py-1.5 rounded-xl max-w-[calc(100vw-1rem)] overflow-x-auto no-scrollbar whitespace-nowrap pointer-events-auto transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                fullHudVisible
                  ? 'bottom-[calc(5.6rem+env(safe-area-inset-bottom))]'
                  : 'bottom-[calc(1.2rem+env(safe-area-inset-bottom))]'
              }`}
            >
              <span className="text-xs font-bold text-[#3d2614]">
                กำลังวาง: {resolvePlaceableDef(placingKind)?.name || placingKind}
              </span>
              <button
                type="button"
                onClick={() => engineRef.current?.rotatePlacement()}
                className="wood-btn px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>หมุน 90°</span>
              </button>
              <button
                type="button"
                onClick={() => selectTool('interact')}
                className="px-2 py-1 rounded-lg bg-[#d9534f] text-white text-[11px] font-bold border border-[#6e1f1c] flex items-center gap-1 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>ยกเลิก</span>
              </button>
            </div>
          ) : null}

          {tool === 'edit' && selectedItem && !editModeState.active ? (
            <div
              aria-hidden={!fullHudVisible}
              inert={!fullHudVisible ? true : undefined}
              className={`fixed bottom-[calc(5.6rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 flex items-center gap-1.5 wood-pill px-3 py-1.5 rounded-xl max-w-[calc(100vw-1rem)] overflow-x-auto no-scrollbar whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                fullHudVisible
                  ? 'pointer-events-auto opacity-100 translate-y-0'
                  : 'pointer-events-none opacity-0 translate-y-6 [&_*]:!pointer-events-none'
              }`}
            >
              <span className="text-xs font-bold text-[#3d2614] mr-1">
                {resolvePlaceableDef(selectedItem.kind)?.name || selectedItem.kind}
              </span>
              <button
                type="button"
                onClick={() => engineRef.current?.startMovingSelectedItem()}
                className="wood-btn px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Move className="w-3.5 h-3.5" />
                <span>ย้าย</span>
              </button>
              {resolvePlaceableDef(selectedItem.kind)?.rotatable ? (
                <button
                  type="button"
                  onClick={() => engineRef.current?.rotateSelectedItem()}
                  className="wood-btn px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>หมุน</span>
                </button>
              ) : null}
              {resolvePlaceableDef(selectedItem.kind)?.storable ? (
                <button
                  type="button"
                  onClick={() => engineRef.current?.storeSelectedItem()}
                  className="px-2 py-1 rounded-lg bg-[#e67e22] text-white border border-[#6e3609] text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <ArchiveRestore className="w-3.5 h-3.5" />
                  <span>เก็บเข้าคลัง</span>
                </button>
              ) : null}
            </div>
          ) : null}

          {/* Seed Picker Popover when Plant tool is active (CSS-toggled, keeps selected seed intact) */}
          {tool === 'plant' ? (
            <div
              aria-hidden={!fullHudVisible || !dockOpen}
              inert={!fullHudVisible || !dockOpen ? true : undefined}
              className={`fixed bottom-[calc(6.1rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 flex items-center gap-1.5 wood-pill px-2.5 py-1.5 rounded-2xl max-w-[calc(100vw-1rem)] overflow-x-auto no-scrollbar transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                fullHudVisible && dockOpen
                  ? 'pointer-events-auto opacity-100 translate-y-0'
                  : 'pointer-events-none opacity-0 translate-y-6 [&_*]:!pointer-events-none'
              }`}
            >
              {CROP_LIST.map((crop) => {
                const locked = state.level < crop.unlockLevel;
                const active = selectedCrop === crop.id;
                const isEpic = crop.rarity === 'epic';
                const isRare = crop.rarity === 'rare';
                return (
                  <button
                    key={crop.id}
                    type="button"
                    disabled={locked}
                    onClick={() => handleSelectCrop(crop.id)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl border-2 text-xs font-bold cursor-pointer transition-colors shrink-0 ${
                      active
                        ? 'bg-[#ffde7a] border-[#6b4226] text-[#3d2614]'
                        : isEpic
                          ? 'bg-[#ecfeff] border-[#22d3ee] text-[#155e75] hover:bg-[#cffafe]'
                          : isRare
                            ? 'bg-[#fffbeb] border-[#f59e0b] text-[#92400e] hover:bg-[#fef3c7]'
                            : 'bg-[#fff8ea] border-[#c8a372] text-[#5e3d21] hover:bg-[#faeac8]'
                    } disabled:opacity-45 disabled:cursor-not-allowed`}
                  >
                    <ProductIcon id={crop.id} className="w-5 h-5" />
                    <div className="text-left leading-tight">
                      <div className="whitespace-nowrap">{crop.name}</div>
                      <div className="text-[10px] text-[#7a5638] tabular-nums whitespace-nowrap">
                        {locked ? `LV.${crop.unlockLevel}` : `${crop.seedCost}🪙 · ${crop.growSeconds}s`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Quick Tools Popover (Fast-Forward, Grid Toggle, First-Person Walk) */}
          {!visitingFriend && quickToolsOpen && fullHudVisible ? (
            <div
              className="fixed bottom-[calc(5.2rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 pointer-events-auto z-30 wood-panel rounded-2xl px-3 py-2.5 flex flex-col gap-2 shadow-2xl min-w-[230px]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-[#3d2614] flex items-center gap-1">
                  <FastForward className="w-3.5 h-3.5 text-[#92400e]" />
                  <span>{lang === 'en' ? 'Quick Tools' : 'เครื่องมือด่วน'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setQuickToolsOpen(false)}
                  className="w-5 h-5 rounded-md bg-[#e5d2b0] text-[#5c391b] flex items-center justify-center cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-3 h-3" />
                </button>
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
                    onClick={() => {
                      engineRef.current?.fastForward(opt.sec);
                      showToast(
                        lang === 'en' ? `Fast-forwarded ${opt.label}` : `เร่งเวลา ${opt.label} แล้ว`,
                        'gold'
                      );
                    }}
                    className="wood-btn py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    engineRef.current?.updateSettings({ showGrid: !state.settings.showGrid })
                  }
                  className={`py-1.5 px-2 rounded-xl text-[11px] font-bold border-2 flex items-center justify-center gap-1 cursor-pointer ${
                    state.settings.showGrid
                      ? 'bg-[#ffde7a] border-[#6b4226] text-[#3d2614]'
                      : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b]'
                  }`}
                >
                  <Grid3x3 className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'Grid' : 'เส้นกริด'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuickToolsOpen(false);
                    engineRef.current?.setCameraViewMode('first_person');
                  }}
                  className="green-btn py-1.5 px-2 rounded-xl text-[11px] font-bold text-white flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Footprints className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'Walk' : 'เดินชม'}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={handleEnterFarmEditMode}
                className="w-full py-1.5 px-2 rounded-xl text-[11px] font-extrabold bg-[#059669] hover:bg-[#047857] text-white border-2 border-[#064e3b] flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Move className="w-3.5 h-3.5" />
                <span>{lang === 'en' ? 'Edit Farm Mode' : 'โหมดจัดฟาร์ม'}</span>
              </button>
            </div>
          ) : null}

          {/* Streamlined Bottom-Center Quick-Action Toolbar (CSS-hidden in Photo / Clean Mode or Edit Mode) */}
          {!visitingFriend && !editModeState.active && !npcAdminEditActive ? (
            <div
              aria-hidden={!fullHudVisible}
              inert={!fullHudVisible ? true : undefined}
              className={`fixed inset-0 pointer-events-none transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                fullHudVisible
                  ? 'opacity-100 translate-y-0'
                  : 'opacity-0 translate-y-8 [&_*]:!pointer-events-none'
              }`}
            >
              <div
                data-testid="hud-widget-dock"
                className="pointer-events-auto fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-[max(0.5rem,env(safe-area-inset-left))] right-[calc(max(0.75rem,env(safe-area-inset-right))+3.75rem)] sm:left-1/2 sm:right-auto sm:-translate-x-1/2 wood-panel rounded-2xl px-1.5 sm:px-2 py-1.5 flex items-center justify-start sm:justify-center gap-1 sm:gap-1.5 shadow-xl overflow-x-auto overscroll-x-contain touch-pan-x no-scrollbar"
              >
                <DockBtn
                  dataUiBtn="dock_interact"
                  label={lang === 'en' ? 'Hand' : 'มือ'}
                  active={tool === 'interact'}
                  onClick={() => selectTool('interact')}
                  icon={<Hand className="w-4 h-4" />}
                />
                <DockBtn
                  dataUiBtn="dock_plant"
                  label={lang === 'en' ? 'Plant' : 'ปลูก'}
                  active={tool === 'plant'}
                  onClick={() => selectTool('plant')}
                  icon={<Sprout className="w-4 h-4" />}
                />
                <DockBtn
                  dataUiBtn="dock_harvest"
                  label={lang === 'en' ? 'Crop' : 'เก็บ'}
                  active={tool === 'harvest'}
                  onClick={() => selectTool('harvest')}
                  icon={<Scissors className="w-4 h-4" />}
                />
                <DockBtn
                  dataUiBtn="dock_edit"
                  label={lang === 'en' ? 'Edit Farm' : 'จัดฟาร์ม'}
                  active={editModeState.active || tool === 'edit'}
                  onClick={() => selectTool('edit')}
                  icon={<Move className="w-4 h-4" />}
                />
                <div className="w-[2px] h-7 bg-[#c4a173] mx-0.5 shrink-0" />
                <DockBtn
                  dataUiBtn="dock_bag"
                  label={lang === 'en' ? 'Bag' : 'กระเป๋า'}
                  badge={storedDecorCount > 0 ? storedDecorCount : undefined}
                  onClick={openDecorStorageModal}
                  icon={<Backpack className="w-4 h-4" />}
                />
                <DockBtn
                  label={lang === 'en' ? 'Tools' : 'เครื่องมือ'}
                  active={quickToolsOpen}
                  onClick={() => setQuickToolsOpen((v) => !v)}
                  icon={<Wrench className="w-4 h-4" />}
                />
              </div>
            </div>
          ) : null}

          {/* Hay Day-style Full Farm Edit Mode Overlay */}
          {editModeState.active ? (
            <FarmEditModeOverlay
              editState={editModeState}
              farmState={state}
              selectedItem={selectedItem || null}
              lang={lang}
              onSave={() => {
                const res = engineRef.current?.saveFarmEditMode();
                if (res && res.ok) {
                  showToast(
                    lang === 'en' ? 'Farm layout saved!' : 'บันทึกผังฟาร์มเรียบร้อย!',
                    'gold'
                  );
                } else if (res && !res.ok) {
                  showToast(
                    lang === 'en'
                      ? `Place ${res.missingCount} mandatory structure(s) before saving`
                      : `กรุณาวางสิ่งปลูกสร้างหลักอีก ${res.missingCount} ชิ้นก่อนบันทึก`,
                    'warn'
                  );
                }
              }}
              onCancel={() => {
                engineRef.current?.cancelFarmEditMode();
                showToast(
                  lang === 'en' ? 'Changes discarded — layout restored' : 'ยกเลิกการแก้ไขและคืนผังเดิมแล้ว',
                  'ok'
                );
              }}
              onStoreAll={() => {
                const swept = engineRef.current?.storeAllToEditTray() || 0;
                showToast(
                  lang === 'en'
                    ? `Moved ${swept} items into the Edit Tray`
                    : `เก็บสิ่งของ ${swept} ชิ้นเข้าแถบชั่วคราวแล้ว`,
                  'gold'
                );
              }}
              onTogglePaintMode={() => {
                engineRef.current?.setEditPaintMode(!editModeState.paintMode);
              }}
              onSelectTrayKind={(kind) => {
                engineRef.current?.startPlacingFromEditTray(kind);
              }}
              onCancelTrayPlacement={() => {
                engineRef.current?.cancelEditTrayPlacement();
              }}
              onMoveSelected={() => {
                engineRef.current?.startMovingSelectedItem();
              }}
              onRotateSelected={() => {
                engineRef.current?.rotateSelectedItem();
              }}
              onStoreSelected={() => {
                engineRef.current?.storeSelectedItem();
              }}
              onRotatePlacement={() => {
                engineRef.current?.rotatePlacement();
              }}
            />
          ) : null}

          {/* Stylized Bottom-Right Smartphone Launcher Icon (Hotkey: P or Tab) */}
          <div
            aria-hidden={!fullHudVisible || editModeState.active || npcAdminEditActive}
            inert={!fullHudVisible || editModeState.active || npcAdminEditActive ? true : undefined}
            className={`fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-[max(0.75rem,env(safe-area-inset-right))] z-[54] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              fullHudVisible && !editModeState.active && !npcAdminEditActive
                ? 'pointer-events-auto opacity-100 translate-y-0 scale-100'
                : 'pointer-events-none opacity-0 translate-y-6 scale-90'
            }`}
          >
            {(() => {
              const phoneBadgeTotal =
                readyOrdersCount +
                claimableDailyCount +
                claimableAchCount +
                unreadMailboxCount +
                pendingFriendCount +
                unreadChatCount +
                (callPhase === 'incoming' ? 1 : 0);
              return (
                <button
                  type="button"
                  data-testid="btn-open-smartphone"
                  onClick={() => {
                    setQuickToolsOpen(false);
                    setDecorAction(null);
                    setRadialPlot(null);
                    setPhoneOpen((prev) => !prev);
                  }}
                  title={lang === 'en' ? 'Farm Phone (P / Tab)' : 'สมาร์ตโฟนฟาร์ม (P / Tab)'}
                  aria-label={lang === 'en' ? 'Open Farm Phone' : 'เปิดสมาร์ตโฟนฟาร์ม'}
                  className={`relative w-12 h-14 sm:w-[52px] sm:h-[60px] rounded-[16px] p-[3px] border-2 shadow-[0_10px_24px_rgba(20,10,0,0.45)] cursor-pointer transition-transform active:scale-90 hover:-translate-y-0.5 flex flex-col touch-manipulation ${
                    callPhase === 'incoming'
                      ? 'bg-[#16a34a] border-[#bbf7d0] animate-bounce'
                      : phoneOpen
                        ? 'bg-[#63b330] border-[#fef08a] scale-105'
                        : 'bg-[#2f1e12] border-[#c8a372]'
                  }`}
                >
                  <div className="w-full h-full rounded-[12px] bg-gradient-to-b from-[#38bdf8] via-[#86efac] to-[#4ade80] flex flex-col items-center justify-center relative overflow-hidden">
                    <div className="w-4 h-0.5 rounded-full bg-[#2f1e12]/70 absolute top-1" />
                    <Smartphone className="w-5 h-5 sm:w-6 sm:h-6 text-[#1e3a1e] drop-shadow-sm" />
                    <span className="text-[8px] font-extrabold text-[#143314] leading-none mt-0.5">
                      {lang === 'en' ? 'Phone' : 'เมนู'}
                    </span>
                  </div>
                  {phoneBadgeTotal > 0 ? (
                    <span className="absolute -top-2 -right-2 min-w-[20px] h-5 px-1 rounded-full bg-[#ef4444] border-2 border-white text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow">
                      {phoneBadgeTotal > 99 ? '99+' : phoneBadgeTotal}
                    </span>
                  ) : null}
                </button>
              );
            })()}
          </div>

          {/* Compact Corner FPS Counter Pill (always mounted, slides left neatly above Eye toggle) */}
          {graphicsSettings.showFpsCounter && uiFps.visible ? (
            <button
              type="button"
              data-testid="fps-counter-pill"
              aria-hidden={!fullHudVisible}
              tabIndex={fullHudVisible ? 0 : -1}
              onClick={() => setActiveModal({ type: 'graphics' })}
              title="แตะเพื่อเปิดตั้งค่ากราฟิก FPS & เลเอาต์ UI"
              style={
                uiFps.detached
                  ? { ...getDetachedWidgetStyle(uiFps), opacity: fullHudVisible ? uiFps.opacity : 0 }
                  : {
                      transform: uiFps.scale !== 1 ? `scale(${uiFps.scale})` : undefined,
                      transformOrigin: 'left bottom',
                      opacity: fullHudVisible ? uiFps.opacity : 0,
                    }
              }
              className={`${
                uiFps.detached
                  ? 'wood-pill px-2.5 py-1 rounded-xl flex items-center gap-1.5 text-[11px] font-bold tabular-nums cursor-pointer'
                  : 'fixed bottom-[max(3.75rem,calc(env(safe-area-inset-bottom)+3.15rem))] left-[max(0.8rem,env(safe-area-inset-left))] wood-pill px-2.5 py-1 rounded-xl flex items-center gap-1.5 text-[11px] font-bold tabular-nums cursor-pointer'
              } transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                fullHudVisible
                  ? 'pointer-events-auto translate-x-0'
                  : 'pointer-events-none -translate-x-4 opacity-0'
              }`}
            >
              <span
                className={
                  perfTelemetry.fps >= 52
                    ? 'text-[#245912]'
                    : perfTelemetry.fps >= 28
                      ? 'text-[#8a5500]'
                      : 'text-[#a62d26]'
                }
              >
                {perfTelemetry.fps} FPS
              </span>
              <span className="text-[#8a6845] hidden sm:inline">
                {perfTelemetry.frameMs.toFixed(1)}ms
              </span>
            </button>
          ) : null}

          </div>
        </>
      ) : null}

      {/* ---------- MINIMIZED PERSISTENT VOICE CALL PILL (stays active while phone is closed or walking in 3D) ---------- */}
      {mode === 'playing' &&
      callPhase !== 'idle' &&
      callContact &&
      (!phoneOpen || activeModal.type !== 'none' || cameraViewMode === 'first_person') ? (
        <MinimizedCallBar
          contact={callContact}
          phase={callPhase}
          durationSec={callDurationSec}
          muted={callMuted}
          peerHeld={peerHeld}
          isEn={lang === 'en'}
          onAccept={handleAcceptCall}
          onToggleHold={handleToggleCallHold}
          onToggleMute={handleToggleCallMute}
          onEnd={handleEndCall}
          onReopenPhone={() => {
            if (cameraViewMode === 'first_person') {
              engineRef.current?.setCameraViewMode('orbit');
            }
            setActiveModal({ type: 'none' });
            setPhoneApp('calls');
            setPhoneOpen(true);
          }}
        />
      ) : null}

      {/* ---------- IN-GAME SMARTPHONE (always mounted during gameplay, preserves active app & state) ---------- */}
      {mode === 'playing' ? (
        <FarmSmartphone
          open={phoneOpen && activeModal.type === 'none' && cameraViewMode === 'orbit'}
          activeApp={phoneApp}
          onChangeApp={setPhoneApp}
          onClose={() => setPhoneOpen(false)}
          lang={lang}
          onToggleLang={toggleLang}
          state={state}
          clock={clock}
          expPct={expPct}
          expNeeded={expNeeded}
          readyOrdersCount={readyOrdersCount}
          storedDecorCount={storedDecorCount}
          claimableQuestsCount={claimableDailyCount + claimableAchCount}
          unreadMailboxCount={unreadMailboxCount}
          pendingFriendCount={pendingFriendCount}
          onlineCount={onlineCount}
          loggedInName={firebaseProfile?.displayName || authUser?.displayName || null}
          adminUnlocked={isAdminAuthenticated}
          onOpenShop={() => {
            setPhoneOpen(false);
            openShopModal();
          }}
          onOpenStorageModal={(tab) => {
            setPhoneOpen(false);
            setActiveModal({ type: 'storage', initialTab: tab });
          }}
          onOpenDecorStorage={() => {
            setPhoneOpen(false);
            openDecorStorageModal();
          }}
          onPlaceFromStorage={(kind) => {
            setPhoneOpen(false);
            handleSelectPlaceable(kind, true);
          }}
          onOpenOrdersModal={() => {
            setPhoneOpen(false);
            setActiveModal({ type: 'orders' });
          }}
          onOpenRoadsideModal={() => {
            setPhoneOpen(false);
            setActiveModal({ type: 'roadside' });
          }}
          onOpenMultiplayer={(initialTab) => {
            setPhoneOpen(false);
            setActiveModal({ type: 'multiplayer', initialTab });
          }}
          onOpenQuests={() => {
            setPhoneOpen(false);
            setActiveModal({ type: 'quests' });
          }}
          onOpenMailbox={() => {
            setPhoneOpen(false);
            setActiveModal({ type: 'mailbox' });
          }}
          onOpenDaily={() => {
            setPhoneOpen(false);
            setActiveModal({ type: 'daily' });
          }}
          onOpenFriends={() => {
            setPhoneOpen(false);
            setActiveModal({ type: 'friends' });
          }}
          onOpenAccount={() => {
            setPhoneOpen(false);
            setActiveModal({ type: 'account' });
          }}
          onOpenAdmin={() => {
            openAdminPanel();
          }}
          onOpenGraphics={() => {
            setPhoneOpen(false);
            setActiveModal({ type: 'graphics' });
          }}
          onOpenLayoutJson={() => {
            setPhoneOpen(false);
            setActiveModal({ type: 'layout' });
          }}
          onOpenPause={() => {
            setPhoneOpen(false);
            setMode('paused');
            engineRef.current?.setGameMode('paused');
          }}
          onToggleMute={toggleMute}
          onToggleMusic={() =>
            engineRef.current?.updateSettings({ musicEnabled: !state.settings.musicEnabled })
          }
          onToggleGrid={() =>
            engineRef.current?.updateSettings({ showGrid: !state.settings.showGrid })
          }
          onEnterFpv={() => {
            setPhoneOpen(false);
            engineRef.current?.setCameraViewMode('first_person');
          }}
          onEnterEditMode={handleEnterFarmEditMode}
          onEnterPhotoMode={() => {
            setPhoneOpen(false);
            setQuickToolsOpen(false);
            setFullHudVisible(false);
            showToast(
              lang === 'en'
                ? 'Photo Mode on — press H or tap eye icon to restore UI'
                : 'เปิดโหมดถ่ายรูปแล้ว — กด H หรือปุ่มรูปตาเพื่อแสดง UI',
              'ok'
            );
          }}
          onFastForward={(seconds) => {
            engineRef.current?.fastForward(seconds);
            showToast(
              lang === 'en' ? `Fast-forwarded ${seconds}s` : `เร่งเวลา ${seconds >= 3600 ? '+1 ชม.' : seconds >= 60 ? `+${Math.round(seconds / 60)} นาที` : `${seconds} วิ`} แล้ว`,
              'gold'
            );
          }}
          contacts={chatContacts}
          selfPhoneNumber={selfPhoneNumber}
          callHistory={callHistory}
          callContact={callContact}
          callPhase={callPhase}
          callDurationSec={callDurationSec}
          callMuted={callMuted}
          callSpeaker={callSpeaker}
          peerHeld={peerHeld}
          voiceLinkState={voiceLinkState}
          onStartCall={handleStartCall}
          onDialNumber={handleDialNumber}
          onAcceptCall={handleAcceptCall}
          onToggleCallHold={handleToggleCallHold}
          onToggleCallMute={handleToggleCallMute}
          onToggleCallSpeaker={handleToggleCallSpeaker}
          onEndCall={handleEndCall}
          onClearCallHistory={handleClearCallHistory}
          messengerThreads={messengerThreads}
          unreadChatCount={unreadChatCount}
          currentUserId={activeMailboxUserId}
          currentUserName={myDisplayName}
          wsConnected={mpConnected}
          serverDmMessages={serverDmMessages}
          serverDmUnreadByPeer={serverDmUnreadByPeer}
          serverDmLastByPeer={serverDmLastByPeer}
          typingByPeer={typingByPeer}
          onDirectMessagesChanged={() =>
            setUnreadDmCount(getUnreadDirectCounts(activeMailboxUserId).total)
          }
          onActiveChatThreadChange={(cid) => {
            activeChatContactIdRef.current = cid;
          }}
          onSelectChatThread={handleSelectChatThread}
          onTypingChange={handleTypingChange}
          onSendChatMessage={handleSendChatMessage}
          socialPosts={socialPosts}
          onCaptureScreenshot={() => engineRef.current?.captureScreenshot() || null}
          onCreateSocialPost={handleCreateSocialPost}
          onTogglePostLike={handleTogglePostLike}
          onAddPostComment={handleAddPostComment}
          onVotePostPoll={handleVotePostPoll}
          onBuyMarketPost={handleBuyMarketPost}
          phoneProfile={phoneProfile}
          onUpdatePhoneProfile={setPhoneProfile}
          bugReports={bugReports}
          onSubmitBugReport={handleSubmitBugReport}
          economyState={economyState}
          onEconomyChange={setEconomyState}
          bankAccount={bankAccount}
          onBankAccountChange={setBankAccount}
          onBankWalletDelta={(deltaCoins, deltaDiamonds = 0) =>
            engineRef.current?.applyBankWalletDelta(deltaCoins, deltaDiamonds) ?? false
          }
          onSellEconomyItem={(params) => engineRef.current?.sellEconomyItem(params) ?? false}
          onEconomyNotify={(msg, tone) => showToast(msg, tone)}
        />
      ) : null}

      {/* ---------- MODALS ---------- */}
      {/* Menu-launched modals stay mounted inside a CSS-toggled wrapper so temporary UI hiding preserves all form/tab state */}
      <div
        aria-hidden={!fullHudVisible}
        inert={!fullHudVisible ? true : undefined}
        className={`fixed inset-0 z-[80] pointer-events-none transition-all duration-250 ease-out ${
          fullHudVisible
            ? 'opacity-100 scale-100'
            : 'opacity-0 scale-95 [&_*]:!pointer-events-none'
        }`}
      >
      {mode === 'playing' && activeModal.type === 'shop' ? (
        <ShopModal
          state={state}
          thumbnails={shopThumbs}
          initialTab={activeModal.initialTab}
          onClose={() => setActiveModal({ type: 'none' })}
          onSelectPlaceable={handleSelectPlaceable}
          onSelectSeed={handleSelectCrop}
          onBuyFertilizer={(fertId, qty) => engineRef.current?.buyFertilizerItem(fertId, qty)}
          onApplyFertilizerAll={(fertId) => engineRef.current?.applyFertilizerAll(fertId)}
          onUnlockZone={(zId) => engineRef.current?.unlockZone(zId)}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'daily' ? (
        <DailyLoginModal
          user={authUser}
          clock={clock}
          onClose={() => setActiveModal({ type: 'none' })}
          onOpenAccount={() => setActiveModal({ type: 'server_account' })}
          onClaimed={(reward, updatedUser, nextClock) => {
            setAuthUser(updatedUser);
            savePersistedAuthSession(updatedUser, getSessionToken());
            serverOffsetRef.current = nextClock.serverNowMs - Date.now();
            setClock(nextClock);
            engineRef.current?.syncServerClock(nextClock);
            engineRef.current?.applyDailyReward(reward);
          }}
          onToast={showToast}
        />
      ) : null}

      {/* Startup Login / Register Gate (never shown again once logged in or guest chosen) */}
      {mode === 'playing' &&
      firebaseReady &&
      !firebaseProfile &&
      !authUser &&
      !isAdminAuthenticated &&
      !guestMode &&
      activeModal.type === 'none' &&
      !isAdminPanelOpen ? (
        <AuthGateModal
          mode="startup"
          profile={null}
          farmState={engineRef.current?.getStateSnapshot() || state}
          pendingPayouts={pendingPayouts}
          busyExternal={firebaseBusy}
          onClose={() => {
            savePersistedGuestMode(true);
            setGuestMode(true);
          }}
          onContinueGuest={() => {
            savePersistedGuestMode(true);
            setGuestMode(true);
            showToast('กำลังเล่นในโหมดผู้เยี่ยมชม (ออฟไลน์)', 'ok');
          }}
          onAuthenticated={handleFirebaseAuthenticated}
          onProfileUpdated={(next) => setFirebaseProfile(next)}
          onClaimPayout={handleClaimMarketPayout}
          onLogout={handleFirebaseDisconnect}
          onToast={showToast}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'account' ? (
        <AuthGateModal
          mode="modal"
          profile={firebaseProfile}
          farmState={engineRef.current?.getStateSnapshot() || state}
          pendingPayouts={pendingPayouts}
          busyExternal={firebaseBusy}
          onClose={() => setActiveModal({ type: 'none' })}
          onContinueGuest={() => {
            savePersistedGuestMode(true);
            setGuestMode(true);
            setActiveModal({ type: 'none' });
          }}
          onAuthenticated={handleFirebaseAuthenticated}
          onProfileUpdated={(next) => setFirebaseProfile(next)}
          onClaimPayout={handleClaimMarketPayout}
          onLogout={handleFirebaseDisconnect}
          onOpenAdmin={isAdminAuthenticated ? () => openAdminPanel() : undefined}
          onToast={showToast}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'server_account' ? (
        <AccountModal
          user={effectiveAuthUser}
          currentFarmState={engineRef.current?.getStateSnapshot() || state}
          firebaseProfile={effectiveFirebaseProfile}
          firebaseBusy={firebaseBusy}
          onFirebaseConnect={() => setActiveModal({ type: 'account' })}
          onFirebaseDisconnect={handleFirebaseDisconnect}
          onOpenAdmin={isAdminAuthenticated ? () => openAdminPanel() : undefined}
          onClose={() => setActiveModal({ type: 'none' })}
          onAuthChange={(nextUser, cloudState) => {
            const keepAdmin = isAdminSessionValid(loadAdminSessionMeta());
            const isNextDbAdmin = Boolean(nextUser && (nextUser.isAdmin || nextUser.role === 'admin'));
            const resolvedUser =
              nextUser && (keepAdmin || isNextDbAdmin)
                ? { ...nextUser, role: 'admin' as const, isAdmin: true }
                : nextUser;
            setAuthUser(resolvedUser);
            if (isNextDbAdmin || keepAdmin) {
              setAdminUnlocked(true);
            } else if (!nextUser) {
              setAdminUnlocked(false);
              setIsAdminPanelOpen(false);
            }
            if (resolvedUser) {
              savePersistedAuthSession(resolvedUser, getSessionToken());
              savePersistedGuestMode(true);
              setGuestMode(true);
            } else {
              clearPersistedAuthSession();
            }
            if (cloudState) {
              engineRef.current?.applyCloudState(cloudState);
            }
            if (!nextUser && !keepAdmin) {
              setAdminUnlocked(false);
            }
          }}
          onClaimMarketCoins={(coins) => engineRef.current?.adminAdjustResources({ coins })}
          onAccountSuspended={(ban) => {
            resetLocalCallState();
            setPhoneOpen(false);
            if (isBanActive(ban.isBanned, ban.banExpiresAt)) {
              setSuspendedBan(ban);
            }
          }}
          onToast={showToast}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'multiplayer' ? (
        <MultiplayerModal
          firebaseProfile={firebaseProfile}
          connected={Boolean(firebaseLive || mpConnected)}
          onlinePlayers={onlinePlayers}
          chatMessages={chatMessages}
          marketListings={marketListings}
          pendingPayouts={pendingPayouts}
          trades={trades}
          farmState={engineRef.current?.getStateSnapshot() || state}
          dayKey={clock.dayKey}
          initialTab={activeModal.initialTab}
          initialTradeId={activeModal.initialTradeId}
          onClose={() => setActiveModal({ type: 'none' })}
          onOpenAccount={() => setActiveModal({ type: 'account' })}
          onSendChat={(text) => {
            if (firebaseProfile) {
              sendFirebaseChat(firebaseProfile, text).catch(() => {
                showToast('ส่งข้อความแชทขึ้นคลาวด์ไม่สำเร็จ', 'warn');
              });
            }
          }}
          onVisitSnapshot={(snap) => {
            engineRef.current?.enterVisitMode(snap);
            setVisitingFriend(snap);
            if (firebaseProfile) {
              upsertFirebasePresence(firebaseProfile, state.level, `farm:${snap.userId}`).catch(() => {});
            }
            setActiveModal({ type: 'none' });
            showToast(`กำลังเยี่ยมชมฟาร์มของ ${snap.displayName}`, 'gold');
          }}
          onEconomySync={(patch) => engineRef.current?.applyCloudEconomySync(patch)}
          onInteractReward={(action, coins, exp) => engineRef.current?.applyFriendInteractReward(action, coins, exp)}
          onToast={showToast}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'mailbox' ? (
        <MailboxModal
          user={effectiveAuthUser}
          mailboxUserId={activeMailboxUserId}
          onClose={() => setActiveModal({ type: 'none' })}
          onOpenAccount={() => setActiveModal({ type: 'server_account' })}
          onClaimRewards={(rewards) => engineRef.current?.applyMailboxReward(rewards)}
          onUnreadCountChange={(count) => {
            const localUnread = getLocalUnreadMailboxCount(activeMailboxUserId);
            serverUnreadMailboxRef.current = Math.max(0, count - localUnread);
            setUnreadMailboxCount(count);
            setAuthUser((prev) => (prev ? { ...prev, unreadMailboxCount: count } : prev));
          }}
          onToast={showToast}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'quests' ? (
        <QuestsModal
          state={state}
          clock={clock}
          onClose={() => setActiveModal({ type: 'none' })}
          onClaimDaily={(qId) => engineRef.current?.triggerClaimDailyQuest(qId)}
          onClaimAchievement={(aId) => engineRef.current?.triggerClaimAchievement(aId)}
        />
      ) : null}
      </div>

      {mode === 'playing' && activeModal.type === 'friend_stand' && visitingFriend ? (
        <FriendStandModal
          friend={visitingFriend}
          coins={state.coins}
          lang={lang}
          onClose={() => setActiveModal({ type: 'none' })}
          onLocalPurchase={(pid, qty, price) =>
            engineRef.current?.applyFriendStandPurchase(pid, qty, price) || {
              ok: false,
              error: 'ระบบไม่พร้อมใช้งาน',
            }
          }
          onLocalMaterialPurchase={(mid, qty, price) =>
            engineRef.current?.applyFriendStandMaterialPurchase(mid, qty, price) || {
              ok: false,
              error: 'ระบบไม่พร้อมใช้งาน',
            }
          }
          onStandUpdated={(roadside) =>
            setVisitingFriend((prev) => (prev ? { ...prev, roadside } : prev))
          }
          onToast={showToast}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'friend_guestbook' && visitingFriend ? (
        <FriendGuestbookModal
          friend={visitingFriend}
          firebaseProfile={firebaseProfile}
          onClose={() => setActiveModal({ type: 'none' })}
          onGuestbookUpdated={(guestbook) =>
            setVisitingFriend((prev) => (prev ? { ...prev, guestbook } : prev))
          }
          onToast={showToast}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'friends' ? (
        <div
          aria-hidden={!fullHudVisible}
          inert={!fullHudVisible ? true : undefined}
          className={`fixed inset-0 z-40 pointer-events-none transition-all duration-250 ease-out ${
            fullHudVisible
              ? 'opacity-100 scale-100'
              : 'opacity-0 scale-95 [&_*]:!pointer-events-none'
          }`}
        >
        <FriendsModal
          firebaseProfile={firebaseProfile}
          myLevel={state.level}
          dayKey={clock.dayKey}
          onlinePlayers={onlinePlayers}
          friendLinks={friendLinks}
          blockedUsers={blockedUsers}
          lang={lang}
          onClose={() => setActiveModal({ type: 'none' })}
          onOpenAccount={() => setActiveModal({ type: 'account' })}
          onVisitSnapshot={(snap) => {
            engineRef.current?.enterVisitMode(snap);
            setVisitingFriend(snap);
            if (firebaseProfile) {
              upsertFirebasePresence(firebaseProfile, state.level, `farm:${snap.userId}`).catch(() => {});
            }
            showToast(`กำลังเยี่ยมชมฟาร์มของ ${snap.displayName}`, 'gold');
          }}
          onOpenTrade={(tradeId) => {
            setActiveModal({ type: 'multiplayer', initialTab: 'trades', initialTradeId: tradeId });
          }}
          onToast={showToast}
        />
        </div>
      ) : null}

      {levelUpInfo ? (
        <LevelUpModal info={levelUpInfo} onClose={() => setLevelUpInfo(null)} />
      ) : null}

      {mode === 'playing' && activeModal.type === 'storage' ? (
        <StorageModal
          state={state}
          lang={lang}
          initialTab={activeModal.initialTab}
          onClose={() => setActiveModal({ type: 'none' })}
          onUpgrade={(st, method, useDia) => engineRef.current?.upgradeStorage(st, method, useDia)}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'decor_storage' ? (
        <DecorationStorageModal
          state={state}
          thumbnails={shopThumbs}
          lang={lang}
          onClose={() => setActiveModal({ type: 'none' })}
          onPlaceFromStorage={(kind) => {
            setActiveModal({ type: 'none' });
            handleSelectPlaceable(kind, true);
          }}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'orders' ? (
        <OrdersModal
          state={state}
          onClose={() => setActiveModal({ type: 'none' })}
          onFulfill={(ordId) => engineRef.current?.triggerFulfillOrder(ordId)}
          onDiscard={(ordId) => engineRef.current?.triggerDiscardOrder(ordId)}
          onSkipDiscard={(slotIdx) => engineRef.current?.triggerSkipDiscardedOrder(slotIdx)}
          onCollectTruck={() => engineRef.current?.triggerCollectTruckRewards()}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'roadside' ? (
        <RoadsideModal
          state={state}
          onClose={() => setActiveModal({ type: 'none' })}
          onSell={(slotId, pid, qty) => engineRef.current?.sellOnRoadside(slotId, pid, qty)}
          onSellCustom={(slotId, pid, qty, customPrice, advertise, useDia) =>
            engineRef.current?.triggerSellRoadsideCustom(slotId, pid, qty, customPrice, advertise, useDia)
          }
          onSellMaterial={(slotId, mid, qty, price) =>
            engineRef.current?.triggerSellMaterialOnRoadside(slotId, mid, qty, price)
          }
          onCollect={(slotId) => engineRef.current?.collectRoadsideSlot(slotId)}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'machine' ? (
        <MachineModal
          state={state}
          itemId={activeModal.itemId}
          onClose={() => setActiveModal({ type: 'none' })}
          onProduce={(id, rid) => engineRef.current?.triggerProduceRecipe(id, rid)}
          onCollect={(id) => engineRef.current?.triggerCollectProduction(id)}
          onUnlockSlot={(id) => engineRef.current?.triggerUnlockMachineSlot(id)}
          onSpeedUp={(id, jobId) => engineRef.current?.triggerSpeedUpMachine(id, jobId)}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'pen' ? (
        <AnimalPenModal
          state={state}
          itemId={activeModal.itemId}
          onClose={() => setActiveModal({ type: 'none' })}
          onFeed={(id) => engineRef.current?.triggerFeedPen(id)}
          onCollect={(id) => engineRef.current?.triggerCollectPen(id)}
          onSpeedUp={(id) => engineRef.current?.triggerSpeedUpPen(id)}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'expand_zone' ? (
        <ZoneExpandModal
          state={state}
          zoneId={activeModal.zoneId}
          lang={lang}
          onUnlock={(zId, useDia) => engineRef.current?.unlockZone(zId, useDia)}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'mine' ? (
        <MineModal
          state={state}
          lang={lang}
          onExtract={(tool) => engineRef.current?.triggerMineExtract(tool)}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'fishing_lake' ? (
        <FishingLakeModal
          state={state}
          lang={lang}
          onCraftLure={() => engineRef.current?.triggerCraftLure()}
          onFish={() => engineRef.current?.triggerFishAtLake()}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'town' ? (
        <TownModal
          state={state}
          lang={lang}
          onServe={(b) => engineRef.current?.triggerServeTown(b)}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'tom' ? (
        <TomHelperModal
          state={state}
          lang={lang}
          onHire={(mode) => engineRef.current?.triggerHireTom(mode)}
          onFetch={(target) => engineRef.current?.triggerFetchWithTom(target)}
          onAcceptOffer={() => engineRef.current?.triggerAcceptTomOffer()}
          onDismissOffer={() => engineRef.current?.triggerDismissTomOffer()}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      ) : null}

      {mode === 'playing' && activeModal.type === 'mystery_box' ? (
        <MysteryBoxModal
          state={state}
          onOpenBox={(useDiamonds) => engineRef.current?.executeOpenMysteryBox(useDiamonds)}
          onSyncReset={() => engineRef.current?.syncMysteryBoxResetIfDue()}
          onClose={() => {
            engineRef.current?.releaseMysteryBoxLock();
            setActiveModal({ type: 'none' });
          }}
        />
      ) : null}

      <div
        aria-hidden={!fullHudVisible}
        inert={!fullHudVisible ? true : undefined}
        className={`fixed inset-0 z-40 pointer-events-none transition-all duration-250 ease-out ${
          fullHudVisible
            ? 'opacity-100 scale-100'
            : 'opacity-0 scale-95 [&_*]:!pointer-events-none'
        }`}
      >
      {mode === 'playing' && activeModal.type === 'layout' ? (
        <LayoutJsonModal
          onClose={() => setActiveModal({ type: 'none' })}
          onExport={() => engineRef.current?.exportLayout() || '{}'}
          onImport={(raw) => engineRef.current?.importLayout(raw) || { ok: false }}
        />
      ) : null}

      {activeModal.type === 'graphics' ? (
        <GraphicsModal
          settings={graphicsSettings}
          telemetry={perfTelemetry}
          lang={lang}
          initialTab={activeModal.initialTab}
          showAdminControls={isAdminAuthenticated}
          uiLayoutState={uiLayoutState}
          onUpdateUiLayout={handleUpdateUiLayout}
          onSaveUiLayoutProfile={handleSaveUiLayoutProfile}
          onDeleteUiLayoutProfile={handleDeleteUiLayoutProfile}
          onApplyUiLayoutProfile={handleApplyUiLayoutProfile}
          onResetUiLayout={handleResetUiLayout}
          onEnterUiLayoutEdit={handleEnterUiLayoutEdit}
          onToast={showToast}
          onChange={(patch) => {
            const next = engineRef.current?.updateGraphicsSettings(patch);
            if (next) setGraphicsSettings(next);
          }}
          onReset={() => {
            const next = engineRef.current?.resetGraphicsSettings();
            if (next) setGraphicsSettings(next);
            showToast('คืนค่ากราฟิกเริ่มต้นแล้ว', 'ok');
          }}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      ) : null}
      </div>

      {mode === 'playing' && cameraViewMode === 'orbit' && layoutEditMode && layoutDraft ? (
        <UiLayoutEditOverlay
          lang={lang}
          draft={layoutDraft}
          initialMode={layoutEditInitialMode}
          showAdminControls={isAdminAuthenticated}
          onChangeDraft={setLayoutDraft}
          onSave={handleSaveUiLayoutEdit}
          onCancel={handleCancelUiLayoutEdit}
        />
      ) : null}

      {/* Persistent Floating Admin Panel Toggle (strictly rendered ONLY for authenticated admins) */}
      {isAdminAuthenticated && !npcAdminEditActive ? (
        <button
          type="button"
          data-testid="floating-admin-toggle-btn"
          onClick={toggleAdminPanel}
          aria-expanded={isAdminPanelOpen}
          aria-label={
            isAdminPanelOpen
              ? lang === 'en'
                ? 'Close Admin Panel'
                : 'ปิดเมนูแอดมิน'
              : lang === 'en'
                ? 'Open Admin Panel'
                : 'เปิดเมนูแอดมิน'
          }
          className={`pointer-events-auto fixed right-[max(0.65rem,env(safe-area-inset-right))] z-[9999] flex items-center gap-1.5 px-3 py-2 rounded-full border-2 border-amber-300 bg-slate-900/95 hover:bg-slate-800 text-amber-200 shadow-2xl text-xs font-bold tracking-tight cursor-pointer transition-all ${
            mode === 'playing' && !isAdminPanelOpen
              ? 'top-[max(5.55rem,calc(env(safe-area-inset-top)+4.9rem))]'
              : 'top-[max(0.75rem,env(safe-area-inset-top))]'
          }`}
        >
          <Shield className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="whitespace-nowrap">
            {isAdminPanelOpen
              ? 'Close Admin / ปิดเมนูแอดมิน'
              : 'Admin Panel / เมนูแอดมิน'}
          </span>
        </button>
      ) : null}

      {npcAdminEditActive && !isAdminPanelOpen ? (
        <NpcAdminEditHud
          lang={lang === 'en' ? 'en' : 'th'}
          selectedItem={
            selectedItemId
              ? state.items.find((it) => it.id === selectedItemId) || null
              : null
          }
          placingKind={placingKind}
          itemCount={state.items.length}
          onSaveAndReturn={handleSaveAndExitNpcAdminEditMode}
          onStartPlace={(kind) => {
            if (engineRef.current?.startAdminFreePlacement(kind)) {
              setPlacingKind(kind);
            }
          }}
          onCancelPlace={() => {
            engineRef.current?.cancelAdminPlacement();
            setPlacingKind(null);
          }}
          onMoveSelected={(id) => {
            engineRef.current?.startMovingItemById(id);
          }}
          onRotateSelected={() => {
            engineRef.current?.rotateSelectedItem();
          }}
          onStoreSelected={(id) => {
            engineRef.current?.storeItemByIdInNpcAdmin(id);
          }}
          onDeleteSelected={(id) => {
            engineRef.current?.deleteItemByIdInNpcAdmin(id);
          }}
        />
      ) : null}

      {isAdminAuthenticated && isAdminPanelOpen ? (
        <AdminModal
          lang={lang}
          user={effectiveAuthUser}
          firebaseProfile={effectiveFirebaseProfile}
          economyConfig={baseEconomyConfig}
          onApplyEconomyConfig={(cfg) => applyBaseAndEventConfig(cfg)}
          onUnlockAllAreas={() => engineRef.current?.adminUnlockAllAreas()}
          onToggleZone={(zoneId, unlock) => engineRef.current?.adminToggleZone(zoneId, unlock)}
          onRefreshAllOrders={() => engineRef.current?.adminRefreshAllOrders()}
          onResetMysteryBoxQuota={() => engineRef.current?.adminResetMysteryBoxQuota()}
          onForceSpawnMysteryBox={() => engineRef.current?.adminForceSpawnMysteryBox()}
          onInstantFinishAll={() => engineRef.current?.adminInstantFinishAll()}
          onClearAllDebris={() => engineRef.current?.adminClearAllDebris()}
          onFillAllMachines={() => engineRef.current?.adminFillAllMachines()}
          onInjectItem={(target) =>
            engineRef.current?.adminInjectItem(target) || { ok: false, msg: 'Engine not ready' }
          }
          onEditActiveStats={(patch) => engineRef.current?.adminEditPlayerStats(patch)}
          onResetActiveFarm={() => engineRef.current?.resetFarm()}
          onImportFullState={(next) => engineRef.current?.adminImportFullState(next)}
          onRefreshUncleShop={() => {
            const refreshed = forceRefreshUncleShop(Date.now());
            setVisitingFriend((prev) =>
              prev && prev.userId === NPC_LUNG_ID ? { ...prev, roadside: refreshed.slots } : prev
            );
            showToast('Admin: รีเฟรชแผงขายของลุงมอมแมมใหม่เรียบร้อย! (รอบ 30 นาที)', 'gold');
          }}
          onLevelUpUncleFarm={() => {
            const prog = levelUpUncleFarmForAdmin(5, Date.now());
            const snap = getUncleFriendSnapshot(lang, Date.now());
            setVisitingFriend((prev) => {
              if (prev && prev.userId === NPC_LUNG_ID) {
                engineRef.current?.enterVisitMode(snap);
                return snap;
              }
              return prev;
            });
            showToast(`Admin: ฟาร์มลุงมอมแมมเติบโตเป็น LV.${prog.level}/99 แล้ว!`, 'gold');
          }}
          onUncleShopUpdated={() => {
            const snap = getUncleFriendSnapshot(lang, Date.now());
            setVisitingFriend((prev) =>
              prev && prev.userId === NPC_LUNG_ID ? snap : prev
            );
          }}
          onInspectFarmSnapshot={(snap) => {
            engineRef.current?.enterVisitMode(snap);
            setVisitingFriend(snap);
            closeAdminPanel();
          }}
          announcement={announcement}
          onLocalAnnouncementChange={(ann) => {
            setDismissedAnnId(null);
            setAnnouncement(ann);
          }}
          socialPosts={socialPosts}
          onDeleteSocialPost={handleDeleteSocialPost}
          onTogglePinSocialPost={handleTogglePinSocialPost}
          onCreateOfficialPost={handleCreateOfficialPost}
          onClose={closeAdminPanel}
          onOpenAccount={() => {
            closeAdminPanel();
            setActiveModal({ type: 'account' });
          }}
          onAdminStateChange={(unlocked, nextUser) => {
            const keepAdmin = isAdminSessionValid(loadAdminSessionMeta());
            setAdminUnlocked(unlocked || keepAdmin);
            if (nextUser) {
              const resolved = keepAdmin ? { ...nextUser, role: 'admin' as const } : nextUser;
              setAuthUser(resolved);
              savePersistedAuthSession(resolved, getSessionToken());
            }
          }}
          adminEmail={
            adminSession.adminEmail ||
            effectiveFirebaseProfile?.email ||
            effectiveAuthUser?.username ||
            null
          }
          onLogoutAdmin={handleLogoutAdmin}
          onToast={showToast}
          farmState={state}
          errorLogs={errorLogs}
          bugReports={bugReports}
          onClearDebugLogs={handleClearDebugLogs}
          onUpdateBugStatus={handleUpdateBugStatus}
          onReplyBugReport={handleReplyBugReport}
          onSpawnStudioInFarm={(asset) =>
            engineRef.current?.adminSpawnStudioAsset(asset) || { ok: false, msg: 'Engine not ready' }
          }
          onClearStudioInFarm={() => engineRef.current?.adminClearStudioAssets()}
          onSyncStudioInFarm={() => engineRef.current?.rebuildStudioPreviewMeshes()}
          onUpdateStudioPlacement={(id, patch) => engineRef.current?.adminUpdateStudioPlacement(id, patch)}
          onRemoveStudioPlacement={(id) => engineRef.current?.adminRemoveStudioPlacement(id)}
          onFocusStudioPlacement={(id) => {
            engineRef.current?.adminFocusStudioPlacement(id);
            closeAdminPanel();
          }}
          onOpenShopTab={(shopTab) => {
            closeAdminPanel();
            openShopModal(shopTab as ShopTabId);
          }}
          onRevokeActive={async (req, summaryLabel) => {
            const out = engineRef.current?.applyAdminRevokeLocal(req);
            if (out?.ok) {
              showToast(summaryLabel, 'warn');
            }
          }}
          onEnterNpcAdminEditMode={handleEnterNpcAdminEditMode}
          onTabError={(tabName, err) => {
            recordDebugLog(
              'error',
              `Admin tab "${tabName}" error: ${err.message}`,
              err.stack,
              'AdminPanel'
            );
          }}
        />
      ) : null}

      {suspendedBan && isBanActive(suspendedBan.isBanned, suspendedBan.banExpiresAt) ? (
        <AccountSuspendedScreen
          ban={suspendedBan}
          lang={lang}
          onExpired={() => {
            setSuspendedBan(null);
            showToast(
              lang === 'en'
                ? 'Your suspension has expired. You may sign in again.'
                : 'ครบกำหนดระงับบัญชีแล้ว สามารถเข้าสู่ระบบใหม่ได้',
              'ok'
            );
          }}
          onReturnToLogin={() => {
            setSuspendedBan(null);
            setActiveModal({ type: 'server_account' });
          }}
        />
      ) : null}

      {adminPinLoginOpen ? (
        <AdminPinLoginModal
          lang={lang}
          onSuccess={handleAdminPinSuccess}
          onClose={() => setAdminPinLoginOpen(false)}
        />
      ) : null}

      {mode === 'paused' ? (
        <PauseModal
          state={state}
          onResume={() => {
            setMode('playing');
            engineRef.current?.setGameMode('playing');
          }}
          onOpenGraphics={() => {
            setMode('playing');
            engineRef.current?.setGameMode('playing');
            setFullHudVisible(true);
            setActiveModal({ type: 'graphics' });
          }}
          onReset={() => {
            engineRef.current?.resetFarm();
            setMode('playing');
            engineRef.current?.setGameMode('playing');
          }}
          onTitle={() => {
            setActiveModal({ type: 'none' });
            setMode('title');
            engineRef.current?.setGameMode('title');
          }}
        />
      ) : null}
    </div>
  );
}

function DockBtn({
  icon,
  label,
  active,
  badge,
  compact,
  dataUiBtn,
  style,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  badge?: number;
  compact?: boolean;
  dataUiBtn?: string;
  style?: React.CSSProperties;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-ui-btn={dataUiBtn}
      style={style}
      onClick={onClick}
      title={compact ? label : undefined}
      aria-label={label}
      className={`pointer-events-auto relative flex flex-col items-center justify-center ${
        compact ? 'min-w-[40px] px-2 py-2' : 'min-w-[46px] sm:min-w-[54px] px-1.5 sm:px-2.5 py-1.5'
      } rounded-xl border-2 text-[10px] sm:text-[11px] font-bold shrink-0 cursor-pointer transition-colors ${
        active
          ? 'bg-[#ffde7a] border-[#6b4226] text-[#3d2614] shadow-inner'
          : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b] hover:bg-[#ffefc7]'
      }`}
    >
      {badge ? (
        <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#e0463a] border border-white text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
          {badge}
        </span>
      ) : null}
      {icon}
      {!compact ? <span className="mt-0.5 leading-none">{label}</span> : null}
    </button>
  );
}
