import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, CheckCircle2, ExternalLink, XCircle } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import type { DriveLinkReportItem } from '@/types/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function DriveReportsPanel() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['admin', 'drive-reports'],
    queryFn: () => apiRequest<DriveLinkReportItem[]>('/filieres/reports')
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: 'resolved' | 'dismissed' }) =>
      apiRequest(`/filieres/reports/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      }),
    onSuccess: () => {
      toast.success('Signalement mis à jour');
      qc.invalidateQueries({ queryKey: ['admin', 'drive-reports'] });
    },
    onError: (err: Error) => toast.error(err.message)
  });

  const reports = (data?.data ?? []).filter((r) => r.status === 'open');
  if (reports.length === 0) return null;

  return (
    <section
      aria-label="Signalements de liens Drive cassés"
      className="space-y-3 rounded-2xl border border-amber-500/30 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/20"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <h2 className="text-sm font-bold text-amber-950 dark:text-amber-200">
            Liens Drive signalés ({reports.length})
          </h2>
        </div>
        <span className="text-xs text-amber-800 dark:text-amber-300">
          À corriger puis marquer comme résolu
        </span>
      </div>

      <div className="space-y-2">
        {reports.map((rep) => (
          <div
            key={rep.id}
            className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200/80 bg-white p-3.5 text-xs sm:flex-row sm:items-center dark:border-amber-900/40 dark:bg-zinc-900"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="secondary">
                  {rep.filiere?.abbreviation || `Filière #${rep.filiereId}`} · {rep.level}
                </Badge>
                <span className="font-bold text-zinc-900 dark:text-zinc-100">{rep.label}</span>
                {rep.semester && <Badge variant="outline">{rep.semester}</Badge>}
                {rep.module && <Badge variant="outline">{rep.module}</Badge>}
              </div>
              <a
                href={rep.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex max-w-full items-center gap-1 truncate text-red-600 hover:underline dark:text-red-400"
              >
                <span className="truncate">{rep.url}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
              {rep.reason && <p className="text-zinc-700 dark:text-zinc-300">Motif : {rep.reason}</p>}
              {rep.reporter && (
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  Signalé par {rep.reporter.username} ({rep.reporter.email})
                </p>
              )}
            </div>

            <div className="flex shrink-0 gap-2">
              <Button
                size="sm"
                disabled={updateMutation.isPending}
                onClick={() => updateMutation.mutate({ id: rep.id, status: 'resolved' })}
                className="h-8 gap-1 bg-emerald-600 text-xs text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Résolu
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={updateMutation.isPending}
                onClick={() => updateMutation.mutate({ id: rep.id, status: 'dismissed' })}
                className="h-8 gap-1 text-xs"
              >
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" /> Ignorer
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
