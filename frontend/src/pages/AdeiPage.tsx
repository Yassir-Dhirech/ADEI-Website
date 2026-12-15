import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Award, ExternalLink, Mail, Phone, Settings2, Users } from 'lucide-react';
import { apiRequest, getImageUrl } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { usePageMeta } from '@/hooks/usePageMeta';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import { PartnerMarquee } from '@/components/common/PartnerMarquee';
import { FeedbackAchievementsSection } from '@/components/feedback/FeedbackAchievementsSection';
import type { AdeiMemberItem } from '@/types/api';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { PageHero, CardSkeletonGrid, Modal } from '@/components/ui';

const EMPTY_MEMBERS: AdeiMemberItem[] = [];

function academicMandateForToday() {
  const parts = new Intl.DateTimeFormat('en', { timeZone: 'Africa/Casablanca', year: 'numeric', month: 'numeric' }).formatToParts(new Date());
  const year = Number(parts.find((part) => part.type === 'year')?.value);
  const month = Number(parts.find((part) => part.type === 'month')?.value);
  const academicStart = month >= 9 ? year : year - 1;
  return `${academicStart}/${academicStart + 1}`;
}

function mandateStartYear(value: string) {
  const match = value.match(/(20\d{2})/);
  return match ? Number(match[1]) : 0;
}

const CURRENT_ACADEMIC_MANDATE = academicMandateForToday();

function getInitials(name: string) {
  return name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'AD';
}

