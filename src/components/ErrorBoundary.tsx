import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw, RefreshCw, Copy, Check } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  copied: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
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
    console.error('CineMax runtime error caught by ErrorBoundary:', error, errorInfo);
  }

  handleTryAgain = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      copied: false,
    });
  };

  handleReload = () => {
    window.location.reload();
  };

  handleCopyDetails = () => {
    const summary = [
      `CineMax Error: ${this.state.error?.message || 'Unknown error'}`,
      `Location: ${window.location.pathname}`,
      this.state.error?.stack ? `Stack:\n${this.state.error.stack}` : '',
      this.state.errorInfo?.componentStack
        ? `Component Stack:\n${this.state.errorInfo.componentStack}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    navigator.clipboard
      ?.writeText(summary)
      .then(() => {
        this.setState({ copied: true });
        window.setTimeout(() => this.setState({ copied: false }), 2000);
      })
      .catch(() => {
        // Ignore clipboard errors
      });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const errorMessage =
      this.state.error?.message || 'An unexpected rendering error occurred.';
    const errorStack = this.state.error?.stack || '';
    const componentStack = this.state.errorInfo?.componentStack || '';

    return (
      <div className="min-h-screen bg-[#f8f8fa] dark:bg-[#111218] text-[#111827] dark:text-[#f4f4f5] flex items-center justify-center p-4 sm:p-6 select-text">
        <div className="max-w-lg w-full bg-white dark:bg-[#161820] border border-[#E5E7EB] dark:border-white/[0.1] rounded-3xl p-6 sm:p-8 shadow-[0_18px_50px_-20px_rgba(15,23,42,0.18)] dark:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.75)] space-y-6">
          <div className="flex items-center justify-between gap-4">
            <span className="font-['Plus_Jakarta_Sans'] font-black tracking-[0.14em] text-base text-[#DC2626]">
              CINEMAX
            </span>
            <div className="w-10 h-10 rounded-2xl bg-[#DC2626]/10 border border-[#DC2626]/20 flex items-center justify-center text-[#DC2626] shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="font-['Plus_Jakarta_Sans'] text-xl sm:text-2xl font-bold text-[#111827] dark:text-[#f4f4f5] tracking-tight">
              Something went wrong while rendering CineMax.
            </h1>
            <p className="text-sm text-[#6B7280] dark:text-[#a1a1aa] leading-relaxed">
              Your saved watchlist and account data are safe. Try recovering this view or reload the app to continue.
            </p>
          </div>

          <details className="rounded-2xl border border-[#E5E7EB] dark:border-white/[0.09] bg-[#f8f8fa] dark:bg-[#111218] p-3.5 text-xs text-[#6B7280] dark:text-[#a1a1aa]">
            <summary className="cursor-pointer font-semibold text-[#374151] dark:text-[#d4d4d8] select-none">
              Technical error summary
            </summary>
            <div className="mt-3 space-y-2.5">
              <p className="font-mono text-[12px] text-[#b91c1c] dark:text-[#f87171] break-words">
                {errorMessage}
              </p>
              {(errorStack || componentStack) && (
                <pre className="p-3 rounded-xl bg-white dark:bg-[#0c0d12] border border-[#E5E7EB] dark:border-white/[0.08] text-[11px] font-mono text-[#374151] dark:text-[#a1a1aa] leading-relaxed whitespace-pre-wrap overflow-x-auto max-h-44">
                  {errorStack}
                  {componentStack ? `\n\nComponent trace:\n${componentStack}` : ''}
                </pre>
              )}
              <button
                type="button"
                onClick={this.handleCopyDetails}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-white transition-colors cursor-pointer"
              >
                {this.state.copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#16a34a] dark:text-[#4ade80]" />
                    <span>Copied details</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy details</span>
                  </>
                )}
              </button>
            </div>
          </details>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleTryAgain}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#b91c1c] text-white font-semibold text-sm transition-colors cursor-pointer shadow-sm"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Try Again</span>
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#f3f4f6] dark:bg-[#1f222d] hover:bg-[#e5e7eb] dark:hover:bg-[#2a2e3d] text-[#111827] dark:text-[#f4f4f5] border border-[#E5E7EB] dark:border-white/[0.1] font-semibold text-sm transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reload App</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export const StartupErrorBoundary = ErrorBoundary;
