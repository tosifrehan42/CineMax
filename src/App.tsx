import React, { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  TabView,
  HomeHubMode,
  MediaItem,
  WatchlistEntry,
  WatchStatus,
  WatchHistoryEntry,
  WatchedEpisodeEntry,
  UserProfile,
} from './types';
import { MEDIA_ITEMS } from './data/mediaData';
import { EXTRA_ANCHOR_ITEMS } from './data/franchiseData';
import { CatalogueCategory, fetchTitleByDeepLink } from './services/mediaApi';
import {
  getTitleDeepLinkSlug,
  mediaMatchesDeepLink,
  parseTitleDeepLink,
  ParsedTitleDeepLink,
  updateUrlTitleParam,
} from './utils/deepLinks';
import {
  dedupeMediaItems,
  getCanonicalMediaKey,
  mergeMediaItemMetadata,
} from './utils/mediaIntegrity';
import {
  ensureSupabaseClient,
  fetchUserProfile,
  updateUserProfile,
  uploadUserAvatar,
  removeUserAvatar,
  fetchUserWatchlist,
  upsertWatchlistItem,
  deleteWatchlistItem,
  batchImportLocalWatchlist,
  fetchUserWatchHistory,
  upsertWatchHistoryItem,
  deleteWatchHistoryItem,
  fetchUserWatchedEpisodes,
  toggleWatchedEpisodeInDb,
  setSeasonEpisodesWatchedInDb,
  batchImportLocalWatchedEpisodes,
  signOutUser,
  parseRuntimeMinutes,
  isPasswordRecoveryFlowActive,
  clearPasswordRecoveryFlowState,
  inspectRecoveryUrlState,
} from './services/supabaseClient';
import {
  Navbar,
  DesktopSidebar,
  SidebarContinueItem,
} from './components/Navbar';
import { HomeView } from './components/HomeView';
import { AuthScreen, AuthScreenMode } from './components/AuthScreen';
import { OfflineStatusBanner } from './components/OfflineStatusBanner';
import { useToast } from './components/ui/ToastProvider';
import { useJournal } from './hooks/useJournal';
import {
  getAllOfflineViewedMediaItems,
  getCloudUserOfflineSnapshot,
  saveCloudUserOfflineSnapshot,
  warmWatchlistAndHistoryMediaAssets,
} from './services/offlineCacheService';
import {
  enqueueOfflineMutation,
  flushOfflineSyncQueue,
  isNetworkOfflineError,
} from './services/offlineSyncQueue';
import {
  AdminAccessState,
  checkAdminAccess,
  clearCachedVerifiedAdminUid,
  deriveAdminStateFromCheckResult,
  getCachedVerifiedAdminUid,
  isUserCachedAsVerifiedAdmin,
  setCachedVerifiedAdminUid,
  shouldShowAdminTab,
} from './services/adminApi';
import { Film, Loader2 } from 'lucide-react';
import { AnimatePresence } from 'motion/react';

// Lazy-loaded secondary views and modals to keep the initial Home bundle fast
const DiscoverView = React.lazy(() =>
  import('./components/DiscoverView').then((m) => ({ default: m.DiscoverView }))
);
const WatchlistView = React.lazy(() =>
  import('./components/WatchlistView').then((m) => ({ default: m.WatchlistView }))
);
const ProfileView = React.lazy(() =>
  import('./components/ProfileView').then((m) => ({ default: m.ProfileView }))
);
const QualityFileSizeEstimator = React.lazy(() =>
  import('./components/QualityFileSizeEstimator').then((m) => ({
    default: m.QualityFileSizeEstimator,
  }))
);
const AdminDashboardView = React.lazy(() =>
  import('./components/AdminDashboardView').then((m) => ({ default: m.AdminDashboardView }))
);
const DetailModal = React.lazy(() =>
  import('./components/DetailModal').then((m) => ({ default: m.DetailModal }))
);
const TrailerModal = React.lazy(() =>
  import('./components/TrailerModal').then((m) => ({ default: m.TrailerModal }))
);
const OnlinePlayerModal = React.lazy(() =>
  import('./components/OnlinePlayerModal').then((m) => ({
    default: m.OnlinePlayerModal,
  }))
);
const SurpriseMeModal = React.lazy(() =>
  import('./components/SurpriseMeModal').then((m) => ({ default: m.SurpriseMeModal }))
);
const SearchOverlay = React.lazy(() =>
  import('./components/SearchOverlay').then((m) => ({ default: m.SearchOverlay }))
);
const AuthModal = React.lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const ResetPasswordScreen = React.lazy(() =>
  import('./components/ResetPasswordScreen').then((m) => ({
    default: m.ResetPasswordScreen,
  }))
);
const ChangePasswordModal = React.lazy(() =>
  import('./components/ChangePasswordModal').then((m) => ({
    default: m.ChangePasswordModal,
  }))
);
const ImportCompletedModal = React.lazy(() =>
  import('./components/ImportCompletedModal').then((m) => ({
    default: m.ImportCompletedModal,
  }))
);

function isUrlAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const pathname = window.location.pathname.replace(/\/+$/, '');
  const hash = window.location.hash.replace(/^#/, '').replace(/\/+$/, '');
  const searchParams = new URLSearchParams(window.location.search);
  return (
    pathname.endsWith('/admin') ||
    hash === '/admin' ||
    hash === 'admin' ||
    searchParams.get('tab') === 'admin'
  );
}

// Starter default local watchlist for guest browser sessions
const INITIAL_WATCHLIST: WatchlistEntry[] = [
  {
    mediaId: 'dune-part-two',
    status: 'completed',
    isFavourite: true,
    addedAt: '2024-03-05',
    personalRating: 10,
    personalNotes:
      'Unprecedented cinematic scale. Greig Fraser’s cinematography and Zimmer’s score are monumental.',
  },
  {
    mediaId: 'severance',
    status: 'watching',
    isFavourite: true,
    addedAt: '2024-03-10',
    personalRating: 9,
    personalNotes:
      'Brilliant corporate existential thriller. Can’t stop analyzing the MDR floor.',
  },
  {
    mediaId: 'oppenheimer',
    status: 'completed',
    isFavourite: false,
    addedAt: '2024-01-15',
    personalRating: 9,
    personalNotes:
      'Cillian Murphy gives a career-defining performance. The Trinity test sequence was breathtaking.',
  },
  {
    mediaId: 'arcane',
    status: 'completed',
    isFavourite: true,
    addedAt: '2024-02-20',
    personalRating: 10,
    personalNotes:
      'Every frame is an oil painting. Emotional storytelling at the absolute highest level.',
  },
  {
    mediaId: 'blade-runner-2049',
    status: 'plan_to_watch',
    isFavourite: false,
    addedAt: '2024-03-12',
    personalRating: 0,
  },
];

// Starter default watched episodes for guest browser sessions (Severance S1 Ep 1-5 watched; Arcane all 18 episodes watched)
const INITIAL_WATCHED_EPISODES: WatchedEpisodeEntry[] = [
  ...Array.from({ length: 5 }, (_, i) => ({
    mediaId: 'severance',
    seasonNumber: 1,
    episodeNumber: i + 1,
    watchedAt: '2024-03-10T20:00:00Z',
  })),
  ...Array.from({ length: 9 }, (_, i) => ({
    mediaId: 'arcane',
    seasonNumber: 1,
    episodeNumber: i + 1,
    watchedAt: '2024-02-15T20:00:00Z',
  })),
  ...Array.from({ length: 9 }, (_, i) => ({
    mediaId: 'arcane',
    seasonNumber: 2,
    episodeNumber: i + 1,
    watchedAt: '2024-02-20T20:00:00Z',
  })),
];

