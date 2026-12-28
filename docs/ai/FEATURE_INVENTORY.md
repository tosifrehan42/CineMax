# CineMax — Feature Inventory

> **Verified Current Facts vs Pending Items:** Every feature below is mapped to verified files currently present in this repository (`2026-12-28`). Items not yet implemented in code are explicitly marked **Pending**.

## 1. Discovery & Home Hub
- **Featured Hero Spotlight** (`src/components/HeroSpotlight.tsx`): Auto-advancing cinematic banner with `IntersectionObserver` pause/resume, hover pause, trailer launch, checklist toggle, and slide indicators. Priority backdrop uses `loading="eager"`, `decoding="async"`, `fetchPriority="high"`.
- **Horizontal Poster Carousels & Top 10 Rows** (`src/components/MediaCarouselRow.tsx`, `src/components/MediaCard.tsx`, `src/components/MediaPoster.tsx`): Batched progressive rendering via `IntersectionObserver`, scroll-snap tracks, Top 10 sculpted rank numerals, quick checklist status popover (`plan_to_watch`, `watching`, `completed`, `on_hold`, `dropped`), TV episode progress bar, and TMDB `w342`/`w500` poster sizing.
- **Home Spotlight & Franchise Collections** (`src/components/HomeView.tsx`, `src/components/FranchiseModal.tsx`, `src/data/franchiseData.ts`): "You Might Like" 3-column landscape row and franchise watch-order cards with completion progress.
- **Explore / Discover View** (`src/components/DiscoverView.tsx`): Filterable browsing by category, genre, and media type.

## 2. Deterministic Search & Global Shortcuts
- **Deterministic TMDB Matching** (`src/services/mediaApi.ts`, `src/services/titleMatcher.ts`): Live metadata fetch via backend proxy (`/api/catalogue`, `/api/title/:type/:id`, `/api/tv/:id/season/:seasonNumber`) with deterministic title matching (no LLM dependency).
- **Apple Spotlight Search Overlay** (`src/components/SearchOverlay.tsx`, `z-50`): Modal search launcher triggered from Navbar, mobile bar, or keyboard shortcuts with shimmer skeleton loading and instant title jump.
- **Global Keyboard Shortcuts** (`src/App.tsx`, `src/components/Navbar.tsx`): OS-aware `⌘K` / `Ctrl+K` badge, `/` search trigger (outside inputs), and capture-phase layered `Escape` dismissal.

## 3. Title Detail Modal (`src/components/DetailModal.tsx`, `z-[60]`)
- **Responsive Fade-Blend Layout**: Full-bleed dark backdrop melting smoothly via `--cm-modal-fade-rgb` into Light (`#FFFFFF`) or Dark (`#14161E`) body; compact side-by-side header + 2-row action bar on mobile (`< 640px`) and bridging framed poster on desktop (`sm:+`).
- **Media Actions & Playback**: Trailer/teaser preview (`src/components/TrailerModal.tsx`), authorized online source playback (`src/components/OnlinePlayerModal.tsx`, `z-[75]`), watch providers in India (`src/utils/watchProviders.ts`), TV season/episode checklist, checklist status & favorite heart toggle.
- **Personal 1–10 Ratings & Private Journal Notes** (`src/hooks/useJournal.ts`): 1–10 rating selector strip and 400-character private journal note editor (`Save Note` / `Delete` / live counter / toast feedback). Persisted per scope in `localStorage` under `cinemax_journal:<userId || 'guest'>`.
- **Shareable Deep-Links** (`src/utils/deepLinks.ts`, `src/services/mediaApi.ts`): Query-parameter `?title=<movie|tv>-<id>` URLs (GitHub Pages `/CineMax/` and OAuth-param safe), browser Back button (`popstate`) handling, mobile `navigator.share` + clipboard fallback with toast confirmation.

