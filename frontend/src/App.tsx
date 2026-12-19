import { Suspense, lazy, type ComponentType } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion';
import { Toaster } from '@/components/ui/sonner';
import { Layout } from '@/components/Layout';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { SiteIntro } from '@/components/common/SiteIntro';

function getCurrentAcademicMandate() {
  const parts = new Intl.DateTimeFormat('en', { timeZone: 'Africa/Casablanca', year: 'numeric', month: 'numeric' }).formatToParts(new Date());
  const year = Number(parts.find((part) => part.type === 'year')?.value);
  const month = Number(parts.find((part) => part.type === 'month')?.value);
  const start = month >= 9 ? year : year - 1;
  return `${start}/${start + 1}`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lazyPage<TModule extends Record<string, any>>(
  loader: () => Promise<TModule>,
  exportName: keyof TModule
) {
  return lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] as ComponentType<Record<string, unknown>> };
  });
}

const HomePage = lazyPage(() => import('@/pages/HomePage'), 'HomePage');
const NewsPage = lazyPage(() => import('@/pages/NewsPage'), 'NewsPage');
const ClubsPage = lazyPage(() => import('@/pages/ClubsPage'), 'ClubsPage');
const EnsaPage = lazyPage(() => import('@/pages/EnsaPage'), 'EnsaPage');
const AdeiPage = lazyPage(() => import('@/pages/AdeiPage'), 'AdeiPage');
const FeedbacksPage = lazyPage(() => import('@/pages/FeedbacksPage'), 'FeedbacksPage');
const PrivacyPage = lazyPage(() => import('@/pages/PrivacyPage'), 'PrivacyPage');
const ContactPage = lazyPage(() => import('@/pages/ContactPage'), 'ContactPage');
const UnsubscribePage = lazyPage(() => import('@/pages/UnsubscribePage'), 'UnsubscribePage');
const NotFoundPage = lazyPage(() => import('@/pages/NotFoundPage'), 'NotFoundPage');
const LoginPage = lazyPage(() => import('@/pages/LoginPage'), 'LoginPage');
const ForgotPasswordPage = lazyPage(() => import('@/pages/ForgotPasswordPage'), 'ForgotPasswordPage');
const RegisterPage = lazyPage(() => import('@/pages/RegisterPage'), 'RegisterPage');
const ProfilePage = lazyPage(() => import('@/pages/ProfilePage'), 'ProfilePage');
const ClubPresidentPage = lazyPage(() => import('@/pages/ClubPresidentPage'), 'ClubPresidentPage');

// Pages d'administration chargées à la demande (lazy-loaded) pour alléger le bundle étudiant
const AdminLayout = lazyPage(() => import('@/pages/admin/AdminLayout'), 'AdminLayout');
const AdminDashboardPage = lazyPage(() => import('@/pages/admin/AdminDashboardPage'), 'AdminDashboardPage');
const ResourceAdminPage = lazyPage(() => import('@/pages/admin/ResourceAdminPage'), 'ResourceAdminPage');
const FeedbacksAdminPage = lazyPage(() => import('@/pages/admin/FeedbacksAdminPage'), 'FeedbacksAdminPage');
const UsersAdminPage = lazyPage(() => import('@/pages/admin/UsersAdminPage'), 'UsersAdminPage');
const ProfileChangeRequestsPage = lazyPage(() => import('@/pages/admin/ProfileChangeRequestsPage'), 'ProfileChangeRequestsPage');
const EventsAdminPage = lazyPage(() => import('@/pages/admin/EventsAdminPage'), 'EventsAdminPage');
const ClubsAdminPage = lazyPage(() => import('@/pages/admin/ClubsAdminPage'), 'ClubsAdminPage');
const FilieresAdminPage = lazyPage(() => import('@/pages/admin/FilieresAdminPage'), 'FilieresAdminPage');
const AdminAuditLogsPage = lazyPage(() => import('@/pages/admin/AdminAuditLogsPage'), 'AdminAuditLogsPage');

