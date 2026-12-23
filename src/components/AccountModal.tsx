import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
  LogOut,
  RefreshCw,
  User,
  X,
} from 'lucide-react';
import type { CloudUser } from '../storage/cloudSync';

interface AccountModalProps {
  user: CloudUser | null;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'offline';
  onRegister: (username: string, email: string, password: string) => Promise<string | null>;
  onLogin: (identifier: string, password: string) => Promise<string | null>;
  onLogout: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onClose: () => void;
}

export function AccountModal({
  user,
  syncStatus,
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const err =
        tab === 'login'
          ? await onLogin(identifier, password)
          : await onRegister(username, email, password);
      if (err) {
        setError(err);
      } else {
        setNotice(
          tab === 'login'
            ? 'Signed in & progress merged with cloud!'
            : 'Account created & local progress saved to cloud!'
        );
        setPassword('');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060812]/74 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#38F2E6]/30 bg-[#0E1326]/95 p-5 text-[#FFF3D6] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#38F2E6]/15 text-[#38F2E6]">
              <User className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold tracking-[0.12em] text-[#FFF3D6]">
                {user ? user.username : 'Cloud Account'}
              </h3>
              <p className="text-[11px] text-[#FFF3D6]/55">
                {user ? user.email : 'Sync medals, shards, music & styles across PC & mobile'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close account"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#FFF3D6]/70 transition hover:bg-white/10 hover:text-[#FFF3D6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {user ? (
          <div className="mt-4 space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs">
              <span className="flex items-center gap-2 font-medium text-[#FFF3D6]/85">
                {syncStatus === 'offline' ? (
                  <CloudOff className="h-4 w-4 text-amber-300" />
                ) : syncStatus === 'syncing' ? (
                  <RefreshCw className="h-4 w-4 animate-spin text-[#38F2E6]" />
                ) : (
                  <Cloud className="h-4 w-4 text-emerald-300" />
                )}
                {syncStatus === 'syncing'
                  ? 'Syncing to MongoDB Atlas...'
                  : syncStatus === 'offline'
                  ? 'Saved locally (cloud unavailable)'
                  : 'Synced with Solstice Cloud'}
              </span>
              <span className="text-[10px] font-mono-tech uppercase text-emerald-300">
                Active
              </span>
            </div>

            {notice && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-3 py-2 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {notice}
              </div>
            )}

            <div className="flex gap-2.5">
              <button
                onClick={async () => {
                  setBusy(true);
                  await onSyncNow();
                  setBusy(false);
                  setNotice('Progress synced!');
                }}
                disabled={busy}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#38F2E6] to-[#2BC2C9] py-2.5 text-xs font-bold uppercase tracking-wider text-[#0B0E1D] transition hover:brightness-110 disabled:opacity-50"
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
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-[#FFF3D6]/85 transition hover:border-rose-400/50 hover:text-rose-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError(null);
                }}
                className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                  tab === 'login'
                    ? 'bg-[#38F2E6]/22 text-[#38F2E6]'
                    : 'text-[#FFF3D6]/60 hover:text-[#FFF3D6]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setError(null);
                }}
                className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                  tab === 'register'
                    ? 'bg-[#FFD166]/22 text-[#FFD166]'
                    : 'text-[#FFF3D6]/60 hover:text-[#FFF3D6]'
                }`}
              >
                Create Account
              </button>
            </div>

            {tab === 'register' ? (
              <>
                <input
                  id="solstice-auth-username"
                  name="username"
                  type="text"
                  required
                  minLength={3}
                  maxLength={20}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Username (letters, numbers, _ or -)"
                  className="w-full rounded-xl border border-white/15 bg-[#070A16] px-3.5 py-2.5 text-xs text-[#FFF3D6] placeholder:text-[#FFF3D6]/35 outline-none focus:border-[#FFD166]"
                />
                <input
                  id="solstice-auth-email"
                  name="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full rounded-xl border border-white/15 bg-[#070A16] px-3.5 py-2.5 text-xs text-[#FFF3D6] placeholder:text-[#FFF3D6]/35 outline-none focus:border-[#FFD166]"
                />
              </>
            ) : (
              <input
                id="solstice-auth-identifier"
                name="identifier"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Username or email"
                className="w-full rounded-xl border border-white/15 bg-[#070A16] px-3.5 py-2.5 text-xs text-[#FFF3D6] placeholder:text-[#FFF3D6]/35 outline-none focus:border-[#38F2E6]"
              />
            )}

            <input
              id="solstice-auth-password"
              name="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 characters)"
              className="w-full rounded-xl border border-white/15 bg-[#070A16] px-3.5 py-2.5 text-xs text-[#FFF3D6] placeholder:text-[#FFF3D6]/35 outline-none focus:border-[#38F2E6]"
            />

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-400/40 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-gradient-to-r from-[#FFD166] to-[#E6A94B] py-2.5 text-xs font-bold uppercase tracking-wider text-[#1D1214] shadow-lg transition hover:brightness-110 disabled:opacity-50"
            >
              {busy
                ? 'Please wait...'
                : tab === 'login'
                ? 'Sign In & Merge Progress'
                : 'Create Account & Save'}
            </button>

            <p className="text-center text-[10px] text-[#FFF3D6]/45">
              Guest progress stays saved locally and merges automatically when you sign in.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
