# CineMax — Project Overview

> **Scope & Verification:** Generated directly from repository files on `2026-12-28`. Contains **zero secrets, keys, tokens, or credentials**.

## Product Purpose
**CineMax** is a movie and TV series **Discovery, Checklist & Journal** web application (with PWA offline support and a Capacitor Android wrapper). Users discover trending titles and curated franchise watch orders, search TMDB deterministically, track watchlist statuses and TV episode progress, write personal 1–10 ratings and private journal notes, and estimate media download sizes.

## Verified URLs & Identifiers
| Resource | Value |
| --- | --- |
| GitHub Repository | `https://github.com/tosifrehan42/CineMax` |
| Live Web App (GitHub Pages) | `https://tosifrehan42.github.io/CineMax/` |
| Backend API (Render) | `https://cinemax-kxpv.onrender.com` |
| Backend Health Check | `GET /healthz` (and `GET /api/status`) |
| Android Package ID (`capacitor.config.ts`) | `in.vertexstudios.cinemax` |
| Android App Name | `CineMax` |

## Verified Tech Stack (`package.json`)
| Layer | Package | Version |
| --- | --- | --- |
| UI Library | `react` / `react-dom` | `^19.0.1` |
| Language | `typescript` | `^7.0.2` |
| Build & Dev | `vite` / `@vitejs/plugin-react` | `^8.3.0` / `^6.1.1` |
| PWA | `vite-plugin-pwa` | `^2.0.0` |
| Styling | `tailwindcss` / `@tailwindcss/vite` | `^4.3.3` |
| Motion | `motion` | `^12.23.24` |
| Icons | `lucide-react` | `^0.546.0` |
| Backend Server | `express` / `tsx` / `dotenv` | `^4.21.2` / `^4.21.0` / `^17.2.3` |
| Runtime & Lockfile | Bun (`bun.lock`) | CI: `oven-sh/setup-bun@v2` (`latest`) |
| Auth & Database | `@supabase/supabase-js` | `^2.118.0` |
| Client OCR | `tesseract.js` | `^7.0.0` |
| Native Android | `@capacitor/core`, `@capacitor/cli`, `@capacitor/android` | `^8.5.3` |

*Legacy Note:* `metadata.json` still lists `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` and `.env.example` contains a commented `GEMINI_API_KEY` entry, but `@google/genai` is **not** installed and `GEMINI_API_KEY` is **not** used in `src/` or `server.ts`.

## Repository Architecture Map
```text
/
├── index.html                  # SEO, Open Graph, Twitter Card, JSON-LD, sync theme-init script
├── vite.config.ts              # Vite base path (/CineMax/ in prod build, / in dev), VitePWA & Workbox caching
├── capacitor.config.ts         # Capacitor Android config (in.vertexstudios.cinemax, webDir: dist)
├── server.ts                   # Express backend proxy (/healthz, /api/*) & dev Vite middleware
├── package.json                # Dependencies and npm/bun scripts
├── public/                     # Static icons (favicon.svg, icon.svg, apple-touch-icon.png, pwa-*.png, og-preview.png)
├── scripts/
│   ├── generate-android-icons.mjs  # Pure Node PNG generator for Android mipmap icons
│   └── verify-smart-search.ts      # Search verification script
├── supabase/
│   ├── schema.sql              # profiles, watchlist_items, watch_history, watched_episodes, admin_audit_logs, avatars bucket
│   ├── admin_audit_logs_migration.sql
│   ├── avatars_storage_setup.sql
│   └── functions/              # Supabase Edge Functions
├── .github/workflows/
│   ├── deploy.yml              # GitHub Pages build & deploy (VITE_BASE_PATH=/CineMax/)
│   └── android-apk.yml         # Capacitor Android Debug & optional signed Release APK build
├── docs/ai/                    # Permanent secret-free AI onboarding context (this directory)
└── src/
    ├── main.tsx                # App entry point (ErrorBoundary, ToastProvider, ThemeProvider)
    ├── App.tsx                 # Root shell, state, keyboard shortcuts, deep-link sync, view routing
    ├── index.css               # Tailwind v4 tokens, Light/Dark themes, motion & scrollbar rules
    ├── types/index.ts          # Shared TypeScript interfaces and watch status enums
    ├── data/                   # Bundled fallback/curated data (mediaData, franchiseData, verifiedTrailers, onlinePlaybackSources)
    ├── hooks/                  # useTheme, useJournal, usePWAStatus
    ├── services/               # mediaApi, titleMatcher, supabaseClient, adminApi, completedImportService, ocrImportService, offlineCacheService, offlineSyncQueue
    ├── utils/                  # deepLinks, fileSizeCalculator, mediaIntegrity, motionSystem, watchProviders
    ├── server/adminHandler.ts  # Shared admin request logic
    └── components/             # Feature views, modals, Navbar, MediaPoster, MediaCard, ui/ primitives
```

## Required Environment Variable Names (No Values)
### Client Build-Time (`VITE_*` — public by design, never store secrets here)
- `VITE_API_BASE_URL` — External backend base URL (defaults to `https://cinemax-kxpv.onrender.com` in GitHub Actions builds)
- `VITE_BASE_PATH` — Asset base path (`/CineMax/` for GitHub Pages, `/` for local dev & Android)
- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — Supabase public anonymous client key
- `VITE_TMDB_API_KEY` — Optional public TMDB v3 fallback key for static hosts without a backend
- `VITE_PASSWORD_RESET_REDIRECT_URL` — Optional explicit redirect URL for password recovery

### Server-Side Only (`server.ts` / Render / Supabase Edge Functions)
- `TMDB_API_KEY` / `TMDB_READ_ACCESS_TOKEN` — Live TMDB metadata proxy credentials
- `YOUTUBE_DATA_API_KEY` — Optional official-channel trailer/source discovery
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — Backend Supabase access (never expose `service_role` to clients)
- `CINEMAX_ADMIN_USER_ID` — Server-side allowlist of admin Supabase user UUID(s)
- `CORS_ALLOWED_ORIGINS` — Optional CORS allowlist override
- `PORT`, `NODE_ENV`, `APP_URL` — Runtime server configuration