## 4. Tools Suite (Left Sidebar & Mobile `...` Side Drawer)
Defined inside `src/components/Navbar.tsx`:
- **Surprise Me** (`src/components/SurpriseMeModal.tsx`): Random movie/TV picker.
- **Quality & Size Estimator** (`src/components/QualityFileSizeEstimator.tsx`, `src/utils/fileSizeCalculator.ts`): Download/file-size estimation utility.
- **Import Completed List** (`src/components/ImportCompletedModal.tsx`, `src/services/completedImportService.ts`, `src/services/ocrImportService.ts`): Bulk import from `.txt`, `.csv`, `.json`, pasted text, or local browser screenshot OCR (`.png`, `.jpg`, `.jpeg`, `.webp` via lazy-loaded `tesseract.js` v7.0.0 with `worker.terminate()` cleanup in `finally`).
- **Upcoming & Sync Alerts** (`src/components/Navbar.tsx`): In-app popover displaying recent/upcoming releases and sync notices.

## 5. Watchlist & Profile Watch Insights
- **Watchlist / Checklist & Episode Tracking** (`src/components/WatchlistView.tsx`): Status filters, grid & list views, TV progress indicators, and personal rating + journal note indicators.
- **Profile & Cinema Insights Dashboard** (`src/components/ProfileView.tsx`, `src/components/AvatarCropModal.tsx`): Profile editing, cropped avatar upload to Supabase Storage `avatars` bucket, and memoized **Cinema Insights** (4 KPI summary cards, Top Genres, Recent Journal & Ratings, Saga/Franchise Progress, zero-division guards, and empty state fallback).

## 6. Authentication & Cloud Sync (`src/services/supabaseClient.ts`)
- **Verified Implemented Flows**:
  - Email + Password sign-up (`signUpWithEmail`), sign-in (`signInWithEmail`), sign-out (`signOutUser`)
  - Password reset email & recovery URL token handling (`src/components/ResetPasswordScreen.tsx`, `src/components/ChangePasswordModal.tsx`)
  - Supabase PostgreSQL sync for `profiles`, `watchlist_items`, `watch_history`, and `watched_episodes` (RLS-protected)
  - Offline sync queue & cache (`src/services/offlineSyncQueue.ts`, `src/services/offlineCacheService.ts`)
  - Admin dashboard (`src/components/AdminDashboardView.tsx`, `src/services/adminApi.ts`, `src/server/adminHandler.ts`) gated by `CINEMAX_ADMIN_USER_ID`
- **Pending / Not Yet Implemented in Current Code**:
  - Direct Google OAuth sign-in
  - Email 6-digit OTP sign-in
  - Mobile `+91` SMS OTP sign-in
  - Direct Supabase cloud sync of `useJournal` notes (`cinemax_journal:*` currently lives in `localStorage`; `supabase/schema.sql` already includes `personal_rating`, `notes`, and `review_notes` columns)

## 7. Reliability, Performance & PWA Polish
- **Shimmer Skeleton Loaders** (`src/components/ui/Skeletons.tsx`): Light & Dark matching shimmer skeletons (`.cm-skeleton-light`).
- **Unified Toast System** (`src/components/ui/ToastProvider.tsx`, `z-[80]`): Non-blocking notifications with optional Undo actions.
- **Empty States & Cold-Start Handling** (`src/components/ui/EmptyState.tsx`, `src/components/OfflineStatusBanner.tsx`): Actionable empty states and Render cold-start slow/retry banner.
- **Top-Level Error Boundary** (`src/components/ErrorBoundary.tsx`): Prevents white-screen crashes; includes copyable error details & reload.
- **PWA & Runtime Caching** (`vite.config.ts`, `src/hooks/usePWAStatus.ts`): Auto-update service worker, precached app shell & icons, `NetworkOnly` for `/api/search`, `/api/admin`, and `*.supabase.co`, `NetworkFirst` (4s timeout, 40 entries, 6h) for `/api/catalogue.*`, `CacheFirst` for fonts & posters.
- **Image Tier & Decode Hygiene** (`src/components/MediaPoster.tsx`): Posters capped at `w342`/`w500` (no `w780`/`original`), backdrops `w780`/`w1280`, `decoding="async"` across posters/backdrops/thumbnails, `loading="lazy"` on non-hero imagery.
