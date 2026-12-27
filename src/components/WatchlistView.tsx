import React, { useState, useMemo } from 'react';
import {
  MediaItem,
  WatchedEpisodeEntry,
  WatchStatus,
  WatchlistEntry,
  WATCH_STATUS_LABELS,
  WATCH_STATUS_ORDER,
} from '../types';
import { MediaPoster } from './MediaPoster';
import {
  parseRuntimeMinutes,
  SUPABASE_SCHEMA_SQL,
  SUPABASE_CHECKLIST_MIGRATION_SQL,
} from '../services/supabaseClient';
import {
  Bookmark,
  Trash2,
  Heart,
  Cloud,
  LogIn,
  AlertCircle,
  RefreshCw,
  Loader2,
  Copy,
  Check,
  UploadCloud,
  Search,
  X,
  Tv,
  CheckSquare,
  Square,
  SlidersHorizontal,
} from 'lucide-react';

interface WatchlistViewProps {
  watchlist: WatchlistEntry[];
  watchedEpisodes?: WatchedEpisodeEntry[];
  allMedia: MediaItem[];
  onRemoveFromWatchlist: (mediaId: string) => void;
  onUpdateStatus: (mediaId: string, status: WatchStatus, media?: MediaItem) => void;
  onToggleFavourite?: (mediaId: string, media?: MediaItem) => void;
  onSelectMedia: (media: MediaItem) => void;
  onNavigateHome: () => void;
  onNavigateDiscover?: () => void;
  isAuthenticated?: boolean;
  isLoading?: boolean;
  error?: string | null;
  schemaMissing?: boolean;
  migrationNeeded?: boolean;
  onRetry?: () => void;
  onOpenAuthModal?: (mode?: 'signin' | 'signup') => void;
  pendingLocalCount?: number;
  onImportLocalWatchlist?: () => void;
  onOpenImportCompleted?: () => void;
}

type SortOption = 'date_added' | 'title' | 'rating' | 'personal_rating';

