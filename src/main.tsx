import React, { Component, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initServiceWorkerRegistration } from './hooks/usePWAStatus';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  copied: boolean;
}

export class StartupErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      copied: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ errorInfo });
    // Always log full error details to console so debugging is uninhibited
    console.error('CineMax Startup / Runtime Error caught by StartupErrorBoundary:', error, errorInfo);
  }

  handleCopy = () => {
    const text = [
      `CineMax Error: ${this.state.error?.message || 'Unknown error'}`,
      `Location: ${window.location.href}`,
      `User Agent: ${navigator.userAgent}`,
      `Stack:\n${this.state.error?.stack || ''}`,
      `Component Stack:\n${this.state.errorInfo?.componentStack || ''}`,
    ].join('\n\n');

    navigator.clipboard?.writeText(text).then(() => {
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 2000);
    }).catch(() => {
      // Fallback
    });
  };

  handleReload = () => {
    window.location.reload();
  };

  handleResetCacheAndReload = () => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // Ignore storage clear failure
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      const errorMessage = this.state.error?.message || 'An unexpected runtime error occurred.';
      const componentStack = this.state.errorInfo?.componentStack || '';
      const errorStack = this.state.error?.stack || '';

      return (
        <div className="min-h-screen bg-white text-[#111827] flex items-center justify-center p-4 sm:p-6 select-text">
          <div className="max-w-xl w-full bg-[#12151e] border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#E11D2E]/8 border border-[#E11D2E]/30 flex items-center justify-center text-[#E11D2E] shrink-0 text-xl font-bold">
                !
              </div>
              <div>
                <h1 className="text-xl font-bold text-[#111827] tracking-tight">CineMax Startup Notice</h1>
                <p className="text-sm text-[#6B7280] mt-1">
                  A client-side initialization or rendering error prevented this view from mounting properly.
                </p>
              </div>
            </div>

            <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#E11D2E]/90">
                Diagnostic Details
              </div>
              <p className="text-sm text-red-700 font-mono break-words">
                {errorMessage}
              </p>
              {(errorStack || componentStack) && (
                <details className="pt-2 text-xs text-[#6B7280] border-t border-[#E5E7EB]">
                  <summary className="cursor-pointer hover:text-[#1F2937] py-1 font-medium select-none">
                    View technical call stack
                  </summary>
                  <pre className="mt-2 p-3 bg-black/60 rounded-lg overflow-x-auto text-[11px] font-mono text-[#374151] leading-relaxed whitespace-pre-wrap max-h-48">
                    {errorStack}
                    {componentStack ? `\nComponent trace:\n${componentStack}` : ''}
                  </pre>
                </details>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="px-4 py-2.5 rounded-xl bg-[#E11D2E] hover:bg-[#E11D2E] text-white font-semibold text-sm transition-colors cursor-pointer shadow-md"
              >
                Reload CineMax
              </button>
              <button
                type="button"
                onClick={this.handleResetCacheAndReload}
                className="px-4 py-2.5 rounded-xl bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1F2937] border border-[#E5E7EB] font-medium text-sm transition-colors cursor-pointer"
              >
                Clear Local Cache & Reload
              </button>
              <button
                type="button"
                onClick={this.handleCopy}
                className="px-3 py-2.5 rounded-xl text-xs text-[#6B7280] hover:text-[#1F2937] transition-colors ml-auto cursor-pointer"
              >
                {this.state.copied ? '✓ Copied Details' : 'Copy Error Details'}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

function applyNativeAndroidSafeTopFallback(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const cap = (window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
  }).Capacitor;
  const isNative = Boolean(cap?.isNativePlatform?.());
  const isAndroid =
    cap?.getPlatform?.() === 'android' ||
    /android/i.test(window.navigator?.userAgent || '');
  if (!isNative || !isAndroid) return;

  const root = document.documentElement;
  const probe = document.createElement('div');
  probe.style.position = 'fixed';
  probe.style.top = '0';
  probe.style.left = '0';
  probe.style.visibility = 'hidden';
  probe.style.pointerEvents = 'none';
  probe.style.paddingTop = 'env(safe-area-inset-top, 0px)';
  document.body?.appendChild(probe);
  const measured = parseFloat(window.getComputedStyle(probe).paddingTop) || 0;
  probe.remove();

  if (measured <= 0) {
    root.style.setProperty('--cm-safe-top', '32px');
  } else {
    root.style.removeProperty('--cm-safe-top');
  }
}

initServiceWorkerRegistration();
applyNativeAndroidSafeTopFallback();
window.addEventListener('orientationchange', () => {
  window.setTimeout(applyNativeAndroidSafeTopFallback, 120);
});

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <React.StrictMode>
      <StartupErrorBoundary>
        <App />
      </StartupErrorBoundary>
    </React.StrictMode>
  );
}
