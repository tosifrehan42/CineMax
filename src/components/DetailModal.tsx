import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  EpisodeInfo,
  MediaItem,
  SeasonSummary,
  WatchedEpisodeEntry,
  WatchStatus,
  WATCH_STATUS_LABELS,
  WATCH_STATUS_ORDER,
} from '../types';
import { MediaPoster } from './MediaPoster';
import { DetailCastSkeleton, DetailSimilarSkeleton } from './ui/Skeletons';
import { useToast } from './ui/ToastProvider';
import { buildShareableTitleUrl } from '../utils/deepLinks';
import { MAX_JOURNAL_NOTE_LENGTH } from '../hooks/useJournal';
import {
  mobileModalOpacityVariants,
  modalBackdropVariants,
  modalPanelVariants,
  reducedMotionVariants,
  useCinematicMotion,
} from '../utils/motionSystem';
import {
  fetchOnlinePlaybackSources,
  fetchTitleDetails,
  fetchTvSeasonEpisodes,
} from '../services/mediaApi';
import {
  buildEpisodeYoutubeSearchUrl,
  getAuthorizedEpisodeSource,
  lookupOnlinePlaybackSources,
} from '../data/onlinePlaybackSources';
import {
  X,
  Star,
  Play,
  Bookmark,
  Check,
  Share2,
  Edit3,
  Heart,
  Calendar,
  Tv,
  CheckSquare,
  Square,
  Loader2,
  Trash2,
  HardDrive,
  MonitorPlay,
  ExternalLink,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

interface DetailModalProps {
  media: MediaItem | null;
  onClose: () => void;
  isInWatchlist: boolean;
  isFavourite?: boolean;
  watchlistStatus?: WatchStatus;
  personalRating?: number;
  personalNotes?: string;
  watchedAtDate?: string;
  watchedEpisodes?: WatchedEpisodeEntry[];
  onToggleWatchlist: (mediaId: string, media?: MediaItem) => void;
  onToggleFavourite?: (mediaId: string, media?: MediaItem) => void;
  onUpdateWatchlistDetails: (
    mediaId: string,
    status: WatchStatus,
    rating?: number,
    notes?: string,
    media?: MediaItem,
    watchedAt?: string
  ) => void;
  onToggleEpisodeWatched?: (
    media: MediaItem,
    seasonNumber: number,
    episodeNumber: number,
    watched: boolean,
    totalKnownEpisodes: number
  ) => void;
  onToggleSeasonWatched?: (
    media: MediaItem,
    seasonNumber: number,
    episodeNumbers: number[],
    watched: boolean,
    totalKnownEpisodes: number
  ) => void;
  onPlayTrailer: (media: MediaItem) => void;
  onPlayOnline?: (
    media: MediaItem,
    seasonNumber?: number,
    episodeNumber?: number
  ) => void;
  allMedia: MediaItem[];
  onSelectSimilar: (media: MediaItem) => void;
  onRemoveFromWatchlist?: (mediaId: string) => void;
  onRegisterMedia?: (items: MediaItem[]) => void;
  onOpenEstimator?: (media: MediaItem, seasonNumber?: number) => void;
  onSetJournalRating?: (media: MediaItem, rating: number) => void;
  onSaveJournalNote?: (media: MediaItem, note: string) => void;
  isAuthenticated?: boolean;
  onRequireAuth?: (reason: string) => void;
}

export const DetailModal: React.FC<DetailModalProps> = ({
  media,
  onClose,
  isInWatchlist,
  isFavourite = false,
  watchlistStatus = 'plan_to_watch',
  personalRating = 0,
  personalNotes = '',
  watchedAtDate,
  watchedEpisodes = [],
  onToggleWatchlist,
  onToggleFavourite,
  onUpdateWatchlistDetails,
  onToggleEpisodeWatched,
  onToggleSeasonWatched,
  onPlayTrailer,
  onPlayOnline,
  allMedia,
  onSelectSimilar,
  onRegisterMedia,
  onOpenEstimator,
  onSetJournalRating,
  onSaveJournalNote,
  isAuthenticated = true,
  onRequireAuth,
}) => {
  const toast = useToast();
  const [enrichedMedia, setEnrichedMedia] = useState<MediaItem | null>(media);
  const [apiSimilar, setApiSimilar] = useState<MediaItem[]>([]);
  const [currentStatus, setCurrentStatus] = useState<WatchStatus>(watchlistStatus);
  const [currentRating, setCurrentRating] = useState<number>(personalRating);
  const [notes, setNotes] = useState<string>(personalNotes);
  const [watchedDate, setWatchedDate] = useState<string>(
    watchedAtDate
      ? watchedAtDate.split('T')[0]
      : new Date().toISOString().split('T')[0]
  );
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [savedNoteSnapshot, setSavedNoteSnapshot] = useState<string>(personalNotes || '');
  const [copiedLink, setCopiedLink] = useState(false);

  // TV Season & Episode state
  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [seasonEpisodes, setSeasonEpisodes] = useState<EpisodeInfo[]>([]);
  const [isLoadingEpisodes, setIsLoadingEpisodes] = useState<boolean>(false);
  const [episodeError, setEpisodeError] = useState<string | null>(null);
  const [episodeRetryTick, setEpisodeRetryTick] = useState<number>(0);
  const [isLoadingDetails, setIsLoadingDetails] = useState<boolean>(false);
  const [onlineSourceTick, setOnlineSourceTick] = useState<number>(0);
  const { prefersReducedMotion, isMobileViewport } = useCinematicMotion();

  useEffect(() => {
    setEnrichedMedia(media);
    setApiSimilar([]);
    setCurrentStatus(watchlistStatus);
    setCurrentRating(personalRating || 0);
    setNotes((personalNotes || '').slice(0, MAX_JOURNAL_NOTE_LENGTH));
    setSavedNoteSnapshot((personalNotes || '').slice(0, MAX_JOURNAL_NOTE_LENGTH));
    setSelectedSeason(1);
    setSeasonEpisodes([]);
    setEpisodeError(null);
    setWatchedDate(
      watchedAtDate
        ? watchedAtDate.split('T')[0]
        : new Date().toISOString().split('T')[0]
    );

    if (!media) return;
    let active = true;
    setIsLoadingDetails(true);
    fetchTitleDetails(media)
      .then((res) => {
        if (!active) return;
        if (res.item) {
          setEnrichedMedia(res.item);
          onRegisterMedia?.([res.item]);
          if (
            res.item.type === 'tv' &&
            Array.isArray(res.item.seasonsList) &&
            res.item.seasonsList.length > 0
          ) {
            const firstSeasonNum = res.item.seasonsList[0].seasonNumber || 1;
            setSelectedSeason(firstSeasonNum);
          }
        }
        if (Array.isArray(res.similar) && res.similar.length > 0) {
          setApiSimilar(res.similar);
          onRegisterMedia?.(res.similar);
        }
      })
      .catch(() => {
        // Keep base media item
      })
      .finally(() => {
        if (active) setIsLoadingDetails(false);
      });

    fetchOnlinePlaybackSources(media)
      .then(() => {
        if (active) setOnlineSourceTick((t) => t + 1);
      })
      .catch(() => {
        // Ignore optional server-side discovery error
      });

    return () => {
      active = false;
    };
  }, [media, onRegisterMedia]);

  // Keep status/rating/notes synced when updated externally (e.g., via episode auto-status)
  useEffect(() => {
    setCurrentStatus(watchlistStatus);
  }, [watchlistStatus]);

  useEffect(() => {
    setCurrentRating(personalRating || 0);
  }, [personalRating]);

  useEffect(() => {
    const trimmed = (personalNotes || '').slice(0, MAX_JOURNAL_NOTE_LENGTH);
    setNotes(trimmed);
    setSavedNoteSnapshot(trimmed);
  }, [personalNotes]);

  const activeMedia = enrichedMedia || media;

  const onlinePlayback = useMemo(
    () => (activeMedia ? lookupOnlinePlaybackSources(activeMedia) : null),
    [activeMedia, onlineSourceTick]
  );

  // Compute seasons list for TV shows from verified metadata (never fabricate 8-episode seasons)
  const seasonsList: SeasonSummary[] = useMemo(() => {
    if (!activeMedia || activeMedia.type !== 'tv') return [];
    if (activeMedia.seasonsList && activeMedia.seasonsList.length > 0) {
      return activeMedia.seasonsList;
    }
    const count = Math.max(1, activeMedia.seasons || 1);
    return Array.from({ length: count }, (_, idx) => ({
      seasonNumber: idx + 1,
      name: `Season ${idx + 1}`,
      episodeCount: 0,
    }));
  }, [activeMedia]);

  const totalKnownEpisodes = useMemo(() => {
    if (!activeMedia || activeMedia.type !== 'tv') return 0;
    if (activeMedia.totalEpisodes && activeMedia.totalEpisodes > 0) {
      return activeMedia.totalEpisodes;
    }
    const fromSeasons = seasonsList.reduce((acc, s) => acc + (s.episodeCount || 0), 0);
    if (fromSeasons > 0) return fromSeasons;
    return seasonEpisodes.length;
  }, [activeMedia, seasonsList, seasonEpisodes.length]);

  // Load real episodes when TV show, selectedSeason, or retry tick changes
  useEffect(() => {
    if (!activeMedia || activeMedia.type !== 'tv') {
      setSeasonEpisodes([]);
      setEpisodeError(null);
      return;
    }
    const controller = new AbortController();
    setIsLoadingEpisodes(true);
    setEpisodeError(null);
    fetchTvSeasonEpisodes(activeMedia.id, selectedSeason, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setSeasonEpisodes(Array.isArray(res.episodes) ? res.episodes : []);
          setEpisodeError(null);
        }
      })
      .catch((err: any) => {
        if (!controller.signal.aborted) {
          setSeasonEpisodes([]);
          setEpisodeError(
            err?.message ||
              `Unable to retrieve verified episode metadata for Season ${selectedSeason}.`
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingEpisodes(false);
        }
      });

    return () => controller.abort();
  }, [activeMedia?.id, activeMedia?.type, selectedSeason, episodeRetryTick]);

  // Handle ESC key to close when modal is open
  useEffect(() => {
    if (!media) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [media, onClose]);

  if (!activeMedia) return null;

  const mediaWatchedEpisodes = watchedEpisodes.filter(
    (ep) => ep.mediaId === activeMedia.id
  );
  const watchedSet = new Set(
    mediaWatchedEpisodes.map((ep) => `${ep.seasonNumber}:${ep.episodeNumber}`)
  );
  const totalWatchedCount = mediaWatchedEpisodes.length;
  const effectiveTotalEpisodes = Math.max(totalKnownEpisodes, totalWatchedCount);
  const overallProgressPct =
    effectiveTotalEpisodes > 0
      ? Math.min(100, Math.round((totalWatchedCount / effectiveTotalEpisodes) * 100))
      : 0;

  const currentSeasonWatchedCount = mediaWatchedEpisodes.filter(
    (ep) => ep.seasonNumber === selectedSeason
  ).length;
  const selectedSeasonKnownCount =
    seasonsList.find((s) => s.seasonNumber === selectedSeason)?.episodeCount || 0;
  const currentSeasonEpisodeNumbers =
    seasonEpisodes.length > 0
      ? seasonEpisodes.map((ep) => ep.episodeNumber)
      : selectedSeasonKnownCount > 0
      ? Array.from({ length: selectedSeasonKnownCount }, (_, i) => i + 1)
      : [];
  const isEntireSeasonWatched =
    currentSeasonEpisodeNumbers.length > 0 &&
    currentSeasonEpisodeNumbers.every((epNum) =>
      watchedSet.has(`${selectedSeason}:${epNum}`)
    );

  // Find similar titles from API or shared genres/moods
  const similarItems =
    apiSimilar.length > 0
      ? apiSimilar
      : allMedia
          .filter(
            (item) =>
              item.id !== activeMedia.id &&
              (item.genres.some((g) => activeMedia.genres.includes(g)) ||
                item.moods.some((m) => activeMedia.moods.includes(m)))
          )
          .slice(0, 4);

  const handleStatusChange = (status: WatchStatus) => {
    if (!isAuthenticated) {
      onRequireAuth?.('Sign in to update your Checklist status');
      return;
    }
    setCurrentStatus(status);
    onUpdateWatchlistDetails(
      activeMedia.id,
      status,
      currentRating,
      notes,
      activeMedia,
      status === 'completed' ? watchedDate : undefined
    );
  };

  const handleRatingClick = (starValue: number) => {
    if (!isAuthenticated) {
      onRequireAuth?.('Sign in to save your Rating & Journal');
      return;
    }
    const newRating = currentRating === starValue ? 0 : starValue;
    setCurrentRating(newRating);
    onSetJournalRating?.(activeMedia, newRating);
    onUpdateWatchlistDetails(
      activeMedia.id,
      currentStatus,
      newRating,
      notes,
      activeMedia,
      currentStatus === 'completed' ? watchedDate : undefined
    );
    if (newRating > 0) {
      toast.success(`Rated ${newRating}/10`);
    } else {
      toast.info('Rating cleared');
    }
  };

  const handleClearRating = () => {
    if (!isAuthenticated) {
      onRequireAuth?.('Sign in to save your Rating & Journal');
      return;
    }
    if (currentRating === 0) return;
    setCurrentRating(0);
    onSetJournalRating?.(activeMedia, 0);
    onUpdateWatchlistDetails(
      activeMedia.id,
      currentStatus,
      0,
      notes,
      activeMedia,
      currentStatus === 'completed' ? watchedDate : undefined
    );
    toast.info('Rating cleared');
  };

  const handleWatchedDateChange = (newDate: string) => {
    if (!isAuthenticated) {
      onRequireAuth?.('Sign in to update your Checklist status');
      return;
    }
    setWatchedDate(newDate);
    if (currentStatus === 'completed') {
      onUpdateWatchlistDetails(
        activeMedia.id,
        'completed',
        currentRating,
        notes,
        activeMedia,
        newDate
      );
    }
  };

  const handleSaveNotes = () => {
    if (!isAuthenticated) {
      onRequireAuth?.('Sign in to save your Rating & Journal');
      return;
    }
    const cleaned = notes.trim().slice(0, MAX_JOURNAL_NOTE_LENGTH);
    setNotes(cleaned);
    setSavedNoteSnapshot(cleaned);
    setIsEditingNotes(false);
    onSaveJournalNote?.(activeMedia, cleaned);
    onUpdateWatchlistDetails(
      activeMedia.id,
      currentStatus,
      currentRating,
      cleaned,
      activeMedia,
      currentStatus === 'completed' ? watchedDate : undefined
    );
    if (cleaned) {
      toast.success('Journal note saved');
    } else {
      toast.info('Journal note removed');
    }
  };

  const handleDeleteNote = () => {
    if (!isAuthenticated) {
      onRequireAuth?.('Sign in to save your Rating & Journal');
      return;
    }
    setNotes('');
    setSavedNoteSnapshot('');
    setIsEditingNotes(false);
    onSaveJournalNote?.(activeMedia, '');
    onUpdateWatchlistDetails(
      activeMedia.id,
      currentStatus,
      currentRating,
      '',
      activeMedia,
      currentStatus === 'completed' ? watchedDate : undefined
    );
    toast.info('Journal note removed');
  };

  const copyShareUrlFallback = (text: string): boolean => {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      textarea.style.pointerEvents = 'none';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      textarea.remove();
      return ok;
    } catch {
      return false;
    }
  };

  const handleShare = async () => {
    const shareUrl = buildShareableTitleUrl(activeMedia);
    const isTouchOrMobile =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 1024);

    if (isTouchOrMobile && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: activeMedia.title,
          text: activeMedia.year
            ? `Check out ${activeMedia.title} (${activeMedia.year}) on CineMax`
            : `Check out ${activeMedia.title} on CineMax`,
          url: shareUrl,
        });
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          return;
        }
        // Fall through to clipboard copy if native share failed
      }
    }

    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        copied = true;
      } catch {
        copied = copyShareUrlFallback(shareUrl);
      }
    } else {
      copied = copyShareUrlFallback(shareUrl);
    }

    if (copied) {
      toast.success('Share link copied!');
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      toast.error('Could not copy share link');
    }
  };

  const seasonCountLabel = `${seasonsList.length || activeMedia.seasons || 1} ${
    (seasonsList.length || activeMedia.seasons || 1) === 1 ? 'Season' : 'Seasons'
  }${effectiveTotalEpisodes > 0 ? ` · ${effectiveTotalEpisodes} Episodes` : ''}`;
  const runtimeOrSeasons =
    activeMedia.type === 'movie'
      ? activeMedia.runtime || '2h 10m'
      : seasonCountLabel;

  return (
    <motion.div
      variants={prefersReducedMotion ? reducedMotionVariants : modalBackdropVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="fixed inset-0 z-[60] overflow-y-auto bg-black/60 lg:bg-black/55 lg:backdrop-blur-[3px] flex items-end sm:items-center justify-center p-0 sm:p-4 md:p-6 overscroll-y-contain"
    >
      {/* Background click dismiss */}
      <div className="fixed inset-0" onClick={onClose} />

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
        className="relative z-10 w-full max-w-[920px] h-[94dvh] sm:h-auto sm:max-h-[88dvh] rounded-t-[26px] rounded-b-none sm:rounded-[28px] overflow-hidden bg-white dark:bg-[#14161e] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.45)] dark:shadow-[0_36px_96px_-20px_rgba(0,0,0,0.85)] ring-1 ring-black/8 dark:ring-white/10 sm:my-auto flex flex-col"
      >
        {/* Pinned Floating Top-Right Controls (Share & Close) */}
        <div className="absolute top-[calc(var(--cm-safe-top,env(safe-area-inset-top,0px))+0.75rem)] sm:top-4 right-3.5 sm:right-4 z-30 flex items-center gap-2">
          {copiedLink && (
            <div className="px-3 py-1.5 bg-[#DC2626] text-white text-xs font-semibold rounded-full shadow-lg">
              Link copied!
            </div>
          )}
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share title"
            title="Copy link"
            className="size-9 sm:size-10 rounded-full bg-black/45 backdrop-blur-md text-white border border-white/15 hover:bg-black/65 transition-colors flex items-center justify-center cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="size-9 sm:size-10 rounded-full bg-black/45 backdrop-blur-md text-white border border-white/15 hover:bg-black/65 transition-colors flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Single Unified Smooth Scroll Container (Hidden Scrollbar on Mobile, Thin on Desktop) */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain bg-white dark:bg-[#14161e] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:[scrollbar-width:thin] sm:[scrollbar-color:rgba(17,24,39,0.2)_transparent] dark:sm:[scrollbar-color:rgba(255,255,255,0.2)_transparent] sm:[&::-webkit-scrollbar]:block sm:[&::-webkit-scrollbar]:w-1.5 sm:[&::-webkit-scrollbar-track]:bg-transparent sm:[&::-webkit-scrollbar-thumb]:rounded-full sm:[&::-webkit-scrollbar-thumb]:bg-black/15 dark:sm:[&::-webkit-scrollbar-thumb]:bg-white/20 sm:hover:[&::-webkit-scrollbar-thumb]:bg-black/25 dark:sm:hover:[&::-webkit-scrollbar-thumb]:bg-white/30">
          {/* Cohesive Cinematic Hero Stage — fades seamlessly into #ffffff (Light) or #14161e (Dark) */}
          <div className="relative bg-white dark:bg-[#14161e]">
            {/* Full-Bleed Backdrop Layer (contained independently so poster never clips) */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              <MediaPoster
                media={activeMedia}
                aspect="backdrop"
                className="w-full h-full object-cover object-center"
              />
              {/* Layer A: Readability scrims concentrated behind top, left & upper-middle content */}
              <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(14,15,19,0.85)_0%,rgba(14,15,19,0.72)_45%,rgba(14,15,19,0.62)_72%,rgba(14,15,19,0.28)_88%,rgba(14,15,19,0)_100%)]" />
              <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(14,15,19,0.88)_0%,rgba(14,15,19,0.55)_46%,rgba(14,15,19,0.16)_78%,rgba(14,15,19,0)_100%)]" />
              {/* Layer B: Smooth eased multi-stop bottom melt driven by --cm-modal-fade-rgb */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 sm:h-36 cm-detail-hero-fade" />
            </div>

            {/* Hero Foreground: Side-by-side compact on mobile; exact framed poster + title + actions on desktop */}
            <div className="relative z-10 px-4 pt-[calc(var(--cm-safe-top,env(safe-area-inset-top,0px))+3.25rem)] pb-5 sm:px-8 sm:pt-14 sm:pb-6 grid grid-cols-[100px_minmax(0,1fr)] gap-x-3.5 sm:grid-cols-[172px_minmax(0,1fr)] md:grid-cols-[188px_minmax(0,1fr)] sm:grid-rows-[1fr_auto] sm:gap-x-7 items-end">
              {/* Left: Premium Unclipped Framed Poster Showcase */}
              <div className="relative z-20 row-start-1 col-start-1 sm:row-span-2 self-end w-[100px] sm:w-[172px] md:w-[188px] aspect-[2/3] shrink-0 translate-y-0 sm:translate-y-6 rounded-xl sm:rounded-2xl overflow-hidden shadow-[0_20px_48px_-12px_rgba(0,0,0,0.45)] ring-1 ring-white/25 bg-neutral-900 after:pointer-events-none after:absolute after:inset-0 after:rounded-xl sm:after:rounded-2xl after:ring-1 after:ring-inset after:ring-white/15">
                <MediaPoster
                  media={activeMedia}
                  aspect="poster"
                  className="w-full h-full rounded-none border-0"
                />
              </div>

              {/* Right Top: Eyebrow, Title & Rating/Format Strip */}
              <div className="row-start-1 col-start-2 min-w-0 w-full flex flex-col items-start text-left sm:self-end">
                {/* Eyebrow Row */}
                <div className="flex flex-wrap items-center justify-start gap-x-1.5 gap-y-1 sm:gap-2 mb-1.5 sm:mb-2.5 text-[11px] sm:text-xs">
                  <span className="bg-[#DC2626]/20 text-[#ff6b6b] border border-[#DC2626]/35 rounded-full px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase whitespace-nowrap">
                    {activeMedia.type === 'movie' ? 'Feature Film' : 'Television Series'}
                  </span>
                  <span className="text-[11px] sm:text-xs font-medium text-white/75 tabular-nums">
                    {activeMedia.year}
                  </span>
                  {activeMedia.contentRating && (
                    <>
                      <span aria-hidden="true" className="text-white/35">·</span>
                      <span className="text-[10px] sm:text-[11px] font-medium text-white/80 px-1.5 sm:px-2 py-0.5 rounded-md bg-white/10 border border-white/15">
                        {activeMedia.contentRating}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true" className="text-white/35">·</span>
                  <span className="text-[11px] sm:text-xs font-medium text-white/75">
                    {runtimeOrSeasons}
                  </span>
                </div>

                {/* Title */}
                <h2 className="font-['Outfit'] text-[22px] leading-[1.15] sm:text-3xl md:text-[34px] font-bold tracking-tight text-white sm:leading-[1.12] line-clamp-3">
                  {activeMedia.title}
                </h2>

                {/* Rating & Format Badges Strip */}
                <div className="mt-1.5 sm:mt-3 flex flex-wrap items-center justify-start gap-1.5 sm:gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 sm:gap-1.5 text-white">
                    <Star className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-[#DC2626] text-[#DC2626] shrink-0" />
                    <span className="font-bold text-xs sm:text-sm tabular-nums">
                      {activeMedia.rating.toFixed(1)}
                    </span>
                    <span className="text-[11px] sm:text-xs text-white/60 sm:text-white/55 font-normal">
                      / 10 ({activeMedia.voteCount}
                      <span className="hidden sm:inline"> reviews</span>)
                    </span>
                  </span>
                  <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-white/10 border border-white/12 text-[10px] font-mono font-medium text-white/80 tracking-wide">
                    4K UHD
                  </span>
                  <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-white/10 border border-white/12 text-[10px] font-mono font-medium text-white/80 tracking-wide">
                    Dolby Atmos
                  </span>
                </div>
              </div>

              {/* Action Bar & Playback Note (full-width 2-row bar on mobile; right column below title on desktop) */}
              <div className="row-start-2 col-span-2 sm:col-span-1 sm:col-start-2 min-w-0 w-full mt-4 sm:mt-5 sm:pb-24">
                <div className="w-full flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-start sm:gap-2.5">
                  {onlinePlayback?.available && onPlayOnline && (
                    <button
                      type="button"
                      onClick={() => {
                        if (activeMedia.type === 'tv') {
                          const seasonEp =
                            onlinePlayback.sources.find(
                              (s) => s.seasonNumber === selectedSeason
                            ) || onlinePlayback.defaultSource;
                          onPlayOnline(
                            activeMedia,
                            seasonEp?.seasonNumber,
                            seasonEp?.episodeNumber
                          );
                        } else {
                          onPlayOnline(activeMedia);
                        }
                      }}
                      className="sm:order-1 w-full sm:w-auto h-11 px-5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/35 backdrop-blur-md font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <MonitorPlay className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        {activeMedia.type === 'tv'
                          ? `Play Online (${onlinePlayback.sources.length} ${
                              onlinePlayback.sources.length === 1 ? 'Ep' : 'Eps'
                            })`
                          : 'Play Online'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onPlayTrailer(activeMedia)}
                    className="sm:order-2 w-full sm:w-auto h-11 px-5 rounded-xl bg-[#DC2626] hover:bg-[#b91c1c] text-white font-semibold text-sm shadow-[0_10px_25px_-8px_rgba(220,38,38,0.65)] flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-white shrink-0" />
                    <span>Play Teaser Preview</span>
                  </button>

                  {/* Mobile Row 2: All secondary actions in ONE aligned row (unwrapped via sm:contents on desktop) */}
                  <div
                    className={`grid gap-2 w-full sm:contents ${
                      onOpenEstimator && onToggleFavourite
                        ? 'grid-cols-[1fr_1fr_auto]'
                        : onOpenEstimator
                        ? 'grid-cols-2'
                        : onToggleFavourite
                        ? 'grid-cols-[1fr_auto]'
                        : 'grid-cols-1'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleWatchlist(activeMedia.id, activeMedia)}
                      className={`sm:order-3 min-w-0 h-10 sm:h-11 px-3 sm:px-4 rounded-xl backdrop-blur-md text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 sm:gap-2 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap border ${
                        isInWatchlist
                          ? 'bg-[#DC2626]/20 hover:bg-[#DC2626]/30 text-white border-[#DC2626]/50'
                          : 'bg-white/12 hover:bg-white/20 text-white border-white/15'
                      }`}
                    >
                      {isInWatchlist ? (
                        <>
                          <Check
                            key="in"
                            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5] text-[#ff6b6b] shrink-0 ${
                              prefersReducedMotion ? '' : 'cm-tactile-pop'
                            }`}
                          />
                          <span className="truncate">In Checklist</span>
                        </>
                      ) : (
                        <>
                          <Bookmark key="out" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                          <span className="truncate">Add to Checklist</span>
                        </>
                      )}
                    </button>

                    {onOpenEstimator && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenEstimator(
                            activeMedia,
                            activeMedia.type === 'tv' ? selectedSeason : undefined
                          )
                        }
                        className="sm:order-5 min-w-0 h-10 sm:h-11 px-3 sm:px-4 rounded-xl bg-white/8 hover:bg-white/16 text-white/90 border border-white/12 backdrop-blur-md text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 sm:gap-2 transition-[background-color,border-color,transform] duration-150 ease-out active:scale-[0.97] cursor-pointer whitespace-nowrap"
                      >
                        <HardDrive className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#ff6b6b] shrink-0" />
                        <span className="truncate sm:hidden">Size Tool</span>
                        <span className="hidden sm:inline">Estimate Quality &amp; File Size</span>
                      </button>
                    )}

                    {onToggleFavourite && (
                      <button
                        type="button"
                        onClick={() => onToggleFavourite(activeMedia.id, activeMedia)}
                        aria-label={isFavourite ? 'Remove from favourites' : 'Add to favourites'}
                        title={isFavourite ? 'In Favourites' : 'Mark as Favourite'}
                        className={`sm:order-4 size-10 sm:size-11 rounded-xl backdrop-blur-md border transition-[background-color,border-color,color,transform] duration-150 ease-out flex items-center justify-center shrink-0 active:scale-[0.96] cursor-pointer ${
                          isFavourite
                            ? 'bg-[#DC2626]/25 border-[#DC2626]/50 text-[#ff6b6b] hover:bg-[#DC2626]/35'
                            : 'bg-white/12 hover:bg-white/20 border-white/15 text-white'
                        }`}
                      >
                        <Heart
                          key={isFavourite ? 'fav-on' : 'fav-off'}
                          className={`w-4 h-4 ${
                            isFavourite
                              ? `fill-[#DC2626] text-[#DC2626] ${prefersReducedMotion ? '' : 'cm-tactile-pop'}`
                              : ''
                          }`}
                        />
                      </button>
                    )}
                  </div>
                </div>

                {/* Subtle Playback Availability Note */}
                {!onlinePlayback?.available && (
                  <div className="mt-2.5 sm:mt-3 flex flex-wrap items-center justify-start gap-x-1.5 sm:gap-x-2 gap-y-0.5 sm:gap-y-1 text-[11px] leading-snug text-white/60 sm:text-xs sm:text-white/75 text-left">
                    <span>No authorized online playback source available.</span>
                    {onlinePlayback?.officialChannelGuide && (
                      <a
                        href={onlinePlayback.officialChannelGuide.searchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#ff8787] hover:text-white underline underline-offset-2 transition-colors"
                        title={onlinePlayback.officialChannelGuide.note}
                      >
                        <span>
                          {/\bon\s+youtube\b/i.test(
                            onlinePlayback.officialChannelGuide.channelName.trim()
                          )
                            ? `Check ${onlinePlayback.officialChannelGuide.channelName.trim()}`
                            : `Check ${onlinePlayback.officialChannelGuide.channelName.trim()} on YouTube`}
                        </span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Breathable Editorial Body */}
          <div className="relative z-0 overflow-x-hidden bg-white dark:bg-[#14161e] px-4 pt-2 sm:px-8 sm:pt-4 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] sm:pb-8 text-[#18181B] dark:text-[#f4f4f5] space-y-4 sm:space-y-6">
            {/* Tagline Pull-Quote */}
            {activeMedia.tagline && (
              <p className="border-l-2 border-[#DC2626] pl-3 sm:pl-3.5 text-[14px] sm:text-[15px] italic text-neutral-600 dark:text-[#a1a1aa] leading-relaxed">
                "{activeMedia.tagline}"
              </p>
            )}

            {/* 2-Column Editorial Grid */}
            <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.55fr)_minmax(240px,1fr)] gap-4 sm:gap-7">
              {/* Left Column: Overview, Cast Cards, Mood Pills & Personal Tracker */}
              <div className="space-y-4 sm:space-y-6 min-w-0">
                {/* Overview */}
                <section className="space-y-2">
                  <h4 className="text-[11px] font-semibold tracking-[0.12em] text-neutral-400 dark:text-[#71717a] uppercase">
                    Overview
                  </h4>
                  <p className="text-[15px] leading-relaxed text-neutral-700 dark:text-[#d4d4d8]">
                    {activeMedia.synopsis}
                  </p>
                </section>

                {/* Starring / Cast Grid */}
                {activeMedia.cast.length > 0 ? (
                  <section className="space-y-2.5">
                    <h4 className="text-[11px] font-semibold tracking-[0.12em] text-neutral-400 dark:text-[#71717a] uppercase">
                      Starring
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {activeMedia.cast.map((actor, idx) => (
                        <div
                          key={`${actor.name}-${idx}`}
                          className="rounded-xl bg-neutral-50 dark:bg-[#1c1f2a] border border-black/5 dark:border-white/[0.08] px-3 py-2 min-w-0"
                        >
                          <div className="text-sm font-semibold text-neutral-900 dark:text-[#f4f4f5] truncate">
                            {actor.name}
                          </div>
                          {actor.role && (
                            <div className="text-xs text-neutral-500 dark:text-[#a1a1aa] truncate mt-0.5">
                              {actor.role}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                ) : isLoadingDetails ? (
                  <section className="space-y-2.5">
                    <h4 className="text-[11px] font-semibold tracking-[0.12em] text-neutral-400 dark:text-[#71717a] uppercase">
                      Starring
                    </h4>
                    <DetailCastSkeleton count={4} />
                  </section>
                ) : null}

                {/* Mood / Vibes Pills */}
                {activeMedia.moods.length > 0 && (
                  <section className="space-y-2.5">
                    <h4 className="text-[11px] font-semibold tracking-[0.12em] text-neutral-400 dark:text-[#71717a] uppercase">
                      Mood &amp; Vibes
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {activeMedia.moods.map((m) => (
                        <span
                          key={m}
                          className="rounded-full bg-red-50 dark:bg-[#DC2626]/15 text-[#DC2626] dark:text-[#ff8787] border border-red-100 dark:border-[#DC2626]/30 px-3 py-1 text-xs font-medium capitalize"
                        >
                          {m.replace(/-/g, ' ')}
                        </span>
                      ))}
                    </div>
                  </section>
                )}

                {/* Personal Checklist Status, Rating & Journal */}
                <section className="p-4 rounded-2xl bg-neutral-50/90 dark:bg-[#1c1f2a]/90 border border-black/[0.06] dark:border-white/[0.08] space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs uppercase tracking-wider text-neutral-700 dark:text-[#e4e4e7] font-semibold flex items-center gap-1.5">
                      <Edit3 className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                      <span>Checklist Status, Rating &amp; Log</span>
                    </h4>
                    {isInWatchlist ? (
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-[#DC2626] dark:text-[#ff8787] font-medium">
                          {WATCH_STATUS_LABELS[currentStatus]}
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleWatchlist(activeMedia.id, activeMedia)}
                          className="text-[11px] text-neutral-500 dark:text-[#a1a1aa] hover:text-[#B91C1C] dark:hover:text-[#ff8787] flex items-center gap-1 transition-colors cursor-pointer"
                          title="Remove from Checklist"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Remove</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-neutral-500 dark:text-[#a1a1aa]">
                        Select any status to add
                      </span>
                    )}
                  </div>

                  {/* 5-Stage Status Selector */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 bg-white dark:bg-[#12141b] border border-black/[0.06] dark:border-white/[0.08] rounded-xl">
                    {WATCH_STATUS_ORDER.map((st, idx) => {
                      const isActive = isInWatchlist && currentStatus === st;
                      let activeStyle = 'bg-neutral-200 dark:bg-white/15 text-neutral-900 dark:text-white font-semibold';
                      if (st === 'completed') {
                        activeStyle =
                          'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-400/35 font-semibold';
                      } else if (st === 'watching') {
                        activeStyle =
                          'bg-sky-50 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-400/35 font-semibold';
                      } else if (st === 'on_hold') {
                        activeStyle =
                          'bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-400/35 font-semibold';
                      } else if (st === 'dropped') {
                        activeStyle =
                          'bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-400/35 font-semibold';
                      } else if (st === 'plan_to_watch') {
                        activeStyle =
                          'bg-[#DC2626] text-white font-semibold shadow-xs';
                      }

                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleStatusChange(st)}
                          className={`min-h-[36px] sm:min-h-[32px] py-1.5 px-2 text-xs font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                            idx === 0 ? 'col-span-2 sm:col-span-1' : ''
                          } ${
                            isActive
                              ? activeStyle
                              : 'text-neutral-600 dark:text-[#a1a1aa] hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/[0.06]'
                          }`}
                        >
                          {WATCH_STATUS_LABELS[st]}
                        </button>
                      );
                    })}
                  </div>

                  {/* Watched Date Selector (when Completed) */}
                  {isInWatchlist && currentStatus === 'completed' && (
                    <div className="flex items-center justify-between pt-0.5 text-xs">
                      <span className="text-neutral-600 dark:text-[#a1a1aa] flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#DC2626]" />
                        <span>Date Watched:</span>
                      </span>
                      <input
                        type="date"
                        value={watchedDate}
                        max={new Date().toISOString().split('T')[0]}
                        onChange={(e) => handleWatchedDateChange(e.target.value)}
                        className="bg-white dark:bg-[#12141b] border border-black/10 dark:border-white/12 rounded-lg px-2.5 py-1.5 text-xs font-mono text-neutral-900 dark:text-[#f4f4f5] focus:outline-none focus:border-[#DC2626] tabular-nums"
                      />
                    </div>
                  )}

                  {/* My Rating & Private Journal */}
                  <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.08] space-y-3">
                    {/* Header + Live Score Label */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600 dark:text-[#d4d4d8] flex items-center gap-1.5">
                        <Star
                          className={`w-3.5 h-3.5 ${
                            currentRating > 0
                              ? 'fill-[#DC2626] text-[#DC2626]'
                              : 'text-[#DC2626]'
                          }`}
                        />
                        <span>
                          {currentRating > 0
                            ? `Your Score: ${currentRating}/10`
                            : 'My Rating & Journal'}
                        </span>
                      </span>
                      {currentRating > 0 && (
                        <button
                          type="button"
                          onClick={handleClearRating}
                          className="text-[11px] font-medium text-neutral-500 dark:text-[#a1a1aa] hover:text-[#DC2626] dark:hover:text-[#ff8787] transition-colors cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    {/* Interactive 1–10 Score Pill Strip */}
                    <div
                      role="group"
                      aria-label="Personal rating from 1 to 10"
                      className="grid grid-cols-5 sm:grid-cols-10 gap-1.5"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => {
                        const isSelected = currentRating === score;
                        const isFilled = currentRating > 0 && score <= currentRating;
                        return (
                          <button
                            key={score}
                            type="button"
                            onClick={() => handleRatingClick(score)}
                            aria-pressed={isSelected}
                            aria-label={`Rate ${score} out of 10`}
                            className={`min-h-[34px] rounded-xl text-xs font-mono font-semibold tabular-nums transition-[transform,background-color,color,border-color] active:scale-95 cursor-pointer border ${
                              isSelected
                                ? 'bg-[#DC2626] border-[#DC2626] text-white shadow-sm shadow-[#DC2626]/25'
                                : isFilled
                                ? 'bg-[#DC2626]/12 dark:bg-[#DC2626]/20 border-[#DC2626]/25 dark:border-[#DC2626]/35 text-[#B91C1C] dark:text-[#fca5a5]'
                                : 'bg-white dark:bg-[#12141b] border-black/[0.08] dark:border-white/[0.1] text-neutral-600 dark:text-[#a1a1aa] hover:border-[#DC2626]/40 hover:text-[#111827] dark:hover:text-white'
                            }`}
                          >
                            {score}
                          </button>
                        );
                      })}
                    </div>

                    {/* Private Journal Note */}
                    <div className="space-y-2 pt-0.5">
                      <textarea
                        value={notes}
                        rows={3}
                        maxLength={MAX_JOURNAL_NOTE_LENGTH}
                        onFocus={() => setIsEditingNotes(true)}
                        onChange={(e) => {
                          setNotes(e.target.value.slice(0, MAX_JOURNAL_NOTE_LENGTH));
                          if (!isEditingNotes) setIsEditingNotes(true);
                        }}
                        placeholder="Jot down a quick thought, favorite scene, or who recommended it..."
                        aria-label="Private journal note"
                        className="w-full p-2.5 text-xs leading-relaxed bg-white dark:bg-[#12141b] border border-black/10 dark:border-white/12 rounded-xl text-neutral-900 dark:text-[#f4f4f5] placeholder:text-neutral-400 dark:placeholder:text-[#71717a] focus:outline-none focus:border-[#DC2626] resize-none"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-[#71717a]">
                          {notes.length}/{MAX_JOURNAL_NOTE_LENGTH}
                        </span>
                        <div className="flex items-center gap-2">
                          {(savedNoteSnapshot.trim() || notes.trim()) && (
                            <button
                              type="button"
                              onClick={handleDeleteNote}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-neutral-500 dark:text-[#a1a1aa] hover:text-[#B91C1C] dark:hover:text-[#ff8787] hover:bg-red-500/8 transition-colors cursor-pointer"
                            >
                              Delete
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={handleSaveNotes}
                            disabled={notes.trim() === savedNoteSnapshot.trim() && !isEditingNotes}
                            className="cm-glass-control px-3.5 py-1.5 text-xs font-semibold bg-[#DC2626] hover:bg-[#b91c1c] disabled:opacity-45 text-white rounded-lg cursor-pointer transition-colors"
                          >
                            Save Note
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              </div>

              {/* Right Column: Structured Spec Card & India OTT Availability */}
              <aside className="space-y-4 h-fit">
                <div className="rounded-2xl bg-neutral-50/90 dark:bg-[#1c1f2a]/90 border border-black/[0.06] dark:border-white/[0.08] p-4 sm:p-5 space-y-3.5">
                  <h4 className="text-[11px] font-semibold tracking-[0.12em] text-neutral-400 dark:text-[#71717a] uppercase">
                    Details
                  </h4>

                  <div className="space-y-3 text-sm">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] font-medium text-neutral-500 dark:text-[#a1a1aa] uppercase tracking-wider">
                        Directed By
                      </span>
                      <span className="text-sm font-semibold text-neutral-900 dark:text-[#f4f4f5]">
                        {activeMedia.director}
                      </span>
                    </div>

                    {activeMedia.genres.length > 0 && (
                      <div className="flex flex-col gap-1.5 pt-2 border-t border-black/[0.05] dark:border-white/[0.07]">
                        <span className="text-[11px] font-medium text-neutral-500 dark:text-[#a1a1aa] uppercase tracking-wider">
                          Genres
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {activeMedia.genres.map((genre) => (
                            <span
                              key={genre}
                              className="px-2.5 py-0.5 rounded-full bg-white dark:bg-[#12141b] border border-black/[0.08] dark:border-white/10 text-xs font-medium text-neutral-700 dark:text-[#d4d4d8]"
                            >
                              {genre}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-black/[0.05] dark:border-white/[0.07]">
                      <div>
                        <span className="block text-[11px] font-medium text-neutral-500 dark:text-[#a1a1aa] uppercase tracking-wider">
                          Release Year
                        </span>
                        <span className="text-sm font-semibold text-neutral-900 dark:text-[#f4f4f5] tabular-nums">
                          {activeMedia.year > 0 ? activeMedia.year : 'TBA'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] font-medium text-neutral-500 dark:text-[#a1a1aa] uppercase tracking-wider">
                          {activeMedia.type === 'movie' ? 'Runtime' : 'Seasons'}
                        </span>
                        <span className="text-sm font-semibold text-neutral-900 dark:text-[#f4f4f5]">
                          {activeMedia.type === 'movie'
                            ? activeMedia.runtime || '2h 10m'
                            : `${seasonsList.length || activeMedia.seasons || 1}`}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-black/[0.05] dark:border-white/[0.07]">
                      <span className="block text-[11px] font-medium text-neutral-500 dark:text-[#a1a1aa] uppercase tracking-wider">
                        Audio / Video
                      </span>
                      <span className="text-xs font-mono font-medium text-neutral-700 dark:text-[#d4d4d8]">
                        4K UHD · Dolby Atmos
                      </span>
                    </div>
                  </div>
                </div>

                {/* Streaming Platforms / Where to Watch in India (IN) */}
                <div className="rounded-2xl bg-neutral-50/90 dark:bg-[#1c1f2a]/90 border border-black/[0.06] dark:border-white/[0.08] p-4 sm:p-5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] uppercase tracking-[0.12em] text-neutral-400 dark:text-[#71717a] font-semibold">
                      Where to Watch (IN)
                    </span>
                    {activeMedia.watchProviders?.tmdbWatchUrl && (
                      <a
                        href={activeMedia.watchProviders.tmdbWatchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-[#DC2626] dark:text-[#ff8787] hover:text-[#b91c1c] dark:hover:text-white font-medium transition-colors shrink-0"
                        title="Open official TMDB / JustWatch India availability page"
                      >
                        <span>All Options</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  {isLoadingDetails && !activeMedia.watchProviders ? (
                    <div className="flex items-center gap-2 py-2 text-xs text-neutral-500 dark:text-[#a1a1aa]">
                      <Loader2 className="w-3.5 h-3.5 text-[#DC2626] animate-spin shrink-0" />
                      <span>Checking India (IN) availability...</span>
                    </div>
                  ) : activeMedia.watchProviders?.status === 'available' &&
                    activeMedia.watchProviders.offers.length > 0 ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 gap-1.5">
                        {activeMedia.watchProviders.offers.map((offer) => (
                          <a
                            key={`${offer.providerId}-${offer.category}`}
                            href={offer.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-white dark:bg-[#12141b] border border-black/[0.06] dark:border-white/[0.08] hover:border-[#DC2626]/35 dark:hover:border-[#DC2626]/50 hover:shadow-xs transition-all"
                            title={`Watch ${activeMedia.title} on ${offer.providerName} (${offer.categoryLabel}) in India`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {offer.logoUrl ? (
                                <img
                                  src={offer.logoUrl}
                                  alt={offer.providerName}
                                  className="w-7 h-7 rounded-lg object-cover shrink-0 border border-black/5 dark:border-white/10"
                                  loading="lazy"
                                  decoding="async"
                                />
                              ) : (
                                <div className="w-7 h-7 rounded-lg bg-neutral-100 dark:bg-white/10 border border-black/5 dark:border-white/10 flex items-center justify-center text-[11px] font-bold text-[#DC2626] dark:text-[#ff8787] shrink-0">
                                  {offer.providerName.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-neutral-900 dark:text-[#f4f4f5] group-hover:text-[#DC2626] dark:group-hover:text-[#ff8787] truncate transition-colors">
                                  {offer.providerName}
                                </div>
                                <div className="text-[10px] text-neutral-500 dark:text-[#a1a1aa] font-medium">
                                  {offer.categoryLabel} · India
                                </div>
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-neutral-400 dark:text-[#71717a] group-hover:text-[#DC2626] dark:group-hover:text-[#ff8787] shrink-0 transition-colors" />
                          </a>
                        ))}
                      </div>
                      <p className="text-[10px] text-neutral-500 dark:text-[#a1a1aa] leading-snug pt-0.5">
                        {activeMedia.watchProviders.attributionText}
                      </p>
                    </div>
                  ) : activeMedia.watchProviders?.status === 'none_in_region' ? (
                    <div className="p-3 rounded-xl bg-white dark:bg-[#12141b] border border-black/[0.06] dark:border-white/[0.08] space-y-1.5">
                      <p className="text-xs text-neutral-600 dark:text-[#d4d4d8]">
                        No official OTT subscription, free, rental, or purchase providers are currently listed for India (IN).
                      </p>
                      {activeMedia.watchProviders.tmdbWatchUrl && (
                        <a
                          href={activeMedia.watchProviders.tmdbWatchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-[#DC2626] dark:text-[#ff8787] hover:text-[#b91c1c] dark:hover:text-white font-medium"
                        >
                          <span>Verify regional availability on TMDB</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <p className="text-[10px] text-neutral-500 dark:text-[#a1a1aa]">
                        {activeMedia.watchProviders.attributionText}
                      </p>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-white dark:bg-[#12141b] border border-black/[0.06] dark:border-white/[0.08] space-y-1">
                      <p className="text-xs text-neutral-500 dark:text-[#a1a1aa]">
                        Verified clickable India (IN) OTT provider links require an active TMDB API connection.
                      </p>
                      <p className="text-[10px] text-neutral-400 dark:text-[#71717a]">
                        Streaming availability data powered by JustWatch via TMDB.
                      </p>
                    </div>
                  )}
                </div>
              </aside>
            </div>

            {/* TV Series Episode Progress & Checklist Section */}
            {activeMedia.type === 'tv' && (
              <div className="pt-6 border-t border-black/[0.07] dark:border-white/[0.08] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-['Outfit'] text-base font-bold text-[#18181B] dark:text-[#f4f4f5] tracking-tight flex items-center gap-2">
                      <Tv className="w-4 h-4 text-[#DC2626]" />
                      <span>Series Episode Progress &amp; Checklist</span>
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-[#a1a1aa] mt-0.5">
                      Track watched episodes by season. Watching an episode sets status to Watching; completing all episodes marks the series Completed.
                    </p>
                  </div>

                  <div className="bg-neutral-50 dark:bg-[#1c1f2a] border border-black/[0.06] dark:border-white/[0.08] flex items-center gap-3 shrink-0 px-3.5 py-2 rounded-xl">
                    <div className="text-right">
                      <div className="text-xs font-mono font-bold text-neutral-900 dark:text-[#f4f4f5] tabular-nums">
                        {totalWatchedCount} / {effectiveTotalEpisodes || '?'} Episodes Watched
                      </div>
                      <div className="text-[11px] font-mono text-[#DC2626] dark:text-[#ff8787] tabular-nums">
                        {overallProgressPct}% Series Complete
                      </div>
                    </div>
                  </div>
                </div>

                {/* Overall Series Progress Bar */}
                <div className="w-full h-2 bg-neutral-100 dark:bg-white/10 rounded-full overflow-hidden border border-black/5 dark:border-white/5">
                  <div
                    className="h-full bg-gradient-to-r from-[#DC2626] to-emerald-500 transition-all duration-300"
                    style={{ width: `${overallProgressPct}%` }}
                  />
                </div>

                {/* Season Selector Tabs + Batch Season Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
                    {seasonsList.map((s) => {
                      const sWatched = mediaWatchedEpisodes.filter(
                        (ep) => ep.seasonNumber === s.seasonNumber
                      ).length;
                      const isSelected = selectedSeason === s.seasonNumber;
                      const displayTotalForTab =
                        isSelected && seasonEpisodes.length > 0
                          ? seasonEpisodes.length
                          : s.episodeCount;
                      return (
                        <button
                          key={s.seasonNumber}
                          type="button"
                          onClick={() => setSelectedSeason(s.seasonNumber)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                            isSelected
                              ? 'bg-[#DC2626] text-white font-semibold'
                              : 'bg-neutral-100 dark:bg-[#1c1f2a] hover:bg-neutral-200/70 dark:hover:bg-[#252938] text-neutral-700 dark:text-[#d4d4d8]'
                          }`}
                        >
                          <span>Season {s.seasonNumber}</span>
                          {displayTotalForTab > 0 && (
                            <span
                              className={`font-mono text-[11px] tabular-nums ${
                                isSelected ? 'text-white/85' : 'text-neutral-500 dark:text-[#a1a1aa]'
                              }`}
                            >
                              ({sWatched}/{displayTotalForTab})
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {onToggleSeasonWatched && currentSeasonEpisodeNumbers.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onToggleSeasonWatched(
                          activeMedia,
                          selectedSeason,
                          currentSeasonEpisodeNumbers,
                          !isEntireSeasonWatched,
                          effectiveTotalEpisodes
                        )
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer border ${
                        isEntireSeasonWatched
                          ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-400/35 hover:bg-emerald-100 dark:hover:bg-emerald-500/30'
                          : 'bg-white dark:bg-[#1c1f2a] border-black/10 dark:border-white/10 text-neutral-700 dark:text-[#d4d4d8] hover:bg-neutral-50 dark:hover:bg-[#252938]'
                      }`}
                    >
                      {isEntireSeasonWatched ? (
                        <>
                          <CheckSquare className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                          <span>Season {selectedSeason} Completed (Unmark All)</span>
                        </>
                      ) : (
                        <>
                          <Square className="w-3.5 h-3.5 text-[#DC2626]" />
                          <span>
                            Mark All Season {selectedSeason} Watched ({currentSeasonWatchedCount}/
                            {currentSeasonEpisodeNumbers.length})
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Episodes Checklist Grid */}
                {isLoadingEpisodes ? (
                  <div className="py-10 text-center rounded-2xl bg-neutral-50 dark:bg-[#1c1f2a] border border-black/[0.06] dark:border-white/[0.08] space-y-2">
                    <Loader2 className="w-5 h-5 mx-auto text-[#DC2626] animate-spin" />
                    <p className="text-xs text-neutral-500 dark:text-[#a1a1aa]">
                      Loading verified Season {selectedSeason} episodes...
                    </p>
                  </div>
                ) : episodeError ? (
                  <div className="p-6 text-center rounded-2xl bg-neutral-50 dark:bg-[#1c1f2a] border border-rose-200 dark:border-rose-500/30 space-y-3">
                    <AlertCircle className="w-6 h-6 mx-auto text-rose-700 dark:text-rose-400" />
                    <div className="space-y-1 max-w-md mx-auto">
                      <p className="text-xs sm:text-sm font-semibold text-neutral-900 dark:text-[#f4f4f5]">
                        Could not load Season {selectedSeason} episode metadata
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-[#a1a1aa]">{episodeError}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEpisodeRetryTick((t) => t + 1)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-50 dark:bg-[#DC2626]/20 hover:bg-red-100 dark:hover:bg-[#DC2626]/30 text-[#DC2626] dark:text-[#ff8787] border border-red-200 dark:border-[#DC2626]/35 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry Loading Season {selectedSeason}</span>
                    </button>
                  </div>
                ) : seasonEpisodes.length === 0 ? (
                  <div className="p-6 text-center rounded-2xl bg-neutral-50 dark:bg-[#1c1f2a] border border-black/[0.06] dark:border-white/[0.08] space-y-2">
                    <p className="text-xs sm:text-sm font-medium text-neutral-700 dark:text-[#d4d4d8]">
                      No verified episodes found for Season {selectedSeason}.
                    </p>
                    <p className="text-xs text-neutral-500 dark:text-[#a1a1aa]">
                      Episode listings will appear here once published in the official catalogue.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
                    {seasonEpisodes.map((ep) => {
                      const isWatched = watchedSet.has(
                        `${selectedSeason}:${ep.episodeNumber}`
                      );
                      const verifiedEpisodeSource = getAuthorizedEpisodeSource(
                        activeMedia,
                        selectedSeason,
                        ep.episodeNumber
                      );
                      const displayEpName =
                        verifiedEpisodeSource?.episodeTitle &&
                        (!ep.name || /^Episode \d+$/i.test(ep.name))
                          ? verifiedEpisodeSource.episodeTitle
                          : ep.name;
                      const displayRuntime =
                        verifiedEpisodeSource?.durationMinutes || ep.runtime;
                      const externalEpisodeSearchUrl = buildEpisodeYoutubeSearchUrl(
                        activeMedia.title,
                        selectedSeason,
                        ep.episodeNumber,
                        displayEpName,
                        onlinePlayback?.officialChannelGuide?.channelName
                      );

                      return (
                        <div
                          key={`${selectedSeason}-${ep.episodeNumber}`}
                          role="button"
                          tabIndex={0}
                          onClick={() =>
                            onToggleEpisodeWatched?.(
                              activeMedia,
                              selectedSeason,
                              ep.episodeNumber,
                              !isWatched,
                              effectiveTotalEpisodes
                            )
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onToggleEpisodeWatched?.(
                                activeMedia,
                                selectedSeason,
                                ep.episodeNumber,
                                !isWatched,
                                effectiveTotalEpisodes
                              );
                            }
                          }}
                          className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                            isWatched
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/35 text-neutral-900 dark:text-[#f4f4f5]'
                              : 'bg-neutral-50 dark:bg-[#1c1f2a] border-black/[0.06] dark:border-white/[0.08] text-neutral-700 dark:text-[#d4d4d8] hover:border-black/15 dark:hover:border-white/20 hover:bg-neutral-100/70 dark:hover:bg-[#232736]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-colors ${
                                isWatched
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'bg-white dark:bg-[#12141b] border-neutral-300 dark:border-white/20 text-transparent'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-xs">
                                <span className="font-mono font-bold text-[#DC2626] dark:text-[#ff8787] tabular-nums shrink-0">
                                  S{String(selectedSeason).padStart(2, '0')}E
                                  {String(ep.episodeNumber).padStart(2, '0')}
                                </span>
                                <span
                                  className={`font-medium truncate ${
                                    isWatched ? 'line-through text-neutral-500 dark:text-[#a1a1aa]' : 'text-neutral-900 dark:text-[#f4f4f5]'
                                  }`}
                                >
                                  {displayEpName}
                                </span>
                              </div>
                              {(ep.airDate || displayRuntime) && (
                                <div className="flex items-center gap-2 text-[11px] text-neutral-500 dark:text-[#a1a1aa] font-mono tabular-nums mt-0.5">
                                  {ep.airDate && <span>{ep.airDate}</span>}
                                  {ep.airDate && displayRuntime && <span>·</span>}
                                  {displayRuntime && <span>{displayRuntime}m</span>}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {verifiedEpisodeSource && onPlayOnline ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onPlayOnline(
                                    activeMedia,
                                    selectedSeason,
                                    ep.episodeNumber
                                  );
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/20 hover:bg-emerald-100 dark:hover:bg-emerald-500/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-400/35 text-[11px] font-semibold transition-colors cursor-pointer"
                                title={`Play S${String(selectedSeason).padStart(
                                  2,
                                  '0'
                                )}E${String(ep.episodeNumber).padStart(
                                  2,
                                  '0'
                                )} (${verifiedEpisodeSource.channelName})`}
                              >
                                <Play className="w-3 h-3 fill-current" />
                                <span>Play</span>
                              </button>
                            ) : (
                              <a
                                href={externalEpisodeSearchUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-[#12141b] hover:bg-neutral-100 dark:hover:bg-white/10 text-neutral-600 dark:text-[#a1a1aa] hover:text-[#DC2626] dark:hover:text-[#ff8787] border border-black/[0.08] dark:border-white/10 text-[10px] font-medium transition-colors"
                                title={`Search official YouTube channels for S${String(
                                  selectedSeason
                                ).padStart(2, '0')}E${String(ep.episodeNumber).padStart(
                                  2,
                                  '0'
                                )}`}
                              >
                                <span>YT</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}

                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                                isWatched
                                  ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/25'
                                  : 'text-neutral-500 dark:text-[#a1a1aa]'
                              }`}
                            >
                              {isWatched ? 'Watched' : 'Mark'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Similar Recommendations Section */}
            {similarItems.length > 0 ? (
              <div className="pt-6 border-t border-black/[0.07] dark:border-white/[0.08]">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h3 className="font-['Outfit'] text-base font-bold text-[#18181B] dark:text-[#f4f4f5] tracking-tight">
                    You Might Also Enjoy
                  </h3>
                  <span className="text-xs text-neutral-500 dark:text-[#a1a1aa] hidden sm:inline">
                    Based on genres and mood resonance
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
                  {similarItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectSimilar(item)}
                      className="group text-left cursor-pointer rounded-2xl overflow-hidden bg-neutral-50 dark:bg-[#1c1f2a] border border-black/[0.06] dark:border-white/[0.08] hover:border-[#DC2626]/35 dark:hover:border-[#DC2626]/50 hover:shadow-md transition-all p-2"
                    >
                      <MediaPoster media={item} aspect="poster" />
                      <div className="mt-2 text-xs">
                        <div className="text-neutral-900 dark:text-[#f4f4f5] font-semibold truncate group-hover:text-[#DC2626] dark:group-hover:text-[#ff8787] transition-colors">
                          {item.title}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-[#a1a1aa] mt-0.5">
                          <span className="tabular-nums">{item.year}</span>
                          <span className="text-[#DC2626] dark:text-[#ff8787] font-mono tabular-nums">
                            ★ {item.rating.toFixed(1)}
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : isLoadingDetails ? (
              <div className="pt-6 border-t border-black/[0.07] dark:border-white/[0.08]">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h3 className="font-['Outfit'] text-base font-bold text-[#18181B] dark:text-[#f4f4f5] tracking-tight">
                    You Might Also Enjoy
                  </h3>
                </div>
                <DetailSimilarSkeleton count={4} />
              </div>
            ) : null}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

