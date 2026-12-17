import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CheckCircle2, Clock, Loader2, Send, UserPlus, XCircle } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { ClubApplicationItem, ClubItem, FiliereItem } from '@/types/api';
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
    return <GuestClubApplicationForm club={club} />;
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
            className="min-h-11 gap-1.5 bg-red-600 text-xs font-semibold text-white hover:bg-red-700 sm:min-h-7"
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
          <div className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
            <p className="text-xs font-bold text-zinc-800 dark:text-zinc-100">Informations reprises automatiquement de votre compte</p>
            <div className="mt-2 grid gap-x-4 gap-y-1.5 text-xs text-zinc-600 sm:grid-cols-2 dark:text-zinc-400">
              <p><span className="font-semibold">Identité :</span> {user.username}</p>
              <p><span className="font-semibold">Email :</span> {user.email}</p>
              <p><span className="font-semibold">Filière / classe :</span> {[user.filiere, user.classe].filter(Boolean).join(' · ') || 'Non renseignée'}</p>
              <p><span className="font-semibold">Téléphone :</span> {user.phone || 'Non renseigné'}</p>
            </div>
            {(!user.phone || !user.filiere || !user.classe) && <Link to="/profile" className="mt-2 inline-flex text-xs font-semibold text-red-600 underline hover:text-red-700">Compléter mon profil</Link>}
          </div>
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
              Les informations affichées de votre compte (identité, email, filière, classe et téléphone) seront partagées avec la présidence pour traiter votre demande ({' '}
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

type ClassLevel = 'CP1' | 'CP2' | '1A' | '2A' | '3A';
type CycleType = 'prepa' | 'filiere';

const levelsByCycle: Record<CycleType, ClassLevel[]> = {
  prepa: ['CP1', 'CP2'],
  filiere: ['1A', '2A', '3A']
};

function GuestClubApplicationForm({ club }: { club: ClubItem }) {
  const [openForm, setOpenForm] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [cycle, setCycle] = useState<CycleType>('prepa');
  const [filiereSearch, setFiliereSearch] = useState('');
  const [filiereId, setFiliereId] = useState('');
  const [classLevel, setClassLevel] = useState<ClassLevel | ''>('');
  const [formError, setFormError] = useState('');
  const [requestedPosition, setRequestedPosition] = useState<'member' | 'bureau'>('member');
  const [motivation, setMotivation] = useState('');
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState('');
  const qc = useQueryClient();
  const filieresQuery = useQuery({
    queryKey: ['filieres', 'guest-club-application'],
    queryFn: () => apiRequest<FiliereItem[]>('/filieres'),
    enabled: openForm
  });

  const filiereChoices = useMemo(() => {
    const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const search = normalize(filiereSearch);
    return (filieresQuery.data?.data ?? []).filter((filiere) =>
      filiere.isActive !== false && filiere.type === cycle &&
      (!search || normalize(filiere.name + ' ' + filiere.abbreviation).includes(search))
    );
  }, [filieresQuery.data?.data, cycle, filiereSearch]);

  const guestMutation = useMutation({
    mutationFn: () => {
      if (!filiereId || !classLevel) throw new Error('Choisissez une filière et une classe.');
      return apiRequest<{ submitted: boolean }>(`/clubs/${club.id}/apply-guest`, {
        method: 'POST',
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim(),
          filiereId: Number(filiereId),
          classLevel,
          requestedPosition,
          motivation: motivation.trim(),
          consent,
          website
        })
      });
    },
    onSuccess: () => {
      toast.success('Candidature transmise. La présidence pourra vous contacter par téléphone.');
      setFirstName('');
      setLastName('');
      setPhone('');
      setCycle('prepa');
      setFiliereSearch('');
      setFiliereId('');
      setClassLevel('');
      setFormError('');
      setMotivation('');
      setConsent(false);
      setWebsite('');
      setRequestedPosition('member');
      setOpenForm(false);
      qc.invalidateQueries({ queryKey: ['club', club.id, 'applications'] });
    },
    onError: (error: Error) => {
      setFormError(error.message);
      toast.error(error.message);
    }
  });

  return (
    <div className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-3 sm:p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">Envie de rejoindre {club.club} ?</p>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">Vous pouvez candidater avec ou sans compte étudiant.</p>
        </div>
        {!openForm && <Button type="button" size="sm" onClick={() => setOpenForm(true)} className="min-h-11 gap-1.5 bg-red-600 text-xs font-semibold text-white hover:bg-red-700 sm:min-h-7"><UserPlus className="h-3.5 w-3.5" aria-hidden="true" /> Candidater sans compte</Button>}
      </div>

      {openForm && (
        <form onSubmit={(event) => {
          event.preventDefault();
          setFormError('');
          if (!filiereId || !classLevel) {
            setFormError('Choisissez une filière et une classe dans les listes.');
            return;
          }
          if (motivation.trim().length < 20) {
            setFormError('Écrivez au moins 20 caractères pour votre motivation.');
            return;
          }
          if (!consent) {
            setFormError('Votre accord est nécessaire pour transmettre la candidature.');
            return;
          }
          guestMutation.mutate();
        }} className="space-y-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Les champs marqués d’un astérisque sont obligatoires.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor={`guest-first-${club.id}`}>Prénom *</Label><Input id={`guest-first-${club.id}`} className="h-11" autoComplete="given-name" maxLength={80} minLength={2} required value={firstName} onChange={(event) => setFirstName(event.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor={`guest-last-${club.id}`}>Nom *</Label><Input id={`guest-last-${club.id}`} className="h-11" autoComplete="family-name" maxLength={80} minLength={2} required value={lastName} onChange={(event) => setLastName(event.target.value)} /></div>
          </div>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor={`guest-cycle-${club.id}`}>Cycle *</Label>
              <select id={`guest-cycle-${club.id}`} className="h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-base dark:border-zinc-700 dark:bg-zinc-950" value={cycle} onChange={(event) => {
                setCycle(event.target.value as CycleType);
                setFiliereSearch('');
                setFiliereId('');
                setClassLevel('');
              }}>
                <option value="prepa">Cycle préparatoire</option>
                <option value="filiere">Cycle ingénieur</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor={`guest-search-${club.id}`}>Rechercher une filière</Label>
              <Input id={`guest-search-${club.id}`} className="h-11" type="search" value={filiereSearch} onChange={(event) => {
                setFiliereSearch(event.target.value);
                setFiliereId('');
                setClassLevel('');
              }} placeholder="Nom ou abréviation" />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`guest-filiere-${club.id}`}>Filière *</Label>
              <select id={`guest-filiere-${club.id}`} required disabled={filieresQuery.isLoading || filieresQuery.isError || !filiereChoices.length} className="h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-base disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950" value={filiereId} onChange={(event) => { setFiliereId(event.target.value); setClassLevel(''); }}>
                <option value="">{filieresQuery.isLoading ? 'Chargement…' : 'Choisir une filière'}</option>
                {filiereChoices.map((filiere) => <option key={filiere.id} value={filiere.id}>{filiere.name} ({filiere.abbreviation})</option>)}
              </select>
              {filieresQuery.isError && <p role="alert" className="text-sm text-red-600">Impossible de charger les filières. <button type="button" className="underline" onClick={() => void filieresQuery.refetch()}>Réessayer</button></p>}
              {!filieresQuery.isLoading && !filieresQuery.isError && !filiereChoices.length && <p className="text-sm text-zinc-600 dark:text-zinc-400">Aucune filière ne correspond à cette recherche.</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor={`guest-class-${club.id}`}>Classe *</Label>
              <select id={`guest-class-${club.id}`} required disabled={!filiereId} className="h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-base disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950" value={classLevel} onChange={(event) => setClassLevel(event.target.value as ClassLevel | '')}>
                <option value="">Choisir une classe</option>
                {levelsByCycle[cycle].map((level) => <option key={level} value={level}>{level}</option>)}
              </select>
            </div>
            <div className="space-y-1"><Label htmlFor={`guest-phone-${club.id}`}>Numéro de téléphone *</Label><Input id={`guest-phone-${club.id}`} className="h-11" type="tel" inputMode="tel" autoComplete="tel" minLength={9} maxLength={20} pattern="\+?[0-9][0-9\s().-]{7,18}" required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="06 12 34 56 78" /></div>
          </div>
          <div className="space-y-1">
            <Label htmlFor={`guest-position-${club.id}`}>Poste souhaité</Label>
            <select id={`guest-position-${club.id}`} value={requestedPosition} onChange={(event) => setRequestedPosition(event.target.value as 'member' | 'bureau')} className="h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-base dark:border-zinc-700 dark:bg-zinc-950"><option value="member">Membre</option><option value="bureau">Membre du bureau</option></select>
          </div>
          <div className="space-y-1"><Label htmlFor={`guest-motivation-${club.id}`}>Message de motivation *</Label><Textarea id={`guest-motivation-${club.id}`} minLength={20} maxLength={1000} rows={4} required value={motivation} onChange={(event) => setMotivation(event.target.value)} placeholder="Expliquez brièvement votre intérêt pour le club…" className="rounded-xl" /><p className="text-right text-[11px] text-zinc-500">{motivation.length}/1000</p></div>

          <div className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden" aria-hidden="true"><label htmlFor={`guest-website-${club.id}`}>Ne pas remplir</label><input id={`guest-website-${club.id}`} name="website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} /></div>

          <div className="rounded-xl border border-zinc-200 bg-white/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
            <label htmlFor={`guest-consent-${club.id}`} className="flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300"><input id={`guest-consent-${club.id}`} type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-red-600" /><span>J’accepte que mon prénom et mon nom, mon téléphone, ma filière et ma classe, le rôle demandé et mon message de motivation soient transmis à la présidence de ce club uniquement pour examiner ma candidature. Ces informations ne seront pas affichées publiquement. <Link to="/privacy" className="font-semibold underline hover:text-red-600">Politique de confidentialité</Link>.</span></label>
          </div>
          {formError && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{formError}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button type="button" variant="outline" className="min-h-11" onClick={() => setOpenForm(false)}>Annuler</Button><Button type="submit" size="sm" disabled={guestMutation.isPending || filieresQuery.isLoading || filieresQuery.isError} className="min-h-11 gap-1.5 bg-red-600 text-white hover:bg-red-700">{guestMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />} Envoyer ma candidature</Button></div>
        </form>
      )}
    </div>
  );
}
