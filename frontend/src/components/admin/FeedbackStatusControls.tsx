import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, MessageSquareReply, Save } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import type { FeedbackItem, FeedbackStatus } from '@/types/api';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { FeedbackStatusBadge } from '@/components/feedback/FeedbackStatusBadge';

export function FeedbackStatusControls({ feedback }: { feedback: FeedbackItem }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<FeedbackStatus>(feedback.status || 'received');
  const [response, setResponse] = useState(feedback.adminResponse || '');

  const statusMutation = useMutation({
    mutationFn: () =>
      apiRequest<FeedbackItem>(`/feedbacks/${feedback.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          adminResponse: response.trim() ? response.trim() : null,
          isPublished: status === 'answered' ? true : feedback.isPublished
        })
      }),
    onSuccess: () => {
      toast.success('Statut et réponse mis à jour');
      qc.invalidateQueries({ queryKey: ['feedbacks'] });
      qc.invalidateQueries({ queryKey: ['feedbacks', 'achievements'] });
      setOpen(false);
    },
    onError: (err: Error) => toast.error(err.message)
  });

  return (
    <div className="mt-3 space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <FeedbackStatusBadge status={feedback.status} />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen((v) => !v)}
          className="h-7 gap-1.5 rounded-lg text-xs"
        >
          <MessageSquareReply className="h-3.5 w-3.5" aria-hidden="true" />
          {open ? 'Fermer le suivi' : feedback.adminResponse ? 'Modifier suivi / réponse' : 'Gérer statut / répondre'}
        </Button>
      </div>

      {feedback.adminResponse && !open && (
        <p className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-zinc-700 dark:text-zinc-300">
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">Réponse officielle : </span>
          {feedback.adminResponse}
        </p>
      )}

      {open && (
        <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor={`fb-status-${feedback.id}`} className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Statut :
            </label>
            <select
              id={`fb-status-${feedback.id}`}
              value={status}
              onChange={(e) => setStatus(e.target.value as FeedbackStatus)}
              className="h-8 rounded-lg border border-zinc-300 bg-white px-2.5 text-xs font-medium dark:border-zinc-700 dark:bg-zinc-900"
            >
              <option value="received">Reçu</option>
              <option value="in_progress">En cours</option>
              <option value="answered">Réalisé · Répondu</option>
            </select>
          </div>
          <Textarea
            rows={2}
            value={response}
            onChange={(e) => setResponse(e.target.value)}
            placeholder="Réponse ou action menée par l'ADEI (visible sur le mur si publié)..."
            className="rounded-lg text-xs"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              disabled={statusMutation.isPending}
              onClick={() => statusMutation.mutate()}
              className="gap-1.5 bg-red-600 text-xs text-white hover:bg-red-700"
            >
              {statusMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Enregistrer
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
