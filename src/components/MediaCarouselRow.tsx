import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import { MediaItem, WatchStatus } from '../types';
import { MediaCard } from './MediaCard';
import { dedupeMediaItems } from '../utils/mediaIntegrity';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface MediaCarouselRowProps {
  title: string;
  subtitle?: string;
  badgeText?: string;
  icon?: React.ReactNode;
  items: MediaItem[];
  isTop10?: boolean;
  isInWatchlist: (id: string) => boolean;
  getWatchlistStatus?: (id: string) => WatchStatus | undefined;
  onToggleWatchlist: (id: string, media?: MediaItem) => void;
  onUpdateStatus?: (id: string, status: WatchStatus, media?: MediaItem) => void;
  onRemoveFromWatchlist?: (id: string) => void;
  getWatchedEpisodesCount?: (id: string) => number;
  onSelectMedia: (media: MediaItem) => void;
  onPlayTrailer?: (media: MediaItem) => void;
  onExploreAll?: () => void;
  exploreLabel?: string;
}

const MediaCarouselRowComponent: React.FC<MediaCarouselRowProps> = ({
  title,
  subtitle,
  badgeText,
  icon,
  items,
  isTop10 = false,
  isInWatchlist,
  getWatchlistStatus,
  onToggleWatchlist,
  onUpdateStatus,
  onRemoveFromWatchlist,
  getWatchedEpisodesCount,
  onSelectMedia,
  onPlayTrailer,
  onExploreAll,
  exploreLabel = 'See All',
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const rafIdRef = useRef<number | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const uniqueItems = useMemo(() => {
    if (!items || items.length === 0) return [];
    return dedupeMediaItems(items);
  }, [items]);

  const updateScrollButtons = useCallback(() => {
    if (rafIdRef.current !== null) return;
    rafIdRef.current = window.requestAnimationFrame(() => {
      rafIdRef.current = null;
      const el = scrollContainerRef.current;
      if (!el) return;
      const { scrollLeft, scrollWidth, clientWidth } = el;
      const nextLeft = scrollLeft > 8;
      const nextRight = scrollLeft + clientWidth < scrollWidth - 8;
      setCanScrollLeft((prev) => (prev === nextLeft ? prev : nextLeft));
      setCanScrollRight((prev) => (prev === nextRight ? prev : nextRight));
    });
  }, []);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      !window.matchMedia('(min-width: 768px)').matches
    ) {
      return;
    }
    updateScrollButtons();
    const el = scrollContainerRef.current;
    if (!el) return;
    el.addEventListener('scroll', updateScrollButtons, { passive: true });
    window.addEventListener('resize', updateScrollButtons, { passive: true });
    return () => {
      el.removeEventListener('scroll', updateScrollButtons);
      window.removeEventListener('resize', updateScrollButtons);
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [uniqueItems.length, updateScrollButtons]);

  const handleScrollBy = (direction: 'left' | 'right') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const scrollAmount = Math.max(el.clientWidth * 0.78, 320);
    el.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  const handleCarouselKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleScrollBy('right');
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handleScrollBy('left');
    }
  };

  if (uniqueItems.length === 0) return null;

  return (
    <section className="relative space-y-2.5 sm:space-y-4 group/row">
      {/* Row Header */}
      <div className="flex items-start sm:items-end justify-between gap-2 sm:gap-4">
        <div className="min-w-0 flex-1 space-y-0.5 sm:space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {icon && (
              <span className="inline-flex items-center justify-center text-[#E11D2E] shrink-0">
                {icon}
              </span>
            )}
            <h2 className="font-['Plus_Jakarta_Sans'] text-base min-[380px]:text-lg sm:text-xl font-bold text-[#111827] dark:text-[#f4f4f5] tracking-tight leading-snug">
              {title}
            </h2>
            {badgeText && (
              <span className="inline-flex items-center px-2 py-0.5 text-[10px] leading-none font-mono font-semibold uppercase tracking-wider rounded-full bg-[#E11D2E]/10 dark:bg-[#E11D2E]/20 text-[#E11D2E] dark:text-[#ff8787] border border-[#E11D2E]/20 dark:border-[#E11D2E]/35 shrink-0">
                {badgeText}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-[11px] sm:text-[13px] text-[#6B7280] dark:text-[#a1a1aa] leading-snug sm:leading-relaxed line-clamp-1 sm:truncate">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 pt-0.5 sm:pt-0">
          {/* Desktop Prev / Next Controls */}
          <div className="hidden md:flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleScrollBy('left')}
              disabled={!canScrollLeft}
              aria-label={`Scroll ${title} left`}
              className="p-1.5 rounded-full bg-white dark:bg-[#1a1d26] border border-[#E5E7EB] dark:border-white/10 text-[#374151] dark:text-[#d4d4d8] hover:text-[#111827] dark:hover:text-white hover:border-[#D1D5DB] dark:hover:border-white/20 hover:scale-105 active:scale-95 shadow-xs disabled:opacity-35 disabled:pointer-events-none transition-[transform,opacity,background-color,border-color,color] duration-150 ease-out"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleScrollBy('right')}
              disabled={!canScrollRight}
              aria-label={`Scroll ${title} right`}
              className="p-1.5 rounded-full bg-white dark:bg-[#1a1d26] border border-[#E5E7EB] dark:border-white/10 text-[#374151] dark:text-[#d4d4d8] hover:text-[#111827] dark:hover:text-white hover:border-[#D1D5DB] dark:hover:border-white/20 hover:scale-105 active:scale-95 shadow-xs disabled:opacity-35 disabled:pointer-events-none transition-[transform,opacity,background-color,border-color,color] duration-150 ease-out"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {onExploreAll && (
            <button
              type="button"
              onClick={onExploreAll}
              className="group/explore min-h-[32px] px-1.5 sm:px-0 sm:pl-1 text-xs font-semibold text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#E11D2E] dark:hover:text-[#ff6b6b] flex items-center gap-0.5 transition-colors whitespace-nowrap active:scale-[0.97]"
            >
              <span>{exploreLabel}</span>
              <ChevronRight className="w-3.5 h-3.5 shrink-0 transition-transform group-hover/explore:translate-x-0.5" />
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Scroll Track (No scroll-smooth so CSS does not fight user-driven touch momentum scrolling) */}
      <div
        ref={scrollContainerRef}
        onKeyDown={handleCarouselKeyDown}
        tabIndex={0}
        role="region"
        aria-label={title}
        className="flex items-stretch gap-3 min-[380px]:gap-3.5 sm:gap-4 overflow-x-auto pb-2 pt-0.5 snap-x snap-mandatory touch-auto overscroll-x-contain focus:outline-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {uniqueItems.map((item, idx) => {
          const rankNum = idx + 1;
          if (isTop10) {
            return (
              <div
                key={item.id}
                className="snap-start shrink-0 flex items-end w-[162px] min-[380px]:w-[178px] sm:w-[215px] md:w-[235px] lg:w-[250px] group/top10"
              >
                {/* Sculpted Top 10 Rank Numeral */}
                <div
                  aria-hidden="true"
                  className="select-none font-['Plus_Jakarta_Sans'] font-black text-4xl min-[380px]:text-5xl sm:text-7xl lg:text-8xl leading-none tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-[#111827]/90 via-[#374151]/55 to-[#E11D2E]/25 dark:from-white/90 dark:via-zinc-400/55 dark:to-[#E11D2E]/35 pr-0.5 sm:pr-1.5 pb-6 shrink-0"
                  style={{
                    WebkitTextStroke: '1px rgba(128, 128, 140, 0.28)',
                  }}
                >
                  {rankNum}
                </div>
                <div className="flex-1 min-w-0">
                  <MediaCard
                    media={item}
                    compact={true}
                    rankBadge={rankNum}
                    isInWatchlist={isInWatchlist(item.id)}
                    watchlistStatus={getWatchlistStatus?.(item.id)}
                    onToggleWatchlist={onToggleWatchlist}
                    onUpdateStatus={onUpdateStatus}
                    onRemoveFromWatchlist={onRemoveFromWatchlist}
                    watchedEpisodesCount={getWatchedEpisodesCount?.(item.id)}
                    onClick={onSelectMedia}
                    onPlayTrailer={onPlayTrailer}
                  />
                </div>
              </div>
            );
          }

          return (
            <div
              key={item.id}
              className="snap-start shrink-0 w-[134px] min-[360px]:w-[142px] min-[400px]:w-[152px] sm:w-[164px] md:w-[180px] lg:w-[192px] xl:w-[198px]"
            >
              <MediaCard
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
            </div>
          );
        })}
      </div>
    </section>
  );
};

