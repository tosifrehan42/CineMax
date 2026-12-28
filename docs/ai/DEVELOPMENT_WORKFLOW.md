# CineMax — Development Workflow

> Verified against `package.json`, `vite.config.ts`, `.github/workflows/deploy.yml`, `.github/workflows/android-apk.yml`, and `server.ts` (`2026-12-28`).

## 1. Local Environment & Commands
Primary package manager: **Bun** (lockfile: `bun.lock`).

| Command | Action |
| --- | --- |
| `bun install --frozen-lockfile` | Install exact locked dependencies (matches CI) |
| `bun run dev` | Run Express + Vite dev middleware via `tsx server.ts` (port `3000`, `VITE_BASE_PATH=/`) |
| `bun run lint` | Run TypeScript type check (`tsc --noEmit`) |
| `bun run build` | Production Vite build (defaults to `VITE_BASE_PATH=/CineMax/`) |
| `bun run start` | Start Express production server (`tsx server.ts`) |
| `bun run preview` | Preview built `dist/` locally via Vite |
| `bun run build:android:web` | Build web bundle with `VITE_BASE_PATH=/` and Render backend URL for Capacitor |
| `bun run icons:android` | Run `node scripts/generate-android-icons.mjs` for Android mipmap PNGs |
| `bun run cap:sync` | Sync `dist/` into `android/` via Capacitor CLI |
| `bun run android:prepare` | Build Android web bundle, sync Capacitor, and regenerate Android icons |

*Windows PowerShell Note:* If PowerShell execution policy blocks `npm` scripts (`npm.ps1`), use `npm.cmd` (or invoke `bun` directly).

## 2. Standard AI-Assisted Workflow
1. **Design / Task Discovery**: Inspect real repository files first before proposing or writing code.
2. **Prompt Engineering**: Define explicit scope locks, guardrails, and acceptance criteria.
3. **Implementation**: Make minimal, surgical edits (e.g., via Google AI Studio Build or editor).
4. **QA Review**: Verify `tsc --noEmit` (`lint`) and production `vite build` pass with zero errors, and confirm no unintended visual/feature regressions.
5. **Local Preview**: Check desktop (`lg:`), mobile (`< 640px`), Light Mode, and Dark Mode.
6. **Authorized Git Commit / Push**: Commit and push to `main` **only after explicit user authorization**.

## 3. Hosting & CI/CD Pipelines
### GitHub Pages (`.github/workflows/deploy.yml`)
- Triggers on push to `main` / `master` or manual `workflow_dispatch`.
- Runs `bun install --frozen-lockfile` → `bun run lint` → `bun run build` with:
  - `VITE_BASE_PATH: '/CineMax/'`
  - `VITE_API_BASE_URL`: secret or default `https://cinemax-kxpv.onrender.com`
  - `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` from GitHub Actions secrets
- Verifies `dist/index.html` references compiled `/CineMax/assets/*.js` and `.css` (never raw `/src/main.tsx`), copies `index.html` → `404.html`, creates `dist/.nojekyll`, and deploys to GitHub Pages.

### Render Backend (`server.ts`)
- Serves Express API proxy routes (`/api/catalogue`, `/api/title/:type/:id`, `/api/tv/:id/season/:seasonNumber`, `/api/trailer/:type/:id`, `/api/online-sources/:type/:id`, `/api/admin/users`) and static assets when deployed.
- Health check endpoint: `GET /healthz` (plus `GET /api/status`).
- Free-tier cold starts are handled gracefully client-side via a non-blocking slow-start notice and retry card (`HomeView.tsx`, `OfflineStatusBanner.tsx`).

### Android APK (`.github/workflows/android-apk.yml`)
- Triggers on push to `main` / `master`, `v*` tags, or `workflow_dispatch`.
- Uses Bun + Node 22 + JDK 21 (Temurin).
- Builds web bundle with `VITE_BASE_PATH='/'`, verifies root `/assets/` paths, runs `bunx cap sync android`, executes `node scripts/generate-android-icons.mjs`, and builds `CineMax-debug.apk`.
- When all four signing secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) are configured, also builds and verifies `CineMax-release-signed.apk` and attaches APKs to GitHub Releases on `v*` tags.

## 4. Non-Negotiable Guardrails
- **Preserve Existing Features**: Never remove working features, tools, shortcuts, or persistence logic during refactors or polish passes.
- **Visual Freeze During Optimizations**: Under-the-hood performance/cache/hygiene passes must not alter colors, shadows, blurs, spacing, or animations.
- **Git Safety**: Never commit, push, force-push, or modify `main` without explicit authorization.
- **Secret Hygiene**: Zero API keys, tokens, passwords, or service role keys in git, client bundles (`VITE_*`), or `docs/ai/*.md`.
