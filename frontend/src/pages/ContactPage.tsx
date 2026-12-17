import { Mail, MapPin, MessageSquareHeart, Users, ShieldCheck, ArrowRight, Phone } from 'lucide-react';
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

      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <Card className="relative overflow-hidden space-y-5 p-6 sm:p-8">
          <div aria-hidden="true" className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-red-500/10 blur-2xl" />
          <div className="relative space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-600">Parlons ensemble</p>
            <h2 className="text-2xl font-extrabold sm:text-3xl">Le bureau ADEI est à votre écoute</h2>
            <p className="max-w-xl text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              Écrivez-nous ou appelez-nous pour une demande officielle, un partenariat ou une question sur la vie étudiante.
            </p>
          </div>
          <div className="relative grid gap-3 sm:grid-cols-2">
            <a href="mailto:ade.ensa.fes@gmail.com" className="flex min-h-14 items-center gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm font-semibold transition hover:border-red-400 hover:bg-white dark:border-zinc-800 dark:bg-zinc-950 dark:hover:bg-zinc-900">
              <Mail className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
              <span className="min-w-0 break-all">ade.ensa.fes@gmail.com</span>
            </a>
            <a href="tel:0629549292" className="flex min-h-14 items-center gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm font-semibold transition hover:border-red-400 hover:bg-white dark:border-zinc-800 dark:bg-zinc-950 dark:hover:bg-zinc-900">
              <Phone className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
              <span>06 29 54 92 92</span>
            </a>
          </div>
          <div className="relative flex flex-wrap gap-3 border-t border-zinc-200 pt-4 text-sm font-semibold dark:border-zinc-800">
            <Link to="/feedbacks" className="inline-flex min-h-10 items-center gap-1.5 px-1 text-red-600 hover:underline dark:text-red-400">
              Boîte à idées <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/privacy" className="inline-flex min-h-10 items-center gap-1.5 px-1 text-zinc-700 hover:text-red-600 dark:text-zinc-300">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Confidentialité
            </Link>
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="space-y-3 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/10 text-red-600">
              <MapPin className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold">Campus ENSA Fès</h2>
            <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              École Nationale des Sciences Appliquées de Fès<br />
              Quartier Industriel Ain Chkef, Route Ben Souda, BP 72, Fès Principale, Maroc.
            </p>
          </Card>
          <Card className="space-y-3 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/10 text-red-600">
              <MessageSquareHeart className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold">Pour les étudiants</h2>
            <p className="text-sm text-zinc-700 dark:text-zinc-300">
              Consultez les clubs ou partagez une suggestion avec le bureau.
            </p>
            <Link to="/clubs" className="inline-flex min-h-10 items-center gap-1.5 px-1 text-sm font-semibold text-red-600 hover:underline dark:text-red-400">
              <Users className="h-4 w-4" aria-hidden="true" /> Annuaire des clubs <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
