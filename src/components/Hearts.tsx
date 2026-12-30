import { useId } from 'react';
import type { Reality } from '../engine/types';

const COLORS = {
  solar: {
    ink: '#1A0E14', metal: ['#FFF3CF', '#E2AC54', '#8A4C28'], trim: '#E2AC54',
    light: ['#E8642E', '#FFC04A', '#FFF7DC'], core: '#FFF7DC', glow: '#FFB04A',
  },
  eclipse: {
    ink: '#070B20', metal: ['#FFFFFF', '#A9BCF0', '#4A62B4'], trim: '#A9BCF0',
    light: ['#22A6C4', '#8FFAF0', '#FFFFFF'], core: '#FFFFFF', glow: '#38F2E6',
  },
};
const GLASS = 'M-7 13Q-11.4 22 -5.6 31.4L5.6 31.4Q11.4 22 7 13Z';
/** Room each lantern takes up in the drawing */
const STEP = 25;

/**
 * Explore-mode health: four lanterns like the one the Traveler carries, with a sun or a moon
 * inside. A lost one goes dark and cracks; the last one flickers.
 */
export function Hearts({
  hearts,
  max,
  reality,
  className = 'h-[22px]',
}: {
  hearts: number;
  max: number;
  reality: Reality;
  className?: string;
}) {
  const id = useId();
  const c = COLORS[reality];
  const metal = `url(#${id}m)`;
  const light = `url(#${id}l)`;
  const width = max * STEP;
  return (
    <svg
      viewBox={`0 2 ${width} 35`}
      className={`${className} w-auto shrink-0 overflow-visible`}
      role="img"
      aria-label={`${hearts} of ${max} hearts`}
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="none"
    >
      <defs>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c.metal[0]} />
          <stop offset=".45" stopColor={c.metal[1]} />
          <stop offset="1" stopColor={c.metal[2]} />
        </linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.light[0]} />
          <stop offset=".55" stopColor={c.light[1]} />
          <stop offset="1" stopColor={c.light[2]} />
        </linearGradient>
        <radialGradient id={`${id}g`}>
          <stop offset="0" stopColor={c.glow} stopOpacity=".7" />
          <stop offset="1" stopColor={c.glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      {Array.from({ length: max }, (_, i) => {
        const lit = i < hearts;
        const cap = lit ? metal : '#6C647C';
        const edge = lit ? c.trim : '#A8A0BC';
        return (
          <g key={i} transform={`translate(${STEP / 2 + i * STEP} 0)`}>
            {/* Restarts, and so plays once, whenever this one is lost or comes back */}
            <g
              key={lit ? 'lit' : 'out'}
              className={lit ? 'solstice-life-lit' : 'solstice-life-out'}
            >
              {lit && (
                <circle
                  cy="22"
                  r="17"
                  fill={`url(#${id}g)`}
                  className={hearts === 1 ? 'solstice-life-last' : undefined}
                />
              )}
              <path d="M-4 9C-4 2.4 4 2.4 4 9" stroke={c.ink} strokeWidth="3" />
              <path d="M-4 9C-4 2.4 4 2.4 4 9" stroke={edge} strokeWidth="1.5" />
              <path d={GLASS} fill="#100B18" stroke={c.ink} strokeWidth="3" />
              <path d={GLASS} fill={lit ? light : 'rgba(16,11,24,.86)'} stroke={edge} strokeWidth="1.5" />
              {lit ? (
                <g className={hearts === 1 ? 'solstice-life-last' : undefined}>
                  {reality === 'solar' ? (
                    <circle cy="22.4" r="4.6" fill={c.core} stroke={c.light[1]} strokeWidth="1.2" />
                  ) : (
                    <path
                      transform="translate(0 22.4) scale(1.3)"
                      d="M1.4 -4A4.2 4.2 0 1 0 4 1.4A3.3 3.3 0 0 1 1.4 -4Z"
                      fill={c.core}
                    />
                  )}
                  <path d="M-6.4 16.6Q-8.2 21 -6.6 25.4" stroke="#FFFFFF" strokeWidth="1.1" />
                </g>
              ) : (
                <path d="M1.6 14.6L-1.8 19.8L2 23.6L-.8 29.6" stroke="#A8A0BC" strokeWidth="1.2" />
              )}
              <path d="M-7.6 13Q0 3.4 7.6 13Z" fill={cap} stroke={c.ink} strokeWidth="1" />
              <path d="M-7 31.4L7 31.4L6 35L-6 35Z" fill={cap} stroke={c.ink} strokeWidth="1" />
            </g>
          </g>
        );
      })}
    </svg>
  );
}
