import { MediaItem, MediaType } from '../types';
import { extractCanonicalTmdbIdentity } from './mediaIntegrity';

export const TITLE_QUERY_PARAM = 'title';

/**
 * Auth/OAuth params that must never be leaked into a shared URL
 * and must always be preserved untouched in the live browser URL.
 */
const TRANSIENT_AUTH_PARAMS = [
  'code',
  'state',
  'access_token',
  'refresh_token',
  'expires_in',
  'expires_at',
  'provider_token',
  'provider_refresh_token',
  'token_hash',
  'type',
  'error',
  'error_code',
  'error_description',
] as const;

export interface ParsedTitleDeepLink {
  mediaType: MediaType;
  tmdbId: number | null;
  mediaId: string;
  rawId: string;
  rawSlug: string;
}

/**
 * Builds the canonical query slug for a title:
 * e.g. `movie-693134`, `tv-95396`, or `<type>-<id>` for non-TMDB entries.
 */
export function getTitleDeepLinkSlug(
  media: Pick<MediaItem, 'id' | 'type'>
): string {
  const canonical = extractCanonicalTmdbIdentity(media.id, media.type);
  if (canonical) {
    return `${canonical.mediaType}-${canonical.tmdbId}`;
  }
  return `${media.type}-${media.id}`;
}

/**
 * Parses `?title=<movie|tv>-<id>` safely from a URL search string.
 */
export function parseTitleDeepLink(search: string): ParsedTitleDeepLink | null {
  try {
    const params = new URLSearchParams(search || '');
    const raw = (params.get(TITLE_QUERY_PARAM) || '').trim();
    if (!raw || raw.length > 140) return null;

    const match = raw.match(/^(movie|tv)-(.+)$/i);
    if (!match) return null;

    const mediaType: MediaType = match[1].toLowerCase() === 'tv' ? 'tv' : 'movie';
    const rawId = match[2].trim();
    if (!rawId || !/^[a-zA-Z0-9_-]{1,80}$/.test(rawId)) return null;

    if (/^\d+$/.test(rawId)) {
      const tmdbId = parseInt(rawId, 10);
      if (!Number.isFinite(tmdbId) || tmdbId <= 0) return null;
      return {
        mediaType,
        tmdbId,
        mediaId: `tmdb-${mediaType}-${tmdbId}`,
        rawId,
        rawSlug: `${mediaType}-${tmdbId}`,
      };
    }

    return {
      mediaType,
      tmdbId: null,
      mediaId: rawId,
      rawId,
      rawSlug: `${mediaType}-${rawId}`,
    };
  } catch {
    return null;
  }
}

/**
 * Checks whether a MediaItem matches a parsed deep-link (by exact ID or canonical TMDB ID).
 */
export function mediaMatchesDeepLink(
  media: Pick<MediaItem, 'id' | 'type'>,
  deepLink: ParsedTitleDeepLink
): boolean {
  if (media.id === deepLink.mediaId || media.id === deepLink.rawId) {
    return true;
  }
  if (deepLink.tmdbId !== null) {
    const canonical = extractCanonicalTmdbIdentity(media.id, media.type);
    if (
      canonical &&
      canonical.mediaType === deepLink.mediaType &&
      canonical.tmdbId === deepLink.tmdbId
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Updates ONLY the `?title=` query param on the live browser URL while preserving
 * the exact `pathname` (GitHub Pages `/CineMax/` safe), all unrelated query params
 * (including Supabase OAuth params), and `window.location.hash`.
 */
export function updateUrlTitleParam(
  slug: string | null,
  mode: 'push' | 'replace' = 'push'
): void {
  if (typeof window === 'undefined') return;
  try {
    const currentUrl = new URL(window.location.href);
    if (slug) {
      currentUrl.searchParams.set(TITLE_QUERY_PARAM, slug);
    } else {
      currentUrl.searchParams.delete(TITLE_QUERY_PARAM);
    }

    const nextRelative = `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`;
    const liveRelative = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextRelative === liveRelative) return;

    const existingState =
      window.history.state && typeof window.history.state === 'object'
        ? window.history.state
        : {};
    const nextState = { ...existingState, titleSlug: slug };

    if (mode === 'replace') {
      window.history.replaceState(nextState, '', nextRelative);
    } else {
      window.history.pushState(nextState, '', nextRelative);
    }
  } catch {
    // Ignore history API errors in restricted environments
  }
}

/**
 * Constructs a clean canonical shareable URL for a title, preserving the exact
 * GitHub Pages base pathname (e.g. `/CineMax/`) while stripping transient auth params.
 */
export function buildShareableTitleUrl(
  media: Pick<MediaItem, 'id' | 'type'>
): string {
  if (typeof window === 'undefined') return '';
  try {
    const shareUrl = new URL(window.location.href);
    for (const key of TRANSIENT_AUTH_PARAMS) {
      shareUrl.searchParams.delete(key);
    }
    if (
      shareUrl.hash &&
      /(access_token|refresh_token|error_description|type=recovery)/i.test(
        shareUrl.hash
      )
    ) {
      shareUrl.hash = '';
    }
    shareUrl.searchParams.set(TITLE_QUERY_PARAM, getTitleDeepLinkSlug(media));
    return shareUrl.toString();
  } catch {
    return window.location.href;
  }
}
