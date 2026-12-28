import React, { useState, useEffect, useMemo, useCallback, useRef, startTransition, Suspense } from 'react';
import { AnimatePresence } from 'motion/react';
import {
  FranchiseCollection,
  HomeHubMode,
  MediaItem,
  UserProfile,
  WatchedEpisodeEntry,
  WatchHistoryEntry,
  WatchlistEntry,
  WatchStatus,
} from '../types';
import { HeroSpotlight } from './HeroSpotlight';
import { MediaCarouselRow } from './MediaCarouselRow';
import { GENRES } from '../data/mediaData';
import {
  HeroSpotlightSkeleton,
  PosterCarouselRowSkeleton,
} from './ui/Skeletons';
import {
  ColdStartStatusPill,
  RetryConnectionCard,
} from './ui/EmptyState';
import { useToast } from './ui/ToastProvider';

const FranchiseModal = React.lazy(() =>
  import('./FranchiseModal').then((m) => ({ default: m.FranchiseModal }))
);
import {
  EXTRA_ANCHOR_ITEMS,
  FRANCHISE_COLLECTIONS,
  INDIAN_TRENDING_ITEMS,
} from '../data/franchiseData';
import { CatalogueCategory, fetchCatalogue } from '../services/mediaApi';
import { dedupeMediaItems, getCanonicalMediaKey } from '../utils/mediaIntegrity';
import {
  Flame,
  Film,
  Tv,
  Trophy,
  Sparkles,
  ChevronRight,
  Calendar,
  PlayCircle,
  Compass,
  Layers,
  Check,
  Play,
  RefreshCw,
  Globe,
} from 'lucide-react';

interface HomeViewProps {
  initialItems: MediaItem[];
  allMedia?: MediaItem[];
  hubMode?: HomeHubMode;
  isOverlayOpen?: boolean;
  watchlist?: WatchlistEntry[];
  watchedEpisodes?: WatchedEpisodeEntry[];
  watchHistory?: WatchHistoryEntry[];
  userProfile?: UserProfile | null;
  isInWatchlist: (id: string) => boolean;
  getWatchlistStatus?: (id: string) => WatchStatus | undefined;
  onToggleWatchlist: (id: string, media?: MediaItem) => void;
  onUpdateStatus?: (id: string, status: WatchStatus, media?: MediaItem) => void;
  onRemoveFromWatchlist?: (id: string) => void;
  getWatchedEpisodesCount?: (id: string) => number;
  onSelectMedia: (media: MediaItem) => void;
  onPlayTrailer: (media: MediaItem) => void;
  onExploreMood: (moodId: string) => void;
  onExploreCategory: (category: CatalogueCategory) => void;
  onExploreGenre?: (genre: string) => void;
  onNavigateTab: (tab: 'discover' | 'watchlist' | 'estimator') => void;
  onRegisterMedia?: (items: MediaItem[]) => void;
}

const ROW_BATCH_SIZE = 4;

const dedupeById = (list: MediaItem[]): MediaItem[] => dedupeMediaItems(list);

interface OttRowsState {
  trendingIndia: MediaItem[];
  nowPlayingMovies: MediaItem[];
  top10Movies: MediaItem[];
  top10Series: MediaItem[];
  popularMovies: MediaItem[];
  popularSeries: MediaItem[];
  topRatedMovies: MediaItem[];
  topRatedSeries: MediaItem[];
  upcomingItems: MediaItem[];
  hindiMovies: MediaItem[];
  southIndianCinema: MediaItem[];
  animeItems: MediaItem[];
  documentaryItems: MediaItem[];
}

interface HomeRowDescriptor {
  key: string;
  title: string;
  subtitle?: string;
  badgeText?: string;
  icon: React.ReactNode;
  items: MediaItem[];
  isTop10?: boolean;
  onExploreAll?: () => void;
  exploreLabel?: string;
}

// Module-level cache for instant O(1) tab return to Home without re-running 13 array initializers or refetching
let cachedOttRows: OttRowsState | null = null;
let hasHydratedHomeRows = false;
const cachedVisibleRowCountByHub: Record<HomeHubMode, number> = {
  all: ROW_BATCH_SIZE,
  movies: ROW_BATCH_SIZE,
  series: ROW_BATCH_SIZE,
};

const buildInitialOttRows = (initialItems: MediaItem[]): OttRowsState => {
  if (cachedOttRows) return cachedOttRows;
  const computed: OttRowsState = {
    trendingIndia: dedupeById(INDIAN_TRENDING_ITEMS),
    nowPlayingMovies: dedupeById(
      initialItems.filter((i) => i.type === 'movie' && i.year >= 2023)
    ),
    top10Movies: dedupeById(initialItems.filter((i) => i.type === 'movie')).slice(0, 10),
    top10Series: dedupeById(initialItems.filter((i) => i.type === 'tv')).slice(0, 10),
    popularMovies: dedupeById(initialItems.filter((i) => i.type === 'movie')),
    popularSeries: dedupeById(initialItems.filter((i) => i.type === 'tv')),
    topRatedMovies: dedupeById(
      [...initialItems].filter((i) => i.type === 'movie').sort((a, b) => b.rating - a.rating)
    ),
    topRatedSeries: dedupeById(
      [...initialItems].filter((i) => i.type === 'tv').sort((a, b) => b.rating - a.rating)
    ),
    upcomingItems: dedupeById(
      [...initialItems, ...EXTRA_ANCHOR_ITEMS]
        .filter((i) => i.type === 'movie' && i.year >= 2024)
        .sort((a, b) => b.year - a.year || b.rating - a.rating)
    ),
    hindiMovies: dedupeById(
      [...INDIAN_TRENDING_ITEMS, ...EXTRA_ANCHOR_ITEMS].filter(
        (i) => (i.language || '').toLowerCase() === 'hi'
      )
    ),
    southIndianCinema: dedupeById(
      [...INDIAN_TRENDING_ITEMS, ...EXTRA_ANCHOR_ITEMS].filter((i) =>
        ['te', 'ta', 'ml', 'kn'].includes((i.language || '').toLowerCase())
      )
    ),
    animeItems: dedupeById(
      [...initialItems, ...EXTRA_ANCHOR_ITEMS].filter(
        (i) =>
          i.genres.some((g) => g.toLowerCase() === 'animation') ||
          (i.language || '').toLowerCase() === 'ja'
      )
    ),
    documentaryItems: dedupeById(
      [...initialItems, ...EXTRA_ANCHOR_ITEMS].filter((i) =>
        i.genres.some((g) => g.toLowerCase() === 'documentary')
      )
    ),
  };
  cachedOttRows = computed;
  return computed;
};

