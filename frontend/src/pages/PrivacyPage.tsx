import { ShieldCheck, Lock, Mail, FileCheck2, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHero, Card } from '@/components/ui';
import { usePageMeta } from '@/hooks/usePageMeta';

export function PrivacyPage() {
  usePageMeta({
    title: 'Politique de Confidentialité (Loi 09-08)',
    description:
      "Protection des données personnelles des étudiants et invités sur le portail officiel de l'ADEI ENSA Fès conformément à la loi marocaine 09-08.",
    path: '/privacy'
  });

  return (
    <div className="space-y-8">
      <PageHero
        badge="Conformité CNDP · Loi n° 09-08"
        title="Politique de Confidentialité"
        subtitle="Transparence sur la collecte, le traitement et la protection de vos coordonnées au sein de l'ADEI ENSA Fès."
        image="/images/hero-about.webp"
      />

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="space-y-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-red-600" aria-hidden="true" />
            <h2 className="text-lg font-bold">1. Responsable du traitement</h2>
          </div>
          <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            Les données collectées via ce portail sont traitées exclusivement par l&apos;
            <strong>Association des Étudiants Ingénieurs de l&apos;ENSA Fès (ADEI)</strong> et, dans le cadre d&apos;événements
            ou de candidatures associatives, par les présidents des clubs organisateurs dûment habilités.
          </p>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2.5">
            <FileCheck2 className="h-5 w-5 text-red-600" aria-hidden="true" />
            <h2 className="text-lg font-bold">2. Données collectées &amp; finalités</h2>
          </div>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-zinc-700 dark:text-zinc-300">
            <li>
              <strong>Comptes étudiants :</strong> nom, adresse e-mail, téléphone, filière et classe afin de valider votre
              appartenance à l&apos;ENSA Fès, gérer les inscriptions et adresser les rappels utiles.
            </li>
            <li>
              <strong>Inscriptions invités :</strong> nom, e-mail, téléphone et établissement utilisés uniquement pour la
              gestion d&apos;émargement et la logistique de l&apos;événement concerné.
            </li>
            <li>
              <strong>Candidatures sans compte pour un club :</strong> prénom, nom, téléphone, filière, classe, rôle
              demandé et message de motivation, utilisés uniquement pour examiner la candidature auprès du club choisi.
              Ces informations ne sont pas affichées publiquement.
            </li>
            <li>
              <strong>Aucune revente ou cession :</strong> vos informations ne sont jamais vendues ni transmises à des tiers
              commerciaux.
            </li>
          </ul>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2.5">
            <Lock className="h-5 w-5 text-red-600" aria-hidden="true" />
            <h2 className="text-lg font-bold">3. Sécurité, cookies &amp; conservation</h2>
          </div>
          <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            Vos sessions utilisent un cookie strictement nécessaire et sécurisé (<code>httpOnly</code>, chiffré HTTPS en
            production). Les codes OTP temporaires sont hachés cryptographiquement (HMAC-SHA256) et expirent après 5 minutes.
            Chaque export de liste d&apos;émargement est consigné dans un journal d&apos;audit interne.
          </p>
          <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            Les candidatures sans compte sont conservées jusqu&apos;à la fin du mandat du club correspondant à l&apos;année universitaire de dépôt. Le
            nettoyage automatique vérifie cette échéance chaque jour et supprime les candidatures dont le mandat est terminé.
          </p>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-red-600" aria-hidden="true" />
            <h2 className="text-lg font-bold">4. Vos droits (Loi 09-08)</h2>
          </div>
          <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            Conformément à la loi n° 09-08 promulguée par le Dahir n° 1-09-15 du 18 février 2009, vous disposez d&apos;un droit
            d&apos;accès, de rectification et d&apos;opposition pour motifs légitimes au traitement de vos données. Vous pouvez
            également vous désabonner du récapitulatif hebdomadaire à tout moment via le lien inclus dans chaque e-mail.
          </p>
          <p className="flex items-center gap-2 text-sm font-semibold text-red-600 dark:text-red-400">
            <Mail className="h-4 w-4" aria-hidden="true" />
            <a href="mailto:ade.ensa.fes@gmail.com" className="underline">
              ade.ensa.fes@gmail.com
            </a>
            <span className="text-zinc-500">·</span>
            <Link to="/contact" className="underline">
              Page Contact
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
