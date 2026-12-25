/**
 * Resolves API URLs cleanly across EVERY platform:
 * - Web / Vercel / Vite dev proxy: relative `/api/...`
 * - Android Capacitor APK & Electron Desktop (.exe): live Vercel backend!
 */
const PROD_API_ORIGIN = 'https://solstice-three-chi.vercel.app';

export function isPackagedApp(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    solsticeDesktop?: { isDesktop?: boolean };
    Capacitor?: { isNativePlatform?: () => boolean };
  };
  return Boolean(
    w.solsticeDesktop?.isDesktop ||
      w.Capacitor?.isNativePlatform?.() ||
      window.location.protocol === 'file:' ||
      window.location.protocol === 'capacitor:'
  );
}

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return isPackagedApp() ? `${PROD_API_ORIGIN}${normalized}` : normalized;
}
