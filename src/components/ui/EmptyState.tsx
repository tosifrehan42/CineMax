import React from 'react';
import { Loader2, WifiOff, RefreshCw } from 'lucide-react';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  compact?: boolean;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  compact = false,
  className = '',
}) => (
  <div
    className={`flex flex-col items-center justify-center text-center rounded-2xl border border-[#ECEEF2] dark:border-white/[0.08] bg-[#F9FAFB] dark:bg-[#161820] ${
      compact ? 'py-7 px-4 gap-2' : 'py-12 sm:py-14 px-5 gap-2.5'
    } ${className}`}
  >
    <div
      className={`${
        compact ? 'w-10 h-10' : 'w-12 h-12'
      } rounded-full bg-white dark:bg-[#1f222d] border border-[#E5E7EB] dark:border-white/[0.1] shadow-[0_2px_8px_-2px_rgba(15,23,42,0.08)] dark:shadow-none flex items-center justify-center text-[#6B7280] dark:text-[#a1a1aa] mb-0.5`}
    >
      {icon}
    </div>
    <h3
      className={`font-['Plus_Jakarta_Sans'] font-bold text-[#111827] dark:text-[#f4f4f5] tracking-tight ${
        compact ? 'text-sm' : 'text-base sm:text-lg'
      }`}
    >
      {title}
    </h3>
    <p
      className={`text-[#6B7280] dark:text-[#a1a1aa] leading-relaxed ${
        compact ? 'text-xs max-w-xs' : 'text-xs sm:text-sm max-w-md'
      }`}
    >
      {description}
    </p>
    {(actionLabel || secondaryActionLabel) && (
      <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="cm-glass-control px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#b91c1c] text-white font-semibold text-xs transition-colors cursor-pointer shadow-sm"
          >
            {actionLabel}
          </button>
        )}
        {secondaryActionLabel && onSecondaryAction && (
          <button
            type="button"
            onClick={onSecondaryAction}
            className="cm-glass-control px-4 py-2 rounded-xl bg-white dark:bg-[#1f222d] hover:bg-[#F3F4F6] dark:hover:bg-[#272b38] text-[#111827] dark:text-[#f4f4f5] border border-[#E5E7EB] dark:border-white/[0.12] font-semibold text-xs transition-colors cursor-pointer"
          >
            {secondaryActionLabel}
          </button>
        )}
      </div>
    )}
  </div>
);

interface ColdStartStatusPillProps {
  message?: string;
  className?: string;
}

export const ColdStartStatusPill: React.FC<ColdStartStatusPillProps> = ({
  message = 'Waking up CineMax server… this can take a few seconds',
  className = '',
}) => (
  <div
    role="status"
    aria-live="polite"
    className={`cm-popover-enter inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white dark:bg-[#191c26] border border-[#E5E7EB] dark:border-white/[0.12] shadow-[0_6px_20px_-8px_rgba(15,23,42,0.16)] dark:shadow-[0_10px_28px_-10px_rgba(0,0,0,0.6)] text-xs font-medium text-[#374151] dark:text-[#d4d4d8] ${className}`}
  >
    <Loader2 className="w-3.5 h-3.5 text-[#DC2626] dark:text-[#fb7185] animate-spin shrink-0" />
    <span>{message}</span>
  </div>
);

interface RetryConnectionCardProps {
  title?: string;
  message?: string;
  onRetry: () => void;
  isRetrying?: boolean;
  className?: string;
}

export const RetryConnectionCard: React.FC<RetryConnectionCardProps> = ({
  title = 'Unable to reach CineMax server',
  message = 'The server may be waking up or your connection was interrupted. Please try again.',
  onRetry,
  isRetrying = false,
  className = '',
}) => (
  <div
    role="alert"
    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl border border-[#b91c1c]/20 dark:border-[#f87171]/25 bg-[#fef2f2] dark:bg-[#1d1418] ${className}`}
  >
    <div className="flex items-start gap-3 min-w-0">
      <div className="w-10 h-10 rounded-full bg-white dark:bg-[#2a191f] border border-[#b91c1c]/20 dark:border-[#f87171]/25 flex items-center justify-center text-[#b91c1c] dark:text-[#f87171] shrink-0">
        <WifiOff className="w-4 h-4" />
      </div>
      <div className="min-w-0">
        <h3 className="text-sm font-bold text-[#111827] dark:text-[#f4f4f5]">
          {title}
        </h3>
        <p className="text-xs text-[#6B7280] dark:text-[#a1a1aa] mt-0.5 leading-relaxed">
          {message}
        </p>
      </div>
    </div>
    <button
      type="button"
      onClick={onRetry}
      disabled={isRetrying}
      className="cm-glass-control inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#b91c1c] disabled:opacity-60 text-white font-semibold text-xs transition-colors cursor-pointer shrink-0"
    >
      <RefreshCw className={`w-3.5 h-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
      <span>{isRetrying ? 'Connecting…' : 'Retry Connection'}</span>
    </button>
  </div>
);
