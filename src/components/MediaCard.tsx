import React, { useState, useRef, useEffect } from 'react';
import {
  MediaItem,
  WatchStatus,
  WATCH_STATUS_LABELS,
  WATCH_STATUS_ORDER,
} from '../types';
import { MediaPoster } from './MediaPoster';
import {
  Bookmark,
  Star,
  Play,
  Check,
  Clock,
  PauseCircle,
  XCircle,
  Trash2,
  Eye,
  Info,
} from 'lucide-react';

interface MediaCardProps {
  media: MediaItem;
  isInWatchlist: boolean;
  watchlistStatus?: WatchStatus;
  onToggleWatchlist: (mediaId: string, media?: MediaItem) => void;
  onUpdateStatus?: (mediaId: string, status: WatchStatus, media?: MediaItem) => void;
  onRemoveFromWatchlist?: (mediaId: string) => void;
  watchedEpisodesCount?: number;
  totalEpisodesCount?: number;
  onClick: (media: MediaItem) => void;
  onPlayTrailer?: (media: MediaItem) => void;
  rankBadge?: number;
  compact?: boolean;
}

const MediaCardComponent: React.FC<MediaCardProps> = ({
  media,
  isInWatchlist,
  watchlistStatus = 'plan_to_watch',
  onToggleWatchlist,
  onUpdateStatus,
  onRemoveFromWatchlist,
  watchedEpisodesCount = 0,
  totalEpisodesCount = 0,
  onClick,
  onPlayTrailer,
  rankBadge,
  compact = false,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const effectiveTotalEpisodes =
    totalEpisodesCount > 0 ? totalEpisodesCount : media.totalEpisodes || 0;
  const tvProgressPct =
    media.type === 'tv' && watchedEpisodesCount > 0 && effectiveTotalEpisodes > 0
      ? Math.min(100, Math.round((watchedEpisodesCount / effectiveTotalEpisodes) * 100))
      : 0;

  const handleChecklistButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isInWatchlist) {
      if (onUpdateStatus) {
        onUpdateStatus(media.id, 'plan_to_watch', media);
      } else {
        onToggleWatchlist(media.id, media);
      }
      setMenuOpen(true);
    } else {
      setMenuOpen((prev) => !prev);
    }
  };

  const handleSelectStatus = (e: React.MouseEvent, status: WatchStatus) => {
    e.stopPropagation();
    if (onUpdateStatus) {
      onUpdateStatus(media.id, status, media);
    } else if (!isInWatchlist) {
      onToggleWatchlist(media.id, media);
    }
    setMenuOpen(false);
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onRemoveFromWatchlist) {
      onRemoveFromWatchlist(media.id);
    } else if (isInWatchlist) {
      onToggleWatchlist(media.id, media);
    }
    setMenuOpen(false);
  };

  const renderStatusIcon = (status: WatchStatus, className = 'w-3.5 h-3.5') => {
    switch (status) {
      case 'completed':
        return <Check className={`${className} stroke-[3]`} />;
      case 'watching':
        return <Eye className={className} />;
      case 'on_hold':
        return <PauseCircle className={className} />;
      case 'dropped':
        return <XCircle className={className} />;
      case 'plan_to_watch':
      default:
        return <Clock className={className} />;
    }
  };

  const getButtonAppearance = () => {
    if (!isInWatchlist) {
      return 'bg-white/92 dark:bg-[#14161e]/90 text-[#111827] dark:text-[#f4f4f5] border-[#E5E7EB] dark:border-white/20 hover:bg-white dark:hover:bg-[#1f222d] hover:border-[#E11D2E] hover:text-[#E11D2E] dark:hover:text-[#ff6b6b] shadow-sm';
    }
    switch (watchlistStatus) {
      case 'completed':
        return 'bg-emerald-600 text-white border-emerald-600 shadow-sm';
      case 'watching':
        return 'bg-sky-600 text-white border-sky-600 shadow-sm';
      case 'on_hold':
        return 'bg-[#374151] text-white border-[#374151] shadow-sm';
      case 'dropped':
        return 'bg-rose-700 text-white border-rose-700 shadow-sm';
      case 'plan_to_watch':
      default:
        return 'bg-[#E11D2E] text-white border-[#E11D2E] shadow-sm';
    }
  };

  const durationOrSeasonText =
    media.type === 'movie'
      ? media.runtime || 'Film'
      : watchedEpisodesCount > 0
      ? effectiveTotalEpisodes > 0
        ? `${watchedEpisodesCount}/${effectiveTotalEpisodes} eps`
        : `${watchedEpisodesCount} eps`
      : media.seasons
      ? `${media.seasons} ${media.seasons === 1 ? 'Season' : 'Seasons'}`
      : 'Series';

  return (
    <div
      onClick={() => onClick(media)}
      className="group cm-poster-card relative flex flex-col cursor-pointer focus:outline-none"
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick(media);
        }
      }}
    >
      {/* Portrait 2:3 Poster Surface */}
      <div className="cm-card-glow relative aspect-[2/3] w-full overflow-hidden rounded-2xl border border-[#E5E7EB] dark:border-white/10 bg-white dark:bg-[#161820] shadow-[0_8px_20px_-14px_rgba(17,24,39,0.28)] dark:shadow-[0_10px_24px_-12px_rgba(0,0,0,0.7)]">
        {rankBadge && (
          <div className="absolute top-2 left-2 z-20 px-2 py-0.5 rounded-full bg-white/95 dark:bg-[#14161e]/92 border border-[#E5E7EB] dark:border-white/15 flex items-center justify-center text-[11px] font-mono font-bold text-[#E11D2E] dark:text-[#ff6b6b] shadow-sm">
            #{rankBadge}
          </div>
        )}

        {/* Watchlist Quick Action & Status Menu Trigger */}
        <div ref={menuRef} className="absolute top-2 right-2 z-30">
          <button
            type="button"
            onClick={handleChecklistButtonClick}
            aria-label={
              isInWatchlist
                ? `Watchlist status: ${WATCH_STATUS_LABELS[watchlistStatus]}. Click to change`
                : 'Add to Checklist'
            }
            aria-expanded={menuOpen}
            className={`relative w-8 h-8 rounded-full border transition-colors active:scale-90 flex items-center justify-center before:absolute before:-inset-1.5 before:content-[''] ${getButtonAppearance()}`}
            title={
              isInWatchlist
                ? `${WATCH_STATUS_LABELS[watchlistStatus]} (Click to change)`
                : 'Add to Checklist'
            }
          >
            <span
              key={isInWatchlist ? `in-${watchlistStatus}` : 'out'}
              className={`inline-flex items-center justify-center ${isInWatchlist ? 'cm-tactile-pop' : ''}`}
            >
              {isInWatchlist ? (
                renderStatusIcon(watchlistStatus, 'w-3.5 h-3.5')
              ) : (
                <Bookmark className="w-3.5 h-3.5" />
              )}
            </span>
          </button>

          {menuOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="cm-popover-enter absolute right-0 mt-1.5 w-44 max-w-[calc(100vw-2rem)] rounded-2xl bg-white dark:bg-[#1a1c25] border border-[#E5E7EB] dark:border-white/12 shadow-xl p-1.5 z-40 origin-top-right"
            >
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#a1a1aa] border-b border-[#F3F4F6] dark:border-white/10 mb-1">
                Checklist Status
              </div>
              {WATCH_STATUS_ORDER.map((st) => {
                const active = isInWatchlist && watchlistStatus === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={(e) => handleSelectStatus(e, st)}
                    className={`w-full flex items-center justify-between px-2.5 py-2 sm:py-1.5 rounded-xl text-xs transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#E11D2E]/10 dark:bg-[#E11D2E]/20 text-[#E11D2E] dark:text-[#ff8787] font-semibold'
                        : 'text-[#374151] dark:text-[#d4d4d8] hover:bg-[#F3F4F6] dark:hover:bg-white/[0.08] hover:text-[#111827] dark:hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {renderStatusIcon(st, 'w-3.5 h-3.5')}
                      <span>{WATCH_STATUS_LABELS[st]}</span>
                    </span>
                    {active && <Check className="w-3 h-3 text-[#E11D2E] stroke-[2.5]" />}
                  </button>
                );
              })}

              {isInWatchlist && (
                <div className="mt-1 pt-1 border-t border-[#F3F4F6] dark:border-white/10">
                  <button
                    type="button"
                    onClick={handleRemove}
                    className="w-full flex items-center gap-2 px-2.5 py-2 sm:py-1.5 rounded-xl text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Poster Artwork */}
        <MediaPoster media={media} aspect="poster" hoverZoom className="w-full h-full border-0 rounded-none" />

        {/* Progress Bar for TV Shows or Watching Status */}
        {(tvProgressPct > 0 || watchlistStatus === 'watching') && (
          <div className="absolute bottom-0 inset-x-0 z-20 h-1 bg-black/55">
            <div
              className="h-full bg-[#E11D2E] transition-[width] duration-200"
              style={{ width: `${tvProgressPct > 0 ? tvProgressPct : 25}%` }}
            />
          </div>
        )}

        {/* Desktop Hover Quick-Action Overlay */}
        <div className="hidden md:flex absolute inset-0 z-10 bg-gradient-to-t from-[#0D0F12]/90 via-[#0D0F12]/35 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 ease-out flex-col justify-end p-2.5 pointer-events-none">
          <div className="flex items-center gap-1.5 pointer-events-auto translate-y-1.5 scale-95 group-hover:translate-y-0 group-hover:scale-100 transition-[transform,opacity] duration-200 ease-out">
            {onPlayTrailer && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPlayTrailer(media);
                }}
                className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-full bg-[#E11D2E] hover:bg-[#C81827] active:scale-95 text-white font-semibold text-[11px] shadow-md transition-colors"
                title={`Watch ${media.title} trailer`}
              >
                <Play className="w-3 h-3 fill-white" />
                <span>Trailer</span>
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClick(media);
              }}
              className={`${
                onPlayTrailer ? 'px-2.5' : 'flex-1 px-2.5'
              } flex items-center justify-center gap-1 py-1.5 rounded-full bg-white/95 hover:bg-white active:scale-95 text-[#111827] font-semibold text-[11px] shadow-md transition-colors`}
              title="View Details"
            >
              <Info className="w-3 h-3" />
              {!onPlayTrailer && <span>Details</span>}
            </button>
          </div>
        </div>
      </div>

      {/* Unboxed Clean Card Metadata */}
      <div className="mt-2.5 px-0.5">
        <h3
          className={`font-semibold text-[#111827] dark:text-[#f4f4f5] tracking-tight group-hover:text-[#E11D2E] dark:group-hover:text-[#ff6b6b] transition-colors line-clamp-1 ${
            compact ? 'text-xs sm:text-sm' : 'text-sm'
          }`}
        >
          {media.title}
        </h3>

        <div className="mt-0.5 flex items-center justify-between gap-1.5 text-[11px] text-[#6B7280] dark:text-[#a1a1aa]">
          <div className="flex items-center gap-1 truncate">
            <span className="tabular-nums font-medium text-[#4B5563] dark:text-[#d4d4d8]">
              {media.year > 0 ? media.year : 'TBA'}
            </span>
            <span aria-hidden="true" className="text-[#D1D5DB] dark:text-white/25">
              ·
            </span>
            <span className="truncate">{durationOrSeasonText}</span>
          </div>

          <div className="flex items-center gap-0.5 text-[#111827] dark:text-[#f4f4f5] font-mono font-semibold shrink-0">
            <Star className="w-2.5 h-2.5 fill-[#E11D2E] text-[#E11D2E]" />
            <span className="tabular-nums text-[11px]">
              {media.rating > 0 ? media.rating.toFixed(1) : 'NR'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const MediaCard = React.memo(
  MediaCardComponent,
  (prev, next) =>
    prev.media.id === next.media.id &&
    prev.media.title === next.media.title &&
    prev.media.year === next.media.year &&
    prev.media.runtime === next.media.runtime &&
    prev.media.seasons === next.media.seasons &&
    prev.media.posterUrl === next.media.posterUrl &&
    prev.media.rating === next.media.rating &&
    prev.isInWatchlist === next.isInWatchlist &&
    prev.watchlistStatus === next.watchlistStatus &&
    prev.watchedEpisodesCount === next.watchedEpisodesCount &&
    prev.totalEpisodesCount === next.totalEpisodesCount &&
    prev.rankBadge === next.rankBadge &&
    prev.compact === next.compact &&
    prev.onClick === next.onClick &&
    prev.onPlayTrailer === next.onPlayTrailer &&
    prev.onToggleWatchlist === next.onToggleWatchlist &&
    prev.onUpdateStatus === next.onUpdateStatus &&
    prev.onRemoveFromWatchlist === next.onRemoveFromWatchlist
);
