import { CheckCircle2, Clock, Sparkles } from 'lucide-react';
import type { FeedbackStatus } from '@/types/api';

const STATUS_META: Record<
  FeedbackStatus,
  { label: string; className: string; Icon: typeof Clock }
> = {
  received: {
    label: 'Reçu',
    className: 'bg-zinc-500/10 text-zinc-700 ring-1 ring-zinc-500/25 dark:text-zinc-300',
    Icon: Clock
  },
  in_progress: {
    label: 'En cours',
    className: 'bg-amber-500/15 text-amber-800 ring-1 ring-amber-500/30 dark:text-amber-300',
    Icon: Sparkles
  },
  answered: {
    label: 'Réalisé · Répondu',
    className: 'bg-emerald-500/15 text-emerald-800 ring-1 ring-emerald-500/30 dark:text-emerald-300',
    Icon: CheckCircle2
  }
};

export function FeedbackStatusBadge({ status = 'received' }: { status?: FeedbackStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.received;
  const Icon = meta.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {meta.label}
    </span>
  );
}
