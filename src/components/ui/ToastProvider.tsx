import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, AlertCircle, Info, X, RotateCcw } from 'lucide-react';
import { CINEMATIC_EASE, useCinematicMotion } from '../../utils/motionSystem';

export type ToastVariant = 'success' | 'info' | 'error';

export interface ToastOptions {
  message: string;
  variant?: ToastVariant;
  duration?: number;
  actionLabel?: string;
  onAction?: () => void;
  id?: string;
}

interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
  duration: number;
  actionLabel?: string;
  onAction?: () => void;
}

export interface ToastContextValue {
  show: (options: ToastOptions) => string;
  success: (
    message: string,
    options?: Omit<ToastOptions, 'message' | 'variant'>
  ) => string;
  info: (
    message: string,
    options?: Omit<ToastOptions, 'message' | 'variant'>
  ) => string;
  error: (
    message: string,
    options?: Omit<ToastOptions, 'message' | 'variant'>
  ) => string;
  dismiss: (id: string) => void;
  clearAll: () => void;
}

const DEFAULT_DURATION_MS = 3200;
const MAX_VISIBLE_TOASTS = 3;

const noop = () => '';
const fallbackContext: ToastContextValue = {
  show: noop,
  success: noop,
  info: noop,
  error: noop,
  dismiss: () => undefined,
  clearAll: () => undefined,
};

const ToastContext = createContext<ToastContextValue>(fallbackContext);

interface ToastCardProps {
  toast: ToastItem;
  onDismiss: (id: string) => void;
  prefersReducedMotion: boolean;
  isMobileViewport: boolean;
}

const ToastCard: React.FC<ToastCardProps> = ({
  toast,
  onDismiss,
  prefersReducedMotion,
  isMobileViewport,
}) => {
  const [isPaused, setIsPaused] = useState(false);
  const remainingRef = useRef<number>(toast.duration);
  const startedAtRef = useRef<number>(Date.now());
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (toast.duration <= 0) return;

    const clearTimer = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    if (isPaused) {
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(400, remainingRef.current - elapsed);
      clearTimer();
      return clearTimer;
    }

    startedAtRef.current = Date.now();
    timerRef.current = window.setTimeout(() => {
      onDismiss(toast.id);
    }, remainingRef.current);

    return clearTimer;
  }, [isPaused, onDismiss, toast.duration, toast.id]);

  const handleAction = () => {
    const fn = toast.onAction;
    onDismiss(toast.id);
    fn?.();
  };

  const icon =
    toast.variant === 'success' ? (
      <CheckCircle2 className="w-4 h-4 text-[#16a34a] dark:text-[#4ade80] shrink-0" />
    ) : toast.variant === 'error' ? (
      <AlertCircle className="w-4 h-4 text-[#b91c1c] dark:text-[#f87171] shrink-0" />
    ) : (
      <Info className="w-4 h-4 text-[#E11D2E] dark:text-[#fb7185] shrink-0" />
    );

  const accentBorder =
    toast.variant === 'success'
      ? 'border-[#16a34a]/25 dark:border-[#4ade80]/25'
      : toast.variant === 'error'
      ? 'border-[#b91c1c]/30 dark:border-[#f87171]/30'
      : 'border-[#E5E7EB] dark:border-white/[0.12]';

  const initialY = isMobileViewport ? -12 : 12;

  return (
    <motion.div
      layout={!prefersReducedMotion}
      role={toast.variant === 'error' ? 'alert' : 'status'}
      aria-live={toast.variant === 'error' ? 'assertive' : 'polite'}
      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: initialY, scale: 0.97 }}
      animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: initialY, scale: 0.97 }}
      transition={
        prefersReducedMotion
          ? { duration: 0.12 }
          : { duration: 0.2, ease: CINEMATIC_EASE }
      }
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      className={`pointer-events-auto flex items-center gap-2.5 w-full sm:w-auto sm:min-w-[270px] sm:max-w-[380px] px-3.5 py-2.5 rounded-2xl bg-white/95 dark:bg-[#191c26]/95 border ${accentBorder} shadow-[0_12px_32px_-8px_rgba(15,23,42,0.2)] dark:shadow-[0_16px_38px_-10px_rgba(0,0,0,0.68)] text-[#111827] dark:text-[#f4f4f5] backdrop-blur-md`}
    >
      {icon}
      <p className="text-[13px] font-medium leading-snug flex-1 min-w-0 break-words">
        {toast.message}
      </p>
      {toast.actionLabel && toast.onAction && (
        <button
          type="button"
          onClick={handleAction}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[12px] font-semibold text-[#DC2626] dark:text-[#fb7185] hover:bg-[#DC2626]/10 dark:hover:bg-[#E11D2E]/15 transition-colors cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3 h-3" />
          <span>{toast.actionLabel}</span>
        </button>
      )}
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="p-1 rounded-lg text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-white hover:bg-[#F3F4F6] dark:hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </motion.div>
  );
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counterRef = useRef(0);
  const { prefersReducedMotion, isMobileViewport } = useCinematicMotion();

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    setToasts([]);
  }, []);

  const show = useCallback((options: ToastOptions): string => {
    const id = options.id || `cm-toast-${Date.now()}-${++counterRef.current}`;
    const item: ToastItem = {
      id,
      message: options.message,
      variant: options.variant ?? 'info',
      duration: options.duration ?? DEFAULT_DURATION_MS,
      actionLabel: options.actionLabel,
      onAction: options.onAction,
    };

    setToasts((prev) => {
      const withoutDup = prev.filter((existing) => existing.id !== id);
      const next = [...withoutDup, item];
      if (next.length > MAX_VISIBLE_TOASTS) {
        return next.slice(next.length - MAX_VISIBLE_TOASTS);
      }
      return next;
    });

    return id;
  }, []);

  const success = useCallback(
    (message: string, options?: Omit<ToastOptions, 'message' | 'variant'>) =>
      show({ ...options, message, variant: 'success' }),
    [show]
  );

  const info = useCallback(
    (message: string, options?: Omit<ToastOptions, 'message' | 'variant'>) =>
      show({ ...options, message, variant: 'info' }),
    [show]
  );

  const error = useCallback(
    (message: string, options?: Omit<ToastOptions, 'message' | 'variant'>) =>
      show({ ...options, message, variant: 'error' }),
    [show]
  );

  const value = useMemo<ToastContextValue>(
    () => ({ show, success, info, error, dismiss, clearAll }),
    [show, success, info, error, dismiss, clearAll]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-label="Notifications"
        className="pointer-events-none fixed z-[80] top-[calc(var(--cm-safe-top,env(safe-area-inset-top,0px))+0.75rem)] inset-x-3 sm:top-auto sm:inset-x-auto sm:bottom-6 sm:right-6 flex flex-col gap-2 items-stretch sm:items-end"
      >
        <AnimatePresence initial={false} mode="popLayout">
          {toasts.map((toast) => (
            <ToastCard
              key={toast.id}
              toast={toast}
              onDismiss={dismiss}
              prefersReducedMotion={prefersReducedMotion}
              isMobileViewport={isMobileViewport}
            />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}
