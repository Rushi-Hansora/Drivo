'use client';

import { ChevronLeft, ChevronRight, MapPin, Star, Tag, Truck } from 'lucide-react';
import Link from 'next/link';
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CarImage } from '@/components/media/CarImage';
import { formatRupeesFromPaise } from '@/lib/format';
import { LANDING_CONTENT, type LandingSampleCar } from '@/lib/content';
import { cn } from '@/lib/utils';
import type { PublicVehicleDto } from '@/types/listings';

const INR_FORMAT = new Intl.NumberFormat('en-IN');

function CarWheel({ cx }: { cx: number }) {
  return (
    <g className="drivo-car-wheel">
      <circle cx={cx} cy="92" r="16" fill="#101D35" />
      <circle cx={cx} cy="92" r="9.5" fill="#E2E8F0" />
      <circle cx={cx} cy="92" r="4" fill="#101D35" />
      <line x1={cx - 8} y1="92" x2={cx + 8} y2="92" stroke="#101D35" strokeWidth="2.2" />
      <line x1={cx} y1="84" x2={cx} y2="100" stroke="#101D35" strokeWidth="2.2" />
      <circle cx={cx} cy="92" r="2" fill="#00C2B8" />
    </g>
  );
}

function StudioCarSvg({
  bodyKind,
  bodyColor,
}: {
  bodyKind: LandingSampleCar['bodyKind'];
  bodyColor: LandingSampleCar['bodyColor'];
}) {
  const isLightBody = bodyColor === '#E6ECF3';
  const strokeColor = isLightBody ? '#94A3B8' : 'rgba(16, 29, 53, 0.25)';
  const windowFill = isLightBody ? '#334155' : '#0B1324';
  const shineColor = isLightBody ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.22)';

  return (
    <svg
      viewBox="0 0 240 120"
      className="drivo-car-svg relative left-1/2 h-full w-[80%] max-w-[260px] overflow-visible"
      fill="none"
      aria-hidden="true"
    >
      <ellipse cx="120" cy="107" rx="88" ry="6" fill="rgba(16, 29, 53, 0.14)" />

      {bodyKind === 'hatch' && (
        <g>
          <path
            d="M32 84 L36 60 C38 48 48 42 62 39 L86 21 C96 15 110 14 134 14 L158 14 C170 15 178 22 184 36 L198 46 C209 50 214 58 214 70 L214 84 C214 89 210 92 204 92 L190 92 A16 16 0 0 0 158 92 L82 92 A16 16 0 0 0 50 92 L40 92 C34 92 32 89 32 84 Z"
            fill={bodyColor}
            stroke={strokeColor}
            strokeWidth="1.2"
          />
          <path d="M84 38 L102 22 L134 22 L134 40 L80 40 Z" fill={windowFill} />
          <path d="M141 22 L156 22 C164 23 171 29 176 40 L141 40 Z" fill={windowFill} />
          <rect x="64" y="56" width="122" height="3.5" rx="1.75" fill={shineColor} />
          <rect x="206" y="58" width="8" height="7" rx="2" fill="#E0F2FE" />
          <rect x="33" y="58" width="5" height="9" rx="1.5" fill="#F87171" />
        </g>
      )}

      {bodyKind === 'suv' && (
        <g>
          <path
            d="M26 84 L30 50 C32 42 40 38 50 36 L70 15 C80 11 94 10 116 10 L166 10 C178 10 186 18 190 36 L206 43 C214 47 218 55 218 68 L218 84 C218 89 214 92 208 92 L190 92 A16 16 0 0 0 158 92 L82 92 A16 16 0 0 0 50 92 L34 92 C28 92 26 89 26 84 Z"
            fill={bodyColor}
            stroke={strokeColor}
            strokeWidth="1.2"
          />
          <path d="M58 34 L76 18 L114 18 L114 36 L55 36 Z" fill={windowFill} />
          <path d="M122 18 L164 18 C172 19 178 26 181 36 L122 36 Z" fill={windowFill} />
          <rect x="74" y="8" width="86" height="3" rx="1.5" fill="#94A3B8" />
          <rect x="58" y="54" width="132" height="4" rx="2" fill={shineColor} />
          <rect x="209" y="54" width="9" height="8" rx="2" fill="#E0F2FE" />
          <rect x="27" y="52" width="5" height="11" rx="1.5" fill="#F87171" />
        </g>
      )}

      {bodyKind === 'sedan' && (
        <g>
          <path
            d="M26 84 L32 58 C34 50 42 46 56 44 L86 22 C96 17 110 16 132 16 L158 17 C170 18 180 26 190 42 L208 48 C216 52 220 58 220 68 L220 84 C220 89 216 92 210 92 L190 92 A16 16 0 0 0 158 92 L82 92 A16 16 0 0 0 50 92 L34 92 C28 92 26 89 26 84 Z"
            fill={bodyColor}
            stroke={strokeColor}
            strokeWidth="1.2"
          />
          <path d="M74 42 L94 24 L130 24 L130 43 L70 43 Z" fill={windowFill} />
          <path d="M137 24 L156 24 C166 25 174 32 180 43 L137 43 Z" fill={windowFill} />
          <rect x="64" y="58" width="128" height="3.5" rx="1.75" fill={shineColor} />
          <rect x="211" y="58" width="9" height="7" rx="2" fill="#E0F2FE" />
          <rect x="27" y="57" width="6" height="9" rx="1.5" fill="#F87171" />
        </g>
      )}

      <CarWheel cx={66} />
      <CarWheel cx={174} />
    </svg>
  );
}

