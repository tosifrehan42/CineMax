import React, { useState, useEffect, useCallback } from 'react';
import { MediaItem, WatchStatus } from '../types';
import { MOODS, GENRES } from '../data/mediaData';
import { MediaCard } from './MediaCard';
import { CatalogueCategory, fetchCatalogue } from '../services/mediaApi';
import { dedupeMediaItems } from '../utils/mediaIntegrity';
import { PosterGridSkeleton } from './ui/Skeletons';
import {
  ColdStartStatusPill,
  EmptyState,
  RetryConnectionCard,
} from './ui/EmptyState';
import {
  Search,
  RotateCcw,
  Sparkles,
  Film,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  Plus,
  HardDrive,
  X,
  SlidersHorizontal,
} from 'lucide-react';

interface DiscoverViewProps {
  isInWatchlist: (id: string) => boolean;
  getWatchlistStatus?: (id: string) => WatchStatus | undefined;
  onToggleWatchlist: (id: string, media?: MediaItem) => void;
  onUpdateStatus?: (id: string, status: WatchStatus, media?: MediaItem) => void;
  onRemoveFromWatchlist?: (id: string) => void;
  getWatchedEpisodesCount?: (id: string) => number;
  onSelectMedia: (media: MediaItem) => void;
  onPlayTrailer?: (media: MediaItem) => void;
  onOpenEstimator?: () => void;
  initialMood?: string;
  initialCategory?: CatalogueCategory;
  initialGenre?: string;
  onRegisterMedia?: (items: MediaItem[]) => void;
  onScrollToTop?: (top?: number) => void;
}

const CATEGORY_TABS: Array<{ id: CatalogueCategory; label: string }> = [
  { id: 'discover', label: 'All Catalogue' },
  { id: 'trending', label: 'Trending Global' },
  { id: 'trending_india', label: 'Trending in India' },
  { id: 'now_playing_movies', label: 'Now Playing' },
  { id: 'recently_released', label: 'Recently Released' },
  { id: 'popular_movies', label: 'Popular Movies' },
  { id: 'popular_tv', label: 'Popular Series' },
  { id: 'top_rated_movies', label: 'Top Rated Movies' },
  { id: 'top_rated_tv', label: 'Top Rated Series' },
  { id: 'upcoming_movies', label: 'New & Upcoming' },
  { id: 'hindi_movies', label: 'Hindi Cinema' },
  { id: 'south_indian_cinema', label: 'South Indian Cinema' },
  { id: 'anime', label: 'Anime & Animation' },
  { id: 'documentaries', label: 'Documentaries' },
];

const RELEASE_YEAR_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'All', label: 'All Years' },
  { value: '2025-2026', label: '2025 – 2026' },
  { value: '2024', label: '2024' },
  { value: '2020-2023', label: '2020 – 2023' },
  { value: '2010-2019', label: '2010 – 2019' },
  { value: '2000-2009', label: '2000 – 2009' },
  { value: 'classic', label: 'Classic (< 2000)' },
];

const LANGUAGE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'All Languages' },
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'Hindi' },
  { value: 'te', label: 'Telugu' },
  { value: 'ta', label: 'Tamil' },
  { value: 'ml', label: 'Malayalam' },
  { value: 'kn', label: 'Kannada' },
  { value: 'ko', label: 'Korean' },
  { value: 'ja', label: 'Japanese' },
  { value: 'es', label: 'Spanish' },
  { value: 'fr', label: 'French' },
];

const RATING_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 0, label: 'Any Rating' },
  { value: 7.0, label: '7.0+ ★' },
  { value: 7.5, label: '7.5+ ★' },
  { value: 8.0, label: '8.0+ ★' },
  { value: 8.5, label: '8.5+ ★' },
];

