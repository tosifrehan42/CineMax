# CineMax — Architecture Decision Records (ADRs)

> Captures **why** key architectural and product decisions were made so future contributors and AI assistants do not accidentally regress them.

## ADR-001: Remove Gemini SDK in Favor of Deterministic TMDB Matching & Local OCR
- **Decision:** Remove `@google/genai` runtime usage; rely on deterministic TMDB search/matching (`src/services/titleMatcher.ts`, `src/services/mediaApi.ts`) and local client-side OCR (`src/services/ocrImportService.ts` using lazy-loaded `tesseract.js` v7.0.0).
- **Why:** Eliminates LLM latency, cost, and API key exposure risks while ensuring repeatable title matching and privacy-preserving screenshot imports (images are never uploaded to a server).
- **Guardrail:** Do not re-add AI chatbots, assistants, or Gemini calls unless explicitly requested.

## ADR-002: Consolidate Utility Tools into Left Sidebar & Mobile `...` Drawer
- **Decision:** House all 4 utility tools (`Surprise Me`, `Quality & Size Estimator`, `Import Completed List`, `Upcoming & Sync Alerts`) inside the permanent desktop left sidebar and the mobile `...` side drawer (`src/components/Navbar.tsx`) rather than floating bottom widgets.
- **Why:** Keeps content rows unobstructed on both desktop and mobile while keeping every tool 1 tap/click away.

## ADR-003: Desktop Viewport-Locked Framed Shell with Independent Scrolling
- **Decision:** On desktop (`lg:`), lock the outer canvas to `h-dvh overflow-hidden` with a rounded shell (`.cm-light-shell`) containing two independent scroll panes: `.cm-sidebar-scroll` and `.cm-main-scroll`.
- **Why:** Delivers a crisp, native-feeling editorial dashboard shell without losing sidebar access when scrolling long home/discover carousels. Mobile (`< lg`) retains normal edge-to-edge scrolling with hidden right-edge scrollbar and `--cm-safe-top` clearance.

## ADR-004: Query-Parameter `?title=` Deep-Links Instead of Pathname Routing
- **Decision:** Encode shareable title URLs as `?title=<movie|tv>-<id>` on the existing `window.location.pathname` (`src/utils/deepLinks.ts`) instead of pushing fake pathnames like `/movie/123`.
- **Why:** CineMax is hosted on GitHub Pages under `/CineMax/`, where fake pathnames 404 on reload or direct share. Query parameters preserve SPA routing and avoid stripping or conflicting with Supabase Auth OAuth query/hash parameters (`code`, `state`, `access_token`, `refresh_token`).

## ADR-005: Strict Visual Freeze & Banned Animation Lag Patterns
- **Decision:** Ban blocking `AnimatePresence mode="wait"` on main views, per-card JS pointer 3D tilt, `useMotionValue`/`useSpring` carousel card animations, `whileInView` horizontal carousel staggers, and global `* { transition: all }` rules. Centralize media-query motion preferences in `useCinematicMotion()` (`src/utils/motionSystem.ts`).
- **Why:** Preserves crisp 60fps-oriented compositor-only motion (`transform`, `opacity`) across mid-range Android devices and prevents scroll jitter on horizontal carousels. During under-the-hood optimization passes (e.g., Priority 4), enforce a 100% visual freeze.

## ADR-006: Dual Light/Dark Theme with Cinema Red Accent & Synchronized Modal Fade
- **Decision:** Use Tailwind v4 class-driven dark mode (`@custom-variant dark`) with Light Mode as default, Obsidian Dark Mode (`#090A0E` / `#111218` / `#161820`), signature Cinema Red (`#DC2626` / `#E11D2E`), and a shared `--cm-modal-fade-rgb` CSS variable (`255, 255, 255` Light / `20, 22, 30` Dark) driving `DetailModal`'s hero-to-body gradient melt (`.cm-detail-hero-fade`).
- **Why:** Keeps Light Mode crisp and editorial, Obsidian Dark Mode cohesive, and guarantees zero harsh horizontal seam between the dark hero artwork and the details body in both themes.

## ADR-007: Service Worker Freshness & Version-Locked OCR Defaults
- **Decision:** Keep `/api/catalogue.*` on `NetworkFirst` (4s timeout, 40 entries, 6h) instead of 7-day `StaleWhileRevalidate`, force `NetworkOnly` on `/api/search`, `/api/admin`, and `*.supabase.co`, and omit hardcoded CDN overrides in `ocrImportService.ts` so `tesseract.js@7.0.0` loads its own matching worker/core assets.
- **Why:** Prevents stale catalogue/auth responses and eliminates version-mismatch worker failures (previously hardcoded v5 CDN paths against installed v7).

## ADR-008: Base-Path-Safe Brand Assets & Secret-Free `docs/ai/` Context
- **Decision:** Prefix `index.html` favicon/touch-icon paths with `%BASE_URL%`, serve real PNGs for iOS/PWA/OG social cards (`og-preview.png` at `1200×630` pointing to `https://tosifrehan42.github.io/CineMax/og-preview.png`), and maintain 6 verified, secret-free Markdown context files in `docs/ai/`.
- **Why:** Prevents broken `/favicon.svg` 404s on GitHub Pages `/CineMax/`, satisfies WhatsApp/X/Telegram PNG preview requirements, and enables reliable cross-session AI onboarding with zero credential leaks.
