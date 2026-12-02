import { useState, useRef, useEffect } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Moon, Sun, Shield, User as UserIcon, LogOut, Menu, X, Crown, ChevronDown, Mail, MapPin, Search } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { GlobalSearchDialog } from '@/components/common/GlobalSearchDialog';

const navLinks = [
  { to: '/', label: 'Accueil' },
  { to: '/news', label: 'Actus & Événements' },
  { to: '/clubs', label: 'Clubs' },
  { to: '/ensa', label: 'ENSA Fès' },
  { to: '/adei', label: 'ADEI' },
  { to: '/feedbacks', label: 'Feedbacks' }
];

export function Layout() {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setUserMenuOpen(false);
        setMobileOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    if (userMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [userMenuOpen]);

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <a
        href="#main-content"
        className="visually-hidden fixed left-4 top-4 z-50 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white shadow-lg"
      >
        Aller au contenu principal
      </a>

      <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-white/85 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/85">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/" className="group flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-xs ring-1 ring-zinc-200/90 transition group-hover:ring-red-500/40 dark:bg-zinc-900 dark:ring-zinc-700/80">
              <img
                src="/images/ADEI.png"
                alt="Logo ADEI ENSA Fès"
                width={32}
                height={32}
                className="h-8 w-8 object-contain"
              />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-black tracking-tight text-zinc-900 dark:text-white">ADEI</span>
                <span className="rounded-md bg-red-600/10 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-red-700 dark:bg-red-500/15 dark:text-red-400">
                  ENSA Fès
                </span>
              </div>
              <span className="hidden text-[11px] font-medium text-zinc-600 dark:text-zinc-400 sm:block">
                Association des Étudiants Ingénieurs
              </span>
            </div>
          </Link>

          <nav aria-label="Principale" className="hidden items-center gap-1 md:flex">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  isActive
                    ? 'rounded-lg bg-red-500/10 px-3 py-1.5 text-sm font-semibold text-red-700 dark:text-red-400'
                    : 'rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800/70 dark:hover:text-white'
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Rechercher sur le portail (Ctrl+K)"
              title="Rechercher (Ctrl+K)"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200/80 bg-white text-zinc-700 shadow-xs transition hover:border-zinc-300 hover:bg-zinc-100 md:h-9 md:w-9 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="relative hidden sm:block" ref={menuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((v) => !v)}
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
                aria-controls="desktop-user-menu"
                aria-label={user ? `Menu de ${user.username}` : 'Menu profil et thème'}
                className="flex items-center gap-2 rounded-2xl border border-zinc-200/80 bg-white px-3 py-1.5 text-xs font-semibold shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/80"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-red-600/10 text-red-600 dark:bg-red-950/50 dark:text-red-400">
                  <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <span className="max-w-[120px] truncate">{user ? user.username : 'Profil'}</span>
                <ChevronDown className={`h-3.5 w-3.5 text-zinc-500 transition-transform duration-200 ${userMenuOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>

              <AnimatePresence>
                {userMenuOpen && (
                  <motion.div
                    id="desktop-user-menu"
                    role="menu"
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.96 }}
                    transition={{ duration: 0.15, ease: 'easeOut' }}
                    className="absolute right-0 top-full mt-2 w-64 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white/95 p-1.5 shadow-2xl backdrop-blur-xl dark:border-zinc-800/80 dark:bg-zinc-900/95"
                  >
                    {user ? (
                      <>
                        <div className="border-b border-zinc-100 px-3 py-2.5 dark:border-zinc-800">
                          <p className="truncate text-xs font-bold text-zinc-900 dark:text-zinc-100">{user.username}</p>
                          <p className="truncate text-[11px] text-zinc-600 dark:text-zinc-400">{user.email}</p>
                        </div>

                        <div className="py-1">
                          <Link
                            to="/profile"
                            role="menuitem"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          >
                            <UserIcon className="h-4 w-4 text-zinc-500" aria-hidden="true" />
                            Mon Profil
                          </Link>

                          {(user.is_president || user.role === 'admin') && (
                            <Link
                              to="/president/dashboard"
                              role="menuitem"
                              onClick={() => setUserMenuOpen(false)}
                              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-amber-700 transition hover:bg-amber-500/10 dark:text-amber-400 dark:hover:bg-amber-500/10"
                            >
                              <Crown className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                              Espace Club
                            </Link>
                          )}

                          {user.role === 'admin' && (
                            <Link
                              to="/admin"
                              role="menuitem"
                              onClick={() => setUserMenuOpen(false)}
                              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                            >
                              <Shield className="h-4 w-4 text-red-600 dark:text-red-400" aria-hidden="true" />
                              Dashboard Admin
                            </Link>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="space-y-1 py-1">
                        <Link
                          to="/login"
                          role="menuitem"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center justify-center rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-red-700"
                        >
                          Connexion
                        </Link>
                        <Link
                          to="/register"
                          role="menuitem"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center justify-center rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          Créer un compte
                        </Link>
                      </div>
                    )}

                    <div className="border-t border-zinc-100 py-1 dark:border-zinc-800">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => toggleTheme()}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <span className="flex items-center gap-2.5">
                          {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-500" aria-hidden="true" /> : <Moon className="h-4 w-4 text-zinc-500" aria-hidden="true" />}
                          {theme === 'dark' ? 'Mode Clair' : 'Mode Sombre'}
                        </span>
                        <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                          {theme}
                        </span>
                      </button>
                    </div>

                    {user && (
                      <div className="border-t border-zinc-100 pt-1 dark:border-zinc-800">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setUserMenuOpen(false);
                            void logout();
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                        >
                          <LogOut className="h-4 w-4" aria-hidden="true" />
                          Déconnexion
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Menu mobile"
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-drawer"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl p-2 hover:bg-zinc-100 md:hidden dark:hover:bg-zinc-800"
            >
              {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              id="mobile-nav-drawer"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="overflow-hidden border-t border-zinc-200 bg-white px-4 pb-4 md:hidden dark:border-zinc-800 dark:bg-zinc-950"
            >
              <nav aria-label="Mobile" className="flex flex-col gap-1 pt-3">
                {navLinks.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      isActive
                        ? 'rounded-xl bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-700 dark:text-red-400'
                        : 'rounded-xl px-3 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-300'
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
                <div className="mt-2 flex flex-col gap-1 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                  {user ? (
                    <>
                      <div className="px-2 py-1.5">
                        <p className="truncate text-xs font-bold text-zinc-900 dark:text-zinc-100">{user.username}</p>
                        <p className="truncate text-[11px] text-zinc-600 dark:text-zinc-400">{user.email}</p>
                      </div>
                      <Link
                        to="/profile"
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <UserIcon className="h-4 w-4 text-zinc-500" aria-hidden="true" /> Mon Profil
                      </Link>
                      {(user.is_president || user.role === 'admin') && (
                        <Link
                          to="/president/dashboard"
                          onClick={() => setMobileOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-500/10 dark:text-amber-400"
                        >
                          <Crown className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" /> Espace Club
                        </Link>
                      )}
                      {user.role === 'admin' && (
                        <Link
                          to="/admin"
                          onClick={() => setMobileOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                        >
                          <Shield className="h-4 w-4 text-red-600 dark:text-red-400" aria-hidden="true" /> Dashboard Admin
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleTheme()}
                        className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <span className="flex items-center gap-2">
                          {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-500" aria-hidden="true" /> : <Moon className="h-4 w-4 text-zinc-500" aria-hidden="true" />}
                          {theme === 'dark' ? 'Mode Clair' : 'Mode Sombre'}
                        </span>
                        <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">{theme}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setMobileOpen(false); void logout(); }}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" /> Déconnexion
                      </button>
                    </>
                  ) : (
                    <>
                      <Link to="/login" onClick={() => setMobileOpen(false)} className="w-full rounded-xl bg-red-600 py-2.5 text-center text-sm font-semibold text-white">
                        Connexion
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleTheme()}
                        className="mt-1 flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <span className="flex items-center gap-2">
                          {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-500" aria-hidden="true" /> : <Moon className="h-4 w-4 text-zinc-500" aria-hidden="true" />}
                          {theme === 'dark' ? 'Mode Clair' : 'Mode Sombre'}
                        </span>
                        <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">{theme}</span>
                      </button>
                    </>
                  )}
                </div>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 outline-none sm:px-6">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <img src="/images/ADEI.png" alt="Logo ADEI" width={32} height={32} className="h-8 w-8 rounded-lg object-contain" />
              <span className="font-extrabold text-red-600">ADEI ENSA Fès</span>
            </div>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Association des Étudiants Ingénieurs de l&apos;École Nationale des Sciences Appliquées de Fès — fédérer, innover et accompagner les élèves ingénieurs.
            </p>
          </div>
          <div>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">Navigation &amp; Légal</h2>
            <ul className="grid grid-cols-2 gap-1.5 text-sm text-zinc-700 dark:text-zinc-300">
              {navLinks.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="hover:text-red-600">{l.label}</Link>
                </li>
              ))}
              <li>
                <Link to="/contact" className="hover:text-red-600">Contact</Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-red-600">Confidentialité (09-08)</Link>
              </li>
            </ul>
          </div>
          <div className="space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">Contact</h2>
            <p className="flex items-center gap-2 text-xs"><MapPin className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" /> Quartier Industriel Ain Chkef, Route Ben Souda, Fès</p>
            <p className="flex items-center gap-2 text-xs"><Mail className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" /> admin@adei-ensaf.ma</p>
          </div>
        </div>
        <div className="border-t border-zinc-200 py-4 text-center text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
          © {new Date().getFullYear()} ADEI ENSA Fès — Tous droits réservés. ·{' '}
          <Link to="/privacy" className="underline hover:text-red-600">Politique de confidentialité</Link>
        </div>
      </footer>

      <GlobalSearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
