import type { AudioMode, ProfileDto, ThemePreference } from '@bellflow/core';
import { KeyRound, LogOut, Volume2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../../shared/api';
import { audioEngine } from '../player/audio';

interface SettingsSheetProps {
  profiles: ProfileDto[];
  onClose: () => void;
  onProfileUpdated: (updated: ProfileDto) => void;
  onLoggedOut: () => void;
}

export function SettingsSheet({
  profiles,
  onClose,
  onProfileUpdated,
  onLoggedOut,
}: SettingsSheetProps) {
  const [draftNames, setDraftNames] = useState<Record<string, string>>(() =>
    Object.fromEntries(profiles.map((p) => [p.id, p.displayName])),
  );
  const [savingId, setSavingId] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pwSubmitting, setPwSubmitting] = useState(false);

  const saveProfilePatch = async (
    id: string,
    patch: { displayName?: string; themePreference?: ThemePreference; audioMode?: AudioMode },
  ) => {
    setSavingId(id);
    try {
      const updated = await api.updateProfile(id, patch);
      onProfileUpdated(updated);
    } finally {
      setSavingId(null);
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    setPwSubmitting(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setPwMsg({
        ok: true,
        text: 'Passwort aktualisiert (andere Geräte wurden abgemeldet).',
      });
    } catch (err) {
      setPwMsg({
        ok: false,
        text: err instanceof ApiError ? err.message : 'Fehler beim Ändern des Passworts.',
      });
    } finally {
      setPwSubmitting(false);
    }
  };

  const handleLogout = async (allDevices: boolean) => {
    await api.logout(allDevices);
    onLoggedOut();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[88dvh] overflow-y-auto bf-hero rounded-[1.75rem] p-5 sm:p-7 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="micro-label">Haushalt &amp; Geräte</p>
            <h2 className="font-display text-3xl font-bold mt-0.5">Einstellungen</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="h-10 w-10 rounded-xl bf-card flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Profiles */}
        <div className="space-y-4">
          {profiles.map((prof) => (
            <div key={prof.id} className="bf-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={draftNames[prof.id] ?? prof.displayName}
                  onChange={(e) =>
                    setDraftNames((prev) => ({ ...prev, [prof.id]: e.target.value }))
                  }
                  onBlur={() => {
                    const trimmed = (draftNames[prof.id] ?? '').trim();
                    if (trimmed && trimmed !== prof.displayName) {
                      void saveProfilePatch(prof.id, { displayName: trimmed });
                    }
                  }}
                  maxLength={32}
                  className="flex-1 h-10 px-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] font-semibold text-sm text-[var(--text-primary)]"
                />
                {savingId === prof.id && (
                  <span className="text-xs text-[var(--text-muted)]">Speichert…</span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(['light', 'dark', 'system'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => void saveProfilePatch(prof.id, { themePreference: t })}
                    className="h-9 rounded-lg text-xs font-medium bf-tactile border cursor-pointer"
                    style={{
                      background:
                        prof.themePreference === t
                          ? 'var(--phase-work-soft)'
                          : 'var(--surface-subtle)',
                      borderColor:
                        prof.themePreference === t ? 'var(--phase-work-from)' : 'var(--hairline)',
                    }}
                  >
                    {t === 'light' ? 'Warm Airy' : t === 'dark' ? 'Atelier Dusk' : 'System'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(['tones', 'tones_and_voice', 'mute'] as const).map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => void saveProfilePatch(prof.id, { audioMode: a })}
                    className="h-9 rounded-lg text-xs font-medium bf-tactile border cursor-pointer"
                    style={{
                      background:
                        prof.audioMode === a
                          ? 'var(--phase-stretch-soft)'
                          : 'var(--surface-subtle)',
                      borderColor:
                        prof.audioMode === a ? 'var(--phase-stretch-from)' : 'var(--hairline)',
                    }}
                  >
                    {a === 'tones' ? 'Töne' : a === 'tones_and_voice' ? 'Töne + TTS' : 'Stumm'}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Audio test */}
        <div className="bf-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="micro-label">Audio-Check</p>
            <p className="text-xs text-[var(--text-secondary)]">
              Teste direkt Signalton &amp; Sprachansage auf diesem Gerät.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                audioEngine.unlock();
                audioEngine.playPhaseCue('work', 'tones');
              }}
              className="h-9 px-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 size={14} />
              Ton
            </button>
            <button
              type="button"
              onClick={() => {
                audioEngine.unlock();
                audioEngine.playPhaseCue('work', 'tones_and_voice', 'Als Nächstes: Kettlebell Swing');
              }}
              className="h-9 px-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-xs font-medium cursor-pointer"
            >
              Stimme
            </button>
          </div>
        </div>

        {/* Password Change */}
        <form onSubmit={(e) => void handlePasswordChange(e)} className="bf-card rounded-2xl p-4 space-y-3">
          <p className="micro-label flex items-center gap-1.5">
            <KeyRound size={13} /> Haushalts-Passwort ändern
          </p>
          <input
            type="password"
            placeholder="Aktuelles Passwort"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            className="w-full h-10 px-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-sm"
          />
          <input
            type="password"
            placeholder="Neues Passwort (mind. 10 Zeichen)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={10}
            className="w-full h-10 px-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-sm"
          />
          {pwMsg && (
            <p
              className="text-xs"
              style={{
                color: pwMsg.ok ? 'var(--phase-stretch-from)' : 'var(--phase-work-from)',
              }}
            >
              {pwMsg.text}
            </p>
          )}
          <button
            type="submit"
            disabled={pwSubmitting}
            className="h-10 px-4 rounded-xl text-xs font-semibold text-white bf-tactile cursor-pointer disabled:opacity-50"
            style={{
              background: 'linear-gradient(135deg, var(--phase-work-from), var(--phase-work-to))',
            }}
          >
            Passwort speichern
          </button>
        </form>

        {/* Logout */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => void handleLogout(false)}
            className="h-11 rounded-xl bf-card bf-tactile text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut size={14} />
            Gerät abmelden
          </button>
          <button
            type="button"
            onClick={() => void handleLogout(true)}
            className="h-11 rounded-xl bf-card bf-tactile text-xs font-medium text-[var(--phase-work-from)] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut size={14} />
            Alle Geräte abmelden
          </button>
        </div>

        <p className="text-[11px] text-[var(--text-muted)] text-center pt-1">
          Muscle map: Humanome (humanome.co), from Z-Anatomy and BodyParts3D, CC BY-SA 4.0
        </p>
      </div>
    </div>
  );
}
