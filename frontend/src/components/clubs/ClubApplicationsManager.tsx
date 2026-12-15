import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CheckCircle2, Clock, Loader2, Mail, Phone, Users, XCircle } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import type { ClubApplicationItem } from '@/types/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function ClubApplicationsManager({
  clubId,
  clubName
}: {
  clubId: number;
  clubName: string;
}) {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<'pending' | 'active' | 'rejected' | 'all'>('pending');

  const { data, isLoading } = useQuery({
    queryKey: ['club', clubId, 'applications'],
    queryFn: () => apiRequest<ClubApplicationItem[]>(`/clubs/${clubId}/applications`)
  });

  const reviewMutation = useMutation({
    mutationFn: ({
      applicationId,
      applicationType,
      status,
      role
    }: {
      applicationId: number;
      applicationType: 'account' | 'guest';
      status: 'active' | 'rejected';
      role?: 'member' | 'manager';
    }) =>
      apiRequest(`/clubs/${clubId}/applications/${applicationType === 'guest' ? `guest/${applicationId}` : applicationId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, role })
      }),
    onSuccess: (_, vars) => {
      toast.success(vars.status === 'active' ? 'Candidature acceptée !' : 'Candidature refusée.');
      qc.invalidateQueries({ queryKey: ['club', clubId, 'applications'] });
      qc.invalidateQueries({ queryKey: ['club-president', 'my-club'] });
      qc.invalidateQueries({ queryKey: ['clubs'] });
    },
    onError: (err: Error) => toast.error(err.message)
  });

  const apps = data?.data ?? [];
  const counts = {
    pending: apps.filter((a) => a.status === 'pending').length,
    active: apps.filter((a) => a.status === 'active').length,
    rejected: apps.filter((a) => a.status === 'rejected').length,
    all: apps.length
  };
  const filtered = filter === 'all' ? apps : apps.filter((a) => a.status === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">Candidatures &amp; Membres — {clubName}</h3>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Examinez les demandes d&apos;adhésion envoyées par les étudiants de l&apos;ENSA Fès.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'pending', label: `En attente (${counts.pending})` },
              { id: 'active', label: `Membres (${counts.active})` },
              { id: 'rejected', label: `Refusées (${counts.rejected})` },
              { id: 'all', label: `Toutes (${counts.all})` }
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                filter === t.id
                  ? 'bg-red-600 text-white'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-sm text-zinc-600 dark:text-zinc-400">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" /> Chargement des candidatures…
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-zinc-300 p-12 text-center dark:border-zinc-800">
          <Users className="mx-auto h-10 w-10 text-zinc-400" aria-hidden="true" />
          <p className="mt-3 text-sm font-bold">Aucune candidature dans cette catégorie</p>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            Les étudiants peuvent postuler directement depuis la page Clubs.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((app) => (
            <div
              key={app.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm sm:flex-row sm:items-start dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-zinc-900 dark:text-zinc-100">
                    {app.guestApplicant ? `${app.guestApplicant.firstName} ${app.guestApplicant.lastName}` : app.user?.username || `Étudiant #${app.userId}`}
                  </span>
                  {app.applicationType === 'guest' && <Badge variant="outline" className="text-[11px]">Sans compte</Badge>}
                  {app.guestApplicant?.filiere && <Badge variant="secondary" className="text-[11px]">{app.guestApplicant.filiere.abbreviation} · {app.guestApplicant.classLevel}</Badge>}
                  {app.user?.filiere && (
                    <Badge variant="secondary" className="text-[11px]">
                      {app.user.filiere} {app.user.classe || ''}
                    </Badge>
                  )}
                  {app.pole && (
                    <Badge variant="outline" className="text-[11px]">
                      Pôle : {app.pole}
                    </Badge>
                  )}
                  {app.status === 'pending' && (
                    <Badge className="gap-1 bg-amber-500/15 text-amber-800 dark:text-amber-300">
                      <Clock className="h-3 w-3" aria-hidden="true" /> En attente
                    </Badge>
                  )}
                  {app.status === 'active' && (
                    <Badge className="gap-1 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      {app.applicationType === 'guest' ? 'Acceptée · à contacter' : app.role === 'manager' ? 'Responsable' : 'Membre'}
                    </Badge>
                  )}
                  {app.status === 'rejected' && (
                    <Badge className="gap-1 bg-rose-500/15 text-rose-800 dark:text-rose-300">
                      <XCircle className="h-3 w-3" aria-hidden="true" /> Refusée
                    </Badge>
                  )}
                </div>

                <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Poste souhaité : {app.requestedPosition === 'bureau' ? 'Membre du bureau' : 'Membre'}
                </p>

                <div className="flex flex-wrap gap-4 text-xs text-zinc-600 dark:text-zinc-400">
                  {app.user?.email && (
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5 text-red-600" aria-hidden="true" /> {app.user.email}
                    </span>
                  )}
                  {(app.guestApplicant?.phone || app.user?.phone) && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5 text-red-600" aria-hidden="true" /> {app.guestApplicant?.phone || app.user?.phone}
                    </span>
                  )}
                </div>

                {app.motivation && (
                  <p className="rounded-xl bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-300">
                    {app.motivation}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 flex-wrap gap-2">
                {app.status !== 'active' && (
                  <>
                    <Button
                      size="sm"
                      disabled={reviewMutation.isPending}
                      onClick={() => reviewMutation.mutate({ applicationId: app.id, applicationType: app.applicationType || 'account', status: 'active', role: 'member' })}
                      className="gap-1 bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Accepter
                    </Button>
                    {app.applicationType !== 'guest' && <Button
                      size="sm"
                      variant="outline"
                      disabled={reviewMutation.isPending}
                      onClick={() => reviewMutation.mutate({ applicationId: app.id, applicationType: app.applicationType || 'account', status: 'active', role: 'manager' })}
                      className="text-xs"
                    >
                      + Resp.
                    </Button>}
                  </>
                )}
                {app.status !== 'rejected' && (
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={reviewMutation.isPending}
                    onClick={() => reviewMutation.mutate({ applicationId: app.id, applicationType: app.applicationType || 'account', status: 'rejected' })}
                    className="gap-1 text-xs"
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" /> Refuser
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
