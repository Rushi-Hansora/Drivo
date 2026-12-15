'use client';

import { ChevronLeft, ChevronRight, Fuel, MapPin, Settings2, Users } from 'lucide-react';
import Link from 'next/link';
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LANDING_CONTENT, type LandingSampleCar } from '@/lib/content';
import { cn } from '@/lib/utils';

const INR_FORMAT = new Intl.NumberFormat('en-IN');

function SampleCarIllustration({ accentColor }: { accentColor: string }) {
  return (
    <svg
      viewBox="0 0 280 120"
      className="h-28 w-full"
      fill="none"
      aria-hidden="true"
    >
      {/* Ground line */}
      <line x1="14" y1="100" x2="266" y2="100" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
      {/* Car silhouette */}
      <path
        d="M36 82 L42 64 C46 56 54 52 64 50 L92 34 C104 28 118 26 142 26 L186 28 C202 29 214 38 224 50 L242 54 C250 56 254 64 254 74 L254 84 C254 88 250 90 245 90 L226 90 A18 18 0 0 0 190 90 L102 90 A18 18 0 0 0 66 90 L44 90 C38 90 34 86 36 82 Z"
        fill={accentColor}
      />
      {/* Windows */}
      <path
        d="M84 48 L104 34 L142 34 L142 50 L80 50 Z"
        fill="#F8FAFC"
        opacity="0.92"
      />
      <path
        d="M150 34 L182 35 C194 36 202 42 208 50 L150 50 Z"
        fill="#F8FAFC"
        opacity="0.92"
      />
      {/* Accent stripe */}
      <rect x="64" y="64" width="144" height="4" rx="2" fill="#F8FAFC" opacity="0.28" />
      {/* Rear wheel */}
      <g className="drivo-car-wheel">
        <circle cx="84" cy="90" r="16" fill="#101D35" />
        <circle cx="84" cy="90" r="8" fill="#E2E8F0" />
        <line x1="78" y1="90" x2="90" y2="90" stroke="#101D35" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="84" y1="84" x2="84" y2="96" stroke="#101D35" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      {/* Front wheel */}
      <g className="drivo-car-wheel">
        <circle cx="208" cy="90" r="16" fill="#101D35" />
        <circle cx="208" cy="90" r="8" fill="#E2E8F0" />
        <line x1="202" y1="90" x2="214" y2="90" stroke="#101D35" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="208" y1="84" x2="208" y2="96" stroke="#101D35" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

interface PopularCarsProps {
  hasLiveFleetApi?: boolean;
  liveCars?: LandingSampleCar[];
}

export function PopularCars({ hasLiveFleetApi = false, liveCars }: PopularCarsProps) {
  const [selectedCategory, setSelectedCategory] =
    useState<(typeof LANDING_CONTENT.popularCars.categories)[number]>('All');
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const sourceCars = liveCars ?? LANDING_CONTENT.popularCars.sampleCars;
  const filteredCars = useMemo(() => {
    if (selectedCategory === 'All') {
      return sourceCars;
    }
    return sourceCars.filter((car) => car.category === selectedCategory);
  }, [selectedCategory, sourceCars]);

  const updateScrollButtons = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) {
      return;
    }
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
  }, [filteredCars, updateScrollButtons]);

  function scrollByCard(direction: -1 | 1) {
    const el = scrollerRef.current;
    if (!el) {
      return;
    }
    el.scrollBy({ left: direction * 320, behavior: 'smooth' });
  }

  return (
    <section
      id="popular-cars"
      data-reveal
      aria-labelledby="popular-cars-heading"
      className="border-b border-[#E2E8F0] bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="overflow-hidden">
            <h2
              id="popular-cars-heading"
              className="drivo-reveal-heading font-extrabold tracking-tight text-[#101D35]"
              style={{ fontSize: 'clamp(1.9rem, 3.8vw, 3rem)' }}
            >
              {LANDING_CONTENT.popularCars.title}
            </h2>
            <p className="mt-2 max-w-[65ch] text-[17px] leading-[1.6] text-[#64748B]">
              {LANDING_CONTENT.popularCars.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-end">
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              disabled={!canPrev}
              aria-label="Previous cars"
              className="inline-flex h-[46px] w-[46px] items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-[#101D35] transition-colors hover:border-[#101D35] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[3px]"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              disabled={!canNext}
              aria-label="Next cars"
              className="inline-flex h-[46px] w-[46px] items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-[#101D35] transition-colors hover:border-[#101D35] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[3px]"
            >
              <ChevronRight className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Category filter chips */}
        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter cars by category">
          {LANDING_CONTENT.popularCars.categories.map((category) => {
            const pressed = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={pressed}
                onClick={() => setSelectedCategory(category)}
                className={cn(
                  'inline-flex h-[46px] items-center rounded-full border px-5 text-[15px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[3px]',
                  pressed
                    ? 'border-[#101D35] bg-[#101D35] text-[#F8FAFC]'
                    : 'border-[#CBD5E1] bg-white text-[#101D35] hover:border-[#101D35]',
                )}
              >
                {category}
              </button>
            );
          })}
        </div>

        {hasLiveFleetApi && filteredCars.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-10 text-center">
            <h3 className="text-lg font-bold text-[#101D35]">
              {LANDING_CONTENT.popularCars.emptyTitle}
            </h3>
            <p className="mx-auto mt-2 max-w-[52ch] text-[15px] leading-[1.6] text-[#64748B]">
              {LANDING_CONTENT.popularCars.emptyDescription}
            </p>
          </div>
        ) : (
          <div
            ref={scrollerRef}
            onScroll={updateScrollButtons}
            role="region"
            aria-label="Popular cars list"
            tabIndex={0}
            className="drivo-scroll mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[3px]"
          >
            {filteredCars.map((car, idx) => (
              <article
                key={car.id}
                style={{ '--i': idx } as CSSProperties}
                className="w-[290px] shrink-0 snap-start overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 sm:w-[300px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-[#007A74]">
                    {car.category}
                  </span>
                  {car.isSample && (
                    <span className="rounded-full border border-[#CBD5E1] bg-white px-2.5 py-0.5 text-xs font-bold text-[#101D35]">
                      Sample
                    </span>
                  )}
                </div>

                <div className="mt-3 overflow-hidden">
                  <div className="drivo-car-art" style={{ '--i': idx } as CSSProperties}>
                    <SampleCarIllustration accentColor={car.accentColor} />
                  </div>
                </div>

                <div className="drivo-car-copy mt-3" style={{ '--i': idx } as CSSProperties}>
                  <h3 className="text-lg font-extrabold text-[#101D35]">{car.name}</h3>
                  <p className="mt-1 flex items-center gap-1.5 text-[15px] text-[#64748B]">
                    <MapPin className="h-4 w-4 text-[#007A74]" strokeWidth={1.75} aria-hidden="true" />
                    {car.city}
                  </p>

                  <ul className="mt-4 grid grid-cols-3 gap-2 border-t border-[#E2E8F0] pt-3 text-sm font-semibold text-[#101D35]">
                    <li className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-[#101D35]" aria-hidden="true" />
                      <span>{car.seats} seats</span>
                    </li>
                    <li className="flex items-center gap-1">
                      <Settings2 className="h-3.5 w-3.5 text-[#101D35]" aria-hidden="true" />
                      <span>{car.transmission}</span>
                    </li>
                    <li className="flex items-center gap-1">
                      <Fuel className="h-3.5 w-3.5 text-[#101D35]" aria-hidden="true" />
                      <span>{car.fuel}</span>
                    </li>
                  </ul>

                  <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-4">
                    <div>
                      <span className="drivo-tabular text-lg font-extrabold text-[#101D35]">
                        ₹{INR_FORMAT.format(car.dailyPriceInr)}
                      </span>
                      <span className="text-[15px] text-[#64748B]"> / day</span>
                    </div>
                    <Link
                      href={`/cars?city=${encodeURIComponent(car.city)}`}
                      className="text-sm font-bold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[3px]"
                    >
                      View
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="mt-6">
          <Link
            href="/cars"
            className="inline-flex h-[46px] items-center justify-center rounded-full border border-[#CBD5E1] bg-white px-6 text-[15px] font-bold text-[#101D35] transition-colors hover:border-[#101D35] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[3px]"
          >
            {LANDING_CONTENT.popularCars.browseCta}
          </Link>
        </div>
      </div>
    </section>
  );
}
