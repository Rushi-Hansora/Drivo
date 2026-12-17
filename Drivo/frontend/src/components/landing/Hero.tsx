import type { CSSProperties } from 'react';
import { DrivoLockup } from '@/components/brand/DrivoLockup';
import { BRAND, splitBrandTagline } from '@/lib/brand';
import { LANDING_CONTENT } from '@/lib/content';
import { IntroControl } from './IntroControl';
import { SearchCard } from './SearchCard';

const HERO_ROUTE_PATH =
  'M 60 300 C 220 300, 300 404, 480 420 S 760 452, 960 430 S 1200 250, 1380 200';

function TrustIcon({ index }: { index: number }) {
  if (index === 0) {
    return (
      <svg width="16" height="16" viewBox="0 0 18 18" fill="none" aria-hidden="true">
        <circle cx="9" cy="9" r="7.5" stroke="#00C2B8" strokeWidth="1.7" />
        <path
          d="M5.5 9.2l2.3 2.3 4.7-4.8"
          stroke="#00C2B8"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (index === 1) {
    return (
      <svg width="16" height="16" viewBox="0 0 18 18" fill="none" aria-hidden="true">
        <rect x="2.5" y="3.5" width="13" height="12" rx="2.5" stroke="#00C2B8" strokeWidth="1.7" />
        <path
          d="M2.5 7.5h13M6 2v2.5M12 2v2.5"
          stroke="#00C2B8"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <rect x="2.5" y="4" width="13" height="10" rx="2.2" stroke="#00C2B8" strokeWidth="1.7" />
      <path d="M5.5 8h4M5.5 11h7" stroke="#00C2B8" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function Hero() {
  const [lineOne, lineTwo] = splitBrandTagline(BRAND.tagline);

  return (
    <section
      aria-labelledby="hero-slogan"
      className="drivo-hero drivo-hero-surface relative flex items-center justify-center overflow-hidden px-4 py-14 text-center text-[#F8FAFC] sm:px-6 sm:py-16"
    >
      <IntroControl />

      {/* Subtle masked dot grid texture */}
      <div className="drivo-hero-grid pointer-events-none absolute inset-0" aria-hidden="true" />

      {/* Route path sweeping cleanly behind the lower hero */}
      <svg
        viewBox="0 0 1440 460"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[76%] w-full overflow-visible"
        fill="none"
        aria-hidden="true"
      >
        <path
          d={HERO_ROUTE_PATH}
          stroke="rgba(248, 250, 252, 0.17)"
          strokeWidth="2"
          strokeDasharray="2 10"
          strokeLinecap="round"
          className="drivo-route-base"
        />
        <path
          d={HERO_ROUTE_PATH}
          pathLength={1}
          stroke="#00C2B8"
          strokeWidth="2.8"
          strokeLinecap="round"
          className="drivo-route-path"
        />
        <circle
          cx="60"
          cy="300"
          r="5"
          fill="#101D35"
          stroke="#00C2B8"
          strokeWidth="2.5"
          className="drivo-route-pin"
        />
        <circle cx="1380" cy="200" r="6" fill="#00C2B8" className="drivo-route-pin" />
        <circle
          cx="1380"
          cy="200"
          r="6"
          fill="none"
          stroke="#00C2B8"
          strokeWidth="2"
          className="drivo-route-ripple"
        />
        <circle
          cx="0"
          cy="0"
          r="5.5"
          fill="#F8FAFC"
          stroke="#00C2B8"
          strokeWidth="2.5"
          className="drivo-route-dot"
          style={{
            offsetPath: `path("${HERO_ROUTE_PATH}")`,
          }}
        />
      </svg>

      <div className="relative z-10 mx-auto w-full max-w-[860px]">
        <div className="mb-6 flex justify-center">
          <DrivoLockup className="h-[40px] w-auto text-[#F8FAFC] sm:h-[48px]" />
        </div>

        <h1
          id="hero-slogan"
          className="mx-auto font-extrabold tracking-[-0.035em] text-[#F8FAFC]"
          style={{
            fontSize: 'clamp(1.95rem, 4.1vw, 3.25rem)',
            lineHeight: 1.08,
            textWrap: 'balance',
          }}
        >
          <span className="block overflow-hidden pb-0.5">
            <span className="drivo-slogan-line-1 block">{lineOne}</span>
          </span>
          {lineTwo && (
            <span className="block overflow-hidden pb-1">
              <span className="drivo-slogan-line-2 block">{lineTwo}</span>
            </span>
          )}
        </h1>

        <p
          className="drivo-hero-subcopy mx-auto mt-4 max-w-[520px] text-[15.5px] font-normal leading-[1.6] text-[#94A3B8] sm:text-[16.5px]"
          style={{ textWrap: 'pretty' }}
        >
          {LANDING_CONTENT.hero.subCopy}
        </p>

        <SearchCard />

        <ul className="mt-7 flex flex-wrap items-center justify-center gap-x-7 gap-y-2.5 text-[14px] font-medium text-[#CBD5E1]">
          {LANDING_CONTENT.hero.trustPoints.map((point, index) => (
            <li
              key={point}
              className="drivo-hero-trust inline-flex items-center gap-2"
              style={{ '--i': index } as CSSProperties}
            >
              <TrustIcon index={index} />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
