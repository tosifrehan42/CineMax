import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'motion/react';
import { MediaItem } from '../types';
import { MediaPoster } from './MediaPoster';
import {
  SmartResolvedTitle,
  executeSmartSearch,
  fetchCatalogue,
  normalizeForSearch,
} from '../services/mediaApi';
import { dedupeMediaItems } from '../utils/mediaIntegrity';
import {
  mobileModalOpacityVariants,
  modalBackdropVariants,
  modalPanelVariants,
  reducedMotionVariants,
  useCinematicMotion,
} from '../utils/motionSystem';
import {
  Search,
  X,
  Star,
  Film,
  ArrowRight,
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
}

export const SearchOverlay: React.FC<SearchOverlayProps> = ({
  isOpen,
  onClose,
  items,
  onSelectMedia,
  onRegisterMedia,
}) => {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'movie' | 'tv'>('all');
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

  const inputRef = useRef<HTMLInputElement>(null);
  const requestIdRef = useRef(0);
  const hasSelectedRef = useRef(false);
  const { prefersReducedMotion, isMobileViewport } = useCinematicMotion();

  useEffect(() => {
    if (isOpen) {
      hasSelectedRef.current = false;
      setIsClosing(false);
      const timer = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 50);
      return () => clearTimeout(timer);
    } else {
      hasSelectedRef.current = false;
      setIsClosing(false);
      setQuery('');
      setDebouncedQuery('');
      setError(null);
      setSearchWarning(null);
      setIsSmartMatching(false);
      setSmartResolution(null);
      setSmartMatched(false);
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

  const [activeIndex, setActiveIndex] = useState<number>(-1);

  useEffect(() => {
    setActiveIndex(-1);
  }, [results]);

  const handleClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    inputRef.current?.blur();
    onClose();
  }, [isClosing, onClose]);

  const handleSelectItem = useCallback(
    (item: MediaItem) => {
      if (hasSelectedRef.current) return;
      hasSelectedRef.current = true;
      setIsClosing(true);
      inputRef.current?.blur();
      onSelectMedia(item);
      onClose();
    },
    [onSelectMedia, onClose]
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : -1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          results.length > 0 ? (prev <= 0 ? results.length - 1 : prev - 1) : -1
        );
      } else if (e.key === 'Enter' && activeIndex >= 0 && results[activeIndex]) {
        e.preventDefault();
        handleSelectItem(results[activeIndex]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClose, handleSelectItem, results, activeIndex]);

  if (!isOpen) return null;

  const isPendingDebounce = query.trim() !== debouncedQuery;
  const showBusy = isLoading || isPendingDebounce;
  const normSmartCanonical = smartResolution?.normalizedTitle
    ? normalizeForSearch(smartResolution.normalizedTitle)
    : '';

  return (
    <motion.div
      variants={prefersReducedMotion ? reducedMotionVariants : modalBackdropVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      className={`fixed inset-0 z-50 overflow-y-auto cm-glass-backdrop flex items-start justify-center pt-[calc(var(--cm-safe-top)+0.5rem)] sm:pt-24 px-2 sm:px-4 pb-2 ${
        isClosing || !isOpen ? 'pointer-events-none' : ''
      }`}
    >
      <div className="fixed inset-0" onClick={handleClose} />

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
        className="relative z-10 w-full max-w-2xl cm-glass-panel rounded-2xl overflow-hidden flex flex-col max-h-[calc(100dvh-var(--cm-safe-top)-1rem)] sm:max-h-[80vh]"
      >
        {/* Search Bar Input */}
        <div
          className="group/search flex items-center gap-2 sm:gap-3 px-3.5 sm:px-5 py-2.5 sm:py-4 border-b border-[#E5E7EB] focus-within:border-[#E11D2E]/45 focus-within:shadow-[inset_0_-1px_0_rgba(225,29,46,0.3)] cm-glass-subbar transition-colors duration-200"
        >
          {showBusy ? (
            <Loader2 className="w-5 h-5 text-[#E11D2E] animate-spin shrink-0" />
          ) : (
            <Search
              className="w-5 h-5 shrink-0 text-[#E11D2E] group-focus-within/search:text-[#C81827] group-focus-within/search:scale-105 transition-transform duration-200"
            />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies, series, cast..."
            className="w-full min-h-[38px] bg-transparent text-[#111827] placeholder:text-[#6B7280] text-sm focus:outline-none min-w-0"
          />
          {isSmartMatching && (
            <span className="hidden min-[380px]:inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#E11D2E]/11 border border-[#E11D2E]/30 text-[10px] sm:text-[11px] font-medium text-[#C81827] whitespace-nowrap shrink-0">
              <Loader2 className="w-3 h-3 animate-spin text-[#E11D2E] shrink-0" />
              <span className="hidden sm:inline">TMDB</span>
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
                inputRef.current?.focus();
              }}
              aria-label="Clear search query"
              className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 p-1.5 text-[#374151] hover:text-[#111827] rounded-lg active:scale-90 transition-transform flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close search"
            className="sm:hidden min-w-[40px] min-h-[40px] px-2.5 text-xs font-semibold text-[#E11D2E] hover:text-[#C81827] rounded-lg cm-glass-control flex items-center justify-center shrink-0"
          >
            Done
          </button>
          <kbd className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono text-[#374151] cm-glass-control rounded">
            ESC
          </kbd>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center justify-between gap-2 px-3.5 sm:px-5 py-2 sm:py-2.5 bg-[#F3F4F6] border-b border-[#E5E7EB] text-xs">
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <span className="hidden min-[380px]:inline text-[#6B7280] font-medium mr-0.5">
              Filter:
            </span>
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className={`min-h-[32px] px-2.5 py-1 rounded-md transition-colors whitespace-nowrap active:scale-[0.97] ${
                typeFilter === 'all'
                  ? 'bg-[#E11D2E] text-black font-semibold shadow-sm'
                  : 'cm-glass-control text-[#374151] hover:text-[#111827]'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter('movie')}
              className={`min-h-[32px] px-2.5 py-1 rounded-md transition-colors whitespace-nowrap active:scale-[0.97] ${
                typeFilter === 'movie'
                  ? 'bg-[#E11D2E] text-black font-semibold shadow-sm'
                  : 'cm-glass-control text-[#374151] hover:text-[#111827]'
              }`}
            >
              Movies
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter('tv')}
              className={`min-h-[32px] px-2.5 py-1 rounded-md transition-colors whitespace-nowrap active:scale-[0.97] ${
                typeFilter === 'tv'
                  ? 'bg-[#E11D2E] text-black font-semibold shadow-sm'
                  : 'cm-glass-control text-[#374151] hover:text-[#111827]'
              }`}
            >
              TV Series
            </button>
          </div>
          <span className="text-[#6B7280] font-mono text-[11px] tabular-nums shrink-0">
            {totalResults} matches
          </span>
        </div>

        {/* Subtle TMDB Smart Match Canonical Title Banner */}
        {!isSmartMatching &&
          debouncedQuery &&
          smartMatched &&
          smartResolution &&
          results.length > 0 && (
            <div className="px-3.5 sm:px-5 py-2 bg-[#E11D2E]/[0.08] border-b border-[#E11D2E]/20 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-[#E11D2E] shrink-0" />
                <span className="text-[#374151] truncate">
                  {smartResolution.isAmbiguous ? (
                    <>
                      Multiple editions for{' '}
                      <strong className="text-[#111827] font-semibold">
                        {smartResolution.normalizedTitle}
                      </strong>
                    </>
                  ) : (
                    <>
                      Smart Match:{' '}
                      <strong className="text-[#C81827] font-semibold">
                        {smartResolution.normalizedTitle}
                      </strong>
                    </>
                  )}
                </span>
              </div>
              <span className="hidden sm:inline-block text-[10px] font-mono text-[#C81827]/90 px-2 py-0.5 rounded bg-[#E11D2E]/11 border border-[#E11D2E]/25 shrink-0">
                TMDB Smart Match
              </span>
            </div>
          )}

        {/* API Error Banner */}
        {error && (
          <div className="mx-3 mt-3 p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => executeSearch(undefined, true)}
              className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-200 text-xs font-semibold shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Fallback Search Warning Banner (Missing or invalid VITE_TMDB_API_KEY) */}
        {!error && searchWarning && debouncedQuery && (
          <div className="mx-3 mt-3 p-3 rounded-xl bg-[#E11D2E]/8 border border-[#E11D2E]/30 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-[#C81827]">
              <AlertCircle className="w-4 h-4 text-[#E11D2E] shrink-0" />
              <span>{searchWarning}</span>
            </div>
            <button
              onClick={() => executeSearch(undefined, true)}
              className="px-2.5 py-1 rounded-lg bg-[#E11D2E]/15 hover:bg-[#E11D2E]/23 text-[#C81827] text-xs font-semibold shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Results List */}
        <div className="overflow-y-auto divide-y divide-[#E5E7EB] p-1.5 sm:p-2 overscroll-contain">
          {results.length === 0 && !showBusy && !isSmartMatching ? (
            <div className="py-10 sm:py-12 text-center text-[#6B7280]">
              <Film className="w-10 h-10 mx-auto stroke-1 opacity-40 mb-2" />
              <p className="text-sm font-medium text-[#6B7280]">No matching titles found</p>
              <p className="text-xs text-[#6B7280] mt-1">Try another keyword, actor, or genre</p>
            </div>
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

                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => {
                      if (
                        typeof window !== 'undefined' &&
                        window.matchMedia('(hover: hover) and (pointer: fine)').matches
                      ) {
                        setActiveIndex(idx);
                      }
                    }}
                    onClick={() => handleSelectItem(item)}
                    className={`group w-full text-left flex items-center justify-between p-2.5 sm:p-3 rounded-xl cursor-pointer transition-colors ${
                      activeIndex === idx ? 'bg-[#ECEEF2]' : 'hover:bg-[#F3F4F6]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-16 sm:w-12 sm:h-16 rounded overflow-hidden shrink-0 border border-[#E5E7EB]">
                        <MediaPoster media={item} aspect="poster" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                          <h4
                            className={`text-xs sm:text-sm font-semibold transition-colors truncate ${
                              activeIndex === idx
                                ? 'text-[#E11D2E]'
                                : 'text-[#111827] group-hover:text-[#E11D2E]'
                            }`}
                          >
                            {item.title}
                          </h4>
                          {isCanonicalSmartMatch && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#E11D2E]/11 border border-[#E11D2E]/30 text-[10px] font-medium text-[#C81827] shrink-0">
                              <Sparkles className="w-2.5 h-2.5 text-[#E11D2E]" />
                              <span>Best Match</span>
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[#6B7280] mt-0.5">
                          <span className="tabular-nums">{item.year > 0 ? item.year : 'TBA'}</span>
                          <span aria-hidden="true" className="text-[#4B5563]">·</span>
                          <span>{item.type === 'movie' ? 'Movie' : 'Series'}</span>
                          {item.genres.length > 0 && (
                            <>
                              <span aria-hidden="true" className="text-[#4B5563]">·</span>
                              <span className="truncate">{item.genres.slice(0, 2).join(', ')}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3 shrink-0 ml-2.5 sm:ml-4">
                      <div className="flex items-center gap-1 text-[#E11D2E] font-mono text-xs">
                        <Star className="w-3.5 h-3.5 fill-[#E11D2E]" />
                        <span className="tabular-nums">
                          {item.rating > 0 ? item.rating.toFixed(1) : 'NR'}
                        </span>
                      </div>
                      <ArrowRight
                        className={`hidden min-[360px]:block w-4 h-4 transition-transform duration-150 ${
                          activeIndex === idx
                            ? 'text-[#111827] translate-x-0.5'
                            : 'text-[#4B5563] group-hover:text-[#111827] group-hover:translate-x-0.5'
                        }`}
                      />
                    </div>
                  </button>
                );
              })}

              {page < totalPages && (
                <div className="p-3 text-center">
                  <button
                    onClick={handleLoadMore}
                    disabled={isLoadingMore}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg cm-glass-control text-xs font-semibold text-[#E11D2E] active:scale-[0.98]"
                  >
                    {isLoadingMore ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Loading More...</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Load More Results (Page {page + 1} of {totalPages})</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