const WatchlistViewComponent: React.FC<WatchlistViewProps> = ({
  watchlist,
  watchedEpisodes = [],
  allMedia,
  onRemoveFromWatchlist,
  onUpdateStatus,
  onToggleFavourite,
  onSelectMedia,
  onNavigateHome,
  onNavigateDiscover,
  isAuthenticated = false,
  isLoading = false,
  error = null,
  schemaMissing = false,
  migrationNeeded = false,
  onRetry,
  onOpenAuthModal,
  pendingLocalCount = 0,
  onImportLocalWatchlist,
  onOpenImportCompleted,
}) => {
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [mediaTypeFilter, setMediaTypeFilter] = useState<'all' | 'movie' | 'tv'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('date_added');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [copiedSql, setCopiedSql] = useState(false);
  const [copiedMigrationSql, setCopiedMigrationSql] = useState(false);

  // Precompute O(1) media lookup Map so watchlist mapping doesn't run O(W * M) .find() scans
  const allMediaById = useMemo(() => {
    const map = new Map<string, MediaItem>();
    for (const item of allMedia) {
      map.set(item.id, item);
    }
    return map;
  }, [allMedia]);

  // Map watchlist entries to their media items (supporting dynamically paginated titles)
  const entriesWithMedia = useMemo(() => {
    const list: Array<{ entry: WatchlistEntry; media: MediaItem; index: number }> = [];
    for (let index = 0; index < watchlist.length; index++) {
      const entry = watchlist[index];
      const media = allMediaById.get(entry.mediaId) || entry.mediaSnapshot;
      if (media !== undefined) {
        list.push({ entry, media, index });
      }
    }
    return list;
  }, [watchlist, allMediaById]);

  // Episode count lookup map by mediaId
  const watchedEpCountByMedia = useMemo(() => {
    const map = new Map<string, number>();
    for (const ep of watchedEpisodes) {
      map.set(ep.mediaId, (map.get(ep.mediaId) || 0) + 1);
    }
    return map;
  }, [watchedEpisodes]);

  // Calculate statistics & progress summary in a single memoized pass
  const {
    totalCount,
    moviesCount,
    tvCount,
    favouritesCount,
    completedCount,
    watchingCount,
    planCount,
    onHoldCount,
    droppedCount,
    remainingCount,
    completionPct,
    totalEstimatedHours,
    ratedEntries,
    avgPersonalRating,
  } = useMemo(() => {
    let movies = 0;
    let tv = 0;
    let favourites = 0;
    let completed = 0;
    let watching = 0;
    let plan = 0;
    let onHold = 0;
    let dropped = 0;
    let totalMinutes = 0;
    let ratingSum = 0;
    const rated: Array<{ entry: WatchlistEntry; media: MediaItem; index: number }> = [];

    for (const item of entriesWithMedia) {
      const { entry, media } = item;
      if (media.type === 'movie') movies++;
      else if (media.type === 'tv') tv++;

      if (entry.isFavourite) favourites++;

      switch (entry.status) {
        case 'completed':
          completed++;
          break;
        case 'watching':
          watching++;
          break;
        case 'plan_to_watch':
          plan++;
          break;
        case 'on_hold':
          onHold++;
          break;
        case 'dropped':
          dropped++;
          break;
      }

      totalMinutes += parseRuntimeMinutes(media);

      if (entry.personalRating && entry.personalRating > 0) {
        rated.push(item);
        ratingSum += entry.personalRating;
      }
    }

    const total = entriesWithMedia.length;
    const remaining = Math.max(0, total - completed - dropped);
    const pct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;

    return {
      totalCount: total,
      moviesCount: movies,
      tvCount: tv,
      favouritesCount: favourites,
      completedCount: completed,
      watchingCount: watching,
      planCount: plan,
      onHoldCount: onHold,
      droppedCount: dropped,
      remainingCount: remaining,
      completionPct: pct,
      totalEstimatedHours: totalMinutes / 60,
      ratedEntries: rated,
      avgPersonalRating: rated.length > 0 ? (ratingSum / rated.length).toFixed(1) : null,
    };
  }, [entriesWithMedia]);

  // Filtered & sorted list
  const filteredAndSorted = useMemo(() => {
    const cleanQ = searchQuery.trim().toLowerCase();

    const matches = entriesWithMedia.filter(({ entry, media }) => {
      if (filterStatus === 'favourites') {
        if (!entry.isFavourite) return false;
      } else if (filterStatus !== 'all') {
        if (entry.status !== filterStatus) return false;
      }

      if (mediaTypeFilter !== 'all' && media.type !== mediaTypeFilter) {
        return false;
      }

      if (cleanQ) {
        const titleMatch = media.title.toLowerCase().includes(cleanQ);
        const directorMatch = (media.director || '').toLowerCase().includes(cleanQ);
        const genreMatch = media.genres.some((g) => g.toLowerCase().includes(cleanQ));
        const yearMatch = String(media.year).includes(cleanQ);
        if (!titleMatch && !directorMatch && !genreMatch && !yearMatch) {
          return false;
        }
      }

      return true;
    });

    matches.sort((a, b) => {
      if (sortBy === 'title') {
        return a.media.title.localeCompare(b.media.title);
      }
      if (sortBy === 'rating') {
        return (b.media.rating || 0) - (a.media.rating || 0);
      }
      if (sortBy === 'personal_rating') {
        return (b.entry.personalRating || 0) - (a.entry.personalRating || 0);
      }
      // Default: date_added (newest first, falling back to array order)
      const timeA = a.entry.addedAt ? new Date(a.entry.addedAt).getTime() : 0;
      const timeB = b.entry.addedAt ? new Date(b.entry.addedAt).getTime() : 0;
      if (timeB !== timeA) return timeB - timeA;
      return a.index - b.index;
    });

    return matches;
  }, [entriesWithMedia, filterStatus, mediaTypeFilter, searchQuery, sortBy]);

  const handleCopySql = () => {
    navigator.clipboard?.writeText(SUPABASE_SCHEMA_SQL);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  const handleCopyMigrationSql = () => {
    navigator.clipboard?.writeText(SUPABASE_CHECKLIST_MIGRATION_SQL);
    setCopiedMigrationSql(true);
    setTimeout(() => setCopiedMigrationSql(false), 2500);
  };

  const resetChecklistFilters = () => {
    setFilterStatus('all');
    setMediaTypeFilter('all');
    setSearchQuery('');
    setSortBy('date_added');
  };

  const getStatusBadgeClasses = (status: WatchStatus) => {
    switch (status) {
      case 'completed':
        return 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30';
      case 'watching':
        return 'bg-sky-500/15 text-sky-700 border-sky-500/30';
      case 'on_hold':
        return 'bg-[#E11D2E]/10 text-[#C81827] border-[#E11D2E]/25';
      case 'dropped':
        return 'bg-rose-500/15 text-rose-700 border-rose-500/30';
      case 'plan_to_watch':
      default:
        return 'bg-[#ECEEF2] text-[#1F2937] border-[#D1D5DB]';
    }
  };

  return (
    <div className="space-y-5 sm:space-y-7 pb-10 sm:pb-16">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
        <div>
          <h1 className="font-['Outfit'] text-xl min-[380px]:text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-tight flex items-center gap-2 sm:gap-2.5">
            <Bookmark className="w-6 h-6 sm:w-7 sm:h-7 text-[#E11D2E] stroke-[2.2] shrink-0" />
            <span>My Checklist &amp; Watchlist</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-1">
            Personal viewing checklist, watch statuses, episode progress, and cinephile ratings
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 self-start sm:self-auto w-full sm:w-auto">
          {onOpenImportCompleted && (
            <button
              type="button"
              onClick={onOpenImportCompleted}
              className="cm-glass-control min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-[#C81827] hover:text-[#991B1B] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <UploadCloud className="w-3.5 h-3.5 text-[#E11D2E]" />
              <span>Import Completed List</span>
            </button>
          )}
          {totalCount > 0 && (
            <div className="relative cm-glass-segmented flex items-center gap-1 p-1 rounded-xl text-xs overflow-hidden">
              <button
                onClick={() => setViewMode('grid')}
                className={`relative z-10 min-h-[32px] px-3 py-1.5 rounded-lg border transition-colors whitespace-nowrap ${
                  viewMode === 'grid'
                    ? 'bg-[#E11D2E]/12 text-[#C81827] border-[#E11D2E]/35 font-semibold'
                    : 'border-transparent text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                Poster Grid
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`relative z-10 min-h-[32px] px-3 py-1.5 rounded-lg border transition-colors whitespace-nowrap ${
                  viewMode === 'table'
                    ? 'bg-[#E11D2E]/12 text-[#C81827] border-[#E11D2E]/35 font-semibold'
                    : 'border-transparent text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                Checklist Table
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Signed-Out or Cloud Sync Banner */}
      {!isAuthenticated ? (
        <div className="p-4 sm:p-5 rounded-2xl bg-white/95 border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#E11D2E]">
              <Cloud className="w-4 h-4" />
              <span>Signed-Out Browser Session (Local Checklist Active)</span>
            </div>
            <p className="text-xs text-[#374151] leading-relaxed max-w-2xl">
              Your checklist, watch statuses, and TV episode progress are saved locally in this browser. Sign in to sync your library across devices with Supabase.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => onOpenAuthModal?.('signin')}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#E11D2E] to-[#E11D2E] hover:from-[#C81827] hover:to-[#B91C1C] text-white font-bold text-xs flex items-center gap-1.5 shadow-sm shadow-[#E11D2E]/15 whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In to Sync</span>
            </button>
          </div>
        </div>
      ) : (
        pendingLocalCount > 0 &&
        onImportLocalWatchlist && (
          <div className="p-4 rounded-2xl bg-[#E11D2E]/[0.08] border border-[#E11D2E]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[#B91C1C]">
              <strong className="text-[#C81827]">Local Checklist Detected:</strong> You have{' '}
              <span className="font-mono font-bold tabular-nums">{pendingLocalCount}</span> local browser{' '}
              {pendingLocalCount === 1 ? 'item' : 'items'} ready to merge into your cloud account.
            </div>
            <button
              onClick={onImportLocalWatchlist}
              className="px-3.5 py-1.5 rounded-lg bg-[#E11D2E] hover:bg-[#C81827] text-white font-bold text-xs flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Merge to Cloud</span>
            </button>
          </div>
        )
      )}

      {/* Migration Helper Banner (when watched_episodes or status constraint update is needed) */}
      {isAuthenticated && migrationNeeded && (
        <div className="p-4 rounded-2xl bg-[#E11D2E]/[0.08] border border-[#E11D2E]/25 text-xs text-[#991B1B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="font-semibold text-[#C81827]">
              Optional Database Upgrade: Enable Cloud Sync for On Hold, Dropped & TV Episodes
            </p>
            <p className="text-[#991B1B]/85">
              Your changes are preserved locally. Copy and run the non-destructive Checklist Migration SQL in your Supabase SQL Editor to sync all 5 statuses and episode progress to the cloud.
            </p>
          </div>
          <button
            onClick={handleCopyMigrationSql}
            className="px-3.5 py-2 rounded-xl bg-[#E11D2E] hover:bg-[#C81827] text-white font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
          >
            {copiedMigrationSql ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Migration SQL Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Migration SQL</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Error State Banner */}
      {error && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-red-700">Checklist Sync Notice</p>
                <p className="text-red-200/80 mt-0.5">{error}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {(schemaMissing || migrationNeeded) && (
                <button
                  onClick={schemaMissing ? handleCopySql : handleCopyMigrationSql}
                  className="px-3 py-1.5 rounded-lg bg-[#ECEEF2] hover:bg-[#E5E7EB] text-[#111827] font-medium flex items-center gap-1.5 whitespace-nowrap"
                >
                  {copiedSql || copiedMigrationSql ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span>SQL Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy SQL Schema</span>
                    </>
                  )}
                </button>
              )}
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-800 font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Checklist Progress Summary & KPI Strip */}
      <div className="cm-glass-surface p-3.5 sm:p-5 rounded-2xl space-y-3.5 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-['Outfit'] text-xs sm:text-sm font-bold text-[#111827] uppercase tracking-wider">
              Checklist Completion Progress
            </h2>
            <p className="text-[11px] sm:text-xs text-[#6B7280] mt-0.5 leading-relaxed">
              <span className="font-mono text-[#111827] font-semibold tabular-nums">{completedCount}</span>{' '}
              completed ·{' '}
              <span className="font-mono text-sky-700 font-semibold tabular-nums">{watchingCount}</span>{' '}
              watching ·{' '}
              <span className="font-mono text-[#C81827] font-semibold tabular-nums">{remainingCount}</span>{' '}
              remaining in queue
              {watchedEpisodes.length > 0 && (
                <>
                  {' '}
                  ·{' '}
                  <span className="font-mono text-emerald-700 font-semibold tabular-nums">
                    {watchedEpisodes.length}
                  </span>{' '}
                  TV episodes logged
                </>
              )}
            </p>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-xl sm:text-2xl font-extrabold text-[#E11D2E] tabular-nums">
              {completionPct}%
            </span>
            <span className="text-xs text-[#6B7280]">completed</span>
          </div>
        </div>

        {/* Visual Progress Bar */}
        <div className="w-full h-2.5 bg-[#F3F4F6] rounded-full overflow-hidden border border-[#ECEEF2]">
          <div
            className="h-full bg-gradient-to-r from-[#E11D2E] via-[#F43F5E] to-emerald-400 transition-all duration-500"
            style={{ width: `${completionPct}%` }}
          />
        </div>

        {/* 4-Column KPI Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 pt-1">
          <div className="p-3 sm:p-3.5 rounded-xl bg-[#F3F4F6] border border-[#ECEEF2] flex flex-col justify-between">
            <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#6B7280] font-medium">
              Total Saved
            </span>
            <div className="mt-1 sm:mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-mono text-xl sm:text-2xl font-bold text-[#111827] tabular-nums">
                {totalCount}
              </span>
              <span className="text-[11px] sm:text-xs text-[#6B7280] font-mono tabular-nums">
                {moviesCount} films · {tvCount} shows
              </span>
            </div>
          </div>

          <div className="p-3 sm:p-3.5 rounded-xl bg-[#F3F4F6] border border-[#ECEEF2] flex flex-col justify-between">
            <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#6B7280] font-medium">
              Completed
            </span>
            <div className="mt-1 sm:mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-mono text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums">
                {completedCount}
              </span>
              <span className="text-[11px] sm:text-xs text-[#6B7280] font-mono tabular-nums">
                of {totalCount} titles
              </span>
            </div>
          </div>

          <div className="p-3 sm:p-3.5 rounded-xl bg-[#F3F4F6] border border-[#ECEEF2] flex flex-col justify-between">
            <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#6B7280] font-medium">
              Remaining
            </span>
            <div className="mt-1 sm:mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-mono text-xl sm:text-2xl font-bold text-[#E11D2E] tabular-nums">
                {remainingCount}
              </span>
              <span className="text-[11px] sm:text-xs text-[#6B7280] font-mono tabular-nums">
                ~{Math.round(totalEstimatedHours)}h runtime
              </span>
            </div>
          </div>

          <div className="p-3 sm:p-3.5 rounded-xl bg-[#F3F4F6] border border-[#ECEEF2] flex flex-col justify-between">
            <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#6B7280] font-medium">
              Avg My Rating
            </span>
            <div className="mt-1 sm:mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-mono text-xl sm:text-2xl font-bold text-[#C81827] tabular-nums">
                {avgPersonalRating ? `${avgPersonalRating} ★` : '—'}
              </span>
              <span className="text-[11px] sm:text-xs text-[#6B7280] font-mono tabular-nums">
                {ratedEntries.length} rated · {favouritesCount} favs
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Status Segmented Tabs (All, Want to Watch, Watching, Completed, On Hold, Dropped, Favourites) */}
      <div className="relative cm-glass-segmented flex items-center gap-1 sm:gap-1.5 p-1.5 rounded-xl overflow-x-auto max-w-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button
          onClick={() => setFilterStatus('all')}
          className={`relative z-10 px-3 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap ${
            filterStatus === 'all'
              ? 'bg-[#E11D2E] text-white border-[#E11D2E] font-bold shadow-sm'
              : 'border-transparent text-[#6B7280] hover:text-[#111827] font-medium'
          }`}
        >
          All ({totalCount})
        </button>
        <button
          onClick={() => setFilterStatus('plan_to_watch')}
          className={`relative z-10 px-3 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap ${
            filterStatus === 'plan_to_watch'
              ? 'bg-[#E11D2E] text-white border-[#E11D2E] font-bold shadow-sm'
              : 'border-transparent text-[#6B7280] hover:text-[#111827] font-medium'
          }`}
        >
          Want to Watch ({planCount})
        </button>
        <button
          onClick={() => setFilterStatus('watching')}
          className={`relative z-10 px-3 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap ${
            filterStatus === 'watching'
              ? 'bg-[#E11D2E] text-white border-[#E11D2E] font-bold shadow-sm'
              : 'border-transparent text-[#6B7280] hover:text-[#111827] font-medium'
          }`}
        >
          Watching ({watchingCount})
        </button>
        <button
          onClick={() => setFilterStatus('completed')}
          className={`relative z-10 px-3 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap ${
            filterStatus === 'completed'
              ? 'bg-[#E11D2E] text-white border-[#E11D2E] font-bold shadow-sm'
              : 'border-transparent text-[#6B7280] hover:text-[#111827] font-medium'
          }`}
        >
          Completed ({completedCount})
        </button>
        <button
          onClick={() => setFilterStatus('on_hold')}
          className={`relative z-10 px-3 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap ${
            filterStatus === 'on_hold'
              ? 'bg-[#E11D2E] text-white border-[#E11D2E] font-bold shadow-sm'
              : 'border-transparent text-[#6B7280] hover:text-[#111827] font-medium'
          }`}
        >
          On Hold ({onHoldCount})
        </button>
        <button
          onClick={() => setFilterStatus('dropped')}
          className={`relative z-10 px-3 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap ${
            filterStatus === 'dropped'
              ? 'bg-[#E11D2E] text-white border-[#E11D2E] font-bold shadow-sm'
              : 'border-transparent text-[#6B7280] hover:text-[#111827] font-medium'
          }`}
        >
          Dropped ({droppedCount})
        </button>
        <button
          onClick={() => setFilterStatus('favourites')}
          className={`relative z-10 px-3 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap flex items-center gap-1.5 ${
            filterStatus === 'favourites'
              ? 'bg-rose-500 text-white border-rose-400 font-bold shadow-sm'
              : 'border-transparent text-[#6B7280] hover:text-[#111827] font-medium'
          }`}
        >
          <Heart className="w-3 h-3 fill-current" />
          <span>Favourites ({favouritesCount})</span>
        </button>
      </div>

      {/* Search Within Saved Titles, Format Filter & Sort Controls */}
      {totalCount > 0 && (
        <div className="cm-glass-surface flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 sm:gap-3 p-3 sm:p-3.5 rounded-xl">
          {/* Search Input */}
          <div className="relative flex-1 md:max-w-md">
            <Search className="w-4 h-4 text-[#E11D2E] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved titles by name, director, or genre..."
              className="cm-glass-input w-full min-h-[40px] pl-9 pr-8 py-2 rounded-lg text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#111827] p-1"
                aria-label="Clear checklist search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            {/* Media Type Filter */}
            <div className="relative cm-glass-segmented grid grid-cols-3 sm:flex items-center gap-1 p-1 rounded-lg text-xs overflow-hidden">
              <button
                type="button"
                onClick={() => setMediaTypeFilter('all')}
                className={`relative z-10 min-h-[30px] px-2 sm:px-2.5 py-1 rounded border transition-colors whitespace-nowrap text-center ${
                  mediaTypeFilter === 'all'
                    ? 'bg-[#E11D2E] text-white border-[#E11D2E] font-bold'
                    : 'border-transparent text-[#6B7280] hover:text-[#111827] font-medium'
                }`}
              >
                All Types
              </button>
              <button
                type="button"
                onClick={() => setMediaTypeFilter('movie')}
                className={`relative z-10 min-h-[30px] px-2 sm:px-2.5 py-1 rounded border transition-colors whitespace-nowrap text-center ${
                  mediaTypeFilter === 'movie'
                    ? 'bg-[#E11D2E] text-white border-[#E11D2E] font-bold'
                    : 'border-transparent text-[#6B7280] hover:text-[#111827] font-medium'
                }`}
              >
                Movies ({moviesCount})
              </button>
              <button
                type="button"
                onClick={() => setMediaTypeFilter('tv')}
                className={`relative z-10 min-h-[30px] px-2 sm:px-2.5 py-1 rounded border transition-colors whitespace-nowrap text-center ${
                  mediaTypeFilter === 'tv'
                    ? 'bg-[#E11D2E] text-white border-[#E11D2E] font-bold'
                    : 'border-transparent text-[#6B7280] hover:text-[#111827] font-medium'
                }`}
              >
                Series ({tvCount})
              </button>
            </div>

            {/* Sort Selector */}
            <div className="flex items-center justify-between sm:justify-start gap-2 text-xs">
              <span className="text-[#6B7280] flex items-center gap-1 whitespace-nowrap">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#E11D2E]" />
                <span>Sort by:</span>
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="cm-glass-input min-h-[36px] flex-1 sm:flex-initial text-xs text-[#1F2937] rounded-lg px-2.5 py-1.5 focus:outline-none"
              >
                <option value="date_added">Date Added (Newest)</option>
                <option value="title">Title (A–Z)</option>
                <option value="rating">TMDB Rating (High–Low)</option>
                <option value="personal_rating">My Rating (High–Low)</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {isLoading ? (
        <div className="py-20 text-center rounded-2xl border border-[#ECEEF2] bg-[#F9FAFB] space-y-3">
          <Loader2 className="w-8 h-8 mx-auto text-[#E11D2E] animate-spin" />
          <p className="text-sm font-medium text-[#374151]">Loading your cloud checklist...</p>
        </div>
      ) : filteredAndSorted.length === 0 ? (
        <div className="py-20 text-center rounded-2xl border border-[#ECEEF2] bg-[#F9FAFB]">
          <Bookmark className="w-12 h-12 mx-auto stroke-1 text-[#4B5563] mb-3" />
          <h3 className="font-['Outfit'] text-lg font-bold text-[#111827]">
            {totalCount === 0
              ? 'Your Checklist is empty'
              : searchQuery.trim()
              ? `No saved titles matching "${searchQuery}"`
              : filterStatus === 'favourites'
              ? 'No Favourite titles yet'
              : `No titles marked as "${
                  WATCH_STATUS_LABELS[filterStatus as WatchStatus] || filterStatus
                }"`}
          </h3>
          <p className="text-xs text-[#6B7280] max-w-md mx-auto mt-1 leading-relaxed">
            {totalCount === 0
              ? 'Start discovering visionary films and television series to curate your personal checklist and track episode progress.'
              : 'Try clearing your search filter, switching status tabs, or exploring new releases in the Discover catalogue.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {totalCount > 0 && (
              <button
                type="button"
                onClick={resetChecklistFilters}
                className="px-4 py-2.5 rounded-xl bg-[#ECEEF2] hover:bg-[#E5E7EB] text-[#111827] font-semibold text-xs transition-colors"
              >
                Reset Checklist Filters
              </button>
            )}
            <button
              type="button"
              onClick={onNavigateDiscover || onNavigateHome}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#E11D2E] to-[#E11D2E] text-white font-bold text-xs hover:from-[#C81827] hover:to-[#B91C1C] shadow-md shadow-[#E11D2E]/15"
            >
              Discover Movies & TV Shows
            </button>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        /* Poster Grid View */
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 min-[380px]:gap-4 sm:gap-6">
          {filteredAndSorted.map(({ entry, media }) => {
            const watchedEps = watchedEpCountByMedia.get(media.id) || 0;
            const totalEps = media.totalEpisodes || (media.seasons ? media.seasons * 8 : 0);
            const tvPct =
              media.type === 'tv' && totalEps > 0
                ? Math.min(100, Math.round((watchedEps / totalEps) * 100))
                : 0;
            const isCompleted = entry.status === 'completed';

            return (
              <div
                key={media.id}
                className="group cm-poster-card relative flex flex-col bg-[#F9FAFB] rounded-xl border border-[#ECEEF2] p-2 sm:p-2.5 hover:border-[#E11D2E]/30 cm-card-glow"
              >
                <div
                  onClick={() => onSelectMedia(media)}
                  className="cursor-pointer overflow-hidden rounded-lg relative"
                >
                  <MediaPoster media={media} aspect="poster" />

                  {/* Top-left Quick Checkable Completion Control */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateStatus(
                        media.id,
                        isCompleted ? 'plan_to_watch' : 'completed',
                        media
                      );
                    }}
                    aria-label={
                      isCompleted ? 'Mark as Want to Watch' : 'Mark as Completed'
                    }
                    title={
                      isCompleted
                        ? 'Completed (Click to uncheck)'
                        : 'Mark as Completed'
                    }
                    className={`absolute top-2 left-2 p-1.5 rounded-lg md:backdrop-blur-md border transition-colors active:scale-90 flex items-center gap-1 text-[11px] font-semibold ${
                      isCompleted
                        ? 'bg-emerald-500 text-white border-emerald-400 shadow-md'
                        : 'bg-white/95 md:bg-black/65 text-[#1F2937] border-[#D1D5DB] hover:bg-black/85 hover:text-[#111827]'
                    }`}
                  >
                    {isCompleted ? (
                      <CheckSquare className="w-3.5 h-3.5 stroke-[2.5]" />
                    ) : (
                      <Square className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {/* Top-right Favourite Heart Button */}
                  {onToggleFavourite && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavourite(media.id, media);
                      }}
                      aria-label={
                        entry.isFavourite ? 'Remove from favourites' : 'Mark as favourite'
                      }
                      className={`absolute top-2 right-2 p-1.5 rounded-full md:backdrop-blur-md border transition-colors active:scale-90 ${
                        entry.isFavourite
                          ? 'bg-rose-500/95 border-rose-400 text-[#111827]'
                          : 'bg-white/95 md:bg-black/60 border-[#E5E7EB] text-white/75 hover:text-white'
                      }`}
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${entry.isFavourite ? 'fill-current' : ''}`}
                      />
                    </button>
                  )}

                  {/* Bottom Progress Bar for TV Series */}
                  {media.type === 'tv' && watchedEps > 0 && (
                    <div className="absolute bottom-0 inset-x-0 h-1.5 bg-black/75">
                      <div
                        className="h-full bg-[#E11D2E] transition-[width] duration-200"
                        style={{ width: `${tvPct > 0 ? tvPct : 15}%` }}
                      />
                    </div>
                  )}
                </div>

                {/* Title & Metadata */}
                <div className="mt-2.5 px-1 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#6B7280]">
                      <div className="flex items-center gap-1.5">
                        <span className="tabular-nums">
                          {media.year > 0 ? media.year : 'TBA'}
                        </span>
                        <span aria-hidden="true" className="text-[#4B5563]">·</span>
                        <span>{media.type === 'movie' ? 'Movie' : 'TV'}</span>
                      </div>
                      <span className="font-mono text-[#E11D2E] tabular-nums">
                        ★ {media.rating.toFixed(1)}
                      </span>
                    </div>

                    <h4
                      onClick={() => onSelectMedia(media)}
                      className={`text-sm font-semibold tracking-tight line-clamp-1 group-hover:text-[#E11D2E] transition-colors cursor-pointer mt-0.5 ${
                        isCompleted ? 'text-[#1F2937]' : 'text-[#111827]'
                      }`}
                    >
                      {media.title}
                    </h4>

                    {/* TV Episode Progress Pill / Action */}
                    {media.type === 'tv' && (
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#6B7280]">
                        <span className="font-mono tabular-nums flex items-center gap-1">
                          <Tv className="w-3 h-3 text-[#E11D2E]" />
                          <span>
                            {watchedEps}/{totalEps || '?'} eps
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectMedia(media)}
                          className="text-[#E11D2E] hover:text-[#C81827] font-medium"
                        >
                          Track Episodes →
                        </button>
                      </div>
                    )}
                  </div>

                  {/* 5-Stage Status Switcher & Remove action */}
                  <div className="mt-3 pt-2.5 border-t border-[#ECEEF2] flex items-center justify-between gap-1.5">
                    <select
                      value={entry.status}
                      onChange={(e) =>
                        onUpdateStatus(media.id, e.target.value as WatchStatus, media)
                      }
                      aria-label={`Change status for ${media.title}`}
                      className={`flex-1 border text-[11px] font-medium rounded-lg px-2 py-1 focus:outline-none focus:border-[#E11D2E] ${getStatusBadgeClasses(
                        entry.status
                      )}`}
                    >
                      {WATCH_STATUS_ORDER.map((st) => (
                        <option key={st} value={st} className="bg-white text-[#111827]">
                          {WATCH_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => onRemoveFromWatchlist(media.id)}
                      aria-label={`Remove ${media.title} from checklist`}
                      className="p-1.5 text-[#6B7280] hover:text-red-400 rounded-lg hover:bg-[#F3F4F6] transition-colors shrink-0 active:scale-90"
                      title="Remove from Checklist"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Detailed Checklist Table View */
        <div className="overflow-x-auto rounded-xl border border-[#ECEEF2] bg-[#F3F4F6]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F3F4F6] text-[#6B7280] uppercase tracking-wider font-semibold">
                <th className="py-3 px-4 w-10">Done</th>
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4">Type & Progress</th>
                <th className="py-3 px-4">TMDB</th>
                <th className="py-3 px-4">Watch Status</th>
                <th className="py-3 px-4">My Rating</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {filteredAndSorted.map(({ entry, media }) => {
                const isCompleted = entry.status === 'completed';
                const watchedEps = watchedEpCountByMedia.get(media.id) || 0;
                const totalEps =
                  media.totalEpisodes || (media.seasons ? media.seasons * 8 : 0);

                return (
                  <tr key={media.id} className="hover:bg-[#F3F4F6] transition-colors">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateStatus(
                            media.id,
                            isCompleted ? 'plan_to_watch' : 'completed',
                            media
                          )
                        }
                        aria-label={
                          isCompleted ? 'Unmark Completed' : 'Mark Completed'
                        }
                        className={`p-1 rounded transition-colors ${
                          isCompleted
                            ? 'text-emerald-700 hover:text-emerald-800'
                            : 'text-[#6B7280] hover:text-[#111827]'
                        }`}
                      >
                        {isCompleted ? (
                          <CheckSquare className="w-4 h-4" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </td>

                    <td className="py-3 px-4">
                      <div
                        onClick={() => onSelectMedia(media)}
                        className="flex items-center gap-3 cursor-pointer group"
                      >
                        <div className="w-10 h-14 rounded overflow-hidden shrink-0 border border-[#E5E7EB]">
                          <MediaPoster media={media} aspect="poster" />
                        </div>
                        <div>
                          <div className="font-semibold text-[#111827] group-hover:text-[#E11D2E] transition-colors">
                            {media.title}
                          </div>
                          <div className="text-[11px] text-[#6B7280] tabular-nums">
                            {media.year > 0 ? media.year : 'TBA'} ·{' '}
                            {media.type === 'movie' ? 'Movie' : 'TV Series'} · Added{' '}
                            {entry.addedAt}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-[#374151] font-mono tabular-nums">
                      {media.type === 'movie' ? (
                        <span>{media.runtime || 'Feature Film'}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSelectMedia(media)}
                          className="text-left hover:text-[#E11D2E] transition-colors"
                        >
                          <div>
                            {watchedEps} / {totalEps || '?'} eps watched
                          </div>
                          <div className="text-[10px] text-[#E11D2E]">
                            Click to track episodes
                          </div>
                        </button>
                      )}
                    </td>

                    <td className="py-3 px-4 font-mono font-medium text-[#E11D2E] tabular-nums">
                      ★ {media.rating.toFixed(1)}
                    </td>

                    <td className="py-3 px-4">
                      <select
                        value={entry.status}
                        onChange={(e) =>
                          onUpdateStatus(media.id, e.target.value as WatchStatus, media)
                        }
                        className={`border text-xs rounded-lg px-2.5 py-1 focus:outline-none ${getStatusBadgeClasses(
                          entry.status
                        )}`}
                      >
                        {WATCH_STATUS_ORDER.map((st) => (
                          <option key={st} value={st} className="bg-white text-[#111827]">
                            {WATCH_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="py-3 px-4 font-mono text-[#C81827] tabular-nums">
                      {entry.personalRating ? `${entry.personalRating} / 10 ★` : '—'}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {onToggleFavourite && (
                          <button
                            type="button"
                            onClick={() => onToggleFavourite(media.id, media)}
                            className={`p-1.5 rounded hover:bg-[#F3F4F6] transition-colors ${
                              entry.isFavourite
                                ? 'text-rose-700'
                                : 'text-[#6B7280] hover:text-rose-700'
                            }`}
                            title={
                              entry.isFavourite
                                ? 'Remove from Favourites'
                                : 'Add to Favourites'
                            }
                          >
                            <Heart
                              className={`w-4 h-4 ${entry.isFavourite ? 'fill-current' : ''}`}
                            />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveFromWatchlist(media.id)}
                          className="p-1.5 text-[#6B7280] hover:text-red-400 rounded hover:bg-[#F3F4F6] transition-colors"
                          title="Remove from Checklist"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export const WatchlistView = React.memo(WatchlistViewComponent);

