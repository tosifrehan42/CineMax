import React from 'react';
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion,
  animate,
  MotionValue,
} from 'motion/react';

export type LiquidBubbleVariant = 'amber' | 'rose' | 'nav' | 'glass';

export interface LiquidTabBubbleController<T extends string = string> {
  containerRef: React.RefObject<HTMLDivElement | null>;
  registerTab: (key: T) => (el: HTMLElement | null) => void;
  x: MotionValue<number>;
  width: MotionValue<number>;
  scaleX: MotionValue<number>;
  scaleY: MotionValue<number>;
  sheenX: MotionValue<string>;
  opacity: MotionValue<number>;
  ready: boolean;
}

export function useLiquidTabBubble<T extends string = string>(
  activeKey: T | null | undefined,
  extraDeps: ReadonlyArray<unknown> = []
): LiquidTabBubbleController<T> {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const observedContainerRef = React.useRef<HTMLDivElement | null>(null);
  const tabRefs = React.useRef<Record<string, HTMLElement | null>>({});
  const callbackCacheRef = React.useRef<Record<string, (el: HTMLElement | null) => void>>({});
  const resizeObserverRef = React.useRef<ResizeObserver | null>(null);
  const deformControlRef = React.useRef<{ stop: () => void } | null>(null);
  const rafIdRef = React.useRef<number | null>(null);

  const hasMeasuredRef = React.useRef(false);
  const prevKeyRef = React.useRef<T | null | undefined>(undefined);
  const lastLeftRef = React.useRef<number>(-1);
  const lastWidthRef = React.useRef<number>(-1);
  const directionRef = React.useRef<number>(1);
  const [ready, setReady] = React.useState(false);

  // Synchronize latest values into refs during render so callbacks & observers remain referentially stable
  const activeKeyRef = React.useRef<T | null | undefined>(activeKey);
  activeKeyRef.current = activeKey;

  const readyRef = React.useRef<boolean>(ready);
  readyRef.current = ready;

  const reducedMotionRef = React.useRef<boolean>(Boolean(prefersReducedMotion));
  reducedMotionRef.current = Boolean(prefersReducedMotion);

  const updateReady = React.useCallback((nextReady: boolean) => {
    if (readyRef.current !== nextReady) {
      readyRef.current = nextReady;
      setReady(nextReady);
    }
  }, []);

  const springX = useSpring(0, {
    stiffness: 390,
    damping: 29,
    mass: 0.68,
    restDelta: 0.2,
  });

  const springWidth = useSpring(0, {
    stiffness: 420,
    damping: 32,
    mass: 0.64,
    restDelta: 0.2,
  });

  const opacity = useMotionValue(0);

  // Deformation progress: > 0 = horizontal stretch in flight, < 0 = gentle settling squish on arrival
  const deform = useMotionValue(0);

  const scaleX = useTransform(deform, (v) => {
    if (v >= 0) {
      return 1 + v * 0.095;
    }
    return 1 + v * 0.085;
  });

  const scaleY = useTransform(deform, (v) => {
    if (v >= 0) {
      return 1 - v * 0.068;
    }
    return 1 - v * 0.075;
  });

  const sheenX = useTransform(deform, (v) => {
    const shift = v * directionRef.current * 14;
    return `${shift.toFixed(1)}%`;
  });

  const registerTab = React.useCallback((key: T) => {
    if (!callbackCacheRef.current[key]) {
      callbackCacheRef.current[key] = (el: HTMLElement | null) => {
        const prevEl = tabRefs.current[key];
        if (prevEl === el) return;
        if (prevEl && resizeObserverRef.current) {
          resizeObserverRef.current.unobserve(prevEl);
        }
        tabRefs.current[key] = el;
        if (el && resizeObserverRef.current) {
          resizeObserverRef.current.observe(el);
        }
      };
    }
    return callbackCacheRef.current[key];
  }, []);

  const syncGeometry = React.useCallback(
    (allowAnimation: boolean) => {
      const currentActiveKey = activeKeyRef.current;
      const isReducedMotion = reducedMotionRef.current;
      const containerEl = containerRef.current;

      // Keep ResizeObserver attached if the container DOM node mounted or changed conditionally
      if (resizeObserverRef.current && containerEl !== observedContainerRef.current) {
        if (observedContainerRef.current) {
          resizeObserverRef.current.unobserve(observedContainerRef.current);
        }
        observedContainerRef.current = containerEl;
        if (containerEl) {
          resizeObserverRef.current.observe(containerEl);
        }
      }

      if (!currentActiveKey) {
        deformControlRef.current?.stop();
        opacity.set(0);
        hasMeasuredRef.current = false;
        prevKeyRef.current = currentActiveKey;
        lastLeftRef.current = -1;
        lastWidthRef.current = -1;
        updateReady(false);
        return;
      }

      const activeEl = tabRefs.current[currentActiveKey];
      if (!activeEl || !containerEl) return;

      if (containerEl.offsetWidth === 0 && containerEl.offsetHeight === 0) {
        hasMeasuredRef.current = false;
        lastLeftRef.current = -1;
        lastWidthRef.current = -1;
        return;
      }

      const nextLeft = activeEl.offsetLeft;
      const nextWidth = activeEl.offsetWidth;

      if (nextWidth <= 0) {
        // Element is currently hidden (e.g. responsive display:none); wait for ResizeObserver when it becomes visible
        hasMeasuredRef.current = false;
        lastLeftRef.current = -1;
        lastWidthRef.current = -1;
        return;
      }

      const isFirstMeasure = !hasMeasuredRef.current;
      const isKeyChanged = prevKeyRef.current !== currentActiveKey;
      prevKeyRef.current = currentActiveKey;

      if (isFirstMeasure || !allowAnimation || !isKeyChanged || isReducedMotion) {
        // Skip redundant spring jumps on passive resize events when geometry is unchanged
        if (
          !isFirstMeasure &&
          !isKeyChanged &&
          nextLeft === lastLeftRef.current &&
          nextWidth === lastWidthRef.current &&
          readyRef.current
        ) {
          return;
        }
        deformControlRef.current?.stop();
        springX.jump(nextLeft);
        springWidth.jump(nextWidth);
        deform.jump(0);
        opacity.set(1);
        hasMeasuredRef.current = true;
        lastLeftRef.current = nextLeft;
        lastWidthRef.current = nextWidth;
        updateReady(true);
        return;
      }

      const currentX = springX.get();
      const deltaX = nextLeft - currentX;
      const dist = Math.abs(deltaX);
      directionRef.current = deltaX >= 0 ? 1 : -1;

      springX.set(nextLeft);
      springWidth.set(nextWidth);
      opacity.set(1);
      lastLeftRef.current = nextLeft;
      lastWidthRef.current = nextWidth;

      if (dist > 2) {
        const intensity = Math.min(1, Math.max(0.28, dist / 135));
        deformControlRef.current?.stop();
        deformControlRef.current = animate(
          deform,
          [deform.get(), intensity, -0.38 * intensity, 0.09 * intensity, 0],
          {
            duration: 0.46,
            times: [0, 0.3, 0.68, 0.86, 1],
            ease: 'easeInOut',
          }
        );
      }

      // If the tab strip is horizontally scrollable, keep the newly selected tab comfortably visible
      if (containerEl.scrollWidth > containerEl.clientWidth + 4) {
        const pad = 16;
        const viewLeft = containerEl.scrollLeft;
        const viewRight = viewLeft + containerEl.clientWidth;
        const tabRight = nextLeft + nextWidth;
        if (nextLeft - pad < viewLeft || tabRight + pad > viewRight) {
          const targetScroll = Math.max(
            0,
            nextLeft - (containerEl.clientWidth - nextWidth) / 2
          );
          containerEl.scrollTo({
            left: targetScroll,
            behavior: isReducedMotion ? 'auto' : 'smooth',
          });
        }
      }

      updateReady(true);
    },
    [springX, springWidth, deform, opacity, updateReady]
  );

  // Measure immediately on activeKey or dependency changes before paint
  React.useLayoutEffect(() => {
    syncGeometry(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, syncGeometry, ...extraDeps]);

  // Initialize ResizeObserver and viewport listeners once on mount; coalesce passive layout reads via rAF
  React.useEffect(() => {
    let isMounted = true;

    const schedulePassiveSync = () => {
      const containerEl = containerRef.current;
      if (!containerEl || (containerEl.offsetWidth === 0 && containerEl.offsetHeight === 0)) {
        return;
      }
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        if (!isMounted) return;
        syncGeometry(false);
      });
    };

    window.addEventListener('resize', schedulePassiveSync, { passive: true });
    window.addEventListener('orientationchange', schedulePassiveSync, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        schedulePassiveSync();
      });
      resizeObserverRef.current = resizeObserver;
      if (containerRef.current) {
        observedContainerRef.current = containerRef.current;
        resizeObserver.observe(containerRef.current);
      }
      Object.values(tabRefs.current).forEach((el) => {
        if (el) resizeObserver?.observe(el);
      });
    }

    if (typeof document !== 'undefined' && 'fonts' in document) {
      (document as Document & { fonts?: FontFaceSet }).fonts?.ready
        .then(() => {
          if (isMounted) schedulePassiveSync();
        })
        .catch(() => {});
    }

    return () => {
      isMounted = false;
      window.removeEventListener('resize', schedulePassiveSync);
      window.removeEventListener('orientationchange', schedulePassiveSync);
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      deformControlRef.current?.stop();
      resizeObserver?.disconnect();
      resizeObserverRef.current = null;
      observedContainerRef.current = null;
    };
  }, [syncGeometry]);

  return {
    containerRef,
    registerTab,
    x: springX,
    width: springWidth,
    scaleX,
    scaleY,
    sheenX,
    opacity,
    ready,
  };
}

