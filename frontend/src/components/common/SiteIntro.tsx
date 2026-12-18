import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

const TUNNEL_DURATION_MS = 3000;
const INTRO_SESSION_KEY = 'adei-intro-seen';
const IntroTunnel = lazy(() => import('./IntroTunnel'));

const tunnelPhotos = [
  '/images/hero-home.webp',
  '/images/hero-clubs.webp',
  '/images/hero-news.webp',
  '/images/hero-about.webp',
  '/images/hero-contact.webp',
  '/images/hero-messages.webp',
  '/images/hero-login.webp'
];

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!context) return false;
    context.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function shouldShowIntro(pathname: string): boolean {
  if (typeof window === 'undefined') return false;
  if (pathname.startsWith('/admin') || pathname.startsWith('/unsubscribe')) return false;

  try {
    if (window.sessionStorage.getItem(INTRO_SESSION_KEY)) return false;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return false;
    return supportsWebGL();
  } catch {
    return false;
  }
}

export function SiteIntro() {
  const { pathname } = useLocation();
  const reducedMotionPreference = useReducedMotion();
  const reduceMotion = reducedMotionPreference === true;
  const [visible, setVisible] = useState(() => shouldShowIntro(pathname));
  const [traveling, setTraveling] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const finish = useCallback(() => {
    try {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // The intro can still be dismissed when browser storage is unavailable.
    }
    setVisible(false);
  }, []);

  const startEntering = useCallback(() => {
    if (!visible || traveling) return;
    if (reduceMotion) {
      finish();
      return;
    }
    setTraveling(true);
  }, [finish, reduceMotion, traveling, visible]);

  useEffect(() => {
    if (!visible || traveling) return;

    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) < 2 && Math.abs(event.deltaX) < 2) return;
      event.preventDefault();
      startEntering();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        startEntering();
      } else if (event.key === 'Escape') {
        finish();
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [finish, startEntering, traveling, visible]);

  useEffect(() => {
    if (!visible) return;

    const html = document.documentElement;
    const body = document.body;
    const previousHtmlOverflow = html.style.overflow;
    const previousBodyOverflow = body.style.overflow;
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';

    return () => {
      html.style.overflow = previousHtmlOverflow;
      body.style.overflow = previousBodyOverflow;
    };
  }, [visible]);

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;

    const touch = event.changedTouches[0];
    if (Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > 24) startEntering();
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Introduction ADEI ENSA Fès — double-cliquez ou faites défiler pour entrer"
          onDoubleClick={startEntering}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.8, ease: 'easeOut' }}
          className="fixed inset-0 z-50 touch-none overflow-hidden bg-zinc-950 text-white"
        >
          <div aria-hidden="true" className="absolute inset-0">
            <Suspense fallback={null}>
              <IntroTunnel
                images={tunnelPhotos}
                active={traveling}
                duration={TUNNEL_DURATION_MS / 1000}
                onDone={finish}
              />
            </Suspense>
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(9,9,11,0.04)_52%,rgba(9,9,11,0.34)_100%)]" />
          </div>

          <img
            src="/images/ADEI.png"
            alt="ADEI ENSA Fès"
            width={128}
            height={128}
            className="pointer-events-none absolute left-1/2 top-1/2 z-10 h-24 w-24 -translate-x-1/2 -translate-y-1/2 object-contain drop-shadow-[0_0_28px_rgba(239,68,68,0.7)] sm:h-32 sm:w-32"
          />

          <p
            className="pointer-events-none absolute bottom-8 left-1/2 z-10 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 text-center text-xs font-medium tracking-wide text-white/75 sm:bottom-10 sm:text-sm"
          >
            Double-cliquez ou faites défiler pour accéder au portail
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
