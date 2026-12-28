import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initServiceWorkerRegistration } from './hooks/usePWAStatus';
import { ThemeProvider } from './hooks/useTheme';
import { ToastProvider } from './components/ui/ToastProvider';
import { ErrorBoundary, StartupErrorBoundary } from './components/ErrorBoundary';

export { ErrorBoundary, StartupErrorBoundary };

function applyNativeAndroidSafeTopFallback(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const cap = (window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
  }).Capacitor;
  const isNative = Boolean(cap?.isNativePlatform?.());
  const isAndroid =
    cap?.getPlatform?.() === 'android' ||
    /android/i.test(window.navigator?.userAgent || '');
  if (!isNative || !isAndroid) return;

  const root = document.documentElement;
  const probe = document.createElement('div');
  probe.style.position = 'fixed';
  probe.style.top = '0';
  probe.style.left = '0';
  probe.style.visibility = 'hidden';
  probe.style.pointerEvents = 'none';
  probe.style.paddingTop = 'env(safe-area-inset-top, 0px)';
  document.body?.appendChild(probe);
  const measured = parseFloat(window.getComputedStyle(probe).paddingTop) || 0;
  probe.remove();

  if (measured <= 0) {
    root.style.setProperty('--cm-safe-top', '32px');
  } else {
    root.style.removeProperty('--cm-safe-top');
  }
}

initServiceWorkerRegistration();
applyNativeAndroidSafeTopFallback();
window.addEventListener('orientationchange', () => {
  window.setTimeout(applyNativeAndroidSafeTopFallback, 120);
});

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <React.StrictMode>
      <ErrorBoundary>
        <ThemeProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </React.StrictMode>
  );
}
