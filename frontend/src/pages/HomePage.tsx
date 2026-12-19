import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Clock,
  ArrowRight,
  Calendar,
  CalendarPlus,
  Archive,
  MapPin,
  Newspaper,
  GraduationCap,
  Sparkles,
  MessageSquareHeart,
  ExternalLink,
  FileText
} from 'lucide-react';
import { apiRequest, getImageUrl } from '@/lib/api';
import { usePageMeta } from '@/hooks/usePageMeta';
import { buildGoogleCalendarUrl } from '@/lib/calendar';
import { EventPhotoGallery } from '@/components/events/EventPhotoGallery';
import { PartnerMarquee } from '@/components/common/PartnerMarquee';
import { QueryErrorState } from '@/components/common/QueryErrorState';
import type { NewsItem, EventItem } from '@/types/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Modal, CardSkeletonGrid } from '@/components/ui';

function parseSafeDate(dateStr?: string | null, timeStr?: string | null): Date | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  if (!trimmed) return null;

  let year: number | null = null;
  let month: number | null = null;
  let day: number | null = null;

  const isoMatch = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (isoMatch) {
    year = parseInt(isoMatch[1], 10);
    month = parseInt(isoMatch[2], 10) - 1;
    day = parseInt(isoMatch[3], 10);
  } else {
    const frMatch = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
    if (frMatch) {
      day = parseInt(frMatch[1], 10);
      month = parseInt(frMatch[2], 10) - 1;
      year = parseInt(frMatch[3], 10);
    }
  }

  let d: Date;
  if (year !== null && month !== null && day !== null) {
    d = new Date(year, month, day);
  } else {
    d = new Date(trimmed);
  }

  if (isNaN(d.getTime())) return null;

  if (timeStr && typeof timeStr === 'string' && timeStr.includes(':')) {
    const [h, m] = timeStr.split(':').map((s) => parseInt(s, 10));
    if (!isNaN(h)) d.setHours(h);
    if (!isNaN(m)) d.setMinutes(m);
  }

  return d;
}

function checkIsPast(dateStr?: string | null, timeStr?: string | null): boolean {
  if (!dateStr) return false;
  const parsed = parseSafeDate(dateStr, timeStr);
  if (!parsed) return false;
  const now = new Date();
  if (!timeStr) {
    const endOfDay = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 23, 59, 59, 999);
    return endOfDay.getTime() < now.getTime();
  }
  return parsed.getTime() < now.getTime();
}

function formatDateBadge(dateStr?: string | null) {
  if (!dateStr) return { day: '—', month: '—' };
  const parsed = parseSafeDate(dateStr);
  if (!parsed) {
    return { day: '—', month: String(dateStr).slice(0, 6) };
  }
  return {
    day: String(parsed.getDate()).padStart(2, '0'),
    month: parsed.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '').toUpperCase()
  };
}

