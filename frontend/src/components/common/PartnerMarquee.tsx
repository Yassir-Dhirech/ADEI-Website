import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, ArrowUpRight, Handshake } from 'lucide-react';
import { apiRequest, getImageUrl } from '@/lib/api';
import type { PartnerItem } from '@/types/api';

export function PartnerMarquee({ showLink = true }: { showLink?: boolean }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const { data } = useQuery({
    queryKey: ['partners'],
    queryFn: () => apiRequest<PartnerItem[]>('/partners')
  });

  const partners = data?.data ?? [];
  if (partners.length === 0) return null;

  const move = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;
    const firstCard = track.querySelector<HTMLElement>('[data-partner-card]');
    track.scrollBy({ left: direction * ((firstCard?.offsetWidth ?? 280) + 20), behavior: 'smooth' });
  };

  return (
    <section aria-labelledby="adei-partners-heading" className="relative isolate overflow-hidden rounded-[2rem] bg-zinc-950 px-5 py-8 text-white shadow-xl sm:px-8 sm:py-10">
      <div aria-hidden="true" className="absolute -right-16 -top-24 -z-10 h-72 w-72 rounded-full bg-red-600/30 blur-3xl" />
      <div aria-hidden="true" className="absolute -bottom-36 left-1/3 -z-10 h-72 w-72 rounded-full bg-orange-500/15 blur-3xl" />

      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-300">Construire ensemble</p>
          <h2 id="adei-partners-heading" className="mt-2 flex items-center gap-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
            <Handshake className="h-6 w-6 text-red-400" aria-hidden="true" /> Nos partenaires
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-300">Des entreprises et des organisations qui accompagnent les initiatives étudiantes de l’ENSA Fès.</p>
        </div>
        <div className="flex items-center gap-3">
          {showLink && <Link to="/adei" className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-red-300 hover:bg-white/10">Découvrir l’ADEI <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link>}
          {partners.length > 1 && (
            <div className="flex gap-2">
              <button type="button" onClick={() => move(-1)} aria-label="Afficher les partenaires précédents" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/5 transition hover:border-white/50 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => move(1)} aria-label="Afficher les partenaires suivants" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/5 transition hover:border-white/50 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div
        ref={trackRef}
        role="region"
        aria-label="Partenaires de l’ADEI"
        tabIndex={0}
        className="mt-7 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
      >
        {partners.map((partner) => {
          const content = (
            <>
              <div className="flex h-28 items-center justify-center rounded-2xl border border-white/10 bg-gradient-to-br from-zinc-800 to-zinc-900 p-4">
                {partner.logo ? (
                  <img src={getImageUrl(partner.logo, { width: 220 })} alt={`${partner.name} — partenaire ADEI`} width={120} height={80} loading="lazy" decoding="async" className="max-h-20 w-full object-contain" />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/15 text-red-300"><Handshake className="h-8 w-8" aria-hidden="true" /></div>
                )}
              </div>
              <div className="flex min-h-24 flex-col justify-between">
                <div>
                  <h3 className="line-clamp-1 text-base font-bold text-white">{partner.name}</h3>
                  {partner.description && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400">{partner.description}</p>}
                </div>
                {partner.website && <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-red-300">Découvrir <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></span>}
              </div>
            </>
          );
          const className = 'group flex min-h-60 w-[min(78vw,17rem)] shrink-0 snap-start flex-col gap-4 rounded-3xl border border-white/10 bg-zinc-900/80 p-4 text-left shadow-lg transition duration-300 hover:-translate-y-1 hover:border-white/25 hover:bg-zinc-800 hover:shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
          return partner.website ? (
            <a key={partner.id} data-partner-card href={partner.website} target="_blank" rel="noopener noreferrer" className={className}>{content}</a>
          ) : (
            <article key={partner.id} data-partner-card className={className}>{content}</article>
          );
        })}
      </div>
      <p className="mt-3 text-right text-xs font-medium text-zinc-400">{partners.length} partenaire{partners.length > 1 ? 's' : ''}{partners.length > 1 ? ' · Faites défiler pour explorer' : ''}</p>
    </section>
  );
}
