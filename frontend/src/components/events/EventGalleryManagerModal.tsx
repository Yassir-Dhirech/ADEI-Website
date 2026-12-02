import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Images, Loader2, Trash2, Upload } from 'lucide-react';
import { apiRequest, getImageUrl } from '@/lib/api';
import type { EventItem, EventPhotoItem } from '@/types/api';
import { Modal } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function EventGalleryButton({
  count,
  onClick
}: {
  count?: number;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={onClick}
      className="h-8 gap-1.5 rounded-xl border-zinc-200 text-xs font-semibold hover:border-red-500/50 dark:border-zinc-700"
    >
      <Images className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
      <span>Photos{typeof count === 'number' && count > 0 ? ` (${count})` : ''}</span>
    </Button>
  );
}

export function EventGalleryManagerModal({
  event,
  onClose
}: {
  event: EventItem | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [files, setFiles] = useState<File[]>([]);
  const [caption, setCaption] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['event-photos', event?.id],
    queryFn: () => apiRequest<EventPhotoItem[]>(`/events/${event!.id}/photos`),
    enabled: Boolean(event)
  });

  const uploadMutation = useMutation({
    mutationFn: () => {
      if (!event) throw new Error('Événement manquant');
      const fd = new FormData();
      files.forEach((f) => fd.append('photos', f));
      if (caption.trim()) fd.append('caption', caption.trim());
      return apiRequest<EventPhotoItem[]>(`/events/${event.id}/photos`, {
        method: 'POST',
        body: fd
      });
    },
    onSuccess: (res) => {
      toast.success(`${res.data.length} photo(s) ajoutée(s) à la galerie !`);
      setFiles([]);
      setCaption('');
      if (event) qc.invalidateQueries({ queryKey: ['event-photos', event.id] });
      qc.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (err: Error) => toast.error(err.message)
  });

  const deleteMutation = useMutation({
    mutationFn: (photoId: number) => {
      if (!event) throw new Error('Événement manquant');
      return apiRequest(`/events/${event.id}/photos/${photoId}`, { method: 'DELETE' });
    },
    onSuccess: () => {
      toast.success('Photo supprimée');
      if (event) qc.invalidateQueries({ queryKey: ['event-photos', event.id] });
      qc.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (err: Error) => toast.error(err.message)
  });

  const photos = data?.data ?? [];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (files.length === 0) {
      toast.error('Sélectionnez au moins une photo.');
      return;
    }
    uploadMutation.mutate();
  };

  return (
    <Modal
      open={Boolean(event)}
      onClose={() => {
        setFiles([]);
        setCaption('');
        onClose();
      }}
      title={event ? `Galerie Photos — ${event.title}` : 'Galerie Photos'}
    >
      {event && (
        <div className="space-y-5">
          <form
            onSubmit={handleSubmit}
            className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/60"
          >
            <div className="space-y-1.5">
              <Label htmlFor={`gallery-files-${event.id}`} className="text-xs font-semibold">
                Ajouter des photos (max 10 par envoi)
              </Label>
              <Input
                id={`gallery-files-${event.id}`}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 10))}
                className="rounded-xl text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-zinc-200 file:px-2.5 file:py-1 file:text-xs dark:file:bg-zinc-800"
              />
              {files.length > 0 && (
                <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  {files.length} fichier(s) sélectionné(s)
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`gallery-caption-${event.id}`} className="text-xs font-semibold">
                Légende commune (optionnelle)
              </Label>
              <Input
                id={`gallery-caption-${event.id}`}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Ex: Remise des prix — Amphi A"
                className="h-9 rounded-xl text-xs"
              />
            </div>

            <Button
              type="submit"
              size="sm"
              disabled={uploadMutation.isPending || files.length === 0}
              className="gap-1.5 bg-red-600 text-xs font-semibold text-white hover:bg-red-700"
            >
              {uploadMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Téléverser dans la galerie
            </Button>
          </form>

          {isLoading ? (
            <div className="flex items-center justify-center py-8 text-xs text-zinc-600 dark:text-zinc-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> Chargement de la galerie…
            </div>
          ) : photos.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-600 dark:text-zinc-400">
              Aucune photo n&apos;a encore été ajoutée pour cet événement.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {photos.map((p) => (
                <div
                  key={p.id}
                  className="group relative overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <img
                    src={getImageUrl(p.imageUrl, { width: 400 })}
                    alt={p.caption || event.title}
                    loading="lazy"
                    decoding="async"
                    className="aspect-video w-full object-cover"
                  />
                  {p.caption && (
                    <p className="truncate px-2 py-1 text-[10px] text-zinc-700 dark:text-zinc-300">
                      {p.caption}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate(p.id)}
                    aria-label="Supprimer cette photo"
                    className="absolute right-1.5 top-1.5 rounded-lg bg-black/70 p-1.5 text-white opacity-90 transition hover:bg-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
