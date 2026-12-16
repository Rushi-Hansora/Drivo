import type { CSSProperties } from 'react';
import { DRIVO_MARK_PATH } from './DrivoMark';

const WORDMARK_LETTERS = [
  {
    id: 'letter-d',
    d: 'M9.72 0V-100H41.32Q42.64 -100 46.39 -99.93Q50.14 -99.86 53.61 -99.44Q65.42 -97.92 73.54 -91.01Q81.67 -84.1 85.83 -73.4Q90 -62.71 90 -50Q90 -37.29 85.83 -26.6Q81.67 -15.9 73.54 -8.99Q65.42 -2.08 53.61 -0.62Q50.21 -0.14 46.42 -0.07Q42.64 0 41.32 0ZM25.69 -14.79H41.32Q43.54 -14.79 46.81 -14.93Q50.07 -15.07 52.57 -15.56Q59.93 -16.94 64.51 -22.01Q69.1 -27.08 71.28 -34.44Q73.47 -41.81 73.47 -50Q73.47 -58.47 71.25 -65.83Q69.03 -73.19 64.38 -78.16Q59.72 -83.12 52.57 -84.51Q50.07 -85 46.81 -85.1Q43.54 -85.21 41.32 -85.21H25.69Z',
  },
  {
    id: 'letter-r',
    d: 'M102.15 0V-75H116.04V-56.81L114.24 -59.17Q115.62 -62.85 117.88 -65.9Q120.14 -68.96 123.26 -70.9Q126.04 -72.92 129.48 -73.99Q132.92 -75.07 136.53 -75.31Q140.14 -75.56 143.54 -75V-60.42Q140 -61.39 135.59 -60.97Q131.18 -60.56 127.57 -58.33Q124.1 -56.25 121.98 -53.16Q119.86 -50.07 118.89 -46.22Q117.92 -42.36 117.92 -37.99V0Z',
  },
  {
    id: 'letter-i',
    d: 'M153.96 -86.88V-101.6H169.58V-86.88ZM153.96 0V-75H169.58V0Z',
  },
  {
    id: 'letter-v',
    d: 'M206.53 0 179.31 -75H195L214.44 -19.44L233.82 -75H249.51L222.29 0Z',
  },
  {
    id: 'letter-o',
    d: 'M287.92 2.08Q276.67 2.08 268.33 -2.99Q260 -8.06 255.45 -16.98Q250.9 -25.9 250.9 -37.57Q250.9 -49.31 255.56 -58.23Q260.21 -67.15 268.54 -72.12Q276.88 -77.08 287.92 -77.08Q299.24 -77.08 307.57 -72.01Q315.9 -66.94 320.49 -58.06Q325.07 -49.17 325.07 -37.57Q325.07 -25.83 320.45 -16.91Q315.83 -7.99 307.47 -2.95Q299.1 2.08 287.92 2.08ZM287.92 -12.64Q298.26 -12.64 303.37 -19.58Q308.47 -26.53 308.47 -37.57Q308.47 -48.89 303.33 -55.66Q298.19 -62.43 287.92 -62.43Q280.9 -62.43 276.39 -59.27Q271.88 -56.11 269.69 -50.52Q267.5 -44.93 267.5 -37.57Q267.5 -26.18 272.67 -19.41Q277.85 -12.64 287.92 -12.64Z',
  },
] as const;

interface DrivoLockupProps {
  className?: string;
}

export function DrivoLockup({ className }: DrivoLockupProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 -63.5 496.77 127"
      width="496.77"
      height="127"
      role="img"
      aria-label="Drivo"
      className={className ? `${className} overflow-visible` : 'overflow-visible'}
    >
      <defs>
        <clipPath id="drivo-wordmark-clip">
          <rect x="-10" y="-118" width="350" height="124" />
        </clipPath>
      </defs>

      <g className="drivo-lockup-mark" style={{ '--shift': '181.17px' } as CSSProperties}>
        <g transform="translate(0 -63.5) scale(0.37107)">
          <path
            className="drivo-lockup-stroke"
            pathLength={1}
            fill="#00C2B8"
            stroke="#00C2B8"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
            d={DRIVO_MARK_PATH}
          />
        </g>
      </g>

      <g transform="translate(171.7 50)" clipPath="url(#drivo-wordmark-clip)">
        {WORDMARK_LETTERS.map((letter, idx) => (
          <path
            key={letter.id}
            d={letter.d}
            fill="currentColor"
            className="drivo-lockup-letter"
            style={{ '--i': idx } as CSSProperties}
          />
        ))}
      </g>
    </svg>
  );
}
