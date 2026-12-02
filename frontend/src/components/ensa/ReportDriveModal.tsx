import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Flag, Loader2, Send } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import type { DriveLink } from '@/types/api';
import { Modal } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export interface ReportDriveTarget {
  filiereId: number;
  filiereName: string;
  level: string;
  drive: DriveLink;
}

export function ReportDriveButton({
  label,
  onClick,
  compact = false
}: {
  label: string;
  onClick: () => void;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={`Signaler un lien mort : ${label}`}
      aria-label={`Signaler un lien mort pour ${label}`}
      className={
        compact
          ? 'inline-flex cursor-pointer items-center justify-center rounded-lg border border-zinc-200 px-2 py-1.5 text-zinc-600 transition hover:border-amber-500/50 hover:bg-amber-50 hover:text-amber-700 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-amber-950/30 dark:hover:text-amber-300'
          : 'inline-flex cursor-pointer items-center gap-1 rounded-xl border border-zinc-200 px-2.5 py-2 text-[11px] font-semibold text-zinc-600 transition hover:border-amber-500/50 hover:bg-amber-50 hover:text-amber-700 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-amber-950/30 dark:hover:text-amber-300'
      }
    >
      <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {!compact && <span>Signaler</span>}
    </button>
  );
}

export function ReportDriveModal({
  target,
  onClose
}: {
  target: ReportDriveTarget | null;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');

  const mutation = useMutation({
    mutationFn: () => {
      if (!target) throw new Error('Drive introuvable');
      return apiRequest(`/filieres/${target.filiereId}/report-drive`, {
        method: 'POST',
        body: JSON.stringify({
          level: target.level,
          label: target.drive.label,
          url: target.drive.url,
          semester: target.drive.semester,
          module: target.drive.module,
          reason: reason.trim() || undefined
        })
      });
    },
    onSuccess: () => {
      toast.success('Merci ! Le lien cassé a été signalé aux administrateurs.');
      setReason('');
      onClose();
    },
    onError: (err: Error) => toast.error(err.message)
  });

  return (
    <Modal open={Boolean(target)} onClose={onClose} title="Signaler un lien Drive mort">
      {target && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-950 dark:text-amber-200">
            <p className="flex items-center gap-1.5 font-bold">
              <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {target.filiereName} · {target.level} · {target.drive.label}
            </p>
            <p className="mt-1 truncate text-[11px] opacity-80">{target.drive.url}</p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="drive-report-reason" className="text-xs">
              Détail du problème (optionnel)
            </Label>
            <Textarea
              id="drive-report-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex: Erreur 404, accès restreint (permission requise), dossier vide..."
              className="rounded-xl text-xs"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Annuler
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={mutation.isPending}
              className="gap-1.5 bg-red-600 text-white hover:bg-red-700"
            >
              {mutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Signaler le lien
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
