import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Diamond,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Mail,
  Music,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  X,
} from 'lucide-react';
import type { CloudUser } from '../storage/cloudSync';

interface AccountModalProps {
  user: CloudUser | null;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'offline';
  stats?: {
    totalShards: number;
    completedLevels: number;
    unlockedTracks: number;
  };
  onRegister: (username: string, email: string, password: string) => Promise<string | null>;
  onLogin: (identifier: string, password: string) => Promise<string | null>;
  onLogout: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onClose: () => void;
}

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: '', color: 'bg-white/10' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw) || /[^a-zA-Z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-rose-400' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-400' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-[#38F2E6]' };
  return { score: 4, label: 'Strong', color: 'bg-emerald-400' };
}

export function AccountModal({
  user,
  syncStatus,
  stats,
  onRegister,
  onLogin,
  onLogout,
  onSyncNow,
  onClose,
}: AccountModalProps) {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const switchTab = (next: 'login' | 'register') => {
    setTab(next);
    setError(null);
    setNotice(null);
    setConfirmPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (tab === 'register') {
      const cleanUser = username.trim();
      if (cleanUser.length < 3 || cleanUser.length > 20 || !/^[a-zA-Z0-9_-]+$/.test(cleanUser)) {
        setError('Username must be 3–20 characters (letters, numbers, _ or -).');
        return;
      }
      if (!email.includes('@')) {
        setError('Please enter a valid email address.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setBusy(true);
    try {
      const err =
        tab === 'login'
          ? await onLogin(identifier.trim(), password)
          : await onRegister(username.trim(), email.trim(), password);
      if (err) {
        setError(err);
      } else {
        setNotice(
          tab === 'login'
            ? 'Welcome back! Progress merged with Solstice Cloud.'
            : 'Account created! Your progress is now backed up to Solstice Cloud.'
        );
        setPassword('');
        setConfirmPassword('');
      }
    } finally {
      setBusy(false);
    }
  };

  const initials = user
    ? user.username
        .split(/[\s_-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('') || 'S'
    : 'S';

  return (
    <div
      className="solstice-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Solstice Cloud Account"
    >
      <div
        className="solstice-modal-card solstice-scroll relative max-h-[86dvh] w-full max-w-[440px] overflow-y-auto p-6 text-[#FFF3D6] sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ambient Solar / Eclipse corner glows */}
        <div className="pointer-events-none absolute -top-24 -right-24 h-52 w-52 rounded-full bg-[#38F2E6]/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-52 w-52 rounded-full bg-[#FFD166]/14 blur-3xl" />

        {/* Close button */}
        <button
          onClick={onClose}
          aria-label="Close account modal"
          className="absolute top-4 right-4 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-white/5 text-[#FFF3D6]/70 transition hover:border-white/30 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Branded Header */}
        <div className="relative flex flex-col items-center text-center">
          <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-gradient-to-br from-[#FFD166]/20 via-[#0E1326] to-[#38F2E6]/20 shadow-[0_0_28px_rgba(56,242,230,0.18)]">
            {user ? (
              <span className="font-display text-xl font-extrabold tracking-wider text-[#FFF7DF]">
                {initials}
              </span>
            ) : (
              <Sparkles className="h-6 w-6 text-[#FFD166]" />
            )}
            <span
              className={`absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-[#0E1226] ${
                user
                  ? syncStatus === 'offline'
                    ? 'bg-amber-400'
                    : syncStatus === 'syncing'
                    ? 'bg-[#38F2E6] animate-pulse'
                    : 'bg-emerald-400'
                  : 'bg-[#38F2E6]'
              }`}
            />
          </div>

          <h3 className="mt-3 font-display text-xl font-bold tracking-[0.14em] text-[#FFF7DF]">
            {user ? user.username : tab === 'login' ? 'WELCOME BACK' : 'JOIN SOLSTICE'}
          </h3>
          <p className="mt-1 max-w-xs text-xs text-[#FFF3D6]/60">
            {user
              ? user.email
              : tab === 'login'
              ? 'Sign in to sync your shards, medals, soundscapes, and custom levels.'
              : 'Create a free cloud account to carry your progress across PC & mobile.'}
          </p>
        </div>

        {user ? (
          <div className="relative mt-5 space-y-4">
            {/* Live sync pill */}
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs">
              <span className="flex items-center gap-2.5 font-medium text-[#FFF3D6]/90">
                {syncStatus === 'offline' ? (
                  <CloudOff className="h-4 w-4 text-amber-300" />
                ) : syncStatus === 'syncing' ? (
                  <RefreshCw className="h-4 w-4 animate-spin text-[#38F2E6]" />
                ) : (
                  <Cloud className="h-4 w-4 text-emerald-300" />
                )}
                {syncStatus === 'syncing'
                  ? 'Syncing with MongoDB Atlas...'
                  : syncStatus === 'offline'
                  ? 'Saved locally (cloud unreachable)'
                  : 'Synced with Solstice Cloud'}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-mono-tech font-bold uppercase tracking-wider ${
                  syncStatus === 'offline'
                    ? 'bg-amber-400/15 text-amber-300'
                    : 'bg-emerald-400/15 text-emerald-300'
                }`}
              >
                {syncStatus === 'offline' ? 'Local' : 'Live'}
              </span>
            </div>

            {/* Compact stats row */}
            {stats && (
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl border border-[#FFD166]/20 bg-[#FFD166]/[0.06] px-3 py-2.5 text-center">
                  <Diamond className="mx-auto h-4 w-4 fill-[#FFD166]/70 text-[#FFD166]" />
                  <div className="mt-1 font-mono-tech text-base font-bold text-[#FFF7DF]">
                    {stats.totalShards}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-[#FFF3D6]/50">
                    Shards
                  </div>
                </div>
                <div className="rounded-2xl border border-[#38F2E6]/20 bg-[#38F2E6]/[0.06] px-3 py-2.5 text-center">
                  <Trophy className="mx-auto h-4 w-4 text-[#38F2E6]" />
                  <div className="mt-1 font-mono-tech text-base font-bold text-[#FFF7DF]">
                    {stats.completedLevels}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-[#FFF3D6]/50">
                    Cleared
                  </div>
                </div>
                <div className="rounded-2xl border border-[#C4B5FD]/20 bg-[#C4B5FD]/[0.06] px-3 py-2.5 text-center">
                  <Music className="mx-auto h-4 w-4 text-[#C4B5FD]" />
                  <div className="mt-1 font-mono-tech text-base font-bold text-[#FFF7DF]">
                    {stats.unlockedTracks}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-[#FFF3D6]/50">
                    Tracks
                  </div>
                </div>
              </div>
            )}

            {notice && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-3.5 py-2.5 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            <div className="flex gap-2.5 pt-1">
              <button
                onClick={async () => {
                  setBusy(true);
                  setNotice(null);
                  await onSyncNow();
                  setBusy(false);
                  setNotice('Cloud save updated!');
                }}
                disabled={busy}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#38F2E6] to-[#2BC2C9] py-2.5 text-xs font-bold uppercase tracking-wider text-[#0B0E1D] shadow-lg transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                Sync Now
              </button>
              <button
                onClick={async () => {
                  setBusy(true);
                  await onLogout();
                  setBusy(false);
                }}
                disabled={busy}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-[#FFF3D6]/85 transition hover:border-rose-400/50 hover:bg-rose-500/10 hover:text-rose-200 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="relative mt-5 space-y-3.5">
            {/* Segmented tab switcher */}
            <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-[#070A16]/80 p-1">
              <button
                type="button"
                onClick={() => switchTab('login')}
                className={`rounded-xl py-2 text-xs font-bold uppercase tracking-wider transition ${
                  tab === 'login'
                    ? 'bg-gradient-to-r from-[#38F2E6]/25 to-[#38F2E6]/15 text-[#38F2E6] shadow-inner'
                    : 'text-[#FFF3D6]/55 hover:text-[#FFF3D6]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchTab('register')}
                className={`rounded-xl py-2 text-xs font-bold uppercase tracking-wider transition ${
                  tab === 'register'
                    ? 'bg-gradient-to-r from-[#FFD166]/25 to-[#FFD166]/15 text-[#FFD166] shadow-inner'
                    : 'text-[#FFF3D6]/55 hover:text-[#FFF3D6]'
                }`}
              >
                Sign Up
              </button>
            </div>

            {tab === 'register' ? (
              <>
                <div className="space-y-1">
                  <label
                    htmlFor="solstice-auth-username"
                    className="block pl-1 text-[10px] font-mono-tech uppercase tracking-wider text-[#FFF3D6]/55"
                  >
                    Username
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#FFD166]/70" />
                    <input
                      id="solstice-auth-username"
                      name="username"
                      type="text"
                      required
                      minLength={3}
                      maxLength={20}
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="solar_wanderer"
                      className="w-full rounded-xl border border-white/12 bg-[#070A16]/90 py-2.5 pr-3.5 pl-10 text-base text-[#FFF3D6] placeholder:text-[#FFF3D6]/30 outline-none transition focus:border-[#FFD166] focus:ring-2 focus:ring-[#FFD166]/20 sm:text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="solstice-auth-email"
                    className="block pl-1 text-[10px] font-mono-tech uppercase tracking-wider text-[#FFF3D6]/55"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#FFD166]/70" />
                    <input
                      id="solstice-auth-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-white/12 bg-[#070A16]/90 py-2.5 pr-3.5 pl-10 text-base text-[#FFF3D6] placeholder:text-[#FFF3D6]/30 outline-none transition focus:border-[#FFD166] focus:ring-2 focus:ring-[#FFD166]/20 sm:text-sm"
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-1">
                <label
                  htmlFor="solstice-auth-identifier"
                  className="block pl-1 text-[10px] font-mono-tech uppercase tracking-wider text-[#FFF3D6]/55"
                >
                  Username or Email
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#38F2E6]/75" />
                  <input
                    id="solstice-auth-identifier"
                    name="identifier"
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="username or you@example.com"
                    className="w-full rounded-xl border border-white/12 bg-[#070A16]/90 py-2.5 pr-3.5 pl-10 text-base text-[#FFF3D6] placeholder:text-[#FFF3D6]/30 outline-none transition focus:border-[#38F2E6] focus:ring-2 focus:ring-[#38F2E6]/20 sm:text-sm"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label
                htmlFor="solstice-auth-password"
                className="block pl-1 text-[10px] font-mono-tech uppercase tracking-wider text-[#FFF3D6]/55"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#38F2E6]/75" />
                <input
                  id="solstice-auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full rounded-xl border border-white/12 bg-[#070A16]/90 py-2.5 pr-10 pl-10 text-base text-[#FFF3D6] placeholder:text-[#FFF3D6]/30 outline-none transition focus:border-[#38F2E6] focus:ring-2 focus:ring-[#38F2E6]/20 sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-[#FFF3D6]/45 transition hover:text-[#FFF3D6]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {tab === 'register' && password.length > 0 && (
                <div className="flex items-center gap-2 pt-1 pl-1">
                  <div className="flex flex-1 gap-1">
                    {[1, 2, 3, 4].map((level) => (
                      <div
                        key={level}
                        className={`h-1 flex-1 rounded-full transition-colors ${
                          strength.score >= level ? strength.color : 'bg-white/10'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[10px] font-mono-tech text-[#FFF3D6]/60">
                    {strength.label}
                  </span>
                </div>
              )}
            </div>

            {tab === 'register' && (
              <div className="space-y-1">
                <label
                  htmlFor="solstice-auth-confirm"
                  className="block pl-1 text-[10px] font-mono-tech uppercase tracking-wider text-[#FFF3D6]/55"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <ShieldCheck className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#FFD166]/70" />
                  <input
                    id="solstice-auth-confirm"
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className={`w-full rounded-xl border bg-[#070A16]/90 py-2.5 pr-10 pl-10 text-base text-[#FFF3D6] placeholder:text-[#FFF3D6]/30 outline-none transition focus:ring-2 sm:text-sm ${
                      confirmPassword && confirmPassword !== password
                        ? 'border-rose-400/70 focus:border-rose-400 focus:ring-rose-400/20'
                        : 'border-white/12 focus:border-[#FFD166] focus:ring-[#FFD166]/20'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-[#FFF3D6]/45 transition hover:text-[#FFF3D6]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-3.5 py-2.5 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className={`w-full rounded-xl py-3 text-xs font-extrabold uppercase tracking-[0.16em] shadow-lg transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50 ${
                tab === 'login'
                  ? 'bg-gradient-to-r from-[#38F2E6] to-[#2BC2C9] text-[#07111C] shadow-[#38F2E6]/20'
                  : 'bg-gradient-to-r from-[#FFD166] to-[#E6A94B] text-[#1D1214] shadow-[#FFD166]/20'
              }`}
            >
              {busy
                ? 'Connecting...'
                : tab === 'login'
                ? 'Sign In & Sync Progress'
                : 'Create Account & Save'}
            </button>

            <p className="pt-0.5 text-center text-[10px] text-[#FFF3D6]/45">
              Guest progress stays saved locally and merges losslessly when you sign in.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
