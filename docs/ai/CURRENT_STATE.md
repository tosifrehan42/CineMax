# CineMax — Current State Snapshot

> **Snapshot Date:** `2026-12-28`
> **Git Status Note:** Edits completed in this AI Studio workspace are **not yet committed or pushed** to GitHub `main` until explicitly authorized.

## Verified Workspace Status
| Priority | Scope | Status |
| --- | --- | --- |
| Core & Redesign | Desktop framed shell, left sidebar Tools, mobile `...` drawer, Light + Obsidian Dark theme, `DetailModal` fade-blend + compact mobile layout, micro-interactions | Implemented in workspace |
| Priority 1 | Shimmer skeletons (`Skeletons.tsx`), unified Toasts w/ Undo (`ToastProvider.tsx`), `EmptyState.tsx`, Render cold-start retry, top-level `ErrorBoundary.tsx` | Implemented & verified |
| Priority 2 | Shareable `?title=<movie\|tv>-<id>` deep-links (`deepLinks.ts`), `fetchTitleByDeepLink`, global shortcuts (`Ctrl/⌘+K`, `/`, layered `Escape`) | Implemented & verified |
| Priority 3 | Personal 1–10 ratings & 400-char journal notes (`useJournal.ts`, `DetailModal.tsx`), `WatchlistView.tsx` indicators, `ProfileView.tsx` Cinema Insights dashboard | Implemented & verified |
| Priority 4 | TMDB poster `w342`/`w500` cap + `decoding="async"`, `vite.config.ts` `NetworkFirst`/`NetworkOnly` SW rules, `tesseract.js@7.0.0` default CDN fix, `LiquidTabBubble.tsx` hidden guard | Implemented & verified (100% visual freeze) |
| Priority 5 | Branded Cinema Red icons (`favicon.svg`, `icon.svg`, `apple-touch-icon.png`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`), `og-preview.png` (1200×630), SEO/OG/Twitter/JSON-LD in `index.html`, `docs/ai/*.md` | Implemented & verified |

### Build & Typecheck Status
- `tsc --noEmit` (`bun run lint`): Passing (0 errors) prior to this doc write; re-run after Priority 5 edits.
- `vite build`: Passing cleanly prior to this doc write; re-run after Priority 5 edits.
- `package.json` and `bun.lock`: Unchanged.

## Pending Manual Setup & External Verification
The following items **cannot** be completed or verified inside this local code workspace alone and require external dashboard setup or real-device checks after authorized deploy:

### Supabase Dashboard Setup
- Apply `supabase/schema.sql`, `supabase/avatars_storage_setup.sql`, and `supabase/admin_audit_logs_migration.sql` (if not already applied on the active Supabase project).
- Configure `CINEMAX_ADMIN_USER_ID` and `SUPABASE_SERVICE_ROLE_KEY` as server-side / Edge Function secrets only.
- **Not yet wired in client code (`src/services/supabaseClient.ts`)**: Direct Google OAuth, Email 6-digit OTP (`{{ .Token }}` template), and Mobile `+91` SMS OTP (if desired, implement client auth flows first, then configure OAuth Client ID/Secret, Redirect URLs, Email template, and SMS provider/test numbers in Supabase Dashboard).
- **Cloud Journal Sync (optional enhancement)**: `useJournal` currently persists personal ratings & notes per user/guest in `localStorage` (`cinemax_journal:<userId|guest>`). Syncing directly to `watchlist_items.notes` / `watch_history.review_notes` is not yet wired.

### Real-Device & Post-Deploy Checks
- Push authorized changes to `main` so GitHub Actions deploys `/CineMax/` and builds the Android APK.
- Verify WhatsApp / Telegram / X / Instagram link preview renders `https://tosifrehan42.github.io/CineMax/og-preview.png` cleanly.
- Test shareable `?title=movie-693134` / `?title=tv-95396` deep-links on cold load and browser Back button under `/CineMax/`.
- Verify Android Capacitor APK (`in.vertexstudios.cinemax`) edge-to-edge `--cm-safe-top` clearance, mobile search tap flow, and PWA install icon rendering.
- **Optional Brand Polish**: `scripts/generate-android-icons.mjs` still generates legacy obsidian/gold `CM` mipmap icons for native Android builds; update it when ready to match the Cinema Red web/PWA mark.
- **Cleanup Note**: `src/components/LiquidTabBubble.tsx` is currently unused in `src/`, and `metadata.json` / `.env.example` still contain legacy Gemini references even though `@google/genai` is removed.
