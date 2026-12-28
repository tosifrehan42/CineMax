import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HomeHubMode, MediaItem } from '../types';
import { MediaPoster } from './MediaPoster';
import {
  CINEMATIC_EASE,
  CINEMATIC_EXIT_EASE,
  heroContentVariants,
  MOTION_DURATIONS,
  useCinematicMotion,
} from '../utils/motionSystem';
import {
  Play,
  Bookmark,
  Check,
  Info,
  Star,
  ChevronUp,
  ChevronDown,
  Flame,
} from 'lucide-react';

interface HeroSpotlightProps {
  featuredItems: MediaItem[];
  hubMode?: HomeHubMode;
  isPausedByOverlay?: boolean;
  isInWatchlist: (id: string) => boolean;
  onToggleWatchlist: (id: string) => void;
  onSelectMedia: (media: MediaItem) => void;
  onPlayTrailer: (media: MediaItem) => void;
}

const HeroSpotlightComponent: React.FC<HeroSpotlightProps> = ({
  featuredItems,
  hubMode = 'all',
  isPausedByOverlay = false,
  isInWatchlist,
  onToggleWatchlist,
  onSelectMedia,
  onPlayTrailer,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isInViewport, setIsInViewport] = useState(true);
  const [isPageVisible, setIsPageVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { prefersReducedMotion, isMobileViewport } = useCinematicMotion();

  useEffect(() => {
    setCurrentIndex(0);
  }, [hubMode, featuredItems.length]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsInViewport(entry.isIntersecting);
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibilityChange = () => {
      setIsPageVisible(document.visibilityState !== 'hidden');
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  useEffect(() => {
    if (
      featuredItems.length <= 1 ||
      isPaused ||
      isPausedByOverlay ||
      !isInViewport ||
      !isPageVisible
    ) {
      return;
    }
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % featuredItems.length);
    }, 8000);
    return () => clearInterval(timer);
  }, [featuredItems.length, isPaused, isPausedByOverlay, isInViewport, isPageVisible]);

  if (!featuredItems || featuredItems.length === 0) return null;

  const safeIndex = currentIndex % featuredItems.length;
  const current = featuredItems[safeIndex];
  const inWatchlist = isInWatchlist(current.id);

  const kickerLabel =
    hubMode === 'movies'
      ? 'Trending Movies'
      : hubMode === 'series'
      ? 'Trending Series'
      : 'Trending Now';

  const handlePrev = () => {
    setCurrentIndex(
      (prev) => (prev - 1 + featuredItems.length) % featuredItems.length
    );
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % featuredItems.length);
  };

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative w-full overflow-hidden rounded-[24px] bg-[#111317] shadow-[0_18px_42px_-22px_rgba(17,24,39,0.42)]"
    >
      {/* Backdrop Layer */}
      {isMobileViewport || prefersReducedMotion ? (
        <div className="absolute inset-0 w-full h-full">
          <MediaPoster
            media={current}
            aspect="backdrop"
            priority={true}
            className="w-full h-full min-h-[296px] sm:min-h-[372px] lg:min-h-[416px]"
          />
        </div>
      ) : (
        <AnimatePresence mode="sync" initial={false}>
          <motion.div
            key={current.id}
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{
              opacity: 0,
              transition: { duration: 0.24, ease: CINEMATIC_EXIT_EASE },
            }}
            transition={{ duration: MOTION_DURATIONS.hero, ease: CINEMATIC_EASE }}
            className="absolute inset-0 w-full h-full will-change-[transform,opacity]"
          >
            <MediaPoster
              media={current}
              aspect="backdrop"
              priority={true}
              className="w-full h-full min-h-[296px] sm:min-h-[372px] lg:min-h-[416px]"
            />
          </motion.div>
        </AnimatePresence>
      )}

      {/* Editorial Dark Gradient Scrims for High-Contrast White Typography */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0D0F12]/95 via-[#0D0F12]/45 to-transparent pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0D0F12]/92 via-[#0D0F12]/58 to-transparent pointer-events-none" />

      {/* Vertically Stacked Carousel Navigation Arrows (Right Edge, Matching Reference) */}
      {featuredItems.length > 1 && (
        <div className="absolute right-3.5 sm:right-6 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous featured title"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/18 hover:bg-white/28 hover:scale-105 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transition-[transform,background-color,opacity] duration-150 ease-out active:scale-95"
          >
            <ChevronUp className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next featured title"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white hover:bg-[#F3F4F6] hover:scale-105 text-[#111827] shadow-lg flex items-center justify-center transition-[transform,background-color,opacity] duration-150 ease-out active:scale-95"
          >
            <ChevronDown className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>
      )}

      {/* Foreground Content */}
      <div className="relative z-10 px-5 sm:px-8 lg:px-10 py-5 sm:py-7 lg:py-8 flex flex-col justify-between min-h-[296px] sm:min-h-[372px] lg:min-h-[416px] pr-14 sm:pr-20">
        {/* Top-Left Frosted Kicker Badge */}
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/16 backdrop-blur-md border border-white/18 text-white text-xs font-semibold tracking-tight shadow-sm">
            <Flame className="w-3.5 h-3.5 fill-[#E11D2E] text-[#E11D2E] shrink-0" />
            <span>{kickerLabel}</span>
          </span>
        </div>

        {/* Bottom-Left Title, Metadata, Synopsis & Strict CineMax Actions */}
        <motion.div
          key={`hero-copy-${current.id}`}
          variants={prefersReducedMotion ? undefined : heroContentVariants}
          initial={prefersReducedMotion ? false : 'initial'}
          animate="animate"
          className="max-w-xl space-y-2.5 sm:space-y-3 mt-10 sm:mt-16"
        >
          <h1 className="font-['Plus_Jakarta_Sans'] text-2xl sm:text-3xl lg:text-[40px] font-extrabold text-white tracking-tight uppercase leading-[1.08] line-clamp-2 text-balance">
            {current.title}
          </h1>

          {/* Honest Metadata Line (TMDB rating, never IMDb) */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-[13px] text-white/85 font-medium">
            <span className="tabular-nums font-semibold text-white">
              {current.year > 0 ? current.year : 'TBA'}
            </span>
            <span aria-hidden="true" className="text-white/45">
              •
            </span>
            <span>
              {current.type === 'movie'
                ? current.runtime || 'Feature Film'
                : `${current.seasons || 1} ${
                    (current.seasons || 1) === 1 ? 'Season' : 'Seasons'
                  }`}
            </span>
            <span aria-hidden="true" className="text-white/45">
              •
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-white tabular-nums">
              <Star className="w-3.5 h-3.5 fill-[#E11D2E] text-[#E11D2E]" />
              <span>TMDB {current.rating > 0 ? current.rating.toFixed(1) : 'NR'}</span>
              {current.rating > 0 && <span className="text-white/60 font-normal">/10</span>}
            </span>
          </div>

          <p className="text-xs sm:text-[13.5px] text-white/80 leading-relaxed line-clamp-2 sm:line-clamp-3 max-w-lg">
            {current.synopsis}
          </p>

          {/* Strict CineMax Action Row: View Details / Add to Checklist / Watch Trailer */}
          <div className="pt-2 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSelectMedia(current)}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2.5 rounded-full bg-white hover:bg-[#F3F4F6] text-[#111827] font-semibold text-xs sm:text-[13px] shadow-md transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <Info className="w-4 h-4 shrink-0" />
              <span>View Details</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleWatchlist(current.id)}
              aria-label={inWatchlist ? 'In Checklist' : 'Add to Checklist'}
              className={`inline-flex items-center justify-center gap-2 min-h-[42px] px-4 sm:px-5 py-2.5 rounded-full backdrop-blur-md font-semibold text-xs sm:text-[13px] border transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] whitespace-nowrap ${
                inWatchlist
                  ? 'bg-[#E11D2E] border-[#E11D2E] text-white shadow-sm'
                  : 'bg-black/45 hover:bg-black/65 border-white/25 text-white'
              }`}
            >
              {inWatchlist ? (
                <>
                  <Check key="in" className="w-4 h-4 stroke-[2.5] shrink-0 cm-tactile-pop" />
                  <span>In Checklist</span>
                </>
              ) : (
                <>
                  <Bookmark key="out" className="w-4 h-4 shrink-0" />
                  <span>Add to Checklist</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onPlayTrailer(current)}
              aria-label={`Watch ${current.title} trailer`}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2.5 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/25 text-white font-semibold text-xs sm:text-[13px] transition-[background-color,border-color,transform] duration-150 ease-out active:scale-[0.97] whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-white shrink-0" />
              <span>Watch Trailer</span>
            </button>
          </div>

          {/* Subtle Slide Indicator Dots */}
          {featuredItems.length > 1 && (
            <div className="flex items-center gap-1.5 pt-2" role="tablist" aria-label="Featured slides">
              {featuredItems.map((item, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Show ${item.title}`}
                    onClick={() => setCurrentIndex(idx)}
                    className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ease-out ${
                      isActive ? 'w-6 bg-white' : 'w-1.5 bg-white/40 hover:bg-white/65'
                    }`}
                  />
                );
              })}
              <span className="ml-2 text-[11px] font-medium text-white/65 tabular-nums">
                {safeIndex + 1}/{featuredItems.length}
              </span>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export const HeroSpotlight = React.memo(HeroSpotlightComponent);
