import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface AdminErrorBoundaryProps {
  tabName: string;
  lang?: 'th' | 'en';
  onError?: (tabName: string, error: Error) => void;
  children: React.ReactNode;
}

interface AdminErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AdminErrorBoundary extends React.Component<
  AdminErrorBoundaryProps,
  AdminErrorBoundaryState
> {
  constructor(props: AdminErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): AdminErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error',
    };
  }

  componentDidCatch(error: Error): void {
    this.props.onError?.(this.props.tabName, error);
  }

  componentDidUpdate(prevProps: AdminErrorBoundaryProps): void {
    if (prevProps.tabName !== this.props.tabName && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      const en = this.props.lang === 'en';
      return (
        <div
          role="alert"
          data-testid="admin-tab-error-boundary"
          className="bg-red-50 border border-red-200 rounded-xl p-6 text-center space-y-3"
        >
          <div className="w-10 h-10 rounded-full bg-red-100 text-red-700 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-red-900">
              {en
                ? `Tab "${this.props.tabName}" encountered an error`
                : `แท็บ "${this.props.tabName}" เกิดข้อผิดพลาดในการแสดงผล`}
            </h3>
            <p className="text-xs text-red-700 max-w-md mx-auto break-words">
              {this.state.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-red-700 hover:bg-red-800 text-white text-xs font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {en ? 'Reload Tab' : 'โหลดแท็บใหม่'}
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