const DiscoverViewComponent: React.FC<DiscoverViewProps> = ({
  isInWatchlist,
  getWatchlistStatus,
  onToggleWatchlist,
  onUpdateStatus,
  onRemoveFromWatchlist,
  getWatchedEpisodesCount,
  onSelectMedia,
  onPlayTrailer,
  onOpenEstimator,
  initialMood = 'all',
  initialCategory = 'discover',
  initialGenre = 'All',
  onRegisterMedia,
  onScrollToTop,
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [category, setCategory] = useState<CatalogueCategory>(initialCategory);
  const [selectedMood, setSelectedMood] = useState(initialMood);
  const [selectedGenre, setSelectedGenre] = useState(initialGenre);
  const [selectedYear, setSelectedYear] = useState('All');
  const [selectedLanguage, setSelectedLanguage] = useState('all');
  const [selectedType, setSelectedType] = useState<'all' | 'movie' | 'tv'>(() => {
    if (initialCategory.includes('movies')) return 'movie';
    if (initialCategory.includes('_tv')) return 'tv';
    return 'all';
  });
  const [hasCustomTypeFilter, setHasCustomTypeFilter] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<
    'relevance' | 'popularity' | 'rating' | 'year' | 'title'
  >('popularity');
  const [minRating, setMinRating] = useState<number>(0);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);

  const effectiveFormatType: 'all' | 'movie' | 'tv' =
    debouncedQuery && !hasCustomTypeFilter ? 'all' : selectedType;

  const [items, setItems] = useState<MediaItem[]>([]);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalResults, setTotalResults] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [searchWarning, setSearchWarning] = useState<string | null>(null);
  const requestIdRef = React.useRef(0);
  const [isColdStartSlow, setIsColdStartSlow] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      setIsColdStartSlow(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setIsColdStartSlow(true);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [isLoading]);

  // Sync external initial props
  useEffect(() => {
    setSelectedMood(initialMood);
  }, [initialMood]);

  useEffect(() => {
    if (initialGenre) {
      setSelectedGenre(initialGenre);
    }
  }, [initialGenre]);

  useEffect(() => {
    setCategory(initialCategory);
    setHasCustomTypeFilter(false);
    if (initialCategory.includes('movies')) {
      setSelectedType('movie');
    } else if (initialCategory.includes('_tv')) {
      setSelectedType('tv');
    } else {
      setSelectedType('all');
    }
  }, [initialCategory]);

  // Debounce search input (250ms), preserve internal spaces, and auto-switch sort to relevance
  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.replace(/\s+/g, ' ').trim();
      setDebouncedQuery((prev) => {
        if (!prev && trimmed) {
          setSortBy('relevance');
        } else if (prev && !trimmed && sortBy === 'relevance') {
          setSortBy('popularity');
        }
        return trimmed;
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput, sortBy]);

  const loadCataloguePage = useCallback(
    async (
      targetPage: number,
      mode: 'replace' | 'append',
      signal?: AbortSignal,
      forceRefresh = false
    ) => {
      const currentReqId = ++requestIdRef.current;
      try {
        if (forceRefresh) {
          setIsRefreshing(true);
        }
        if (mode === 'replace') {
          setIsLoading(true);
        } else {
          setIsLoadingMore(true);
        }
        setError(null);

        // When searching, ignore category tab format restrictions unless the user explicitly clicked Format
        const queryType =
          debouncedQuery && !hasCustomTypeFilter ? 'all' : selectedType;

        const response = await fetchCatalogue(
          {
            category: debouncedQuery ? 'discover' : category,
            page: targetPage,
            type: queryType,
            genre: selectedGenre,
            mood: selectedMood,
            year: selectedYear,
            language: selectedLanguage,
            sortBy,
            minRating,
            query: debouncedQuery,
            refresh: forceRefresh,
          },
          signal
        );

        if (signal?.aborted || currentReqId !== requestIdRef.current) return;

        if (onRegisterMedia && response.items.length > 0) {
          onRegisterMedia(response.items);
        }

        const uniqueResponseItems = dedupeMediaItems(response.items);

        if (mode === 'append') {
          setItems((prev) => dedupeMediaItems([...prev, ...uniqueResponseItems]));
        } else {
          setItems(uniqueResponseItems);
        }

        setPage(response.page);
        setTotalPages(response.totalPages);
        setTotalResults(response.totalResults);
        setSearchWarning(debouncedQuery ? response.searchWarning || null : null);
      } catch (err: any) {
        if (
          err?.name === 'AbortError' ||
          signal?.aborted ||
          currentReqId !== requestIdRef.current
        ) {
          return;
        }
        setError(err.message || 'Unable to load catalogue results.');
      } finally {
        if (!signal?.aborted && currentReqId === requestIdRef.current) {
          setIsLoading(false);
          setIsLoadingMore(false);
          setIsRefreshing(false);
        }
      }
    },
    [
      category,
      selectedType,
      hasCustomTypeFilter,
      selectedGenre,
      selectedMood,
      selectedYear,
      selectedLanguage,
      sortBy,
      minRating,
      debouncedQuery,
      onRegisterMedia,
    ]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadCataloguePage(1, 'replace', controller.signal);
    return () => controller.abort();
  }, [loadCataloguePage]);

  const handleLoadMore = () => {
    if (page < totalPages && !isLoadingMore) {
      loadCataloguePage(page + 1, 'append');
    }
  };

  const handleJumpToPage = (nextPage: number) => {
    if (nextPage >= 1 && nextPage <= totalPages && !isLoading) {
      loadCataloguePage(nextPage, 'replace');
      if (onScrollToTop) {
        onScrollToTop(160);
      } else {
        window.scrollTo({ top: 160, behavior: 'smooth' });
      }
    }
  };

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedQuery('');
    setCategory('discover');
    setSelectedMood('all');
    setSelectedGenre('All');
    setSelectedYear('All');
    setSelectedLanguage('all');
    setSelectedType('all');
    setHasCustomTypeFilter(false);
    setSortBy('popularity');
    setMinRating(0);
    setSearchWarning(null);
  };

  // Build active filter chips for quick dismissal
  const activeChips: Array<{ key: string; label: string; onClear: () => void }> = [];
  if (debouncedQuery) {
    activeChips.push({
      key: 'query',
      label: `Search: "${debouncedQuery}"`,
      onClear: () => {
        setSearchInput('');
        setDebouncedQuery('');
      },
    });
  }
  if (category !== 'discover' && !debouncedQuery) {
    const catLabel = CATEGORY_TABS.find((c) => c.id === category)?.label || category;
    activeChips.push({
      key: 'category',
      label: `Collection: ${catLabel}`,
      onClear: () => setCategory('discover'),
    });
  }
  if (selectedType !== 'all' && (!debouncedQuery || hasCustomTypeFilter)) {
    activeChips.push({
      key: 'type',
      label: `Format: ${selectedType === 'movie' ? 'Movies' : 'Series'}`,
      onClear: () => {
        setSelectedType('all');
        setHasCustomTypeFilter(false);
      },
    });
  }
  if (selectedGenre !== 'All') {
    activeChips.push({
      key: 'genre',
      label: `Genre: ${selectedGenre}`,
      onClear: () => setSelectedGenre('All'),
    });
  }
  if (selectedYear !== 'All') {
    const yLabel =
      RELEASE_YEAR_OPTIONS.find((y) => y.value === selectedYear)?.label || selectedYear;
    activeChips.push({
      key: 'year',
      label: `Year: ${yLabel}`,
      onClear: () => setSelectedYear('All'),
    });
  }
  if (selectedLanguage !== 'all') {
    const lLabel =
      LANGUAGE_OPTIONS.find((l) => l.value === selectedLanguage)?.label ||
      selectedLanguage.toUpperCase();
    activeChips.push({
      key: 'language',
      label: `Language: ${lLabel}`,
      onClear: () => setSelectedLanguage('all'),
    });
  }
  if (minRating > 0) {
    activeChips.push({
      key: 'rating',
      label: `Rating: ${minRating}+ ★`,
      onClear: () => setMinRating(0),
    });
  }
  if (selectedMood !== 'all') {
    const mLabel = MOODS.find((m) => m.id === selectedMood)?.label || selectedMood;
    activeChips.push({
      key: 'mood',
      label: `Mood: ${mLabel}`,
      onClear: () => setSelectedMood('all'),
    });
  }

  const activeDetailedFilterCount =
    (selectedGenre !== 'All' ? 1 : 0) +
    (selectedYear !== 'All' ? 1 : 0) +
    (selectedLanguage !== 'all' ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (selectedMood !== 'all' ? 1 : 0) +
    (sortBy !== 'popularity' && !(debouncedQuery && sortBy === 'relevance') ? 1 : 0);

  const handleSelectFormat = (fmtId: 'all' | 'movie' | 'tv') => {
    setSelectedType(fmtId);
    setHasCustomTypeFilter(fmtId !== 'all');
    if (
      (fmtId === 'movie' && category.includes('_tv')) ||
      (fmtId === 'tv' && category.includes('movies'))
    ) {
      setCategory('discover');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 pb-10 sm:pb-16">
      {/* Top Header + Quality & File Size Estimator Shortcut */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="font-['Plus_Jakarta_Sans'] text-xl min-[380px]:text-2xl sm:text-3xl font-extrabold text-[#111827] dark:text-[#f4f4f5] tracking-tight">
            Discover &amp; Explore Catalogue
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#a1a1aa] mt-0.5 sm:mt-1">
            Filter movies and series by format, genre, release era, language, and consensus rating
          </p>
        </div>

        {/* Prominent Quality & File Size Estimator Shortcut (Desktop & Tablet) */}
        {onOpenEstimator && (
          <button
            type="button"
            onClick={onOpenEstimator}
            className="hidden sm:flex items-center justify-between sm:justify-start gap-3 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#E11D2E]/8 via-[#E11D2E]/5 to-transparent dark:from-[#E11D2E]/15 dark:via-[#E11D2E]/8 dark:to-transparent hover:from-[#E11D2E]/15 dark:hover:from-[#E11D2E]/22 border border-[#E11D2E]/25 dark:border-[#E11D2E]/35 text-left transition-all group shrink-0"
          >
            <div className="w-8 h-8 rounded-lg bg-[#E11D2E]/12 dark:bg-[#E11D2E]/20 border border-[#E11D2E]/35 flex items-center justify-center text-[#E11D2E] dark:text-[#fb7185] shrink-0">
              <HardDrive className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#111827] dark:text-[#f4f4f5] group-hover:text-[#C81827] dark:group-hover:text-[#fb7185] flex items-center gap-1">
                <span>Quality &amp; File Size Estimator</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#E11D2E] dark:text-[#fb7185] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <div className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa]">
                Compare 4K UHD, 1080p &amp; HDR data usage for any title
              </div>
            </div>
          </button>
        )}
      </div>

      {/* Debounced Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 sm:w-5 sm:h-5 text-[#E11D2E] absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search title, director, cast, or keyword..."
          className="cm-glass-input w-full pl-10 sm:pl-12 pr-20 py-3 sm:py-3.5 min-h-[44px] rounded-xl text-[#111827] dark:text-[#f4f4f5] placeholder:text-[#9CA3AF] dark:placeholder:text-[#71717a] text-sm focus:outline-none"
        />
        {searchInput && (
          <button
            type="button"
            onClick={() => {
              setSearchInput('');
              setDebouncedQuery('');
            }}
            className="cm-glass-control absolute right-2.5 sm:right-3.5 top-1/2 -translate-y-1/2 text-xs text-[#374151] dark:text-[#e4e4e7] hover:text-[#111827] dark:hover:text-white px-2.5 py-1.5 rounded-lg"
          >
            Clear
          </button>
        )}
      </div>

      {/* Mobile Primary Format Selector + Filters Toggle Bar (< md) */}
      <div className="md:hidden flex items-center gap-2">
        <div
          role="tablist"
          aria-label="Filter by format"
          className="relative flex-1 cm-glass-segmented grid grid-cols-3 gap-1 p-1 rounded-xl overflow-hidden"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'movie', label: 'Movies' },
              { id: 'tv', label: 'Series' },
            ] as const
          ).map((fmt) => {
            const isFmtActive = effectiveFormatType === fmt.id;
            return (
              <button
                key={fmt.id}
                type="button"
                role="tab"
                aria-selected={isFmtActive}
                onClick={() => handleSelectFormat(fmt.id)}
                className={`relative z-10 min-h-[36px] py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap ${
                  isFmtActive
                    ? 'bg-[#E11D2E] text-white border-[#E11D2E] font-bold shadow-sm'
                    : 'border-transparent text-[#374151] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-white font-semibold'
                }`}
              >
                {fmt.label}
              </button>
            );
          })}
        </div>

        {/* Mobile Filters Toggle Button with Applied Filter Count */}
        <button
          type="button"
          onClick={() => setMobileFiltersOpen((prev) => !prev)}
          aria-expanded={mobileFiltersOpen}
          className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors ${
            mobileFiltersOpen || activeDetailedFilterCount > 0
              ? 'bg-[#E11D2E]/12 dark:bg-[#E11D2E]/20 text-[#C81827] dark:text-[#fb7185] border border-[#E11D2E]/45'
              : 'cm-glass-control text-[#1F2937] dark:text-[#e4e4e7] hover:text-[#111827] dark:hover:text-white'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#E11D2E] dark:text-[#fb7185] shrink-0" />
          <span>Filters</span>
          {activeDetailedFilterCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-[#E11D2E] text-white font-mono text-[10px] font-bold tabular-nums">
              {activeDetailedFilterCount}
            </span>
          )}
        </button>

        {activeChips.length > 0 && (
          <button
            type="button"
            onClick={resetFilters}
            aria-label="Reset all filters"
            title="Reset all filters"
            className="min-h-[44px] min-w-[44px] rounded-xl cm-glass-control text-[#374151] dark:text-[#e4e4e7] hover:text-[#111827] dark:hover:text-white flex items-center justify-center shrink-0"
          >
            <RotateCcw className="w-4 h-4 text-[#E11D2E] dark:text-[#fb7185]" />
          </button>
        )}
      </div>

      {/* Category Preset Strip */}
      <div className="relative flex items-center gap-1.5 overflow-x-auto p-1 rounded-2xl cm-glass-segmented [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {CATEGORY_TABS.map((tab) => {
          const isActive = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setCategory(tab.id);
                setHasCustomTypeFilter(false);
                if (tab.id.includes('movies')) setSelectedType('movie');
                else if (tab.id.includes('_tv')) setSelectedType('tv');
                else setSelectedType('all');
              }}
              className={`relative z-10 min-h-[36px] px-3 sm:px-3.5 py-1.5 sm:py-2 text-xs rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#E11D2E] text-white border-[#E11D2E] font-bold shadow-sm'
                  : 'border-transparent text-[#374151] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-white font-semibold'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Collapsible Filter Panel on Mobile (< md) / Always-Expanded Inline Filter Bar on Desktop (md:block) */}
      <div
        className={`${
          mobileFiltersOpen ? 'block' : 'hidden'
        } md:block cm-glass-surface p-3.5 sm:p-4 rounded-2xl space-y-3.5`}
      >
        <div className="flex items-center justify-between md:hidden pb-2 border-b border-[#E5E7EB] dark:border-white/[0.09]">
          <div className="flex items-center gap-2 text-xs font-bold text-[#111827] dark:text-[#f4f4f5]">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#E11D2E]" />
            <span>Refine Catalogue Filters</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(false)}
            className="p-1 text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-white rounded-lg"
            aria-label="Close filter panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {/* 1. Format Segmented Toggle (Desktop Only — Mobile uses top primary format selector) */}
          <div className="hidden md:flex flex-col gap-1">
            <label className="text-[11px] font-medium text-[#6B7280] dark:text-[#a1a1aa] flex items-center gap-1">
              <SlidersHorizontal className="w-3 h-3 text-[#E11D2E]" />
              <span>Format</span>
            </label>
            <div className="relative cm-glass-segmented grid grid-cols-3 gap-0.5 p-0.5 rounded-lg overflow-hidden">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'movie', label: 'Movies' },
                  { id: 'tv', label: 'Series' },
                ] as const
              ).map((fmt) => {
                const isFmtActive = effectiveFormatType === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => handleSelectFormat(fmt.id)}
                    className={`relative z-10 py-1.5 text-xs rounded-md border transition-colors ${
                      isFmtActive
                        ? 'bg-[#E11D2E] text-white border-[#E11D2E] font-bold shadow-sm'
                        : 'border-transparent text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-white font-semibold'
                    }`}
                  >
                    {fmt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Genre Dropdown */}
          <div className="flex flex-col gap-1">
            <label htmlFor="discover-genre" className="text-[11px] font-medium text-[#6B7280] dark:text-[#a1a1aa]">
              Genre
            </label>
            <select
              id="discover-genre"
              value={selectedGenre}
              onChange={(e) => setSelectedGenre(e.target.value)}
              className="cm-glass-input min-h-[40px] md:min-h-0 text-[#111827] dark:text-[#f4f4f5] rounded-lg px-2.5 sm:px-3 py-2 text-xs focus:outline-none"
            >
              {GENRES.map((g) => (
                <option key={g} value={g} className="bg-white dark:bg-[#161820] dark:text-[#f4f4f5]">
                  {g === 'All' ? 'All Genres' : g}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Release Year Dropdown */}
          <div className="flex flex-col gap-1">
            <label htmlFor="discover-year" className="text-[11px] font-medium text-[#6B7280] dark:text-[#a1a1aa]">
              Release Year
            </label>
            <select
              id="discover-year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="cm-glass-input min-h-[40px] md:min-h-0 text-[#111827] dark:text-[#f4f4f5] rounded-lg px-2.5 sm:px-3 py-2 text-xs focus:outline-none"
            >
              {RELEASE_YEAR_OPTIONS.map((yr) => (
                <option key={yr.value} value={yr.value} className="bg-white dark:bg-[#161820] dark:text-[#f4f4f5]">
                  {yr.label}
                </option>
              ))}
            </select>
          </div>

          {/* 4. Language Dropdown */}
          <div className="flex flex-col gap-1">
            <label htmlFor="discover-language" className="text-[11px] font-medium text-[#6B7280] dark:text-[#a1a1aa]">
              Language
            </label>
            <select
              id="discover-language"
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="cm-glass-input min-h-[40px] md:min-h-0 text-[#111827] dark:text-[#f4f4f5] rounded-lg px-2.5 sm:px-3 py-2 text-xs focus:outline-none"
            >
              {LANGUAGE_OPTIONS.map((lang) => (
                <option key={lang.value} value={lang.value} className="bg-white dark:bg-[#161820] dark:text-[#f4f4f5]">
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          {/* 5. Minimum Rating Dropdown */}
          <div className="flex flex-col gap-1">
            <label htmlFor="discover-rating" className="text-[11px] font-medium text-[#6B7280] dark:text-[#a1a1aa]">
              Minimum Rating
            </label>
            <select
              id="discover-rating"
              value={minRating}
              onChange={(e) => setMinRating(Number(e.target.value))}
              className="cm-glass-input min-h-[40px] md:min-h-0 text-[#111827] dark:text-[#f4f4f5] rounded-lg px-2.5 sm:px-3 py-2 text-xs focus:outline-none"
            >
              {RATING_OPTIONS.map((rt) => (
                <option key={rt.value} value={rt.value} className="bg-white dark:bg-[#161820] dark:text-[#f4f4f5]">
                  {rt.label}
                </option>
              ))}
            </select>
          </div>

          {/* 6. Sort By Dropdown */}
          <div className="col-span-2 md:col-span-1 flex flex-col gap-1">
            <label htmlFor="discover-sort" className="text-[11px] font-medium text-[#6B7280] dark:text-[#a1a1aa]">
              Sort Results By
            </label>
            <select
              id="discover-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="cm-glass-input min-h-[40px] md:min-h-0 text-[#111827] dark:text-[#f4f4f5] rounded-lg px-2.5 sm:px-3 py-2 text-xs focus:outline-none"
            >
              {debouncedQuery && (
                <option value="relevance" className="bg-white dark:bg-[#161820] dark:text-[#f4f4f5]">
                  Search Relevance
                </option>
              )}
              <option value="popularity" className="bg-white dark:bg-[#161820] dark:text-[#f4f4f5]">
                Popularity
              </option>
              <option value="rating" className="bg-white dark:bg-[#161820] dark:text-[#f4f4f5]">
                Highest Rated
              </option>
              <option value="year" className="bg-white dark:bg-[#161820] dark:text-[#f4f4f5]">
                Release Date (Newest)
              </option>
              <option value="title" className="bg-white dark:bg-[#161820] dark:text-[#f4f4f5]">
                Title (A – Z)
              </option>
            </select>
          </div>
        </div>

        {/* Mood Quick Filter Pills */}
        <div className="pt-2 border-t border-[#E5E7EB] dark:border-white/[0.09] flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa] font-semibold flex items-center gap-1 shrink-0">
            <Sparkles className="w-3 h-3 text-[#E11D2E]" />
            <span>Mood:</span>
          </span>
          {MOODS.map((m) => {
            const isSelected = selectedMood === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMood(m.id)}
                className={`min-h-[34px] md:min-h-0 px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-[#E11D2E]/12 dark:bg-[#E11D2E]/20 text-[#C81827] dark:text-[#fb7185] border border-[#E11D2E]/35 font-semibold'
                    : 'cm-glass-control text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-white'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Mobile Filter Panel Footer Actions (Apply / Reset) */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E7EB] dark:border-white/[0.09] md:hidden">
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-[40px] px-3.5 py-2 rounded-xl cm-glass-control text-xs font-semibold text-[#374151] dark:text-[#e4e4e7] hover:text-[#111827] dark:hover:text-white flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#E11D2E]" />
            <span>Reset Filters</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(false)}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#E11D2E] hover:bg-[#C81827] text-white font-bold text-xs shadow-sm"
          >
            Apply &amp; View ({totalResults})
          </button>
        </div>
      </div>

      {/* Active Filter Chips Bar */}
      {activeChips.length > 0 && (
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-0.5 sm:flex-wrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="text-[11px] sm:text-xs text-[#6B7280] dark:text-[#a1a1aa] mr-0.5 shrink-0">Active:</span>
          {activeChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E11D2E]/10 dark:bg-[#E11D2E]/18 border border-[#E11D2E]/25 dark:border-[#E11D2E]/35 text-xs font-medium text-[#B91C1C] dark:text-[#fda4af] whitespace-nowrap shrink-0"
            >
              <span>{chip.label}</span>
              <button
                type="button"
                onClick={chip.onClear}
                aria-label={`Remove ${chip.label} filter`}
                className="p-0.5 text-[#C81827] dark:text-[#fb7185] hover:text-[#111827] dark:hover:text-white active:scale-90 transition-transform"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={resetFilters}
            className="cm-glass-control inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-[#374151] dark:text-[#e4e4e7] hover:text-[#111827] dark:hover:text-white transition-colors active:scale-[0.97] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3 h-3 text-[#E11D2E]" />
            <span>Clear All</span>
          </button>
        </div>
      )}

      {/* Results Summary & Top Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B7280] dark:text-[#a1a1aa]">
        <div className="flex flex-wrap items-center gap-2">
          <span>
            Showing <strong className="text-[#111827] dark:text-[#f4f4f5] font-mono tabular-nums">{items.length}</strong> of{' '}
            <strong className="text-[#111827] dark:text-[#f4f4f5] font-mono tabular-nums">{totalResults}</strong> matching
            titles
          </span>
          <span className="text-[#4B5563] dark:text-[#71717a]">·</span>
          <span>
            Page <strong className="text-[#111827] dark:text-[#f4f4f5] font-mono tabular-nums">{page}</strong> of{' '}
            <strong className="text-[#111827] dark:text-[#f4f4f5] font-mono tabular-nums">{totalPages}</strong>
          </span>
          <button
            type="button"
            onClick={() => loadCataloguePage(page, 'replace', undefined, true)}
            disabled={isLoading || isRefreshing}
            className="cm-glass-control ml-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[#374151] dark:text-[#e4e4e7] hover:text-[#111827] dark:hover:text-white transition-colors disabled:opacity-40"
            title="Refresh live catalogue results"
          >
            <RotateCcw className={`w-3 h-3 text-[#E11D2E] ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Refreshing…' : 'Refresh'}</span>
          </button>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleJumpToPage(page - 1)}
              disabled={page <= 1 || isLoading}
              className="cm-glass-control flex items-center gap-1 px-2.5 py-1 rounded-lg text-[#374151] dark:text-[#e4e4e7] hover:text-[#111827] dark:hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <span className="font-mono text-[#374151] dark:text-[#e4e4e7] px-1 tabular-nums">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => handleJumpToPage(page + 1)}
              disabled={page >= totalPages || isLoading}
              className="cm-glass-control flex items-center gap-1 px-2.5 py-1 rounded-lg text-[#374151] dark:text-[#e4e4e7] hover:text-[#111827] dark:hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Non-blocking Render Cold-Start Status Pill */}
      {isColdStartSlow && isLoading && (
        <div className="flex justify-center sm:justify-start">
          <ColdStartStatusPill />
        </div>
      )}

      {/* Error Card */}
      {error && (
        <RetryConnectionCard
          message={error}
          isRetrying={isRefreshing || isLoading}
          onRetry={() => loadCataloguePage(page, 'replace', undefined, true)}
        />
      )}

      {/* Fallback Search Warning Banner (Missing or invalid VITE_TMDB_API_KEY) */}
      {!error && searchWarning && debouncedQuery && (
        <div className="p-4 rounded-xl bg-[#E11D2E]/[0.08] dark:bg-[#E11D2E]/15 border border-[#E11D2E]/25 dark:border-[#E11D2E]/35 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs text-[#B91C1C] dark:text-[#fda4af]">
            <AlertCircle className="w-5 h-5 text-[#E11D2E] dark:text-[#fb7185] shrink-0" />
            <span>{searchWarning}</span>
          </div>
          <button
            type="button"
            onClick={() => loadCataloguePage(page, 'replace', undefined, true)}
            className="px-3 py-1.5 rounded-lg bg-[#E11D2E]/12 dark:bg-[#E11D2E]/25 hover:bg-[#E11D2E]/22 dark:hover:bg-[#E11D2E]/35 text-[#B91C1C] dark:text-[#fecdd3] text-xs font-semibold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton Grid */}
      {isLoading ? (
        <PosterGridSkeleton count={12} />
      ) : items.length === 0 ? (
        /* Empty State */
        <EmptyState
          icon={<Film className="w-5 h-5" />}
          title="No matching titles found"
          description="No movies or series matched your current combination of filters. Try clearing a filter chip or resetting all filters."
          actionLabel="Clear All Filters"
          onAction={resetFilters}
        />
      ) : (
        <>
          {/* Responsive OTT Poster Grid (2 cols mobile -> 6 cols desktop) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
            {items.map((item) => (
              <MediaCard
                key={item.id}
                media={item}
                compact={true}
                isInWatchlist={isInWatchlist(item.id)}
                watchlistStatus={getWatchlistStatus?.(item.id)}
                onToggleWatchlist={onToggleWatchlist}
                onUpdateStatus={onUpdateStatus}
                onRemoveFromWatchlist={onRemoveFromWatchlist}
                watchedEpisodesCount={getWatchedEpisodesCount?.(item.id)}
                onClick={onSelectMedia}
                onPlayTrailer={onPlayTrailer}
              />
            ))}
          </div>

          {/* Bottom Load More & Pagination */}
          {totalPages > 1 && (
            <div className="pt-8 border-t border-[#E5E7EB] dark:border-white/[0.09] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs text-[#6B7280] dark:text-[#a1a1aa]">
                Loaded <strong className="text-[#111827] dark:text-[#f4f4f5] font-mono">{items.length}</strong> of{' '}
                <strong className="text-[#111827] dark:text-[#f4f4f5] font-mono">{totalResults}</strong> titles (Page {page}{' '}
                of {totalPages})
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {page < totalPages && (
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={isLoadingMore}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#E11D2E] to-[#E11D2E] hover:from-[#C81827] hover:to-[#B91C1C] text-white font-bold text-xs shadow-lg shadow-[#E11D2E]/15 transition-all hover:scale-[1.02] disabled:opacity-50"
                  >
                    {isLoadingMore ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Loading Next Page...</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                        <span>Load More Titles (Page {page + 1})</span>
                      </>
                    )}
                  </button>
                )}

                <div className="cm-glass-segmented flex items-center gap-1.5 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => handleJumpToPage(page - 1)}
                    disabled={page <= 1 || isLoading}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#374151] dark:text-[#e4e4e7] hover:text-[#111827] dark:hover:text-white hover:bg-[#E5E7EB] dark:hover:bg-white/[0.1] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                  >
                    Previous
                  </button>
                  <span className="px-2 text-xs font-mono text-[#E11D2E] dark:text-[#fb7185] font-semibold tabular-nums">
                    {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleJumpToPage(page + 1)}
                    disabled={page >= totalPages || isLoading}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#374151] dark:text-[#e4e4e7] hover:text-[#111827] dark:hover:text-white hover:bg-[#E5E7EB] dark:hover:bg-white/[0.1] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export const DiscoverView = React.memo(DiscoverViewComponent);
