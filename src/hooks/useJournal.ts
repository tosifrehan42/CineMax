import { useCallback, useEffect, useState } from 'react';
import { MediaItem } from '../types';
import { getTitleDeepLinkSlug } from '../utils/deepLinks';

export interface JournalEntry {
  key: string;
  mediaId: string;
  mediaType: MediaItem['type'];
  title?: string;
  rating?: number; // 1–10
  note?: string; // max 400 chars
  updatedAt: string; // ISO string
  mediaSnapshot?: MediaItem;
}

export type JournalMap = Record<string, JournalEntry>;

const JOURNAL_STORAGE_PREFIX = 'cinemax_journal:';
export const MAX_JOURNAL_NOTE_LENGTH = 400;

const EMPTY_JOURNAL: JournalMap = {};

function getStorageKey(userId?: string | null): string | null {
  const scope = userId && userId.trim() ? userId.trim() : '';
  if (!scope) return null;
  return `${JOURNAL_STORAGE_PREFIX}${scope}`;
}

function readJournalFromStorage(userId?: string | null): JournalMap {
  if (typeof window === 'undefined') return EMPTY_JOURNAL;
  const key = getStorageKey(userId);
  if (!key) return EMPTY_JOURNAL;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return EMPTY_JOURNAL;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return EMPTY_JOURNAL;
    }
    return parsed as JournalMap;
  } catch {
    return EMPTY_JOURNAL;
  }
}

function writeJournalToStorage(userId: string | null | undefined, map: JournalMap): void {
  if (typeof window === 'undefined') return;
  const key = getStorageKey(userId);
  if (!key) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function useJournal(userId?: string | null) {
  const [entries, setEntries] = useState<JournalMap>(() => readJournalFromStorage(userId));

  // Reload scoped journal whenever active user changes (sign-in / sign-out)
  useEffect(() => {
    setEntries(readJournalFromStorage(userId));
  }, [userId]);

  const persist = useCallback(
    (updater: (prev: JournalMap) => JournalMap) => {
      if (!userId || !userId.trim()) return;
      setEntries((prev) => {
        const next = updater(prev);
        writeJournalToStorage(userId, next);
        return next;
      });
    },
    [userId]
  );

  const getEntry = useCallback(
    (media: Pick<MediaItem, 'id' | 'type'>): JournalEntry | undefined => {
      const key = getTitleDeepLinkSlug(media);
      return entries[key] || entries[`${media.type}-${media.id}`];
    },
    [entries]
  );

  const setRating = useCallback(
    (media: MediaItem, rating: number) => {
      const key = getTitleDeepLinkSlug(media);
      const validRating =
        Number.isFinite(rating) && rating >= 1 && rating <= 10
          ? Math.round(rating)
          : undefined;

      persist((prev) => {
        const existing = prev[key];
        const cleanNote = (existing?.note || '').trim();
        if (!validRating && !cleanNote) {
          const next = { ...prev };
          delete next[key];
          return next;
        }
        return {
          ...prev,
          [key]: {
            key,
            mediaId: media.id,
            mediaType: media.type,
            title: media.title,
            rating: validRating,
            note: cleanNote || undefined,
            updatedAt: new Date().toISOString(),
            mediaSnapshot: media,
          },
        };
      });
    },
    [persist]
  );

  const setNote = useCallback(
    (media: MediaItem, note: string) => {
      const key = getTitleDeepLinkSlug(media);
      const cleanNote = (note || '').trim().slice(0, MAX_JOURNAL_NOTE_LENGTH);

      persist((prev) => {
        const existing = prev[key];
        const validRating =
          existing?.rating && existing.rating >= 1 && existing.rating <= 10
            ? existing.rating
            : undefined;
        if (!cleanNote && !validRating) {
          const next = { ...prev };
          delete next[key];
          return next;
        }
        return {
          ...prev,
          [key]: {
            key,
            mediaId: media.id,
            mediaType: media.type,
            title: media.title,
            rating: validRating,
            note: cleanNote || undefined,
            updatedAt: new Date().toISOString(),
            mediaSnapshot: media,
          },
        };
      });
    },
    [persist]
  );

  const deleteNote = useCallback(
    (media: MediaItem) => {
      setNote(media, '');
    },
    [setNote]
  );

  return {
    entries,
    getEntry,
    setRating,
    setNote,
    deleteNote,
  };
}
