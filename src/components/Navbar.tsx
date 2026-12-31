import React, { useState, useRef, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HomeHubMode, MediaItem, TabView, UserProfile } from '../types';
import { PWAInstallButton } from './OfflineStatusBanner';
import { usePWAStatus } from '../hooks/usePWAStatus';
import { useTheme } from '../hooks/useTheme';
import { CINEMATIC_EASE, useCinematicMotion } from '../utils/motionSystem';
import {
  Search,
  Home,
  Compass,
  Heart,
  User,
  Settings,
  Bell,
  ChevronDown,
  ChevronRight,
  Dice5,
  HardDrive,
  UploadCloud,
  ShieldCheck,
  LogIn,
  LogOut,
  KeyRound,
  MoreHorizontal,
  X,
  WifiOff,
  CheckCircle2,
  RefreshCw,
  Calendar,
  Play,
  Sun,
  Moon,
} from 'lucide-react';

export interface SidebarContinueItem {
  media: MediaItem;
  progressLabel: string;
}

export interface DesktopSidebarProps {
  currentTab: TabView;
  onTabChange: (tab: TabView, hubMode?: HomeHubMode) => void;
  watchlistCount: number;
  continueWatchingItems: SidebarContinueItem[];
  onSelectMedia: (media: MediaItem) => void;
  isAdmin?: boolean;
  notificationCount: number;
  isNotificationsOpen: boolean;
  onOpenSurprise: () => void;
  onOpenEstimator: () => void;
  onOpenImportCompleted: () => void;
  onToggleNotifications: () => void;
  onOpenAdmin: () => void;
}

