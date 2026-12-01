import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Loader2, ArrowLeft } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { usePageMeta } from '@/hooks/usePageMeta';
import { Card } from '@/components/ui';

export function UnsubscribePage() {
  usePageMeta({
    title: 'Désabonnement Digest',
    description: "Gestion de votre abonnement au récapitulatif hebdomadaire de l'ADEI ENSA Fès.",
    path: '/unsubscribe'
  });

  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(token ? 'loading' : 'error');
  const [message, setMessage] = useState(
    token ? 'Traitement de votre demande…' : 'Lien de désabonnement manquant ou invalide.'
  );
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    apiRequest<{ unsubscribed: boolean; email?: string }>('/unsubscribe', {
      method: 'POST',
      body: JSON.stringify({ token })
    })
      .then((res) => {
        if (cancelled) return;
        setStatus('success');
        setEmail(res.data?.email || null);
        setMessage(res.message || 'Vous êtes désabonné(e) du digest hebdomadaire.');
      })
      .catch((err) => {
        if (cancelled) return;
        setStatus('error');
        setMessage(err instanceof Error ? err.message : 'Lien invalide ou expiré.');
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="mx-auto max-w-lg py-12">
      <Card className="space-y-4 p-8 text-center">
        {status === 'loading' && (
          <>
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-red-600" aria-hidden="true" />
            <h1 className="text-xl font-bold">Désabonnement en cours</h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{message}</p>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-600" aria-hidden="true" />
            <h1 className="text-xl font-bold">Désabonnement confirmé</h1>
            <p className="text-sm text-zinc-700 dark:text-zinc-300">
              {email ? (
                <>
                  L&apos;adresse <strong>{email}</strong> ne recevra plus le récapitulatif hebdomadaire de l&apos;ADEI ENSA Fès.
                </>
              ) : (
                message
              )}
            </p>
          </>
        )}

        {status === 'error' && (
          <>
            <AlertCircle className="mx-auto h-11 w-11 text-amber-600" aria-hidden="true" />
            <h1 className="text-xl font-bold">Lien invalide ou expiré</h1>
            <p className="text-sm text-zinc-700 dark:text-zinc-300">{message}</p>
          </>
        )}

        <div className="pt-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Retour à l&apos;accueil
          </Link>
        </div>
      </Card>
    </div>
  );
}
