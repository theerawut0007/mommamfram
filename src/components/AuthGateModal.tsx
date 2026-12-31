import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  Eye,
  EyeOff,
  Heart,
  LogIn,
  LogOut,
  MapPin,
  Package,
  Shield,
  Sprout,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  isFirebaseConfigured,
  isValidPin,
  isValidUsername,
  normalizeUsername,
  sanitizeUsernameInput,
} from '../firebase/config';
import {
  FirebaseProfile,
  MarketPayoutDoc,
  RememberedAccount,
  checkUsernameAvailability,
  clearRememberedAccount,
  ensureFirebaseUserProfile,
  loadFarmFromFirebase,
  loadRememberedAccount,
  loginWithUsernamePin,
  registerWithUsernamePin,
  signInWithFirebaseGoogle,
  updateFirebaseProfileMeta,
} from '../game/firebase';
import { SaveState } from '../game/types';
import { CoinIcon, DiamondIcon } from './Icons';

// ---------- 6-Box Numeric PIN Input (Roblox-style) ----------

const SixDigitPinInput: React.FC<{
  value: string;
  onChange: (next: string) => void;
  showPin: boolean;
  onToggleShow: () => void;
  disabled?: boolean;
  idPrefix?: string;
}> = ({ value, onChange, showPin, onToggleShow, disabled, idPrefix = 'pin' }) => {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');

  const focusBox = (idx: number) => {
    const clamped = Math.max(0, Math.min(5, idx));
    refs.current[clamped]?.focus();
    refs.current[clamped]?.select();
  };

  const handleDigitChange = (idx: number, raw: string) => {
    const onlyDigits = raw.replace(/\D/g, '');
    if (!onlyDigits) {
      const next = digits.slice();
      next[idx] = '';
      onChange(next.join('').slice(0, 6));
      return;
    }
    const next = digits.slice();
    let cursor = idx;
    for (const ch of onlyDigits) {
      if (cursor > 5) break;
      next[cursor] = ch;
      cursor += 1;
    }
    const joined = next.join('').slice(0, 6);
    onChange(joined);
    if (cursor <= 5) {
      focusBox(cursor);
    } else {
      refs.current[5]?.blur();
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      e.preventDefault();
      const next = digits.slice();
      next[idx - 1] = '';
      onChange(next.join(''));
      focusBox(idx - 1);
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      e.preventDefault();
      focusBox(idx - 1);
    } else if (e.key === 'ArrowRight' && idx < 5) {
      e.preventDefault();
      focusBox(idx + 1);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    if (pasted.length >= 6) {
      refs.current[5]?.focus();
    } else {
      focusBox(pasted.length);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold text-[#5c391b]">รหัส PIN ตัวเลข 6 หลัก</span>
        <button
          type="button"
          onClick={onToggleShow}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#144c6e] hover:underline cursor-pointer"
        >
          {showPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {showPin ? 'ซ่อน PIN' : 'แสดง PIN'}
        </button>
      </div>
      <div className="grid grid-cols-6 gap-2" data-testid={`${idPrefix}-boxes`}>
        {digits.map((d, idx) => (
          <input
            key={idx}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            type={showPin ? 'text' : 'password'}
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            disabled={disabled}
            autoComplete={idx === 0 ? 'off' : 'one-time-code'}
            aria-label={`หลักที่ ${idx + 1}`}
            value={d}
            onChange={(e) => handleDigitChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            className={`w-full h-12 rounded-xl border-2 text-center text-xl font-display font-bold outline-none transition-colors ${
              d
                ? 'bg-[#fff3cf] border-[#6b4226] text-[#3d2614]'
                : 'bg-[#fffdf7] border-[#c4a173] text-[#3d2614]'
            } focus:border-[#2f7c4f] focus:ring-2 focus:ring-[#2f7c4f]/25`}
          />
        ))}
      </div>
    </div>
  );
};

// ---------- Unified Login / Register / User Profile Modal ----------

export const AuthGateModal: React.FC<{
  mode: 'startup' | 'modal';
  profile: FirebaseProfile | null;
  farmState: SaveState;
  pendingPayouts: MarketPayoutDoc[];
  busyExternal?: boolean;
  onClose: () => void;
  onContinueGuest?: () => void;
  onAuthenticated: (profile: FirebaseProfile, cloudState: Partial<SaveState> | null, isNewAccount: boolean) => void;
  onProfileUpdated: (profile: FirebaseProfile) => void;
  onClaimPayout: (listingId: string) => void;
  onLogout: () => void;
  onOpenAdmin?: () => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}> = ({
  mode,
  profile,
  farmState,
  pendingPayouts,
  busyExternal,
  onClose,
  onContinueGuest,
  onAuthenticated,
  onProfileUpdated,
  onClaimPayout,
  onLogout,
  onOpenAdmin,
  onToast,
}) => {
  const [view, setView] = useState<'login' | 'register'>('login');
  const [remembered, setRemembered] = useState<RememberedAccount | null>(() => loadRememberedAccount());
  const [username, setUsername] = useState<string>(() => loadRememberedAccount()?.username || '');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [displayName, setDisplayName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Profile editor fields
  const [editName, setEditName] = useState(profile?.displayName || '');
  const [editFarm, setEditFarm] = useState(profile?.farmName || '');

  useEffect(() => {
    setEditName(profile?.displayName || '');
    setEditFarm(profile?.farmName || '');
  }, [profile]);

  // Debounced live username uniqueness check during registration
  useEffect(() => {
    if (profile || view !== 'register') {
      setUsernameStatus('idle');
      return;
    }
    const clean = normalizeUsername(username);
    if (!isValidUsername(clean) || !isFirebaseConfigured) {
      setUsernameStatus('idle');
      return;
    }
    setUsernameStatus('checking');
    const timer = window.setTimeout(async () => {
      const ok = await checkUsernameAvailability(clean);
      setUsernameStatus(ok ? 'available' : 'taken');
    }, 350);
    return () => window.clearTimeout(timer);
  }, [username, view, profile]);

  const handleForgetRemembered = () => {
    clearRememberedAccount();
    setRemembered(null);
    setUsername('');
    setPin('');
    onToast('ลบบัญชีที่จดจำออกจากเครื่องนี้แล้ว', 'ok');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanUser = normalizeUsername(username);
    if (!isValidUsername(cleanUser)) {
      setError('Username ต้องเป็นภาษาอังกฤษ a-z, ตัวเลข 0-9 หรือ _ (3–16 ตัวอักษร)');
      return;
    }
    if (!isValidPin(pin)) {
      setError('PIN ต้องเป็นตัวเลข 6 หลักเท่านั้น (PIN must be exactly 6 digits)');
      return;
    }
    setBusy(true);
    const res = await loginWithUsernamePin({
      username: cleanUser,
      pin,
      rememberMe,
      fallbackFarmState: farmState,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setPin('');
    setRemembered(loadRememberedAccount());
    onAuthenticated(res.profile, res.cloudState, false);
    onToast(`ยินดีต้อนรับกลับ @${res.profile.username}!`, 'gold');
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanUser = normalizeUsername(username);
    if (!isValidUsername(cleanUser)) {
      setError('Username ต้องเป็นภาษาอังกฤษ a-z, ตัวเลข 0-9 หรือ _ (3–16 ตัวอักษร)');
      return;
    }
    if (usernameStatus === 'taken') {
      setError('ชื่อผู้ใช้นี้ถูกใช้ไปแล้ว (Username already taken)');
      return;
    }
    if (!isValidPin(pin)) {
      setError('PIN ต้องเป็นตัวเลข 6 หลักเท่านั้น (PIN must be exactly 6 digits)');
      return;
    }
    setBusy(true);
    const res = await registerWithUsernamePin({
      username: cleanUser,
      pin,
      displayName: displayName.trim() || cleanUser,
      farmName: farmName.trim() || `ฟาร์มของ ${displayName.trim() || cleanUser}`,
      rememberMe,
      initialFarmState: farmState,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setPin('');
    setRemembered(loadRememberedAccount());
    onAuthenticated(res.profile, null, true);
    onToast(`สร้างบัญชี @${res.profile.username} สำเร็จ!`, 'gold');
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await signInWithFirebaseGoogle();
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const nextProfile = await ensureFirebaseUserProfile(res.user, farmState);
      const cloudState = await loadFarmFromFirebase(res.user.uid).catch(() => null);
      onAuthenticated(nextProfile, cloudState, false);
      onToast(
        nextProfile.isAdmin
          ? `เข้าสู่ระบบด้วย Google สำเร็จ (สิทธิ์แอดมิน Firebase)`
          : `เข้าสู่ระบบด้วย Google สำเร็จ!`,
        'gold'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMeta = async () => {
    if (!profile) return;
    setBusy(true);
    try {
      const updated = await updateFirebaseProfileMeta(profile, editName, editFarm);
      onProfileUpdated(updated);
      onToast('อัปเดตโปรไฟล์เรียบร้อย!', 'gold');
    } catch {
      onToast('อัปเดตโปรไฟล์ไม่สำเร็จ', 'warn');
    } finally {
      setBusy(false);
    }
  };

  const copyFriendCode = (code: string) => {
    navigator.clipboard?.writeText(code).then(
      () => onToast('คัดลอกรหัสเพื่อนแล้ว!', 'ok'),
      () => onToast('ไม่สามารถคัดลอกได้', 'warn')
    );
  };

  const totalPayoutCoins = pendingPayouts.reduce((sum, p) => sum + (p.amount || 0), 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1c1007]/60 pointer-events-auto"
      onClick={(e) => {
        if (mode === 'modal' && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={profile ? 'โปรไฟล์ผู้ใช้' : 'เข้าสู่ระบบ Sunnyvale Farm'}
        className="wood-panel rounded-3xl w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#ead5ae] border-b-2 border-[#b58453] shrink-0">
          <div className="min-w-0 pr-2">
            <h2 className="text-base sm:text-lg font-bold text-[#3d2614] leading-tight truncate">
              {profile ? 'โปรไฟล์ชาวสวน' : 'Sunnyvale Farm ออนไลน์'}
            </h2>
            <p className="text-[11px] text-[#6e492c]">
              {profile
                ? `@${profile.username} · เชื่อมต่อเซฟคลาวด์แล้ว`
                : 'ล็อกอินด้วย Username + PIN 6 หลัก (ไม่ต้องใช้อีเมล)'}
            </p>
          </div>
          {mode === 'modal' ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง"
              className="w-8 h-8 rounded-lg bg-[#d9534f] border-2 border-[#6e1f1c] text-white flex items-center justify-center hover:brightness-110 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4 stroke-[3]" />
            </button>
          ) : null}
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto farm-scroll flex-1">
          {profile ? (
            /* ---------- USER PROFILE POPUP ---------- */
            <div className="space-y-3.5">
              {/* Top Stats Card */}
              <div className="p-3.5 rounded-2xl bg-[#fff8ea] border-2 border-[#c8a372] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-[#2f7c4f] border-2 border-[#1b4a2f] text-white font-display font-bold text-lg flex items-center justify-center shrink-0">
                      {profile.displayName.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#3d2614] truncate flex items-center gap-1.5">
                        <span className="truncate">{profile.displayName}</span>
                        {profile.isAdmin ? (
                          <span className="px-1.5 py-0.5 rounded bg-[#3b2f63] text-[#ffde7a] text-[9px] font-bold shrink-0">
                            ADMIN
                          </span>
                        ) : null}
                      </div>
                      <div className="text-xs font-mono text-[#755032]">@{profile.username}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyFriendCode(profile.friendCode)}
                    className="px-2.5 py-1 rounded-lg bg-[#e3f4ff] border border-[#3d7ea6] text-[#144c6e] font-mono text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {profile.friendCode} <Copy className="w-3 h-3" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                  <div className="p-2 rounded-xl bg-[#f5ead4] border border-[#d6b990] text-center">
                    <div className="text-[10px] font-bold text-[#755032]">เลเวลฟาร์ม</div>
                    <div className="text-sm font-display font-bold text-[#3d2614]">LV.{farmState.level}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#f5ead4] border border-[#d6b990] text-center">
                    <div className="text-[10px] font-bold text-[#755032] flex items-center justify-center gap-1">
                      <Heart className="w-3 h-3 text-[#e11d48]" /> ถูกใจ
                    </div>
                    <div className="text-sm font-display font-bold text-[#9f1239] tabular-nums">{profile.likesCount}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#f5ead4] border border-[#d6b990] text-center">
                    <div className="text-[10px] font-bold text-[#755032] flex items-center justify-center gap-1">
                      <Package className="w-3 h-3 text-[#2f7c4f]" /> ออเดอร์
                    </div>
                    <div className="text-sm font-display font-bold text-[#1f5c39] tabular-nums">
                      {farmState.stats?.ordersCompleted || 0}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#f5ead4] border border-[#d6b990] text-center">
                    <div className="text-[10px] font-bold text-[#755032] flex items-center justify-center gap-1">
                      <Sprout className="w-3 h-3 text-[#4d9c3f]" /> เก็บเกี่ยว
                    </div>
                    <div className="text-sm font-display font-bold text-[#286614] tabular-nums">
                      {farmState.stats?.harvests || 0}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#f5ead4] border border-[#d6b990] text-center">
                    <div className="text-[10px] font-bold text-[#755032] flex items-center justify-center gap-1">
                      <MapPin className="w-3 h-3 text-[#d97706]" /> พื้นที่
                    </div>
                    <div className="text-sm font-display font-bold text-[#8a5500] tabular-nums">
                      {(farmState.unlockedZones || ['starter']).length}/5
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#f5ead4] border border-[#d6b990] text-center">
                    <div className="text-[10px] font-bold text-[#755032] flex items-center justify-center gap-1">
                      <Calendar className="w-3 h-3 text-[#5c391b]" /> สมัครเมื่อ
                    </div>
                    <div className="text-[11px] font-bold text-[#3d2614]">
                      {new Date(profile.createdAtMs || Date.now()).toLocaleDateString('th-TH', {
                        day: '2-digit',
                        month: 'short',
                        year: '2-digit',
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-4 pt-1 text-xs font-bold">
                  <span className="flex items-center gap-1 text-[#8a5500] tabular-nums">
                    <CoinIcon className="w-4 h-4" /> {Math.round(farmState.coins).toLocaleString()}
                  </span>
                  <span className="flex items-center gap-1 text-[#144c6e] tabular-nums">
                    <DiamondIcon className="w-4 h-4" /> {(farmState.diamonds || 0).toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Offline Market Payouts Claim Box */}
              {pendingPayouts.length > 0 ? (
                <div className="p-3 rounded-xl bg-[#fff3bf] border-2 border-[#c98700] space-y-2">
                  <div className="text-xs font-bold text-[#613d00]">
                    รายได้ค้างรับจากตลาดโลก ({pendingPayouts.length} รายการ · +{totalPayoutCoins.toLocaleString()} เหรียญ)
                  </div>
                  <div className="space-y-1.5 max-h-28 overflow-y-auto">
                    {pendingPayouts.map((p) => (
                      <div
                        key={p.listingId}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/90 border border-[#d6b990] text-[11px]"
                      >
                        <span className="text-[#3d2614] truncate">
                          {p.buyerName} ซื้อ {p.itemId} ×{p.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onClaimPayout(p.listingId)}
                          className="green-btn px-2 py-0.5 rounded-md text-white font-bold cursor-pointer shrink-0 tabular-nums"
                        >
                          รับ +{p.amount}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Edit Profile Meta */}
              <div className="space-y-2">
                <label className="block">
                  <span className="text-[11px] font-bold text-[#5c391b]">ชื่อแสดงผล</span>
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={40}
                    className="w-full mt-0.5 px-3 py-2 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-sm text-[#3d2614]"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-bold text-[#5c391b]">ชื่อฟาร์ม</span>
                  <input
                    value={editFarm}
                    onChange={(e) => setEditFarm(e.target.value)}
                    maxLength={50}
                    className="w-full mt-0.5 px-3 py-2 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-sm text-[#3d2614]"
                  />
                </label>
                <button
                  type="button"
                  disabled={busy || busyExternal}
                  onClick={handleSaveMeta}
                  className="wood-btn w-full py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  บันทึกชื่อแสดงผล / ชื่อฟาร์ม
                </button>
              </div>

              {/* Automatic Cloud Sync Notice */}
              <div className="px-3 py-2 rounded-xl bg-[#ecfdf5] border border-[#86efac] text-[11px] font-bold text-[#166534] text-center">
                ข้อมูลฟาร์มซิงค์และบันทึกขึ้นคลาวด์อัตโนมัติ
              </div>

              {/* Admin Panel Shortcut (only mounted when authenticated admin session is active) */}
              {onOpenAdmin ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAdmin();
                  }}
                  className="w-full py-2 rounded-xl bg-[#3b2f63] hover:bg-[#4b3c7e] text-[#ffde7a] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Shield className="w-4 h-4" /> เปิด Admin Panel
                </button>
              ) : null}

              {/* Logout */}
              <button
                type="button"
                disabled={busy || busyExternal}
                onClick={onLogout}
                className="w-full py-2 rounded-xl bg-[#ffe6e4] border-2 border-[#c9534d] text-[#8c1f19] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <LogOut className="w-4 h-4" /> ออกจากระบบ
              </button>
            </div>
          ) : (
            /* ---------- ROBLOX-INSPIRED LOGIN / REGISTER ---------- */
            <div className="space-y-3.5">
              {!isFirebaseConfigured ? (
                <div className="p-3 rounded-xl bg-[#fff3bf] border-2 border-[#c98700] text-[11px] font-bold text-[#613d00]">
                  โหมดทดสอบ (Demo/Offline): ยังไม่ได้ตั้งค่า Firebase ใน src/firebase/config.ts สามารถกด “เล่นแบบผู้เยี่ยมชม” เพื่อเล่นได้ทันที
                </div>
              ) : null}

              {/* Tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#e3cfa8] border border-[#b58453]">
                <button
                  type="button"
                  data-testid="auth-tab-login"
                  onClick={() => {
                    setView('login');
                    setError(null);
                    setPin('');
                  }}
                  className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    view === 'login'
                      ? 'bg-[#fff8ea] border-2 border-[#6b4226] text-[#3d2614] shadow-sm'
                      : 'text-[#6b472a] hover:text-[#3d2614]'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" /> เข้าสู่ระบบ
                </button>
                <button
                  type="button"
                  data-testid="auth-tab-register"
                  onClick={() => {
                    setView('register');
                    setError(null);
                    setPin('');
                  }}
                  className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    view === 'register'
                      ? 'bg-[#fff8ea] border-2 border-[#6b4226] text-[#3d2614] shadow-sm'
                      : 'text-[#6b472a] hover:text-[#3d2614]'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" /> สร้างบัญชีใหม่
                </button>
              </div>

              {/* Remembered Account Chip */}
              {view === 'login' && remembered ? (
                <div className="px-3 py-2 rounded-xl bg-[#e8f5e0] border-2 border-[#5c9e47] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setUsername(remembered.username)}
                    className="flex items-center gap-2 text-left min-w-0 cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4 text-[#286614] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold text-[#286614]">บัญชีที่จดจำไว้</div>
                      <div className="text-xs font-mono font-bold text-[#143d09] truncate">
                        @{remembered.username}
                        {remembered.displayName ? ` · ${remembered.displayName}` : ''}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={handleForgetRemembered}
                    title="ลืมบัญชีนี้"
                    className="px-2 py-1 rounded-lg bg-white/80 border border-[#8ab878] text-[10px] font-bold text-[#5c391b] hover:bg-[#ffe3e3] cursor-pointer shrink-0"
                  >
                    ลืมบัญชี
                  </button>
                </div>
              ) : null}

              {error ? (
                <div
                  data-testid="auth-error"
                  className="px-3 py-2 rounded-xl bg-[#ffe3e3] border-2 border-[#c94a44] text-xs font-bold text-[#7a1b16]"
                >
                  {error}
                </div>
              ) : null}

              {view === 'login' ? (
                <form onSubmit={handleLoginSubmit} noValidate className="space-y-3">
                  <label className="block">
                    <span className="text-[11px] font-bold text-[#5c391b]">Username (a-z, 0-9, _ ความยาว 3–16)</span>
                    <input
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      maxLength={16}
                      placeholder="เช่น sunny_farm"
                      value={username}
                      onChange={(e) => setUsername(sanitizeUsernameInput(e.target.value))}
                      className="w-full mt-0.5 px-3 py-2.5 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-base sm:text-sm font-mono text-[#3d2614] focus:border-[#2f7c4f] outline-none"
                    />
                  </label>

                  <SixDigitPinInput
                    value={pin}
                    onChange={setPin}
                    showPin={showPin}
                    onToggleShow={() => setShowPin((s) => !s)}
                    disabled={busy}
                    idPrefix="login-pin"
                  />

                  <label className="flex items-center gap-2 cursor-pointer select-none pt-0.5">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 accent-[#2f7c4f] rounded cursor-pointer"
                    />
                    <span className="text-xs font-bold text-[#4a2e16]">
                      จดจำบัญชีนี้ไว้ (เข้าเกมครั้งต่อไปอัตโนมัติ)
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={busy || !isFirebaseConfigured}
                    data-testid="btn-auth-login-submit"
                    className="green-btn w-full py-2.5 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <LogIn className="w-4 h-4" />
                    {busy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegisterSubmit} noValidate className="space-y-3">
                  <label className="block">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#5c391b]">Username (3–16 ตัวอักษร a-z, 0-9, _)</span>
                      {usernameStatus === 'checking' ? (
                        <span className="text-[10px] font-bold text-[#755032]">กำลังตรวจสอบ...</span>
                      ) : usernameStatus === 'available' ? (
                        <span className="text-[10px] font-bold text-[#1f6e33] flex items-center gap-0.5">
                          <Check className="w-3 h-3" /> ใช้ได้
                        </span>
                      ) : usernameStatus === 'taken' ? (
                        <span className="text-[10px] font-bold text-[#b91c1c]">ถูกใช้ไปแล้ว</span>
                      ) : null}
                    </div>
                    <input
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      maxLength={16}
                      placeholder="เช่น farmer_th"
                      value={username}
                      onChange={(e) => setUsername(sanitizeUsernameInput(e.target.value))}
                      className={`w-full mt-0.5 px-3 py-2.5 rounded-xl bg-[#fffdf7] border-2 text-base sm:text-sm font-mono text-[#3d2614] outline-none ${
                        usernameStatus === 'taken'
                          ? 'border-[#dc2626]'
                          : usernameStatus === 'available'
                            ? 'border-[#16a34a]'
                            : 'border-[#c4a173] focus:border-[#2f7c4f]'
                      }`}
                    />
                  </label>

                  <SixDigitPinInput
                    value={pin}
                    onChange={setPin}
                    showPin={showPin}
                    onToggleShow={() => setShowPin((s) => !s)}
                    disabled={busy}
                    idPrefix="reg-pin"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      maxLength={40}
                      placeholder="ชื่อแสดงผล (ไม่บังคับ)"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-xs text-[#3d2614]"
                    />
                    <input
                      type="text"
                      maxLength={50}
                      placeholder="ชื่อฟาร์ม (ไม่บังคับ)"
                      value={farmName}
                      onChange={(e) => setFarmName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#fffdf7] border-2 border-[#c4a173] text-xs text-[#3d2614]"
                    />
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 accent-[#2f7c4f] rounded cursor-pointer"
                    />
                    <span className="text-xs font-bold text-[#4a2e16]">จดจำบัญชีนี้ไว้บนเครื่องนี้</span>
                  </label>

                  <button
                    type="submit"
                    disabled={busy || !isFirebaseConfigured || usernameStatus === 'taken'}
                    data-testid="btn-auth-register-submit"
                    className="green-btn w-full py-2.5 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <UserPlus className="w-4 h-4" />
                    {busy ? 'กำลังสร้างบัญชี...' : 'สร้างบัญชีออนไลน์'}
                  </button>
                </form>
              )}

              {/* Google Sign-In & Guest / Offline Option */}
              <div className="pt-2 border-t border-[#d8be92] flex flex-col gap-2">
                {isFirebaseConfigured ? (
                  <button
                    type="button"
                    disabled={busy}
                    data-testid="btn-auth-google"
                    onClick={handleGoogleSignIn}
                    className="w-full py-2 rounded-xl bg-[#fffdf7] hover:bg-[#f3f6ff] border-2 border-[#4285f4] text-[#1d4ed8] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <LogIn className="w-3.5 h-3.5" /> เข้าสู่ระบบด้วย Google (สำหรับแอดมิน / คลาวด์)
                  </button>
                ) : null}
                <button
                  type="button"
                  data-testid="btn-auth-guest"
                  onClick={() => (onContinueGuest ? onContinueGuest() : onClose())}
                  className="wood-btn w-full py-2 rounded-xl text-xs font-bold cursor-pointer"
                >
                  เล่นแบบผู้เยี่ยมชม / ออฟไลน์ (Guest)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
