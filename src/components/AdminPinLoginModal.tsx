import React, { useEffect, useRef, useState } from 'react';
import { Delete, KeyRound, Lock, Shield, X } from 'lucide-react';
import { adminPinLogin } from '../game/api';
import {
  ADMIN_MAX_FAILED_ATTEMPTS,
  ADMIN_PIN_LENGTH,
  ADMIN_VERIFICATION_PIN,
  AdminSessionMeta,
  applyFailedAttempt,
  clearStaleAdminPinCache,
  getLockoutRemainingSec,
  isValidAdminPin,
  loadAdminLockout,
  normalizeAdminPin,
  sanitizeAdminPin,
  saveAdminLockout,
  saveAdminSessionMeta,
  verifyAdminPinExact,
} from '../shared/adminAuth';

export const AdminPinLoginModal: React.FC<{
  lang: 'th' | 'en';
  onSuccess: (session: AdminSessionMeta) => void;
  onClose: () => void;
}> = ({ lang: initialLang, onSuccess, onClose }) => {
  const [lang, setLang] = useState<'th' | 'en'>(initialLang);
  const en = lang === 'en';

  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockout, setLockout] = useState(() => loadAdminLockout());
  const [remainingSec, setRemainingSec] = useState(() =>
    getLockoutRemainingSec(loadAdminLockout().lockedUntilMs)
  );
  const [debugCheck, setDebugCheck] = useState<{ entered: string; matched: boolean } | null>(null);

  const pinRef = useRef<HTMLInputElement>(null);
  const pinValueRef = useRef('');
  const locked = remainingSec > 0;

  useEffect(() => {
    clearStaleAdminPinCache();
    pinRef.current?.focus();
  }, []);

  useEffect(() => {
    if (lockout.lockedUntilMs <= Date.now()) {
      setRemainingSec(0);
      return;
    }
    const tick = () => {
      const rem = getLockoutRemainingSec(lockout.lockedUntilMs, Date.now());
      setRemainingSec(rem);
      if (rem <= 0) {
        const cleared = { failedAttempts: 0, lockedUntilMs: 0 };
        setLockout(cleared);
        saveAdminLockout(cleared);
        setError(null);
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [lockout.lockedUntilMs]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const syncPin = (raw: string) => {
    const next = sanitizeAdminPin(raw);
    pinValueRef.current = next;
    if (pinRef.current && pinRef.current.value !== next) {
      pinRef.current.value = next;
    }
    setPin(next);
    return next;
  };

  const handlePinChange = (raw: string) => {
    syncPin(raw);
    if (error && !locked) setError(null);
  };

  const handlePinPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (typeof pasted === 'string' && pasted.length > 0) {
      e.preventDefault();
      syncPin(pasted);
      if (error && !locked) setError(null);
    }
  };

  const handlePadDigit = (digit: string) => {
    if (locked || busy) return;
    const current = pinValueRef.current;
    if (current.length < ADMIN_PIN_LENGTH) {
      syncPin(current + digit);
      if (error) setError(null);
    }
    pinRef.current?.focus();
  };

  const handlePadBackspace = () => {
    if (locked || busy) return;
    syncPin(pinValueRef.current.slice(0, -1));
    pinRef.current?.focus();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (locked) return;

    const rawDomPin = pinRef.current?.value ?? '';
    const rawPin = rawDomPin || pinValueRef.current || pin;
    const cleanPin = normalizeAdminPin(rawPin);
    const pinMatched = verifyAdminPinExact(cleanPin, ADMIN_VERIFICATION_PIN);

    console.log(
      `[Admin PIN Check] Entered: "${cleanPin}" | Expected: "${ADMIN_VERIFICATION_PIN}"`
    );
    setDebugCheck({ entered: cleanPin, matched: pinMatched });

    if (!isValidAdminPin(cleanPin)) {
      setBusy(false);
      setError(
        en
          ? 'Please enter a 6-digit numeric PIN (0-9).'
          : 'กรุณากรอกรหัส PIN ตัวเลข 6 หลัก (0-9)'
      );
      pinRef.current?.focus();
      return;
    }

    if (pinMatched) {
      const cleared = { failedAttempts: 0, lockedUntilMs: 0 };
      setLockout(cleared);
      saveAdminLockout(cleared);
      setRemainingSec(0);
      setError(null);
      setBusy(false);
      syncPin('');

      const sessionMeta: AdminSessionMeta = {
        isAdminAuthenticated: true,
        role: 'admin',
        adminEmail: 'let009559@gmail.com',
        sessionExpiry: null,
      };
      // Immediately persist authenticated state in localStorage before switching views
      saveAdminSessionMeta(sessionMeta);
      // Fire-and-forget server sync so remote overview unlocks silently if reachable
      try {
        void adminPinLogin(cleanPin).catch(() => {});
      } catch {
        // Never block Admin access on background server sync failure
      }
      onSuccess(sessionMeta);
      return;
    }

    // Wrong 6-digit PIN — handle locally with zero network delay
    syncPin('');
    setBusy(false);
    const nextLock = applyFailedAttempt(lockout, Date.now());
    setLockout(nextLock);
    saveAdminLockout(nextLock);
    const attemptsRemaining = Math.max(0, ADMIN_MAX_FAILED_ATTEMPTS - nextLock.failedAttempts);
    if (nextLock.lockedUntilMs > Date.now()) {
      const rem = getLockoutRemainingSec(nextLock.lockedUntilMs, Date.now());
      setRemainingSec(rem);
      setError(
        en
          ? `Too many failed attempts. Locked for ${rem}s.`
          : `กรอกผิดครบ 3 ครั้ง ระบบถูกล็อกชั่วคราว ${rem} วินาที`
      );
    } else {
      setError(
        en
          ? `Invalid 6-digit PIN (${attemptsRemaining} attempt${attemptsRemaining === 1 ? '' : 's'} remaining).`
          : `รหัส PIN 6 หลักไม่ถูกต้อง (เหลือโอกาสอีก ${attemptsRemaining} ครั้ง)`
      );
    }
    pinRef.current?.focus();
  };

  return (
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center p-3 bg-slate-950/70 backdrop-blur-[2px] pointer-events-auto"
      data-testid="admin-pin-login-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-pin-login-title"
    >
      <div className="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-sm overflow-hidden text-slate-900">
        <header className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="admin-pin-login-title"
                className="text-sm font-semibold text-slate-900 leading-tight truncate"
              >
                {en ? 'Admin Login' : 'เข้าสู่ระบบแอดมิน'}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                {en ? 'Enter 6-digit Admin PIN' : 'กรอกรหัส PIN แอดมิน 6 หลัก'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="admin-pin-lang-toggle"
              onClick={() => setLang((prev) => (prev === 'th' ? 'en' : 'th'))}
              className="px-2 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-medium text-slate-700 cursor-pointer"
            >
              {lang === 'th' ? 'EN' : 'TH'}
            </button>
            <button
              type="button"
              data-testid="admin-pin-close-btn"
              onClick={onClose}
              aria-label={en ? 'Close' : 'ปิด'}
              className="p-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="p-4 space-y-3.5" noValidate>
          {locked ? (
            <div
              data-testid="admin-pin-lockout-banner"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 flex items-center gap-2.5"
            >
              <Lock className="w-5 h-5 shrink-0 text-red-600" />
              <div className="min-w-0">
                <div className="text-xs font-semibold">
                  {en ? 'Temporarily Locked' : 'ระบบถูกล็อกชั่วคราว'}
                </div>
                <div className="text-[11px] tabular-nums">
                  {en
                    ? `Try again in ${remainingSec} seconds.`
                    : `กรุณารอ ${remainingSec} วินาทีก่อนลองใหม่อีกครั้ง`}
                </div>
              </div>
            </div>
          ) : null}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="admin-portal-pin"
                className="block text-xs font-medium text-slate-700"
              >
                {en ? '6-Digit Admin PIN' : 'รหัส PIN แอดมิน 6 หลัก'}
              </label>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {pin.length}/{ADMIN_PIN_LENGTH}
              </span>
            </div>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={pinRef}
                id="admin-portal-pin"
                data-testid="admin-pin-code-input"
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={ADMIN_PIN_LENGTH}
                autoComplete="one-time-code"
                disabled={locked || busy}
                value={pin}
                onChange={(e) => handlePinChange(e.target.value)}
                onPaste={handlePinPaste}
                placeholder="••••••"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-base tracking-[0.45em] font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 disabled:bg-slate-100 disabled:text-slate-400"
              />
            </div>
            {/* 6-dot masked PIN indicator */}
            <div className="flex items-center justify-center gap-2.5 mt-2.5" aria-hidden="true">
              {Array.from({ length: ADMIN_PIN_LENGTH }, (_, idx) => (
                <span
                  key={idx}
                  className={`w-2.5 h-2.5 rounded-full transition-colors ${
                    idx < pin.length ? 'bg-slate-900' : 'bg-slate-200 border border-slate-300'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Compact numeric keypad */}
          <div className="grid grid-cols-3 gap-1.5 pt-0.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                disabled={locked || busy}
                onClick={() => handlePadDigit(d)}
                className="h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-sm font-semibold text-slate-800 cursor-pointer disabled:opacity-40"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              disabled={locked || busy || pin.length === 0}
              onClick={() => syncPin('')}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-600 cursor-pointer disabled:opacity-40"
            >
              {en ? 'Clear' : 'ล้าง'}
            </button>
            <button
              type="button"
              disabled={locked || busy}
              onClick={() => handlePadDigit('0')}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-sm font-semibold text-slate-800 cursor-pointer disabled:opacity-40"
            >
              0
            </button>
            <button
              type="button"
              disabled={locked || busy || pin.length === 0}
              onClick={handlePadBackspace}
              aria-label={en ? 'Backspace' : 'ลบ'}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer disabled:opacity-40"
            >
              <Delete className="w-4 h-4" />
            </button>
          </div>

          {debugCheck ? (
            <div
              data-testid="admin-pin-debug"
              className="px-2.5 py-1.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-mono text-slate-700 tabular-nums"
            >
              [PIN Check] Captured: &quot;{debugCheck.entered}&quot; ({debugCheck.entered.length}/6) ·{' '}
              <span className={debugCheck.matched ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
                {debugCheck.matched ? 'MATCH' : 'MISMATCH'}
              </span>
            </div>
          ) : null}

          {error && !locked ? (
            <div
              data-testid="admin-pin-error"
              role="alert"
              className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
            >
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            data-testid="admin-pin-submit-btn"
            disabled={locked || busy}
            className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {busy
              ? en
                ? 'Signing in...'
                : 'กำลังเข้าสู่ระบบ...'
              : locked
                ? en
                  ? `Locked (${remainingSec}s)`
                  : `ถูกล็อก (${remainingSec}s)`
                : en
                  ? 'Enter Admin Dashboard'
                  : 'เข้าสู่แผงควบคุมแอดมิน'}
          </button>
        </form>
      </div>
    </div>
  );
};
