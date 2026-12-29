import { Heart } from 'lucide-react';

/** Explore-mode health: filled hearts are what's left. */
export function Hearts({ hearts, max, className = 'h-4 w-4' }: { hearts: number; max: number; className?: string }) {
  return (
    <span className="flex items-center gap-1" role="img" aria-label={`${hearts} of ${max} hearts`}>
      {Array.from({ length: max }, (_, i) => (
        <Heart
          key={i}
          className={`${className} transition-colors ${
            i < hearts ? 'fill-rose-400 text-rose-300' : 'fill-transparent text-white/30'
          }`}
        />
      ))}
    </span>
  );
}
