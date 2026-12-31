import React, { useEffect, useState } from 'react';
import {
  Ban,
  Check,
  Copy,
  Eye,
  Gift,
  KeyRound,
  LogIn,
  LogOut,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { BanInfo } from '../shared/adminAuth';
import {
  AuthUserProfile,
  DAILY_REWARDS,
  FriendEntry,
  FriendFarmSnapshot,
  FriendsOverview,
  blockUser,
  claimDailyLoginReward,
  claimPendingMarketEarnings,
  fetchFriendFarmSnapshot,
  fetchFriendsOverview,
  loginAccount,
  logoutAccount,
  recoverAccountPin,
  registerAccount,
  removeFriend,
  respondFriendRequest,
  searchFriends,
  sendFriendRequest,
  unblockUser,
  updateProfile,
} from '../game/api';
import { DailyRewardDef, ServerClockSnapshot } from '../shared/worldClock';
import { SaveState } from '../game/types';
import { CoinIcon, DiamondIcon, MaterialIcon } from './Icons';
import { FirebaseProfile } from '../game/firebase';

function ModalFrame({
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
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-2 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-20 bg-[#261609]/45 pointer-events-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`wood-panel rounded-2xl w-full ${widthClass} max-h-[84dvh] sm:max-h-[78dvh] flex flex-col overflow-hidden`}
      >
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-[#ead5ae] border-b-2 border-[#b58453] shrink-0">
          <div className="min-w-0 pr-2">
            <h2 className="text-base sm:text-lg font-bold text-[#3d2614] leading-tight truncate">{title}</h2>
            {subtitle ? <p className="text-[11px] sm:text-xs text-[#6e492c] line-clamp-2">{subtitle}</p> : null}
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
        <div className="p-3.5 sm:p-4 overflow-y-auto farm-scroll overscroll-contain flex-1">{children}</div>
      </div>
    </div>
  );
}

function formatHMS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

// ---------- DAILY LOGIN MODAL ----------

export const DailyLoginModal: React.FC<{
  user: AuthUserProfile | null;
  clock: ServerClockSnapshot;
  onClose: () => void;
  onOpenAccount: () => void;
  onClaimed: (reward: DailyRewardDef, user: AuthUserProfile, clock: ServerClockSnapshot) => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}> = ({ user, clock, onClose, onOpenAccount, onClaimed, onToast }) => {
  const [busy, setBusy] = useState(false);

  const handleClaim = async () => {
    if (!user || !user.canClaimDaily) return;
    setBusy(true);
    const res = await claimDailyLoginReward();
    setBusy(false);
    if (res.ok) {
      onClaimed(res.data.reward, res.data.user, res.data.clock);
      onToast(`รับรางวัลวันที่ ${res.data.reward.day}: ${res.data.reward.label}!`, 'gold');
    } else {
      onToast(res.error, 'warn');
    }
  };

  return (
    <ModalFrame
      title="รางวัลล็อกอินรายวัน"
      subtitle={`ตรวจสอบเวลาจากเซิร์ฟเวอร์ (${clock.dayKey}) · รีเซ็ตใน ${formatHMS(clock.nextDailyResetSec)}`}
      onClose={onClose}
      widthClass="max-w-xl"
    >
      {!user ? (
        <div className="p-4 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] text-center space-y-3">
          <Gift className="w-10 h-10 text-[#d97706] mx-auto" />
          <div className="font-bold text-sm text-[#3d2614]">
            เข้าสู่ระบบเพื่อรับรางวัลรายวันและป้องกันการโกงเวลา
          </div>
          <p className="text-xs text-[#755032]">
            ระบบใช้เวลาจากเซิร์ฟเวอร์จริงในการบันทึกสตรีค 7 วัน เพื่อแจกเหรียญ เพชร และเครื่องมืออัปเกรด
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAccount();
            }}
            className="green-btn px-5 py-2 rounded-xl text-sm font-bold text-white cursor-pointer"
          >
            เข้าสู่ระบบ / สร้างบัญชี
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {DAILY_REWARDS.map((r) => {
              const isToday = user.nextDailyRewardDay === r.day;
              const claimedPast =
                user.canClaimDaily
                  ? r.day < user.nextDailyRewardDay
                  : r.day <= user.nextDailyRewardDay;
              return (
                <div
                  key={r.day}
                  className={`p-2.5 rounded-xl border-2 text-center flex flex-col items-center justify-center gap-1 ${
                    r.day === 7 ? 'col-span-2 bg-gradient-to-b from-[#fff3c4] to-[#ffe187] border-[#c48100]' : ''
                  } ${
                    isToday && user.canClaimDaily
                      ? 'bg-[#fff3bf] border-[#c98700] shadow-md'
                      : claimedPast
                      ? 'bg-[#e3f7d8] border-[#6ca853]'
                      : r.day === 7
                      ? ''
                      : 'bg-[#fff8ea] border-[#c8a372]'
                  }`}
                >
                  <span className="text-[11px] font-bold text-[#4a2e16]">
                    {r.day === 7 ? 'วันที่ 7 · รางวัลใหญ่!' : `วันที่ ${r.day}`}
                  </span>
                  <div className="flex items-center justify-center gap-1.5 my-1">
                    <div className="flex items-center gap-0.5 text-xs font-bold text-[#8a5500] tabular-nums">
                      <CoinIcon className="w-4 h-4" />
                      {r.coins}
                    </div>
                    <div className="flex items-center gap-0.5 text-xs font-bold text-[#144c6e] tabular-nums">
                      <DiamondIcon className="w-4 h-4" />
                      {r.diamonds}
                    </div>
                  </div>
                  {r.material ? (
                    <div className="flex items-center gap-1 text-[10px] font-bold text-[#5c391b]">
                      <MaterialIcon id={r.material} className="w-4 h-4" />
                      <span>×{r.materialQty}</span>
                    </div>
                  ) : null}
                  {claimedPast ? (
                    <span className="text-[10px] font-bold text-[#286614] flex items-center gap-0.5">
                      <Check className="w-3 h-3 stroke-[3]" /> รับแล้ว
                    </span>
                  ) : isToday && user.canClaimDaily ? (
                    <span className="text-[10px] font-bold text-[#9c5a00]">รับได้วันนี้!</span>
                  ) : null}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!user.canClaimDaily || busy}
            onClick={handleClaim}
            className="green-btn w-full py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 disabled:grayscale"
          >
            {user.canClaimDaily
              ? busy
                ? 'กำลังรับรางวัล...'
                : `รับรางวัลวันที่ ${user.nextDailyRewardDay}`
              : `รับรางวัลวันนี้แล้ว (สตรีค ${user.dailyStreak} วัน)`}
          </button>
        </div>
      )}
    </ModalFrame>
  );
};

// ---------- ACCOUNT MODAL ----------

export const AccountModal: React.FC<{
  user: AuthUserProfile | null;
  currentFarmState: SaveState;
  firebaseProfile?: FirebaseProfile | null;
  firebaseBusy?: boolean;
  onFirebaseConnect?: () => void;
  onFirebaseDisconnect?: () => void;
  onClose: () => void;
  onAuthChange: (user: AuthUserProfile | null, cloudState?: SaveState | null) => void;
  onClaimMarketCoins?: (coins: number) => void;
  onAccountSuspended?: (ban: BanInfo) => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}> = ({
  user,
  currentFarmState,
  firebaseProfile,
  firebaseBusy,
  onFirebaseConnect,
  onFirebaseDisconnect,
  onClose,
  onAuthChange,
  onClaimMarketCoins,
  onAccountSuspended,
  onToast,
}) => {
  const [view, setView] = useState<'login' | 'register' | 'recover'>('login');
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newPin, setNewPin] = useState('');
  const [shownRecovery, setShownRecovery] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [usernameHint, setUsernameHint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [editName, setEditName] = useState(user?.displayName || '');
  const [editFarm, setEditFarm] = useState(user?.farmName || '');

  useEffect(() => {
    setEditName(user?.displayName || '');
    setEditFarm(user?.farmName || '');
  }, [user]);

  const handleUsernameInput = (raw: string) => {
    const cleaned = raw.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
    if (raw.toLowerCase().replace(/[^a-z0-9_]/g, '') !== raw.toLowerCase()) {
      setUsernameHint('ใช้ได้เฉพาะตัวอักษรภาษาอังกฤษ a-z, ตัวเลข 0-9 และ _ เท่านั้น');
    } else {
      setUsernameHint(null);
    }
    setUsername(cleaned);
  };
  const cleanPin = (raw: string) => raw.replace(/\D/g, '').slice(0, 6);
  const cleanRecovery = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (username.length < 3) {
      setError('Username ต้องมีอย่างน้อย 3 ตัวอักษร (a-z, 0-9, _)');
      return;
    }
    if (pin.length !== 6) {
      setError('กรุณากรอกรหัส PIN ตัวเลขให้ครบ 6 หลัก');
      return;
    }
    setBusy(true);
    const res = await loginAccount({ username, pin });
    setBusy(false);
    if (res.ok) {
      setPin('');
      onAuthChange(res.data.user, res.data.farmState);
      onToast(`ยินดีต้อนรับกลับ ${res.data.user.displayName}!`, 'gold');
    } else {
      const meta = res.meta as { code?: string; ban?: BanInfo } | undefined;
      if (res.status === 403 && meta?.code === 'ACCOUNT_SUSPENDED' && meta?.ban) {
        onAccountSuspended?.(meta.ban);
        onClose();
        return;
      }
      setError(res.error);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (username.length < 3) {
      setError('Username ต้องมีอย่างน้อย 3 ตัวอักษร (a-z, 0-9, _)');
      return;
    }
    if (pin.length !== 6) {
      setError('กรุณาตั้งรหัส PIN ตัวเลขให้ครบ 6 หลัก');
      return;
    }
    setBusy(true);
    const res = await registerAccount({
      username,
      pin,
      displayName: displayName || username,
      farmName: farmName || 'ฟาร์มสุขใจ',
      initialFarmState: currentFarmState,
    });
    setBusy(false);
    if (res.ok) {
      setPin('');
      setShownRecovery(res.data.recoveryCode);
      onAuthChange(res.data.user, null);
      onToast('สร้างบัญชีสำเร็จ! กรุณาจดรหัสกู้คืนไว้', 'gold');
    } else {
      setError(res.error);
    }
  };

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (username.length < 3) {
      setError('Username ต้องมีอย่างน้อย 3 ตัวอักษร (a-z, 0-9, _)');
      return;
    }
    if (recoveryCode.length < 6) {
      setError('กรุณากรอกรหัสกู้คืนให้ถูกต้อง (ตัวอักษรและตัวเลข)');
      return;
    }
    if (newPin.length !== 6) {
      setError('รหัส PIN ใหม่ต้องเป็นตัวเลข 6 หลัก');
      return;
    }
    setBusy(true);
    const res = await recoverAccountPin({ username, recoveryCode, newPin });
    setBusy(false);
    if (res.ok) {
      setNewPin('');
      setRecoveryCode('');
      setShownRecovery(res.data.newRecoveryCode);
      setView('login');
      onToast('เปลี่ยน PIN สำเร็จ! บันทึกรหัสกู้คืนชุดใหม่ได้เลย', 'gold');
    } else {
      setError(res.error);
    }
  };

  const handleClaimPendingCoins = async () => {
    setBusy(true);
    const res = await claimPendingMarketEarnings();
    setBusy(false);
    if (res.ok) {
      onAuthChange(res.data.user);
      onClaimMarketCoins?.(res.data.coins);
      onToast(`รับรายได้จากตลาดโลก +${res.data.coins} เหรียญแล้ว!`, 'gold');
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    await logoutAccount();
    setBusy(false);
    onAuthChange(null, null);
    onToast('ออกจากระบบเรียบร้อย', 'ok');
  };

  const handleUpdateProfile = async () => {
    setBusy(true);
    const res = await updateProfile({ displayName: editName, farmName: editFarm });
    setBusy(false);
    if (res.ok) {
      onAuthChange(res.data.user);
      onToast('อัปเดตโปรไฟล์แล้ว', 'ok');
    } else {
      onToast(res.error, 'warn');
    }
  };

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).then(
      () => onToast(`คัดลอก${label}แล้ว!`, 'ok'),
      () => onToast('ไม่สามารถคัดลอกได้ กรุณาคัดลอกเอง', 'warn')
    );
  };

  return (
    <ModalFrame
      title={user ? 'โปรไฟล์บัญชีผู้ใช้' : 'บัญชีผู้ใช้ Sunnyvale Farm'}
      subtitle={user ? `รหัสเพื่อนของคุณ: ${user.friendCode}` : 'สร้างบัญชีเพื่อรับรางวัลรายวัน เซฟคลาวด์ และเพิ่มเพื่อนสูงสุด 50 คน'}
      onClose={onClose}
      widthClass="max-w-md"
    >
      {shownRecovery ? (
        <div className="mb-3 p-3 rounded-xl bg-[#fff3bf] border-2 border-[#c98700] space-y-1.5">
          <div className="text-xs font-bold text-[#613d00]">
            รหัสกู้คืนบัญชี (แสดงครั้งเดียว กรุณาจดเก็บไว้!)
          </div>
          <div className="flex items-center justify-between bg-white px-3 py-1.5 rounded-lg border border-[#c98700]">
            <span className="font-mono text-base font-bold tracking-widest text-[#3d2614]">
              {shownRecovery}
            </span>
            <button
              type="button"
              onClick={() => copyText(shownRecovery, 'รหัสกู้คืน')}
              className="text-xs font-bold text-[#144c6e] flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> คัดลอก
            </button>
          </div>
        </div>
      ) : null}

      {user ? (
        <div className="space-y-3">
          <div className="p-3 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#6e492c]">รหัสเพิ่มเพื่อน</span>
              <button
                type="button"
                onClick={() => copyText(user.friendCode, 'รหัสเพื่อน')}
                className="px-2.5 py-1 rounded-lg bg-[#e3f4ff] border border-[#3d7ea6] text-[#144c6e] font-mono text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                {user.friendCode} <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-bold text-[#4a2e16] truncate">
                Username: <span className="font-mono">@{user.username}</span>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  user.role === 'admin'
                    ? 'bg-[#3b2f63] text-[#ffde7a]'
                    : 'bg-[#e3f7d8] text-[#286614]'
                }`}
              >
                {user.role === 'admin' ? 'แอดมิน' : 'ผู้เล่น'}
              </span>
            </div>
            <div className="text-[11px] text-[#7a5638]">
              สตรีคล็อกอิน: {user.dailyStreak} วัน · LV.{user.level}
            </div>
            {(user.pendingCoins || 0) > 0 ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleClaimPendingCoins}
                className="wood-btn w-full py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CoinIcon className="w-4 h-4" />
                <span>รับเหรียญค้างรับจากตลาดโลก +{user.pendingCoins}</span>
              </button>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="block">
              <span className="text-xs font-bold text-[#4a2e16]">ชื่อแสดงผล</span>
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={32}
                className="w-full mt-0.5 px-3 py-2 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-base sm:text-sm text-[#3d2614]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#4a2e16]">ชื่อฟาร์ม</span>
              <input
                value={editFarm}
                onChange={(e) => setEditFarm(e.target.value)}
                maxLength={40}
                className="w-full mt-0.5 px-3 py-2 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-base sm:text-sm text-[#3d2614]"
              />
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={handleUpdateProfile}
              className="wood-btn w-full py-2 rounded-xl text-xs font-bold cursor-pointer"
            >
              บันทึกโปรไฟล์
            </button>
            <div className="px-3 py-1.5 rounded-xl bg-[#ecfdf5] border border-[#86efac] text-[11px] font-bold text-[#166534] text-center">
              ข้อมูลฟาร์มบันทึกและซิงค์ขึ้นคลาวด์อัตโนมัติ
            </div>
          </div>

          {/* Firebase Cloud Database Card (when logged in with Username + PIN) */}
          <div className="p-3 rounded-xl bg-[#eef6ff] border-2 border-[#60a5fa] space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-[#1e3a8a]">ฐานข้อมูล Firebase Cloud</div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  firebaseProfile ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#e2e8f0] text-[#475569]'
                }`}
              >
                {firebaseProfile ? 'เชื่อมต่อแล้ว' : 'ยังไม่เชื่อมต่อ'}
              </span>
            </div>
            {firebaseProfile ? (
              <>
                <div className="text-[11px] text-[#1e40af] truncate">
                  {firebaseProfile.displayName} ({firebaseProfile.email})
                  {firebaseProfile.isAdmin ? ' · แอดมิน Firebase' : ''}
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-[#ecfdf5] border border-[#86efac] text-[10px] font-bold text-[#166534] text-center">
                  ซิงค์และบันทึกขึ้น Firebase อัตโนมัติ
                </div>
                <button
                  type="button"
                  disabled={firebaseBusy}
                  onClick={onFirebaseDisconnect}
                  className="w-full py-1 rounded-lg bg-white/80 border border-[#93c5fd] text-[#1e3a8a] text-[10px] font-bold cursor-pointer"
                >
                  ตัดการเชื่อมต่อ Firebase
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={firebaseBusy}
                onClick={onFirebaseConnect}
                className="w-full py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {firebaseBusy ? 'กำลังเชื่อมต่อ...' : 'เชื่อมต่อ Firebase ด้วย Google'}
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleLogout}
            className="w-full py-2 rounded-xl bg-[#ffe6e4] border-2 border-[#c9534d] text-[#8c1f19] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> ออกจากระบบ
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex gap-1.5">
            {[
              { id: 'login', label: 'เข้าสู่ระบบ' },
              { id: 'register', label: 'สร้างบัญชี' },
              { id: 'recover', label: 'กู้คืนรหัส' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setView(t.id as 'login' | 'register' | 'recover');
                  setError(null);
                  setUsernameHint(null);
                  setPin('');
                  setNewPin('');
                }}
                className={`flex-1 py-2 sm:py-1.5 rounded-xl text-xs font-bold border-2 cursor-pointer ${
                  view === t.id
                    ? 'bg-[#f5b638] border-[#6b4226] text-[#3d2614]'
                    : 'bg-[#f0e2c6] border-[#c4a173] text-[#6b472a]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {error ? (
            <div
              data-testid="account-error"
              className="px-3 py-2 rounded-xl bg-[#ffe3e3] border border-[#c94a44] text-xs font-bold text-[#7a1b16]"
            >
              {error}
            </div>
          ) : null}

          {usernameHint ? (
            <div
              data-testid="account-username-hint"
              className="px-3 py-1.5 rounded-xl bg-[#fff3bf] border border-[#c98700] text-[11px] font-bold text-[#613d00]"
            >
              {usernameHint}
            </div>
          ) : null}

          {view === 'login' ? (
            <form onSubmit={handleLogin} noValidate className="space-y-2.5">
              <label className="block">
                <span className="text-[11px] font-bold text-[#5c391b]">Username (ไม่ต้องใช้อีเมล)</span>
                <input
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="เช่น sunny_farm"
                  value={username}
                  onChange={(e) => handleUsernameInput(e.target.value)}
                  className="w-full mt-0.5 px-3 py-2.5 sm:py-2 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-base sm:text-sm font-mono text-[#3d2614]"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-bold text-[#5c391b]">รหัส PIN ตัวเลข 6 หลัก</span>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="current-password"
                  placeholder="••••••"
                  value={pin}
                  onChange={(e) => setPin(cleanPin(e.target.value))}
                  className="w-full mt-0.5 px-3 py-2.5 sm:py-2 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-center text-lg font-mono tracking-[0.55em] text-[#3d2614]"
                />
                <div className="flex justify-center gap-2 mt-1.5" aria-hidden="true">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <span
                      key={i}
                      className={`w-2.5 h-2.5 rounded-full border border-[#6b4226] ${
                        i < pin.length ? 'bg-[#6b4226]' : 'bg-[#f3e5cb]'
                      }`}
                    />
                  ))}
                </div>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="green-btn w-full py-2.5 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                {busy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
              </button>
            </form>
          ) : view === 'register' ? (
            <form onSubmit={handleRegister} noValidate className="space-y-2.5">
              <label className="block">
                <span className="text-[11px] font-bold text-[#5c391b]">Username (a-z, 0-9, _ ความยาว 3–20)</span>
                <input
                  type="text"
                  maxLength={20}
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="เช่น farmer_th"
                  value={username}
                  onChange={(e) => handleUsernameInput(e.target.value)}
                  className="w-full mt-0.5 px-3 py-2.5 sm:py-2 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-base sm:text-sm font-mono text-[#3d2614]"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-bold text-[#5c391b]">ตั้งรหัส PIN ตัวเลข 6 หลัก</span>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="new-password"
                  placeholder="000000"
                  value={pin}
                  onChange={(e) => setPin(cleanPin(e.target.value))}
                  className="w-full mt-0.5 px-3 py-2.5 sm:py-2 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-center text-lg font-mono tracking-[0.55em] text-[#3d2614]"
                />
              </label>
              <input
                type="text"
                maxLength={32}
                placeholder="ชื่อแสดงผล (เช่น ชาวสวนใจดี)"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2.5 sm:py-2 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-base sm:text-sm text-[#3d2614]"
              />
              <input
                type="text"
                maxLength={40}
                placeholder="ชื่อฟาร์ม (เช่น ฟาร์มแดดทอง)"
                value={farmName}
                onChange={(e) => setFarmName(e.target.value)}
                className="w-full px-3 py-2.5 sm:py-2 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-base sm:text-sm text-[#3d2614]"
              />
              <button
                type="submit"
                disabled={busy}
                className="green-btn w-full py-2.5 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                {busy ? 'กำลังสร้างบัญชี...' : 'สร้างบัญชีใหม่ (ไม่ต้องใช้เมล)'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRecover} noValidate className="space-y-2.5">
              <input
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Username ที่ใช้สมัคร"
                value={username}
                onChange={(e) => handleUsernameInput(e.target.value)}
                className="w-full px-3 py-2.5 sm:py-2 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-base sm:text-sm font-mono text-[#3d2614]"
              />
              <input
                type="text"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                maxLength={12}
                placeholder="รหัสกู้คืน 8 หลัก"
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(cleanRecovery(e.target.value))}
                className="w-full px-3 py-2.5 sm:py-2 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-base sm:text-sm font-mono uppercase text-[#3d2614]"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                autoComplete="new-password"
                placeholder="รหัส PIN ใหม่ (ตัวเลข 6 หลัก)"
                value={newPin}
                onChange={(e) => setNewPin(cleanPin(e.target.value))}
                className="w-full px-3 py-2.5 sm:py-2 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-center text-lg font-mono tracking-[0.55em] text-[#3d2614]"
              />
              <button
                type="submit"
                disabled={busy}
                className="wood-btn w-full py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                {busy ? 'กำลังกู้คืน...' : 'รีเซ็ตรหัส PIN'}
              </button>
            </form>
          )}

          {/* Direct Firebase Google Cloud Option */}
          <div className="pt-2 border-t border-[#d8be92] space-y-2">
            {firebaseProfile ? (
              <div className="p-3 rounded-xl bg-[#eef6ff] border-2 border-[#60a5fa] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#1e3a8a] truncate">
                    Firebase: {firebaseProfile.displayName}
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#dcfce7] text-[#166534] shrink-0">
                    ออนไลน์
                  </span>
                </div>
                <div className="text-[11px] text-[#1e40af] truncate">
                  {firebaseProfile.email}
                  {firebaseProfile.isAdmin ? ' · แอดมิน' : ''}
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-[#ecfdf5] border border-[#86efac] text-[10px] font-bold text-[#166534] text-center">
                  ซิงค์และบันทึกขึ้น Firebase อัตโนมัติ
                </div>
                <button
                  type="button"
                  disabled={firebaseBusy}
                  onClick={onFirebaseDisconnect}
                  className="w-full py-1 rounded-lg bg-white/80 border border-[#93c5fd] text-[#1e3a8a] text-[10px] font-bold cursor-pointer"
                >
                  ออกจาก Firebase
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={firebaseBusy}
                onClick={onFirebaseConnect}
                className="w-full py-2.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] border-2 border-[#1e3a8a] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {firebaseBusy ? 'กำลังเชื่อมต่อ Firebase...' : 'เข้าสู่ระบบ / เชื่อมต่อ Firebase (Google)'}
              </button>
            )}
          </div>
        </div>
      )}
    </ModalFrame>
  );
};

// ---------- FRIENDS MODAL (MAX 50 + VISIT SNAPSHOT) ----------

export const FriendsModal: React.FC<{
  user: AuthUserProfile | null;
  onClose: () => void;
  onOpenAccount: () => void;
  onVisitSnapshot: (snap: FriendFarmSnapshot) => void;
  onPendingCountChange?: (count: number) => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}> = ({ user, onClose, onOpenAccount, onVisitSnapshot, onPendingCountChange, onToast }) => {
  const [tab, setTab] = useState<'friends' | 'search' | 'requests' | 'blocked'>('friends');
  const [overview, setOverview] = useState<FriendsOverview>({
    friends: [],
    incoming: [],
    outgoing: [],
    blocked: [],
    maxFriends: 50,
    maxOutgoingPending: 10,
  });
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<FriendEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = async () => {
    if (!user) return;
    setLoading(true);
    const res = await fetchFriendsOverview();
    setLoading(false);
    if (res.ok) {
      setOverview(res.data);
      onPendingCountChange?.(res.data.incoming.length);
    }
  };

  useEffect(() => {
    if (user) {
      reload();
      searchFriends('').then((r) => {
        if (r.ok) setResults(r.data.results);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleSearch = async () => {
    const r = await searchFriends(query);
    if (r.ok) setResults(r.data.results);
    else onToast(r.error, 'warn');
  };

  const handleAdd = async (target: FriendEntry) => {
    const res = await sendFriendRequest({ targetUserId: target.id });
    if (res.ok) {
      onToast(
        res.data.autoAccepted ? `เป็นเพื่อนกับ ${target.displayName} แล้ว!` : `ส่งคำขอไปยัง ${target.displayName} แล้ว`,
        'gold'
      );
      reload();
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleRespond = async (requestId: string, action: 'accept' | 'decline') => {
    const res = await respondFriendRequest(requestId, action);
    if (res.ok) {
      onToast(action === 'accept' ? 'ยอมรับคำขอเป็นเพื่อนแล้ว!' : 'ปฏิเสธคำขอแล้ว', 'ok');
      reload();
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleRemove = async (f: FriendEntry) => {
    const res = await removeFriend(f.id);
    if (res.ok) {
      onToast(`ลบ ${f.displayName} จากรายชื่อเพื่อนแล้ว`, 'ok');
      reload();
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleBlock = async (targetId: string, name: string) => {
    const res = await blockUser(targetId);
    if (res.ok) {
      onToast(`บล็อก ${name} เรียบร้อย`, 'ok');
      reload();
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleUnblock = async (targetId: string) => {
    const res = await unblockUser(targetId);
    if (res.ok) {
      onToast('ปลดบล็อกเรียบร้อย', 'ok');
      reload();
    } else {
      onToast(res.error, 'warn');
    }
  };

  const handleVisit = async (f: FriendEntry) => {
    const res = await fetchFriendFarmSnapshot(f.id);
    if (res.ok) {
      onVisitSnapshot(res.data.snapshot);
      onClose();
    } else {
      onToast(res.error, 'warn');
    }
  };

  return (
    <ModalFrame
      title="เพื่อนบ้าน (Friends)"
      subtitle={
        user
          ? `เพื่อน ${overview.friends.length}/${overview.maxFriends} คน · รหัสของคุณ ${user.friendCode}`
          : 'เข้าสู่ระบบเพื่อเพิ่มเพื่อนสูงสุด 50 คนและเยี่ยมชมฟาร์มเพื่อน'
      }
      onClose={onClose}
      widthClass="max-w-2xl"
    >
      {!user ? (
        <div className="p-5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] text-center space-y-3">
          <Users className="w-10 h-10 text-[#6b4226] mx-auto" />
          <div className="font-bold text-sm text-[#3d2614]">
            กรุณาเข้าสู่ระบบเพื่อใช้งานระบบเพื่อนและการเยี่ยมชมฟาร์ม
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAccount();
            }}
            className="green-btn px-5 py-2 rounded-xl text-sm font-bold text-white cursor-pointer"
          >
            เข้าสู่ระบบ / สร้างบัญชี
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'friends', label: `เพื่อน (${overview.friends.length}/${overview.maxFriends})` },
              { id: 'search', label: 'ค้นหา/เพิ่มเพื่อน' },
              { id: 'requests', label: `คำขอ (${overview.incoming.length})` },
              { id: 'blocked', label: `บล็อก (${overview.blocked.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 cursor-pointer ${
                  tab === t.id
                    ? 'bg-[#f5b638] border-[#6b4226] text-[#3d2614]'
                    : 'bg-[#f0e2c6] border-[#c4a173] text-[#6b472a]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="py-8 text-center text-xs text-[#7a5638]">กำลังโหลดข้อมูลเพื่อน...</div>
          ) : tab === 'friends' ? (
            <div className="space-y-2">
              {overview.friends.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#7a5638]">
                  ยังไม่มีเพื่อน ลองไปที่แท็บ “ค้นหา/เพิ่มเพื่อน” เพื่อเพิ่มเพื่อนบ้านตัวอย่าง (SV-SUN1, SV-BERR) ได้ทันที!
                </div>
              ) : (
                overview.friends.map((f) => (
                  <div
                    key={f.id}
                    className="p-3 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#3d2614] truncate flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            f.online ? 'bg-[#22c55e]' : 'bg-[#b8a586]'
                          }`}
                          title={f.online ? 'ออนไลน์' : 'ออฟไลน์'}
                        />
                        <span className="truncate">{f.displayName}</span>
                        <span className="text-[11px] font-mono text-[#7a5638]">({f.friendCode})</span>
                        {f.isNpc ? (
                          <span className="px-1.5 py-0.5 rounded bg-[#fef3c7] border border-[#d97706] text-[#92400e] text-[9px] font-bold shrink-0">
                            NPC
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-[#755032]">
                        {f.farmName} · LV.{f.level}{f.id === 'npc_lung_mommaem' ? ' · แผงสุ่มใหม่ทุก 30 นาที · โตเองถึง LV.99' : f.online ? ' · ออนไลน์' : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleVisit(f)}
                        className="green-btn px-2.5 py-1.5 rounded-lg text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> เยี่ยมชม
                      </button>
                      {f.id !== 'npc_lung_mommaem' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleRemove(f)}
                            title="ลบเพื่อน"
                            className="p-1.5 rounded-lg bg-[#f0e2c6] border border-[#b58955] text-[#6e492c] hover:bg-[#ffe3e3] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBlock(f.id, f.displayName)}
                            title="บล็อก"
                            className="p-1.5 rounded-lg bg-[#ffe3e3] border border-[#c9534d] text-[#8c1f19] cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : tab === 'search' ? (
            <div className="space-y-2.5">
              <div className="flex gap-2">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  placeholder="ค้นหาชื่อฟาร์ม / ชื่อผู้เล่น / รหัสเพื่อน (เช่น SV-SUN1)"
                  className="flex-1 px-3 py-1.5 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-xs text-[#3d2614]"
                />
                <button
                  type="button"
                  onClick={handleSearch}
                  className="wood-btn px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" /> ค้นหา
                </button>
              </div>
              <div className="space-y-2">
                {results.map((r) => {
                  const isFriend = overview.friends.some((f) => f.id === r.id);
                  const sent = overview.outgoing.some((o) => o.toUserId === r.id);
                  return (
                    <div
                      key={r.id}
                      className="p-2.5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-[#3d2614] truncate">
                          {r.displayName} <span className="font-mono text-[#7a5638]">({r.friendCode})</span>
                        </div>
                        <div className="text-[11px] text-[#755032]">
                          {r.farmName} · LV.{r.level}
                        </div>
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        {r.isNpc ? (
                          <button
                            type="button"
                            onClick={() => handleVisit(r)}
                            className="wood-btn px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> ชมฟาร์ม
                          </button>
                        ) : null}
                        <button
                          type="button"
                          disabled={isFriend || sent}
                          onClick={() => handleAdd(r)}
                          className="green-btn px-2.5 py-1 rounded-lg text-[11px] font-bold text-white cursor-pointer disabled:opacity-45"
                        >
                          {isFriend ? 'เป็นเพื่อนแล้ว' : sent ? 'ส่งคำขอแล้ว' : '+ เพิ่มเพื่อน'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : tab === 'requests' ? (
            <div className="space-y-3">
              <div>
                <div className="text-xs font-bold text-[#4a2e16] mb-1.5">คำขอขาเข้า ({overview.incoming.length})</div>
                {overview.incoming.length === 0 ? (
                  <div className="text-xs text-[#7a5638]">ไม่มีคำขอขาเข้า</div>
                ) : (
                  <div className="space-y-1.5">
                    {overview.incoming.map((req) => (
                      <div
                        key={req.id}
                        className="p-2.5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex items-center justify-between gap-2"
                      >
                        <div className="text-xs">
                          <span className="font-bold text-[#3d2614]">{req.fromName}</span> ({req.fromFarmName})
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleRespond(req.id, 'accept')}
                            className="green-btn px-2.5 py-1 rounded-lg text-[11px] font-bold text-white cursor-pointer"
                          >
                            รับ
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRespond(req.id, 'decline')}
                            className="px-2.5 py-1 rounded-lg bg-[#e5d2b0] text-[11px] font-bold text-[#5c391b] cursor-pointer"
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
                  คำขอขาออก ({overview.outgoing.length}/{overview.maxOutgoingPending})
                </div>
                {overview.outgoing.length === 0 ? (
                  <div className="text-xs text-[#7a5638]">ไม่มีคำขอที่ส่งค้างไว้</div>
                ) : (
                  overview.outgoing.map((req) => (
                    <div key={req.id} className="p-2 rounded-lg bg-[#f3e5cb] text-xs text-[#5c391b]">
                      รอตอบรับจาก <strong>{req.toName}</strong> ({req.toCode})
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {overview.blocked.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#7a5638]">ไม่มีผู้ใช้ที่ถูกบล็อก</div>
              ) : (
                overview.blocked.map((b) => (
                  <div
                    key={b.id}
                    className="p-2.5 rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] flex items-center justify-between"
                  >
                    <div className="text-xs font-bold text-[#3d2614]">
                      {b.displayName} ({b.friendCode})
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUnblock(b.id)}
                      className="wood-btn px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer"
                    >
                      ปลดบล็อก
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </ModalFrame>
  );
};
