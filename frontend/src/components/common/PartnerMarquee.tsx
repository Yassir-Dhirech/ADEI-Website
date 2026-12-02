import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Handshake } from 'lucide-react';
import { apiRequest, getImageUrl } from '@/lib/api';
import type { PartnerItem } from '@/types/api';

export function PartnerMarquee() {
  const { data } = useQuery({
    queryKey: ['partners'],
    queryFn: () => apiRequest<PartnerItem[]>('/partners')
  });

  const partners = data?.data ?? [];
  if (partners.length === 0) return null;

  const looped = partners.length >= 3 ? [...partners, ...partners] : partners;

  return (
    <section aria-label="Partenaires ADEI" className="space-y-4 overflow-hidden">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight sm:text-2xl">
          <Handshake className="h-5 w-5 text-red-600" aria-hidden="true" />
          Nos Partenaires
        </h2>
        <Link to="/adei" className="text-sm font-semibold text-red-600 hover:underline">
          Découvrir l&apos;ADEI →
        </Link>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-white py-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-white to-transparent dark:from-zinc-900"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-white to-transparent dark:from-zinc-900"
        />

        <div className={partners.length >= 3 ? 'adei-marquee-track gap-6 px-4' : 'flex flex-wrap justify-center gap-6 px-4'}>
          {looped.map((partner, idx) => (
            <div
              key={`${partner.id}-${idx}`}
              className="flex shrink-0 items-center gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/60"
            >
              {partner.logo && (
                <img
                  src={getImageUrl(partner.logo, { width: 96 })}
                  alt={partner.name}
                  width={32}
                  height={32}
                  loading="lazy"
                  decoding="async"
                  className="h-8 w-8 rounded-lg object-contain"
                />
              )}
              <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">{partner.name}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
