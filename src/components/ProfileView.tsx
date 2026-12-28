import React, { useState, useRef, useEffect, useMemo, Suspense } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  MediaItem,
  UserProfile,
  WatchedEpisodeEntry,
  WatchHistoryEntry,
  WatchlistEntry,
} from '../types';
import { MediaPoster } from './MediaPoster';
import { EmptyState } from './ui/EmptyState';
import { FRANCHISE_COLLECTIONS } from '../data/franchiseData';
import { JournalMap } from '../hooks/useJournal';
import { getCanonicalMediaKey } from '../utils/mediaIntegrity';
import { getTitleDeepLinkSlug } from '../utils/deepLinks';
import {
  mobileModalOpacityVariants,
  modalBackdropVariants,
  modalPanelVariants,
  reducedMotionVariants,
  useCinematicMotion,
} from '../utils/motionSystem';
import {
  parseRuntimeMinutes,
  SUPABASE_SCHEMA_SQL,
  SUPABASE_AVATARS_BUCKET_SQL,
  validateAvatarFile,
  MAX_AVATAR_INPUT_BYTES,
} from '../services/supabaseClient';
import {
  Star,
  Film,
  Clock,
  Award,
  Sparkles,
  Heart,
  ChevronRight,
  BookOpen,
  Edit3,
  Calendar,
  Trash2,
  LogIn,
  LogOut,
  AlertCircle,
  RefreshCw,
  Loader2,
  Check,
  Copy,
  X,
  Flame,
  Camera,
  Upload,
  KeyRound,
  Sun,
  Moon,
  Monitor,
  Layers,
  CheckCircle2,
  BarChart3,
  NotebookPen,
} from 'lucide-react';
import { useTheme } from '../hooks/useTheme';

const AvatarCropModal = React.lazy(() =>
  import('./AvatarCropModal').then((m) => ({ default: m.AvatarCropModal }))
);
const ChangePasswordModal = React.lazy(() =>
  import('./ChangePasswordModal').then((m) => ({
    default: m.ChangePasswordModal,
  }))
);

interface ProfileViewProps {
  watchlist: WatchlistEntry[];
  watchHistory?: WatchHistoryEntry[];
  userProfile?: UserProfile | null;
  userEmail?: string | null;
  isAuthenticated?: boolean;
  isLoading?: boolean;
  error?: string | null;
  schemaMissing?: boolean;
  onRetry?: () => void;
  onOpenAuthModal?: (mode?: 'signin' | 'signup') => void;
  onOpenChangePassword?: () => void;
  onSignOut?: () => void;
  onUpdateProfile?: (updates: {
    displayName: string;
    username?: string | null;
    bio?: string;
    favoriteGenres?: string[];
  }) => Promise<{ error: string | null }>;
  onUploadAvatar?: (
    fileBlob: Blob,
    mimeType: string
  ) => Promise<{ error: string | null; bucketSetupNeeded?: boolean }>;
  onRemoveAvatar?: () => Promise<{ error: string | null }>;
  onDeleteHistoryEntry?: (mediaId: string) => void;
  onOpenImportCompleted?: () => void;
  watchedEpisodes?: WatchedEpisodeEntry[];
  journalEntries?: JournalMap;
  allMedia: MediaItem[];
  onSelectMedia: (media: MediaItem) => void;
  onNavigateTab: (tab: 'discover' | 'watchlist') => void;
}

const AVAILABLE_GENRES = [
  'Sci-Fi',
  'Drama',
  'Thriller',
  'Crime',
  'Mystery',
  'Action',
  'Fantasy',
  'Animation',
  'History',
  'Comedy',
  'Horror',
  'Romance',
];

