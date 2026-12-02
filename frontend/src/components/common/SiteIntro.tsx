import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';

const INTRO_STORAGE_KEY = 'adei_intro_last_seen_at';
const INTRO_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes
const INTRO_DURATION_MS = 2300;

function shouldShowIntro(pathname: string): boolean {
  if (typeof window === 'undefined') return false;
  if (pathname.startsWith('/admin') || pathname.startsWith('/unsubscribe')) return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;

  try {
    const raw = window.localStorage.getItem(INTRO_STORAGE_KEY);
    const lastSeen = raw ? Number(raw) : 0;
    const now = Date.now();
    if (lastSeen && now - lastSeen < INTRO_COOLDOWN_MS) {
      return false;
    }
    window.localStorage.setItem(INTRO_STORAGE_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}

export function SiteIntro() {
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(() => shouldShowIntro(pathname));

  useEffect(() => {
    if (!visible) return;

    const timer = window.setTimeout(() => setVisible(false), INTRO_DURATION_MS);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVisible(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Introduction ADEI ENSA Fès"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-zinc-950 px-6 text-white"
        >
          {/* Ambient radial crimson spotlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, rgba(220, 38, 38, 0.28), rgba(24, 24, 27, 0.4) 45%, transparent 72%)'
            }}
          />

          {/* Subtle 3D perspective stage */}
          <div
            className="relative z-10 flex flex-col items-center text-center"
            style={{ perspective: '1100px' }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.7, rotateX: 28, rotateY: -36 }}
              animate={{ opacity: 1, scale: 1, rotateX: 0, rotateY: 0 }}
              transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
              style={{ transformStyle: 'preserve-3d' }}
              className="relative flex h-28 w-28 items-center justify-center rounded-3xl border border-white/20 bg-white/95 p-3.5 shadow-[0_24px_60px_-12px_rgba(220,38,38,0.55)]"
            >
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: [0.35, 0.75, 0.35], scale: [1, 1.12, 1] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute -inset-3 -z-10 rounded-[2rem] border border-red-500/40"
              />
              <img
                src="/images/ADEI.png"
                alt="ADEI ENSA Fès"
                width={84}
                height={84}
                className="h-full w-full object-contain"
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.28, duration: 0.45, ease: 'easeOut' }}
              className="mt-7 space-y-2"
            >
              <span className="inline-flex items-center gap-1.5 rounded-full border border-red-400/30 bg-red-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-red-200">
                ENSA Fès · Portail Officiel
              </span>
              <h2 className="text-3xl font-black tracking-tight sm:text-5xl">
                ADEI <span className="text-red-500">ENSA Fès</span>
              </h2>
              <p className="text-sm font-medium text-zinc-300 sm:text-base">
                Association des Étudiants Ingénieurs
              </p>
            </motion.div>

            {/* GPU-only progress bar */}
            <div className="mt-8 h-1 w-48 overflow-hidden rounded-full bg-white/15">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: INTRO_DURATION_MS / 1000, ease: 'linear' }}
                style={{ transformOrigin: 'left' }}
                className="h-full w-full bg-gradient-to-r from-red-500 to-rose-400"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setVisible(false)}
            className="absolute bottom-8 z-10 min-h-11 rounded-full border border-white/15 bg-white/10 px-5 text-xs font-semibold text-zinc-200 backdrop-blur transition hover:bg-white/20 hover:text-white"
          >
            Passer l&apos;intro →
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
