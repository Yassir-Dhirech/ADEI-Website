import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function QueryErrorState({
  title = 'Impossible de charger les données',
  message = 'Le serveur met peut-être quelques secondes à démarrer ou la connexion a été interrompue.',
  onRetry
}: {
  title?: string;
  message?: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-3xl border border-rose-500/30 bg-rose-50/70 px-6 py-12 text-center dark:border-rose-900/50 dark:bg-rose-950/20"
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">{message}</p>
      <Button
        type="button"
        onClick={onRetry}
        className="mt-5 min-h-11 gap-2 rounded-xl bg-red-600 px-5 text-xs font-semibold text-white hover:bg-red-700"
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        Réessayer
      </Button>
    </div>
  );
}