export const ProfileView: React.FC<ProfileViewProps> = ({
  watchlist,
  watchHistory = [],
  userProfile,
  userEmail,
  isAuthenticated = false,
  isLoading = false,
  error = null,
  schemaMissing = false,
  onRetry,
  onOpenAuthModal,
  onOpenChangePassword,
  onSignOut,
  onUpdateProfile,
  onUploadAvatar,
  onRemoveAvatar,
  onDeleteHistoryEntry,
  onOpenImportCompleted,
  watchedEpisodes = [],
  journalEntries = {},
  allMedia,
  onSelectMedia,
  onNavigateTab,
}) => {
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isLocalChangePasswordOpen, setIsLocalChangePasswordOpen] =
    useState(false);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editGenres, setEditGenres] = useState<string[]>([]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFormError, setProfileFormError] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);
  const [copiedBucketSql, setCopiedBucketSql] = useState(false);

  // Avatar Upload, Crop & Removal State
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedAvatarFile, setSelectedAvatarFile] = useState<File | null>(null);
  const [isCropModalOpen, setIsCropModalOpen] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isRemovingAvatar, setIsRemovingAvatar] = useState(false);
  const [avatarActionError, setAvatarActionError] = useState<string | null>(null);
  const [avatarActionSuccess, setAvatarActionSuccess] = useState<string | null>(null);
  const [bucketSetupNeeded, setBucketSetupNeeded] = useState(false);
  const [avatarImageLoadFailed, setAvatarImageLoadFailed] = useState(false);
  const { prefersReducedMotion, isMobileViewport } = useCinematicMotion();
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    setAvatarImageLoadFailed(false);
  }, [userProfile?.avatarUrl]);

  const hasValidAvatar = Boolean(
    isAuthenticated && userProfile?.avatarUrl && !avatarImageLoadFailed
  );

  const handleTriggerFileSelect = () => {
    setAvatarActionError(null);
    setAvatarActionSuccess(null);
    if (!isAuthenticated) {
      setAvatarActionError('Please sign in to upload or change your profile picture.');
      onOpenAuthModal?.('signin');
      return;
    }
    if (isUploadingAvatar || isRemovingAvatar) return;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAvatarActionError(null);
    setAvatarActionSuccess(null);
    setBucketSetupNeeded(false);

    const validation = validateAvatarFile(file, MAX_AVATAR_INPUT_BYTES);
    if (!validation.valid) {
      setAvatarActionError(validation.error);
      e.target.value = '';
      return;
    }

    setSelectedAvatarFile(file);
    setIsCropModalOpen(true);
  };

  const handleConfirmCroppedUpload = async (
    croppedBlob: Blob,
    mimeType: string
  ) => {
    if (!onUploadAvatar || isUploadingAvatar) return;
    setIsUploadingAvatar(true);
    setAvatarActionError(null);
    setAvatarActionSuccess(null);
    setBucketSetupNeeded(false);

    try {
      const res = await onUploadAvatar(croppedBlob, mimeType);
      if (res.error) {
        setAvatarActionError(res.error);
        if (res.bucketSetupNeeded) {
          setBucketSetupNeeded(true);
        }
      } else {
        setIsCropModalOpen(false);
        setSelectedAvatarFile(null);
        setAvatarActionSuccess('Profile picture updated and saved to your account.');
        setTimeout(() => setAvatarActionSuccess(null), 4000);
      }
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveAvatarClick = async () => {
    if (!isAuthenticated) {
      onOpenAuthModal?.('signin');
      return;
    }
    if (!onRemoveAvatar || isRemovingAvatar || isUploadingAvatar) return;

    setIsRemovingAvatar(true);
    setAvatarActionError(null);
    setAvatarActionSuccess(null);

    try {
      const res = await onRemoveAvatar();
      if (res.error) {
        setAvatarActionError(res.error);
      } else {
        setAvatarActionSuccess('Profile picture removed. Reverted to default initials avatar.');
        setTimeout(() => setAvatarActionSuccess(null), 4000);
      }
    } finally {
      setIsRemovingAvatar(false);
    }
  };

  const handleCopyBucketSql = () => {
    navigator.clipboard?.writeText(SUPABASE_AVATARS_BUCKET_SQL);
    setCopiedBucketSql(true);
    setTimeout(() => setCopiedBucketSql(false), 2500);
  };

  const openEditModal = () => {
    setEditDisplayName(
      userProfile?.displayName || userEmail?.split('@')[0] || 'Cinema Enthusiast'
    );
    setEditUsername(userProfile?.username || '');
    setEditBio(userProfile?.bio || '');
    setEditGenres(userProfile?.favoriteGenres || []);
    setProfileFormError(null);
    setIsEditingProfile(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateProfile) return;
    setSavingProfile(true);
    setProfileFormError(null);
    const res = await onUpdateProfile({
      displayName: editDisplayName,
      username: editUsername || null,
      bio: editBio,
      favoriteGenres: editGenres,
    });
    setSavingProfile(false);
    if (res.error) {
      setProfileFormError(res.error);
    } else {
      setIsEditingProfile(false);
    }
  };

  const toggleEditGenre = (genre: string) => {
    setEditGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  };

  const handleCopySql = () => {
    navigator.clipboard?.writeText(SUPABASE_SCHEMA_SQL);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  // Merge watched history items with completed watchlist items for comprehensive real stats
  const historyWithMedia = watchHistory
    .map((h) => {
      const media = allMedia.find((m) => m.id === h.mediaId) || h.mediaSnapshot;
      return {
        mediaId: h.mediaId,
        watchedAt: h.watchedAt,
        personalRating: h.personalRating,
        reviewNotes: h.reviewNotes,
        runtimeMinutes: h.runtimeMinutes || parseRuntimeMinutes(media),
        media,
      };
    })
    .filter(
      (
        item
      ): item is {
        mediaId: string;
        watchedAt: string;
        personalRating: number | undefined;
        reviewNotes: string | undefined;
        runtimeMinutes: number;
        media: MediaItem;
      } => item.media !== undefined
    );

  // Also include completed watchlist items that might not be in watchHistory (e.g. local guest mode)
  const historyMediaIds = new Set(historyWithMedia.map((h) => h.mediaId));
  const completedWatchlistFallback = watchlist
    .filter((w) => w.status === 'completed' && !historyMediaIds.has(w.mediaId))
    .map((w) => {
      const media = allMedia.find((m) => m.id === w.mediaId) || w.mediaSnapshot;
      return {
        mediaId: w.mediaId,
        watchedAt: w.updatedAt || w.addedAt,
        personalRating: w.personalRating,
        reviewNotes: w.personalNotes,
        runtimeMinutes: parseRuntimeMinutes(media),
        media,
      };
    })
    .filter(
      (
        item
      ): item is {
        mediaId: string;
        watchedAt: string;
        personalRating: number | undefined;
        reviewNotes: string | undefined;
        runtimeMinutes: number;
        media: MediaItem;
      } => item.media !== undefined
    );

  const combinedJournal = [...historyWithMedia, ...completedWatchlistFallback].sort(
    (a, b) => new Date(b.watchedAt).getTime() - new Date(a.watchedAt).getTime()
  );

  // Real statistics calculation (Zero fake fallback numbers)
  const completedCount = combinedJournal.length;
  const totalMinutesWatched = combinedJournal.reduce(
    (sum, item) => sum + (item.runtimeMinutes || parseRuntimeMinutes(item.media)),
    0
  );
  const totalHoursWatched = (totalMinutesWatched / 60).toFixed(1).replace(/\.0$/, '');

  const favouritesCount = watchlist.filter((w) => w.isFavourite).length;

  // All rated entries across watchlist & history
  const ratingsMap = new Map<string, number>();
  watchlist.forEach((w) => {
    if (w.personalRating && w.personalRating > 0) {
      ratingsMap.set(w.mediaId, w.personalRating);
    }
  });
  combinedJournal.forEach((j) => {
    if (j.personalRating && j.personalRating > 0) {
      ratingsMap.set(j.mediaId, j.personalRating);
    }
  });
  const ratingValues = Array.from(ratingsMap.values());
  const avgPersonalRating =
    ratingValues.length > 0
      ? (ratingValues.reduce((a, b) => a + b, 0) / ratingValues.length).toFixed(1)
      : null;

  // Compute real active streak (distinct days logged in watch history)
  const distinctWatchDays = new Set(
    combinedJournal
      .map((j) => (j.watchedAt ? String(j.watchedAt).split('T')[0] : ''))
      .filter(Boolean)
  ).size;

  // Memoized Cinema Insights computation with strict divide-by-zero & NaN guards
  const insights = useMemo(() => {
    const mediaById = new Map<string, MediaItem>();
    allMedia.forEach((m) => mediaById.set(m.id, m));

    const completedKeys = new Set<string>();
    const completedMediaList: MediaItem[] = [];
    const trackedIds = new Set<string>();

    const seenCompletedIds = new Set<string>();
    combinedJournal.forEach((j) => {
      if (!j.media || seenCompletedIds.has(j.mediaId)) return;
      seenCompletedIds.add(j.mediaId);
      completedMediaList.push(j.media);
      completedKeys.add(getCanonicalMediaKey(j.media));
      trackedIds.add(j.mediaId);
    });

    const watchedMoviesCount = completedMediaList.filter((m) => m.type === 'movie').length;
    const watchedSeriesCount = completedMediaList.filter((m) => m.type === 'tv').length;

    // Estimated Watch Time: actual runtime where available, fallback 115m / movie, 45m / watched episode
    let estMinutes = 0;
    const episodeCountByMedia = new Map<string, number>();
    watchedEpisodes.forEach((ep) => {
      if (ep?.mediaId) {
        episodeCountByMedia.set(ep.mediaId, (episodeCountByMedia.get(ep.mediaId) || 0) + 1);
      }
    });

    completedMediaList.forEach((m) => {
      if (m.type === 'movie') {
        const parsed = m.runtime ? parseRuntimeMinutes(m) : 0;
        estMinutes += parsed > 0 && parsed < 600 ? parsed : 115;
      } else {
        const loggedEps = episodeCountByMedia.get(m.id) || 0;
        const totalEps = m.totalEpisodes || (m.seasons ? Math.max(1, m.seasons) * 8 : 0);
        const epCount = loggedEps > 0 ? loggedEps : totalEps > 0 ? totalEps : 8;
        estMinutes += epCount * 45;
      }
    });

    // Include watched episodes from in-progress TV series not yet marked completed
    episodeCountByMedia.forEach((count, mediaId) => {
      if (!seenCompletedIds.has(mediaId) && count > 0) {
        estMinutes += count * 45;
      }
    });

    const safeMinutes = Number.isFinite(estMinutes) && estMinutes > 0 ? Math.round(estMinutes) : 0;
    const estHours = Math.floor(safeMinutes / 60);
    const estRemMins = safeMinutes % 60;
    const estWatchTimeLabel =
      safeMinutes === 0
        ? '0h'
        : estHours > 0
        ? estRemMins > 0
          ? `${estHours}h ${estRemMins}m`
          : `${estHours} hrs`
        : `${estRemMins}m`;

    // Merge ratings & notes across watchlist, history, and dedicated journal store
    const mergedBySlug = new Map<
      string,
      {
        media: MediaItem;
        rating: number;
        note: string;
        updatedAt: string;
      }
    >();

    const upsertMerged = (
      media: MediaItem | undefined,
      rating: number | undefined,
      note: string | undefined,
      updatedAt: string | undefined
    ) => {
      if (!media) return;
      const slug = getTitleDeepLinkSlug(media);
      const existing = mergedBySlug.get(slug);
      const validRating =
        rating && Number.isFinite(rating) && rating >= 1 && rating <= 10
          ? Math.round(rating)
          : 0;
      const cleanNote = (note || '').trim();
      const ts = updatedAt || new Date(0).toISOString();

      if (!existing) {
        mergedBySlug.set(slug, {
          media,
          rating: validRating,
          note: cleanNote,
          updatedAt: ts,
        });
        return;
      }

      mergedBySlug.set(slug, {
        media: existing.media || media,
        rating: validRating > 0 ? validRating : existing.rating,
        note: cleanNote || existing.note,
        updatedAt:
          new Date(ts).getTime() >= new Date(existing.updatedAt).getTime()
            ? ts
            : existing.updatedAt,
      });
    };

    watchlist.forEach((w) => {
      trackedIds.add(w.mediaId);
      const m = mediaById.get(w.mediaId) || w.mediaSnapshot;
      upsertMerged(m, w.personalRating, w.personalNotes, w.updatedAt || w.addedAt);
    });

    combinedJournal.forEach((j) => {
      upsertMerged(j.media, j.personalRating, j.reviewNotes, j.watchedAt);
    });

    Object.values(journalEntries).forEach((je) => {
      const m = mediaById.get(je.mediaId) || je.mediaSnapshot;
      upsertMerged(m, je.rating, je.note, je.updatedAt);
    });

    const recentJournalEntries = Array.from(mergedBySlug.values())
      .filter((entry) => entry.rating > 0 || entry.note.length > 0)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 5);

    const ratedValues = Array.from(mergedBySlug.values())
      .map((e) => e.rating)
      .filter((r) => r > 0);
    const avgRating =
      ratedValues.length > 0
        ? (ratedValues.reduce((sum, r) => sum + r, 0) / ratedValues.length).toFixed(1)
        : null;

    // Checklist completion percentage (divide-by-zero safe)
    const activeChecklistTotal = watchlist.length;
    const completedInChecklist = watchlist.filter((w) => w.status === 'completed').length;
    const checklistPct =
      activeChecklistTotal > 0
        ? Math.min(100, Math.round((completedInChecklist / activeChecklistTotal) * 100))
        : 0;

    // Top 5 genres ranked strictly from real tracked/watched titles
    const gMap: Record<string, number> = {};
    const genrePool =
      completedMediaList.length > 0
        ? completedMediaList
        : watchlist
            .map((w) => mediaById.get(w.mediaId) || w.mediaSnapshot)
            .filter((m): m is MediaItem => Boolean(m));
    genrePool.forEach((m) => {
      (m.genres || []).forEach((g) => {
        if (g) gMap[g] = (gMap[g] || 0) + 1;
      });
    });
    const topGenres = Object.entries(gMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const topGenreDenom = genrePool.length > 0 ? genrePool.length : 1;

    // Franchise / Saga completion matching canonical TMDB identities
    const franchiseProgress = FRANCHISE_COLLECTIONS.map((col) => {
      const total = col.items.length;
      if (total === 0) return null;
      const done = col.items.filter((item) =>
        completedKeys.has(getCanonicalMediaKey(item))
      ).length;
      return {
        id: col.id,
        title: col.title,
        done,
        total,
        pct: Math.min(100, Math.round((done / total) * 100)),
        isComplete: done >= total,
      };
    })
      .filter((f): f is NonNullable<typeof f> => f !== null && f.done > 0)
      .sort((a, b) => b.pct - a.pct || b.done - a.done)
      .slice(0, 4);

    const hasAnyData =
      completedMediaList.length > 0 ||
      watchlist.length > 0 ||
      recentJournalEntries.length > 0;

    return {
      hasAnyData,
      completedCount: completedMediaList.length,
      watchedMoviesCount,
      watchedSeriesCount,
      estWatchTimeLabel,
      avgRating,
      ratedCount: ratedValues.length,
      activeChecklistTotal,
      completedInChecklist,
      checklistPct,
      topGenres,
      topGenreDenom,
      userMediaPool: genrePool,
      recentJournalEntries,
      franchiseProgress,
    };
  }, [allMedia, combinedJournal, journalEntries, watchedEpisodes, watchlist]);

  const totalGenreMentions = insights.topGenreDenom;
  const sortedGenres = insights.topGenres;
  const userMediaPool = insights.userMediaPool;

  // Compute real Director / Auteur Affinity from user's watched & saved titles
  const directorMap = new Map<string, { count: number; titles: string[] }>();
  userMediaPool.forEach((m) => {
    const dir = (m.director || '').trim();
    if (!dir || dir === 'Acclaimed Director' || dir.includes('Production')) return;
    const existing = directorMap.get(dir) || { count: 0, titles: [] };
    existing.count += 1;
    if (!existing.titles.includes(m.title)) {
      existing.titles.push(m.title);
    }
    directorMap.set(dir, existing);
  });
  const topDirectors = Array.from(directorMap.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 4);

  const displayName = isAuthenticated
    ? userProfile?.displayName || userEmail?.split('@')[0] || 'Cinema Enthusiast'
    : 'Guest Cinephile (Local Session)';

  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const memberSince = userProfile?.createdAt
    ? new Date(userProfile.createdAt).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      })
    : null;

  const cinephileTier =
    completedCount >= 20
      ? 'Auteur Archivist'
      : completedCount >= 5
      ? 'Curator Cinephile'
      : completedCount >= 1
      ? 'Active Viewer'
      : 'New Member';

  return (
    <div className="space-y-6 sm:space-y-8 pb-10 sm:pb-16">
      {/* Signed-Out Callout Banner */}
      {!isAuthenticated && (
        <div className="p-4 sm:p-5 rounded-2xl bg-white/95 dark:bg-[#161820]/95 border border-[#E11D2E]/25 dark:border-[#E11D2E]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
          <div className="space-y-1">
            <h2 className="font-['Outfit'] text-sm sm:text-base font-bold text-[#111827] dark:text-[#f4f4f5] flex items-center gap-2">
              <LogIn className="w-4 h-4 text-[#E11D2E] shrink-0" />
              <span>Sign In for Persistent Profile &amp; Viewing Journal</span>
            </h2>
            <p className="text-xs text-[#374151] dark:text-[#a1a1aa] max-w-2xl leading-relaxed">
              Sign in with your Supabase account to customize your cinephile profile, record dated entries in your Viewing Journal, and sync statistics across devices.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => onOpenAuthModal?.('signin')}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#E11D2E] to-[#E11D2E] hover:from-[#C81827] hover:to-[#B91C1C] text-white font-bold text-xs whitespace-nowrap shadow-md shadow-[#E11D2E]/15"
            >
              Sign In
            </button>
            <button
              onClick={() => onOpenAuthModal?.('signup')}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#F3F4F6] dark:bg-[#1f222d] hover:bg-[#E5E7EB] dark:hover:bg-[#272b38] border border-[#E5E7EB] dark:border-white/10 text-[#111827] dark:text-[#f4f4f5] font-semibold text-xs whitespace-nowrap"
            >
              Create Account
            </button>
          </div>
        </div>
      )}

      {/* Error State Banner */}
      {error && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-red-700">Profile & History Sync Issue</p>
              <p className="text-red-200/80 mt-0.5">{error}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {schemaMissing && (
              <button
                onClick={handleCopySql}
                className="px-3 py-1.5 rounded-lg bg-[#ECEEF2] hover:bg-[#E5E7EB] text-[#111827] font-medium flex items-center gap-1.5 whitespace-nowrap"
              >
                {copiedSql ? (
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
      )}

      {/* Hidden File Input for Avatar Upload (JPEG, PNG, WebP up to 10 MB) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileInputChange}
        className="hidden"
        aria-label="Select profile picture (JPEG, PNG, or WebP up to 10 MB)"
      />

      {/* Avatar Status / Validation Feedback Banners */}
      {avatarActionError && !isCropModalOpen && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-red-700">Profile Photo Error</p>
              <p className="text-red-200/90 mt-0.5">{avatarActionError}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {bucketSetupNeeded && (
              <button
                type="button"
                onClick={handleCopyBucketSql}
                className="px-3 py-1.5 rounded-lg bg-[#E11D2E] text-white font-bold text-xs flex items-center gap-1.5 hover:bg-[#C81827]"
              >
                {copiedBucketSql ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>SQL Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Avatars Storage SQL</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setAvatarActionError(null)}
              className="p-1 text-red-700 hover:text-[#111827]"
              aria-label="Dismiss avatar error"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {avatarActionSuccess && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-700 shrink-0" />
            <span className="font-medium">{avatarActionSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setAvatarActionSuccess(null)}
            className="p-1 text-emerald-700 hover:text-[#111827]"
            aria-label="Dismiss success notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {isLoading ? (
        <div className="py-20 text-center rounded-2xl border border-[#ECEEF2] dark:border-white/[0.08] bg-[#F9FAFB] dark:bg-[#161820] space-y-3">
          <Loader2 className="w-8 h-8 mx-auto text-[#E11D2E] animate-spin" />
          <p className="text-sm font-medium text-[#374151] dark:text-[#d4d4d8]">
            Loading your persistent profile and viewing history...
          </p>
        </div>
      ) : (
        <>
          {/* Profile Header Hero */}
          <div className="cm-glass-surface relative overflow-hidden rounded-2xl p-4 sm:p-8 shadow-xl">
            <div className="relative z-10 flex flex-col lg:flex-row items-center lg:items-start justify-between gap-5 sm:gap-6 text-center sm:text-left">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6">
                {/* Avatar container + Quick Photo Controls */}
                <div className="flex flex-col items-center gap-2.5 shrink-0">
                  <div className="relative group w-20 h-20 sm:w-28 sm:h-28 rounded-2xl bg-gradient-to-br from-[#E11D2E] to-[#B91C1C] p-0.5 shadow-xl shadow-[#E11D2E]/15">
                    <div className="w-full h-full rounded-2xl bg-[#F5F6F8] dark:bg-[#1a1d26] flex items-center justify-center overflow-hidden relative">
                      {hasValidAvatar ? (
                        <img
                          src={userProfile!.avatarUrl!}
                          alt={displayName}
                          onError={() => setAvatarImageLoadFailed(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-['Outfit'] text-3xl sm:text-4xl font-extrabold text-[#E11D2E] select-none">
                          {initials}
                        </span>
                      )}

                      {/* Hover Camera Trigger for Authenticated Users */}
                      {isAuthenticated && (
                        <button
                          type="button"
                          disabled={isUploadingAvatar || isRemovingAvatar}
                          onClick={handleTriggerFileSelect}
                          className="absolute inset-0 bg-black/65 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-[#C81827] disabled:cursor-wait"
                          title={hasValidAvatar ? 'Change Photo' : 'Upload Photo'}
                        >
                          {isUploadingAvatar || isRemovingAvatar ? (
                            <Loader2 className="w-5 h-5 animate-spin text-[#E11D2E]" />
                          ) : (
                            <>
                              <Camera className="w-5 h-5 text-[#E11D2E]" />
                              <span>{hasValidAvatar ? 'Change' : 'Upload'}</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    <div className="absolute -bottom-1 -right-1 p-1 bg-[#E11D2E] rounded-full text-white shadow">
                      <Award className="w-4 h-4 stroke-[2.5]" />
                    </div>
                  </div>

                  {/* Explicit Upload / Change / Remove Photo Buttons (Mobile & Desktop Friendly) */}
                  {isAuthenticated ? (
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <button
                        type="button"
                        disabled={isUploadingAvatar || isRemovingAvatar}
                        onClick={handleTriggerFileSelect}
                        className="cm-glass-control px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#C81827] dark:text-[#ff8787] hover:text-[#991B1B] dark:hover:text-white flex items-center gap-1 transition-colors disabled:opacity-40"
                      >
                        <Upload className="w-3 h-3" />
                        <span>{hasValidAvatar ? 'Change Photo' : 'Upload Photo'}</span>
                      </button>

                      {hasValidAvatar && (
                        <button
                          type="button"
                          disabled={isUploadingAvatar || isRemovingAvatar}
                          onClick={handleRemoveAvatarClick}
                          className="px-2.5 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-[11px] font-semibold text-red-700 dark:text-red-300 flex items-center gap-1 transition-colors disabled:opacity-40"
                        >
                          {isRemovingAvatar ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Trash2 className="w-3 h-3" />
                          )}
                          <span>Remove Photo</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenAuthModal?.('signin')}
                      className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#C81827] dark:hover:text-[#ff8787] flex items-center gap-1 transition-colors"
                    >
                      <Camera className="w-3 h-3 text-[#E11D2E]" />
                      <span>Sign in to add photo</span>
                    </button>
                  )}
                </div>

                {/* User Identity Details */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                    <h1 className="font-['Outfit'] text-2xl sm:text-3xl font-bold text-[#111827] dark:text-[#f4f4f5] tracking-tight">
                      {displayName}
                    </h1>
                    <span className="text-xs text-[#C81827] dark:text-[#ff8787] font-medium">
                      · {cinephileTier}
                    </span>
                  </div>

                  <p className="text-xs text-[#6B7280] dark:text-[#a1a1aa]">
                    {userProfile?.username ? `@${userProfile.username} · ` : ''}
                    {userEmail ? `${userEmail} · ` : ''}
                    {memberSince ? `Member since ${memberSince}` : 'Local Browser Profile'}
                  </p>

                  <p className="text-sm text-[#374151] dark:text-[#d4d4d8] mt-2 max-w-xl leading-relaxed">
                    {userProfile?.bio
                      ? userProfile.bio
                      : isAuthenticated
                      ? 'No personal bio added yet. Click Edit Profile to share your favourite genres, directors, and cinema philosophy.'
                      : 'Browsing in guest mode. Sign in to customize your profile bio and sync your viewing journal across devices.'}
                  </p>

                  {userProfile?.favoriteGenres && userProfile.favoriteGenres.length > 0 && (
                    <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-[#C81827]/90 dark:text-[#ff8787]">
                      <span className="text-[#6B7280] dark:text-[#a1a1aa]">Preferred Genres:</span>
                      <span>{userProfile.favoriteGenres.join(' · ')}</span>
                    </div>
                  )}

                  {/* Quick Micro Stats */}
                  <div className="pt-2.5 sm:pt-3 flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-2 sm:gap-4 text-xs text-[#6B7280] dark:text-[#a1a1aa]">
                    <span className="flex items-center gap-1.5">
                      <Film className="w-3.5 h-3.5 text-[#E11D2E]" />
                      <strong className="text-[#111827] dark:text-[#f4f4f5] font-mono tabular-nums">
                        {completedCount}
                      </strong>{' '}
                      Watched
                    </span>
                    <span aria-hidden="true" className="text-[#4B5563] dark:text-white/25">·</span>
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                      <strong className="text-[#111827] dark:text-[#f4f4f5] font-mono tabular-nums">
                        {totalHoursWatched}h
                      </strong>{' '}
                      Screen Time
                    </span>
                    <span aria-hidden="true" className="text-[#4B5563] dark:text-white/25">·</span>
                    <span className="flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5 text-rose-700 dark:text-rose-400" />
                      <strong className="text-[#111827] dark:text-[#f4f4f5] font-mono tabular-nums">
                        {favouritesCount}
                      </strong>{' '}
                      Favourites
                    </span>
                    <span aria-hidden="true" className="text-[#4B5563] dark:text-white/25">·</span>
                    <span className="flex items-center gap-1.5">
                      <Star className="w-3.5 h-3.5 text-yellow-400" />
                      <strong className="text-[#111827] dark:text-[#f4f4f5] font-mono tabular-nums">
                        {avgPersonalRating ? `${avgPersonalRating} ★` : '—'}
                      </strong>{' '}
                      Avg Rating ({ratingValues.length})
                    </span>
                    <span aria-hidden="true" className="text-[#4B5563] dark:text-white/25">·</span>
                    <span className="flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-orange-700 dark:text-orange-400" />
                      <strong className="text-[#111827] dark:text-[#f4f4f5] font-mono tabular-nums">
                        {distinctWatchDays}d
                      </strong>{' '}
                      Logged Days
                    </span>
                  </div>
                </div>
              </div>

              {/* Profile Actions */}
              {isAuthenticated && (
                <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 shrink-0 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={openEditModal}
                    className="cm-glass-control min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-[#111827] dark:text-[#f4f4f5] flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#E11D2E]" />
                    <span>Edit Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenChangePassword
                        ? onOpenChangePassword()
                        : setIsLocalChangePasswordOpen(true)
                    }
                    className="cm-glass-control min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-[#111827] dark:text-[#f4f4f5] flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-[#E11D2E]" />
                    <span>Change Password</span>
                  </button>
                  {onSignOut && (
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Executive-Minimal Cinema Insights Dashboard */}
          <section className="space-y-4 overflow-x-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-['Outfit'] text-lg font-bold text-[#111827] dark:text-[#f4f4f5] flex items-center gap-2 tracking-tight">
                  <BarChart3 className="w-4 h-4 text-[#DC2626]" />
                  <span>Cinema Insights</span>
                </h2>
                <p className="text-xs text-[#6B7280] dark:text-[#a1a1aa] mt-0.5">
                  Personal watch milestones, genre balance, franchise progress &amp; journal notes
                </p>
              </div>
            </div>

            {!insights.hasAnyData ? (
              <EmptyState
                icon={<Film className="w-5 h-5" />}
                title="Your cinema stats will appear here"
                description="Save titles to your Checklist, mark movies as Watched, or rate anything 1–10 to unlock your personal insights."
                actionLabel="Explore Trending"
                onAction={() => onNavigateTab('discover')}
              />
            ) : (
              <div className="space-y-4">
                {/* 4 Compact KPI Metric Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#161820] border border-[#ECEEF2] dark:border-white/[0.08] space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-[#6B7280] dark:text-[#a1a1aa]">
                      <span className="truncate">Titles Watched</span>
                      <Film className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                    </div>
                    <div className="font-['Outfit'] text-2xl font-bold text-[#111827] dark:text-[#f4f4f5] tabular-nums leading-none">
                      {insights.completedCount}
                    </div>
                    <div className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa] truncate tabular-nums">
                      {insights.watchedMoviesCount}{' '}
                      {insights.watchedMoviesCount === 1 ? 'Movie' : 'Movies'} ·{' '}
                      {insights.watchedSeriesCount} Series
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-white dark:bg-[#161820] border border-[#ECEEF2] dark:border-white/[0.08] space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-[#6B7280] dark:text-[#a1a1aa]">
                      <span className="truncate">Est. Watch Time</span>
                      <Clock className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                    </div>
                    <div className="font-['Outfit'] text-2xl font-bold text-[#111827] dark:text-[#f4f4f5] tabular-nums leading-none">
                      {insights.estWatchTimeLabel}
                    </div>
                    <div className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa] truncate">
                      Est. from runtime &amp; episodes
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-white dark:bg-[#161820] border border-[#ECEEF2] dark:border-white/[0.08] space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-[#6B7280] dark:text-[#a1a1aa]">
                      <span className="truncate">Avg. Personal Rating</span>
                      <Star className="w-3.5 h-3.5 text-[#DC2626] fill-[#DC2626] shrink-0" />
                    </div>
                    <div className="font-['Outfit'] text-2xl font-bold text-[#111827] dark:text-[#f4f4f5] tabular-nums leading-none">
                      {insights.avgRating ? `${insights.avgRating} / 10` : '—'}
                    </div>
                    <div className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa] truncate tabular-nums">
                      {insights.ratedCount > 0
                        ? `Across ${insights.ratedCount} rated ${
                            insights.ratedCount === 1 ? 'title' : 'titles'
                          }`
                        : 'Rate titles inside details'}
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-white dark:bg-[#161820] border border-[#ECEEF2] dark:border-white/[0.08] space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-[#6B7280] dark:text-[#a1a1aa]">
                      <span className="truncate">Checklist Progress</span>
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#16a34a] dark:text-[#4ade80] shrink-0" />
                    </div>
                    <div className="font-['Outfit'] text-2xl font-bold text-[#111827] dark:text-[#f4f4f5] tabular-nums leading-none">
                      {insights.checklistPct}%
                    </div>
                    <div className="space-y-1">
                      <div className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa] truncate tabular-nums">
                        {insights.completedInChecklist}/{insights.activeChecklistTotal} completed
                      </div>
                      <div className="w-full h-1.5 bg-[#f4f4f5] dark:bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#DC2626] rounded-full transition-[width] duration-500 ease-out"
                          style={{ width: `${insights.checklistPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2-Column Insights Row: Top Genres + Recent Journal & Franchise Progress */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Left: Top Genres */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#161820] border border-[#ECEEF2] dark:border-white/[0.08] space-y-3.5 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-['Outfit'] text-sm sm:text-base font-bold text-[#111827] dark:text-[#f4f4f5] flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-[#DC2626] shrink-0" />
                        <span>Top Genres</span>
                      </h3>
                      <span className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa] truncate">
                        {insights.completedCount > 0 ? 'Watched titles' : 'Tracked library'}
                      </span>
                    </div>

                    {insights.topGenres.length === 0 ? (
                      <p className="text-xs text-[#6B7280] dark:text-[#a1a1aa] py-6 text-center">
                        No genre data recorded yet.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {insights.topGenres.map(([genre, count]) => {
                          const pct = Math.min(
                            100,
                            Math.round((count / insights.topGenreDenom) * 100)
                          );
                          return (
                            <div key={genre} className="space-y-1">
                              <div className="flex items-center justify-between text-xs gap-2">
                                <span className="font-medium text-[#111827] dark:text-[#f4f4f5] truncate">
                                  {genre}
                                </span>
                                <span className="font-mono text-[11px] text-[#6B7280] dark:text-[#a1a1aa] tabular-nums shrink-0">
                                  {count} {count === 1 ? 'title' : 'titles'}
                                </span>
                              </div>
                              <div className="w-full h-2 bg-[#f4f4f5] dark:bg-white/[0.08] rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-gradient-to-r from-[#DC2626] to-[#f43f5e] rounded-full transition-[width] duration-500 ease-out"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Right: Recent Journal & Ratings + Franchise Progress */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#161820] border border-[#ECEEF2] dark:border-white/[0.08] space-y-4 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-['Outfit'] text-sm sm:text-base font-bold text-[#111827] dark:text-[#f4f4f5] flex items-center gap-2">
                        <NotebookPen className="w-4 h-4 text-[#DC2626] shrink-0" />
                        <span>Recent Journal &amp; Ratings</span>
                      </h3>
                      <span className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa] tabular-nums">
                        {insights.recentJournalEntries.length} recent
                      </span>
                    </div>

                    {insights.recentJournalEntries.length === 0 ? (
                      <p className="text-xs text-[#6B7280] dark:text-[#a1a1aa] py-5 text-center leading-relaxed">
                        Open any movie or series to give it a 1–10 score or jot down a private journal note.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {insights.recentJournalEntries.map((entry) => (
                          <button
                            key={getTitleDeepLinkSlug(entry.media)}
                            type="button"
                            onClick={() => onSelectMedia(entry.media)}
                            className="w-full text-left flex items-center gap-3 p-2 rounded-xl bg-[#f8f8fa] dark:bg-[#1c1f2a] border border-[#ECEEF2] dark:border-white/[0.07] hover:border-[#DC2626]/35 dark:hover:border-[#DC2626]/45 transition-colors cursor-pointer group min-w-0"
                          >
                            <div className="w-9 h-12 rounded-lg overflow-hidden shrink-0 border border-[#E5E7EB] dark:border-white/10">
                              <MediaPoster media={entry.media} aspect="poster" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-[#111827] dark:text-[#f4f4f5] group-hover:text-[#DC2626] dark:group-hover:text-[#fb7185] truncate transition-colors">
                                  {entry.media.title}
                                </span>
                                {entry.rating > 0 && (
                                  <span className="px-1.5 py-0.5 rounded-md bg-[#DC2626]/10 dark:bg-[#DC2626]/20 text-[10px] font-mono font-bold text-[#DC2626] dark:text-[#fca5a5] tabular-nums shrink-0">
                                    ★ {entry.rating}/10
                                  </span>
                                )}
                              </div>
                              {entry.note ? (
                                <p className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa] truncate mt-0.5 italic">
                                  “{entry.note}”
                                </p>
                              ) : (
                                <p className="text-[11px] text-[#9CA3AF] dark:text-[#71717a] mt-0.5">
                                  Rated without note
                                </p>
                              )}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Saga / Franchise Completion Strip */}
                    {insights.franchiseProgress.length > 0 && (
                      <div className="pt-3 border-t border-[#ECEEF2] dark:border-white/[0.08] space-y-2.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#a1a1aa]">
                          <Layers className="w-3.5 h-3.5 text-[#DC2626]" />
                          <span>Saga &amp; Franchise Progress</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {insights.franchiseProgress.map((f) => (
                            <div
                              key={f.id}
                              className="p-2.5 rounded-xl bg-[#f8f8fa] dark:bg-[#1c1f2a] border border-[#ECEEF2] dark:border-white/[0.07] space-y-1.5 min-w-0"
                            >
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-semibold text-[#111827] dark:text-[#f4f4f5] truncate">
                                  {f.title}
                                </span>
                                {f.isComplete ? (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold shrink-0 tabular-nums">
                                    <CheckCircle2 className="w-2.5 h-2.5" />
                                    {f.done}/{f.total}
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-mono text-[#6B7280] dark:text-[#a1a1aa] shrink-0 tabular-nums">
                                    {f.done}/{f.total}
                                  </span>
                                )}
                              </div>
                              <div className="w-full h-1.5 bg-[#e4e4e7] dark:bg-white/[0.1] rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-[width] duration-500 ease-out ${
                                    f.isComplete ? 'bg-emerald-500' : 'bg-[#DC2626]'
                                  }`}
                                  style={{ width: `${f.pct}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Two-Column Grid: Taste DNA & Viewing Journal */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-8">
            {/* Left: Genre & Taste DNA + Auteur Affinity */}
            <div className="md:col-span-6 space-y-5 sm:space-y-6">
              <div className="p-4 sm:p-6 rounded-2xl bg-[#F9FAFB] dark:bg-[#161820] border border-[#ECEEF2] dark:border-white/[0.08] space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-['Outfit'] text-base font-bold text-[#111827] dark:text-[#f4f4f5] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#E11D2E]" />
                    <span>Cinematic Taste DNA</span>
                  </h2>
                  <span className="text-xs text-[#6B7280] dark:text-[#a1a1aa]">
                    {combinedJournal.length > 0
                      ? 'Based on watched history'
                      : 'Based on saved watchlist'}
                  </span>
                </div>

                {sortedGenres.length === 0 ? (
                  <div className="py-10 text-center space-y-2">
                    <p className="text-xs text-[#6B7280] dark:text-[#a1a1aa]">
                      No genre data recorded yet.
                    </p>
                    <p className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa] max-w-sm mx-auto">
                      Mark titles as Completed or add movies and TV shows to your Watchlist to compute your authentic genre distribution.
                    </p>
                    <button
                      onClick={() => onNavigateTab('discover')}
                      className="mt-2 px-3.5 py-1.5 rounded-lg bg-[#F3F4F6] dark:bg-[#1f222d] hover:bg-[#E5E7EB] dark:hover:bg-[#272b38] border border-[#E5E7EB] dark:border-white/10 text-xs text-[#E11D2E] dark:text-[#ff8787] font-medium"
                    >
                      Explore Catalogue
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3.5 pt-2">
                    {sortedGenres.map(([genre, count]) => {
                      const percentage = Math.min(
                        100,
                        Math.round((count / totalGenreMentions) * 100)
                      );
                      return (
                        <div key={genre} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#111827] dark:text-[#f4f4f5] font-medium">{genre}</span>
                            <span className="text-[#6B7280] dark:text-[#a1a1aa] font-mono tabular-nums">
                              {count} {count === 1 ? 'title' : 'titles'} ({percentage}%)
                            </span>
                          </div>
                          <div className="w-full h-2 bg-[#F3F4F6] dark:bg-white/10 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[#E11D2E] to-[#F43F5E] rounded-full transition-all duration-500"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Auteur / Director Affinity (Computed from user's real titles) */}
              <div className="p-4 sm:p-6 rounded-2xl bg-[#F9FAFB] dark:bg-[#161820] border border-[#ECEEF2] dark:border-white/[0.08] space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-['Outfit'] text-base font-bold text-[#111827] dark:text-[#f4f4f5] flex items-center gap-2">
                    <Heart className="w-4 h-4 text-rose-700 dark:text-rose-400" />
                    <span>Director &amp; Creator Affinity</span>
                  </h2>
                  <span className="text-xs text-[#6B7280] dark:text-[#a1a1aa]">From your library</span>
                </div>

                {topDirectors.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#6B7280] dark:text-[#a1a1aa]">
                    Add or complete films in your library to see your most-watched directors.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {topDirectors.map(([directorName, info]) => (
                      <div
                        key={directorName}
                        className="p-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1c1f2a] border border-[#ECEEF2] dark:border-white/[0.08] space-y-1"
                      >
                        <div className="text-xs font-semibold text-[#111827] dark:text-[#f4f4f5]">{directorName}</div>
                        <div className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa] line-clamp-1">
                          {info.titles.join(', ')}
                        </div>
                        <div className="text-[10px] font-mono text-[#E11D2E]/90 dark:text-[#ff8787] pt-0.5 tabular-nums">
                          {info.count} {info.count === 1 ? 'title' : 'titles'} in library
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Dated Viewing Journal (watch_history) */}
            <div className="md:col-span-6 space-y-5 sm:space-y-6">
              <div className="p-4 sm:p-6 rounded-2xl bg-[#F9FAFB] dark:bg-[#161820] border border-[#ECEEF2] dark:border-white/[0.08] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div>
                    <h2 className="font-['Outfit'] text-base font-bold text-[#111827] dark:text-[#f4f4f5] flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#E11D2E]" />
                      <span>Viewing Journal &amp; Watch History</span>
                    </h2>
                    <p className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa] mt-0.5">
                      Chronological log of completed titles, watch dates &amp; personal ratings
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {onOpenImportCompleted && (
                      <button
                        type="button"
                        onClick={onOpenImportCompleted}
                        className="cm-glass-control min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#C81827] dark:text-[#ff8787] hover:text-[#991B1B] dark:hover:text-white flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#E11D2E]" />
                        <span>Import Completed List</span>
                      </button>
                    )}
                    <button
                      onClick={() => onNavigateTab('watchlist')}
                      className="min-h-[36px] px-1 text-xs text-[#E11D2E] dark:text-[#ff8787] hover:text-[#C81827] dark:hover:text-white flex items-center gap-0.5 font-medium whitespace-nowrap"
                    >
                      <span>Manage Library</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {combinedJournal.length === 0 ? (
                  <div className="py-12 text-center text-[#6B7280] dark:text-[#a1a1aa] space-y-2.5">
                    <Calendar className="w-8 h-8 mx-auto text-[#4B5563] dark:text-[#71717a] stroke-1" />
                    <p className="text-xs text-[#374151] dark:text-[#d4d4d8] font-medium">
                      Your Viewing Journal is empty
                    </p>
                    <p className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa] max-w-xs mx-auto leading-relaxed">
                      Open any movie or TV series and set its status to Completed, or import an existing completed list from a file or screenshot.
                    </p>
                    {onOpenImportCompleted && (
                      <button
                        type="button"
                        onClick={onOpenImportCompleted}
                        className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E11D2E]/10 hover:bg-[#E11D2E]/18 border border-[#E11D2E]/25 text-xs text-[#C81827] dark:text-[#ff8787] font-semibold transition-colors"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Import Completed List</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3 pt-1 max-h-[520px] overflow-y-auto pr-1">
                    {combinedJournal.map((item) => {
                      const formattedDate = item.watchedAt
                        ? String(item.watchedAt).split('T')[0]
                        : 'Logged';
                      return (
                        <div
                          key={`${item.mediaId}-${item.watchedAt}`}
                          className="p-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1c1f2a] border border-[#ECEEF2] dark:border-white/[0.08] hover:border-[#E11D2E]/30 transition-colors flex gap-3 items-start group"
                        >
                          <div
                            onClick={() => onSelectMedia(item.media)}
                            className="w-12 h-16 rounded overflow-hidden shrink-0 border border-[#E5E7EB] dark:border-white/10 cursor-pointer"
                          >
                            <MediaPoster media={item.media} aspect="poster" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <h4
                                onClick={() => onSelectMedia(item.media)}
                                className="font-semibold text-[#111827] dark:text-[#f4f4f5] group-hover:text-[#E11D2E] dark:group-hover:text-[#ff8787] transition-colors truncate cursor-pointer"
                              >
                                {item.media.title}
                              </h4>
                              <div className="flex items-center gap-2 shrink-0">
                                {item.personalRating && item.personalRating > 0 ? (
                                  <span className="font-mono text-[#E11D2E] dark:text-[#ff8787] font-semibold tabular-nums">
                                    {item.personalRating}/10 ★
                                  </span>
                                ) : null}
                                {onDeleteHistoryEntry && (
                                  <button
                                    onClick={() => onDeleteHistoryEntry(item.mediaId)}
                                    title="Remove from watch history"
                                    className="text-[#6B7280] dark:text-[#a1a1aa] hover:text-red-400 p-1 rounded transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 text-[11px] text-[#6B7280] dark:text-[#a1a1aa] mt-0.5 font-mono tabular-nums">
                              <span className="flex items-center gap-1 text-[#374151] dark:text-[#d4d4d8]">
                                <Calendar className="w-3 h-3 text-[#E11D2E]/85" />
                                Watched {formattedDate}
                              </span>
                              <span>·</span>
                              <span>{item.media.year}</span>
                              <span>·</span>
                              <span>{Math.round(item.runtimeMinutes)}m</span>
                            </div>

                            {item.reviewNotes && (
                              <p className="text-[11px] text-[#374151] dark:text-[#d4d4d8] italic line-clamp-2 mt-1.5">
                                "{item.reviewNotes}"
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Appearance Theme Selector (Always visible in Profile & Settings) */}
          <div className="cm-glass-surface rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-['Outfit'] text-base font-bold text-[#111827] dark:text-[#f4f4f5]">
                Appearance
              </h2>
              <p className="text-xs text-[#6B7280] dark:text-[#a1a1aa]">
                Choose Light Mode, Obsidian Dark Mode, or follow your device preference.
              </p>
            </div>
            <div
              role="radiogroup"
              aria-label="Color theme"
              className="inline-flex items-center p-1 rounded-xl bg-[#F3F4F6] dark:bg-[#101218] border border-[#E5E7EB] dark:border-white/10 gap-1 shrink-0 self-start sm:self-center"
            >
              {(
                [
                  { id: 'light', label: 'Light', icon: Sun },
                  { id: 'dark', label: 'Dark', icon: Moon },
                  { id: 'system', label: 'System', icon: Monitor },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setTheme(id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#222634] text-[#111827] dark:text-white shadow-xs ring-1 ring-black/5 dark:ring-white/10'
                        : 'text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 ${
                        active ? 'text-[#DC2626]' : 'text-current'
                      }`}
                    />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Account & Session Management Section */}
          {isAuthenticated && (
            <div className="cm-glass-surface rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-['Outfit'] text-base font-bold text-[#111827] dark:text-[#f4f4f5]">
                  Account &amp; Session Settings
                </h2>
                <p className="text-xs text-[#6B7280] dark:text-[#a1a1aa]">
                  Signed in as <span className="text-[#1F2937] dark:text-[#f4f4f5] font-medium">{userEmail || displayName}</span> · Manage your profile, password, and active Supabase session.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={openEditModal}
                  className="cm-glass-control min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold text-[#111827] dark:text-[#f4f4f5] flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#E11D2E]" />
                  <span>Edit Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenChangePassword
                      ? onOpenChangePassword()
                      : setIsLocalChangePasswordOpen(true)
                  }
                  className="cm-glass-control min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold text-[#111827] dark:text-[#f4f4f5] flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#E11D2E]" />
                  <span>Change Password</span>
                </button>
                {onSignOut && (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-xs font-bold text-red-800 dark:text-red-300 flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <LogOut className="w-4 h-4 text-red-700 dark:text-red-400" />
                    <span>Sign Out of CineMax</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Edit Profile Modal */}
      <AnimatePresence>
        {isEditingProfile && (
          <motion.div
            key="edit-profile-modal"
            variants={prefersReducedMotion ? reducedMotionVariants : modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="cm-glass-backdrop fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4"
          >
            <div className="fixed inset-0" onClick={() => setIsEditingProfile(false)} />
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
              className="cm-glass-panel relative z-10 w-full max-w-lg rounded-2xl overflow-hidden my-auto"
            >
              <div className="cm-glass-subbar px-6 py-4 flex items-center justify-between">
                <h3 className="font-['Outfit'] text-lg font-bold text-[#111827] dark:text-[#f4f4f5]">
                  Edit Cinephile Profile
                </h3>
                <button
                  onClick={() => setIsEditingProfile(false)}
                  className="cm-glass-control p-1.5 text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-white rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveProfile} className="p-6 space-y-4">
                {profileFormError && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
                    <span>{profileFormError}</span>
                  </div>
                )}

                {/* Profile Photo Section inside Edit Profile Modal */}
                <div className="cm-glass-surface p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-[#E11D2E] to-[#B91C1C] p-0.5 shrink-0">
                      <div className="w-full h-full rounded-xl bg-[#F5F6F8] dark:bg-[#1a1d26] flex items-center justify-center overflow-hidden">
                        {hasValidAvatar ? (
                          <img
                            src={userProfile!.avatarUrl!}
                            alt={displayName}
                            onError={() => setAvatarImageLoadFailed(true)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="font-['Outfit'] text-lg font-extrabold text-[#E11D2E]">
                            {initials}
                          </span>
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[#111827] dark:text-[#f4f4f5]">
                        Profile Picture
                      </div>
                      <div className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa]">
                        JPEG, PNG, or WebP up to 10 MB · Public avatar URL
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isUploadingAvatar || isRemovingAvatar}
                      onClick={handleTriggerFileSelect}
                      className="px-3 py-1.5 rounded-lg bg-[#E11D2E]/10 hover:bg-[#E11D2E]/18 border border-[#E11D2E]/25 text-xs font-semibold text-[#C81827] dark:text-[#ff8787] flex items-center gap-1.5 transition-colors disabled:opacity-40"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{hasValidAvatar ? 'Change Photo' : 'Upload Photo'}</span>
                    </button>
                    {hasValidAvatar && (
                      <button
                        type="button"
                        disabled={isUploadingAvatar || isRemovingAvatar}
                        onClick={handleRemoveAvatarClick}
                        className="px-2.5 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-1 transition-colors disabled:opacity-40"
                        title="Remove Profile Photo"
                      >
                        {isRemovingAvatar ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#374151] dark:text-[#d4d4d8]">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={editDisplayName}
                    onChange={(e) => setEditDisplayName(e.target.value)}
                    className="cm-glass-input w-full px-3.5 py-2 text-sm rounded-xl text-[#111827] dark:text-[#f4f4f5] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#374151] dark:text-[#d4d4d8]">
                    Username (optional, 3–30 alphanumeric/underscore)
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    placeholder="cinephile_alex"
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    className="cm-glass-input w-full px-3.5 py-2 text-sm rounded-xl text-[#111827] dark:text-[#f4f4f5] placeholder:text-slate-600 dark:placeholder:text-[#71717a] focus:outline-none font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#374151] dark:text-[#d4d4d8]">
                    Personal Bio
                  </label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    placeholder="Share your favourite movements, directors, or cinema philosophy..."
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    className="cm-glass-input w-full px-3.5 py-2 text-sm rounded-xl text-[#111827] dark:text-[#f4f4f5] placeholder:text-slate-600 dark:placeholder:text-[#71717a] focus:outline-none resize-none"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#374151] dark:text-[#d4d4d8]">
                    Preferred Genres
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {AVAILABLE_GENRES.map((genre) => {
                      const active = editGenres.includes(genre);
                      return (
                        <button
                          type="button"
                          key={genre}
                          onClick={() => toggleEditGenre(genre)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                            active
                              ? 'bg-[#E11D2E] text-white border border-[#E11D2E] font-semibold'
                              : 'cm-glass-control text-[#374151] dark:text-[#d4d4d8] hover:text-[#111827] dark:hover:text-white'
                          }`}
                        >
                          {genre}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingProfile(false);
                      if (onOpenChangePassword) {
                        onOpenChangePassword();
                      } else {
                        setIsLocalChangePasswordOpen(true);
                      }
                    }}
                    className="cm-glass-control px-3.5 py-2 rounded-xl text-xs font-semibold text-[#C81827] dark:text-[#ff8787] hover:text-[#991B1B] dark:hover:text-white flex items-center gap-1.5"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-[#E11D2E]" />
                    <span>Change Password</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(false)}
                      className="cm-glass-control px-4 py-2 rounded-xl text-xs font-medium text-[#374151] dark:text-[#d4d4d8] hover:text-[#111827] dark:hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#E11D2E] to-[#E11D2E] hover:from-[#C81827] hover:to-[#B91C1C] text-white font-bold text-xs flex items-center gap-1.5"
                    >
                      {savingProfile ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <span>Save Profile</span>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lazy-Loaded Interactive Circular Crop & Change Password Modals */}
      <Suspense fallback={null}>
        <AnimatePresence>
          {isCropModalOpen && (
            <AvatarCropModal
              key="avatar-crop-modal"
              file={selectedAvatarFile}
              isOpen={isCropModalOpen}
              isUploading={isUploadingAvatar}
              error={avatarActionError}
              bucketSetupNeeded={bucketSetupNeeded}
              onClose={() => {
                if (!isUploadingAvatar) {
                  setIsCropModalOpen(false);
                  setSelectedAvatarFile(null);
                  setAvatarActionError(null);
                }
              }}
              onConfirmUpload={handleConfirmCroppedUpload}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isLocalChangePasswordOpen && (
            <ChangePasswordModal
              key="local-change-password-modal"
              isOpen={isLocalChangePasswordOpen}
              onClose={() => setIsLocalChangePasswordOpen(false)}
              userEmail={userEmail}
            />
          )}
        </AnimatePresence>
      </Suspense>
    </div>
  );
};
