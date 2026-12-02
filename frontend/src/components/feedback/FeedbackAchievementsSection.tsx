import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, MessageSquareCheck } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import type { FeedbackItem } from '@/types/api';

export function FeedbackAchievementsSection() {
  const { data } = useQuery({
    queryKey: ['feedbacks', 'achievements'],
    queryFn: () => apiRequest<FeedbackItem[]>('/feedbacks/achievements')
  });

  const items = data?.data ?? [];
  if (items.length === 0) return null;

  return (
    <section
      aria-labelledby="you-asked-we-did-heading"
      className="rounded-3xl border border-emerald-500/25 bg-gradient-to-br from-emerald-50/70 via-white to-zinc-50 p-6 shadow-sm sm:p-8 dark:border-emerald-900/50 dark:from-emerald-950/25 dark:via-zinc-900 dark:to-zinc-950"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Transparence &amp; Actions ADEI
          </p>
          <h2 id="you-asked-we-did-heading" className="mt-1 text-2xl font-extrabold tracking-tight">
            Vous avez demandé, nous l&apos;avons fait
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Les propositions étudiantes déjà concrétisées ou officiellement adressées par le bureau.
          </p>
        </div>
        <span className="rounded-full bg-emerald-600 px-3.5 py-1 text-xs font-bold text-white">
          {items.length} action{items.length > 1 ? 's' : ''}
        </span>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.slice(0, 6).map((item) => (
          <article
            key={item.id}
            className="flex flex-col justify-between rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-xs dark:border-emerald-900/40 dark:bg-zinc-900/90"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                  Suggéré par {item.name}
                </span>
                {item.answeredAt && (
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    {new Date(item.answeredAt).toLocaleDateString('fr-FR', {
                      month: 'short',
                      year: 'numeric'
                    })}
                  </span>
                )}
              </div>
              <p className="mt-2 line-clamp-3 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                « {item.message} »
              </p>
            </div>

            {item.adminResponse && (
              <div className="mt-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-900 dark:text-emerald-200">
                <p className="mb-1 flex items-center gap-1.5 font-bold uppercase tracking-wider text-[10px] text-emerald-700 dark:text-emerald-300">
                  <MessageSquareCheck className="h-3.5 w-3.5" aria-hidden="true" /> Réponse du bureau
                </p>
                <p className="whitespace-pre-line">{item.adminResponse}</p>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