function getEventCountdown(dateStr?: string | null, timeStr?: string | null): string | null {
  const target = parseSafeDate(dateStr, timeStr);
  if (!target) return null;

  const now = new Date();
  const targetDay = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const diffDays = Math.round((targetDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return null;
  if (diffDays === 0 && timeStr && target.getTime() < now.getTime()) return null;
  if (diffDays > 7) return null;

  if (diffDays === 0) return "Aujourd'hui";
  if (diffDays === 1) return 'Demain';
  return `Dans ${diffDays} jours`;
}

export function HomePage() {
  usePageMeta({
    title: 'Accueil · Vie étudiante ENSA Fès',
    description:
      'Portail officiel de l’Association des Étudiants Ingénieurs (ADEI) de l’ENSA Fès : actualités, événements, clubs, filières et boîte à idées.'
  });
  const [selectedNews, setSelectedNews] = useState<NewsItem | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const newsQuery = useQuery({ queryKey: ['news', 1, 4], queryFn: () => apiRequest<NewsItem[]>('/news?page=1&limit=4') });
  const eventsQuery = useQuery({ queryKey: ['events', 'home'], queryFn: () => apiRequest<EventItem[]>('/events?page=1&limit=12') });
  const newsList = newsQuery.data?.data ?? [];
  const featuredNews = newsList[0] ?? null;
  const secondaryNews = newsList.slice(1, 4);
  const rawEvents = eventsQuery.data?.data ?? [];
  const eventsList = rawEvents
    .filter((event) => !checkIsPast(event.date, event.time))
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    .slice(0, 3);

  const quickLinks = [
    { label: 'Actualités', icon: Newspaper, to: '/news' },
    { label: 'Événements', icon: Calendar, to: '/news?tab=events' },
    { label: 'Filières', icon: GraduationCap, to: '/ensa' },
    { label: 'Boîte à idées', icon: MessageSquareHeart, to: '/feedbacks' }
  ];

  return (
    <div className="space-y-12 sm:space-y-16">
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="relative grid min-h-[420px] overflow-hidden rounded-[2rem] border border-zinc-200/60 bg-zinc-950 text-white shadow-2xl lg:grid-cols-[1.05fr_.95fr] dark:border-zinc-800"
      >
        <img
          src="/images/hero-home.webp"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-red-950/95 via-zinc-950/95 to-black/90" />
        <div aria-hidden="true" className="absolute -left-24 -top-32 h-96 w-96 rounded-full bg-red-600/25 blur-3xl" />

        <div className="relative z-10 flex flex-col items-start justify-center px-6 py-12 sm:px-10 lg:px-14 lg:py-16">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-red-400/30 bg-red-500/15 px-4 py-1.5 text-xs font-semibold text-red-200 backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> L&apos;association des étudiants ingénieurs · ENSA Fès
          </div>

          <h1 className="max-w-2xl text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl xl:text-6xl">
            La vie étudiante <span className="text-red-400">commence ici.</span>
          </h1>

          <p className="mt-5 max-w-xl text-sm leading-relaxed text-zinc-300 sm:text-base">
            Retrouvez les événements, les initiatives et les ressources qui font vivre le campus de l&apos;ENSA Fès.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to="/clubs">
              <Button className="h-12 rounded-xl bg-red-600 px-6 text-sm font-semibold text-white shadow-lg shadow-red-600/30 hover:bg-red-700">
                Explorer la vie étudiante <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/adei">
              <Button variant="outline" className="h-12 rounded-xl border-white/25 bg-white/10 px-6 text-sm font-semibold text-white hover:bg-white/20">
                À propos de l&apos;ADEI
              </Button>
            </Link>
          </div>
        </div>
        <div className="relative z-10 hidden min-h-[340px] items-end p-6 sm:p-8 lg:flex">
          <div className="absolute inset-5 overflow-hidden rounded-[1.6rem] border border-white/15">
            <img src="/images/hero-home.webp" alt="Campus de l’ENSA Fès" className="h-full w-full object-cover opacity-70" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />
          </div>
          <div className="relative m-2 w-full rounded-2xl border border-white/15 bg-zinc-950/60 p-5 backdrop-blur-md">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-300">Le campus en mouvement</p>
            <p className="mt-2 text-xl font-extrabold">Apprendre, créer, partager.</p>
            <p className="mt-1 text-sm text-zinc-300">Un espace pour découvrir ce qui se passe et prendre part aux projets étudiants.</p>
          </div>
        </div>
      </motion.section>

      <section aria-labelledby="quick-links-title" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-700 dark:text-red-400">Commencer ici</p>
            <h2 id="quick-links-title" className="mt-1 text-xl font-extrabold tracking-tight sm:text-2xl">Que souhaitez-vous découvrir ?</h2>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {quickLinks.map((item) => (
            <Link key={item.to} to={item.to} className="group flex min-h-24 items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-red-500/40 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
              <span className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-500/10 text-red-700 dark:text-red-400"><item.icon className="h-5 w-5" aria-hidden="true" /></span><span className="text-sm font-bold">{item.label}</span></span>
              <ArrowRight className="h-4 w-4 shrink-0 text-zinc-500 transition group-hover:translate-x-1 group-hover:text-red-700 dark:text-zinc-400 dark:group-hover:text-red-400" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex items-end justify-between gap-3">
          <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-700 dark:text-red-400">À suivre</p>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">À la une & actualités</h2>
          </div>
          <Link to="/news?tab=news" className="inline-flex items-center gap-1 text-sm font-semibold text-red-700 hover:underline dark:text-red-400">
            Toutes les actualités <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.25fr_.75fr]">
          <motion.article
            whileHover={{ y: -3 }}
            onClick={() => featuredNews && setSelectedNews(featuredNews)}
            className="group relative flex min-h-[340px] cursor-pointer flex-col justify-end overflow-hidden rounded-3xl border border-zinc-200/80 bg-zinc-900 p-6 text-white shadow-lg sm:p-9 dark:border-zinc-800"
          >
            <img
              src={featuredNews?.image ? getImageUrl(featuredNews.image, { width: 960 }) : '/images/hero-news.webp'}
              alt={featuredNews?.title || 'Actualités ADEI'}
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover opacity-55 transition duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent" />
            <div className="relative z-10 space-y-2.5">
              <div className="flex items-center gap-2">
                <Badge className="bg-red-600 text-white hover:bg-red-600">{featuredNews?.category || 'À la une'}</Badge>
                {featuredNews && <span className="text-xs text-zinc-300">{featuredNews.date}</span>}
              </div>
              <h3 className="text-2xl font-extrabold leading-tight sm:text-3xl">
                {featuredNews ? featuredNews.title : 'Restez connecté aux dernières annonces de l’ADEI'}
              </h3>
              <p className="line-clamp-2 text-sm text-zinc-300">
                {featuredNews ? featuredNews.content : 'Les prochaines actualités, communiqués et événements majeurs apparaîtront ici dès leur publication.'}
              </p>
              {featuredNews && <button type="button" onClick={() => setSelectedNews(featuredNews)} className="mt-1 inline-flex items-center gap-1 rounded text-sm font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">Lire l’actualité <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>}
            </div>
          </motion.article>

          <div className="space-y-3">
            {newsQuery.isLoading ? <CardSkeletonGrid count={3} /> : newsQuery.isError ? (
              <QueryErrorState title="Impossible de charger les actualités" onRetry={() => void newsQuery.refetch()} />
            ) : secondaryNews.length > 0 ? secondaryNews.map((item) => (
              <motion.article
                key={item.id}
                whileHover={{ x: 3 }}
                onClick={() => setSelectedNews(item)}
                className="group grid cursor-pointer gap-2 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm transition hover:border-red-500/50 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 sm:flex-col sm:items-start">
                  <Badge variant="secondary">{item.category || 'ADEI'}</Badge>
                  <time>{item.date}</time>
                </div>
                <div>
                  <h3 className="font-bold group-hover:text-red-700 dark:group-hover:text-red-400">{item.title}</h3>
                  <p className="mt-1 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">{item.content}</p>
                </div>
                <button type="button" onClick={() => setSelectedNews(item)} className="mt-1 inline-flex w-fit items-center gap-1 rounded text-xs font-semibold text-red-700 hover:underline focus-visible:outline-2 focus-visible:outline-red-700 dark:text-red-400">Lire l’actualité <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></button>
              </motion.article>
            )) : <p className="rounded-2xl border border-dashed border-zinc-300 p-6 text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">Pas encore d’autre actualité. Revenez bientôt !</p>}
          </div>
        </div>
      </section>

      {/* Events Timeline + Feedback Banner */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-extrabold tracking-tight">Prochains Événements</h2>
            <Link to="/events" className="text-sm font-semibold text-red-700 hover:underline dark:text-red-400">Tous les événements →</Link>
          </div>
          {eventsList.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-zinc-300 p-10 text-center text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
              Aucun événement programmé pour le moment.
            </div>
          ) : (
            <div className="space-y-3">
              {eventsList.map((ev) => {
                const isPast = checkIsPast(ev.date, ev.time);
                const countdown = !isPast ? getEventCountdown(ev.date, ev.time) : null;
                const badge = formatDateBadge(ev.date);
                return (
                  <motion.article
                    key={ev.id}
                    whileHover={{ x: 4 }}
                    onClick={() => setSelectedEvent(ev)}
                    className={`flex cursor-pointer flex-col gap-3 rounded-2xl border p-4 shadow-sm transition-all duration-300 sm:flex-row sm:items-center sm:justify-between ${
                      isPast
                        ? 'border-zinc-300/80 bg-zinc-100/70 opacity-70 grayscale-[85%] hover:opacity-100 hover:grayscale-0 hover:bg-white dark:border-zinc-800/60 dark:bg-zinc-900/50 dark:hover:bg-zinc-900'
                        : 'border-zinc-200/80 bg-white hover:border-red-500/50 dark:border-zinc-800 dark:bg-zinc-900'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl ${
                        isPast ? 'bg-zinc-200/80 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300' : 'bg-red-600/10 text-red-700 dark:text-red-400'
                      }`}>
                        <span className="text-base font-extrabold leading-none">{badge.day}</span>
                        <span className="mt-0.5 text-[9px] font-bold tracking-wider uppercase">{badge.month}</span>
                      </div>
                      <div>
                                                <div className="flex flex-wrap items-center gap-2">
                          {isPast ? (
                            <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                              Passé
                            </span>
                          ) : countdown ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/20 bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-400">
                              <span className="relative flex h-1.5 w-1.5">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
                                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-600" />
                              </span>
                              {countdown}
                            </span>
                          ) : null}
                          <h3 className={`font-bold transition ${isPast ? 'text-zinc-700 dark:text-zinc-300' : 'text-zinc-900 dark:text-white'}`}>{ev.title}</h3>
                        </div>
                        <p className="mt-0.5 flex flex-wrap items-center gap-2.5 text-xs text-zinc-600 dark:text-zinc-400">
                          <span className="inline-flex items-center gap-1">
                            <Clock className={`h-3 w-3 ${isPast ? 'text-zinc-600 dark:text-zinc-400' : 'text-red-700 dark:text-red-400'}`} /> {ev.time}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className={`h-3 w-3 ${isPast ? 'text-zinc-600 dark:text-zinc-400' : 'text-red-700 dark:text-red-400'}`} /> {ev.location}
                          </span>
                        </p>
                      </div>
                    </div>
                    <button type="button" onClick={() => setSelectedEvent(ev)} className={`rounded text-left text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 ${isPast ? 'text-zinc-700 dark:text-zinc-300' : 'text-red-700 dark:text-red-400'}`}>
                      {isPast ? "Archives →" : "Détails →"}
                    </button>
                  </motion.article>
                );
              })}
            </div>
          )}
        </div>

        {/* Creative CTA Card */}
        <div className="flex flex-col justify-between rounded-3xl bg-gradient-to-br from-red-600 to-rose-900 p-7 text-white shadow-xl lg:col-span-4">
          <div className="space-y-3">
            <div className="inline-flex rounded-2xl bg-white/15 p-3">
              <MessageSquareHeart className="h-6 w-6" />
            </div>
            <h3 className="text-2xl font-extrabold leading-tight">Une idée pour votre école ?</h3>
            <p className="text-sm text-red-100">
              Votre voix compte. Partagez vos suggestions, retours ou projets directement avec le bureau de l&apos;ADEI.
            </p>
          </div>
          <Link to="/feedbacks" className="mt-6">
            <Button className="h-11 w-full rounded-xl bg-white font-semibold text-red-700 hover:bg-zinc-100">
              Ouvrir la Boîte à Idées <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      <PartnerMarquee />

      {/* Detail Modals */}
      <Modal open={Boolean(selectedNews)} onClose={() => setSelectedNews(null)} title={selectedNews?.title || ''}>
        {selectedNews && (
          <div className="space-y-4">
            {selectedNews.image && <img src={getImageUrl(selectedNews.image)} alt={selectedNews.title} className="max-h-72 w-full rounded-xl object-cover" />}
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
              <Badge>{selectedNews.category || 'ADEI'}</Badge>
              <span>Publié le {selectedNews.date}</span>
              {selectedNews.organizer && <span>· Par {selectedNews.organizer}</span>}
            </div>
            <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">{selectedNews.content}</p>
            <div className="flex flex-wrap gap-3 pt-2">
              {selectedNews.document && (
                <a href={getImageUrl(selectedNews.document)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white">
                  <FileText className="h-4 w-4" /> Télécharger le document
                </a>
              )}
              {selectedNews.link && (
                <a href={selectedNews.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 px-4 py-2 text-xs font-semibold dark:border-zinc-700">
                  <ExternalLink className="h-4 w-4" /> Lien externe
                </a>
              )}
            </div>
          </div>
        )}
      </Modal>

            <Modal open={Boolean(selectedEvent)} onClose={() => setSelectedEvent(null)} title={selectedEvent?.title || ''}>
        {selectedEvent && (
          <div className="space-y-4">
            {selectedEvent.image && <img src={getImageUrl(selectedEvent.image)} alt={selectedEvent.title} className="max-h-72 w-full rounded-xl object-cover" />}
            
            {selectedEvent.date && checkIsPast(selectedEvent.date, selectedEvent.time) && (
              <div className="flex items-center gap-2.5 rounded-xl border border-zinc-200 bg-zinc-100/90 px-3.5 py-2.5 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-800/80 dark:text-zinc-400">
                <Archive className="h-4 w-4 shrink-0 text-zinc-600 dark:text-zinc-400" />
                <span>Cet événement a déjà eu lieu et fait partie des archives du campus.</span>
              </div>
            )}

            <div className="flex flex-wrap gap-3 text-xs text-zinc-600 dark:text-zinc-400">
              <Badge>{selectedEvent.date}</Badge>
              <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-red-700 dark:text-red-400" /> {selectedEvent.time}</span>
              <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-red-700 dark:text-red-400" /> {selectedEvent.location}</span>
            </div>
            
            <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">{selectedEvent.description}</p>
            
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <a
                href={buildGoogleCalendarUrl(selectedEvent)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
              >
                <CalendarPlus className="h-4 w-4 text-red-700 dark:text-red-400" aria-hidden="true" />
                Ajouter à Google Agenda
              </a>
              {selectedEvent.link && (
                <a
                  href={selectedEvent.link}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-red-700"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" /> Participer / S&apos;inscrire
                </a>
              )}
            </div>

            <EventPhotoGallery eventId={selectedEvent.id} eventTitle={selectedEvent.title} />
          </div>
        )}
      </Modal>
    </div>
  );
}