interface PopularCarsProps {
  hasLiveFleetApi?: boolean;
  liveCars?: LandingSampleCar[];
  liveVehicles?: PublicVehicleDto[];
}

export function PopularCars({
  hasLiveFleetApi = false,
  liveCars,
  liveVehicles,
}: PopularCarsProps) {
  const [selectedCategory, setSelectedCategory] =
    useState<(typeof LANDING_CONTENT.popularCars.categories)[number]>('All');
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const hasRealBackendVehicles = Boolean(liveVehicles && liveVehicles.length > 0);
  const filteredLiveVehicles = useMemo(() => {
    if (!liveVehicles) return [];
    if (selectedCategory === 'All') return liveVehicles;
    return liveVehicles.filter(
      (car) => car.bodyCategory?.toLowerCase() === selectedCategory.toLowerCase(),
    );
  }, [liveVehicles, selectedCategory]);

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
    if (scrollerRef.current) {
      scrollerRef.current.scrollLeft = 0;
    }
    updateScrollButtons();
  }, [filteredCars, updateScrollButtons]);

  useEffect(() => {
    window.addEventListener('resize', updateScrollButtons, { passive: true });
    return () => window.removeEventListener('resize', updateScrollButtons);
  }, [updateScrollButtons]);

  function scrollByCard(direction: -1 | 1) {
    const el = scrollerRef.current;
    if (!el) {
      return;
    }
    el.scrollBy({ left: direction * 340, behavior: 'smooth' });
  }

  return (
    <section
      id="popular-cars"
      data-reveal
      aria-labelledby="popular-cars-heading"
      className="border-b border-[#E2E8F0] bg-[#F8FAFC] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="overflow-hidden">
              <h2
                id="popular-cars-heading"
                className="drivo-reveal-heading font-extrabold tracking-tight text-[#101D35]"
                style={{ fontSize: 'clamp(1.6rem, 2.8vw, 2.25rem)', textWrap: 'balance' }}
              >
                {LANDING_CONTENT.popularCars.title}
              </h2>
            </div>
            <p className="mt-2 max-w-[60ch] text-[16px] leading-[1.6] text-[#64748B]">
              {LANDING_CONTENT.popularCars.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-end">
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              disabled={!canPrev}
              aria-label="Previous cars"
              className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-[#101D35] transition-colors hover:border-[#101D35] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[2px]"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              disabled={!canNext}
              aria-label="Next cars"
              className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-[#101D35] transition-colors hover:border-[#101D35] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[2px]"
            >
              <ChevronRight className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Category filter chips */}
        <div
          className="mt-6 flex flex-wrap gap-2"
          role="group"
          aria-label="Filter cars by category"
        >
          {LANDING_CONTENT.popularCars.categories.map((category) => {
            const pressed = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={pressed}
                onClick={() => setSelectedCategory(category)}
                className={cn(
                  'inline-flex h-[42px] items-center rounded-full border px-5 text-[14px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[2px]',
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

        {(hasLiveFleetApi && filteredCars.length === 0) ||
        (hasRealBackendVehicles && filteredLiveVehicles.length === 0) ? (
          <div className="mt-8 rounded-[20px] border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
            <h3 className="text-lg font-bold text-[#101D35]">
              {LANDING_CONTENT.popularCars.emptyTitle}
            </h3>
            <p className="mx-auto mt-2 max-w-[52ch] text-[15px] leading-[1.6] text-[#64748B]">
              {LANDING_CONTENT.popularCars.emptyDescription}
            </p>
          </div>
        ) : hasRealBackendVehicles ? (
          <div
            ref={scrollerRef}
            onScroll={updateScrollButtons}
            role="region"
            aria-label="Popular cars list"
            tabIndex={0}
            className="drivo-scroll mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[2px]"
          >
            {filteredLiveVehicles.map((car, idx) => {
              const heroPhoto = car.photos.find((p) => p.slot === 'FRONT') ?? car.photos[0] ?? null;
              const title = `${car.make ?? 'Car'} ${car.model ?? ''}`.trim();
              const effectivePaise =
                car.bestDiscount?.effectiveDailyRatePaise ?? car.dailyRatePaise;

              return (
                <article
                  key={car.id}
                  style={{ '--i': idx } as CSSProperties}
                  className="w-[300px] shrink-0 snap-start overflow-hidden rounded-[22px] border border-[#E2E8F0] bg-white transition-colors hover:border-[#94A3B8] sm:w-[320px]"
                >
                  <div className="relative">
                    <div className="absolute left-3.5 top-3.5 z-10 flex items-center gap-1.5">
                      {car.bodyCategory && (
                        <span className="rounded-full bg-[#101D35] px-2.5 py-0.5 text-[11px] font-bold text-[#F8FAFC]">
                          {car.bodyCategory}
                        </span>
                      )}
                      {car.bestDiscount && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-[#007A74]">
                          <Tag className="h-3 w-3" aria-hidden="true" />
                          {car.bestDiscount.label}
                        </span>
                      )}
                    </div>
                    <CarImage
                      photo={heroPhoto}
                      alt={title}
                      showPlaceholderBadge
                      className="h-[180px] rounded-none"
                    />
                  </div>

                  <div className="p-5">
                    <h3 className="text-[18px] font-extrabold text-[#101D35]">
                      {title}{' '}
                      {car.year && <span className="font-semibold text-[#64748B]">{car.year}</span>}
                    </h3>
                    <p className="mt-1 flex items-center gap-1.5 text-[14px] text-[#64748B]">
                      <MapPin
                        className="h-3.5 w-3.5 text-[#007A74]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>
                        {[car.location.area, car.location.city].filter(Boolean).join(', ') ||
                          'Verified hub'}
                      </span>
                    </p>

                    <ul className="mt-4 flex flex-wrap gap-1.5 text-[12px] font-semibold text-[#101D35]">
                      <li className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1">
                        {car.seats ?? '—'} seats
                      </li>
                      <li className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1">
                        {car.transmission ?? '—'}
                      </li>
                      <li className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1">
                        {car.fuelType ?? '—'}
                      </li>
                    </ul>

                    <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-4">
                      <div>
                        <span className="drivo-tabular text-[19px] font-extrabold text-[#101D35]">
                          {formatRupeesFromPaise(effectivePaise)}
                        </span>
                        <span className="text-[14px] text-[#64748B]"> / day</span>
                      </div>
                      <Link
                        href={`/cars/${car.id}`}
                        className="text-sm font-bold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[2px]"
                      >
                        View
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div
            ref={scrollerRef}
            onScroll={updateScrollButtons}
            role="region"
            aria-label="Popular cars list"
            tabIndex={0}
            className="drivo-scroll mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[2px]"
          >
            {filteredCars.map((car, idx) => (
              <article
                key={car.id}
                style={{ '--i': idx } as CSSProperties}
                className="w-[300px] shrink-0 snap-start overflow-hidden rounded-[22px] border border-[#E2E8F0] bg-white transition-colors hover:border-[#94A3B8] sm:w-[320px]"
              >
                <div className="drivo-car-studio relative h-[180px] w-full overflow-hidden">
                  <div className="absolute left-3.5 top-3.5 z-10 flex items-center gap-1.5">
                    {car.isSample && (
                      <span className="rounded-full border border-[#101D35]/15 bg-white/90 px-2.5 py-0.5 text-[11px] font-bold text-[#101D35] backdrop-blur-sm">
                        Sample
                      </span>
                    )}
                    <span className="rounded-full bg-[#101D35] px-2.5 py-0.5 text-[11px] font-bold text-[#F8FAFC]">
                      {car.category}
                    </span>
                  </div>

                  <div className="absolute right-3.5 top-3.5 z-10 inline-flex items-center gap-1 rounded-full border border-[#101D35]/10 bg-white/90 px-2.5 py-0.5 text-[12px] font-bold text-[#101D35]">
                    <Star className="h-3.5 w-3.5 fill-[#00C2B8] text-[#00C2B8]" aria-hidden="true" />
                    <span className="drivo-tabular">{car.rating.toFixed(1)}</span>
                  </div>

                  <StudioCarSvg bodyKind={car.bodyKind} bodyColor={car.bodyColor} />
                </div>

                <div className="drivo-car-copy p-5" style={{ '--i': idx } as CSSProperties}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-[18px] font-extrabold text-[#101D35]">
                        {car.name} <span className="font-semibold text-[#64748B]">{car.year}</span>
                      </h3>
                      <p className="mt-1 flex items-center gap-1.5 text-[14px] text-[#64748B]">
                        <MapPin
                          className="h-3.5 w-3.5 text-[#007A74]"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>{car.city}</span>
                      </p>
                    </div>
                    {car.deliveryAvailable && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E6FAF8] px-2.5 py-1 text-[11px] font-bold text-[#007A74]">
                        <Truck className="h-3 w-3" aria-hidden="true" />
                        Delivery
                      </span>
                    )}
                  </div>

                  <ul className="mt-4 flex flex-wrap gap-1.5 text-[12px] font-semibold text-[#101D35]">
                    <li className="rounded-lg bg-[#F8FAFC] px-2.5 py-1 border border-[#E2E8F0]">
                      {car.seats} seats
                    </li>
                    <li className="rounded-lg bg-[#F8FAFC] px-2.5 py-1 border border-[#E2E8F0]">
                      {car.transmission}
                    </li>
                    <li className="rounded-lg bg-[#F8FAFC] px-2.5 py-1 border border-[#E2E8F0]">
                      {car.fuel}
                    </li>
                  </ul>

                  <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-4">
                    <div>
                      <span className="drivo-tabular text-[19px] font-extrabold text-[#101D35]">
                        ₹{INR_FORMAT.format(car.dailyPriceInr)}
                      </span>
                      <span className="text-[14px] text-[#64748B]"> / day</span>
                    </div>
                    <Link
                      href={`/cars?city=${encodeURIComponent(car.city)}`}
                      className="text-sm font-bold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[2px]"
                    >
                      View
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/cars"
            className="inline-flex h-[46px] items-center justify-center rounded-full border border-[#CBD5E1] bg-white px-6 text-[15px] font-bold text-[#101D35] transition-colors hover:border-[#101D35] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[2px]"
          >
            {LANDING_CONTENT.popularCars.browseCta}
          </Link>

          {!hasLiveFleetApi && !hasRealBackendVehicles && (
            <p className="max-w-[58ch] text-[13px] text-[#64748B]">
              {LANDING_CONTENT.popularCars.sampleNote}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
