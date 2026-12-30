import { Lock, Moon, Sun } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../../shared/api';
import { BrandMark } from '../../shared/BrandMark';
import type { ResolvedTheme } from '../../shared/theme';

interface LoginScreenProps {
  theme: ResolvedTheme;
  onToggleTheme: () => void;
  onSuccess: () => void;
}

export function LoginScreen({ theme, onToggleTheme, onSuccess }: LoginScreenProps) {
  const [username, setUsername] = useState('haushalt');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.login(username, password);
      onSuccess();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Verbindung fehlgeschlagen. Bitte erneut versuchen.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-[100dvh] flex flex-col items-center justify-center safe-shell overflow-hidden">
      {/* Subtle warm radial ambient light */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bf-ambient-glow"
        style={{
          background:
            'radial-gradient(circle at 50% 18%, var(--phase-work-glow) 0%, transparent 56%)',
        }}
      />

      <button
        type="button"
        onClick={onToggleTheme}
        aria-label="Theme wechseln"
        className="fixed top-4 right-4 z-10 h-11 w-11 rounded-full bf-card bf-tactile flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
      >
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </button>

      <main className="relative z-10 w-full max-w-[400px]">
        <div className="bf-hero rounded-[2rem] p-7 sm:p-9">
          <div className="flex items-center gap-3.5 mb-7">
            <BrandMark size={46} />
            <div>
              <h1 className="font-display text-3xl font-bold tracking-wide leading-none">
                BELLFLOW
              </h1>
              <p className="micro-label mt-1">Kugel &amp; Flow · Privat</p>
            </div>
          </div>

          <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-6">
            Einmal auf diesem Gerät anmelden — danach wählst du im Wohnzimmer per 1-Tap, wer
            trainiert.
          </p>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div>
              <label htmlFor="bf-user" className="micro-label block mb-2">
                Haushalts-Konto
              </label>
              <input
                id="bf-user"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full h-12 rounded-xl px-4 text-base bg-[var(--surface-subtle)] border border-[var(--hairline-strong)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--phase-work-from)]"
              />
            </div>

            <div>
              <label htmlFor="bf-pass" className="micro-label block mb-2">
                Passwort
              </label>
              <input
                id="bf-pass"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full h-12 rounded-xl px-4 text-base bg-[var(--surface-subtle)] border border-[var(--hairline-strong)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--phase-work-from)]"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl px-3.5 py-2.5 text-sm border"
                style={{
                  background: 'var(--phase-work-soft)',
                  borderColor: 'var(--phase-work-from)',
                  color: 'var(--text-primary)',
                }}
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-13 mt-2 rounded-2xl font-semibold text-base text-white bf-tactile flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              style={{
                background: 'linear-gradient(135deg, var(--phase-work-from), var(--phase-work-to))',
                boxShadow: '0 14px 28px -12px var(--phase-work-from)',
              }}
            >
              <Lock size={17} />
              {submitting ? 'Prüfe Zugang…' : 'Anmelden'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