interface LiquidTabBubbleProps<T extends string = string> {
  controller: LiquidTabBubbleController<T>;
  variant?: LiquidBubbleVariant;
  className?: string;
  showBottomCaustic?: boolean;
}

export function LiquidTabBubble<T extends string = string>({
  controller,
  variant = 'amber',
  className = 'top-1 bottom-1 rounded-[10px]',
  showBottomCaustic = false,
}: LiquidTabBubbleProps<T>) {
  const variantClass =
    variant === 'rose'
      ? 'cm-liquid-bubble-rose'
      : variant === 'nav'
      ? 'cm-liquid-bubble-nav'
      : variant === 'glass'
      ? 'cm-liquid-bubble-glass'
      : 'cm-liquid-bubble-amber';

  return (
    <motion.span
      aria-hidden="true"
      className={`pointer-events-none absolute left-0 z-0 overflow-hidden cm-liquid-bubble transition-colors duration-200 ${variantClass} ${className}`}
      style={{
        x: controller.x,
        width: controller.width,
        scaleX: controller.scaleX,
        scaleY: controller.scaleY,
        opacity: controller.opacity,
      }}
    >
      {/* Internal refractive water-surface sheen that shifts during motion */}
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          x: controller.sheenX,
          background:
            variant === 'nav' || variant === 'glass'
              ? 'radial-gradient(65% 85% at 50% 0%, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.04) 52%, transparent 100%)'
              : 'radial-gradient(65% 85% at 50% 0%, rgba(255, 255, 255, 0.52) 0%, rgba(255, 255, 255, 0.1) 52%, transparent 100%)',
        }}
      />
      {/* Optional bottom cinema-red caustic light bar for primary navigation capsules */}
      {showBottomCaustic && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-2 right-2 h-[2px] rounded-full bg-gradient-to-r from-[#E11D2E]/20 via-[#E11D2E] to-[#E11D2E]/20 shadow-[0_0_8px_rgba(225,29,46,0.55)]"
        />
      )}
    </motion.span>
  );
}