function RouteFallback() {
  return (
    <div className="flex min-h-[45vh] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-red-600 border-t-transparent" aria-label="Chargement" />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation}>
        <Analytics />
        <Toaster richColors position="top-right" />
        <SiteIntro />
        <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/news" element={<NewsPage />} />
            <Route path="/news/:id" element={<NewsPage />} />
            <Route path="/events" element={<Navigate to="/news?tab=events" replace />} />
            <Route path="/events/:id" element={<NewsPage />} />
            <Route path="/event" element={<Navigate to="/news?tab=events" replace />} />
            <Route path="/clubs" element={<ClubsPage />} />
            <Route path="/ensa" element={<EnsaPage />} />
            <Route path="/adei" element={<AdeiPage />} />
            <Route path="/feedbacks" element={<FeedbacksPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/unsubscribe" element={<UnsubscribePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="/president/dashboard" element={<ProtectedRoute><ClubPresidentPage /></ProtectedRoute>} />
            <Route path="/club-president" element={<Navigate to="/president/dashboard" replace />} />
            <Route path="*" element={<NotFoundPage />} />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route path="president/dashboard" element={<Navigate to="/president/dashboard" replace />} />
              <Route index element={<AdminDashboardPage />} />
              <Route
                path="news"
                element={
                  <ResourceAdminPage
                    title="Actualités"
                    endpoint="/news"
                    queryKey="news"
                    titleField="title"
                    subtitleField="date"
                    canReorder
                    multipart
                    fields={[
                      { name: 'title', label: 'Titre', required: true },
                      { name: 'date', label: 'Date', type: 'date', required: true },
                      { name: 'category', label: 'Catégorie' },
                      { name: 'organizer', label: 'Organisateur (ex: ADEI)' },
                      { name: 'link', label: 'Lien externe (https://...)' },
                      { name: 'image', label: 'Image (JPG/PNG/WebP)', type: 'file', accept: 'image/*' },
                      { name: 'document', label: 'Document joint (PDF/DOCX)', type: 'file', accept: '.pdf,.doc,.docx,.txt' },
                      { name: 'content', label: 'Contenu', type: 'textarea', required: true }
                    ]}
                  />
                }
              />
              <Route path="events" element={<EventsAdminPage />} />
              <Route path="clubs" element={<ClubsAdminPage />} />
              <Route path="filieres" element={<FilieresAdminPage />} />
              <Route
                path="partners"
                element={
                  <ResourceAdminPage
                    title="Partenaires"
                    endpoint="/partners"
                    queryKey="partners"
                    titleField="name"
                    subtitleField="website"
                    canReorder
                    multipart
                    fields={[
                      { name: 'name', label: 'Nom', required: true },
                      { name: 'website', label: 'Site web' },
                      { name: 'logo', label: 'Logo (JPG/PNG/WebP)', type: 'file', accept: 'image/*' },
                      { name: 'description', label: 'Description', type: 'textarea' }
                    ]}
                  />
                }
              />
              <Route
                path="adei-members"
                element={
                  <ResourceAdminPage
                    title="Membres & Bureaux ADEI"
                    endpoint="/adei-members"
                    queryKey="adei-members"
                    titleField="name"
                    subtitleField="role"
                    badgeField="mandate"
                    multipart
                    fields={[
                      { name: 'name', label: 'Nom complet', required: true },
                      {
                        name: 'role',
                        label: 'Rôle dans le Bureau',
                        type: 'select',
                        required: true,
                        defaultValue: 'President',
                        options: [
                          'President',
                          'Vice President',
                          'Secrétaire Générale',
                          'Trésorier',
                          'Conseillers',
                          'IT Manager',
                          'IT Team',
                          'Représentant des étudiants étrangers',
                          'Représentant des Lauréats',
                          'Affaires Administratives',
                          'Responsable Media',
                          'Responsable Interne',
                          'Responsables Sponsoring',
                          'Responsables Création & Design'
                        ]
                      },
                      {
                        name: 'mandate',
                        label: 'Mandat / Année (ex: 2025/2026)',
                        defaultValue: getCurrentAcademicMandate(),
                        required: true
                      },
                      { name: 'email', label: 'Email', type: 'email', required: true },
                      { name: 'phone', label: 'Téléphone public (optionnel)' },
                      { name: 'linkedin', label: 'URL LinkedIn complète (optionnel)' },
                      { name: 'photo', label: 'Photo (JPG/PNG/WebP)', type: 'file', accept: 'image/*' }
                    ]}
                  />
                }
              />
              <Route
                path="adei-roles"
                element={
                  <ResourceAdminPage
                    title="Rôles ADEI"
                    endpoint="/adei-roles"
                    queryKey="adei-roles"
                    titleField="name"
                    subtitleField="tier"
                    fields={[
                      { name: 'name', label: 'Nom du rôle', required: true },
                      { name: 'tier', label: 'Niveau (1-3)', type: 'number' },
                      { name: 'position', label: 'Position', type: 'number' }
                    ]}
                  />
                }
              />
              <Route path="users" element={<UsersAdminPage />} />
              <Route path="profile-requests" element={<ProfileChangeRequestsPage />} />
              <Route path="audit-logs" element={<AdminAuditLogsPage />} />
              <Route path="feedbacks" element={<FeedbacksAdminPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
      </LazyMotion>
    </MotionConfig>
  );
}