const formatMiniThumb = (url?: string) => {
  const raw = (url || '').trim();
  if (!raw) return '';
  if (raw.includes('image.tmdb.org/t/p/')) {
    return raw.replace(/\/t\/p\/[^/]+\//, '/t/p/w185/');
  }
  return raw;
};

export const DesktopSidebar: React.FC<DesktopSidebarProps> = React.memo(
  ({
    currentTab,
    onTabChange,
    watchlistCount,
    continueWatchingItems,
    onSelectMedia,
    isAdmin = false,
    notificationCount,
    isNotificationsOpen,
    onOpenSurprise,
    onOpenEstimator,
    onOpenImportCompleted,
    onToggleNotifications,
    onOpenAdmin,
  }) => {
    const { isDark, toggleTheme } = useTheme();
    const primaryLinks: Array<{
      id: TabView;
      label: string;
      icon: React.ReactNode;
      active: boolean;
      count?: number;
      onClick: () => void;
    }> = [
      {
        id: 'home',
        label: 'Home',
        icon: <Home className="w-[18px] h-[18px]" />,
        active: currentTab === 'home',
        onClick: () => onTabChange('home', 'all'),
      },
      {
        id: 'discover',
        label: 'Explore',
        icon: <Compass className="w-[18px] h-[18px]" />,
        active: currentTab === 'discover',
        onClick: () => onTabChange('discover'),
      },
      {
        id: 'watchlist',
        label: 'Favorites',
        icon: <Heart className="w-[18px] h-[18px]" />,
        active: currentTab === 'watchlist',
        count: watchlistCount > 0 ? watchlistCount : undefined,
        onClick: () => onTabChange('watchlist'),
      },
    ];

    const accountLinks: Array<{
      id: string;
      label: string;
      icon: React.ReactNode;
      active: boolean;
      onClick: () => void;
    }> = [
      {
        id: 'profile',
        label: 'Profile',
        icon: <User className="w-[18px] h-[18px]" />,
        active: currentTab === 'profile',
        onClick: () => onTabChange('profile'),
      },
      {
        id: 'settings',
        label: 'Settings',
        icon: <Settings className="w-[18px] h-[18px]" />,
        active: false,
        onClick: () => onTabChange('profile'),
      },
    ];

    const tools: Array<{
      id: string;
      label: string;
      icon: React.ReactNode;
      active: boolean;
      dot?: boolean;
      isNotificationsTrigger?: boolean;
      onClick: () => void;
    }> = [
      {
        id: 'surprise',
        label: 'Surprise Me',
        icon: <Dice5 className="w-[18px] h-[18px]" />,
        active: false,
        onClick: onOpenSurprise,
      },
      {
        id: 'estimator',
        label: 'Quality & Size Estimator',
        icon: <HardDrive className="w-[18px] h-[18px]" />,
        active: currentTab === 'estimator',
        onClick: onOpenEstimator,
      },
      {
        id: 'import',
        label: 'Import Completed List',
        icon: <UploadCloud className="w-[18px] h-[18px]" />,
        active: false,
        onClick: onOpenImportCompleted,
      },
      {
        id: 'alerts',
        label: 'Upcoming & Sync Alerts',
        icon: <Bell className="w-[18px] h-[18px]" />,
        active: isNotificationsOpen,
        dot: notificationCount > 0,
        isNotificationsTrigger: true,
        onClick: onToggleNotifications,
      },
    ];

    if (isAdmin) {
      tools.push({
        id: 'admin',
        label: 'Admin Console',
        icon: <ShieldCheck className="w-[18px] h-[18px]" />,
        active: currentTab === 'admin',
        onClick: onOpenAdmin,
      });
    }

    return (
      <aside
        aria-label="Primary sidebar navigation"
        className="hidden lg:flex flex-col w-[228px] xl:w-[244px] shrink-0 cm-light-sidebar rounded-[24px] p-5 pb-6 lg:h-full lg:min-h-0 lg:overflow-y-auto cm-sidebar-scroll"
      >
        {/* Crisp Red Brand Wordmark */}
        <button
          type="button"
          onClick={() => onTabChange('home', 'all')}
          className="text-left mb-7 px-2 focus:outline-none group"
        >
          <span className="font-['Outfit'] text-[19px] font-extrabold tracking-[0.06em] uppercase text-[#E11D2E] group-hover:text-[#C81525] transition-colors whitespace-nowrap">
            CINEMAX
          </span>
        </button>

        {/* Primary Discovery Links */}
        <nav className="flex flex-col gap-1">
          {primaryLinks.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={link.onClick}
              className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2.5 rounded-xl text-[14px] font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] whitespace-nowrap ${
                link.active
                  ? 'text-[#E11D2E] dark:text-[#ff6b6b] font-semibold bg-[#FEF2F2] dark:bg-[#DC2626]/15'
                  : 'text-[#1F2937] dark:text-[#d4d4d8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] hover:text-[#111827] dark:hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className={link.active ? 'text-[#E11D2E] dark:text-[#ff6b6b]' : 'text-[#4B5563] dark:text-[#a1a1aa]'}>
                  {link.icon}
                </span>
                <span className="truncate">{link.label}</span>
              </span>
              {link.active ? (
                <span className="w-1.5 h-1.5 rounded-full bg-[#E11D2E] shrink-0" aria-hidden="true" />
              ) : link.count !== undefined ? (
                <span className="text-[11px] font-mono tabular-nums text-[#6B7280] dark:text-[#a1a1aa] bg-[#F3F4F6] dark:bg-white/[0.08] px-1.5 py-0.5 rounded-full">
                  {link.count > 99 ? '99+' : link.count}
                </span>
              ) : null}
            </button>
          ))}
        </nav>

        {/* Divider */}
        <div className="my-5 border-t border-[#E5E7EB] dark:border-white/[0.08]" />

        {/* Account Links */}
        <nav className="flex flex-col gap-1">
          {accountLinks.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={link.onClick}
              className={`w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-[14px] font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] whitespace-nowrap ${
                link.active
                  ? 'text-[#E11D2E] dark:text-[#ff6b6b] font-semibold bg-[#FEF2F2] dark:bg-[#DC2626]/15'
                  : 'text-[#1F2937] dark:text-[#d4d4d8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] hover:text-[#111827] dark:hover:text-white'
              }`}
            >
              <span className={link.active ? 'text-[#E11D2E] dark:text-[#ff6b6b]' : 'text-[#4B5563] dark:text-[#a1a1aa]'}>
                {link.icon}
              </span>
              <span>{link.label}</span>
            </button>
          ))}

          {/* Compact Light / Dark Mode Switch */}
          <button
            type="button"
            onClick={toggleTheme}
            role="switch"
            aria-checked={isDark}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2.5 rounded-xl text-[14px] font-medium text-[#1F2937] dark:text-[#d4d4d8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] hover:text-[#111827] dark:hover:text-white transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] whitespace-nowrap cursor-pointer"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="relative w-[18px] h-[18px] text-[#4B5563] dark:text-[#a1a1aa] shrink-0 flex items-center justify-center">
                <Sun
                  className={`w-[18px] h-[18px] absolute transition-[transform,opacity] duration-200 ease-out ${
                    isDark ? 'opacity-0 rotate-90 scale-75' : 'opacity-100 rotate-0 scale-100'
                  }`}
                />
                <Moon
                  className={`w-[18px] h-[18px] absolute transition-[transform,opacity] duration-200 ease-out ${
                    isDark ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 -rotate-90 scale-75'
                  }`}
                />
              </span>
              <span className="truncate">{isDark ? 'Dark Mode' : 'Light Mode'}</span>
            </span>
            <span
              className={`w-9 h-5 rounded-full p-0.5 flex items-center transition-colors duration-200 shrink-0 ${
                isDark ? 'bg-[#DC2626]' : 'bg-[#D1D5DB]'
              }`}
              aria-hidden="true"
            >
              <span
                className={`w-4 h-4 rounded-full bg-white shadow-xs transition-transform duration-200 ease-out ${
                  isDark ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </span>
          </button>
        </nav>

        {/* Divider */}
        <div className="my-5 border-t border-[#E5E7EB] dark:border-white/[0.08]" />

        {/* Tools Section (Relocated from Desktop Floating Dock) */}
        <div className="space-y-2">
          <h2 className="text-[13px] font-semibold text-[#111827] dark:text-[#f4f4f5] tracking-tight px-1">
            Tools
          </h2>
          <nav aria-label="Utility tools" className="flex flex-col gap-1">
            {tools.map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={tool.onClick}
                title={tool.label}
                aria-label={tool.label}
                data-notifications-trigger={tool.isNotificationsTrigger ? 'true' : undefined}
                className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2.5 rounded-xl text-[14px] font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] whitespace-nowrap text-left cursor-pointer ${
                  tool.active
                    ? 'text-[#E11D2E] dark:text-[#ff6b6b] font-semibold bg-[#FEF2F2] dark:bg-[#DC2626]/15'
                    : 'text-[#1F2937] dark:text-[#d4d4d8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] hover:text-[#111827] dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className={tool.active ? 'text-[#E11D2E] dark:text-[#ff6b6b] shrink-0' : 'text-[#4B5563] dark:text-[#a1a1aa] shrink-0'}>
                    {tool.icon}
                  </span>
                  <span className="truncate">{tool.label}</span>
                </span>
                {tool.active ? (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E11D2E] shrink-0" aria-hidden="true" />
                ) : tool.dot ? (
                  <span className="w-2 h-2 rounded-full bg-[#E11D2E] shrink-0" aria-label="New alerts" />
                ) : null}
              </button>
            ))}
            <PWAInstallButton sidebar />
          </nav>
        </div>

        {/* Divider */}
        <div className="my-5 border-t border-[#E5E7EB] dark:border-white/[0.08]" />

        {/* Continue Watching (Real Viewing Progress Data) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[13px] font-semibold text-[#111827] dark:text-[#f4f4f5] tracking-tight">
              Continue watching
            </h2>
            {continueWatchingItems.length > 0 && (
              <button
                type="button"
                onClick={() => onTabChange('watchlist')}
                className="text-[11px] font-medium text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#E11D2E] transition-colors"
              >
                All
              </button>
            )}
          </div>

          {continueWatchingItems.length === 0 ? (
            <p className="text-[11.5px] leading-relaxed text-[#6B7280] dark:text-[#a1a1aa] px-1">
              Mark a film or show as <span className="font-medium text-[#374151] dark:text-[#e4e4e7]">Watching</span> to track your progress here.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {continueWatchingItems.slice(0, 4).map(({ media, progressLabel }) => {
                const thumb = formatMiniThumb(media.backdropUrl || media.posterUrl);
                return (
                  <button
                    key={media.id}
                    type="button"
                    onClick={() => onSelectMedia(media)}
                    title={`Open ${media.title} details`}
                    className="group w-full flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] transition-colors text-left"
                  >
                    <div className="w-12 h-9 rounded-lg overflow-hidden bg-[#EAECEF] dark:bg-[#1f222d] border border-[#E5E7EB] dark:border-white/10 shrink-0">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={media.title}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-[#111827] dark:text-[#f4f4f5] truncate group-hover:text-[#E11D2E] dark:group-hover:text-[#ff6b6b] transition-colors">
                        {media.title}
                      </div>
                      <div className="text-[10.5px] font-medium text-[#6B7280] dark:text-[#a1a1aa] tabular-nums truncate">
                        {progressLabel}
                      </div>
                    </div>
                    <span className="w-5 h-5 rounded-full flex items-center justify-center text-[#111827] dark:text-[#d4d4d8] group-hover:text-[#E11D2E] transition-colors shrink-0">
                      <Play className="w-2.5 h-2.5 fill-current" />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    );
  }
);

const EXTRA_GENRES = [
  'Action',
  'Comedy',
  'Crime',
  'Documentary',
  'Fantasy',
  'Horror',
  'Mystery',
  'Romance',
  'Sci-Fi',
];

export interface NavbarProps {
  currentTab: TabView;
  homeHubMode?: HomeHubMode;
  activeGenre?: string;
  onTabChange: (tab: TabView, hubMode?: HomeHubMode) => void;
  onExploreGenre?: (genre: string) => void;
  watchlistCount: number;
  onOpenSurprise: () => void;
  onQuickSearchClick: () => void;
  onOpenImportCompleted?: () => void;
  onSelectMedia?: (media: MediaItem) => void;
  upcomingNotifications?: MediaItem[];
  userId?: string | null;
  onManualSync?: () => void;
  isAuthenticated?: boolean;
  isAdmin?: boolean;
  userProfile?: UserProfile | null;
  userEmail?: string | null;
  onOpenAuthModal?: (mode?: 'signin' | 'signup', reason?: string) => void;
  onOpenChangePassword?: () => void;
  onSignOut?: () => void;
  notificationsOpen?: boolean;
  onSetNotificationsOpen?: (open: boolean) => void;
  continueWatchingItems?: SidebarContinueItem[];
}

const NavbarComponent: React.FC<NavbarProps> = ({
  currentTab,
  homeHubMode = 'all',
  activeGenre,
  onTabChange,
  onExploreGenre,
  watchlistCount,
  onOpenSurprise,
  onQuickSearchClick,
  onOpenImportCompleted,
  onSelectMedia,
  upcomingNotifications = [],
  userId,
  onManualSync,
  isAuthenticated = false,
  isAdmin = false,
  userProfile,
  userEmail,
  onOpenAuthModal,
  onOpenChangePassword,
  onSignOut,
  notificationsOpen: externalNotifOpen,
  onSetNotificationsOpen,
  continueWatchingItems = [],
}) => {
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [internalNotifOpen, setInternalNotifOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isDark, toggleTheme } = useTheme();
  const { prefersReducedMotion } = useCinematicMotion();
  const shortcutHintLabel = React.useMemo(() => {
    if (typeof navigator === 'undefined') return 'Ctrl K';
    const platform =
      (navigator as any).userAgentData?.platform ||
      navigator.platform ||
      navigator.userAgent ||
      '';
    return /mac|iphone|ipad|ipod/i.test(platform) ? '⌘K' : 'Ctrl K';
  }, []);

  const notifOpen = externalNotifOpen !== undefined ? externalNotifOpen : internalNotifOpen;
  const setNotifOpen = (next: boolean) => {
    if (onSetNotificationsOpen) {
      onSetNotificationsOpen(next);
    } else {
      setInternalNotifOpen(next);
    }
  };

  const moreRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const mobileDrawerRef = useRef<HTMLElement>(null);

  const { isOnline, pendingSyncCount, isSyncing, cacheStats } = usePWAStatus(
    userId,
    watchlistCount
  );

  useEffect(() => {
    setAvatarLoadError(false);
  }, [userProfile?.avatarUrl]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (moreMenuOpen && moreRef.current && !moreRef.current.contains(target)) {
        setMoreMenuOpen(false);
      }
      if (profileMenuOpen && profileRef.current && !profileRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
      const clickedNotifTrigger =
        target instanceof Element && Boolean(target.closest('[data-notifications-trigger="true"]'));
      if (notifOpen && notifRef.current && !notifRef.current.contains(target) && !clickedNotifTrigger) {
        setNotifOpen(false);
      }
      if (
        mobileMenuOpen &&
        mobileMenuRef.current &&
        !mobileMenuRef.current.contains(target) &&
        !(mobileDrawerRef.current && mobileDrawerRef.current.contains(target))
      ) {
        setMobileMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreMenuOpen(false);
        setProfileMenuOpen(false);
        setNotifOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [moreMenuOpen, profileMenuOpen, notifOpen, mobileMenuOpen]);

  // Prevent background body scroll bleed while the mobile side drawer is open
  useEffect(() => {
    if (!mobileMenuOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen]);

  const displayName =
    userProfile?.displayName ||
    userEmail?.split('@')[0] ||
    (isAuthenticated ? 'Member' : 'Guest');

  const avatarInitials = displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const showAvatarImg = Boolean(userProfile?.avatarUrl && !avatarLoadError);
  const hasAlertDot = !isOnline || pendingSyncCount > 0 || upcomingNotifications.length > 0;

  const handleGenrePick = (genre: string) => {
    setMoreMenuOpen(false);
    if (onExploreGenre) {
      onExploreGenre(genre);
    } else {
      onTabChange('discover');
    }
  };

  const renderNotificationsBody = () => (
    <div className="space-y-3">
      {/* Real Sync & Offline Status Card */}
      <div className="rounded-2xl bg-[#F5F6F8] dark:bg-[#1f222d] border border-[#E5E7EB] dark:border-white/10 p-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {!isOnline ? (
            <span className="w-8 h-8 rounded-full bg-[#FEF2F2] dark:bg-[#DC2626]/20 text-[#DC2626] dark:text-[#ff6b6b] flex items-center justify-center shrink-0">
              <WifiOff className="w-4 h-4" />
            </span>
          ) : isSyncing ? (
            <span className="w-8 h-8 rounded-full bg-[#EFF6FF] dark:bg-sky-500/20 text-[#2563EB] dark:text-sky-300 flex items-center justify-center shrink-0">
              <RefreshCw className="w-4 h-4 animate-spin" />
            </span>
          ) : (
            <span className="w-8 h-8 rounded-full bg-[#F0FDF4] dark:bg-emerald-500/20 text-[#16A34A] dark:text-emerald-300 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#111827] dark:text-[#f4f4f5] truncate">
              {!isOnline
                ? 'Offline Mode Active'
                : isSyncing
                ? 'Syncing Cloud Checklist…'
                : pendingSyncCount > 0
                ? `${pendingSyncCount} Pending Sync`
                : 'Cloud Synced'}
            </div>
            <div className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa] tabular-nums truncate">
              {cacheStats.watchlistTitlesCached} cached checklist titles
            </div>
          </div>
        </div>
        {isOnline && onManualSync && (
          <button
            type="button"
            onClick={onManualSync}
            disabled={isSyncing}
            className="px-2.5 py-1.5 rounded-full bg-white dark:bg-[#161820] hover:bg-[#F3F4F6] dark:hover:bg-[#2a2e3d] border border-[#E5E7EB] dark:border-white/10 text-[11px] font-semibold text-[#111827] dark:text-[#f4f4f5] transition-colors shrink-0 disabled:opacity-50"
          >
            Sync
          </button>
        )}
      </div>

      {/* Real Upcoming / Recent Releases */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#a1a1aa] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#E11D2E]" />
            Recent &amp; Upcoming
          </span>
          <span className="text-[10.5px] font-mono text-[#9CA3AF] dark:text-[#71717a] tabular-nums">
            {upcomingNotifications.length}
          </span>
        </div>

        {upcomingNotifications.length === 0 ? (
          <p className="text-xs text-[#6B7280] dark:text-[#a1a1aa] px-1 py-2">
            No upcoming titles loaded yet. Browse Explore to load fresh releases.
          </p>
        ) : (
          <div className="max-h-60 overflow-y-auto flex flex-col gap-1 pr-0.5">
            {upcomingNotifications.map((item) => {
              const thumb = formatMiniThumb(item.posterUrl || item.backdropUrl);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    onSelectMedia?.(item);
                  }}
                  className="w-full flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] transition-colors text-left"
                >
                  <div className="w-9 h-12 rounded-lg overflow-hidden bg-[#EAECEF] dark:bg-[#1f222d] border border-[#E5E7EB] dark:border-white/10 shrink-0">
                    {thumb && (
                      <img
                        src={thumb}
                        alt={item.title}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-[#111827] dark:text-[#f4f4f5] truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa] truncate tabular-nums">
                      {item.year} · {item.type === 'movie' ? 'Movie' : 'Series'}
                      {item.rating > 0 ? ` · TMDB ${item.rating.toFixed(1)}` : ''}
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-[#9CA3AF] dark:text-[#71717a] shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  const isMoviesActive = currentTab === 'home' && homeHubMode === 'movies';
  const isSeriesActive = currentTab === 'home' && homeHubMode === 'series';

  return (
    <>
      {/* ===== DESKTOP HORIZONTAL TOP BAR (Inside Rounded Shell) ===== */}
      <header className="hidden lg:flex items-center justify-between gap-4 px-6 pt-5 pb-3 shrink-0 relative z-30">
        {/* Left: Rounded Search Pill */}
        <button
          type="button"
          onClick={onQuickSearchClick}
          className="flex items-center gap-2.5 w-[220px] xl:w-[270px] h-10 px-4 rounded-full bg-white dark:bg-[#1a1c26] border border-[#E5E7EB] dark:border-white/10 hover:border-[#D1D5DB] dark:hover:border-white/20 text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-white text-sm shadow-xs transition-colors shrink-0"
          aria-label="Search movies, series, and directors"
        >
          <Search className="w-4 h-4 text-[#6B7280] dark:text-[#a1a1aa] shrink-0" />
          <span className="truncate flex-1 text-left">Search</span>
          <kbd className="text-[10px] font-mono text-[#9CA3AF] dark:text-[#71717a] bg-[#F3F4F6] dark:bg-white/[0.07] px-1.5 py-0.5 rounded border border-[#E5E7EB] dark:border-white/10 shrink-0 whitespace-nowrap">
            {shortcutHintLabel}
          </kbd>
        </button>

        {/* Center: Clean Single-Line Category / Genre Navigation */}
        <nav aria-label="Categories and genres" className="flex items-center gap-1 xl:gap-2 min-w-0">
          <button
            type="button"
            onClick={() => onTabChange('home', 'movies')}
            className={`px-4 py-2 rounded-full text-[13.5px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isMoviesActive
                ? 'bg-[#E11D2E] text-white shadow-sm shadow-[#E11D2E]/30'
                : currentTab === 'home' && homeHubMode === 'all'
                ? 'bg-[#E11D2E] text-white shadow-sm shadow-[#E11D2E]/30'
                : 'text-[#374151] dark:text-[#d4d4d8] hover:text-[#111827] dark:hover:text-white hover:bg-[#EAECEF]/70 dark:hover:bg-white/[0.08]'
            }`}
          >
            Movies
          </button>

          <button
            type="button"
            onClick={() => onTabChange('home', 'series')}
            className={`px-3.5 py-2 rounded-full text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              isSeriesActive
                ? 'bg-[#E11D2E] text-white font-semibold shadow-sm shadow-[#E11D2E]/30'
                : 'text-[#374151] dark:text-[#d4d4d8] hover:text-[#111827] dark:hover:text-white hover:bg-[#EAECEF]/70 dark:hover:bg-white/[0.08]'
            }`}
          >
            TV Series
          </button>

          {(['Animation', 'Thriller', 'Drama'] as const).map((genre) => {
            const active = currentTab === 'discover' && activeGenre === genre;
            return (
              <button
                key={genre}
                type="button"
                onClick={() => handleGenrePick(genre)}
                className={`px-3.5 py-2 rounded-full text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#E11D2E] text-white font-semibold shadow-sm shadow-[#E11D2E]/30'
                    : 'text-[#374151] dark:text-[#d4d4d8] hover:text-[#111827] dark:hover:text-white hover:bg-[#EAECEF]/70 dark:hover:bg-white/[0.08]'
                }`}
              >
                {genre}
              </button>
            );
          })}

          {/* More Genres Dropdown */}
          <div ref={moreRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMoreMenuOpen((prev) => !prev)}
              aria-expanded={moreMenuOpen}
              className={`flex items-center gap-1 px-3 py-2 rounded-full text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                moreMenuOpen
                  ? 'bg-[#EAECEF] dark:bg-white/10 text-[#111827] dark:text-white'
                  : 'text-[#374151] dark:text-[#d4d4d8] hover:text-[#111827] dark:hover:text-white hover:bg-[#EAECEF]/70 dark:hover:bg-white/[0.08]'
              }`}
            >
              <span>More</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${moreMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {moreMenuOpen && (
              <div className="cm-popover-enter origin-top-right absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-[#161820] border border-[#E5E7EB] dark:border-white/10 shadow-xl p-2 z-50">
                <div className="px-2.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#a1a1aa]">
                  Browse Genres
                </div>
                <div className="grid grid-cols-2 gap-1 mb-2">
                  {EXTRA_GENRES.map((genre) => (
                    <button
                      key={genre}
                      type="button"
                      onClick={() => handleGenrePick(genre)}
                      className="text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#374151] dark:text-[#d4d4d8] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15 hover:text-[#E11D2E] dark:hover:text-[#ff6b6b] transition-colors whitespace-nowrap"
                    >
                      {genre}
                    </button>
                  ))}
                </div>
                <div className="border-t border-[#E5E7EB] dark:border-white/10 pt-1.5 flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      onTabChange('home', 'all');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#111827] dark:text-[#f4f4f5] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] transition-colors"
                  >
                    All Home Titles
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      onTabChange('discover');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#4B5563] dark:text-[#a1a1aa] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] hover:text-[#111827] dark:hover:text-white transition-colors"
                  >
                    Open Full Explorer
                  </button>
                </div>
              </div>
            )}
          </div>
        </nav>

        {/* Right: Notification Bell & Profile Avatar Pill */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Notification Bell Popover */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => {
                if (!isAuthenticated) {
                  onOpenAuthModal?.('signin', 'Sign in to view Upcoming & Sync Alerts');
                  return;
                }
                setNotifOpen(!notifOpen);
              }}
              aria-label="Upcoming releases and sync alerts"
              aria-expanded={notifOpen}
              className="relative w-10 h-10 rounded-full bg-white dark:bg-[#1a1c26] border border-[#E5E7EB] dark:border-white/10 hover:border-[#D1D5DB] dark:hover:border-white/20 text-[#374151] dark:text-[#d4d4d8] hover:text-[#111827] dark:hover:text-white flex items-center justify-center shadow-xs transition-colors"
            >
              <Bell className="w-[18px] h-[18px]" />
              {hasAlertDot && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#E11D2E] ring-2 ring-white dark:ring-[#1a1c26]" />
              )}
            </button>

            {notifOpen && (
              <div className="cm-popover-enter origin-top-right absolute right-0 mt-2 w-80 rounded-3xl bg-white dark:bg-[#161820] border border-[#E5E7EB] dark:border-white/10 shadow-2xl p-4 z-50">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-[#111827] dark:text-[#f4f4f5]">Alerts &amp; Sync</h3>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="p-1 rounded-full text-[#6B7280] dark:text-[#a1a1aa] hover:bg-[#F3F4F6] dark:hover:bg-white/10 hover:text-[#111827] dark:hover:text-white"
                    aria-label="Close alerts"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {renderNotificationsBody()}
              </div>
            )}
          </div>

          {/* Profile Avatar Pill Dropdown (Authenticated) or Compact Sign In Button (Guest) */}
          {!isAuthenticated ? (
            <button
              type="button"
              onClick={() => onOpenAuthModal?.('signin')}
              className="flex items-center gap-2 h-10 px-4 rounded-full bg-[#DC2626] hover:bg-[#b91c1c] text-white text-[13px] font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>Sign In</span>
            </button>
          ) : (
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((prev) => !prev)}
              aria-expanded={profileMenuOpen}
              className="flex items-center gap-2.5 h-10 pl-1.5 pr-3 rounded-full bg-white dark:bg-[#1a1c26] border border-[#E5E7EB] dark:border-white/10 hover:border-[#D1D5DB] dark:hover:border-white/20 shadow-xs transition-colors max-w-[190px]"
            >
              {showAvatarImg ? (
                <img
                  src={userProfile!.avatarUrl!}
                  alt={displayName}
                  onError={() => setAvatarLoadError(true)}
                  className="w-7 h-7 rounded-full object-cover border border-[#E5E7EB] dark:border-white/15 shrink-0"
                />
              ) : (
                <span className="w-7 h-7 rounded-full bg-[#111827] dark:bg-[#DC2626] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {avatarInitials || 'U'}
                </span>
              )}
              <span className="text-[13px] font-semibold text-[#111827] dark:text-[#f4f4f5] truncate">
                {displayName}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#6B7280] dark:text-[#a1a1aa] shrink-0" />
            </button>

            {profileMenuOpen && (
              <div className="cm-popover-enter origin-top-right absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-[#161820] border border-[#E5E7EB] dark:border-white/10 shadow-xl p-1.5 z-50">
                <div className="px-3 py-2 border-b border-[#E5E7EB] dark:border-white/10 mb-1">
                  <div className="text-xs font-bold text-[#111827] dark:text-[#f4f4f5] truncate">{displayName}</div>
                  {userEmail && (
                    <div className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa] truncate">{userEmail}</div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onTabChange('profile');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#374151] dark:text-[#d4d4d8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] hover:text-[#111827] dark:hover:text-white"
                >
                  <User className="w-3.5 h-3.5 text-[#6B7280] dark:text-[#a1a1aa]" />
                  <span>Profile &amp; Journal</span>
                </button>

                {onOpenChangePassword && isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onOpenChangePassword();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#374151] dark:text-[#d4d4d8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] hover:text-[#111827] dark:hover:text-white"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-[#6B7280] dark:text-[#a1a1aa]" />
                    <span>Change Password</span>
                  </button>
                )}

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onTabChange('admin');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#374151] dark:text-[#d4d4d8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] hover:text-[#111827] dark:hover:text-white"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#E11D2E]" />
                    <span>Admin Console</span>
                  </button>
                )}

                <div className="my-1 border-t border-[#E5E7EB] dark:border-white/10" />

                {isAuthenticated && onSignOut ? (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onSignOut();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#DC2626] dark:text-[#ff6b6b] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onOpenAuthModal?.('signin');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#E11D2E] dark:text-[#ff6b6b] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign In</span>
                  </button>
                )}
              </div>
            )}
          </div>
          )}
        </div>
      </header>

      {/* ===== MOBILE & TABLET COMPACT HEADER (< lg) ===== */}
      <header className="lg:hidden sticky top-0 z-40 cm-glass-nav border-b border-[#E5E7EB] dark:border-white/[0.08] px-3 min-[380px]:px-4 pt-[calc(var(--cm-safe-top)+0.5rem)] pb-2">
        <div className="flex items-center justify-between gap-2 h-10">
          <button
            type="button"
            onClick={() => onTabChange('home', 'all')}
            className="font-['Outfit'] text-[18px] font-extrabold tracking-[0.05em] uppercase text-[#E11D2E] shrink-0 whitespace-nowrap"
          >
            CINEMAX
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onQuickSearchClick}
              aria-label="Search"
              className="w-10 h-10 rounded-full bg-[#F3F4F6] dark:bg-white/[0.08] hover:bg-[#E5E7EB] dark:hover:bg-white/[0.14] text-[#111827] dark:text-[#f4f4f5] flex items-center justify-center transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (!isAuthenticated) {
                  onOpenAuthModal?.('signin', 'Sign in to view Upcoming & Sync Alerts');
                  return;
                }
                setNotifOpen(!notifOpen);
              }}
              aria-label="Alerts & Sync"
              className="relative w-10 h-10 rounded-full bg-[#F3F4F6] dark:bg-white/[0.08] hover:bg-[#E5E7EB] dark:hover:bg-white/[0.14] text-[#111827] dark:text-[#f4f4f5] flex items-center justify-center transition-colors"
            >
              <Bell className="w-4 h-4" />
              {hasAlertDot && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#E11D2E] ring-2 ring-[#F3F4F6] dark:ring-[#1c1f29]" />
              )}
            </button>

            {!isAuthenticated ? (
              <button
                type="button"
                onClick={() => onOpenAuthModal?.('signin')}
                aria-label="Sign In"
                className="h-9 px-3 rounded-full bg-[#DC2626] hover:bg-[#b91c1c] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 whitespace-nowrap shadow-xs transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Sign In</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onTabChange('profile')}
                aria-label="Profile"
                className="w-9 h-9 rounded-full overflow-hidden border border-[#E5E7EB] dark:border-white/15 bg-[#111827] dark:bg-[#DC2626] text-white text-[11px] font-bold flex items-center justify-center shrink-0"
              >
                {showAvatarImg ? (
                  <img
                    src={userProfile!.avatarUrl!}
                    alt={displayName}
                    onError={() => setAvatarLoadError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  avatarInitials || 'U'
                )}
              </button>
            )}

            <div ref={mobileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label="Open menu and tools"
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-side-drawer"
                className="w-10 h-10 rounded-full bg-[#F3F4F6] dark:bg-white/[0.08] hover:bg-[#E5E7EB] dark:hover:bg-white/[0.14] text-[#111827] dark:text-[#f4f4f5] flex items-center justify-center transition-colors"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Home Hub Segmented Row (All, Movies, TV Series) */}
        {currentTab === 'home' && (
          <div className="grid grid-cols-3 gap-1 p-1 mt-2 rounded-full bg-[#EAECEF] dark:bg-white/[0.07] border border-[#E5E7EB] dark:border-white/10">
            {(
              [
                { id: 'all', label: 'All Titles' },
                { id: 'movies', label: 'Movies' },
                { id: 'series', label: 'TV Series' },
              ] as const
            ).map((hub) => {
              const active = homeHubMode === hub.id;
              return (
                <button
                  key={hub.id}
                  type="button"
                  onClick={() => onTabChange('home', hub.id)}
                  className={`min-h-[34px] rounded-full text-xs font-semibold transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] whitespace-nowrap ${
                    active
                      ? 'bg-[#E11D2E] text-white shadow-sm'
                      : 'text-[#4B5563] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-white'
                  }`}
                >
                  {hub.label}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* Mobile & Tablet Slide-Over Side Menu Drawer (< lg) — Rendered outside sticky header stacking context */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex justify-end">
            {/* Dimmed Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
              className="absolute inset-0 bg-black/50 dark:bg-black/70"
            />

            {/* Slide-Over Panel */}
            <motion.aside
              id="mobile-side-drawer"
              ref={mobileDrawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Menu and tools"
              initial={prefersReducedMotion ? { opacity: 0 } : { x: '100%' }}
              animate={prefersReducedMotion ? { opacity: 1 } : { x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { x: '100%' }}
              transition={{ duration: prefersReducedMotion ? 0.01 : 0.24, ease: CINEMATIC_EASE }}
              className="relative w-[min(86vw,300px)] h-full bg-white dark:bg-[#14161e] shadow-2xl border-l border-[#E5E7EB] dark:border-white/10 flex flex-col pt-[calc(var(--cm-safe-top)+1.25rem)] pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] px-5 overflow-y-auto overscroll-y-contain [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between gap-3 mb-5 shrink-0">
                <span className="font-['Outfit'] text-[19px] font-extrabold tracking-[0.06em] uppercase text-[#E11D2E]">
                  CINEMAX
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="w-9 h-9 rounded-full bg-[#F3F4F6] dark:bg-white/[0.08] hover:bg-[#E5E7EB] dark:hover:bg-white/[0.14] text-[#374151] dark:text-[#d4d4d8] hover:text-[#111827] dark:hover:text-white flex items-center justify-center transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Tools Section */}
              <div className="space-y-2">
                <h2 className="text-[13px] font-semibold text-[#111827] dark:text-[#f4f4f5] tracking-tight px-1">
                  Tools
                </h2>
                <nav aria-label="Mobile utility tools" className="flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenSurprise();
                    }}
                    className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-[14px] font-medium text-[#1F2937] dark:text-[#d4d4d8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] hover:text-[#111827] dark:hover:text-white transition-colors whitespace-nowrap text-left min-h-[44px]"
                  >
                    <Dice5 className="w-[18px] h-[18px] text-[#4B5563] dark:text-[#a1a1aa] shrink-0" />
                    <span className="truncate">Surprise Me</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onTabChange('estimator');
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2.5 rounded-xl text-[14px] font-medium transition-colors whitespace-nowrap text-left min-h-[44px] ${
                      currentTab === 'estimator'
                        ? 'text-[#E11D2E] dark:text-[#ff6b6b] font-semibold bg-[#FEF2F2] dark:bg-[#DC2626]/15'
                        : 'text-[#1F2937] dark:text-[#d4d4d8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] hover:text-[#111827] dark:hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <HardDrive
                        className={`w-[18px] h-[18px] shrink-0 ${
                          currentTab === 'estimator' ? 'text-[#E11D2E] dark:text-[#ff6b6b]' : 'text-[#4B5563] dark:text-[#a1a1aa]'
                        }`}
                      />
                      <span className="truncate">Quality &amp; Size Estimator</span>
                    </span>
                    {currentTab === 'estimator' && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#E11D2E] shrink-0" aria-hidden="true" />
                    )}
                  </button>

                  {onOpenImportCompleted && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenImportCompleted();
                      }}
                      className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-[14px] font-medium text-[#1F2937] dark:text-[#d4d4d8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] hover:text-[#111827] dark:hover:text-white transition-colors whitespace-nowrap text-left min-h-[44px]"
                    >
                      <UploadCloud className="w-[18px] h-[18px] text-[#4B5563] dark:text-[#a1a1aa] shrink-0" />
                      <span className="truncate">Import Completed List</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-notifications-trigger="true"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setNotifOpen(true);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2.5 rounded-xl text-[14px] font-medium transition-colors whitespace-nowrap text-left min-h-[44px] ${
                      notifOpen
                        ? 'text-[#E11D2E] dark:text-[#ff6b6b] font-semibold bg-[#FEF2F2] dark:bg-[#DC2626]/15'
                        : 'text-[#1F2937] dark:text-[#d4d4d8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] hover:text-[#111827] dark:hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Bell
                        className={`w-[18px] h-[18px] shrink-0 ${
                          notifOpen ? 'text-[#E11D2E] dark:text-[#ff6b6b]' : 'text-[#4B5563] dark:text-[#a1a1aa]'
                        }`}
                      />
                      <span className="truncate">Upcoming &amp; Sync Alerts</span>
                    </span>
                    {hasAlertDot && !notifOpen && (
                      <span className="w-2 h-2 rounded-full bg-[#E11D2E] shrink-0" aria-label="New alerts" />
                    )}
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onTabChange('admin');
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2.5 rounded-xl text-[14px] font-medium transition-colors whitespace-nowrap text-left min-h-[44px] ${
                        currentTab === 'admin'
                          ? 'text-[#E11D2E] dark:text-[#ff6b6b] font-semibold bg-[#FEF2F2] dark:bg-[#DC2626]/15'
                          : 'text-[#1F2937] dark:text-[#d4d4d8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] hover:text-[#111827] dark:hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <ShieldCheck
                          className={`w-[18px] h-[18px] shrink-0 ${
                            currentTab === 'admin' ? 'text-[#E11D2E] dark:text-[#ff6b6b]' : 'text-[#4B5563] dark:text-[#a1a1aa]'
                          }`}
                        />
                        <span className="truncate">Admin Console</span>
                      </span>
                      {currentTab === 'admin' && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#E11D2E] shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  )}

                  <PWAInstallButton sidebar />
                </nav>
              </div>

              {/* Divider */}
              <div className="my-5 border-t border-[#E5E7EB] dark:border-white/[0.08]" />

              {/* Account Section */}
              <div className="space-y-2">
                <h2 className="text-[13px] font-semibold text-[#111827] dark:text-[#f4f4f5] tracking-tight px-1">
                  Account
                </h2>
                <nav aria-label="Mobile account options" className="flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onTabChange('profile');
                    }}
                    className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-[14px] font-medium text-[#1F2937] dark:text-[#d4d4d8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] hover:text-[#111827] dark:hover:text-white transition-colors whitespace-nowrap text-left min-h-[44px]"
                  >
                    <Settings className="w-[18px] h-[18px] text-[#4B5563] dark:text-[#a1a1aa] shrink-0" />
                    <span className="truncate">Settings</span>
                  </button>

                  {/* Light / Dark Mode Toggle inside Mobile Drawer */}
                  <button
                    type="button"
                    onClick={toggleTheme}
                    role="switch"
                    aria-checked={isDark}
                    aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                    className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2.5 rounded-xl text-[14px] font-medium text-[#1F2937] dark:text-[#d4d4d8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] hover:text-[#111827] dark:hover:text-white transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] whitespace-nowrap text-left min-h-[44px]"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="relative w-[18px] h-[18px] text-[#4B5563] dark:text-[#a1a1aa] shrink-0 flex items-center justify-center">
                        <Sun
                          className={`w-[18px] h-[18px] absolute transition-[transform,opacity] duration-200 ease-out ${
                            isDark ? 'opacity-0 rotate-90 scale-75' : 'opacity-100 rotate-0 scale-100'
                          }`}
                        />
                        <Moon
                          className={`w-[18px] h-[18px] absolute transition-[transform,opacity] duration-200 ease-out ${
                            isDark ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 -rotate-90 scale-75'
                          }`}
                        />
                      </span>
                      <span className="truncate">{isDark ? 'Dark Mode' : 'Light Mode'}</span>
                    </span>
                    <span
                      className={`w-9 h-5 rounded-full p-0.5 flex items-center transition-colors duration-200 shrink-0 ${
                        isDark ? 'bg-[#DC2626]' : 'bg-[#D1D5DB]'
                      }`}
                      aria-hidden="true"
                    >
                      <span
                        className={`w-4 h-4 rounded-full bg-white shadow-xs transition-transform duration-200 ease-out ${
                          isDark ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>

                  {onOpenChangePassword && isAuthenticated && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenChangePassword();
                      }}
                      className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-[14px] font-medium text-[#1F2937] dark:text-[#d4d4d8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] hover:text-[#111827] dark:hover:text-white transition-colors whitespace-nowrap text-left min-h-[44px]"
                    >
                      <KeyRound className="w-[18px] h-[18px] text-[#4B5563] dark:text-[#a1a1aa] shrink-0" />
                      <span className="truncate">Change Password</span>
                    </button>
                  )}

                  {isAuthenticated && onSignOut ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onSignOut();
                      }}
                      className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-[14px] font-semibold text-[#DC2626] dark:text-[#ff6b6b] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15 transition-colors whitespace-nowrap text-left min-h-[44px]"
                    >
                      <LogOut className="w-[18px] h-[18px] shrink-0" />
                      <span className="truncate">Sign Out</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenAuthModal?.('signin');
                      }}
                      className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-[14px] font-semibold text-[#E11D2E] dark:text-[#ff6b6b] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15 transition-colors whitespace-nowrap text-left min-h-[44px]"
                    >
                      <LogIn className="w-[18px] h-[18px] shrink-0" />
                      <span className="truncate">Sign In</span>
                    </button>
                  )}
                </nav>
              </div>

              {/* Divider */}
              <div className="my-5 border-t border-[#E5E7EB] dark:border-white/[0.08]" />

              {/* Continue Watching */}
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-[13px] font-semibold text-[#111827] dark:text-[#f4f4f5] tracking-tight">
                    Continue watching
                  </h2>
                  {continueWatchingItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onTabChange('watchlist');
                      }}
                      className="text-[11px] font-medium text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#E11D2E] transition-colors"
                    >
                      All
                    </button>
                  )}
                </div>

                {continueWatchingItems.length === 0 ? (
                  <p className="text-[11.5px] leading-relaxed text-[#6B7280] dark:text-[#a1a1aa] px-1">
                    Mark a film or show as <span className="font-medium text-[#374151] dark:text-[#e4e4e7]">Watching</span> to track your progress here.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {continueWatchingItems.slice(0, 4).map(({ media, progressLabel }) => {
                      const thumb = formatMiniThumb(media.backdropUrl || media.posterUrl);
                      return (
                        <button
                          key={media.id}
                          type="button"
                          onClick={() => {
                            setMobileMenuOpen(false);
                            onSelectMedia?.(media);
                          }}
                          title={`Open ${media.title} details`}
                          className="group w-full flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] transition-colors text-left"
                        >
                          <div className="w-12 h-9 rounded-lg overflow-hidden bg-[#EAECEF] dark:bg-[#1f222d] border border-[#E5E7EB] dark:border-white/10 shrink-0">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={media.title}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : null}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold text-[#111827] dark:text-[#f4f4f5] truncate group-hover:text-[#E11D2E] dark:group-hover:text-[#ff6b6b] transition-colors">
                              {media.title}
                            </div>
                            <div className="text-[10.5px] font-medium text-[#6B7280] dark:text-[#a1a1aa] tabular-nums truncate">
                              {progressLabel}
                            </div>
                          </div>
                          <span className="w-5 h-5 rounded-full flex items-center justify-center text-[#111827] dark:text-[#d4d4d8] group-hover:text-[#E11D2E] transition-colors shrink-0">
                            <Play className="w-2.5 h-2.5 fill-current" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile Notifications Sheet */}
      {notifOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/50 dark:bg-black/70 flex items-end p-3 overscroll-y-contain">
          <div className="cm-view-enter w-full rounded-3xl bg-white dark:bg-[#161820] border border-[#E5E7EB] dark:border-white/10 shadow-2xl p-4 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#111827] dark:text-[#f4f4f5]">Alerts &amp; Sync</h3>
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                className="p-1.5 rounded-full bg-[#F3F4F6] dark:bg-white/10 text-[#4B5563] dark:text-[#d4d4d8]"
                aria-label="Close alerts"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderNotificationsBody()}
          </div>
        </div>
      )}

      {/* ===== MOBILE & TABLET FLOATING BOTTOM NAVIGATION BAR (< lg) ===== */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+0.65rem)] z-40 rounded-full cm-dark-dock px-2 py-1.5 grid grid-cols-4 gap-1"
      >
        {(
          [
            { id: 'home', label: 'Home', icon: Home, onClick: () => onTabChange('home', 'all') },
            { id: 'discover', label: 'Explore', icon: Compass, onClick: () => onTabChange('discover') },
            { id: 'watchlist', label: 'Favorites', icon: Heart, onClick: () => onTabChange('watchlist') },
            { id: 'profile', label: 'Profile', icon: User, onClick: () => onTabChange('profile') },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = currentTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`min-h-[46px] rounded-full flex flex-col items-center justify-center gap-0.5 transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.95] ${
                active
                  ? 'bg-[#E11D2E] text-white shadow-sm'
                  : 'text-neutral-300 hover:text-white'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};

export const Navbar = React.memo(NavbarComponent);
