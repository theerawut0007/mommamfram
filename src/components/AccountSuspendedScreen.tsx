import React, { useEffect, useState } from 'react';
import { Ban, Clock, LogIn } from 'lucide-react';
import { formatBanRemaining, isBanActive, type BanInfo } from '../shared/adminAuth';

export const AccountSuspendedScreen: React.FC<{
  ban: BanInfo;
  lang?: 'th' | 'en';
  onExpired?: () => void;
  onReturnToLogin?: () => void;
}> = ({ ban, lang = 'th', onExpired, onReturnToLogin }) => {
  const en = lang === 'en';
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      if (!isBanActive(ban.isBanned, ban.banExpiresAt, t)) {
        window.clearInterval(id);
        onExpired?.();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [ban.isBanned, ban.banExpiresAt, onExpired]);

  const remainingText = formatBanRemaining(ban.banExpiresAt, nowMs, lang);
  const isPermanent = !ban.banExpiresAt || ban.banExpiresAt <= 0;

  return (
    <div
      data-testid="account-suspended-screen"
      role="alertdialog"
      aria-modal="true"
      className="fixed inset-0 z-[9995] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto"
    >
      <div className="w-full max-w-md bg-white rounded-2xl border border-red-200 shadow-2xl overflow-hidden text-slate-900">
        <div className="bg-red-600 px-5 py-4 text-white flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center shrink-0">
            <Ban className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold leading-tight">
              {en ? 'Account Suspended' : 'บัญชีถูกระงับการใช้งานชั่วคราว'}
            </h2>
            <p className="text-xs text-red-100">
              {en ? 'Gameplay and voice chat access blocked' : 'ปิดกั้นการเข้าเล่นและการสนทนาเสียง'}
            </p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-lg bg-red-50 border border-red-200 p-3.5 space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-red-700">
              {en ? 'Reason' : 'เหตุผลในการระงับบัญชี'}
            </div>
            <div className="text-sm font-medium text-red-950 break-words">
              {ban.banReason || (en ? 'Violation of community rules' : 'ละเมิดกติกาชุมชน')}
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 flex items-center gap-3">
            <Clock className="w-4 h-4 text-slate-600 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {en ? 'Remaining Duration' : 'ระยะเวลาคงเหลือ'}
              </div>
              <div className="text-sm font-bold text-slate-900 tabular-nums">
                {remainingText}
              </div>
              {!isPermanent && ban.banExpiresAt ? (
                <div className="text-[11px] text-slate-500 tabular-nums">
                  {en ? 'Lifts at' : 'ปลดระงับอัตโนมัติเมื่อ'}:{' '}
                  {new Date(ban.banExpiresAt).toLocaleString(en ? 'en-US' : 'th-TH')}
                </div>
              ) : null}
            </div>
          </div>

          {onReturnToLogin ? (
            <button
              type="button"
              data-testid="suspended-return-login-btn"
              onClick={onReturnToLogin}
              className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {en ? 'Back to Sign In' : 'กลับไปหน้าเข้าสู่ระบบ'}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};
