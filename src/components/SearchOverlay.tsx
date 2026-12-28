import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MediaItem } from '../types';
import { MediaPoster } from './MediaPoster';
import {
  SmartResolvedTitle,
  executeSmartSearch,
  fetchCatalogue,
  normalizeForSearch,
} from '../services/mediaApi';
import { dedupeMediaItems } from '../utils/mediaIntegrity';
import { useCinematicMotion } from '../utils/motionSystem';
import { SearchResultsSkeleton } from './ui/Skeletons';
import { EmptyState } from './ui/EmptyState';
import {
  Search,
  X,
  Star,
  Film,
  Tv,
  Dice5,
  Heart,
  ChevronRight,
  Loader2,
  Plus,
  AlertCircle,
  Sparkles,
} from 'lucide-react';

interface SearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  items: MediaItem[];
  onSelectMedia: (media: MediaItem) => void;
  onRegisterMedia?: (items: MediaItem[]) => void;
  onOpenSurprise?: () => void;
  onOpenFavorites?: () => void;
}

interface SpotlightShortcut {
  id: 'movies' | 'series' | 'surprise' | 'favorites';
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  onClick: () => void;
}

const isFinePointerDevice = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const SpotlightPlaceholder: React.FC<{
  text: string;
  reducedMotion: boolean;
  useDesktopBlur: boolean;
}> = ({ text, reducedMotion, useDesktopBlur }) => (
  <div className="pointer-events-none absolute inset-y-0 left-0 right-0 flex items-center overflow-hidden">
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={text}
        initial={
          reducedMotion
            ? { opacity: 0 }
            : useDesktopBlur
            ? { opacity: 0, y: 10, filter: 'blur(5px)' }
            : { opacity: 0, y: 6 }
        }
        animate={
          reducedMotion
            ? { opacity: 1 }
            : useDesktopBlur
            ? { opacity: 1, y: 0, filter: 'blur(0px)' }
            : { opacity: 1, y: 0 }
        }
        exit={
          reducedMotion
            ? { opacity: 0 }
            : useDesktopBlur
            ? { opacity: 0, y: -10, filter: 'blur(5px)' }
            : { opacity: 0, y: -6 }
        }
        transition={{
          duration: reducedMotion ? 0.1 : useDesktopBlur ? 0.2 : 0.16,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="block truncate text-lg sm:text-2xl font-normal tracking-tight text-[#71717A] dark:text-[#a1a1aa] select-none"
      >
        {text}
      </motion.span>
    </AnimatePresence>
  </div>
);

export const SearchOverlay: React.FC<SearchOverlayProps> = ({
  isOpen,
  onClose,
  items,
  onSelectMedia,
  onRegisterMedia,
  onOpenSurprise,
  onOpenFavorites,
}) => {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'movie' | 'tv'>('all');
  const [hasActivatedFilter, setHasActivatedFilter] = useState(false);
  const [results, setResults] = useState<MediaItem[]>(items);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalResults, setTotalResults] = useState(items.length);
  const [isLoading, setIsLoading] = useState(false);
  const [isSmartMatching, setIsSmartMatching] = useState(false);
  const [smartResolution, setSmartResolution] = useState<SmartResolvedTitle | null>(null);
  const [smartMatched, setSmartMatched] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchWarning, setSearchWarning] = useState<string | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [isBarHovered, setIsBarHovered] = useState(false);
  const [hoveredShortcutLabel, setHoveredShortcutLabel] = useState<string | null>(null);
  const [hoveredResultTitle, setHoveredResultTitle] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const requestIdRef = useRef(0);
  const hasSelectedRef = useRef(false);
  const { prefersReducedMotion, canHoverDesktop, isCompactViewport } = useCinematicMotion();
  const useDesktopSpotlight = canHoverDesktop && !isCompactViewport;

  useEffect(() => {
    if (isOpen) {
      hasSelectedRef.current = false;
      setIsClosing(false);
      setIsBarHovered(false);
      setHoveredShortcutLabel(null);
      setHoveredResultTitle(null);
      const timer = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 50);
      return () => clearTimeout(timer);
    } else {
      hasSelectedRef.current = false;
      setIsClosing(false);
      setQuery('');
      setDebouncedQuery('');
      setTypeFilter('all');
      setHasActivatedFilter(false);
      setError(null);
      setSearchWarning(null);
      setIsSmartMatching(false);
      setSmartResolution(null);
      setSmartMatched(false);
      setIsBarHovered(false);
      setHoveredShortcutLabel(null);
      setHoveredResultTitle(null);
      setActiveIndex(-1);
    }
  }, [isOpen]);

  // Debounce search query (250ms), preserving internal spaces for multi-word titles
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.replace(/\s+/g, ' ').trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const executeSearch = useCallback(
    async (signal?: AbortSignal, forceRefresh = false) => {
      const currentReqId = ++requestIdRef.current;
      setIsLoading(true);
      setIsSmartMatching(false);
      setError(null);
      if (!debouncedQuery) {
        setSmartResolution(null);
        setSmartMatched(false);
      }

      try {
        const res = await executeSmartSearch(
          {
            query: debouncedQuery,
            typeFilter,
            refresh: forceRefresh,
          },
          signal,
          {
            onDirectResults: (directRes) => {
              if (signal?.aborted || currentReqId !== requestIdRef.current) return;
              const directUnique = dedupeMediaItems(directRes.items);
              if (onRegisterMedia && directUnique.length > 0) {
                onRegisterMedia(directUnique);
              }
              setResults(directUnique);
              setPage(directRes.page);
              setTotalPages(directRes.totalPages);
              setTotalResults(directRes.totalResults);
              setSearchWarning(debouncedQuery ? directRes.searchWarning || null : null);
              setIsLoading(false);
            },
            onSmartMatchingChange: (matching) => {
              if (signal?.aborted || currentReqId !== requestIdRef.current) return;
              setIsSmartMatching(matching);
            },
          }
        );

        if (signal?.aborted || currentReqId !== requestIdRef.current) return;

        const uniqueItems = dedupeMediaItems(res.items);
        if (onRegisterMedia && uniqueItems.length > 0) {
          onRegisterMedia(uniqueItems);
        }
        setResults(uniqueItems);
        setPage(res.page);
        setTotalPages(res.totalPages);
        setTotalResults(res.totalResults);
        setSmartResolution(res.smartResolution || null);
        setSmartMatched(Boolean(res.smartMatched));
        setSearchWarning(debouncedQuery ? res.searchWarning || null : null);
      } catch (err: any) {
        if (err?.name === 'AbortError' || signal?.aborted || currentReqId !== requestIdRef.current) {
          return;
        }
        setError(err?.message || 'Unable to fetch search results from server.');
      } finally {
        if (!signal?.aborted && currentReqId === requestIdRef.current) {
          setIsLoading(false);
          setIsSmartMatching(false);
        }
      }
    },
    [debouncedQuery, typeFilter, onRegisterMedia]
  );

  // Fetch live search results when debouncedQuery or typeFilter changes
  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    executeSearch(controller.signal);
    return () => controller.abort();
  }, [isOpen, executeSearch]);

  const handleLoadMore = async () => {
    if (page >= totalPages || isLoadingMore || isLoading) return;
    const activeReqId = requestIdRef.current;
    setIsLoadingMore(true);
    setError(null);
    try {
      const nextPage = page + 1;
      const effectiveQuery =
        smartMatched && smartResolution?.normalizedTitle
          ? smartResolution.normalizedTitle
          : debouncedQuery;
      const res = await fetchCatalogue({
        category: 'discover',
        query: effectiveQuery,
        type: typeFilter,
        page: nextPage,
      });
      if (activeReqId !== requestIdRef.current) return;
      const uniqueNewItems = dedupeMediaItems(res.items);
      if (onRegisterMedia && uniqueNewItems.length > 0) {
        onRegisterMedia(uniqueNewItems);
      }
      setResults((prev) => dedupeMediaItems([...prev, ...uniqueNewItems]));
      setPage(res.page || nextPage);
      setTotalPages(res.totalPages);
    } catch (err: any) {
      if (activeReqId === requestIdRef.current) {
        setError(err?.message || 'Failed to load additional results.');
      }
    } finally {
      if (activeReqId === requestIdRef.current) {
        setIsLoadingMore(false);
      }
    }
  };

  useEffect(() => {
    setActiveIndex(-1);
    setHoveredResultTitle(null);
  }, [results]);

  const handleClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    setIsBarHovered(false);
    setHoveredShortcutLabel(null);
    inputRef.current?.blur();
    onClose();
  }, [isClosing, onClose]);

  const handleSelectItem = useCallback(
    (item: MediaItem) => {
      if (hasSelectedRef.current) return;
      hasSelectedRef.current = true;
      setIsClosing(true);
      setIsBarHovered(false);
      setHoveredShortcutLabel(null);
      inputRef.current?.blur();
      onSelectMedia(item);
      onClose();
    },
    [onSelectMedia, onClose]
  );

  const shortcuts = useMemo<SpotlightShortcut[]>(
    () => [
      {
        id: 'movies',
        label: 'Movies',
        icon: Film,
        onClick: () => {
          setTypeFilter('movie');
          setHasActivatedFilter(true);
          setIsBarHovered(false);
          setHoveredShortcutLabel(null);
          inputRef.current?.focus({ preventScroll: true });
        },
      },
      {
        id: 'series',
        label: 'TV Series',
        icon: Tv,
        onClick: () => {
          setTypeFilter('tv');
          setHasActivatedFilter(true);
          setIsBarHovered(false);
          setHoveredShortcutLabel(null);
          inputRef.current?.focus({ preventScroll: true });
        },
      },
      {
        id: 'surprise',
        label: 'Surprise Me',
        icon: Dice5,
        onClick: () => {
          handleClose();
          onOpenSurprise?.();
        },
      },
      {
        id: 'favorites',
        label: 'Favorites',
        icon: Heart,
        onClick: () => {
          handleClose();
          onOpenFavorites?.();
        },
      },
    ],
    [handleClose, onOpenSurprise, onOpenFavorites]
  );

  const showTray = query.trim().length > 0 || hasActivatedFilter;
  const allowDesktopHover = useDesktopSpotlight;
  const showShortcutBubbles =
    allowDesktopHover && isBarHovered && !showTray && !isClosing && isOpen;

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!showTray) {
          setHasActivatedFilter(true);
        }
        setActiveIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : -1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (!showTray) {
          setHasActivatedFilter(true);
        }
        setActiveIndex((prev) =>
          results.length > 0 ? (prev <= 0 ? results.length - 1 : prev - 1) : -1
        );
      } else if (e.key === 'Enter' && showTray && activeIndex >= 0 && results[activeIndex]) {
        e.preventDefault();
        handleSelectItem(results[activeIndex]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClose, handleSelectItem, results, activeIndex, showTray]);

  if (!isOpen) return null;

  const isPendingDebounce = query.trim() !== debouncedQuery;
  const showBusy = isLoading || isPendingDebounce;
  const normSmartCanonical = smartResolution?.normalizedTitle
    ? normalizeForSearch(smartResolution.normalizedTitle)
    : '';

  const placeholderText =
    hoveredShortcutLabel ||
    (hasActivatedFilter && typeFilter === 'movie'
      ? 'Search movies...'
      : hasActivatedFilter && typeFilter === 'tv'
      ? 'Search TV series...'
      : 'Search CineMax...');

  const applyLiquidFilter =
    !prefersReducedMotion && allowDesktopHover && !showTray && showShortcutBubbles;

  const showLoadMore = page < totalPages;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: prefersReducedMotion ? 0.08 : 0.2, ease: 'easeOut' }}
      onClick={handleClose}
      className={`fixed inset-0 z-50 overflow-y-auto bg-black/45 dark:bg-black/70 lg:bg-black/25 lg:dark:bg-black/60 lg:backdrop-blur-sm flex items-start justify-center lg:items-center lg:justify-center pt-[calc(var(--cm-safe-top,env(safe-area-inset-top,0px))+0.75rem)] px-3 pb-4 lg:pt-0 lg:px-6 overscroll-y-contain ${
        isClosing || !isOpen ? 'pointer-events-none' : ''
      }`}
    >
      {/* Hidden 0x0 SVG Liquid Blob Filter — Desktop fine-pointer Spotlight only (never mounted on mobile/touch) */}
      {allowDesktopHover && !prefersReducedMotion && (
        <svg
          width="0"
          height="0"
          className="absolute pointer-events-none"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <filter id="cm-spotlight-blob">
              <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="blur" />
              <feColorMatrix
                in="blur"
                mode="matrix"
                values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -9"
                result="blob"
              />
              <feBlend in="SourceGraphic" in2="blob" />
            </filter>
          </defs>
        </svg>
      )}

      {/* Spotlight Container */}
      <AnimatePresence mode="wait">
        <motion.div
          key="spotlight-shell"
          onClick={(e) => e.stopPropagation()}
          onMouseEnter={() => {
            if (isFinePointerDevice()) {
              setIsBarHovered(true);
            }
          }}
          onMouseLeave={() => {
            if (isFinePointerDevice()) {
              setIsBarHovered(false);
              setHoveredShortcutLabel(null);
              setHoveredResultTitle(null);
            }
          }}
          initial={
            prefersReducedMotion
              ? { opacity: 0 }
              : allowDesktopHover
              ? { opacity: 0, filter: 'blur(20px)', scaleX: 1.3, scaleY: 1.1, y: -10 }
              : { opacity: 0, y: -12, scale: 0.96 }
          }
          animate={
            prefersReducedMotion
              ? { opacity: 1 }
              : allowDesktopHover
              ? { opacity: 1, filter: 'blur(0px)', scaleX: 1, scaleY: 1, y: 0 }
              : { opacity: 1, y: 0, scale: 1 }
          }
          exit={
            prefersReducedMotion
              ? { opacity: 0 }
              : allowDesktopHover
              ? { opacity: 0, filter: 'blur(20px)', scaleX: 1.3, scaleY: 1.1, y: 10 }
              : { opacity: 0, y: -8, scale: 0.97 }
          }
          transition={
            prefersReducedMotion
              ? { duration: 0.1 }
              : allowDesktopHover
              ? { type: 'spring', stiffness: 550, damping: 50 }
              : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
          }
          className="relative z-10 w-full max-w-2xl flex flex-col items-stretch"
        >
          {/* Top Row: Liquid-filtered Spotlight Input Pill + Emerging Desktop Shortcut Bubbles */}
          <div className="relative flex items-center gap-0 lg:gap-4">
            {/* Filtered Wrapper strictly around the desktop pill bar + detached circles */}
            <div
              className="relative flex flex-1 items-center min-w-0 lg:gap-4"
              style={
                applyLiquidFilter
                  ? { filter: 'url(#cm-spotlight-blob)' }
                  : undefined
              }
            >
              {/* Main Morphing Spotlight Pill (layout spring on desktop only; avoids mobile keyboard resize thrash) */}
              <motion.div
                layout={!prefersReducedMotion && allowDesktopHover}
                layoutId={!prefersReducedMotion && allowDesktopHover ? 'search-input-container' : undefined}
                transition={{ duration: 0.5, type: 'spring', bounce: 0.2 }}
                style={{ borderRadius: '30px' }}
                className="relative z-10 w-full min-w-0 flex-1 bg-white/95 dark:bg-[#1a1c25]/95 backdrop-blur-md lg:backdrop-blur-xl border border-[#18181B]/10 dark:border-white/12 shadow-[0_24px_60px_-18px_rgba(15,23,42,0.28),0_4px_16px_-4px_rgba(15,23,42,0.08)] dark:shadow-[0_28px_72px_-16px_rgba(0,0,0,0.85),0_4px_20px_-4px_rgba(0,0,0,0.5)] overflow-hidden"
              >
                {/* Top 64px Input Bar */}
                <div className="group/search flex items-center gap-3 px-5 h-16">
                  <motion.div
                    layout={!prefersReducedMotion && allowDesktopHover}
                    layoutId={!prefersReducedMotion && allowDesktopHover ? 'search-icon' : undefined}
                    className="shrink-0 flex items-center justify-center"
                  >
                    {showBusy && showTray ? (
                      <Loader2
                        className="w-6 h-6 text-[#DC2626] animate-spin"
                        strokeWidth={1.75}
                      />
                    ) : (
                      <Search
                        className="w-6 h-6 text-[#71717A] dark:text-[#a1a1aa] group-focus-within/search:text-[#DC2626] transition-colors duration-200"
                        strokeWidth={1.5}
                      />
                    )}
                  </motion.div>

                  <div className="relative flex-1 min-w-0 h-full flex items-center">
                    {!query && (
                      <SpotlightPlaceholder
                        text={placeholderText}
                        reducedMotion={prefersReducedMotion}
                        useDesktopBlur={allowDesktopHover}
                      />
                    )}
                    <input
                      ref={inputRef}
                      type="text"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        if (hoveredShortcutLabel) setHoveredShortcutLabel(null);
                      }}
                      aria-label="Search CineMax movies and TV series"
                      autoComplete="off"
                      spellCheck={false}
                      className="relative z-10 w-full h-full bg-transparent text-[#18181B] dark:text-[#f4f4f5] text-lg sm:text-2xl font-normal tracking-tight focus:outline-none min-w-0"
                    />
                  </div>

                  {/* Subtle Desktop Result Hover Echo when query is non-empty */}
                  {allowDesktopHover && query && hoveredResultTitle && (
                    <span className="hidden lg:inline-block max-w-[170px] truncate text-xs font-medium text-[#71717A] dark:text-[#a1a1aa] pl-2 border-l border-black/10 dark:border-white/12 shrink-0">
                      {hoveredResultTitle}
                    </span>
                  )}

                  {isSmartMatching && showTray && (
                    <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#DC2626]/10 border border-[#DC2626]/25 text-[11px] font-medium text-[#DC2626] whitespace-nowrap shrink-0">
                      <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                      <span>Smart Match</span>
                    </span>
                  )}

                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        setDebouncedQuery('');
                        setSmartResolution(null);
                        setSmartMatched(false);
                        setHoveredResultTitle(null);
                        inputRef.current?.focus({ preventScroll: true });
                      }}
                      aria-label="Clear search query"
                      className="min-w-[38px] min-h-[38px] p-1.5 text-[#71717A] dark:text-[#a1a1aa] hover:text-[#18181B] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 rounded-full active:scale-90 transition-all flex items-center justify-center shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleClose}
                    aria-label="Close search"
                    className="sm:hidden min-w-[44px] min-h-[36px] px-2.5 text-xs font-semibold text-[#DC2626] dark:text-[#ff8787] hover:text-[#B91C1C] bg-[#DC2626]/8 dark:bg-[#DC2626]/20 rounded-full flex items-center justify-center shrink-0"
                  >
                    Done
                  </button>

                  <kbd className="hidden sm:inline-flex items-center justify-center px-2 py-0.5 text-[10px] font-mono text-[#71717A] dark:text-[#a1a1aa] bg-[#F4F4F5] dark:bg-white/10 border border-black/10 dark:border-white/12 rounded-md shrink-0">
                    ESC
                  </kbd>
                </div>

                {/* Unfiltered Results Tray (expands smoothly inside the 30px pill when typing or filtered) */}
                <AnimatePresence initial={false}>
                  {showTray && (
                    <motion.div
                      key="spotlight-results-tray"
                      initial={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : allowDesktopHover
                          ? { opacity: 0, height: 0 }
                          : { opacity: 0, y: -6 }
                      }
                      animate={
                        prefersReducedMotion
                          ? { opacity: 1 }
                          : allowDesktopHover
                          ? { opacity: 1, height: 'auto' }
                          : { opacity: 1, y: 0 }
                      }
                      exit={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : allowDesktopHover
                          ? { opacity: 0, height: 0 }
                          : { opacity: 0, y: -4 }
                      }
                      transition={
                        prefersReducedMotion
                          ? { duration: 0.1 }
                          : allowDesktopHover
                          ? { type: 'spring', duration: 0.42, bounce: 0.12 }
                          : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
                      }
                      className="bg-neutral-100/95 dark:bg-[#12141b]/95 border-t border-black/10 dark:border-white/10 overflow-hidden"
                    >
                      {/* Compact Live Filter Row (Shown only when typing or filter activated) */}
                      <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-black/5 dark:border-white/[0.08] text-xs">
                        <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                          {(
                            [
                              { id: 'all', label: 'All' },
                              { id: 'movie', label: 'Movies' },
                              { id: 'tv', label: 'TV Series' },
                            ] as const
                          ).map((tab) => {
                            const active = typeFilter === tab.id;
                            return (
                              <button
                                key={tab.id}
                                type="button"
                                onClick={() => setTypeFilter(tab.id)}
                                className={`min-h-[30px] px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap active:scale-[0.97] ${
                                  active
                                    ? 'bg-[#DC2626] text-white shadow-xs'
                                    : 'bg-white/80 dark:bg-[#1f222d] text-[#71717A] dark:text-[#a1a1aa] border border-black/8 dark:border-white/10 hover:text-[#18181B] dark:hover:text-white hover:bg-white dark:hover:bg-[#272b38]'
                                }`}
                              >
                                {tab.label}
                              </button>
                            );
                          })}
                        </div>
                        <span className="text-[#71717A] dark:text-[#a1a1aa] font-mono text-[11px] tabular-nums shrink-0">
                          {totalResults} matches
                        </span>
                      </div>

                      {/* Subtle TMDB Smart Match Canonical Title Banner */}
                      {!isSmartMatching &&
                        debouncedQuery &&
                        smartMatched &&
                        smartResolution &&
                        results.length > 0 && (
                          <div className="px-4 py-2 bg-[#DC2626]/[0.07] dark:bg-[#DC2626]/15 border-b border-[#DC2626]/15 dark:border-[#DC2626]/25 flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <Sparkles className="w-3.5 h-3.5 text-[#DC2626] dark:text-[#ff8787] shrink-0" />
                              <span className="text-[#18181B] dark:text-[#f4f4f5] truncate">
                                {smartResolution.isAmbiguous ? (
                                  <>
                                    Multiple editions for{' '}
                                    <strong className="font-semibold">
                                      {smartResolution.normalizedTitle}
                                    </strong>
                                  </>
                                ) : (
                                  <>
                                    Smart Match:{' '}
                                    <strong className="text-[#DC2626] dark:text-[#ff8787] font-semibold">
                                      {smartResolution.normalizedTitle}
                                    </strong>
                                  </>
                                )}
                              </span>
                            </div>
                            <span className="hidden sm:inline-block text-[10px] font-mono text-[#DC2626] dark:text-[#ff8787] px-2 py-0.5 rounded-full bg-[#DC2626]/10 dark:bg-[#DC2626]/20 border border-[#DC2626]/20 dark:border-[#DC2626]/30 shrink-0">
                              TMDB
                            </span>
                          </div>
                        )}

                      {/* API Error Banner */}
                      {error && (
                        <div className="mx-2 mt-2 p-3 rounded-2xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs text-[#B91C1C] dark:text-red-300">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{error}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => executeSearch(undefined, true)}
                            className="px-2.5 py-1 rounded-full bg-red-100 dark:bg-red-500/25 hover:bg-red-200 dark:hover:bg-red-500/35 text-[#B91C1C] dark:text-red-200 text-xs font-semibold shrink-0"
                          >
                            Retry
                          </button>
                        </div>
                      )}

                      {/* Fallback Search Warning Banner */}
                      {!error && searchWarning && debouncedQuery && (
                        <div className="mx-2 mt-2 p-3 rounded-2xl bg-[#DC2626]/8 dark:bg-[#DC2626]/15 border border-[#DC2626]/20 dark:border-[#DC2626]/30 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs text-[#B91C1C] dark:text-[#ff8787]">
                            <AlertCircle className="w-4 h-4 text-[#DC2626] dark:text-[#ff8787] shrink-0" />
                            <span>{searchWarning}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => executeSearch(undefined, true)}
                            className="px-2.5 py-1 rounded-full bg-[#DC2626]/12 dark:bg-[#DC2626]/25 hover:bg-[#DC2626]/20 dark:hover:bg-[#DC2626]/35 text-[#DC2626] dark:text-[#ff8787] text-xs font-semibold shrink-0"
                          >
                            Retry
                          </button>
                        </div>
                      )}

                      {/* Scrollable Results List (Never liquid-filtered) */}
                      <div className="max-h-[60dvh] lg:max-h-96 overflow-y-auto px-2 py-2 space-y-0.5 overscroll-contain">
                        {showBusy && results.length === 0 ? (
                          <SearchResultsSkeleton count={5} />
                        ) : results.length === 0 && !showBusy && !isSmartMatching ? (
                          <EmptyState
                            compact
                            className="my-1 border-transparent bg-transparent dark:bg-transparent"
                            icon={<Film className="w-5 h-5" />}
                            title="No matching titles found"
                            description="Try another title, actor, or genre — or let us pick something for you."
                            actionLabel={query.trim() ? 'Clear Search' : undefined}
                            onAction={
                              query.trim()
                                ? () => {
                                    setQuery('');
                                    setDebouncedQuery('');
                                    inputRef.current?.focus();
                                  }
                                : undefined
                            }
                            secondaryActionLabel={onOpenSurprise ? 'Surprise Me' : undefined}
                            onSecondaryAction={
                              onOpenSurprise
                                ? () => {
                                    onClose();
                                    onOpenSurprise();
                                  }
                                : undefined
                            }
                          />
                        ) : (
                          <>
                            {results.map((item, idx) => {
                              const isCanonicalSmartMatch =
                                Boolean(debouncedQuery) &&
                                smartMatched &&
                                Boolean(normSmartCanonical) &&
                                !smartResolution?.isAmbiguous &&
                                normalizeForSearch(item.title) === normSmartCanonical &&
                                idx === 0;
                              const isActive = activeIndex === idx;
                              const isLastRow =
                                idx === results.length - 1 && !showLoadMore;

                              return (
                                <motion.button
                                  key={item.id}
                                  type="button"
                                  initial={
                                    prefersReducedMotion || !allowDesktopHover
                                      ? false
                                      : { opacity: 0 }
                                  }
                                  animate={{ opacity: 1 }}
                                  transition={
                                    prefersReducedMotion || !allowDesktopHover
                                      ? { duration: 0.1 }
                                      : {
                                          duration: 0.2,
                                          ease: 'easeOut',
                                          delay: Math.min(idx * 0.04, 0.28),
                                        }
                                  }
                                  onMouseEnter={() => {
                                    if (isFinePointerDevice()) {
                                      setActiveIndex(idx);
                                      setHoveredResultTitle(item.title);
                                    }
                                  }}
                                  onMouseLeave={() => {
                                    if (isFinePointerDevice()) {
                                      setHoveredResultTitle(null);
                                    }
                                  }}
                                  onClick={() => handleSelectItem(item)}
                                  className={`group/card w-full text-left flex items-center justify-between gap-3 px-2.5 py-2 cursor-pointer transition-colors duration-150 ${
                                    isLastRow ? 'rounded-b-3xl rounded-t-2xl' : 'rounded-2xl'
                                  } ${
                                    isActive
                                      ? 'bg-white dark:bg-[#1f222e] shadow-md ring-1 ring-[#DC2626]/20 dark:ring-[#DC2626]/40'
                                      : 'hover:bg-white dark:hover:bg-[#1f222e] hover:shadow-md'
                                  }`}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-14 sm:w-11 sm:h-[62px] rounded-lg overflow-hidden shrink-0 border border-black/8 dark:border-white/10 bg-white dark:bg-[#161820]">
                                      <MediaPoster media={item} aspect="poster" />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <span
                                          className={`text-sm sm:text-[15px] font-medium truncate transition-colors ${
                                            isActive
                                              ? 'text-[#DC2626] dark:text-[#ff8787]'
                                              : 'text-[#18181B] dark:text-[#f4f4f5] group-hover/card:text-[#DC2626] dark:group-hover/card:text-[#ff8787]'
                                          }`}
                                        >
                                          {item.title}
                                        </span>
                                        {isCanonicalSmartMatch && (
                                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#DC2626]/10 dark:bg-[#DC2626]/20 text-[10px] font-medium text-[#DC2626] dark:text-[#ff8787] shrink-0">
                                            <Sparkles className="w-2.5 h-2.5" />
                                            <span>Best Match</span>
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1.5 text-xs text-[#71717A] dark:text-[#a1a1aa] mt-0.5">
                                        <span className="tabular-nums">
                                          {item.year > 0 ? item.year : 'TBA'}
                                        </span>
                                        <span aria-hidden="true">·</span>
                                        <span>
                                          {item.type === 'movie' ? 'Movie' : 'TV Series'}
                                        </span>
                                        <span aria-hidden="true">·</span>
                                        <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-[#71717A] dark:text-[#a1a1aa]">
                                          <Star className="w-3 h-3 fill-[#DC2626] text-[#DC2626]" />
                                          {item.rating > 0 ? item.rating.toFixed(1) : 'NR'}
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  <ChevronRight
                                    className={`w-4 h-4 shrink-0 text-[#DC2626] dark:text-[#ff8787] transition-opacity duration-200 ${
                                      isActive
                                        ? 'opacity-100'
                                        : 'opacity-0 group-hover/card:opacity-100'
                                    }`}
                                  />
                                </motion.button>
                              );
                            })}

                            {showLoadMore && (
                              <div className="pt-2 pb-1 text-center">
                                <button
                                  type="button"
                                  onClick={handleLoadMore}
                                  disabled={isLoadingMore}
                                  className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-full bg-white dark:bg-[#1f222d] hover:bg-white/90 dark:hover:bg-[#272b38] border border-black/10 dark:border-white/12 shadow-xs text-xs font-semibold text-[#DC2626] dark:text-[#ff8787] active:scale-[0.98] transition-all"
                                >
                                  {isLoadingMore ? (
                                    <>
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      <span>Loading More...</span>
                                    </>
                                  ) : (
                                    <>
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>
                                        Load More (Page {page + 1} of {totalPages})
                                      </span>
                                    </>
                                  )}
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>

              {/* Emerging Liquid Circular Shortcut Bubbles (Desktop Fine-Pointer Hover, Empty Query) */}
              <div className="hidden lg:flex items-center gap-3 xl:gap-4 shrink-0 absolute left-full pl-3 xl:pl-4 top-0 h-16">
                <AnimatePresence>
                  {showShortcutBubbles &&
                    shortcuts.map((shortcut, index) => {
                      const Icon = shortcut.icon;
                      const count = shortcuts.length;
                      return (
                        <motion.button
                          key={shortcut.id}
                          type="button"
                          aria-label={shortcut.label}
                          title={shortcut.label}
                          onMouseEnter={() => {
                            if (isFinePointerDevice()) {
                              setHoveredShortcutLabel(shortcut.label);
                            }
                          }}
                          onMouseLeave={() => {
                            if (isFinePointerDevice()) {
                              setHoveredShortcutLabel(null);
                            }
                          }}
                          onClick={shortcut.onClick}
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { scale: 0.7, x: -(64 * (index + 1)) }
                          }
                          animate={
                            prefersReducedMotion
                              ? { opacity: 1 }
                              : { scale: 1, x: 0 }
                          }
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : {
                                  scale: 0.7,
                                  x:
                                    16 * (count - index - 1) +
                                    64 * (count - index - 1),
                                }
                          }
                          transition={
                            prefersReducedMotion
                              ? { duration: 0.1 }
                              : {
                                  type: 'spring',
                                  duration: 0.8,
                                  bounce: 0.2,
                                  delay: index * 0.05,
                                }
                          }
                          className="group/shortcut size-14 xl:size-16 rounded-full bg-white/95 dark:bg-[#1a1c25]/95 backdrop-blur-xl border border-[#18181B]/10 dark:border-white/12 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.26)] dark:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.75)] flex items-center justify-center cursor-pointer transition-shadow hover:shadow-[0_18px_40px_-10px_rgba(220,38,38,0.22)] shrink-0"
                        >
                          <Icon
                            strokeWidth={1.6}
                            className="w-5 h-5 xl:w-6 xl:h-6 text-[#18181B] dark:text-[#f4f4f5] opacity-40 dark:opacity-60 group-hover/shortcut:opacity-100 group-hover/shortcut:text-[#DC2626] dark:group-hover/shortcut:text-[#ff6b6b] transition-all duration-200"
                          />
                        </motion.button>
                      );
                    })}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
};
