import { ShieldCheck, CalendarCheck2, ReceiptIndianRupee } from 'lucide-react';
import type { CSSProperties } from 'react';
import { DrivoLockup } from '@/components/brand/DrivoLockup';
import { BRAND, splitBrandTagline } from '@/lib/brand';
import { LANDING_CONTENT } from '@/lib/content';
import { IntroControl } from './IntroControl';
import { SearchCard } from './SearchCard';

const HERO_ROUTE_PATH =
  'M 16 92 C 230 22, 415 108, 645 52 C 845 8, 995 92, 1178 40';

const TRUST_ICONS = [ShieldCheck, CalendarCheck2, ReceiptIndianRupee] as const;

export function Hero() {
  const [lineOne, lineTwo] = splitBrandTagline(BRAND.tagline);

  return (
    <section
      aria-labelledby="hero-slogan"
      className="drivo-hero relative overflow-hidden bg-[#101D35] pb-20 pt-10 text-[#F8FAFC] sm:pb-24 sm:pt-14"
    >
      <IntroControl />

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-4xl">
          <div className="mb-7">
            <DrivoLockup className="h-9 w-auto text-[#F8FAFC] sm:h-11" />
          </div>

          <h1
            id="hero-slogan"
            className="font-extrabold tracking-[-0.038em] text-[#F8FAFC]"
            style={{
              fontSize: 'clamp(2.55rem, 7.2vw, 5.6rem)',
              lineHeight: 0.98,
            }}
          >
            <span className="block overflow-hidden pb-1">
              <span className="drivo-slogan-line-1 block">{lineOne}</span>
            </span>
            {lineTwo && (
              <span className="block overflow-hidden pb-2">
                <span className="drivo-slogan-line-2 block">{lineTwo}</span>
              </span>
            )}
          </h1>

          <p className="drivo-hero-subcopy mt-5 max-w-[65ch] text-[17px] font-medium leading-[1.6] text-[#CBD5E1]">
            {LANDING_CONTENT.hero.subCopy}
          </p>

          <SearchCard />

          <ul className="mt-6 grid grid-cols-1 gap-3 text-[15px] font-medium text-[#E2E8F0] sm:grid-cols-3 sm:gap-5">
            {LANDING_CONTENT.hero.trustPoints.map((point, index) => {
              const Icon = TRUST_ICONS[index] ?? ShieldCheck;
              return (
                <li
                  key={point}
                  className="drivo-hero-trust flex items-center gap-2.5"
                  style={{ '--i': index } as CSSProperties}
                >
                  <Icon
                    className="h-5 w-5 shrink-0 text-[#00C2B8]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Route path drawing across the lower hero */}
      <div className="pointer-events-none mx-auto mt-10 max-w-6xl px-4 sm:px-6" aria-hidden="true">
        <svg viewBox="0 0 1200 120" className="h-16 w-full overflow-visible sm:h-24" fill="none">
          <path
            d={HERO_ROUTE_PATH}
            stroke="rgba(248, 250, 252, 0.14)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d={HERO_ROUTE_PATH}
            pathLength={1}
            className="drivo-route-path"
            stroke="#00C2B8"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle
            r="5"
            fill="#F8FAFC"
            className="drivo-route-dot"
            style={{
              offsetPath: `path("${HERO_ROUTE_PATH}")`,
            }}
          />
          <circle cx="1178" cy="40" r="6" fill="#00C2B8" />
          <circle
            cx="1178"
            cy="40"
            r="14"
            stroke="#00C2B8"
            strokeWidth="2"
            fill="none"
            className="drivo-route-ripple"
          />
        </svg>
      </div>
    </section>
  );
}
