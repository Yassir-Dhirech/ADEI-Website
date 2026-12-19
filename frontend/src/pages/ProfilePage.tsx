import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Shield,
  Users,
  XCircle
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { usePageMeta } from '@/hooks/usePageMeta';
import type { ClubApplicationItem, EventItem, ProfileChangeRequestItem } from '@/types/api';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';

export function ProfilePage() {
  usePageMeta({
    title: 'Mon Profil Étudiant',
    description: 'Gérez votre compte, vos inscriptions aux événements, vos candidatures aux clubs et vos préférences email.'
  });

  const { user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [digestEnabled, setDigestEnabled] = useState<boolean>(user?.digestSubscribed ?? true);
  const [profileDraft, setProfileDraft] = useState({
    username: user?.username ?? '',
    phone: user?.phone ?? '',
    filiere: user?.filiere ?? '',
    classe: user?.classe ?? ''
  });

  const profileRequestQuery = useQuery({
    queryKey: ['profile', 'change-request'],
    queryFn: () => apiRequest<ProfileChangeRequestItem | null>('/users/me/profile-change-request'),
    enabled: Boolean(user)
  });

  const profileRequestMutation = useMutation({
    mutationFn: () => apiRequest<ProfileChangeRequestItem>('/users/me/profile-change-request', {
      method: 'POST',
      body: JSON.stringify({
        username: profileDraft.username,
        phone: profileDraft.phone.trim() || null,
        filiere: profileDraft.filiere.trim() || null,
        classe: profileDraft.classe.trim() || null
      })
    }),
    onSuccess: (response) => {
      toast.success(response.message || 'Demande envoyée à l’administration.');
      void profileRequestQuery.refetch();
    },
    onError: (error: Error) => toast.error(error.message)
  });

  const eventsQuery = useQuery({
    queryKey: ['events', 'profile'],
    queryFn: () => apiRequest<EventItem[]>('/events?page=1&limit=50'),
    enabled: Boolean(user)
  });

  const myAppsQuery = useQuery({
    queryKey: ['clubs', 'my-applications'],
    queryFn: () => apiRequest<ClubApplicationItem[]>('/clubs/my-applications'),
    enabled: Boolean(user)
  });

  const digestMutation = useMutation({
    mutationFn: (nextValue: boolean) =>
      apiRequest<{ digestSubscribed: boolean }>('/users/me/preferences', {
        method: 'PATCH',
        body: JSON.stringify({ digestSubscribed: nextValue })
      }),
    onSuccess: (res) => {
      setDigestEnabled(res.data.digestSubscribed);
      toast.success(res.message || 'Préférences mises à jour');
    },
    onError: (err: Error) => toast.error(err.message)
  });

  const rules = {
    minLength: newPassword.length >= 8,
    match: newPassword.length > 0 && newPassword === confirmPassword,
    different: newPassword.length > 0 && newPassword !== currentPassword
  };
  const canSubmit = rules.minLength && rules.match && rules.different && currentPassword.length > 0;

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    try {
      const res = await apiRequest('/users/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword })
      });
      toast.success(res.message || 'Mot de passe modifié avec succès !');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors du changement');
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  const badges = [
    user.role === 'admin' && 'Administrateur',
    user.is_president && 'Président',
    user.is_bureau_adei && 'Bureau ADEI',
    user.is_membre_adei && 'Membre ADEI',
    user.is_representant && 'Représentant'
  ].filter(Boolean) as string[];

  const registeredEvents = (eventsQuery.data?.data ?? []).filter((ev) => ev.isRegistered);
  const myApplications = (myAppsQuery.data?.data ?? []).filter((app) => app.status !== 'left');

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto max-w-5xl space-y-6"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Account Identity Card */}
        <div className="space-y-5 rounded-3xl border border-zinc-200/80 bg-white p-7 shadow-sm lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16 border-2 border-red-500/30">
              <AvatarFallback className="bg-red-600 text-lg font-extrabold text-white">
                {user.username.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-extrabold">{user.username}</h1>
              <p className="truncate text-sm text-zinc-600 dark:text-zinc-400">{user.email}</p>
            </div>
          </div>

          <section className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950" aria-labelledby="profile-change-title">
            <h2 id="profile-change-title" className="text-sm font-bold">Demander une modification du profil</h2>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              Vos changements seront appliqués après validation par un administrateur. Pour modifier l’adresse email, contactez l’ADEI afin de vérifier votre identité.
            </p>
            {profileRequestQuery.data?.data?.status === 'pending' ? (
              <p role="status" className="mt-3 rounded-xl bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                Votre demande du {new Date(profileRequestQuery.data.data.createdAt).toLocaleDateString('fr-FR')} est en attente de validation.
              </p>
            ) : (
              <form
                className="mt-3 grid gap-3 sm:grid-cols-2"
                onSubmit={(event) => { event.preventDefault(); profileRequestMutation.mutate(); }}
              >
                <div className="space-y-1"><Label htmlFor="profile-username">Nom affiché</Label><Input id="profile-username" required minLength={2} maxLength={50} value={profileDraft.username} onChange={(event) => setProfileDraft((draft) => ({ ...draft, username: event.target.value }))} /></div>
                <div className="space-y-1"><Label htmlFor="profile-phone">Téléphone</Label><Input id="profile-phone" maxLength={30} value={profileDraft.phone} onChange={(event) => setProfileDraft((draft) => ({ ...draft, phone: event.target.value }))} /></div>
                <div className="space-y-1"><Label htmlFor="profile-filiere">Filière</Label><Input id="profile-filiere" maxLength={150} value={profileDraft.filiere} onChange={(event) => setProfileDraft((draft) => ({ ...draft, filiere: event.target.value }))} /></div>
                <div className="space-y-1"><Label htmlFor="profile-classe">Classe / année</Label><Input id="profile-classe" maxLength={150} value={profileDraft.classe} onChange={(event) => setProfileDraft((draft) => ({ ...draft, classe: event.target.value }))} /></div>
                <Button type="submit" className="sm:col-span-2" disabled={profileRequestMutation.isPending || profileRequestQuery.isLoading}>
                  {profileRequestMutation.isPending ? 'Envoi…' : 'Envoyer pour validation'}
                </Button>
              </form>
            )}
            {profileRequestQuery.data?.data?.status === 'rejected' && (
              <p role="status" className="mt-3 text-xs text-red-700 dark:text-red-300">Votre dernière demande a été refusée. Vous pouvez envoyer une nouvelle demande.</p>
            )}
          </section>

          <Separator />

          <div className="space-y-2.5">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              <Shield className="h-3.5 w-3.5 text-red-600" aria-hidden="true" /> Rôle &amp; Badges
            </p>
            <div className="flex flex-wrap gap-2">
              {badges.length > 0 ? (
                badges.map((b) => (
                  <Badge key={b} className={b === 'Administrateur' ? 'bg-red-600 text-white' : ''} variant={b === 'Administrateur' ? 'default' : 'secondary'}>
                    {b}
                  </Badge>
                ))
              ) : (
                <Badge variant="secondary">Étudiant</Badge>
              )}
            </div>
          </div>

          {(user.filiere || user.classe || user.phone) && (
            <>
              <Separator />
              <div className="space-y-2 text-xs">
                <p className="font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Parcours Académique</p>
                {user.filiere && (
                  <div className="flex justify-between text-zinc-700 dark:text-zinc-300">
                    <span className="text-zinc-500 dark:text-zinc-400">Filière :</span>
                    <span className="font-semibold">{user.filiere}</span>
                  </div>
                )}
                {user.classe && (
                  <div className="flex justify-between text-zinc-700 dark:text-zinc-300">
                    <span className="text-zinc-500 dark:text-zinc-400">Classe / Année :</span>
                    <span className="font-semibold">{user.classe}</span>
                  </div>
                )}
                {user.phone && (
                  <div className="flex justify-between text-zinc-700 dark:text-zinc-300">
                    <span className="text-zinc-500 dark:text-zinc-400">Téléphone :</span>
                    <span className="font-semibold">{user.phone}</span>
                  </div>
                )}
              </div>
            </>
          )}

          <Separator />

          {/* Digest Hebdomadaire */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-zinc-100">
                <Bell className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                Digest hebdomadaire
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-600 dark:text-zinc-400">
                Recevoir chaque semaine le résumé des actualités et événements.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant={digestEnabled ? 'default' : 'outline'}
              disabled={digestMutation.isPending}
              onClick={() => digestMutation.mutate(!digestEnabled)}
              className={digestEnabled ? 'shrink-0 bg-emerald-600 text-xs text-white hover:bg-emerald-700' : 'shrink-0 text-xs'}
            >
              {digestMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : digestEnabled ? 'Activé' : 'Désactivé'}
            </Button>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-xs font-semibold">Mot de passe oublié ou besoin d&apos;assistance ?</p>
            <div className="mt-2 flex flex-wrap gap-3 text-xs font-bold">
              <Link to="/forgot-password" className="text-red-600 hover:underline dark:text-red-400">
                Réinitialiser par email →
              </Link>
              <Link to="/contact" className="text-zinc-600 hover:underline dark:text-zinc-400">
                Contacter l&apos;ADEI →
              </Link>
            </div>
          </div>
        </div>

        {/* Right Security Card */}
        <div className="rounded-3xl border border-zinc-200/80 bg-white p-7 shadow-sm lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="rounded-xl bg-red-500/10 p-2 text-red-600">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold">Sécurité du mot de passe</h2>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">Minimum 8 caractères requis</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowPwd((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
            >
              {showPwd ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              {showPwd ? 'Masquer' : 'Afficher'}
            </button>
          </div>

          <form onSubmit={(e) => void handlePasswordChange(e)} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cur-pwd">Mot de passe actuel</Label>
              <Input
                id="cur-pwd"
                type={showPwd ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="h-10 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-pwd">Nouveau mot de passe</Label>
              <Input
                id="new-pwd"
                type={showPwd ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="h-10 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cnf-pwd">Confirmer le nouveau mot de passe</Label>
              <Input
                id="cnf-pwd"
                type={showPwd ? 'text' : 'password'}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="h-10 rounded-xl"
              />
            </div>

            <div className="grid gap-1.5 rounded-2xl bg-zinc-50 p-3.5 text-xs dark:bg-zinc-950">
              {[
                { ok: rules.minLength, label: 'Au moins 8 caractères' },
                { ok: rules.match, label: 'Confirmation identique' },
                { ok: rules.different, label: 'Différent du mot de passe actuel' }
              ].map((r) => (
                <div key={r.label} className={`flex items-center gap-2 ${r.ok ? 'text-emerald-600' : 'text-zinc-500'}`}>
                  {r.ok ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <XCircle className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{r.label}</span>
                </div>
              ))}
            </div>

            <Button
              type="submit"
              disabled={!canSubmit || loading}
              className="h-10 rounded-xl bg-red-600 px-5 text-white hover:bg-red-700"
            >
              {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Mise à jour…</> : 'Mettre à jour le mot de passe'}
            </Button>
          </form>
        </div>
      </div>

      {/* Student Activity Hub: Registered Events + Club Applications */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <CalendarDays className="h-4 w-4 text-red-600" aria-hidden="true" />
              Mes événements ({registeredEvents.length})
            </h2>
            <Link to="/news?tab=events" className="text-xs font-semibold text-red-600 hover:underline">
              Tous les événements →
            </Link>
          </div>

          {eventsQuery.isLoading ? (
            <div className="h-20 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
          ) : registeredEvents.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-zinc-200 p-5 text-center text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
              Vous n&apos;êtes inscrit à aucun événement pour le moment.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {registeredEvents.map((ev) => (
                <li
                  key={ev.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60"
                >
                  <div className="min-w-0">
                    <Link to={`/events/${ev.id}`} className="block truncate text-sm font-bold hover:text-red-600">
                      {ev.title}
                    </Link>
                    <p className="truncate text-xs text-zinc-600 dark:text-zinc-400">
                      {ev.date} · {ev.time} · {ev.location}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-4 rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <Users className="h-4 w-4 text-red-600" aria-hidden="true" />
              Mes candidatures &amp; clubs ({myApplications.length})
            </h2>
            <Link to="/clubs" className="text-xs font-semibold text-red-600 hover:underline">
              Explorer les clubs →
            </Link>
          </div>

          {myAppsQuery.isLoading ? (
            <div className="h-20 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
          ) : myApplications.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-zinc-200 p-5 text-center text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
              Aucune candidature envoyée. Rejoignez un club depuis la page Clubs !
            </p>
          ) : (
            <ul className="space-y-2.5">
              {myApplications.map((app) => (
                <li
                  key={app.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{app.club?.club || `Club #${app.clubId}`}</p>
                    <p className="truncate text-xs text-zinc-600 dark:text-zinc-400">
                      {app.pole ? `Pôle : ${app.pole}` : 'Membre'} · {app.academicYear}
                    </p>
                  </div>
                  {app.status === 'active' && (
                    <Badge className="gap-1 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Membre
                    </Badge>
                  )}
                  {app.status === 'pending' && (
                    <Badge className="gap-1 bg-amber-500/15 text-amber-800 dark:text-amber-300">
                      <Clock className="h-3 w-3" aria-hidden="true" /> En attente
                    </Badge>
                  )}
                  {app.status === 'rejected' && (
                    <Badge className="gap-1 bg-rose-500/15 text-rose-800 dark:text-rose-300">
                      <XCircle className="h-3 w-3" aria-hidden="true" /> Refusée
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </motion.div>
  );
}
