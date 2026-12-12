import type { CSSProperties } from 'react';
import styles from './DrivoLoader.module.css';

const SIZES = { sm: 40, md: 72, lg: 120 } as const;

export interface DrivoLoaderProps {
  /** Preset ('sm' | 'md' | 'lg') or a size in pixels. Default: 'lg' (120px). */
  size?: keyof typeof SIZES | number;
  /** Accessible text, also shown under the icon when `showLabel` is true. */
  label?: string;
  /** Show the label under the icon. */
  showLabel?: boolean;
  /** Cover the whole viewport with a backdrop (e.g. while restoring a session). */
  fullScreen?: boolean;
  /** Wait this long before showing, so fast loads never flash a loader. Default: 200. */
  delayMs?: number;
  className?: string;
}

/**
 * Drivo's branded loading indicator: a small car driving along a road.
 *
 * - Works in Server Components (no hooks, no client JS), so it can be used in `loading.tsx`.
 * - Respects `prefers-reduced-motion` (falls back to a gentle fade).
 * - Announces itself to screen readers via role="status".
 */
export function DrivoLoader({
  size = 'lg',
  label = 'Loading',
  showLabel = false,
  fullScreen = false,
  delayMs = 200,
  className,
}: DrivoLoaderProps) {
  const px = typeof size === 'number' ? size : SIZES[size];
  const rootClass = [styles.root, fullScreen ? styles.fullScreen : '', className ?? '']
    .filter(Boolean)
    .join(' ');

  return (
    <div
      role="status"
      aria-live="polite"
      className={rootClass}
      style={{ '--drivo-loader-delay': `${delayMs}ms` } as CSSProperties}
    >
      <svg
        className={styles.svg}
        width={px}
        height={px}
        viewBox="0 0 120 120"
        aria-hidden="true"
        focusable="false"
      >
        <g transform="translate(0 -12)">
          {/* road */}
          <line
            className={styles.road}
            x1="6"
            y1="93"
            x2="114"
            y2="93"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="14 11"
          />

          <g className={styles.car}>
            {/* headlight beam */}
            <polygon className={styles.beam} points="94,67.5 117,63 117,75 94,71.5" />

            {/* body with wheel arches */}
            <path
              className={styles.body}
              d="M28 78 L28 70 Q28 66 32 65 L41 63 L49 53 Q50 52 52 52 L70 52 Q72 52 73 53.5 L80 63 L90 65 Q94 66 94 70 L94 78 L92 78 A10 10 0 0 0 72 78 L50 78 A10 10 0 0 0 30 78 Z"
            />

            {/* windows, door line, handle */}
            <polygon className={styles.window} points="44.5,62 50.2,55 59,55 59,62" />
            <polygon className={styles.window} points="62,55 70,55 75.5,62 62,62" />
            <path className={styles.trim} d="M60.5 62 L60.5 76" />
            <path className={styles.trim} d="M54 67 L58 67" />

            {/* lamps */}
            <rect className={styles.lamp} x="90.5" y="66" width="3" height="3.5" rx="1" />
            <rect className={styles.tail} x="28" y="67" width="2.5" height="3.5" rx="1" />

            {/* wheels */}
            {[40, 82].map((cx) => (
              <g key={cx} transform={`translate(${cx} 79)`}>
                <circle className={styles.tire} r="8" />
                <g className={styles.spin}>
                  <path className={styles.spoke} d="M-5.5 0H5.5M0 -5.5V5.5" />
                </g>
                <circle className={styles.hub} r="2" />
              </g>
            ))}
          </g>
        </g>
      </svg>

      <span className={showLabel ? styles.label : styles.srOnly}>{label}</span>
    </div>
  );
}

export default DrivoLoader;
