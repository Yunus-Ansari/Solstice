import { useState } from 'react';

/** Wipes Explore progress, so it asks once more before doing it. */
export function StartOverButton({ onConfirm, className }: { onConfirm: () => void; className: string }) {
  const [asking, setAsking] = useState(false);
  return (
    <button
      onClick={() => (asking ? onConfirm() : setAsking(true))}
      onBlur={() => setAsking(false)}
      className={className}
    >
      {asking ? 'Erase world progress? Tap again' : 'Start over'}
    </button>
  );
}