const didRowWatchlistStateChange = (
  items: MediaItem[],
  prevIsIn: (id: string) => boolean,
  nextIsIn: (id: string) => boolean,
  prevStatus?: (id: string) => WatchStatus | undefined,
  nextStatus?: (id: string) => WatchStatus | undefined,
  prevEps?: (id: string) => number,
  nextEps?: (id: string) => number
): boolean => {
  if (
    prevIsIn === nextIsIn &&
    prevStatus === nextStatus &&
    prevEps === nextEps
  ) {
    return false;
  }
  for (let i = 0; i < items.length; i++) {
    const id = items[i].id;
    if (prevIsIn(id) !== nextIsIn(id)) return true;
    if (prevStatus?.(id) !== nextStatus?.(id)) return true;
    if ((prevEps?.(id) || 0) !== (nextEps?.(id) || 0)) return true;
  }
  return false;
};

export const MediaCarouselRow = React.memo(
  MediaCarouselRowComponent,
  (prev, next) =>
    prev.title === next.title &&
    prev.subtitle === next.subtitle &&
    prev.badgeText === next.badgeText &&
    prev.isTop10 === next.isTop10 &&
    prev.exploreLabel === next.exploreLabel &&
    prev.items === next.items &&
    prev.onToggleWatchlist === next.onToggleWatchlist &&
    prev.onUpdateStatus === next.onUpdateStatus &&
    prev.onRemoveFromWatchlist === next.onRemoveFromWatchlist &&
    prev.onSelectMedia === next.onSelectMedia &&
    prev.onPlayTrailer === next.onPlayTrailer &&
    !didRowWatchlistStateChange(
      next.items,
      prev.isInWatchlist,
      next.isInWatchlist,
      prev.getWatchlistStatus,
      next.getWatchlistStatus,
      prev.getWatchedEpisodesCount,
      next.getWatchedEpisodesCount
    )
);