function safeWebsite(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export function AdeiPage() {
  usePageMeta({
    title: 'ADEI & Bureaux',
    description: 'Découvrez le rôle de l’ADEI ENSA Fès, les actions menées et les membres du bureau actuel et des mandats précédents.',
    path: '/adei'
  });

  const { user } = useAuth();
  const membersQuery = useQuery({
    queryKey: ['adei-members'],
    queryFn: () => apiRequest<AdeiMemberItem[]>('/adei-members')
  });
  const members = membersQuery.data?.data ?? EMPTY_MEMBERS;
  const currentMandate = CURRENT_ACADEMIC_MANDATE;
  const mandates = useMemo(() => {
    const years = new Set(members.map((member) => member.mandate?.trim()).filter((value): value is string => Boolean(value)));
    const sorted = Array.from(years).sort((a, b) => mandateStartYear(b) - mandateStartYear(a) || b.localeCompare(a));
    if (sorted.includes(currentMandate)) return [currentMandate, ...sorted.filter((mandate) => mandate !== currentMandate)];
    return sorted.length > 0 ? sorted : [currentMandate];
  }, [members, currentMandate]);

  const [mandateIndex, setMandateIndex] = useState(0);
  const [selectedMember, setSelectedMember] = useState<AdeiMemberItem | null>(null);
  const currentIndex = Math.min(mandateIndex, Math.max(0, mandates.length - 1));
  const activeMandate = mandates[currentIndex] || currentMandate;
  const mandateMembers = useMemo(
    () => members.filter((member) => (member.mandate?.trim() || currentMandate) === activeMandate),
    [members, activeMandate, currentMandate]
  );
  const presidency = mandateMembers.filter((member) => /president/i.test(member.role));
  const otherMembers = mandateMembers.filter((member) => !/president/i.test(member.role));
  const linkedinUrl = safeWebsite(selectedMember?.linkedin);

  return (
    <div className="space-y-10">
      <PageHero
        badge="Association des étudiants ingénieurs"
        title="ADEI ENSA Fès"
        subtitle="Découvrez l’association, les actions menées et les équipes qui représentent les étudiants ingénieurs."
        image="/images/hero-about.webp"
      />

      <section className="rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-sm sm:p-8 dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-600">Qui sommes-nous ?</p>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight">Une association au service des étudiants</h2>
        <p className="mt-3 max-w-4xl text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
          L’ADEI représente les étudiants ingénieurs de l’ENSA Fès et contribue à faire vivre le campus. Elle facilite les échanges entre les étudiants, l’école, les clubs et les partenaires, et porte les initiatives qui améliorent la vie étudiante.
        </p>
      </section>

      <FeedbackAchievementsSection />

      <section aria-labelledby="adei-board-heading" className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-red-600">
              <Award className="h-4 w-4" aria-hidden="true" /> Équipe ADEI
            </p>
            <h2 id="adei-board-heading" className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Les bureaux ADEI</h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Le mandat de l’année en cours s’affiche en premier. Les flèches permettent de consulter les anciens bureaux.</p>
          </div>
          {user?.role === 'admin' && (
            <Link to="/admin/adei-members" className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-600 hover:text-white dark:text-red-400">
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" /> Gérer les mandats
            </Link>
          )}
        </div>

        {!membersQuery.isLoading && !membersQuery.isError && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <button
              type="button"
              onClick={() => setMandateIndex((index) => Math.min(index + 1, mandates.length - 1))}
              disabled={currentIndex >= mandates.length - 1}
              aria-label="Afficher le mandat précédent, plus ancien"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-white transition hover:border-red-400 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="min-w-0 text-center" aria-live="polite">
              <Badge className={activeMandate === currentMandate ? 'bg-emerald-600 text-white' : currentIndex === 0 ? 'bg-blue-700 text-white' : 'bg-zinc-700 text-white'}>
                {activeMandate === currentMandate ? 'Mandat actuel' : currentIndex === 0 ? 'Bureau le plus récent' : 'Archive'}
              </Badge>
              <p className="mt-1 text-lg font-extrabold">Bureau {activeMandate}</p>
              <p className="text-xs text-zinc-500">{mandateMembers.length} membre{mandateMembers.length > 1 ? 's' : ''}</p>
            </div>
            <button
              type="button"
              onClick={() => setMandateIndex((index) => Math.max(index - 1, 0))}
              disabled={currentIndex === 0}
              aria-label="Afficher le mandat suivant, plus récent"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-white transition hover:border-red-400 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {membersQuery.isLoading ? (
          <CardSkeletonGrid count={4} />
        ) : membersQuery.isError ? (
          <QueryErrorState title="Impossible de charger les membres du bureau" onRetry={() => void membersQuery.refetch()} />
        ) : mandateMembers.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-zinc-300 bg-zinc-50 px-6 py-12 text-center dark:border-zinc-800 dark:bg-zinc-900/60">
            <Users className="mx-auto h-8 w-8 text-zinc-400" aria-hidden="true" />
            <h3 className="mt-3 font-bold">Aucun membre enregistré pour le mandat {activeMandate}</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-zinc-500">Les informations du bureau s’afficheront ici dès qu’elles auront été ajoutées dans l’administration ADEI.</p>
            {user?.role === 'admin' && <Link to="/admin/adei-members" className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700"><Settings2 className="h-4 w-4" aria-hidden="true" /> Ajouter les membres du bureau</Link>}
          </div>
        ) : (
          <div className="space-y-7">
            {presidency.length > 0 && (
              <section className="space-y-3">
                <h3 className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-red-600">Présidence</h3>
                <div className="mx-auto grid max-w-3xl gap-4 sm:grid-cols-2">
                  {presidency.map((member, index) => (
                    <motion.button
                      key={member.id}
                      type="button"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      whileHover={{ y: -3 }}
                      onClick={() => setSelectedMember(member)}
                      aria-label={`Afficher les coordonnées de ${member.name}, ${member.role}`}
                      className="flex min-h-48 w-full flex-col items-center justify-center rounded-3xl border border-red-500/35 bg-white p-6 text-center shadow-sm transition hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:bg-zinc-900"
                    >
                      <Avatar className="h-20 w-20 border-2 border-red-500/30">
                        {member.photo && <AvatarImage src={getImageUrl(member.photo)} alt={member.name} />}
                        <AvatarFallback className="bg-red-500/10 font-bold text-red-600">{getInitials(member.name)}</AvatarFallback>
                      </Avatar>
                      <span className="mt-3 text-base font-extrabold">{member.name}</span>
                      <Badge className="mt-1 bg-red-600 text-white">{member.role}</Badge>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-red-600">Voir les coordonnées <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></span>
                    </motion.button>
                  ))}
                </div>
              </section>
            )}

            {otherMembers.length > 0 && (
              <section className="space-y-3">
                <h3 className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-zinc-500">
                  <Users className="h-4 w-4 text-red-600" aria-hidden="true" /> Bureau &amp; pôles
                </h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {otherMembers.map((member, index) => (
                    <motion.button
                      key={member.id}
                      type="button"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(index * 0.04, 0.2) }}
                      whileHover={{ y: -2 }}
                      onClick={() => setSelectedMember(member)}
                      aria-label={`Afficher les coordonnées de ${member.name}, ${member.role}`}
                      className="flex min-h-24 w-full items-center gap-3 rounded-2xl border border-zinc-200/80 bg-white p-4 text-left shadow-sm transition hover:border-red-500/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <Avatar className="h-14 w-14 shrink-0 border border-zinc-200 dark:border-zinc-700">
                        {member.photo && <AvatarImage src={getImageUrl(member.photo)} alt={member.name} />}
                        <AvatarFallback className="bg-zinc-100 text-sm font-bold dark:bg-zinc-800">{getInitials(member.name)}</AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-extrabold">{member.name}</span>
                        <span className="mt-0.5 block truncate text-xs font-semibold text-red-600 dark:text-red-400">{member.role}</span>
                        <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-500">Coordonnées <ArrowRight className="h-3 w-3" aria-hidden="true" /></span>
                      </span>
                    </motion.button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </section>

      <PartnerMarquee showLink={false} />

      <Modal open={Boolean(selectedMember)} onClose={() => setSelectedMember(null)} title={selectedMember?.name || 'Coordonnées'}>
        {selectedMember && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar className="h-20 w-20 border border-zinc-200 dark:border-zinc-700">
                {selectedMember.photo && <AvatarImage src={getImageUrl(selectedMember.photo)} alt={selectedMember.name} />}
                <AvatarFallback className="bg-red-500/10 text-lg font-bold text-red-600">{getInitials(selectedMember.name)}</AvatarFallback>
              </Avatar>
              <div>
                <Badge>{selectedMember.role}</Badge>
                <p className="mt-2 text-xs text-zinc-500">Mandat {selectedMember.mandate || activeMandate}</p>
              </div>
            </div>
            <div className="space-y-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <a href={`mailto:${selectedMember.email}`} className="flex min-h-11 items-center gap-2 rounded-xl bg-zinc-50 px-3 text-sm font-medium hover:text-red-600 dark:bg-zinc-800">
                <Mail className="h-4 w-4 text-red-600" aria-hidden="true" /> {selectedMember.email}
              </a>
              {selectedMember.phone && (
                <a href={`tel:${selectedMember.phone.replace(/[^+\d]/g, '')}`} className="flex min-h-11 items-center gap-2 rounded-xl bg-zinc-50 px-3 text-sm font-medium hover:text-red-600 dark:bg-zinc-800">
                  <Phone className="h-4 w-4 text-red-600" aria-hidden="true" /> {selectedMember.phone}
                </a>
              )}
              {linkedinUrl && (
                <a href={linkedinUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2 rounded-xl bg-zinc-50 px-3 text-sm font-medium hover:text-red-600 dark:bg-zinc-800">
                  <ExternalLink className="h-4 w-4 text-red-600" aria-hidden="true" /> LinkedIn
                </a>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
