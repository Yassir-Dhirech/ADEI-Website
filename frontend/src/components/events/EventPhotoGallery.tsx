import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Images } from 'lucide-react';
import { apiRequest, getImageUrl } from '@/lib/api';
import { Modal } from '@/components/ui';
import type { EventPhotoItem } from '@/types/api';

export function EventPhotoGallery({ eventId, eventTitle }: { eventId: number; eventTitle: string }) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const { data } = useQuery({
    queryKey: ['event-photos', eventId],
    queryFn: () => apiRequest<EventPhotoItem[]>(`/events/${eventId}/photos`)
  });

  const photos = data?.data ?? [];
  if (photos.length === 0) return null;

  const activePhoto = lightboxIdx !== null ? photos[lightboxIdx] : null;

  return (
    <div className="space-y-3 border-t border-zinc-200/80 pt-4 dark:border-zinc-800">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
          <Images className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
          Galerie photos ({photos.length})
        </h3>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {photos.map((photo, idx) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => setLightboxIdx(idx)}
            aria-label={photo.caption || `Voir photo ${idx + 1} de ${eventTitle}`}
            className="group relative aspect-video overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 text-left focus-visible:outline-2 focus-visible:outline-red-600 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <img
              src={getImageUrl(photo.imageUrl, { width: 480 })}
              alt={photo.caption || `${eventTitle} — photo ${idx + 1}`}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
            {photo.caption && (
              <span className="absolute inset-x-0 bottom-0 truncate bg-black/70 px-2 py-1 text-[10px] font-medium text-white opacity-0 transition group-hover:opacity-100">
                {photo.caption}
              </span>
            )}
          </button>
        ))}
      </div>

      <Modal
        open={Boolean(activePhoto)}
        onClose={() => setLightboxIdx(null)}
        title={
          activePhoto && lightboxIdx !== null
            ? `${eventTitle} (${lightboxIdx + 1}/${photos.length})`
            : eventTitle
        }
      >
        {activePhoto && lightboxIdx !== null && (
          <div className="space-y-3">
            <img
              src={getImageUrl(activePhoto.imageUrl, { width: 1200 })}
              alt={activePhoto.caption || `${eventTitle} — photo ${lightboxIdx + 1}`}
              decoding="async"
              className="max-h-[65vh] w-full rounded-xl object-contain bg-zinc-950"
            />
            {activePhoto.caption && (
              <p className="text-center text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {activePhoto.caption}
              </p>
            )}
            {photos.length > 1 && (
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setLightboxIdx((lightboxIdx - 1 + photos.length) % photos.length)}
                  className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Précédente
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxIdx((lightboxIdx + 1) % photos.length)}
                  className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  Suivante <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
