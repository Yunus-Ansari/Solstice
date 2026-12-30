/** Android TV: the app says so itself (MainActivity); a browser there has no pointer at all */
export function isTv(): boolean {
  if (typeof window === 'undefined') return false;
  if ((window as unknown as { SolsticeTv?: unknown }).SolsticeTv) return true;
  return (
    /Android/i.test(navigator.userAgent) &&
    Boolean(window.matchMedia?.('(any-pointer: none)').matches)
  );
}
