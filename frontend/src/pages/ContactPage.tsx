import { Mail, MapPin, MessageSquareHeart, Users, ShieldCheck, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHero, Card } from '@/components/ui';
import { usePageMeta } from '@/hooks/usePageMeta';

export function ContactPage() {
  usePageMeta({
    title: 'Contact',
    description:
      "Contacter le bureau exécutif de l'ADEI ENSA Fès, proposer une idée ou obtenir les coordonnées des clubs étudiants.",
    path: '/contact'
  });

  return (
    <div className="space-y-8">
      <PageHero
        badge="ENSA Fès · Bureau Exécutif"
        title="Contacter l'ADEI"
        subtitle="Une question administrative, un partenariat entreprise, un signalement de données ou une proposition pour le campus ?"
        image="/images/hero-contact.webp"
      />

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/10 text-red-600">
            <Mail className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold">Messagerie Officielle</h2>
          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            Pour toute demande officielle, partenariat ou exercice de vos droits CNDP :
          </p>
          <a
            href="mailto:admin@adei-ensaf.ma"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-600 hover:underline dark:text-red-400"
          >
            admin@adei-ensaf.ma <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </Card>

        <Card className="space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/10 text-red-600">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold">Campus ENSA Fès</h2>
          <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            École Nationale des Sciences Appliquées de Fès
            <br />
            Quartier Industriel Ain Chkef, Route Ben Souda, BP 72, Fès Principale, Maroc.
          </p>
        </Card>

        <Card className="space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/10 text-red-600">
            <MessageSquareHeart className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold">Canaux Étudiants</h2>
          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            Partagez une suggestion suivie par le bureau ou contactez directement un club :
          </p>
          <div className="flex flex-col gap-2 pt-1 text-sm font-semibold">
            <Link to="/feedbacks" className="inline-flex items-center gap-1.5 text-red-600 hover:underline dark:text-red-400">
              Boîte à Idées &amp; Réalisations <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/clubs" className="inline-flex items-center gap-1.5 text-zinc-800 hover:text-red-600 dark:text-zinc-200">
              <Users className="h-4 w-4" aria-hidden="true" /> Annuaire des Clubs
            </Link>
            <Link to="/privacy" className="inline-flex items-center gap-1.5 text-zinc-700 hover:text-red-600 dark:text-zinc-300">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Confidentialité (Loi 09-08)
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
