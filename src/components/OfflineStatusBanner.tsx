import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  WifiOff,
  RefreshCw,
  CheckCircle2,
  Download,
  Share,
  PlusSquare,
  X,
  HardDriveDownload,
} from 'lucide-react';
import { usePWAStatus } from '../hooks/usePWAStatus';
import {
  fadeDownVariants,
  mobileModalOpacityVariants,
  modalBackdropVariants,
  modalPanelVariants,
  reducedMotionVariants,
  SPRING_TACTILE,
  useCinematicMotion,
} from '../utils/motionSystem';

interface OfflineStatusBannerProps {
  userId?: string | null;
  watchlistCount: number;
  onManualSync?: () => void;
}

export const OfflineStatusBanner: React.FC<OfflineStatusBannerProps> = ({
  userId,
  watchlistCount,
  onManualSync,
}) => {
  const {
    isOnline,
    pendingSyncCount,
    isSyncing,
    justSyncedCount,
    cacheStats,
  } = usePWAStatus(userId, watchlistCount);
  const { prefersReducedMotion } = useCinematicMotion();
  const bannerVariants = prefersReducedMotion ? reducedMotionVariants : fadeDownVariants;

  const showBanner = !(isOnline && !isSyncing && pendingSyncCount === 0 && justSyncedCount === 0);

  return (
    <AnimatePresence initial={false}>
      {showBanner && (
        <motion.div
          key={!isOnline ? 'offline' : isSyncing || pendingSyncCount > 0 ? 'syncing' : 'synced'}
          variants={bannerVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="w-full px-4 sm:px-6 pt-2.5"
        >
          {!isOnline ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl px-4 py-2.5 border border-[#FECACA] dark:border-red-500/30 bg-[#FEF2F2] dark:bg-red-500/15 flex flex-wrap items-center justify-between gap-2 text-xs text-[#7F1D1D] dark:text-red-200 shadow-sm"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 rounded-xl bg-[#FEE2E2] dark:bg-red-500/20 border border-[#FECACA] dark:border-red-500/30 flex items-center justify-center text-[#DC2626] dark:text-[#ff8787] shrink-0">
                  <WifiOff className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <span className="font-semibold text-[#B91C1C] dark:text-red-300">Offline Mode</span>
                  <span className="text-[#4B5563] dark:text-[#d4d4d8] ml-1.5">
                    · Your Checklist ({cacheStats.watchlistTitlesCached} titles)
                    {cacheStats.viewedTitlesCached > 0
                      ? ` & ${cacheStats.viewedTitlesCached} viewed detail pages`
                      : ''}{' '}
                    are available from local cache.
                  </span>
                </div>
              </div>

              {pendingSyncCount > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-white dark:bg-[#1a1d26] border border-[#FECACA] dark:border-red-500/30 text-[11px] font-mono text-[#B91C1C] dark:text-red-300 shrink-0 tabular-nums">
                  {pendingSyncCount} change{pendingSyncCount === 1 ? '' : 's'} queued
                </span>
              )}
            </div>
          ) : isSyncing || pendingSyncCount > 0 ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl px-4 py-2.5 border border-[#BFDBFE] dark:border-sky-500/30 bg-[#EFF6FF] dark:bg-sky-500/15 flex items-center justify-between gap-3 text-xs text-[#1E3A8A] dark:text-sky-200 shadow-sm"
            >
              <div className="flex items-center gap-2.5">
                <RefreshCw className="w-3.5 h-3.5 text-[#2563EB] dark:text-sky-400 animate-spin shrink-0" />
                <span>
                  <strong className="font-semibold">Back online</strong> · Syncing{' '}
                  {pendingSyncCount} offline change{pendingSyncCount === 1 ? '' : 's'} to your cloud
                  account…
                </span>
              </div>
              {!isSyncing && onManualSync && (
                <button
                  type="button"
                  onClick={onManualSync}
                  className="px-3 py-1 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-[11px] font-semibold text-white transition-colors cursor-pointer active:scale-[0.97]"
                >
                  Sync Now
                </button>
              )}
            </div>
          ) : justSyncedCount > 0 ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl px-4 py-2 border border-[#BBF7D0] dark:border-emerald-500/30 bg-[#F0FDF4] dark:bg-emerald-500/15 flex items-center gap-2.5 text-xs text-[#166534] dark:text-emerald-200 shadow-sm"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] dark:text-emerald-400 shrink-0" />
              <span>
                Synced {justSyncedCount} offline change{justSyncedCount === 1 ? '' : 's'} to cloud.
              </span>
            </div>
          ) : null}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface PWAInstallButtonProps {
  compact?: boolean;
  sidebar?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  sidebar = false,
}) => {
  const { isInstallable, isInstalled, isIOS, installApp } = usePWAStatus();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const { prefersReducedMotion, isMobileViewport } = useCinematicMotion();

  if (isInstalled) {
    return null;
  }

  const renderInstallButton = (onClick: () => void, isIOSMode: boolean) => {
    const label = isIOSMode ? 'Install CineMax on iOS' : 'Install CineMax App';
    const Icon = isIOSMode ? HardDriveDownload : Download;

    if (sidebar) {
      return (
        <button
          type="button"
          onClick={onClick}
          aria-label={label}
          title={label}
          className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-[14px] font-medium text-[#1F2937] dark:text-[#d4d4d8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] hover:text-[#111827] dark:hover:text-white transition-colors whitespace-nowrap text-left cursor-pointer"
        >
          <span className="text-[#4B5563] dark:text-[#a1a1aa] shrink-0">
            <Icon className="w-[18px] h-[18px]" />
          </span>
          <span className="truncate">Install App</span>
        </button>
      );
    }

    return (
      <motion.button
        type="button"
        onClick={onClick}
        aria-label={label}
        title="Install CineMax for offline access & home screen launch"
        whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
        transition={SPRING_TACTILE}
        className={
          compact
            ? 'flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-[#374151] dark:text-[#d4d4d8] hover:text-[#111827] dark:hover:text-white bg-[#F3F4F6] dark:bg-[#1f222d] hover:bg-[#E5E7EB] dark:hover:bg-[#272b38] border border-[#E5E7EB] dark:border-white/10 rounded-full shrink-0 transition-colors cursor-pointer'
            : 'flex items-center justify-center gap-2 w-full px-3.5 py-2.5 rounded-xl bg-[#FEF2F2] dark:bg-red-500/15 hover:bg-[#FEE2E2] dark:hover:bg-red-500/25 border border-[#FECACA] dark:border-red-500/30 text-xs font-semibold text-[#DC2626] dark:text-[#ff8787] transition-colors cursor-pointer'
        }
      >
        <Icon className="w-4 h-4 text-[#E11D2E] shrink-0" />
        <span>Install App</span>
      </motion.button>
    );
  };

  if (isInstallable) {
    return renderInstallButton(installApp, false);
  }

  if (isIOS) {
    return (
      <>
        {renderInstallButton(() => setShowIOSGuide(true), true)}

        <AnimatePresence>
          {showIOSGuide && (
            <motion.div
              variants={prefersReducedMotion ? reducedMotionVariants : modalBackdropVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 backdrop-blur-sm p-4 pointer-events-auto"
            >
              <motion.div
                variants={
                  prefersReducedMotion
                    ? reducedMotionVariants
                    : isMobileViewport
                    ? mobileModalOpacityVariants
                    : modalPanelVariants
                }
                initial="hidden"
                animate="visible"
                exit="exit"
                className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#161820] border border-[#E5E7EB] dark:border-white/10 p-6 shadow-2xl space-y-4 text-[#111827] dark:text-[#f4f4f5]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#FEF2F2] dark:bg-red-500/15 border border-[#FECACA] dark:border-red-500/30 flex items-center justify-center text-[#E11D2E]">
                      <Download className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#111827] dark:text-[#f4f4f5]">Install CineMax on iOS</h3>
                      <p className="text-xs text-[#6B7280] dark:text-[#a1a1aa]">Offline Checklist &amp; Full-Screen App</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide(false)}
                    className="p-1.5 rounded-full text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-white hover:bg-[#F3F4F6] dark:hover:bg-white/10 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3 text-xs text-[#374151] dark:text-[#d4d4d8] bg-[#F5F6F8] dark:bg-[#1c1f2a] border border-[#E5E7EB] dark:border-white/[0.08] rounded-2xl p-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-white dark:bg-[#12141b] border border-[#E5E7EB] dark:border-white/10 flex items-center justify-center text-[#E11D2E] shrink-0">
                      <Share className="w-3.5 h-3.5" />
                    </span>
                    <span>
                      1. Tap the <strong className="text-[#111827] dark:text-white">Share</strong> button in your Safari
                      toolbar.
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-white dark:bg-[#12141b] border border-[#E5E7EB] dark:border-white/10 flex items-center justify-center text-[#E11D2E] shrink-0">
                      <PlusSquare className="w-3.5 h-3.5" />
                    </span>
                    <span>
                      2. Scroll down and select{' '}
                      <strong className="text-[#111827] dark:text-white">Add to Home Screen</strong>.
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="w-full py-2.5 rounded-full bg-[#E11D2E] hover:bg-[#C81525] text-white font-semibold text-xs transition-colors cursor-pointer active:scale-[0.98]"
                >
                  Got It
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );
  }

  return null;
};