const ROW_ICON_PLAY_CIRCLE = <PlayCircle className="w-5 h-5" />;
const ROW_ICON_SPARKLES = <Sparkles className="w-5 h-5" />;
const ROW_ICON_FLAME = <Flame className="w-5 h-5" />;
const ROW_ICON_TROPHY = <Trophy className="w-5 h-5" />;
const ROW_ICON_TV = <Tv className="w-5 h-5" />;
const ROW_ICON_FILM = <Film className="w-5 h-5" />;
const ROW_ICON_GLOBE = <Globe className="w-5 h-5" />;
const ROW_ICON_COMPASS = <Compass className="w-5 h-5" />;
const ROW_ICON_CALENDAR = <Calendar className="w-5 h-5" />;

const normalizeBackdropLandscape = (url?: string): string => {
  if (!url) return '';
  if (!url.includes('image.tmdb.org/t/p/')) return url;
  return url.replace(/\/t\/p\/[^/]+\//, '/t/p/w780/');
};

const HomeViewComponent: React.FC<HomeViewProps> = ({
  initialItems,
  allMedia = initialItems,
  hubMode = 'all',
  isOverlayOpen = false,
  watchlist = [],
  watchedEpisodes = [],
  watchHistory = [],
  userProfile,
  isInWatchlist,
  getWatchlistStatus,
  onToggleWatchlist,
  onUpdateStatus,
  onRemoveFromWatchlist,
  getWatchedEpisodesCount,
  onSelectMedia,
  onPlayTrailer,
  onExploreCategory,
  onExploreGenre,
  onNavigateTab,
  onRegisterMedia,
}) => {
  const [ottRows, setOttRows] = useState<OttRowsState>(() => buildInitialOttRows(initialItems));

  const {
    trendingIndia,
    nowPlayingMovies,
    top10Movies,
    top10Series,
    popularMovies,
    popularSeries,
    topRatedMovies,
    topRatedSeries,
    upcomingItems,
    hindiMovies,
    southIndianCinema,
    animeItems,
    documentaryItems,
  } = ottRows;

  const toast = useToast();
  const [selectedBrowseGenre, setSelectedBrowseGenre] = useState<string>('Sci-Fi');
  const [activeFranchise, setActiveFranchise] = useState<FranchiseCollection | null>(null);
  const [refreshSeed, setRefreshSeed] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPriorityLoading, setIsPriorityLoading] = useState(false);
  const [isColdStartSlow, setIsColdStartSlow] = useState(false);
  const [catalogueError, setCatalogueError] = useState<string | null>(null);
  const [visibleRowCount, setVisibleRowCount] = useState<number>(
    () => cachedVisibleRowCountByHub[hubMode] || ROW_BATCH_SIZE
  );
  const rowBatchSentinelRef = useRef<HTMLDivElement | null>(null);
  const prevHubModeRef = useRef<HomeHubMode>(hubMode);

  useEffect(() => {
    if (prevHubModeRef.current !== hubMode) {
      prevHubModeRef.current = hubMode;
      const nextCount = cachedVisibleRowCountByHub[hubMode] || ROW_BATCH_SIZE;
      setVisibleRowCount(nextCount);
    }
  }, [hubMode]);

  useEffect(() => {
    cachedVisibleRowCountByHub[hubMode] = visibleRowCount;
  }, [hubMode, visibleRowCount]);

  useEffect(() => {
    const forceRefresh = refreshSeed > 0;
    if (!forceRefresh && hasHydratedHomeRows) {
      return;
    }

    let active = true;
    let deferredTimer: ReturnType<typeof setTimeout> | null = null;
    const coldStartTimer = window.setTimeout(() => {
      if (active) {
        setIsColdStartSlow(true);
      }
    }, 3500);

    setIsPriorityLoading(true);
    setCatalogueError(null);
    if (forceRefresh) {
      setIsRefreshing(true);
    }

    async function loadPriorityRows() {
      try {
        const [indiaRes, topMovRes, topTvRes, nowPlayRes] = await Promise.all([
          fetchCatalogue({ category: 'trending_india', page: 1, refresh: forceRefresh }),
          fetchCatalogue({ category: 'top_10_movies', page: 1, refresh: forceRefresh }),
          fetchCatalogue({ category: 'top_10_tv', page: 1, refresh: forceRefresh }),
          fetchCatalogue({ category: 'now_playing_movies', page: 1, refresh: forceRefresh }),
        ]);

        if (!active) return;

        window.clearTimeout(coldStartTimer);
        setIsColdStartSlow(false);
        setIsPriorityLoading(false);

        const priorityTotal =
          indiaRes.items.length +
          topMovRes.items.length +
          topTvRes.items.length +
          nowPlayRes.items.length;

        if (priorityTotal === 0) {
          setCatalogueError(
            'Could not reach the live catalogue right now. The CineMax server may be waking up.'
          );
          if (forceRefresh) {
            toast.error('Could not refresh catalogue. Please retry.');
          }
        } else if (forceRefresh) {
          toast.success('Catalogue refreshed');
        }

        const priorityFetched = dedupeById([
          ...indiaRes.items,
          ...topMovRes.items,
          ...topTvRes.items,
          ...nowPlayRes.items,
        ]);

        startTransition(() => {
          if (onRegisterMedia && priorityFetched.length > 0) {
            onRegisterMedia(priorityFetched);
          }

          setOttRows((prev) => {
            const nextState: OttRowsState = {
              ...prev,
              trendingIndia:
                indiaRes.items.length > 0 ? dedupeById(indiaRes.items) : prev.trendingIndia,
              top10Movies:
                topMovRes.items.length > 0
                  ? dedupeById(topMovRes.items).slice(0, 10)
                  : prev.top10Movies,
              top10Series:
                topTvRes.items.length > 0
                  ? dedupeById(topTvRes.items).slice(0, 10)
                  : prev.top10Series,
              nowPlayingMovies:
                nowPlayRes.items.length > 0
                  ? dedupeById(nowPlayRes.items)
                  : prev.nowPlayingMovies,
            };
            cachedOttRows = nextState;
            return nextState;
          });
        });

        deferredTimer = setTimeout(async () => {
          if (!active) return;
          try {
            const [
              popMovRes,
              popTvRes,
              ratedMovRes,
              ratedTvRes,
              upMovRes,
              hindiRes,
              southRes,
              animeRes,
              docRes,
            ] = await Promise.all([
              fetchCatalogue({ category: 'popular_movies', page: 1, refresh: forceRefresh }),
              fetchCatalogue({ category: 'popular_tv', page: 1, refresh: forceRefresh }),
              fetchCatalogue({ category: 'top_rated_movies', page: 1, refresh: forceRefresh }),
              fetchCatalogue({ category: 'top_rated_tv', page: 1, refresh: forceRefresh }),
              fetchCatalogue({ category: 'upcoming_movies', page: 1, refresh: forceRefresh }),
              fetchCatalogue({ category: 'hindi_movies', page: 1, refresh: forceRefresh }),
              fetchCatalogue({ category: 'south_indian_cinema', page: 1, refresh: forceRefresh }),
              fetchCatalogue({ category: 'anime', page: 1, refresh: forceRefresh }),
              fetchCatalogue({ category: 'documentaries', page: 1, refresh: forceRefresh }),
            ]);

            if (!active) return;

            const secondaryFetched = dedupeById([
              ...popMovRes.items,
              ...popTvRes.items,
              ...ratedMovRes.items,
              ...ratedTvRes.items,
              ...upMovRes.items,
              ...hindiRes.items,
              ...southRes.items,
              ...animeRes.items,
              ...docRes.items,
            ]);

            startTransition(() => {
              if (onRegisterMedia && secondaryFetched.length > 0) {
                onRegisterMedia(secondaryFetched);
              }

              setOttRows((prev) => {
                const nextState: OttRowsState = {
                  ...prev,
                  popularMovies:
                    popMovRes.items.length > 0 ? dedupeById(popMovRes.items) : prev.popularMovies,
                  popularSeries:
                    popTvRes.items.length > 0 ? dedupeById(popTvRes.items) : prev.popularSeries,
                  topRatedMovies:
                    ratedMovRes.items.length > 0
                      ? dedupeById(ratedMovRes.items)
                      : prev.topRatedMovies,
                  topRatedSeries:
                    ratedTvRes.items.length > 0
                      ? dedupeById(ratedTvRes.items)
                      : prev.topRatedSeries,
                  upcomingItems:
                    upMovRes.items.length > 0 ? dedupeById(upMovRes.items) : prev.upcomingItems,
                  hindiMovies:
                    hindiRes.items.length > 0 ? dedupeById(hindiRes.items) : prev.hindiMovies,
                  southIndianCinema:
                    southRes.items.length > 0
                      ? dedupeById(southRes.items)
                      : prev.southIndianCinema,
                  animeItems:
                    animeRes.items.length > 0 ? dedupeById(animeRes.items) : prev.animeItems,
                  documentaryItems:
                    docRes.items.length > 0 ? dedupeById(docRes.items) : prev.documentaryItems,
                };
                cachedOttRows = nextState;
                hasHydratedHomeRows = true;
                return nextState;
              });
            });
          } catch {
            // Keep seeded initial state if secondary network request fails
          } finally {
            if (active) {
              setIsRefreshing(false);
            }
          }
        }, 120);
      } catch (err) {
        if (active) {
          window.clearTimeout(coldStartTimer);
          setIsColdStartSlow(false);
          setIsPriorityLoading(false);
          setIsRefreshing(false);
          const msg =
            err instanceof Error && err.message
              ? err.message
              : 'Unable to load the latest catalogue from the CineMax server.';
          setCatalogueError(msg);
          if (forceRefresh) {
            toast.error('Failed to refresh catalogue');
          }
        }
      }
    }

    loadPriorityRows();
    return () => {
      active = false;
      window.clearTimeout(coldStartTimer);
      if (deferredTimer) clearTimeout(deferredTimer);
    };
  }, [onRegisterMedia, refreshSeed, toast]);

  const filterByHub = useMemo(() => {
    return (list: MediaItem[]) => {
      if (hubMode === 'movies') return list.filter((i) => i.type === 'movie');
      if (hubMode === 'series') return list.filter((i) => i.type === 'tv');
      return list;
    };
  }, [hubMode]);

  const allMediaById = useMemo(() => {
    const map = new Map<string, MediaItem>();
    for (const m of allMedia) {
      map.set(m.id, m);
    }
    return map;
  }, [allMedia]);

  const featuredHeroItems = useMemo(() => {
    const baseFeatured = initialItems.filter((item) => item.featured);
    const filtered = filterByHub(baseFeatured);
    if (filtered.length > 0) return filtered;
    return filterByHub(initialItems).slice(0, 5);
  }, [initialItems, filterByHub]);

  const handleHeroToggleWatchlist = useCallback(
    (id: string) => {
      const item = featuredHeroItems.find((f) => f.id === id);
      onToggleWatchlist(id, item);
    },
    [featuredHeroItems, onToggleWatchlist]
  );

  const continueWatchingItems = useMemo(() => {
    const snapshotFallbackMap = new Map<string, MediaItem>();
    for (const w of watchlist) {
      if (w.mediaSnapshot && !allMediaById.has(w.mediaId)) {
        snapshotFallbackMap.set(w.mediaId, w.mediaSnapshot);
      }
    }

    const activeIds = new Set<string>();
    for (const w of watchlist) {
      if (w.status === 'watching') {
        activeIds.add(w.mediaId);
      }
    }
    for (const ep of watchedEpisodes) {
      const st = getWatchlistStatus?.(ep.mediaId);
      if (st !== 'completed' && st !== 'dropped') {
        activeIds.add(ep.mediaId);
      }
    }

    const result: MediaItem[] = [];
    for (const id of activeIds) {
      const found = allMediaById.get(id) || snapshotFallbackMap.get(id);
      if (found) result.push(found);
    }

    return filterByHub(result);
  }, [allMediaById, watchlist, watchedEpisodes, getWatchlistStatus, filterByHub]);

  const recommendationData = useMemo(() => {
    const completedOrWatchlistIds = new Set<string>([
      ...watchlist.filter((w) => w.status === 'completed').map((w) => w.mediaId),
      ...watchHistory.map((h) => h.mediaId),
    ]);

    const affinityGenres = new Map<string, number>();
    if (userProfile?.favoriteGenres?.length) {
      for (const g of userProfile.favoriteGenres) {
        affinityGenres.set(g, (affinityGenres.get(g) || 0) + 3);
      }
    }

    for (const w of watchlist) {
      if (
        w.isFavourite ||
        (w.personalRating && w.personalRating >= 8) ||
        w.status === 'watching' ||
        w.status === 'completed'
      ) {
        const item = w.mediaSnapshot || allMediaById.get(w.mediaId);
        if (item) {
          for (const g of item.genres) {
            affinityGenres.set(g, (affinityGenres.get(g) || 0) + 2);
          }
        }
      }
    }

    const sortedTopGenres = Array.from(affinityGenres.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([g]) => g)
      .slice(0, 3);

    const isPersonalized = sortedTopGenres.length > 0;
    const candidatePool = filterByHub(allMedia).filter(
      (m) => !completedOrWatchlistIds.has(m.id)
    );

    const scored = candidatePool.map((item) => {
      let score = item.rating * 2;
      for (const g of item.genres) {
        score += (affinityGenres.get(g) || 0) * 4;
      }
      return { item, score };
    });

    scored.sort((a, b) => b.score - a.score);
    const uniqueItems: MediaItem[] = [];
    const seen = new Set<string>();
    for (const entry of scored) {
      if (seen.has(entry.item.id)) continue;
      seen.add(entry.item.id);
      uniqueItems.push(entry.item);
      if (uniqueItems.length >= 14) break;
    }

    return {
      items: uniqueItems,
      isPersonalized,
      subtitle: isPersonalized
        ? `Personalized for your taste in ${sortedTopGenres.join(', ')}`
        : 'Critically acclaimed selections curated for your session',
      badgeText: isPersonalized ? 'Personalized' : 'Editorial Picks',
    };
  }, [allMedia, allMediaById, watchlist, watchHistory, userProfile, filterByHub]);

  // 3-column You Might Like landscape showcase directly under the Hero (matching reference screenshot)
  const youMightLikeCards = useMemo(() => {
    const heroIds = new Set(featuredHeroItems.slice(0, 1).map((i) => i.id));
    const preferred = recommendationData.items.filter((i) => !heroIds.has(i.id));
    return (preferred.length >= 3 ? preferred : recommendationData.items).slice(0, 3);
  }, [recommendationData.items, featuredHeroItems]);

  const deduplicatedStandardRows = useMemo(() => {
    const usedKeys = new Set<string>(
      featuredHeroItems.slice(0, 2).map((i) => getCanonicalMediaKey(i))
    );

    const takeDistinct = (source: MediaItem[], minKeep = 6, maxKeep = 14): MediaItem[] => {
      const filtered = dedupeMediaItems(filterByHub(source));
      const fresh = filtered.filter((i) => !usedKeys.has(getCanonicalMediaKey(i)));
      const chosen = (fresh.length >= minKeep ? fresh : filtered).slice(0, maxKeep);
      chosen.slice(0, 5).forEach((i) => usedKeys.add(getCanonicalMediaKey(i)));
      return chosen;
    };

    return {
      india: filterByHub(trendingIndia).slice(0, 14),
      nowPlaying: takeDistinct(nowPlayingMovies, 6, 14),
      popMovies: takeDistinct(popularMovies, 8, 14),
      popSeries: takeDistinct(popularSeries, 8, 14),
      topMovies: takeDistinct(topRatedMovies, 8, 14),
      topSeries: takeDistinct(topRatedSeries, 8, 14),
      upcoming: takeDistinct(upcomingItems, 8, 14),
      hindi: filterByHub(hindiMovies).slice(0, 14),
      southIndian: filterByHub(southIndianCinema).slice(0, 14),
      anime: filterByHub(animeItems).slice(0, 14),
      documentaries: filterByHub(documentaryItems).slice(0, 14),
    };
  }, [
    featuredHeroItems,
    trendingIndia,
    nowPlayingMovies,
    popularMovies,
    popularSeries,
    topRatedMovies,
    topRatedSeries,
    upcomingItems,
    hindiMovies,
    southIndianCinema,
    animeItems,
    documentaryItems,
    filterByHub,
  ]);

  const genreRowItems = useMemo(() => {
    const pool = filterByHub(allMedia);
    if (!selectedBrowseGenre || selectedBrowseGenre === 'All') {
      return pool.slice(0, 14);
    }
    return pool
      .filter((item) =>
        item.genres.some((g) => g.toLowerCase() === selectedBrowseGenre.toLowerCase())
      )
      .slice(0, 14);
  }, [allMedia, selectedBrowseGenre, filterByHub]);

  const exploreWatchlist = useCallback(() => onNavigateTab('watchlist'), [onNavigateTab]);
  const exploreDiscover = useCallback(() => onNavigateTab('discover'), [onNavigateTab]);
  const exploreTrendingIndia = useCallback(
    () => onExploreCategory('trending_india'),
    [onExploreCategory]
  );
  const explorePopularMovies = useCallback(
    () => onExploreCategory('popular_movies'),
    [onExploreCategory]
  );
  const explorePopularTv = useCallback(
    () => onExploreCategory('popular_tv'),
    [onExploreCategory]
  );
  const exploreNowPlayingMovies = useCallback(
    () => onExploreCategory('now_playing_movies'),
    [onExploreCategory]
  );
  const exploreTopRatedMovies = useCallback(
    () => onExploreCategory('top_rated_movies'),
    [onExploreCategory]
  );
  const exploreTopRatedTv = useCallback(
    () => onExploreCategory('top_rated_tv'),
    [onExploreCategory]
  );
  const exploreHindiMovies = useCallback(
    () => onExploreCategory('hindi_movies'),
    [onExploreCategory]
  );
  const exploreSouthIndian = useCallback(
    () => onExploreCategory('south_indian_cinema'),
    [onExploreCategory]
  );
  const exploreAnime = useCallback(() => onExploreCategory('anime'), [onExploreCategory]);
  const exploreDocumentaries = useCallback(
    () => onExploreCategory('documentaries'),
    [onExploreCategory]
  );
  const exploreUpcomingMovies = useCallback(
    () => onExploreCategory('upcoming_movies'),
    [onExploreCategory]
  );

  const allCatalogueRows = useMemo<HomeRowDescriptor[]>(() => {
    const rows: HomeRowDescriptor[] = [];

    if (continueWatchingItems.length > 0) {
      rows.push({
        key: 'continue-watching',
        title: 'Continue Watching',
        subtitle: 'Pick up right where you left off in your active shows & films',
        badgeText: `${continueWatchingItems.length} Active`,
        icon: ROW_ICON_PLAY_CIRCLE,
        items: continueWatchingItems,
        onExploreAll: exploreWatchlist,
        exploreLabel: 'Open Watchlist',
      });
    }

    rows.push({
      key: 'recommended',
      title: 'Recommended For You',
      subtitle: recommendationData.subtitle,
      badgeText: recommendationData.badgeText,
      icon: ROW_ICON_SPARKLES,
      items: recommendationData.items,
      onExploreAll: exploreDiscover,
      exploreLabel: 'Explore More',
    });

    rows.push({
      key: 'trending-india',
      title: 'Trending in India',
      subtitle: 'Most talked-about blockbusters and acclaimed originals across India',
      badgeText: 'India Top Picks',
      icon: ROW_ICON_FLAME,
      items: deduplicatedStandardRows.india,
      onExploreAll: exploreTrendingIndia,
      exploreLabel: 'All India Trending',
    });

    if (hubMode !== 'series') {
      rows.push({
        key: 'top10-movies',
        title: 'Top 10 Movies Today',
        subtitle: 'Daily ranked theatrical & digital motion pictures',
        badgeText: 'Top 10',
        icon: ROW_ICON_TROPHY,
        items: top10Movies,
        isTop10: true,
        onExploreAll: explorePopularMovies,
        exploreLabel: 'Browse Movies',
      });
    }

    if (hubMode !== 'movies') {
      rows.push({
        key: 'top10-series',
        title: 'Top 10 Series Today',
        subtitle: 'Most followed television dramas, thrillers, and limited series',
        badgeText: 'Top 10',
        icon: ROW_ICON_TV,
        items: top10Series,
        isTop10: true,
        onExploreAll: explorePopularTv,
        exploreLabel: 'Browse Series',
      });
    }

    if (hubMode !== 'series' && deduplicatedStandardRows.nowPlaying.length > 0) {
      rows.push({
        key: 'now-playing',
        title: 'Now Playing & Recent Premieres',
        subtitle: 'Fresh theatrical releases and current box-office standouts',
        badgeText: 'Fresh',
        icon: ROW_ICON_FILM,
        items: deduplicatedStandardRows.nowPlaying,
        onExploreAll: exploreNowPlayingMovies,
        exploreLabel: 'All Now Playing',
      });
    }

    if (hubMode !== 'series') {
      rows.push({
        key: 'popular-movies',
        title: 'Popular Movies',
        subtitle: 'High-momentum feature films audiences are tracking right now',
        icon: ROW_ICON_FILM,
        items: deduplicatedStandardRows.popMovies,
        onExploreAll: explorePopularMovies,
        exploreLabel: 'See All Movies',
      });
    }

    if (hubMode !== 'movies') {
      rows.push({
        key: 'popular-series',
        title: 'Popular Series',
        subtitle: 'Binge-worthy multi-season television and prestige originals',
        icon: ROW_ICON_TV,
        items: deduplicatedStandardRows.popSeries,
        onExploreAll: explorePopularTv,
        exploreLabel: 'See All Series',
      });
    }

    if (hubMode !== 'series') {
      rows.push({
        key: 'top-rated-movies',
        title: 'Top Rated Movies',
        subtitle: 'All-time highest rated cinema masterpieces by consensus score',
        icon: ROW_ICON_TROPHY,
        items: deduplicatedStandardRows.topMovies,
        onExploreAll: exploreTopRatedMovies,
        exploreLabel: 'All Top Rated Movies',
      });
    }

    if (hubMode !== 'movies') {
      rows.push({
        key: 'top-rated-series',
        title: 'Top Rated Series',
        subtitle: 'Critically revered television series with 8.0+ consensus ratings',
        icon: ROW_ICON_TROPHY,
        items: deduplicatedStandardRows.topSeries,
        onExploreAll: exploreTopRatedTv,
        exploreLabel: 'All Top Rated Series',
      });
    }

    if (deduplicatedStandardRows.hindi.length > 0) {
      rows.push({
        key: 'hindi-cinema',
        title: 'Hindi Cinema & Originals',
        subtitle: 'Blockbuster Bollywood features and critically acclaimed Hindi series',
        badgeText: 'Hindi',
        icon: ROW_ICON_GLOBE,
        items: deduplicatedStandardRows.hindi,
        onExploreAll: exploreHindiMovies,
        exploreLabel: 'Explore Hindi Catalogue',
      });
    }

    if (deduplicatedStandardRows.southIndian.length > 0) {
      rows.push({
        key: 'south-indian',
        title: 'South Indian Blockbusters',
        subtitle: 'Essential Telugu, Tamil, Malayalam, and Kannada cinema',
        badgeText: 'Regional',
        icon: ROW_ICON_FLAME,
        items: deduplicatedStandardRows.southIndian,
        onExploreAll: exploreSouthIndian,
        exploreLabel: 'Explore South Indian',
      });
    }

    if (deduplicatedStandardRows.anime.length > 0) {
      rows.push({
        key: 'anime',
        title: 'Anime & Global Animation',
        subtitle: 'Iconic Japanese anime series, Studio Ghibli classics, and animated epics',
        badgeText: 'Anime',
        icon: ROW_ICON_SPARKLES,
        items: deduplicatedStandardRows.anime,
        onExploreAll: exploreAnime,
        exploreLabel: 'All Anime & Animation',
      });
    }

    if (deduplicatedStandardRows.documentaries.length > 0) {
      rows.push({
        key: 'documentaries',
        title: 'Acclaimed Documentaries & Docuseries',
        subtitle: 'Landmark natural history, sports chronicles, and non-fiction storytelling',
        badgeText: 'Non-Fiction',
        icon: ROW_ICON_COMPASS,
        items: deduplicatedStandardRows.documentaries,
        onExploreAll: exploreDocumentaries,
        exploreLabel: 'All Documentaries',
      });
    }

    rows.push({
      key: 'upcoming',
      title: 'New & Upcoming Releases',
      subtitle: 'Recent theatrical premieres and anticipated arrivals',
      icon: ROW_ICON_CALENDAR,
      items: deduplicatedStandardRows.upcoming,
      onExploreAll: exploreUpcomingMovies,
      exploreLabel: 'Browse Upcoming',
    });

    return rows;
  }, [
    continueWatchingItems,
    recommendationData,
    deduplicatedStandardRows,
    hubMode,
    top10Movies,
    top10Series,
    exploreWatchlist,
    exploreDiscover,
    exploreTrendingIndia,
    explorePopularMovies,
    explorePopularTv,
    exploreNowPlayingMovies,
    exploreTopRatedMovies,
    exploreTopRatedTv,
    exploreHindiMovies,
    exploreSouthIndian,
    exploreAnime,
    exploreDocumentaries,
    exploreUpcomingMovies,
  ]);

  const totalRowCount = allCatalogueRows.length;
  const hasMoreRows = visibleRowCount < totalRowCount;

  useEffect(() => {
    if (!hasMoreRows) return;
    const sentinel = rowBatchSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') {
      setVisibleRowCount(totalRowCount);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry && entry.isIntersecting) {
          startTransition(() => {
            setVisibleRowCount((prev) => Math.min(prev + ROW_BATCH_SIZE, totalRowCount));
          });
        }
      },
      { rootMargin: '600px 0px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreRows, totalRowCount, visibleRowCount]);

  const visibleCatalogueRows = useMemo(
    () => allCatalogueRows.slice(0, visibleRowCount),
    [allCatalogueRows, visibleRowCount]
  );

  return (
    <div className="space-y-7 sm:space-y-10 pb-6 sm:pb-10">
      {/* Non-blocking Render Cold-Start Status Pill */}
      {isColdStartSlow && isPriorityLoading && (
        <div className="flex justify-center sm:justify-start">
          <ColdStartStatusPill />
        </div>
      )}

      {/* Catalogue Retry Card on Network / Cold-Start Failure */}
      {catalogueError && (
        <RetryConnectionCard
          message={catalogueError}
          isRetrying={isRefreshing || isPriorityLoading}
          onRetry={() => setRefreshSeed((s) => s + 1)}
        />
      )}

      {/* 1. Featured Cinematic Hero */}
      {featuredHeroItems.length === 0 && isPriorityLoading ? (
        <HeroSpotlightSkeleton />
      ) : (
        <HeroSpotlight
          featuredItems={featuredHeroItems}
          hubMode={hubMode}
          isPausedByOverlay={isOverlayOpen}
          isInWatchlist={isInWatchlist}
          onToggleWatchlist={handleHeroToggleWatchlist}
          onSelectMedia={onSelectMedia}
          onPlayTrailer={onPlayTrailer}
        />
      )}

      {/* 2. You Might Like — 3-Column Landscape Spotlight Row (Matching Reference Screenshot) */}
      {youMightLikeCards.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-['Plus_Jakarta_Sans'] text-lg sm:text-[20px] font-bold text-[#111827] dark:text-[#f4f4f5] tracking-tight">
              You Might Like
            </h2>
            <button
              type="button"
              onClick={exploreDiscover}
              className="text-xs sm:text-[13px] font-medium text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#E11D2E] dark:hover:text-[#ff6b6b] transition-colors whitespace-nowrap"
            >
              See all
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {youMightLikeCards.map((item) => {
              const artUrl = normalizeBackdropLandscape(item.backdropUrl || item.posterUrl);
              const metaLine = [
                item.year > 0 ? String(item.year) : 'TBA',
                item.genres[0],
                item.type === 'tv' && item.seasons
                  ? `${item.seasons} ${item.seasons === 1 ? 'Season' : 'Seasons'}`
                  : item.runtime || undefined,
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <div
                  key={item.id}
                  onClick={() => onSelectMedia(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectMedia(item);
                    }
                  }}
                  className="group cm-poster-card relative aspect-[16/10] w-full overflow-hidden rounded-[20px] bg-[#16191F] shadow-[0_12px_26px_-16px_rgba(17,24,39,0.42)] hover:shadow-[0_18px_36px_-14px_rgba(17,24,39,0.52)] transition-[transform,box-shadow] duration-[250ms] ease-out cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D2E]"
                >
                  {artUrl && (
                    <img
                      src={artUrl}
                      alt={`${item.title} backdrop`}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="cm-artwork-zoom absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.04]"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0D0F12]/90 via-[#0D0F12]/30 to-transparent pointer-events-none" />

                  <div className="absolute inset-x-0 bottom-0 p-4 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-['Plus_Jakarta_Sans'] text-base sm:text-[17px] font-bold text-white leading-tight truncate">
                        {item.title}
                      </h3>
                      <p className="text-[11.5px] text-white/75 mt-1 truncate">
                        {metaLine}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPlayTrailer(item);
                      }}
                      aria-label={`Watch trailer for ${item.title}`}
                      title={`Watch trailer for ${item.title}`}
                      className="w-10 h-10 rounded-full bg-[#E11D2E] hover:bg-[#C81827] hover:scale-105 text-white shadow-lg flex items-center justify-center shrink-0 transition-[transform,background-color] duration-150 ease-out active:scale-95"
                    >
                      <Play className="w-4 h-4 fill-white ml-0.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Subtle Catalogue Freshness Bar */}
      <div className="flex items-center justify-between gap-2 px-1 pb-3 border-b border-[#E5E7EB] dark:border-white/[0.08] text-[11px] sm:text-xs text-[#6B7280] dark:text-[#a1a1aa]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
          <span className="truncate">
            Live TMDB Catalogue · {allMedia.length}+ Curated &amp; Synced Titles
          </span>
        </div>
        <button
          type="button"
          onClick={() => setRefreshSeed((s) => s + 1)}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-full bg-white dark:bg-[#1a1d26] border border-[#E5E7EB] dark:border-white/10 text-[#374151] dark:text-[#d4d4d8] hover:text-[#111827] dark:hover:text-white hover:border-[#D1D5DB] dark:hover:border-white/20 font-medium shadow-xs transition-colors disabled:opacity-50 shrink-0 whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#E11D2E] ${isRefreshing ? 'animate-spin' : ''}`} />
          <span className="hidden min-[380px]:inline">
            {isRefreshing ? 'Refreshing…' : 'Refresh'}
          </span>
          <span className="hidden sm:inline">Catalogue</span>
        </button>
      </div>

      {/* Progressively Mounted Catalogue Carousels (4 rows per batch) */}
      {visibleCatalogueRows.length === 0 && (isPriorityLoading || isRefreshing) ? (
        <div className="space-y-8">
          <PosterCarouselRowSkeleton titleWidthClass="w-48" />
          <PosterCarouselRowSkeleton titleWidthClass="w-40" />
        </div>
      ) : (
        visibleCatalogueRows.map((row) => (
          <MediaCarouselRow
            key={row.key}
            title={row.title}
            subtitle={row.subtitle}
            badgeText={row.badgeText}
            icon={row.icon}
            items={row.items}
            isTop10={row.isTop10}
            isInWatchlist={isInWatchlist}
            getWatchlistStatus={getWatchlistStatus}
            onToggleWatchlist={onToggleWatchlist}
            onUpdateStatus={onUpdateStatus}
            onRemoveFromWatchlist={onRemoveFromWatchlist}
            getWatchedEpisodesCount={getWatchedEpisodesCount}
            onSelectMedia={onSelectMedia}
            onPlayTrailer={onPlayTrailer}
            onExploreAll={row.onExploreAll}
            exploreLabel={row.exploreLabel}
          />
        ))
      )}

      {hasMoreRows && (
        <div ref={rowBatchSentinelRef} aria-hidden="true" className="h-4 w-full" />
      )}

      {/* Browse by Genre */}
      <section className="space-y-3.5 sm:space-y-4 pt-1">
        <div className="flex items-start sm:items-end justify-between gap-2 sm:gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-[#E11D2E] shrink-0" />
              <h2 className="font-['Plus_Jakarta_Sans'] text-base min-[380px]:text-lg sm:text-xl font-bold text-[#111827] dark:text-[#f4f4f5] tracking-tight">
                Browse by Genre
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs text-[#6B7280] dark:text-[#a1a1aa] mt-0.5 line-clamp-1 sm:line-clamp-none">
              Filter instant genre spotlights or open the full multi-filter Explore workspace
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (onExploreGenre) {
                onExploreGenre(selectedBrowseGenre);
              } else {
                onNavigateTab('discover');
              }
            }}
            className="min-h-[32px] text-xs font-semibold text-[#E11D2E] hover:text-[#C81827] flex items-center gap-0.5 shrink-0 whitespace-nowrap active:scale-[0.97]"
          >
            <span>Open {selectedBrowseGenre}</span>
            <span className="hidden sm:inline">in Explore</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {GENRES.filter((g) => g !== 'All').map((genre) => {
            const active = selectedBrowseGenre === genre;
            return (
              <button
                key={genre}
                type="button"
                onClick={() => setSelectedBrowseGenre(genre)}
                className={`min-h-[36px] sm:min-h-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] whitespace-nowrap shrink-0 border ${
                  active
                    ? 'bg-[#E11D2E] border-[#E11D2E] text-white shadow-sm'
                    : 'bg-white dark:bg-[#1a1d26] border-[#E5E7EB] dark:border-white/10 text-[#374151] dark:text-[#d4d4d8] hover:text-[#111827] dark:hover:text-white hover:border-[#D1D5DB] dark:hover:border-white/20'
                }`}
              >
                {genre}
              </button>
            );
          })}
        </div>

        <div key={selectedBrowseGenre} className="cm-view-enter">
          <MediaCarouselRow
            title={`${selectedBrowseGenre} Spotlight`}
            items={genreRowItems}
            isInWatchlist={isInWatchlist}
            getWatchlistStatus={getWatchlistStatus}
            onToggleWatchlist={onToggleWatchlist}
            onUpdateStatus={onUpdateStatus}
            onRemoveFromWatchlist={onRemoveFromWatchlist}
            getWatchedEpisodesCount={getWatchedEpisodesCount}
            onSelectMedia={onSelectMedia}
            onPlayTrailer={onPlayTrailer}
          />
        </div>
      </section>

      {/* Franchise Collections / Watch Order */}
      <section className="space-y-3.5 sm:space-y-4 pt-1">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#E11D2E] shrink-0" />
              <h2 className="font-['Plus_Jakarta_Sans'] text-base min-[380px]:text-lg sm:text-xl font-bold text-[#111827] dark:text-[#f4f4f5] tracking-tight">
                Franchise Collections &amp; Watch Orders
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs text-[#6B7280] dark:text-[#a1a1aa] mt-0.5">
              Curated chronological and release-order guides with saga completion tracking
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {FRANCHISE_COLLECTIONS.map((franchise) => {
            const totalCount = franchise.items.length;
            const completedCount = franchise.items.filter(
              (item) => getWatchlistStatus?.(item.id) === 'completed'
            ).length;

            return (
              <div
                key={franchise.id}
                onClick={() => setActiveFranchise(franchise)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveFranchise(franchise);
                  }
                }}
                className="group cm-poster-card relative overflow-hidden rounded-[20px] bg-[#16191F] transition-[transform,box-shadow] duration-[250ms] ease-out cursor-pointer flex flex-col justify-between p-4 sm:p-5 min-h-[188px] sm:min-h-[206px] shadow-[0_12px_26px_-18px_rgba(17,24,39,0.45)] hover:shadow-[0_18px_38px_-14px_rgba(17,24,39,0.55)]"
              >
                <img
                  src={franchise.backdropUrl}
                  alt={franchise.title}
                  loading="lazy"
                  decoding="async"
                  className="cm-artwork-zoom absolute inset-0 w-full h-full object-cover opacity-40 group-hover:opacity-55 group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D0F12]/95 via-[#0D0F12]/72 to-[#0D0F12]/38" />

                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-sm text-white border border-white/20">
                    {totalCount} Installments
                  </span>
                  {completedCount > 0 && (
                    <span className="flex items-center gap-1 text-[11px] font-mono text-emerald-300 bg-emerald-500/20 px-2 py-0.5 rounded-full border border-emerald-400/30">
                      <Check className="w-3 h-3" />
                      {completedCount}/{totalCount} Watched
                    </span>
                  )}
                </div>

                <div className="relative z-10 my-2.5 sm:my-3">
                  <h3 className="font-['Plus_Jakarta_Sans'] text-base sm:text-lg font-bold text-white group-hover:text-white transition-colors">
                    {franchise.title}
                  </h3>
                  <p className="text-xs text-white/75 mt-1 line-clamp-2">
                    {franchise.description}
                  </p>
                </div>

                <div className="relative z-10 pt-2.5 border-t border-white/15 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center -space-x-2 overflow-hidden min-w-0">
                    {franchise.items.slice(0, 3).map((it, idx) => (
                      <span
                        key={it.id}
                        className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-black/65 border border-white/15 text-[10px] font-mono text-white/85 truncate max-w-[88px] sm:max-w-[95px]"
                      >
                        #{idx + 1} {it.title.split(':')[0]}
                      </span>
                    ))}
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-white font-semibold shrink-0 group-hover:translate-x-0.5 transition-transform">
                    <span className="w-6 h-6 rounded-full bg-[#E11D2E] flex items-center justify-center">
                      <Play className="w-2.5 h-2.5 fill-white ml-0.5" />
                    </span>
                    <span>Watch Order</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <Suspense fallback={null}>
        <AnimatePresence>
          {activeFranchise && (
            <FranchiseModal
              key={activeFranchise.id}
              collection={activeFranchise}
              onClose={() => setActiveFranchise(null)}
              isInWatchlist={isInWatchlist}
              getWatchlistStatus={getWatchlistStatus}
              onToggleWatchlist={onToggleWatchlist}
              onUpdateStatus={onUpdateStatus}
              onSelectMedia={onSelectMedia}
              onPlayTrailer={onPlayTrailer}
            />
          )}
        </AnimatePresence>
      </Suspense>
    </div>
  );
};

export const HomeView = React.memo(HomeViewComponent);
