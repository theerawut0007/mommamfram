import React from 'react';
import { recordDebugLog } from '../game/phoneSocial';

interface State {
  hasError: boolean;
  message: string;
}

export class FirebaseErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อระบบ',
    };
  }

  public componentDidCatch(error: Error, errorInfo?: React.ErrorInfo) {
    const stack = [error?.stack, errorInfo?.componentStack].filter(Boolean).join('\n');
    recordDebugLog('error', error?.message || 'React ErrorBoundary caught an error', stack, 'ErrorBoundary');
    console.error('App ErrorBoundary caught:', error);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#f4ebd9] p-6">
          <div className="wood-panel max-w-md w-full rounded-2xl p-6 text-center space-y-3">
            <h2 className="text-lg font-bold text-[#3d2614]">เกิดข้อผิดพลาดชั่วคราว</h2>
            <p className="text-xs text-[#6e492c] break-words">
              ระบบไม่สามารถแสดงผลได้ตามปกติ กรุณารีโหลดหน้าเว็บเพื่อลองใหม่อีกครั้ง
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="green-btn px-5 py-2 rounded-xl text-sm font-bold text-white cursor-pointer"
            >
              รีโหลดเกม
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
