import { useEffect } from 'react';
import { Download, ExternalLink, Sparkles, X } from 'lucide-react';
import { isPackagedApp } from '../storage/apiUrl';

/**
 * Bump this version whenever you cut a new GitHub Release binary
 * (e.g. '1.0.3') so installed apps only prompt when a newer tag exists.
 */
export const CURRENT_APP_VERSION = '1.0.3';

const GITHUB_LATEST_RELEASE_API =
  'https://api.github.com/repos/Yunus-Ansari/Solstice/releases/latest';
const CACHE_KEY = 'solstice_update_check_v1';
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

export interface AppUpdateInfo {
  version: string;
  tagName: string;
  title: string;
  notes: string[];
  downloadUrl: string;
  releaseUrl: string;
  platform: 'android' | 'windows';
}

interface GithubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GithubReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  assets?: GithubReleaseAsset[];
}

function normalizeVersion(v: string): number[] {
  return v
    .trim()
    .replace(/^v/i, '')
    .split('.')
    .map((part) => {
      const n = parseInt(part.replace(/[^0-9].*$/, ''), 10);
      return Number.isFinite(n) ? n : 0;
    });
}

export function isNewerVersion(remoteTag: string, currentVersion: string): boolean {
  const remote = normalizeVersion(remoteTag);
  const current = normalizeVersion(currentVersion);
  const len = Math.max(remote.length, current.length);
  for (let i = 0; i < len; i++) {
    const r = remote[i] ?? 0;
    const c = current[i] ?? 0;
    if (r > c) return true;
    if (r < c) return false;
  }
  return false;
}

function detectPlatform(): 'android' | 'windows' {
  if (typeof window === 'undefined') return 'windows';
  const w = window as unknown as {
    solsticeDesktop?: { isDesktop?: boolean };
    Capacitor?: { isNativePlatform?: () => boolean };
  };
  if (w.Capacitor?.isNativePlatform?.() || /android/i.test(navigator.userAgent)) {
    return 'android';
  }
  if (w.solsticeDesktop?.isDesktop) {
    return 'windows';
  }
  return 'windows';
}

function parseReleaseNotes(body?: string): string[] {
  if (!body || !body.trim()) {
    return ['Bug fixes and stability improvements.'];
  }
  const lines = body
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/^[-*•]\s+/, '').replace(/^#+\s*/, ''))
    .filter((l) => l.length > 0 && !l.startsWith('<!--'));
  return lines.length > 0 ? lines.slice(0, 8) : ['Bug fixes and stability improvements.'];
}

export async function checkForAppUpdate(): Promise<AppUpdateInfo | null> {
  // Never show update modal on web browsers — only inside Android APK / Electron .exe
  if (!isPackagedApp()) return null;

  try {
    let data: GithubReleaseResponse | null = null;

    // Lightweight 30-min cache to stay well under GitHub's anonymous rate limit
    try {
      const raw = window.localStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { ts?: number; data?: GithubReleaseResponse };
        if (parsed.ts && Date.now() - parsed.ts < CACHE_TTL_MS && parsed.data) {
          data = parsed.data;
        }
      }
    } catch {
      // Ignore cache read error
    }

    if (!data) {
      const res = await fetch(GITHUB_LATEST_RELEASE_API, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!res.ok) return null;
      data = (await res.json()) as GithubReleaseResponse;
      try {
        window.localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
      } catch {
        // Ignore cache write error
      }
    }

    const tagName = data.tag_name?.trim();
    if (!tagName || !isNewerVersion(tagName, CURRENT_APP_VERSION)) {
      return null;
    }

    const platform = detectPlatform();
    const assets = Array.isArray(data.assets) ? data.assets : [];
    const matchingAsset = assets.find((a) => {
      const name = (a.name ?? '').toLowerCase();
      return platform === 'android' ? name.endsWith('.apk') : name.endsWith('.exe');
    });

    const releaseUrl =
      data.html_url ?? `https://github.com/Yunus-Ansari/Solstice/releases/tag/${tagName}`;
    const downloadUrl = matchingAsset?.browser_download_url ?? releaseUrl;

    return {
      version: tagName.replace(/^v/i, ''),
      tagName,
      title: data.name?.trim() || `SOLSTICE ${tagName}`,
      notes: parseReleaseNotes(data.body),
      downloadUrl,
      releaseUrl,
      platform,
    };
  } catch {
    return null;
  }
}

interface UpdateModalProps {
  update: AppUpdateInfo;
  onClose: () => void;
}

export function UpdateModal({ update, onClose }: UpdateModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const platformLabel =
    update.platform === 'android' ? 'Android Update (.apk)' : 'Windows Update (.exe)';

  return (
    <div
      className="solstice-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Update available"
    >
      <div
        className="solstice-modal-card relative flex w-full max-w-md flex-col gap-5 p-6 text-[#FFF3D6]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="solstice-modal-divider flex items-center justify-between gap-4 pb-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#38F2E6]/25 bg-[#38F2E6]/12 text-[#38F2E6]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="leading-snug">
              <h3 className="font-display text-base font-bold tracking-[0.12em] text-[#FFF7DF]">
                UPDATE AVAILABLE
              </h3>
              <p className="text-xs text-[#FFF3D6]/60">
                v{CURRENT_APP_VERSION} →{' '}
                <span className="font-semibold text-[#38F2E6]">{update.tagName}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close update modal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#FFF3D6]/65 transition hover:border-white/25 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-2.5">
          <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#FFD166]">
            What&apos;s fixed &amp; new
          </div>
          <ul className="solstice-modal-item flex max-h-40 flex-col gap-2 overflow-y-auto rounded-xl px-4 py-3 text-xs leading-relaxed text-[#FFF3D6]/85">
            {update.notes.map((line, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#38F2E6]" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-2.5">
          <a
            href={update.downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            download
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#38F2E6] to-[#2BC2C9] py-3 text-xs font-extrabold uppercase tracking-wider text-[#07111C] transition hover:brightness-110"
          >
            <Download className="h-4 w-4" />
            Download {platformLabel}
          </a>

          <div className="flex items-center justify-between gap-3">
            <a
              href={update.releaseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-2.5 text-xs font-semibold text-[#FFF3D6]/75 transition hover:border-white/25 hover:bg-white/10 hover:text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Release Notes
            </a>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-white/10 bg-white/5 py-2.5 text-xs font-semibold text-[#FFF3D6]/65 transition hover:border-white/25 hover:bg-white/10 hover:text-white"
            >
              Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
