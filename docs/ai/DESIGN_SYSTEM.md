# CineMax — Design System

> Verified directly from `src/index.css`, `src/utils/motionSystem.ts`, `index.html`, and active components (`2026-12-28`).

## 1. Dual Theme System (Tailwind CSS v4)
Dark mode is class-driven via `@custom-variant dark (&:where(.dark, .dark *));` in `src/index.css`, persisted under `localStorage['cinemax-theme']` (`light` | `dark` | `system`), and applied synchronously in `index.html` before first paint to prevent theme flashes.

### Light Mode (Default)
| Token / Role | Value |
| --- | --- |
| Canvas / Backdrop (`--cm-canvas` / `--cm-backdrop`) | `#EAECEF` |
| Shell Surface (`--cm-shell` / `--cm-shell-bg`) | `#F5F6F8` |
| Card / Surface (`--cm-surface`) | `#FFFFFF` |
| Subtle Surface (`--cm-surface-subtle`) | `#F3F4F6` |
| Border / Strong Border | `#E5E7EB` / `#D1D5DB` |
| Primary Ink (`--cm-ink` / `--cm-text-primary`) | `#111827` / `#18181B` |
| Secondary / Muted Ink | `#4B5563` / `#6B7280` / `#71717A` |
| Detail Modal Fade RGB (`--cm-modal-fade-rgb`) | `255, 255, 255` |

### Obsidian Dark Mode (`.dark`)
| Token / Role | Value |
| --- | --- |
| Canvas / Backdrop (`--cm-backdrop` / `--cm-canvas`) | `#090A0E` |
| Shell Surface (`--cm-shell` / `--cm-shell-bg`) | `#111218` |
| Sidebar Surface (`.dark .cm-light-sidebar`) | `#14161E` |
| Card / Surface (`--cm-surface`) | `#161820` |
| Subtle Surface (`--cm-surface-subtle`) | `#1F222D` |
| Border / Strong Border | `rgba(255, 255, 255, 0.09)` / `rgba(255, 255, 255, 0.16)` |
| Primary / Secondary / Muted Ink | `#F4F4F5` / `#D4D4D8` / `#A1A1AA` |
| Detail Modal Fade RGB (`--cm-modal-fade-rgb`) | `20, 22, 30` |

## 2. Brand & Semantic Accent Palette
- **Signature Cinema Red**: `#DC2626` (Dark mode `--cm-accent`, icons, primary CTAs) / `#E11D2E` (Light mode `--cm-accent`)
- **Accent Hover / Error Crimson**: `#B91C1C` / `#C81525`
- **Watched / Verified Status**: Emerald (`emerald-600` / `#16A34A` semantic convention)
- **Watching Status**: Sky (`sky-600`)
- **Typography**: `Plus Jakarta Sans` (body/UI), `Outfit` (display titles inside modals & profile headers), loaded via Google Fonts in `index.html`.

## 3. Layout Architecture
- **Desktop (`lg:` / `>= 1024px`)**:
  - Viewport-locked outer frame (`lg:h-dvh lg:overflow-hidden`) containing a rounded shell (`max-w-[1520px]`, `lg:rounded-[30px]`, `.cm-light-shell`).
  - Independent internal scroll containers: permanent left sidebar (`w-[228px] xl:w-[244px]`, `.cm-sidebar-scroll`) housing primary navigation, **Tools** (all 4 tools), and **Continue Watching**; main content pane (`.cm-main-scroll`).
- **Mobile & Tablet (`< 1024px`)**:
  - Edge-to-edge native scrolling layout with `--cm-safe-top: env(safe-area-inset-top, 0px)` clearance (zeroed at `lg:`).
  - Floating bottom navigation dock, compact top bar, `...` side drawer containing all 4 Tools + Continue Watching, and hidden right-edge vertical scrollbar (`display: none` / `scrollbar-width: none`).

## 4. Motion Standards (`src/utils/motionSystem.ts`)
- **Primary Easing Curve**: `[0.22, 1, 0.36, 1]` (`CINEMATIC_EASE`, `--cm-ease`)
- **Exit Easing Curve**: `[0.4, 0, 1, 1]` (`CINEMATIC_EXIT_EASE`)
- **Durations**: `micro: 0.16s`, `fast: 0.18s`, `normal: 0.24s`, `slow: 0.36s`, `hero: 0.55s`
- **Reduced Motion**: Shared singleton `useCinematicMotion()` store (`useSyncExternalStore`) listens once to `prefers-reduced-motion`, viewport width, and fine pointer hover.
- **Strictly Banned Lag Patterns**:
  - Blocking `AnimatePresence mode="wait"` around primary tabs/views
  - Per-card JS pointer 3D tilt, `useMotionValue`, or `useSpring` on poster carousel cards
  - `whileInView` stagger animations on horizontal poster carousels
  - Global `* { transition: all ... }` rules
  - Heavy new `backdrop-filter` blurs on scrollable card grids

## 5. Exact Z-Index Layering Stack
| Layer | Component | Class |
| --- | --- | --- |
| Search Overlay | `src/components/SearchOverlay.tsx` | `z-50` |
| Title Detail Modal | `src/components/DetailModal.tsx` | `z-[60]` |
| Trailer / Teaser & Auth Modals | `src/components/TrailerModal.tsx`, `src/components/AuthModal.tsx` | `z-[70]` |
| Online Player Modal | `src/components/OnlinePlayerModal.tsx` | `z-[75]` |
| Unified Toasts | `src/components/ui/ToastProvider.tsx` | `z-[80]` |
