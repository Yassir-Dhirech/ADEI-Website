import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock3, UserRoundPen, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/lib/api';
import type { ProfileChangeRequestItem } from '@/types/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

function ProfileValues({ values }: { values: { username: string; phone: string | null; filiere: string | null; classe: string | null } }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
      <dt className="text-zinc-600 dark:text-zinc-400">Nom affiché</dt><dd className="font-medium">{values.username}</dd>
      <dt className="text-zinc-600 dark:text-zinc-400">Téléphone</dt><dd className="font-medium">{values.phone || '—'}</dd>
      <dt className="text-zinc-600 dark:text-zinc-400">Filière</dt><dd className="font-medium">{values.filiere || '—'}</dd>
      <dt className="text-zinc-600 dark:text-zinc-400">Classe</dt><dd className="font-medium">{values.classe || '—'}</dd>
    </dl>
  );
}

export function ProfileChangeRequestsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'profile-change-requests'],
    queryFn: () => apiRequest<ProfileChangeRequestItem[]>('/users/profile-change-requests')
  });

  const reviewMutation = useMutation({
    mutationFn: ({ id, decision }: { id: number; decision: 'approved' | 'rejected' }) =>
      apiRequest(`/users/profile-change-requests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ decision })
      }),
    onSuccess: (_response, variables) => {
      toast.success(variables.decision === 'approved' ? 'Modifications appliquées.' : 'Demande refusée.');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'profile-change-requests'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (error: Error) => toast.error(error.message)
  });

  const requests = data?.data ?? [];

  return (
    <section className="space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold">Demandes de modification du profil</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Comparez les informations actuelles et proposées avant de valider chaque changement.</p>
      </header>

      {isLoading ? <p role="status" className="text-sm text-zinc-600 dark:text-zinc-400">Chargement des demandes…</p> : null}
      {isError ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">Impossible de charger les demandes. Réessayez après avoir vérifié votre connexion.</p> : null}
      {!isLoading && !isError && requests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
          <UserRoundPen className="mx-auto mb-2 h-7 w-7 text-zinc-500" aria-hidden="true" />
          <p className="font-semibold">Aucune demande en attente</p>
        </div>
      ) : null}

      <div className="grid gap-4">
        {requests.map((request) => {
          const applicant = request.applicant;
          return (
            <article key={request.id} className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold">{applicant?.username || `Compte #${request.userId}`}</h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">{applicant?.email || 'Email indisponible'}</p>
                </div>
                <Badge variant="secondary" className="gap-1"><Clock3 className="h-3 w-3" aria-hidden="true" /> Reçue le {new Date(request.createdAt).toLocaleDateString('fr-FR')}</Badge>
              </div>
              <div className="mt-4 grid gap-4 rounded-xl bg-zinc-50 p-4 dark:bg-zinc-950 sm:grid-cols-2">
                <div><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-zinc-600 dark:text-zinc-400">Informations actuelles</h3><ProfileValues values={{ username: applicant?.username || '', phone: applicant?.phone || null, filiere: applicant?.filiere || null, classe: applicant?.classe || null }} /></div>
                <div><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-zinc-600 dark:text-zinc-400">Modifications proposées</h3><ProfileValues values={request.proposedProfile} /></div>
              </div>
              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button type="button" variant="outline" disabled={reviewMutation.isPending} onClick={() => reviewMutation.mutate({ id: request.id, decision: 'rejected' })}>
                  <X className="h-4 w-4" aria-hidden="true" /> Refuser
                </Button>
                <Button type="button" disabled={reviewMutation.isPending} onClick={() => reviewMutation.mutate({ id: request.id, decision: 'approved' })}>
                  <Check className="h-4 w-4" aria-hidden="true" /> Approuver et appliquer
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
