import { Link } from 'react-router-dom';
import { CalendarDays, Home, Compass } from 'lucide-react';
import { usePageMeta } from '@/hooks/usePageMeta';

export function NotFoundPage() {
  usePageMeta({
    title: 'Page introuvable (404)',
    description: 'La page demandée est introuvable sur le portail de l’ADEI ENSA Fès.'
  });

  return (
    <div className="mx-auto flex min-h-[55vh] max-w-xl flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-300 bg-white px-6 py-14 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-600/10 text-red-600 dark:bg-red-950/50 dark:text-red-400">
        <Compass className="h-7 w-7" aria-hidden="true" />
      </div>
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-600 dark:text-red-400">Erreur 404</p>
      <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Page introuvable</h1>
      <p className="mt-2 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
        Cette page n&apos;existe plus ou l&apos;adresse a été modifiée. Utilisez la recherche (<kbd className="rounded border px-1.5 py-0.5 text-[11px]">Ctrl+K</kbd>) ou revenez à l&apos;accueil.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-red-600 px-5 text-xs font-semibold text-white hover:bg-red-700"
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          Retour à l&apos;accueil
        </Link>
        <Link
          to="/news?tab=events"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-zinc-200 px-5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          <CalendarDays className="h-4 w-4 text-red-600" aria-hidden="true" />
          Voir les événements
        </Link>
      </div>
    </div>
  );
}
