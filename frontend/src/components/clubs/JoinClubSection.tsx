import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CheckCircle2, Clock, Loader2, Send, UserPlus, XCircle } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { ClubApplicationItem, ClubItem } from '@/types/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export function JoinClubSection({ club }: { club: ClubItem }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [openForm, setOpenForm] = useState(false);
  const [pole, setPole] = useState('');
  const [requestedPosition, setRequestedPosition] = useState<'member' | 'bureau'>('member');
  const [motivation, setMotivation] = useState('');

  const { data: myAppsRes } = useQuery({
    queryKey: ['clubs', 'my-applications'],
    queryFn: () => apiRequest<ClubApplicationItem[]>('/clubs/my-applications'),
    enabled: Boolean(user)
  });

  const existing = (myAppsRes?.data ?? []).find(
    (app) => app.clubId === club.id && app.status !== 'left'
  );

  const joinMutation = useMutation({
    mutationFn: () =>
      apiRequest<ClubApplicationItem>(`/clubs/${club.id}/join`, {
        method: 'POST',
        body: JSON.stringify({
          motivation: motivation.trim(),
          requestedPosition,
          pole: pole.trim() || undefined
        })
      }),
    onSuccess: () => {
      toast.success(`Candidature envoyée à ${club.club} !`);
      setPole('');
      setRequestedPosition('member');
      setMotivation('');
      setOpenForm(false);
      qc.invalidateQueries({ queryKey: ['clubs', 'my-applications'] });
    },
    onError: (err: Error) => toast.error(err.message)
  });

  if (!user) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-900/60">
        <div>
          <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">Envie de rejoindre {club.club} ?</p>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Connectez-vous avec votre compte étudiant pour envoyer votre candidature.
          </p>
        </div>
        <Link
          to="/login"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-700"
        >
          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" /> Se connecter
        </Link>
      </div>
    );
  }

  if (existing?.status === 'active') {
    return (
      <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          Vous êtes membre actif de ce club
          {existing.pole ? ` · Pôle ${existing.pole}` : ''}.
        </span>
      </div>
    );
  }

  if (existing?.status === 'pending') {
    return (
      <div className="space-y-1.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200">
        <p className="flex items-center gap-1.5 font-bold">
          <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
          Candidature en attente de validation par la présidence
        </p>
        <p className="text-zinc-700 dark:text-zinc-300">
          Poste souhaité : {existing.requestedPosition === 'bureau' ? 'Membre du bureau' : 'Membre'}
        </p>
        {existing.pole && (
          <p className="text-zinc-700 dark:text-zinc-300">Pôle souhaité : {existing.pole}</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">Rejoindre ce club</p>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Exprimez votre motivation auprès du président du club.
          </p>
        </div>
        {!openForm && (
          <Button
            type="button"
            size="sm"
            onClick={() => setOpenForm(true)}
            className="gap-1.5 bg-red-600 text-xs font-semibold text-white hover:bg-red-700"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" /> Postuler
          </Button>
        )}
      </div>

      {existing?.status === 'rejected' && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
          <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Votre précédente candidature n&apos;avait pas été retenue. Vous pouvez soumettre une nouvelle demande.
        </p>
      )}

      {openForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (motivation.trim().length < 10) {
              toast.error('Veuillez rédiger une motivation d’au moins 10 caractères.');
              return;
            }
            joinMutation.mutate();
          }}
          className="space-y-3 border-t border-zinc-200 pt-3 dark:border-zinc-800"
        >
          <div className="space-y-1">
            <Label htmlFor={`club-position-${club.id}`} className="text-xs">
              Poste souhaité
            </Label>
            <select
              id={`club-position-${club.id}`}
              value={requestedPosition}
              onChange={(e) => setRequestedPosition(e.target.value as 'member' | 'bureau')}
              className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            >
              <option value="member">Membre</option>
              <option value="bureau">Membre du bureau</option>
            </select>
            <p className="text-[11px] text-zinc-500">La présidence du club examinera votre choix avant toute attribution de rôle.</p>
          </div>
          <div className="space-y-1">
            <Label htmlFor={`club-pole-${club.id}`} className="text-xs">
              Pôle / Cellule souhaité(e) (optionnel)
            </Label>
            <Input
              id={`club-pole-${club.id}`}
              value={pole}
              onChange={(e) => setPole(e.target.value)}
              placeholder="Ex: Technique, Communication, Sponsoring..."
              className="h-9 rounded-xl text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`club-motivation-${club.id}`} className="text-xs">
              Message de motivation *
            </Label>
            <Textarea
              id={`club-motivation-${club.id}`}
              required
              minLength={10}
              rows={3}
              value={motivation}
              onChange={(e) => setMotivation(e.target.value)}
              placeholder="Présentez votre parcours, vos centres d'intérêt et ce que vous souhaitez apporter au club..."
              className="rounded-xl text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
              Vos nom, email et filière de profil seront partagés avec le président ({'/ '}
              <Link to="/privacy" className="underline hover:text-red-600">
                Loi 09-08
              </Link>
              ).
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setOpenForm(false)} className="text-xs">
                Annuler
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={joinMutation.isPending}
                className="gap-1.5 bg-red-600 text-xs text-white hover:bg-red-700"
              >
                {joinMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Envoyer ma candidature
              </Button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
