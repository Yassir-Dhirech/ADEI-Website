import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { usePageMeta } from '@/hooks/usePageMeta';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function ForgotPasswordPage() {
  usePageMeta({
    title: 'Mot de passe oublié',
    description: 'Réinitialisez votre mot de passe ADEI ENSA Fès par code de vérification envoyé sur votre adresse email.'
  });

  const navigate = useNavigate();
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRequestCode = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ devOtp?: string } | null>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() })
      });
      toast.success(res.message || 'Code de réinitialisation envoyé par email.');
      if (res.data?.devOtp) {
        toast.info(`Mode local — Code OTP : ${res.data.devOtp}`);
      }
      setStep('reset');
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Impossible d'envoyer le code";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          otp: otp.trim(),
          newPassword
        })
      });
      toast.success(res.message || 'Mot de passe mis à jour !');
      navigate('/login');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Échec de la réinitialisation';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-14rem)] max-w-md items-center justify-center py-8">
      <div className="w-full rounded-3xl border border-zinc-200/80 bg-white p-7 shadow-xl sm:p-9 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-6 space-y-2">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-red-600/10 text-red-600 dark:bg-red-950/50 dark:text-red-400">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-black tracking-tight">Mot de passe oublié</h1>
          <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            {step === 'email'
              ? 'Saisissez votre adresse email étudiante pour recevoir un code de vérification à 6 chiffres.'
              : `Un code temporaire valable 5 minutes a été envoyé à ${email}.`}
          </p>
        </div>

        {step === 'email' ? (
          <form onSubmit={(e) => void handleRequestCode(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="forgot-email">Adresse email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
                <Input
                  id="forgot-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nom@usmba.ac.ma"
                  className="h-11 rounded-xl pl-10"
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400">
                {error}
              </p>
            )}

            <Button type="submit" disabled={loading} className="h-11 w-full rounded-xl bg-red-600 text-sm font-semibold text-white hover:bg-red-700">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : 'Envoyer le code de vérification'}
            </Button>
          </form>
        ) : (
          <form onSubmit={(e) => void handleReset(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reset-otp">Code OTP (6 chiffres)</Label>
              <Input
                id="reset-otp"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="h-11 rounded-xl font-mono tracking-widest"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reset-new-password">Nouveau mot de passe</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
                <Input
                  id="reset-new-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 8 car., 1 majuscule, 1 chiffre"
                  className="h-11 rounded-xl pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Masquer' : 'Afficher'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reset-confirm-password">Confirmer le mot de passe</Label>
              <Input
                id="reset-confirm-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••••••"
                className="h-11 rounded-xl"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400">
                {error}
              </p>
            )}

            <Button type="submit" disabled={loading} className="h-11 w-full rounded-xl bg-red-600 text-sm font-semibold text-white hover:bg-red-700">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : 'Réinitialiser le mot de passe'}
            </Button>

            <button
              type="button"
              onClick={() => setStep('email')}
              className="w-full text-center text-xs font-medium text-zinc-600 hover:text-red-600 dark:text-zinc-400"
            >
              Changer d&apos;adresse email ou renvoyer un code
            </button>
          </form>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-zinc-200 pt-4 text-xs dark:border-zinc-800">
          <Link to="/login" className="inline-flex items-center gap-1 font-semibold text-red-600 hover:underline dark:text-red-400">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Retour connexion
          </Link>
          <span className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> OTP 5 min
          </span>
        </div>
      </div>
    </div>
  );
}
