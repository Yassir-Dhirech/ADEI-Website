import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Handshake } from 'lucide-react';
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
    trackRef.current?.scrollBy({ left: direction * 280, behavior: 'smooth' });
  };

  return (
    <section aria-labelledby="adei-partners-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="adei-partners-heading" className="flex items-center gap-2 text-xl font-extrabold tracking-tight sm:text-2xl">
          <Handshake className="h-5 w-5 text-red-600" aria-hidden="true" />
          Nos Partenaires
        </h2>
        <div className="flex items-center gap-2">
          {showLink && (
            <Link to="/adei" className="mr-1 text-sm font-semibold text-red-600 hover:underline">
              Découvrir l&apos;ADEI
            </Link>
          )}
          <button type="button" onClick={() => move(-1)} aria-label="Afficher les partenaires précédents" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700 transition hover:border-red-400 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => move(1)} aria-label="Afficher les partenaires suivants" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700 transition hover:border-red-400 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        role="region"
        aria-label="Liste horizontale des partenaires ADEI"
        tabIndex={0}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto rounded-2xl border border-zinc-200/80 bg-white p-4 scroll-smooth focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:border-zinc-800 dark:bg-zinc-900"
      >
        {partners.map((partner) => {
          const content = (
            <>
              {partner.logo ? (
                <img
                  src={getImageUrl(partner.logo, { width: 160 })}
                  alt={partner.name}
                  width={64}
                  height={64}
                  loading="lazy"
                  decoding="async"
                  className="h-16 w-16 shrink-0 rounded-xl object-contain"
                />
              ) : (
                <div aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-red-600">
                  <Handshake className="h-7 w-7" />
                </div>
              )}
              <div className="min-w-0">
                <h3 className="font-bold text-zinc-900 dark:text-zinc-100">{partner.name}</h3>
                {partner.description && <p className="mt-1 line-clamp-2 text-xs text-zinc-600 dark:text-zinc-400">{partner.description}</p>}
                {partner.website && <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-red-600">Visiter le site <ArrowRight className="h-3 w-3" aria-hidden="true" /></span>}
              </div>
            </>
          );

          const className = 'flex min-h-28 w-[min(82vw,22rem)] shrink-0 snap-start items-center gap-4 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 text-left transition hover:border-red-400 dark:border-zinc-800 dark:bg-zinc-950/60';
          return partner.website ? (
            <a key={partner.id} href={partner.website} target="_blank" rel="noopener noreferrer" className={className}>
              {content}
            </a>
          ) : (
            <div key={partner.id} className={className}>{content}</div>
          );
        })}
      </div>
    </section>
  );
}
