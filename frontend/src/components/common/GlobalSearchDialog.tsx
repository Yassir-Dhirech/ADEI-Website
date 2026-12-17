import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, FolderOpen, Newspaper, Search, Users, ExternalLink, Loader2 } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { Modal, Badge } from '@/components/ui';
import { Input } from '@/components/ui/input';

interface SearchResponse {
  news: Array<{ id: number; title: string; date: string; category?: string | null; organizer?: string | null }>;
  events: Array<{ id: number; title: string; date: string; time: string; location: string }>;
  clubs: Array<{ id: number; club: string; president: string }>;
  drives: Array<{ filiereId: number; abbreviation: string; level: string; label: string; url: string }>;
}

export function GlobalSearchDialog({
  open,
  onClose
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(query.trim()), 250);
    return () => window.clearTimeout(id);
  }, [query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setDebounced('');
    }
  }, [open]);

  const { data, isFetching } = useQuery({
    queryKey: ['global-search', debounced],
    queryFn: () => apiRequest<SearchResponse>(`/search?q=${encodeURIComponent(debounced)}&limit=6`),
    enabled: open && debounced.length >= 2
  });

  const results = data?.data;
  const totalCount = results
    ? results.news.length + results.events.length + results.clubs.length + results.drives.length
    : 0;

  const go = (to: string) => {
    onClose();
    navigate(to);
  };

  return (
    <Modal open={open} onClose={onClose} title="Rechercher sur le portail ADEI" compactOnMobile>
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
          <label htmlFor="global-search-input" className="visually-hidden">
            Rechercher actualités, événements, clubs ou cours drives
          </label>
          <Input
            id="global-search-input"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tapez un mot-clé : IA, CIT, GI, S2, forum, bourse…"
            className="h-11 rounded-xl pl-10 pr-10 text-sm"
          />
          {isFetching && (
            <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-red-600" aria-hidden="true" />
          )}
        </div>

        <p aria-live="polite" className="text-xs text-zinc-600 dark:text-zinc-400">
          {debounced.length < 2
            ? 'Saisissez au moins 2 caractères pour lancer la recherche globale.'
            : isFetching
              ? 'Recherche en cours…'
              : `${totalCount} résultat${totalCount > 1 ? 's' : ''} trouvé${totalCount > 1 ? 's' : ''} pour « ${debounced} ».`}
        </p>

        {results && debounced.length >= 2 && totalCount === 0 && !isFetching && (
          <div className="rounded-2xl border border-dashed border-zinc-300 py-8 text-center text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
            Aucun résultat ne correspond à votre recherche.
          </div>
        )}

        {results && totalCount > 0 && (
          <div className="space-y-4">
            {results.events.length > 0 && (
              <section className="space-y-1.5">
                <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                  <CalendarDays className="h-3.5 w-3.5 text-red-600" aria-hidden="true" /> Événements
                </h2>
                <ul className="space-y-1.5">
                  {results.events.map((ev) => (
                    <li key={`ev-${ev.id}`}>
                      <button
                        type="button"
                        onClick={() => go(`/events/${ev.id}`)}
                        className="flex min-h-11 w-full items-center justify-between rounded-xl border border-zinc-200/80 px-3.5 py-2.5 text-left transition hover:border-red-500/50 hover:bg-red-50/40 dark:border-zinc-800 dark:hover:bg-red-950/20"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{ev.title}</p>
                          <p className="truncate text-xs text-zinc-600 dark:text-zinc-400">
                            {ev.date} · {ev.time} · {ev.location}
                          </p>
                        </div>
                        <Badge tone="red">Événement</Badge>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {results.news.length > 0 && (
              <section className="space-y-1.5">
                <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                  <Newspaper className="h-3.5 w-3.5 text-red-600" aria-hidden="true" /> Actualités
                </h2>
                <ul className="space-y-1.5">
                  {results.news.map((n) => (
                    <li key={`news-${n.id}`}>
                      <button
                        type="button"
                        onClick={() => go(`/news/${n.id}`)}
                        className="flex min-h-11 w-full items-center justify-between rounded-xl border border-zinc-200/80 px-3.5 py-2.5 text-left transition hover:border-red-500/50 hover:bg-red-50/40 dark:border-zinc-800 dark:hover:bg-red-950/20"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{n.title}</p>
                          <p className="truncate text-xs text-zinc-600 dark:text-zinc-400">{n.date}</p>
                        </div>
                        <Badge tone="zinc">Actu</Badge>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {results.clubs.length > 0 && (
              <section className="space-y-1.5">
                <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                  <Users className="h-3.5 w-3.5 text-red-600" aria-hidden="true" /> Clubs
                </h2>
                <ul className="space-y-1.5">
                  {results.clubs.map((c) => (
                    <li key={`club-${c.id}`}>
                      <button
                        type="button"
                        onClick={() => go('/clubs')}
                        className="flex min-h-11 w-full items-center justify-between rounded-xl border border-zinc-200/80 px-3.5 py-2.5 text-left transition hover:border-red-500/50 hover:bg-red-50/40 dark:border-zinc-800 dark:hover:bg-red-950/20"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{c.club}</p>
                          <p className="truncate text-xs text-zinc-600 dark:text-zinc-400">{c.president}</p>
                        </div>
                        <Badge tone="amber">Club</Badge>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {results.drives.length > 0 && (
              <section className="space-y-1.5">
                <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                  <FolderOpen className="h-3.5 w-3.5 text-red-600" aria-hidden="true" /> Drives &amp; Cours
                </h2>
                <ul className="space-y-1.5">
                  {results.drives.map((d, idx) => (
                    <li key={`drive-${d.filiereId}-${idx}`}>
                      <a
                        href={d.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex min-h-11 items-center justify-between rounded-xl border border-zinc-200/80 px-3.5 py-2.5 transition hover:border-red-500/50 hover:bg-red-50/40 dark:border-zinc-800 dark:hover:bg-red-950/20"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{d.label}</p>
                          <p className="truncate text-xs text-zinc-600 dark:text-zinc-400">
                            {d.abbreviation} · {d.level}
                          </p>
                        </div>
                        <ExternalLink className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