export default function App() {
  const [currentTab, setCurrentTab] = useState<TabView>(() =>
    isUrlAdminRoute() ? 'admin' : 'home'
  );
  const toast = useToast();
  const [homeHubMode, setHomeHubMode] = useState<HomeHubMode>('all');
  const [isAuthInitializing, setIsAuthInitializing] = useState<boolean>(true);
  const [adminAccessState, setAdminAccessState] =
    useState<AdminAccessState>('loading');
  const [verifiedAdminUserId, setVerifiedAdminUserId] = useState<string | null>(
    () => getCachedVerifiedAdminUid()
  );
  const [adminCheckError, setAdminCheckError] = useState<string | null>(null);
  const hasVerifiedInMemoryForUserRef = useRef<string | null>(null);
  const lastLoadedCloudUserIdRef = useRef<string | null>(null);
  const activeAuthUserIdRef = useRef<string | null>(null);
  const mainScrollRef = useRef<HTMLDivElement | null>(null);

  const scrollContentToTop = useCallback((top = 0) => {
    const el = mainScrollRef.current;
    if (el && typeof window !== 'undefined' && window.innerWidth >= 1024) {
      el.scrollTo({ top, behavior: 'smooth' });
    } else if (typeof window !== 'undefined') {
      window.scrollTo({ top, behavior: 'smooth' });
    }
  }, []);

  const navigateToTab = useCallback((tab: TabView, hubMode?: HomeHubMode) => {
    setCurrentTab(tab);
    if (hubMode) {
      setHomeHubMode(hubMode);
    }
    if (typeof window !== 'undefined') {
      const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
      const currentPath = window.location.pathname.replace(/\/+$/, '');
      if (tab === 'admin') {
        const targetPath = `${base}/admin` || '/admin';
        if (currentPath !== targetPath) {
          window.history.pushState({ tab: 'admin' }, '', targetPath);
        }
      } else if (currentPath.endsWith('/admin') || window.location.hash.includes('admin')) {
        const homePath = base ? `${base}/` : '/';
        window.history.pushState({ tab }, '', homePath);
      }
    }
  }, []);

  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const selectedMediaRef = useRef<MediaItem | null>(null);
  selectedMediaRef.current = selectedMedia;
  const deepLinkHydrationDoneRef = useRef<boolean>(false);
  const activeDeepLinkRequestRef = useRef<number>(0);

  const handleCloseDetailModal = useCallback(() => {
    activeDeepLinkRequestRef.current += 1;
    setSelectedMedia(null);
    updateUrlTitleParam(null, 'replace');
  }, []);

  const resolveAndOpenDeepLink = useCallback(
    async (
      deepLink: ParsedTitleDeepLink,
      options: { showLoadingToast?: boolean } = {}
    ) => {
      const { knownMediaById: mediaMapNow, activeWatchlist: listNow } =
        runtimeStateRef.current;

      // 1. Immediate match from in-memory catalogue or watchlist snapshots
      for (const candidate of mediaMapNow.values()) {
        if (mediaMatchesDeepLink(candidate, deepLink)) {
          setSelectedMedia(candidate);
          return;
        }
      }
      for (const entry of listNow) {
        if (entry.mediaSnapshot && mediaMatchesDeepLink(entry.mediaSnapshot, deepLink)) {
          setSelectedMedia(entry.mediaSnapshot);
          return;
        }
      }

      // 2. Remote fetch via backend proxy / TMDB detail endpoint
      const reqId = ++activeDeepLinkRequestRef.current;
      const loadingToastId = options.showLoadingToast
        ? toast.info('Loading shared title…', { duration: 10000 })
        : '';

      try {
        const fetched = await fetchTitleByDeepLink(
          deepLink.mediaType,
          deepLink.rawId,
          deepLink.tmdbId
        );
        if (reqId !== activeDeepLinkRequestRef.current) {
          if (loadingToastId) toast.dismiss(loadingToastId);
          return;
        }
        if (loadingToastId) toast.dismiss(loadingToastId);

        if (fetched) {
          handleRegisterMedia([fetched]);
          setSelectedMedia(fetched);
        } else {
          toast.error('Could not load shared title');
          updateUrlTitleParam(null, 'replace');
        }
      } catch {
        if (reqId !== activeDeepLinkRequestRef.current) {
          if (loadingToastId) toast.dismiss(loadingToastId);
          return;
        }
        if (loadingToastId) toast.dismiss(loadingToastId);
        toast.error('Could not load shared title');
        updateUrlTitleParam(null, 'replace');
      }
    },
    [toast]
  );

  useEffect(() => {
    const handlePopState = () => {
      if (isUrlAdminRoute()) {
        setCurrentTab('admin');
      } else {
        setCurrentTab((prev) => (prev === 'admin' ? 'home' : prev));
      }

      const parsed = parseTitleDeepLink(window.location.search);
      if (!parsed) {
        activeDeepLinkRequestRef.current += 1;
        setSelectedMedia(null);
        return;
      }

      const currentOpen = selectedMediaRef.current;
      if (currentOpen && mediaMatchesDeepLink(currentOpen, parsed)) {
        return;
      }
      void resolveAndOpenDeepLink(parsed, { showLoadingToast: false });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [resolveAndOpenDeepLink]);
  const [trailerMedia, setTrailerMedia] = useState<MediaItem | null>(null);
  const [onlinePlaybackTarget, setOnlinePlaybackTarget] = useState<{
    media: MediaItem;
    seasonNumber?: number;
    episodeNumber?: number;
  } | null>(null);
  const [isSurpriseOpen, setIsSurpriseOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] =
    useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthScreenMode>('signin');
  const [authScreenInitialEmail, setAuthScreenInitialEmail] =
    useState<string>('');
  const [authScreenSuccessNotice, setAuthScreenSuccessNotice] = useState<
    string | null
  >(null);
  const [isRecoveryFlow, setIsRecoveryFlow] = useState<boolean>(() =>
    isPasswordRecoveryFlowActive()
  );
  const [incomingRecoveryUrl, setIncomingRecoveryUrl] = useState<string | null>(
    null
  );
  const [discoverInitialMood, setDiscoverInitialMood] = useState('all');
  const [discoverInitialGenre, setDiscoverInitialGenre] = useState('All');
  const [discoverInitialCategory, setDiscoverInitialCategory] =
    useState<CatalogueCategory>('discover');
  const [estimatorInitialMedia, setEstimatorInitialMedia] = useState<MediaItem | null>(
    null
  );
  const [estimatorInitialSeason, setEstimatorInitialSeason] = useState<
    number | undefined
  >(undefined);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  // Listen for Capacitor Android deep-link intents (custom scheme in.vertexstudios.cinemax://reset-password or HTTPS App Link)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleDeepLinkUrl = (urlStr?: string | null) => {
      if (!urlStr) return;
      const snapshot = inspectRecoveryUrlState(urlStr);
      if (snapshot.isRecoveryLink) {
        setIncomingRecoveryUrl(urlStr);
        setIsRecoveryFlow(true);
      }
    };

    const initialNativeDeepLink = (window as any).__CINEMAX_INITIAL_DEEPLINK__;
    if (typeof initialNativeDeepLink === 'string' && initialNativeDeepLink) {
      handleDeepLinkUrl(initialNativeDeepLink);
      (window as any).__CINEMAX_INITIAL_DEEPLINK__ = null;
    }

    const handleCustomEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ url?: string }>).detail;
      if (detail?.url) {
        handleDeepLinkUrl(detail.url);
      }
    };
    window.addEventListener('cinemax:deeplink', handleCustomEvent);

    let capListenerRemove: (() => void) | null = null;
    const capAppPlugin = (window as any).Capacitor?.Plugins?.App;
    if (capAppPlugin?.addListener) {
      try {
        const sub = capAppPlugin.addListener(
          'appUrlOpen',
          (data: { url?: string }) => {
            if (data?.url) {
              handleDeepLinkUrl(data.url);
            }
          }
        );
        if (sub && typeof sub.then === 'function') {
          sub.then((handle: any) => {
            capListenerRemove = () => handle?.remove?.();
          });
        } else if (sub && typeof sub.remove === 'function') {
          capListenerRemove = () => sub.remove();
        }
      } catch {
        // Ignore if App plugin is not registered
      }
    }

    return () => {
      window.removeEventListener('cinemax:deeplink', handleCustomEvent);
      capListenerRemove?.();
    };
  }, []);

  // Dynamic registry of all loaded media items across pages so Watchlist, Profile & Roulette have full access
  const [knownMedia, setKnownMedia] = useState<MediaItem[]>(() =>
    dedupeMediaItems([
      ...MEDIA_ITEMS,
      ...EXTRA_ANCHOR_ITEMS,
      ...getAllOfflineViewedMediaItems(),
    ])
  );

  const handleRegisterMedia = useCallback((newItems: MediaItem[]) => {
    setKnownMedia((prev) => {
      const canonicalMap = new Map<string, MediaItem>();
      for (const m of prev) {
        canonicalMap.set(getCanonicalMediaKey(m), m);
      }
      let changed = false;
      for (const item of newItems) {
        if (!item || !item.id) continue;
        const cKey = getCanonicalMediaKey(item);
        const existing = canonicalMap.get(cKey);
        if (!existing) {
          canonicalMap.set(cKey, item);
          changed = true;
        } else if (
          (!existing.posterUrl && item.posterUrl) ||
          (!existing.backdropUrl && item.backdropUrl) ||
          (!existing.seasonsList && item.seasonsList) ||
          (!existing.totalEpisodes && item.totalEpisodes) ||
          (!existing.runtime && item.runtime)
        ) {
          canonicalMap.set(cKey, mergeMediaItemMetadata(existing, item));
          changed = true;
        }
      }
      if (!changed) return prev;
      return dedupeMediaItems(Array.from(canonicalMap.values()));
    });
  }, []);

  // Local browser watchlist (used when signed out)
  const [localWatchlist, setLocalWatchlist] = useState<WatchlistEntry[]>(() => {
    try {
      const saved = localStorage.getItem('reelmind_watchlist');
      if (saved) return JSON.parse(saved);
    } catch {
      // Fallback
    }
    return INITIAL_WATCHLIST;
  });

  useEffect(() => {
    try {
      localStorage.setItem('reelmind_watchlist', JSON.stringify(localWatchlist));
    } catch (e) {
      console.warn('Could not persist watchlist to localStorage', e);
    }
  }, [localWatchlist]);

  // Local browser watched episodes (used when signed out or as fallback before migration)
  const [localWatchedEpisodes, setLocalWatchedEpisodes] = useState<WatchedEpisodeEntry[]>(() => {
    try {
      const saved = localStorage.getItem('cinemax_watched_episodes');
      if (saved) return JSON.parse(saved);
    } catch {
      // Fallback
    }
    return INITIAL_WATCHED_EPISODES;
  });

  useEffect(() => {
    try {
      localStorage.setItem('cinemax_watched_episodes', JSON.stringify(localWatchedEpisodes));
    } catch (e) {
      console.warn('Could not persist watched episodes to localStorage', e);
    }
  }, [localWatchedEpisodes]);

  // Supabase Auth & Persistent Cloud State
  const [supabaseConfigured, setSupabaseConfigured] = useState(false);
  const [securityWarning, setSecurityWarning] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [cloudWatchlist, setCloudWatchlist] = useState<WatchlistEntry[]>([]);
  const [watchHistory, setWatchHistory] = useState<WatchHistoryEntry[]>([]);
  const [cloudWatchedEpisodes, setCloudWatchedEpisodes] = useState<WatchedEpisodeEntry[]>([]);
  const [episodesTableReady, setEpisodesTableReady] = useState(true);
  const [isCloudLoading, setIsCloudLoading] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [migrationNeeded, setMigrationNeeded] = useState(false);
  const [isImportCompletedModalOpen, setIsImportCompletedModalOpen] =
    useState(false);

  const inFlightChecklistOps = useRef<Set<string>>(new Set());

  const isAuthenticated = Boolean(authUser);
  const activeWatchlist = isAuthenticated ? cloudWatchlist : localWatchlist;
  // When signed in, if public.watched_episodes is ready use cloudWatchedEpisodes; if migration hasn't been run yet, merge with localWatchedEpisodes so UI still works
  const activeWatchedEpisodes = isAuthenticated
    ? episodesTableReady
      ? cloudWatchedEpisodes
      : localWatchedEpisodes
    : localWatchedEpisodes;

  // Load user's profile, watchlist, watch history, and watched episodes from Supabase (with offline snapshot hydration & queue flush)
  const loadCloudUserData = useCallback(
    async (user: User) => {
      setIsCloudLoading(true);
      setCloudError(null);
      setSchemaMissing(false);

      // 1. Hydrate immediately from local user-scoped snapshot so offline launch has full watchlist & progress
      const cachedSnapshot = getCloudUserOfflineSnapshot(user.id);
      if (cachedSnapshot) {
        if (cachedSnapshot.profile) setUserProfile(cachedSnapshot.profile);
        setCloudWatchlist(cachedSnapshot.watchlist || []);
        setWatchHistory(cachedSnapshot.watchHistory || []);
        setCloudWatchedEpisodes(cachedSnapshot.watchedEpisodes || []);

        const cachedMediaSnapshots: MediaItem[] = [];
        (cachedSnapshot.watchlist || []).forEach((w) => {
          if (w.mediaSnapshot) cachedMediaSnapshots.push(w.mediaSnapshot);
        });
        (cachedSnapshot.watchHistory || []).forEach((h) => {
          if (h.mediaSnapshot) cachedMediaSnapshots.push(h.mediaSnapshot);
        });
        if (cachedMediaSnapshots.length > 0) {
          handleRegisterMedia(cachedMediaSnapshots);
        }
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsCloudLoading(false);
        return;
      }

      try {
        // 2. Flush any queued offline mutations before pulling fresh cloud state
        await flushOfflineSyncQueue(user.id);

        const [profileRes, watchlistRes, historyRes, episodesRes] = await Promise.all([
          fetchUserProfile(user),
          fetchUserWatchlist(user.id),
          fetchUserWatchHistory(user.id),
          fetchUserWatchedEpisodes(user.id),
        ]);

        if (profileRes.schemaMissing || watchlistRes.schemaMissing || historyRes.schemaMissing) {
          setSchemaMissing(true);
        }

        if (episodesRes.migrationNeeded) {
          setEpisodesTableReady(false);
          setMigrationNeeded(true);
        } else {
          setEpisodesTableReady(true);
          if (!episodesRes.error) {
            setCloudWatchedEpisodes(episodesRes.episodes);
          }
        }

        const firstError =
          profileRes.error ||
          watchlistRes.error ||
          historyRes.error ||
          episodesRes.error ||
          null;

        if (firstError && !isNetworkOfflineError(firstError)) {
          setCloudError(firstError);
        }

        if (profileRes.profile) {
          setUserProfile(profileRes.profile);
        }

        if (!watchlistRes.error) {
          setCloudWatchlist(watchlistRes.items);
        }
        if (!historyRes.error) {
          setWatchHistory(historyRes.history);
        }

        // Register any media snapshots stored in cloud records
        const snapshots: MediaItem[] = [];
        watchlistRes.items.forEach((w) => {
          if (w.mediaSnapshot) snapshots.push(w.mediaSnapshot);
        });
        historyRes.history.forEach((h) => {
          if (h.mediaSnapshot) snapshots.push(h.mediaSnapshot);
        });
        if (snapshots.length > 0) {
          handleRegisterMedia(snapshots);
        }
      } catch (err: any) {
        if (!isNetworkOfflineError(err?.message)) {
          setCloudError(err?.message || 'Failed to load user data from Supabase.');
        }
      } finally {
        setIsCloudLoading(false);
      }
    },
    [handleRegisterMedia]
  );

  // Persist signed-in user's cloud state locally for instant offline access
  useEffect(() => {
    if (!isAuthenticated || !authUser?.id) return;
    saveCloudUserOfflineSnapshot(authUser.id, {
      profile: userProfile,
      watchlist: cloudWatchlist,
      watchHistory,
      watchedEpisodes: cloudWatchedEpisodes,
    });
  }, [
    isAuthenticated,
    authUser?.id,
    userProfile,
    cloudWatchlist,
    watchHistory,
    cloudWatchedEpisodes,
  ]);

  // Automatically flush queued offline mutations when connectivity returns
  useEffect(() => {
    if (!isAuthenticated || !authUser?.id || typeof window === 'undefined') return;
    const handleReconnect = () => {
      void flushOfflineSyncQueue(authUser.id).then(({ syncedCount }) => {
        if (syncedCount > 0) {
          void loadCloudUserData(authUser);
        }
      });
    };
    window.addEventListener('online', handleReconnect);
    return () => window.removeEventListener('online', handleReconnect);
  }, [isAuthenticated, authUser, loadCloudUserData]);

  // Initialize Supabase client & auth listener
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;

    ensureSupabaseClient()
      .then(async ({ client, configured, securityWarning: secWarn }) => {
        if (!active) return;
        setSupabaseConfigured(configured);
        setSecurityWarning(secWarn);

        if (!client) {
          setIsAuthInitializing(false);
          return;
        }

        try {
          const { data } = await client.auth.getSession();
          if (!active) return;
          const initialUser = data.session?.user ?? null;
          activeAuthUserIdRef.current = initialUser?.id ?? null;
          setAuthUser(initialUser);
          if (initialUser) {
            lastLoadedCloudUserIdRef.current = initialUser.id;
            loadCloudUserData(initialUser);
          }
        } finally {
          if (active) {
            setIsAuthInitializing(false);
          }
        }

        const { data: sub } = client.auth.onAuthStateChange((event, session) => {
          if (!active) return;
          if (event === 'PASSWORD_RECOVERY') {
            setIsRecoveryFlow(true);
          }

          const nextUser = session?.user ?? null;
          const nextUserId = nextUser?.id ?? null;
          const prevUserId = activeAuthUserIdRef.current;
          activeAuthUserIdRef.current = nextUserId;

          setAuthUser(nextUser);

          if (nextUser) {
            // Avoid redundant full cloud data reloads when only the JWT token refreshed for the same user ID
            if (prevUserId !== nextUserId || event === 'USER_UPDATED') {
              lastLoadedCloudUserIdRef.current = nextUser.id;
              loadCloudUserData(nextUser);
            }
          } else {
            lastLoadedCloudUserIdRef.current = null;
            hasVerifiedInMemoryForUserRef.current = null;
            clearCachedVerifiedAdminUid();
            setVerifiedAdminUserId(null);
            setAdminAccessState('denied');
            setAdminCheckError(null);
            setUserProfile(null);
            setCloudWatchlist([]);
            setWatchHistory([]);
            setCloudWatchedEpisodes([]);
            setCloudError(null);
            setSchemaMissing(false);
            setMigrationNeeded(false);
            setSelectedMedia(null);
            setTrailerMedia(null);
            setOnlinePlaybackTarget(null);
            setIsSurpriseOpen(false);
            setIsSearchOpen(false);
            setIsAuthModalOpen(false);
            setIsChangePasswordModalOpen(false);
            setCurrentTab('home');
            setHomeHubMode('all');
          }
        });

        unsubscribe = () => sub.subscription.unsubscribe();
      })
      .catch(() => {
        if (active) {
          setIsAuthInitializing(false);
        }
      });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [loadCloudUserData]);

  const authUserId = authUser?.id ?? null;

  const verifyCurrentUserAdminAccess = useCallback(
    async (targetUserId: string, forceCheck = false) => {
      if (!targetUserId) return;

      // Avoid unnecessary network checks on token refresh when the same user ID was already verified in memory
      if (
        !forceCheck &&
        hasVerifiedInMemoryForUserRef.current === targetUserId
      ) {
        return;
      }

      const cachedForThisUser = isUserCachedAsVerifiedAdmin(targetUserId);
      if (cachedForThisUser) {
        setVerifiedAdminUserId(targetUserId);
        setAdminAccessState('allowed');
      } else {
        setAdminAccessState('loading');
      }

      try {
        const res = await checkAdminAccess();
        // Ensure the user did not sign out or switch accounts while the request was in flight
        if (activeAuthUserIdRef.current !== targetUserId) {
          return;
        }

        const previouslyVerified =
          isUserCachedAsVerifiedAdmin(targetUserId) ||
          hasVerifiedInMemoryForUserRef.current === targetUserId;

        const { nextState, keepVerifiedForUser } =
          deriveAdminStateFromCheckResult({
            userId: targetUserId,
            checkResult: res,
            previouslyVerifiedForUser: previouslyVerified,
          });

        if (nextState === 'allowed') {
          hasVerifiedInMemoryForUserRef.current = targetUserId;
          setCachedVerifiedAdminUid(targetUserId);
          setVerifiedAdminUserId(targetUserId);
          setAdminAccessState('allowed');
          setAdminCheckError(null);
        } else if (nextState === 'denied') {
          hasVerifiedInMemoryForUserRef.current = targetUserId;
          clearCachedVerifiedAdminUid();
          setVerifiedAdminUserId(null);
          setAdminAccessState('denied');
          setAdminCheckError(res.error);
        } else {
          // Transient error ('error'): keep verifiedAdminUserId if previously verified for this user ID
          setAdminAccessState('error');
          setAdminCheckError(
            res.error || 'Temporary error verifying administrator access.'
          );
          if (keepVerifiedForUser) {
            setVerifiedAdminUserId(targetUserId);
          }
        }
      } catch (err: any) {
        if (activeAuthUserIdRef.current !== targetUserId) {
          return;
        }
        setAdminAccessState('error');
        setAdminCheckError(
          err?.message || 'Temporary network error verifying administrator access.'
        );
      }
    },
    []
  );

  // Key admin verification strictly on session restoration completion and authUserId (not object identity)
  useEffect(() => {
    if (isAuthInitializing) {
      return;
    }

    if (!authUserId) {
      hasVerifiedInMemoryForUserRef.current = null;
      clearCachedVerifiedAdminUid();
      setVerifiedAdminUserId(null);
      setAdminAccessState('denied');
      setAdminCheckError(null);
      return;
    }

    // If a different user signed in than the cached admin UUID, clear stale state immediately
    const cachedUid = getCachedVerifiedAdminUid();
    if (cachedUid && cachedUid.toLowerCase() !== authUserId.toLowerCase()) {
      hasVerifiedInMemoryForUserRef.current = null;
      clearCachedVerifiedAdminUid();
      setVerifiedAdminUserId(null);
    }

    verifyCurrentUserAdminAccess(authUserId, false);
  }, [isAuthInitializing, authUserId, verifyCurrentUserAdminAccess]);

  const handleAdminVerifiedFromDashboard = useCallback(
    (confirmedAdminUid: string) => {
      const uid = confirmedAdminUid || authUserId;
      if (!uid || activeAuthUserIdRef.current !== uid) return;
      hasVerifiedInMemoryForUserRef.current = uid;
      setCachedVerifiedAdminUid(uid);
      setVerifiedAdminUserId(uid);
      setAdminAccessState('allowed');
      setAdminCheckError(null);
    },
    [authUserId]
  );

  const handleAdminExplicitlyDeniedFromDashboard = useCallback(() => {
    if (authUserId) {
      hasVerifiedInMemoryForUserRef.current = authUserId;
    }
    clearCachedVerifiedAdminUid();
    setVerifiedAdminUserId(null);
    setAdminAccessState('denied');
  }, [authUserId]);

  const {
    entries: journalEntries,
    getEntry: getJournalEntry,
    setRating: setJournalRating,
    setNote: setJournalNote,
  } = useJournal(authUserId);

  const selectedJournalEntry = selectedMedia ? getJournalEntry(selectedMedia) : undefined;

  const showAdminTab = shouldShowAdminTab({
    isAuthenticated,
    userId: authUserId,
    adminAccessState,
    verifiedAdminUserId,
  });

  // Hydrate initial ?title= deep-link once authenticated (never strips param while on AuthScreen)
  useEffect(() => {
    if (!isAuthenticated || deepLinkHydrationDoneRef.current) return;
    deepLinkHydrationDoneRef.current = true;
    const rawTitleParam = new URLSearchParams(window.location.search).get('title');
    if (!rawTitleParam) return;

    const parsed = parseTitleDeepLink(window.location.search);
    if (!parsed) {
      toast.error('Could not load shared title');
      updateUrlTitleParam(null, 'replace');
      return;
    }

    void resolveAndOpenDeepLink(parsed, { showLoadingToast: true });
  }, [isAuthenticated, resolveAndOpenDeepLink, toast]);

  // Centralized global keyboard shortcuts: Ctrl+K / ⌘K, /, and top-most-only layered Escape
  useEffect(() => {
    if (!isAuthenticated) return;

    const isEditableElement = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (el.isContentEditable) return true;
      return Boolean(el.closest('[contenteditable="true"]'));
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. Ctrl+K / Cmd+K — Toggle Spotlight Search from anywhere (avoid trapping behind DetailModal)
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        if (onlinePlaybackTarget) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        if (selectedMediaRef.current) {
          handleCloseDetailModal();
          setIsSearchOpen(true);
          return;
        }
        setNotificationsOpen(false);
        setIsSearchOpen((prev) => !prev);
        return;
      }

      // 2. `/` shortcut — Open Search when not typing and no blocking modal is open
      if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.shiftKey &&
        !isEditableElement(e.target)
      ) {
        const hasBlockingModal = Boolean(
          onlinePlaybackTarget ||
            selectedMediaRef.current ||
            trailerMedia ||
            isSurpriseOpen ||
            isImportCompletedModalOpen ||
            isChangePasswordModalOpen ||
            isAuthModalOpen ||
            isSearchOpen
        );
        if (!hasBlockingModal) {
          e.preventDefault();
          e.stopPropagation();
          setNotificationsOpen(false);
          setIsSearchOpen(true);
        }
        return;
      }

      // 3. Layered Escape — dismiss ONLY the single top-most open layer
      if (e.key === 'Escape') {
        // Priority 1: OnlinePlayerModal (z-[75])
        if (onlinePlaybackTarget) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          setOnlinePlaybackTarget(null);
          return;
        }
        // Priority 2: TrailerModal & AuthModal (z-[70]) — above DetailModal (z-[60])
        if (trailerMedia) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          setTrailerMedia(null);
          return;
        }
        if (isAuthModalOpen) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          setIsAuthModalOpen(false);
          return;
        }
        // Priority 3: DetailModal (z-[60])
        if (selectedMediaRef.current) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          handleCloseDetailModal();
          return;
        }
        // Priority 4: SearchOverlay (z-50)
        if (isSearchOpen) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          setIsSearchOpen(false);
          return;
        }
        // Priority 5: Active Sidebar Tool Modals (z-50)
        if (isSurpriseOpen) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          setIsSurpriseOpen(false);
          return;
        }
        if (isImportCompletedModalOpen) {
          // Defer to ImportCompletedModal's internal busy-state Escape guard
          return;
        }
        if (isChangePasswordModalOpen) {
          // Defer to ChangePasswordModal's internal submitting Escape guard
          return;
        }
        // Priority 5: Header notifications dropdown (Navbar handles its own drawer/menus if open)
        if (notificationsOpen) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          setNotificationsOpen(false);
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [
    isAuthenticated,
    onlinePlaybackTarget,
    isSearchOpen,
    trailerMedia,
    isSurpriseOpen,
    isImportCompletedModalOpen,
    isChangePasswordModalOpen,
    isAuthModalOpen,
    notificationsOpen,
    handleCloseDetailModal,
  ]);

  // Precompute O(1) lookup Maps for knownMedia, watchlist status, and episode counts across 150+ cards
  const knownMediaById = useMemo(() => {
    const map = new Map<string, MediaItem>();
    for (const item of knownMedia) {
      map.set(item.id, item);
    }
    return map;
  }, [knownMedia]);

  const watchlistStatusMap = useMemo(() => {
    const map = new Map<string, WatchStatus>();
    for (const item of activeWatchlist) {
      map.set(item.mediaId, item.status);
    }
    return map;
  }, [activeWatchlist]);

  const watchedEpisodesCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const ep of activeWatchedEpisodes) {
      map.set(ep.mediaId, (map.get(ep.mediaId) || 0) + 1);
    }
    return map;
  }, [activeWatchedEpisodes]);

  // Keep latest state in a synchronous ref so stable callbacks never invalidate React.memo on 150+ MediaCards
  const runtimeStateRef = useRef({
    isAuthenticated,
    authUser,
    userProfile,
    cloudWatchlist,
    localWatchlist,
    activeWatchlist,
    watchHistory,
    cloudWatchedEpisodes,
    localWatchedEpisodes,
    activeWatchedEpisodes,
    knownMediaById,
  });
  runtimeStateRef.current = {
    isAuthenticated,
    authUser,
    userProfile,
    cloudWatchlist,
    localWatchlist,
    activeWatchlist,
    watchHistory,
    cloudWatchedEpisodes,
    localWatchedEpisodes,
    activeWatchedEpisodes,
    knownMediaById,
  };

  const isInWatchlist = useCallback(
    (id: string) => watchlistStatusMap.has(id),
    [watchlistStatusMap]
  );

  const getWatchlistStatus = useCallback(
    (id: string): WatchStatus | undefined => watchlistStatusMap.get(id),
    [watchlistStatusMap]
  );

  const getWatchedEpisodesCount = useCallback(
    (mediaId: string): number => watchedEpisodesCountMap.get(mediaId) || 0,
    [watchedEpisodesCountMap]
  );

  const handleOpenAuthModal = useCallback((mode: 'signin' | 'signup' = 'signin') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  }, []);

  const handleSignOut = useCallback(async () => {
    activeAuthUserIdRef.current = null;
    lastLoadedCloudUserIdRef.current = null;
    hasVerifiedInMemoryForUserRef.current = null;
    clearCachedVerifiedAdminUid();
    setVerifiedAdminUserId(null);
    setAdminAccessState('denied');
    setAdminCheckError(null);
    setSelectedMedia(null);
    setTrailerMedia(null);
    setOnlinePlaybackTarget(null);
    setIsSurpriseOpen(false);
    setIsSearchOpen(false);
    setIsAuthModalOpen(false);
    navigateToTab('home', 'all');
    await signOutUser();
    setAuthUser(null);
    setUserProfile(null);
    setCloudWatchlist([]);
    setWatchHistory([]);
    setCloudWatchedEpisodes([]);
  }, [navigateToTab]);

  const handleToggleWatchlist = useCallback(async (mediaId: string, mediaObj?: MediaItem) => {
    const opKey = `toggle-${mediaId}`;
    if (inFlightChecklistOps.current.has(opKey)) return;
    inFlightChecklistOps.current.add(opKey);

    try {
      const {
        isAuthenticated: isAuthNow,
        authUser: userNow,
        cloudWatchlist: cloudNow,
        activeWatchlist: activeNow,
        knownMediaById: mediaMapNow,
      } = runtimeStateRef.current;
      const snapshot = mediaObj || mediaMapNow.get(mediaId);
      const displayTitle = snapshot?.title ? `"${snapshot.title}"` : 'Title';

      if (!isAuthNow || !userNow) {
        const existingLocal = activeNow.find((item) => item.mediaId === mediaId);
        if (existingLocal) {
          setLocalWatchlist((prev) => prev.filter((item) => item.mediaId !== mediaId));
          toast.info(`Removed ${displayTitle} from Checklist`, {
            actionLabel: 'Undo',
            onAction: () => {
              setLocalWatchlist((prev) =>
                prev.some((i) => i.mediaId === mediaId) ? prev : [existingLocal, ...prev]
              );
            },
          });
        } else {
          const newEntry: WatchlistEntry = {
            mediaId,
            status: 'plan_to_watch',
            isFavourite: false,
            addedAt: new Date().toISOString().split('T')[0],
            personalRating: 0,
            mediaSnapshot: snapshot,
          };
          setLocalWatchlist((prev) =>
            prev.some((i) => i.mediaId === mediaId) ? prev : [newEntry, ...prev]
          );
          toast.success(`Added ${displayTitle} to Checklist`);
        }
        return;
      }

      const existingCloud = cloudNow.find((item) => item.mediaId === mediaId);
      if (existingCloud) {
        const previous = [...cloudNow];
        setCloudWatchlist((prev) => prev.filter((item) => item.mediaId !== mediaId));
        const undoRestore = () => {
          setCloudWatchlist((prev) =>
            prev.some((i) => i.mediaId === mediaId) ? prev : [existingCloud, ...prev]
          );
          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            enqueueOfflineMutation({
              dedupeKey: `${userNow.id}:watchlist:${mediaId}`,
              userId: userNow.id,
              type: 'UPSERT_WATCHLIST',
              entry: existingCloud,
            });
            return;
          }
          void upsertWatchlistItem(userNow.id, existingCloud);
        };
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          enqueueOfflineMutation({
            dedupeKey: `${userNow.id}:watchlist:${mediaId}`,
            userId: userNow.id,
            type: 'DELETE_WATCHLIST',
            mediaId,
          });
          toast.info(`Removed ${displayTitle} from Checklist`, {
            actionLabel: 'Undo',
            onAction: undoRestore,
          });
          return;
        }
        const { error } = await deleteWatchlistItem(userNow.id, mediaId);
        if (error) {
          if (isNetworkOfflineError(error)) {
            enqueueOfflineMutation({
              dedupeKey: `${userNow.id}:watchlist:${mediaId}`,
              userId: userNow.id,
              type: 'DELETE_WATCHLIST',
              mediaId,
            });
            toast.info(`Removed ${displayTitle} from Checklist`, {
              actionLabel: 'Undo',
              onAction: undoRestore,
            });
          } else {
            setCloudError(error);
            setCloudWatchlist(previous);
            toast.error('Could not update Checklist. Please try again.');
          }
        } else {
          toast.info(`Removed ${displayTitle} from Checklist`, {
            actionLabel: 'Undo',
            onAction: undoRestore,
          });
        }
      } else {
        const optimisticEntry: WatchlistEntry = {
          mediaId,
          status: 'plan_to_watch',
          isFavourite: false,
          addedAt: new Date().toISOString().split('T')[0],
          personalRating: 0,
          mediaSnapshot: snapshot,
        };
        setCloudWatchlist((prev) => [optimisticEntry, ...prev]);
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          enqueueOfflineMutation({
            dedupeKey: `${userNow.id}:watchlist:${mediaId}`,
            userId: userNow.id,
            type: 'UPSERT_WATCHLIST',
            entry: optimisticEntry,
          });
          toast.success(`Added ${displayTitle} to Checklist`);
          return;
        }
        const { item, error, migrationNeeded: mig } = await upsertWatchlistItem(
          userNow.id,
          optimisticEntry
        );
        if (mig) setMigrationNeeded(true);
        if (error) {
          if (isNetworkOfflineError(error)) {
            enqueueOfflineMutation({
              dedupeKey: `${userNow.id}:watchlist:${mediaId}`,
              userId: userNow.id,
              type: 'UPSERT_WATCHLIST',
              entry: optimisticEntry,
            });
            toast.success(`Added ${displayTitle} to Checklist`);
          } else {
            setCloudError(error);
            setCloudWatchlist((prev) => prev.filter((i) => i.mediaId !== mediaId));
            toast.error('Could not save to Checklist. Please try again.');
          }
        } else {
          if (item) {
            setCloudWatchlist((prev) =>
              prev.map((i) => (i.mediaId === mediaId ? item : i))
            );
          }
          toast.success(`Added ${displayTitle} to Checklist`);
        }
      }
    } finally {
      inFlightChecklistOps.current.delete(opKey);
    }
  }, [toast]);

  const handleToggleFavourite = useCallback(async (mediaId: string, mediaObj?: MediaItem) => {
    const {
      isAuthenticated: isAuthNow,
      authUser: userNow,
      cloudWatchlist: cloudNow,
      activeWatchlist: activeNow,
      knownMediaById: mediaMapNow,
    } = runtimeStateRef.current;
    const snapshot = mediaObj || mediaMapNow.get(mediaId);
    const displayTitle = snapshot?.title ? `"${snapshot.title}"` : 'Title';

    if (!isAuthNow || !userNow) {
      const existingLocal = activeNow.find((item) => item.mediaId === mediaId);
      const nextFav = existingLocal ? !existingLocal.isFavourite : true;
      setLocalWatchlist((prev) => {
        const existing = prev.find((item) => item.mediaId === mediaId);
        if (existing) {
          return prev.map((item) =>
            item.mediaId === mediaId
              ? {
                  ...item,
                  isFavourite: nextFav,
                  mediaSnapshot: snapshot || item.mediaSnapshot,
                }
              : item
          );
        }
        return [
          {
            mediaId,
            status: 'plan_to_watch',
            isFavourite: true,
            addedAt: new Date().toISOString().split('T')[0],
            personalRating: 0,
            mediaSnapshot: snapshot,
          },
          ...prev,
        ];
      });
      if (nextFav) {
        toast.success(`Added ${displayTitle} to Favorites`);
      } else {
        toast.info(`Removed ${displayTitle} from Favorites`, {
          actionLabel: 'Undo',
          onAction: () => {
            setLocalWatchlist((prev) =>
              prev.map((i) => (i.mediaId === mediaId ? { ...i, isFavourite: true } : i))
            );
          },
        });
      }
      return;
    }

    const existing = cloudNow.find((item) => item.mediaId === mediaId);
    const nextFav = existing ? !existing.isFavourite : true;
    const updatedEntry: WatchlistEntry = existing
      ? {
          ...existing,
          isFavourite: nextFav,
          mediaSnapshot: snapshot || existing.mediaSnapshot,
        }
      : {
          mediaId,
          status: 'plan_to_watch',
          isFavourite: true,
          addedAt: new Date().toISOString().split('T')[0],
          personalRating: 0,
          mediaSnapshot: snapshot,
        };

    setCloudWatchlist((prev) => {
      if (existing) {
        return prev.map((i) => (i.mediaId === mediaId ? updatedEntry : i));
      }
      return [updatedEntry, ...prev];
    });

    const announceFav = () => {
      if (nextFav) {
        toast.success(`Added ${displayTitle} to Favorites`);
      } else if (existing) {
        toast.info(`Removed ${displayTitle} from Favorites`, {
          actionLabel: 'Undo',
          onAction: () => {
            const restored: WatchlistEntry = { ...updatedEntry, isFavourite: true };
            setCloudWatchlist((prev) =>
              prev.map((i) => (i.mediaId === mediaId ? restored : i))
            );
            if (typeof navigator !== 'undefined' && !navigator.onLine) {
              enqueueOfflineMutation({
                dedupeKey: `${userNow.id}:watchlist:${mediaId}`,
                userId: userNow.id,
                type: 'UPSERT_WATCHLIST',
                entry: restored,
              });
              return;
            }
            void upsertWatchlistItem(userNow.id, restored);
          },
        });
      }
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineMutation({
        dedupeKey: `${userNow.id}:watchlist:${mediaId}`,
        userId: userNow.id,
        type: 'UPSERT_WATCHLIST',
        entry: updatedEntry,
      });
      announceFav();
      return;
    }

    const { item, error, migrationNeeded: mig } = await upsertWatchlistItem(
      userNow.id,
      updatedEntry
    );
    if (mig) setMigrationNeeded(true);
    if (error) {
      if (isNetworkOfflineError(error)) {
        enqueueOfflineMutation({
          dedupeKey: `${userNow.id}:watchlist:${mediaId}`,
          userId: userNow.id,
          type: 'UPSERT_WATCHLIST',
          entry: updatedEntry,
        });
        announceFav();
      } else {
        setCloudError(error);
        toast.error('Could not update Favorites. Please try again.');
      }
    } else {
      if (item) {
        setCloudWatchlist((prev) =>
          prev.map((i) => (i.mediaId === mediaId ? item : i))
        );
      }
      announceFav();
    }
  }, [toast]);

  const handleUpdateWatchlistDetails = useCallback(
    async (
      mediaId: string,
      status: WatchStatus,
      rating?: number,
      notes?: string,
      mediaObj?: MediaItem,
      watchedAt?: string
    ) => {
      const {
        isAuthenticated: isAuthNow,
        authUser: userNow,
        cloudWatchlist: cloudNow,
        watchHistory: historyNow,
        knownMediaById: mediaMapNow,
      } = runtimeStateRef.current;
      const snapshot = mediaObj || mediaMapNow.get(mediaId);

      if (!isAuthNow || !userNow) {
        setLocalWatchlist((prev) => {
          const exists = prev.some((item) => item.mediaId === mediaId);
          if (exists) {
            return prev.map((item) => {
              if (item.mediaId === mediaId) {
                return {
                  ...item,
                  status,
                  updatedAt: watchedAt || new Date().toISOString().split('T')[0],
                  personalRating: rating !== undefined ? rating : item.personalRating,
                  personalNotes: notes !== undefined ? notes : item.personalNotes,
                  mediaSnapshot: snapshot || item.mediaSnapshot,
                };
              }
              return item;
            });
          } else {
            return [
              {
                mediaId,
                status,
                isFavourite: false,
                addedAt: new Date().toISOString().split('T')[0],
                updatedAt: watchedAt || new Date().toISOString().split('T')[0],
                personalRating: rating || 0,
                personalNotes: notes || '',
                mediaSnapshot: snapshot,
              },
              ...prev,
            ];
          }
        });
        return;
      }

      const previousList = [...cloudNow];
      const existing = cloudNow.find((item) => item.mediaId === mediaId);
      const nextEntry: WatchlistEntry = {
        mediaId,
        status,
        isFavourite: existing?.isFavourite ?? false,
        addedAt: existing?.addedAt || new Date().toISOString().split('T')[0],
        updatedAt: watchedAt || new Date().toISOString().split('T')[0],
        personalRating: rating !== undefined ? rating : existing?.personalRating || 0,
        personalNotes: notes !== undefined ? notes : existing?.personalNotes || '',
        mediaSnapshot: snapshot || existing?.mediaSnapshot,
      };

      setCloudWatchlist((prev) => {
        if (existing) {
          return prev.map((i) => (i.mediaId === mediaId ? nextEntry : i));
        }
        return [nextEntry, ...prev];
      });

      const isOfflineNow = typeof navigator !== 'undefined' && !navigator.onLine;
      if (isOfflineNow) {
        enqueueOfflineMutation({
          dedupeKey: `${userNow.id}:watchlist:${mediaId}`,
          userId: userNow.id,
          type: 'UPSERT_WATCHLIST',
          entry: nextEntry,
        });
      } else {
        const { item, error, migrationNeeded: mig } = await upsertWatchlistItem(
          userNow.id,
          nextEntry
        );
        if (mig) setMigrationNeeded(true);
        if (error) {
          if (isNetworkOfflineError(error)) {
            enqueueOfflineMutation({
              dedupeKey: `${userNow.id}:watchlist:${mediaId}`,
              userId: userNow.id,
              type: 'UPSERT_WATCHLIST',
              entry: nextEntry,
            });
          } else {
            setCloudError(error);
            // Roll back optimistic status change if database constraint rejected it
            setCloudWatchlist(previousList);
            return;
          }
        } else if (item) {
          setCloudWatchlist((prev) =>
            prev.map((i) => (i.mediaId === mediaId ? item : i))
          );
        }
      }

      // If marked as completed, also record/update watched history with date & personal rating
      if (status === 'completed') {
        const existingHistory = historyNow.find((h) => h.mediaId === mediaId);
        const targetWatchedAt =
          watchedAt || existingHistory?.watchedAt || new Date().toISOString();
        const targetMedia = snapshot || existing?.mediaSnapshot;
        const optimisticHistoryEntry: WatchHistoryEntry = {
          id: existingHistory?.id || `offline-hist-${mediaId}`,
          mediaId,
          tmdbId: 0,
          mediaType: targetMedia?.type || 'movie',
          watchedAt: targetWatchedAt,
          personalRating: nextEntry.personalRating,
          reviewNotes: nextEntry.personalNotes,
          runtimeMinutes: parseRuntimeMinutes(targetMedia),
          mediaSnapshot: targetMedia,
        };

        setWatchHistory((prev) => {
          const filtered = prev.filter((h) => h.mediaId !== mediaId);
          return [optimisticHistoryEntry, ...filtered].sort(
            (a, b) => new Date(b.watchedAt).getTime() - new Date(a.watchedAt).getTime()
          );
        });

        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          enqueueOfflineMutation({
            dedupeKey: `${userNow.id}:history:${mediaId}`,
            userId: userNow.id,
            type: 'UPSERT_HISTORY',
            payload: {
              mediaId,
              media: targetMedia,
              watchedAt: targetWatchedAt,
              personalRating: nextEntry.personalRating,
              reviewNotes: nextEntry.personalNotes,
            },
          });
          return;
        }

        const { entry: historyEntry, error: historyError } = await upsertWatchHistoryItem(
          userNow.id,
          {
            mediaId,
            media: targetMedia,
            watchedAt: targetWatchedAt,
            personalRating: nextEntry.personalRating,
            reviewNotes: nextEntry.personalNotes,
          }
        );
        if (historyError) {
          if (isNetworkOfflineError(historyError)) {
            enqueueOfflineMutation({
              dedupeKey: `${userNow.id}:history:${mediaId}`,
              userId: userNow.id,
              type: 'UPSERT_HISTORY',
              payload: {
                mediaId,
                media: targetMedia,
                watchedAt: targetWatchedAt,
                personalRating: nextEntry.personalRating,
                reviewNotes: nextEntry.personalNotes,
              },
            });
          } else {
            setCloudError(historyError);
          }
        } else if (historyEntry) {
          setWatchHistory((prev) => {
            const filtered = prev.filter((h) => h.mediaId !== mediaId);
            return [historyEntry, ...filtered].sort(
              (a, b) => new Date(b.watchedAt).getTime() - new Date(a.watchedAt).getTime()
            );
          });
        }
      }
    },
    []
  );

  const handleRemoveFromWatchlist = useCallback(async (mediaId: string) => {
    const {
      isAuthenticated: isAuthNow,
      authUser: userNow,
      cloudWatchlist: cloudNow,
      activeWatchlist: activeNow,
      knownMediaById: mediaMapNow,
    } = runtimeStateRef.current;
    const removedEntry = activeNow.find((item) => item.mediaId === mediaId);
    const snapshot = removedEntry?.mediaSnapshot || mediaMapNow.get(mediaId);
    const displayTitle = snapshot?.title ? `"${snapshot.title}"` : 'Title';

    if (!isAuthNow || !userNow) {
      setLocalWatchlist((prev) => prev.filter((item) => item.mediaId !== mediaId));
      if (removedEntry) {
        toast.info(`Removed ${displayTitle} from Checklist`, {
          actionLabel: 'Undo',
          onAction: () => {
            setLocalWatchlist((prev) =>
              prev.some((i) => i.mediaId === mediaId) ? prev : [removedEntry, ...prev]
            );
          },
        });
      }
      return;
    }

    const previous = [...cloudNow];
    const removedCloud = cloudNow.find((item) => item.mediaId === mediaId);
    setCloudWatchlist((prev) => prev.filter((item) => item.mediaId !== mediaId));

    const undoRestore = () => {
      if (!removedCloud) return;
      setCloudWatchlist((prev) =>
        prev.some((i) => i.mediaId === mediaId) ? prev : [removedCloud, ...prev]
      );
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        enqueueOfflineMutation({
          dedupeKey: `${userNow.id}:watchlist:${mediaId}`,
          userId: userNow.id,
          type: 'UPSERT_WATCHLIST',
          entry: removedCloud,
        });
        return;
      }
      void upsertWatchlistItem(userNow.id, removedCloud);
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineMutation({
        dedupeKey: `${userNow.id}:watchlist:${mediaId}`,
        userId: userNow.id,
        type: 'DELETE_WATCHLIST',
        mediaId,
      });
      if (removedCloud) {
        toast.info(`Removed ${displayTitle} from Checklist`, {
          actionLabel: 'Undo',
          onAction: undoRestore,
        });
      }
      return;
    }

    const { error } = await deleteWatchlistItem(userNow.id, mediaId);
    if (error) {
      if (isNetworkOfflineError(error)) {
        enqueueOfflineMutation({
          dedupeKey: `${userNow.id}:watchlist:${mediaId}`,
          userId: userNow.id,
          type: 'DELETE_WATCHLIST',
          mediaId,
        });
        if (removedCloud) {
          toast.info(`Removed ${displayTitle} from Checklist`, {
            actionLabel: 'Undo',
            onAction: undoRestore,
          });
        }
      } else {
        setCloudError(error);
        setCloudWatchlist(previous);
        toast.error('Could not remove from Checklist. Please try again.');
      }
    } else if (removedCloud) {
      toast.info(`Removed ${displayTitle} from Checklist`, {
        actionLabel: 'Undo',
        onAction: undoRestore,
      });
    }
  }, [toast]);

  const handleUpdateStatus = useCallback(
    async (mediaId: string, status: WatchStatus, mediaObj?: MediaItem) => {
      const { activeWatchlist: listNow, knownMediaById: mediaMapNow } = runtimeStateRef.current;
      const existing = listNow.find((item) => item.mediaId === mediaId);
      const snapshot = mediaObj || existing?.mediaSnapshot || mediaMapNow.get(mediaId);
      await handleUpdateWatchlistDetails(
        mediaId,
        status,
        existing?.personalRating,
        existing?.personalNotes,
        snapshot
      );
    },
    [handleUpdateWatchlistDetails]
  );

  // Auto-calculate TV show status based on watched episode count vs total known episodes
  const syncTvStatusAfterEpisodeChange = useCallback(
    async (media: MediaItem, newWatchedCount: number, totalKnownEpisodes: number) => {
      const { activeWatchlist: listNow } = runtimeStateRef.current;
      const currentEntry = listNow.find((w) => w.mediaId === media.id);
      const currentStatus = currentEntry?.status;

      if (totalKnownEpisodes > 0 && newWatchedCount >= totalKnownEpisodes) {
        if (currentStatus !== 'completed') {
          await handleUpdateStatus(media.id, 'completed', media);
        }
      } else if (newWatchedCount > 0) {
        // Auto-switch to Watching when at least 1 episode is watched (and not all episodes are watched)
        if (!currentStatus || currentStatus === 'plan_to_watch' || currentStatus === 'completed') {
          await handleUpdateStatus(media.id, 'watching', media);
        }
      }
    },
    [handleUpdateStatus]
  );

  // Toggle a single TV episode watched/unwatched
  const handleToggleEpisodeWatched = useCallback(
    async (
      media: MediaItem,
      seasonNumber: number,
      episodeNumber: number,
      watched: boolean,
      totalKnownEpisodes: number
    ) => {
      const opKey = `ep-${media.id}-s${seasonNumber}-e${episodeNumber}`;
      if (inFlightChecklistOps.current.has(opKey)) return;
      inFlightChecklistOps.current.add(opKey);

      try {
        const {
          isAuthenticated: isAuthNow,
          authUser: userNow,
          cloudWatchedEpisodes: cloudEpsNow,
          activeWatchedEpisodes: activeEpsNow,
        } = runtimeStateRef.current;

        const updateList = (prev: WatchedEpisodeEntry[]) => {
          const filtered = prev.filter(
            (e) =>
              !(
                e.mediaId === media.id &&
                e.seasonNumber === seasonNumber &&
                e.episodeNumber === episodeNumber
              )
          );
          if (watched) {
            return [
              ...filtered,
              {
                mediaId: media.id,
                seasonNumber,
                episodeNumber,
                watchedAt: new Date().toISOString(),
              },
            ];
          }
          return filtered;
        };

        const nextEpisodes = updateList(activeEpsNow);
        const newCountForShow = nextEpisodes.filter((e) => e.mediaId === media.id).length;

        // Always keep local storage in sync as a resilient fallback
        setLocalWatchedEpisodes((prev) => updateList(prev));

        if (isAuthNow && userNow) {
          const previousCloud = [...cloudEpsNow];
          setCloudWatchedEpisodes((prev) => updateList(prev));

          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            enqueueOfflineMutation({
              dedupeKey: `${userNow.id}:ep:${media.id}:${seasonNumber}:${episodeNumber}`,
              userId: userNow.id,
              type: 'TOGGLE_EPISODE',
              mediaId: media.id,
              seasonNumber,
              episodeNumber,
              watched,
            });
          } else {
            const { error, migrationNeeded: mig } = await toggleWatchedEpisodeInDb(
              userNow.id,
              media.id,
              seasonNumber,
              episodeNumber,
              watched
            );
            if (mig) {
              setEpisodesTableReady(false);
              setMigrationNeeded(true);
            } else if (error) {
              if (isNetworkOfflineError(error)) {
                enqueueOfflineMutation({
                  dedupeKey: `${userNow.id}:ep:${media.id}:${seasonNumber}:${episodeNumber}`,
                  userId: userNow.id,
                  type: 'TOGGLE_EPISODE',
                  mediaId: media.id,
                  seasonNumber,
                  episodeNumber,
                  watched,
                });
              } else {
                setCloudError(error);
                setCloudWatchedEpisodes(previousCloud);
                return;
              }
            }
          }
        }

        await syncTvStatusAfterEpisodeChange(media, newCountForShow, totalKnownEpisodes);
      } finally {
        inFlightChecklistOps.current.delete(opKey);
      }
    },
    [syncTvStatusAfterEpisodeChange]
  );

  // Batch toggle an entire TV season watched/unwatched
  const handleToggleSeasonWatched = useCallback(
    async (
      media: MediaItem,
      seasonNumber: number,
      episodeNumbers: number[],
      watched: boolean,
      totalKnownEpisodes: number
    ) => {
      const opKey = `season-${media.id}-s${seasonNumber}`;
      if (inFlightChecklistOps.current.has(opKey)) return;
      inFlightChecklistOps.current.add(opKey);

      try {
        const {
          isAuthenticated: isAuthNow,
          authUser: userNow,
          cloudWatchedEpisodes: cloudEpsNow,
          activeWatchedEpisodes: activeEpsNow,
        } = runtimeStateRef.current;

        const epSet = new Set(episodeNumbers);
        const updateList = (prev: WatchedEpisodeEntry[]) => {
          const filtered = prev.filter(
            (e) =>
              !(
                e.mediaId === media.id &&
                e.seasonNumber === seasonNumber &&
                epSet.has(e.episodeNumber)
              )
          );
          if (watched) {
            const now = new Date().toISOString();
            const added: WatchedEpisodeEntry[] = episodeNumbers.map((epNum) => ({
              mediaId: media.id,
              seasonNumber,
              episodeNumber: epNum,
              watchedAt: now,
            }));
            return [...filtered, ...added];
          }
          return filtered;
        };

        const nextEpisodes = updateList(activeEpsNow);
        const newCountForShow = nextEpisodes.filter((e) => e.mediaId === media.id).length;

        setLocalWatchedEpisodes((prev) => updateList(prev));

        if (isAuthNow && userNow) {
          const previousCloud = [...cloudEpsNow];
          setCloudWatchedEpisodes((prev) => updateList(prev));

          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            enqueueOfflineMutation({
              dedupeKey: `${userNow.id}:season:${media.id}:${seasonNumber}`,
              userId: userNow.id,
              type: 'SET_SEASON_EPISODES',
              mediaId: media.id,
              seasonNumber,
              episodeNumbers,
              watched,
            });
          } else {
            const { error, migrationNeeded: mig } = await setSeasonEpisodesWatchedInDb(
              userNow.id,
              media.id,
              seasonNumber,
              episodeNumbers,
              watched
            );
            if (mig) {
              setEpisodesTableReady(false);
              setMigrationNeeded(true);
            } else if (error) {
              if (isNetworkOfflineError(error)) {
                enqueueOfflineMutation({
                  dedupeKey: `${userNow.id}:season:${media.id}:${seasonNumber}`,
                  userId: userNow.id,
                  type: 'SET_SEASON_EPISODES',
                  mediaId: media.id,
                  seasonNumber,
                  episodeNumbers,
                  watched,
                });
              } else {
                setCloudError(error);
                setCloudWatchedEpisodes(previousCloud);
                return;
              }
            }
          }
        }

        await syncTvStatusAfterEpisodeChange(media, newCountForShow, totalKnownEpisodes);
      } finally {
        inFlightChecklistOps.current.delete(opKey);
      }
    },
    [syncTvStatusAfterEpisodeChange]
  );

  const handleDeleteHistoryEntry = useCallback(async (mediaId: string) => {
    const {
      isAuthenticated: isAuthNow,
      authUser: userNow,
      watchHistory: historyNow,
    } = runtimeStateRef.current;

    if (!isAuthNow || !userNow) {
      setLocalWatchlist((prev) =>
        prev.map((item) =>
          item.mediaId === mediaId ? { ...item, status: 'plan_to_watch' } : item
        )
      );
      return;
    }

    const prevHistory = [...historyNow];
    setWatchHistory((prev) => prev.filter((h) => h.mediaId !== mediaId));

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineMutation({
        dedupeKey: `${userNow.id}:history:${mediaId}`,
        userId: userNow.id,
        type: 'DELETE_HISTORY',
        mediaId,
      });
      return;
    }

    const { error } = await deleteWatchHistoryItem(userNow.id, mediaId);
    if (error) {
      if (isNetworkOfflineError(error)) {
        enqueueOfflineMutation({
          dedupeKey: `${userNow.id}:history:${mediaId}`,
          userId: userNow.id,
          type: 'DELETE_HISTORY',
          mediaId,
        });
      } else {
        setCloudError(error);
        setWatchHistory(prevHistory);
      }
    }
  }, []);

  const handleUpdateProfile = useCallback(
    async (updates: {
      displayName: string;
      username?: string | null;
      bio?: string;
      favoriteGenres?: string[];
    }): Promise<{ error: string | null }> => {
      const { authUser: userNow } = runtimeStateRef.current;
      if (!userNow) {
        return { error: 'You must be signed in to update your profile.' };
      }
      const { profile, error } = await updateUserProfile(userNow.id, updates);
      if (profile) {
        setUserProfile({
          ...profile,
          email: userNow.email,
        });
      }
      return { error };
    },
    []
  );

  const handleUploadAvatar = useCallback(
    async (
      fileBlob: Blob,
      mimeType: string
    ): Promise<{ error: string | null; bucketSetupNeeded?: boolean }> => {
      const {
        authUser: userNow,
        isAuthenticated: isAuthNow,
        userProfile: profileNow,
      } = runtimeStateRef.current;
      if (!userNow || !isAuthNow) {
        return { error: 'You must be signed in to upload a profile picture.' };
      }
      const { profile, error, bucketSetupNeeded } = await uploadUserAvatar({
        fileBlob,
        mimeType,
        previousAvatarUrl: profileNow?.avatarUrl || null,
      });
      if (error || !profile) {
        return {
          error: error || 'Failed to upload profile picture.',
          bucketSetupNeeded,
        };
      }
      setUserProfile({
        ...profile,
        email: userNow.email,
      });
      return { error: null };
    },
    []
  );

  const handleRemoveAvatar = useCallback(async (): Promise<{ error: string | null }> => {
    const {
      authUser: userNow,
      isAuthenticated: isAuthNow,
      userProfile: profileNow,
    } = runtimeStateRef.current;
    if (!userNow || !isAuthNow) {
      return { error: 'You must be signed in to remove your profile picture.' };
    }
    const { profile, error } = await removeUserAvatar(profileNow?.avatarUrl || null);
    if (error) {
      return { error };
    }
    if (profile) {
      setUserProfile({
        ...profile,
        email: userNow.email,
        avatarUrl: null,
      });
    } else {
      setUserProfile((prev) => (prev ? { ...prev, avatarUrl: null } : null));
    }
    return { error: null };
  }, []);

  // Local watchlist items not yet in cloud watchlist (memoized with O(1) Set & Map lookup)
  const pendingLocalItems = useMemo(() => {
    if (!isAuthenticated || localWatchlist.length === 0) return [];
    const cloudIds = new Set<string>();
    for (const c of cloudWatchlist) {
      cloudIds.add(c.mediaId);
    }
    const result: WatchlistEntry[] = [];
    for (const localItem of localWatchlist) {
      if (!cloudIds.has(localItem.mediaId)) {
        result.push({
          ...localItem,
          mediaSnapshot: localItem.mediaSnapshot || knownMediaById.get(localItem.mediaId),
        });
      }
    }
    return result;
  }, [isAuthenticated, localWatchlist, cloudWatchlist, knownMediaById]);

  const handleImportLocalWatchlist = useCallback(async () => {
    const { authUser: userNow, localWatchedEpisodes: localEpsNow } = runtimeStateRef.current;
    if (!userNow || pendingLocalItems.length === 0) return;
    setIsCloudLoading(true);
    setCloudError(null);
    const { items, error } = await batchImportLocalWatchlist(userNow.id, pendingLocalItems);
    if (error) {
      setCloudError(error);
    } else if (items.length > 0) {
      // Also import any completed local items into watch_history
      const completedLocal = pendingLocalItems.filter((i) => i.status === 'completed');
      for (const comp of completedLocal) {
        await upsertWatchHistoryItem(userNow.id, {
          mediaId: comp.mediaId,
          media: comp.mediaSnapshot,
          watchedAt: comp.addedAt,
          personalRating: comp.personalRating,
          reviewNotes: comp.personalNotes,
        });
      }
      // Also import any local watched episodes
      if (localEpsNow.length > 0) {
        await batchImportLocalWatchedEpisodes(userNow.id, localEpsNow);
      }
      await loadCloudUserData(userNow);
    }
    setIsCloudLoading(false);
  }, [pendingLocalItems, loadCloudUserData]);

  const handleExploreMood = useCallback((moodId: string) => {
    setDiscoverInitialMood(moodId);
    setDiscoverInitialGenre('All');
    setDiscoverInitialCategory('discover');
    setCurrentTab('discover');
    scrollContentToTop(0);
  }, [scrollContentToTop]);

  const handleExploreCategory = useCallback((category: CatalogueCategory) => {
    setDiscoverInitialCategory(category);
    setDiscoverInitialMood('all');
    setDiscoverInitialGenre('All');
    setCurrentTab('discover');
    scrollContentToTop(0);
  }, [scrollContentToTop]);

  const handleExploreGenre = useCallback((genre: string) => {
    setDiscoverInitialGenre(genre);
    setDiscoverInitialCategory('discover');
    setDiscoverInitialMood('all');
    setCurrentTab('discover');
    scrollContentToTop(0);
  }, [scrollContentToTop]);

  const handleSelectMedia = useCallback((media: MediaItem) => {
    const slug = getTitleDeepLinkSlug(media);
    const isAlreadyOpen = Boolean(selectedMediaRef.current);
    updateUrlTitleParam(slug, isAlreadyOpen ? 'replace' : 'push');
    setSelectedMedia(media);
  }, []);

  const handlePlayTrailer = useCallback((media: MediaItem) => {
    setTrailerMedia(media);
  }, []);

  const handlePlayOnline = useCallback(
    (media: MediaItem, seasonNumber?: number, episodeNumber?: number) => {
      setOnlinePlaybackTarget({ media, seasonNumber, episodeNumber });
    },
    []
  );

  const handleNavbarTabChange = useCallback(
    (tab: TabView, hubMode?: HomeHubMode) => {
      navigateToTab(tab, hubMode);
      scrollContentToTop(0);
    },
    [navigateToTab, scrollContentToTop]
  );

  const handleOpenSurprise = useCallback(() => {
    setIsSurpriseOpen(true);
  }, []);

  const handleQuickSearchClick = useCallback(() => {
    setIsSearchOpen(true);
  }, []);

  const handleOpenEstimatorFromDiscover = useCallback(() => {
    navigateToTab('estimator');
    scrollContentToTop(0);
  }, [navigateToTab, scrollContentToTop]);

  const handleNavigateDiscover = useCallback(() => {
    setCurrentTab('discover');
  }, []);

  const handleOpenImportCompleted = useCallback(() => {
    setIsImportCompletedModalOpen(true);
  }, []);

  const handleOpenChangePassword = useCallback(() => {
    setIsChangePasswordModalOpen(true);
  }, []);

  const handleClearInitialEstimatorMedia = useCallback(() => {
    setEstimatorInitialMedia(null);
    setEstimatorInitialSeason(undefined);
  }, []);

  const handleRetryCloudData = useCallback(() => {
    const { authUser: userNow } = runtimeStateRef.current;
    if (userNow) {
      void loadCloudUserData(userNow);
    }
  }, [loadCloudUserData]);

  const handleManualSync = useCallback(() => {
    const { authUser: userNow } = runtimeStateRef.current;
    if (userNow) {
      toast.info('Syncing offline changes…');
      void flushOfflineSyncQueue(userNow.id)
        .then(() => {
          toast.success('Library synced');
        })
        .catch(() => {
          toast.error('Sync failed. Will retry automatically.');
        });
    }
  }, [toast]);

  const handleToggleNotifications = useCallback(() => {
    setNotificationsOpen((prev) => !prev);
  }, []);

  const handleOpenAdminTab = useCallback(() => {
    navigateToTab('admin');
    scrollContentToTop(0);
  }, [navigateToTab, scrollContentToTop]);

  const upcomingNotifications = useMemo(() => {
    return knownMedia
      .filter((m) => m.year >= 2024 && (m.backdropUrl || m.posterUrl))
      .sort((a, b) => b.year - a.year || b.rating - a.rating)
      .slice(0, 6);
  }, [knownMedia]);

  const sidebarContinueWatching = useMemo<SidebarContinueItem[]>(() => {
    const seen = new Set<string>();
    const list: SidebarContinueItem[] = [];

    for (const w of activeWatchlist) {
      if (w.status !== 'watching') continue;
      const media = knownMediaById.get(w.mediaId) || w.mediaSnapshot;
      if (!media || seen.has(media.id)) continue;
      seen.add(media.id);
      const watchedCount = getWatchedEpisodesCount(media.id);
      const totalEps = media.totalEpisodes || 0;
      const progressLabel =
        media.type === 'tv' && watchedCount > 0
          ? totalEps > 0
            ? `EP ${watchedCount} / ${totalEps}`
            : `EP ${watchedCount} watched`
          : 'Watching';
      list.push({ media, progressLabel });
    }

    for (const ep of activeWatchedEpisodes) {
      if (seen.has(ep.mediaId)) continue;
      const st = getWatchlistStatus(ep.mediaId);
      if (st === 'completed' || st === 'dropped') continue;
      const media = knownMediaById.get(ep.mediaId);
      if (!media) continue;
      seen.add(media.id);
      const watchedCount = getWatchedEpisodesCount(media.id);
      const totalEps = media.totalEpisodes || 0;
      const progressLabel =
        totalEps > 0 ? `EP ${watchedCount} / ${totalEps}` : `EP ${watchedCount} watched`;
      list.push({ media, progressLabel });
    }

    return list.slice(0, 4);
  }, [
    activeWatchlist,
    activeWatchedEpisodes,
    knownMediaById,
    getWatchedEpisodesCount,
    getWatchlistStatus,
  ]);

  const selectedWatchlistEntry = selectedMedia
    ? activeWatchlist.find((item) => item.mediaId === selectedMedia.id)
    : undefined;

  const selectedHistoryEntry = selectedMedia
    ? watchHistory.find((h) => h.mediaId === selectedMedia.id)
    : undefined;

  // Build local fallback watchHistory when signed out so ProfileView shows local completed items with runtime
  const effectiveWatchHistory: WatchHistoryEntry[] = useMemo(
    () =>
      isAuthenticated
        ? watchHistory
        : localWatchlist
            .filter((w) => w.status === 'completed')
            .map((w) => {
              const media = knownMediaById.get(w.mediaId) || w.mediaSnapshot;
              return {
                id: `local-${w.mediaId}`,
                mediaId: w.mediaId,
                tmdbId: 0,
                mediaType: media?.type || 'movie',
                watchedAt: w.updatedAt || w.addedAt,
                personalRating: w.personalRating,
                reviewNotes: w.personalNotes,
                runtimeMinutes: parseRuntimeMinutes(media),
                mediaSnapshot: media,
              };
            }),
    [isAuthenticated, watchHistory, localWatchlist, knownMediaById]
  );

  // Proactively warm watchlist & watch history poster assets in Service Worker CacheStorage
  useEffect(() => {
    warmWatchlistAndHistoryMediaAssets(
      activeWatchlist,
      effectiveWatchHistory,
      knownMedia
    );
  }, [activeWatchlist, effectiveWatchHistory, knownMedia]);

  const viewFallback = (
    <div className="py-24 flex flex-col items-center justify-center gap-3 text-[#6B7280] dark:text-[#a1a1aa]">
      <Loader2 className="w-6 h-6 text-[#E11D2E] animate-spin" />
      <span className="text-xs font-medium">Loading view…</span>
    </div>
  );

  // 1. While checking persisted Supabase session on launch, show branded splash loader
  if (isAuthInitializing) {
    return (
      <div className="min-h-screen cm-light-canvas text-[#111827] dark:text-[#f4f4f5] flex flex-col items-center justify-center p-6 font-['Plus_Jakarta_Sans']">
        <div className="flex flex-col items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#E11D2E] flex items-center justify-center text-white shadow-xl shadow-[#E11D2E]/25">
            <Film className="w-7 h-7 stroke-[2.2]" />
          </div>
          <div className="text-center space-y-1.5">
            <div className="font-['Outfit'] text-2xl font-extrabold tracking-[0.06em] uppercase text-[#E11D2E]">
              CineMax
            </div>
            <div className="flex items-center justify-center gap-2 text-xs text-[#6B7280] dark:text-[#a1a1aa]">
              <Loader2 className="w-3.5 h-3.5 text-[#E11D2E] animate-spin" />
              <span>Restoring your session…</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. When a password recovery link or PASSWORD_RECOVERY auth event is active, render ResetPasswordScreen
  if (isRecoveryFlow) {
    return (
      <Suspense fallback={viewFallback}>
        <ResetPasswordScreen
          incomingRecoveryUrl={incomingRecoveryUrl}
          userEmail={authUser?.email || null}
          onResetComplete={async (resetEmail) => {
            const targetEmail = resetEmail || authUser?.email || '';
            clearPasswordRecoveryFlowState();
            setIsRecoveryFlow(false);
            setIncomingRecoveryUrl(null);
            if (targetEmail) {
              setAuthScreenInitialEmail(targetEmail);
            }
            setAuthScreenSuccessNotice(
              'Password updated! Sign in below with your new password on the CineMax website or Android app.'
            );
            setAuthModalMode('signin');
            if (authUser) {
              await handleSignOut();
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onRequestNewResetLink={async (prefillEmail) => {
            clearPasswordRecoveryFlowState();
            setIsRecoveryFlow(false);
            setIncomingRecoveryUrl(null);
            setAuthScreenSuccessNotice(null);
            if (prefillEmail) {
              setAuthScreenInitialEmail(prefillEmail);
            }
            setAuthModalMode('forgot_password');
            if (authUser) {
              await handleSignOut();
            }
          }}
          onCancelToSignIn={async () => {
            clearPasswordRecoveryFlowState();
            setIsRecoveryFlow(false);
            setIncomingRecoveryUrl(null);
            setAuthScreenSuccessNotice(null);
            setAuthModalMode('signin');
            if (authUser) {
              await handleSignOut();
            }
          }}
        />
      </Suspense>
    );
  }

  // 3. When no valid session exists, show the full-screen Sign In / Sign Up / Forgot Password screen before the Home page
  if (!isAuthenticated) {
    return (
      <AuthScreen
        supabaseConfigured={supabaseConfigured}
        securityWarning={securityWarning}
        initialMode={authModalMode}
        initialEmail={authScreenInitialEmail}
        initialSuccessNotice={authScreenSuccessNotice}
        onSupabaseReconnected={(configured, secWarn) => {
          setSupabaseConfigured(configured);
          setSecurityWarning(secWarn);
        }}
        onAuthSuccess={() => {
          setAuthScreenSuccessNotice(null);
          navigateToTab('home', 'all');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    );
  }

  return (
    <div className="cm-min-h-dvh lg:h-dvh lg:overflow-hidden cm-light-canvas text-[#111827] dark:text-[#f4f4f5] font-['Plus_Jakarta_Sans'] overflow-x-clip lg:p-3 xl:p-4 pb-[calc(env(safe-area-inset-bottom,0px)+5.2rem)] lg:pb-3 xl:pb-4">
      {/* Main Rounded Application Shell */}
      <div className="w-full max-w-[1520px] mx-auto cm-light-shell lg:rounded-[30px] overflow-x-clip lg:overflow-hidden flex flex-col lg:flex-row lg:p-4 lg:gap-4 min-h-dvh lg:min-h-0 lg:h-full lg:max-h-full">
        {/* Desktop Left White Vertical Sidebar (Branding, Primary Links, Tools, Continue Watching) */}
        <DesktopSidebar
          currentTab={currentTab}
          onTabChange={handleNavbarTabChange}
          watchlistCount={activeWatchlist.length}
          continueWatchingItems={sidebarContinueWatching}
          onSelectMedia={handleSelectMedia}
          isAdmin={showAdminTab}
          notificationCount={upcomingNotifications.length}
          isNotificationsOpen={notificationsOpen}
          onOpenSurprise={handleOpenSurprise}
          onOpenEstimator={handleOpenEstimatorFromDiscover}
          onOpenImportCompleted={handleOpenImportCompleted}
          onToggleNotifications={handleToggleNotifications}
          onOpenAdmin={handleOpenAdminTab}
        />

        {/* Right Primary Column: Pinned Horizontal Top Bar + Internal Scroll Pane */}
        <div className="flex-1 min-w-0 lg:min-h-0 flex flex-col lg:overflow-hidden">
          {/* Responsive Horizontal Top Bar & Mobile Navigation */}
          <Navbar
            currentTab={currentTab}
            homeHubMode={homeHubMode}
            activeGenre={currentTab === 'discover' ? discoverInitialGenre : undefined}
            onTabChange={handleNavbarTabChange}
            onExploreGenre={handleExploreGenre}
            watchlistCount={activeWatchlist.length}
            onOpenSurprise={handleOpenSurprise}
            onQuickSearchClick={handleQuickSearchClick}
            onOpenImportCompleted={handleOpenImportCompleted}
            onSelectMedia={handleSelectMedia}
            upcomingNotifications={upcomingNotifications}
            userId={authUser?.id}
            onManualSync={handleManualSync}
            isAuthenticated={isAuthenticated}
            isAdmin={showAdminTab}
            userProfile={userProfile}
            userEmail={authUser?.email}
            onOpenAuthModal={handleOpenAuthModal}
            onOpenChangePassword={handleOpenChangePassword}
            onSignOut={handleSignOut}
            notificationsOpen={notificationsOpen}
            onSetNotificationsOpen={setNotificationsOpen}
            continueWatchingItems={sidebarContinueWatching}
          />

          {/* Desktop Internal Scroll Pane: Banner + Active View + Footer */}
          <div
            ref={mainScrollRef}
            className="flex-1 lg:min-h-0 lg:overflow-y-auto cm-main-scroll flex flex-col lg:pb-3"
          >
            {/* Subtle Offline Mode & Cloud Sync Status Banner */}
            <OfflineStatusBanner
              userId={authUser?.id}
              watchlistCount={activeWatchlist.length}
              onManualSync={handleManualSync}
            />

            {/* Main View Area */}
          <main className="flex-1 w-full px-3 min-[380px]:px-4 sm:px-6 pt-3 sm:pt-3.5">
            <div
              key={`${currentTab}-${currentTab === 'home' ? homeHubMode : ''}`}
              className="cm-view-enter"
            >
            {currentTab === 'home' && (
              <HomeView
                initialItems={MEDIA_ITEMS}
                allMedia={knownMedia}
                hubMode={homeHubMode}
                isOverlayOpen={Boolean(
                  isSearchOpen ||
                    selectedMedia ||
                    trailerMedia ||
                    onlinePlaybackTarget ||
                    isSurpriseOpen ||
                    isImportCompletedModalOpen ||
                    isAuthModalOpen ||
                    isChangePasswordModalOpen ||
                    notificationsOpen
                )}
                watchlist={activeWatchlist}
                watchedEpisodes={activeWatchedEpisodes}
                watchHistory={effectiveWatchHistory}
                userProfile={userProfile}
                isInWatchlist={isInWatchlist}
                getWatchlistStatus={getWatchlistStatus}
                onToggleWatchlist={handleToggleWatchlist}
                onUpdateStatus={handleUpdateStatus}
                onRemoveFromWatchlist={handleRemoveFromWatchlist}
                getWatchedEpisodesCount={getWatchedEpisodesCount}
                onSelectMedia={handleSelectMedia}
                onPlayTrailer={handlePlayTrailer}
                onExploreMood={handleExploreMood}
                onExploreCategory={handleExploreCategory}
                onExploreGenre={handleExploreGenre}
                onNavigateTab={navigateToTab}
                onRegisterMedia={handleRegisterMedia}
              />
            )}

        <Suspense fallback={viewFallback}>
          {currentTab === 'discover' && (
            <DiscoverView
              isInWatchlist={isInWatchlist}
              getWatchlistStatus={getWatchlistStatus}
              onToggleWatchlist={handleToggleWatchlist}
              onUpdateStatus={handleUpdateStatus}
              onRemoveFromWatchlist={handleRemoveFromWatchlist}
              getWatchedEpisodesCount={getWatchedEpisodesCount}
              onSelectMedia={handleSelectMedia}
              onPlayTrailer={handlePlayTrailer}
              onOpenEstimator={handleOpenEstimatorFromDiscover}
              initialMood={discoverInitialMood}
              initialCategory={discoverInitialCategory}
              initialGenre={discoverInitialGenre}
              onRegisterMedia={handleRegisterMedia}
              onScrollToTop={scrollContentToTop}
            />
          )}

          {currentTab === 'watchlist' && (
            <WatchlistView
              watchlist={activeWatchlist}
              allMedia={knownMedia}
              watchedEpisodes={activeWatchedEpisodes}
              onRemoveFromWatchlist={handleRemoveFromWatchlist}
              onUpdateStatus={handleUpdateStatus}
              onToggleFavourite={handleToggleFavourite}
              onSelectMedia={handleSelectMedia}
              onNavigateHome={handleNavigateDiscover}
              isAuthenticated={isAuthenticated}
              isLoading={isCloudLoading}
              error={cloudError}
              schemaMissing={schemaMissing}
              migrationNeeded={migrationNeeded}
              onRetry={authUser ? handleRetryCloudData : undefined}
              onOpenAuthModal={handleOpenAuthModal}
              pendingLocalCount={pendingLocalItems.length}
              onImportLocalWatchlist={handleImportLocalWatchlist}
              onOpenImportCompleted={handleOpenImportCompleted}
              journalEntries={journalEntries}
            />
          )}

          {currentTab === 'estimator' && (
            <QualityFileSizeEstimator
              allMedia={knownMedia}
              initialMedia={estimatorInitialMedia}
              initialSeasonNumber={estimatorInitialSeason}
              onClearInitialMedia={handleClearInitialEstimatorMedia}
              onSelectMediaDetail={handleSelectMedia}
              onRegisterMedia={handleRegisterMedia}
            />
          )}

          {currentTab === 'profile' && (
            <ProfileView
              watchlist={activeWatchlist}
              watchHistory={effectiveWatchHistory}
              userProfile={userProfile}
              userEmail={authUser?.email}
              isAuthenticated={isAuthenticated}
              isLoading={isCloudLoading}
              error={cloudError}
              schemaMissing={schemaMissing}
              onRetry={authUser ? handleRetryCloudData : undefined}
              onOpenAuthModal={handleOpenAuthModal}
              onOpenChangePassword={handleOpenChangePassword}
              onSignOut={handleSignOut}
              onUpdateProfile={handleUpdateProfile}
              onUploadAvatar={handleUploadAvatar}
              onRemoveAvatar={handleRemoveAvatar}
              onDeleteHistoryEntry={handleDeleteHistoryEntry}
              onOpenImportCompleted={handleOpenImportCompleted}
              watchedEpisodes={activeWatchedEpisodes}
              journalEntries={journalEntries}
              allMedia={knownMedia}
              onSelectMedia={handleSelectMedia}
              onNavigateTab={navigateToTab}
            />
          )}

          {currentTab === 'admin' && (
            <AdminDashboardView
              isAuthenticated={isAuthenticated}
              isAuthInitializing={isAuthInitializing}
              adminAccessState={adminAccessState}
              adminCheckError={adminCheckError}
              currentUserId={authUserId}
              currentUserEmail={authUser?.email || null}
              onOpenAuthModal={handleOpenAuthModal}
              onExitAdmin={() => navigateToTab('home')}
              onRetryAdminAccess={() =>
                authUserId
                  ? verifyCurrentUserAdminAccess(authUserId, true)
                  : undefined
              }
              onAdminVerified={handleAdminVerifiedFromDashboard}
              onAdminExplicitlyDenied={handleAdminExplicitlyDeniedFromDashboard}
            />
          )}
        </Suspense>
            </div>
      </main>

          {/* Clean Editorial Footer */}
          <footer className="border-t border-[#E5E7EB] dark:border-white/10 mt-auto">
            <div className="px-4 sm:px-6 py-5 sm:py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B7280] dark:text-[#a1a1aa]">
              <div className="flex items-center gap-2 text-center sm:text-left">
                <div className="w-5 h-5 rounded-md bg-[#E11D2E] text-white flex items-center justify-center shrink-0">
                  <Film className="w-3 h-3 stroke-[2.2]" />
                </div>
                <span className="font-['Outfit'] font-bold text-[#111827] dark:text-[#f4f4f5]">CineMax</span>
                <span>· Discovery, Checklist &amp; Journal</span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:gap-5">
                <button
                  onClick={() => {
                    navigateToTab('home', 'all');
                    scrollContentToTop(0);
                  }}
                  className="py-1 hover:text-[#111827] dark:hover:text-white transition-colors"
                >
                  Home
                </button>
                <button
                  onClick={() => {
                    navigateToTab('home', 'movies');
                    scrollContentToTop(0);
                  }}
                  className="py-1 hover:text-[#111827] dark:hover:text-white transition-colors"
                >
                  Movies
                </button>
                <button
                  onClick={() => {
                    navigateToTab('home', 'series');
                    scrollContentToTop(0);
                  }}
                  className="py-1 hover:text-[#111827] dark:hover:text-white transition-colors"
                >
                  TV Series
                </button>
                <button
                  onClick={() => {
                    navigateToTab('discover');
                    scrollContentToTop(0);
                  }}
                  className="py-1 hover:text-[#111827] dark:hover:text-white transition-colors"
                >
                  Explore
                </button>
                <button
                  onClick={() => {
                    navigateToTab('watchlist');
                    scrollContentToTop(0);
                  }}
                  className="py-1 hover:text-[#111827] dark:hover:text-white transition-colors"
                >
                  Favorites
                </button>
                <button
                  onClick={() => {
                    navigateToTab('estimator');
                    scrollContentToTop(0);
                  }}
                  className="py-1 hover:text-[#111827] dark:hover:text-white transition-colors"
                >
                  Size Tool
                </button>
                <button
                  onClick={() => setIsSurpriseOpen(true)}
                  className="py-1 text-[#E11D2E] font-semibold hover:text-[#C81525] dark:hover:text-[#ff6b6b] transition-colors"
                >
                  Surprise Me
                </button>
              </div>

              <div className="text-[#9CA3AF] dark:text-[#71717a] font-mono text-[11px] tabular-nums">
                © {new Date().getFullYear()} CineMax. All rights reserved.
              </div>
            </div>
          </footer>
          </div>
        </div>
      </div>

      {/* Global Modals & Overlays (Mounted outside clipped rounded shell) */}
      <Suspense fallback={null}>
        <AnimatePresence>
          {selectedMedia && (
            <DetailModal
              key={`detail-${selectedMedia.id}`}
              media={selectedMedia}
              onClose={handleCloseDetailModal}
              isInWatchlist={isInWatchlist(selectedMedia.id)}
              isFavourite={Boolean(selectedWatchlistEntry?.isFavourite)}
              watchlistStatus={selectedWatchlistEntry?.status}
              personalRating={
                selectedJournalEntry?.rating ||
                selectedWatchlistEntry?.personalRating ||
                selectedHistoryEntry?.personalRating
              }
              personalNotes={
                selectedJournalEntry?.note ||
                selectedWatchlistEntry?.personalNotes ||
                selectedHistoryEntry?.reviewNotes
              }
              watchedAtDate={selectedHistoryEntry?.watchedAt || selectedWatchlistEntry?.updatedAt}
              onToggleWatchlist={handleToggleWatchlist}
              onRemoveFromWatchlist={handleRemoveFromWatchlist}
              onToggleFavourite={handleToggleFavourite}
              onUpdateWatchlistDetails={handleUpdateWatchlistDetails}
              onSetJournalRating={setJournalRating}
              onSaveJournalNote={setJournalNote}
              watchedEpisodes={activeWatchedEpisodes}
              onToggleEpisodeWatched={handleToggleEpisodeWatched}
              onToggleSeasonWatched={handleToggleSeasonWatched}
              onPlayTrailer={handlePlayTrailer}
              onPlayOnline={handlePlayOnline}
              allMedia={knownMedia}
              onSelectSimilar={handleSelectMedia}
              onRegisterMedia={handleRegisterMedia}
              onOpenEstimator={(media, seasonNum) => {
                handleCloseDetailModal();
                setEstimatorInitialMedia(media);
                setEstimatorInitialSeason(seasonNum);
                setCurrentTab('estimator');
                scrollContentToTop(0);
              }}
            />
          )}
        </AnimatePresence>
      </Suspense>

      <Suspense fallback={null}>
        <AnimatePresence>
          {trailerMedia && (
            <TrailerModal
              key={`trailer-${trailerMedia.id}`}
              media={trailerMedia}
              onClose={() => setTrailerMedia(null)}
            />
          )}
        </AnimatePresence>
      </Suspense>

      <Suspense fallback={null}>
        <AnimatePresence>
          {onlinePlaybackTarget && (
            <OnlinePlayerModal
              key={`player-${onlinePlaybackTarget.media.id}`}
              media={onlinePlaybackTarget.media}
              initialSeasonNumber={onlinePlaybackTarget.seasonNumber}
              initialEpisodeNumber={onlinePlaybackTarget.episodeNumber}
              watchedEpisodes={activeWatchedEpisodes}
              onToggleEpisodeWatched={handleToggleEpisodeWatched}
              onClose={() => setOnlinePlaybackTarget(null)}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isSurpriseOpen && (
            <SurpriseMeModal
              key="surprise-modal"
              isOpen={isSurpriseOpen}
              onClose={() => setIsSurpriseOpen(false)}
              items={knownMedia}
              onSelectMedia={handleSelectMedia}
            />
          )}
        </AnimatePresence>

      </Suspense>

      <Suspense fallback={null}>
        <AnimatePresence>
          {isSearchOpen && (
            <SearchOverlay
              key="search-overlay"
              isOpen={isSearchOpen}
              onClose={() => setIsSearchOpen(false)}
              items={knownMedia}
              onSelectMedia={(media) => {
                setIsSearchOpen(false);
                handleSelectMedia(media);
              }}
              onRegisterMedia={handleRegisterMedia}
              onOpenSurprise={handleOpenSurprise}
              onOpenFavorites={() => {
                navigateToTab('watchlist');
                scrollContentToTop(0);
              }}
            />
          )}
        </AnimatePresence>
      </Suspense>

      <Suspense fallback={null}>

        <AnimatePresence>
          {isAuthModalOpen && (
            <AuthModal
              key="auth-modal"
              isOpen={isAuthModalOpen}
              onClose={() => setIsAuthModalOpen(false)}
              supabaseConfigured={supabaseConfigured}
              securityWarning={securityWarning}
              initialMode={authModalMode}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isChangePasswordModalOpen && (
            <ChangePasswordModal
              key="change-password-modal"
              isOpen={isChangePasswordModalOpen}
              onClose={() => setIsChangePasswordModalOpen(false)}
              userEmail={authUser?.email}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isImportCompletedModalOpen && (
            <ImportCompletedModal
              key="import-completed-modal"
              isOpen={isImportCompletedModalOpen}
              onClose={() => setIsImportCompletedModalOpen(false)}
              isAuthenticated={isAuthenticated}
              userId={authUser?.id}
              allMedia={knownMedia}
              watchlist={activeWatchlist}
              watchHistory={effectiveWatchHistory}
              onOpenAuthModal={handleOpenAuthModal}
              onImportSuccess={({
                savedWatchlistEntries,
                savedHistoryEntries,
                savedEpisodeEntries,
                newlyDiscoveredMedia,
                migrationNeeded: migNeeded,
              }) => {
                if (newlyDiscoveredMedia.length > 0) {
                  handleRegisterMedia(newlyDiscoveredMedia);
                }
                if (migNeeded) {
                  setMigrationNeeded(true);
                }
                if (savedWatchlistEntries.length > 0) {
                  setCloudWatchlist((prev) => {
                    const byId = new Map<string, WatchlistEntry>();
                    for (const item of prev) {
                      byId.set(item.mediaId, item);
                    }
                    for (const saved of savedWatchlistEntries) {
                      byId.set(saved.mediaId, saved);
                    }
                    return Array.from(byId.values());
                  });
                }
                if (savedHistoryEntries.length > 0) {
                  setWatchHistory((prev) => {
                    const byId = new Map<string, WatchHistoryEntry>();
                    for (const h of prev) {
                      byId.set(h.mediaId, h);
                    }
                    for (const saved of savedHistoryEntries) {
                      byId.set(saved.mediaId, saved);
                    }
                    return Array.from(byId.values()).sort(
                      (a, b) =>
                        new Date(b.watchedAt).getTime() -
                        new Date(a.watchedAt).getTime()
                    );
                  });
                }
                if (savedEpisodeEntries.length > 0) {
                  setCloudWatchedEpisodes((prev) => {
                    const byKey = new Map<string, WatchedEpisodeEntry>();
                    for (const ep of prev) {
                      byKey.set(
                        `${ep.mediaId}:${ep.seasonNumber}:${ep.episodeNumber}`,
                        ep
                      );
                    }
                    for (const saved of savedEpisodeEntries) {
                      byKey.set(
                        `${saved.mediaId}:${saved.seasonNumber}:${saved.episodeNumber}`,
                        saved
                      );
                    }
                    return Array.from(byKey.values());
                  });
                }
                const importedCount = Math.max(
                  savedWatchlistEntries.length,
                  savedHistoryEntries.length,
                  newlyDiscoveredMedia.length
                );
                if (importedCount > 0) {
                  toast.success(
                    `Imported ${importedCount} ${importedCount === 1 ? 'title' : 'titles'} to your library`
                  );
                } else {
                  toast.success('Import completed');
                }
              }}
              onNavigateTab={(tab) => navigateToTab(tab)}
            />
          )}
        </AnimatePresence>
      </Suspense>
    </div>
  );
}
