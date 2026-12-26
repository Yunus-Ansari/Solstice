import { useEffect } from 'react';
import { Download, Laptop, Smartphone, X } from 'lucide-react';
import { CURRENT_APP_VERSION } from './UpdateModal';

interface DownloadModalProps {
  canInstallPwa: boolean;
  onInstallPwa?: () => void;
  onClose: () => void;
}

const WINDOWS_DOWNLOAD_URL =
  'https://github.com/Yunus-Ansari/Solstice/releases/latest/download/SOLSTICE.Setup.1.0.0.exe';
const ANDROID_DOWNLOAD_URL =
  'https://github.com/Yunus-Ansari/Solstice/releases/latest/download/SOLSTICE-v1.0.0.apk';

export function DownloadModal({ canInstallPwa, onInstallPwa, onClose }: DownloadModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="solstice-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Download Solstice"
    >
      <div
        className="solstice-modal-card relative flex w-full max-w-md flex-col gap-5 p-6 text-[#FFF3D6]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="solstice-modal-divider flex items-center justify-between gap-4 pb-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#FFD166]/12 text-[#FFD166]">
              <Download className="h-5 w-5" />
            </div>
            <div className="leading-snug">
              <h3 className="font-display text-base font-bold tracking-[0.12em] text-[#FFF7DF]">
                GET SOLSTICE
              </h3>
              <p className="text-xs text-[#FFF3D6]/55">
                Download dedicated Desktop or Android app
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close download modal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#FFF3D6]/65 transition hover:border-white/25 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <a
            href={WINDOWS_DOWNLOAD_URL}
            download
            className="solstice-modal-item flex items-center justify-between gap-4 rounded-xl px-4 py-3.5 transition"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FFD166]/12 text-[#FFD166]">
                <Laptop className="h-4 w-4" />
              </div>
              <div className="leading-snug">
                <div className="text-sm font-semibold text-[#FFF7DF]">Windows Desktop (.exe)</div>
                <div className="text-xs text-[#FFF3D6]/50">
                  SOLSTICE Setup · v{CURRENT_APP_VERSION}
                </div>
              </div>
            </div>
            <Download className="h-4 w-4 shrink-0 text-[#FFD166]" />
          </a>

          <a
            href={ANDROID_DOWNLOAD_URL}
            download
            className="solstice-modal-item flex items-center justify-between gap-4 rounded-xl px-4 py-3.5 transition"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#38F2E6]/12 text-[#38F2E6]">
                <Smartphone className="h-4 w-4" />
              </div>
              <div className="leading-snug">
                <div className="text-sm font-semibold text-[#FFF7DF]">Android Mobile (.apk)</div>
                <div className="text-xs text-[#FFF3D6]/50">
                  Portrait &amp; Landscape · v{CURRENT_APP_VERSION}
                </div>
              </div>
            </div>
            <Download className="h-4 w-4 shrink-0 text-[#38F2E6]" />
          </a>
        </div>

        {canInstallPwa && onInstallPwa ? (
          <button
            type="button"
            onClick={onInstallPwa}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#38F2E6] to-[#2BC2C9] py-3 text-xs font-extrabold uppercase tracking-wider text-[#07111C] transition hover:brightness-110"
          >
            <Download className="h-4 w-4" />
            Install Instant Web App
          </button>
        ) : (
          <p className="rounded-xl border border-white/8 bg-white/[0.02] px-4 py-3 text-xs leading-relaxed text-[#FFF3D6]/55">
            <strong className="font-semibold text-[#FFF7DF]">iOS Safari:</strong> tap{' '}
            <span className="text-[#38F2E6]">Share → Add to Home Screen</span> to play fullscreen.
          </p>
        )}
      </div>
    </div>
  );
}
