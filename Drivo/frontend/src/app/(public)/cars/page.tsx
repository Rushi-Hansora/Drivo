import {
  ArrowLeft,
  Calendar,
  Fuel,
  MapPin,
  Settings2,
  ShieldCheck,
  Star,
  Tag,
  Truck,
  Users,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { CarImage } from '@/components/media/CarImage';
import { CarsGridAnimator } from '@/components/motion/CarsGridAnimator';
import { DepthCard } from '@/components/ui/DepthCard';
import { formatRupeesFromPaise } from '@/lib/format';
import { getPublicVehiclesServer } from '@/lib/api/public-vehicles';
import { LANDING_CONTENT } from '@/lib/content';
import { cn } from '@/lib/utils';
import type { BodyCategory, FuelType, TransmissionType } from '@/types/listings';

export const dynamic = 'force-dynamic';

const INR_FORMAT = new Intl.NumberFormat('en-IN');

interface CarsPageProps {
  searchParams: Promise<{
    city?: string;
    from?: string;
    to?: string;
    type?: string;
    category?: string;
    fuel?: string;
    transmission?: string;
    seats?: string;
    sort?: string;
    page?: string;
  }>;
}

const VALID_CATEGORIES = new Set<BodyCategory>([
  'HATCHBACK',
  'SEDAN',
  'SUV',
  'MUV',
  'LUXURY',
  'OTHER',
]);
const VALID_FUELS = new Set<FuelType>(['PETROL', 'DIESEL', 'CNG', 'ELECTRIC', 'HYBRID']);
const VALID_TRANSMISSIONS = new Set<TransmissionType>(['MANUAL', 'AUTOMATIC']);

function mapTypeChipToCategory(typeParam?: string): BodyCategory | undefined {
  if (!typeParam || typeParam === 'All') return undefined;
  const upper = typeParam.toUpperCase() as BodyCategory;
  return VALID_CATEGORIES.has(upper) ? upper : undefined;
}

function formatReadableDate(value?: string): string {
  if (!value) return 'Flexible';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return value.slice(0, 64);
  return dt.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildFilterHref(params: {
  city?: string;
  from?: string;
  to?: string;
  type: string;
  fuel?: string;
  transmission?: string;
  sort?: string;
}): string {
  const qs = new URLSearchParams();
  if (params.city) qs.set('city', params.city);
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  if (params.type !== 'All') qs.set('type', params.type);
  if (params.fuel) qs.set('fuel', params.fuel);
  if (params.transmission) qs.set('transmission', params.transmission);
  if (params.sort && params.sort !== 'newest') qs.set('sort', params.sort);
  const str = qs.toString();
  return str ? `/cars?${str}` : '/cars';
}

export default async function CarsShowcasePage({ searchParams }: CarsPageProps) {
  const params = await searchParams;
  const city = params.city?.trim().slice(0, 80);
  const from = params.from?.trim().slice(0, 64);
  const to = params.to?.trim().slice(0, 64);
  const activeType = LANDING_CONTENT.popularCars.categories.includes(
    (params.type ?? 'All') as (typeof LANDING_CONTENT.popularCars.categories)[number],
  )
    ? (params.type ?? 'All')
    : 'All';

  const mappedCategory =
    (params.category && VALID_CATEGORIES.has(params.category.toUpperCase() as BodyCategory)
      ? (params.category.toUpperCase() as BodyCategory)
      : undefined) ?? mapTypeChipToCategory(params.type);

  const fuel =
    params.fuel && VALID_FUELS.has(params.fuel.toUpperCase() as FuelType)
      ? (params.fuel.toUpperCase() as FuelType)
      : undefined;

  const transmission =
    params.transmission &&
      VALID_TRANSMISSIONS.has(params.transmission.toUpperCase() as TransmissionType)
      ? (params.transmission.toUpperCase() as TransmissionType)
      : undefined;

  const seats = params.seats ? Number.parseInt(params.seats, 10) : undefined;
  const sort =
    params.sort === 'price_asc' || params.sort === 'price_desc' ? params.sort : 'newest';
  const page = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);

  const liveResult = await getPublicVehiclesServer({
    city,
    category: mappedCategory,
    fuel,
    transmission,
    seats: seats && seats >= 2 && seats <= 12 ? seats : undefined,
    sort,
    page,
    limit: 24,
  });

  // Use live DB inventory when backend returns listings (or whenever live backend responds cleanly with filters);
  // gracefully fall back to Sample studio fleet if backend is offline or unseeded without active non-matching filters.
  const hasAnyLiveResult = liveResult !== null;
  const liveCars = liveResult?.items ?? [];
  const hasActiveFilter = Boolean(city || mappedCategory || fuel || transmission || seats);
  const showSampleFallback = !hasAnyLiveResult || (!hasActiveFilter && liveCars.length === 0);

  const sampleTypeFiltered =
    activeType === 'All'
      ? LANDING_CONTENT.popularCars.sampleCars
      : LANDING_CONTENT.popularCars.sampleCars.filter((car) => car.category === activeType);
  const sampleCityMatches = city
    ? sampleTypeFiltered.filter((car) => car.city.toLowerCase().includes(city.toLowerCase()))
    : sampleTypeFiltered;
  const displayedSamples = sampleCityMatches.length > 0 ? sampleCityMatches : sampleTypeFiltered;

  return (
    <main id="main-content" className="drivo-landing min-h-[calc(100vh-4.25rem)] bg-[#F8FAFC] py-10 sm:py-14">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[3px]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Back to home
        </Link>

        <div className="mt-4 rounded-[24px] border border-[#E2E8F0] bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6FAF8] px-3 py-1 text-xs font-bold text-[#007A74]">
                {showSampleFallback ? 'Preview fleet showcase' : 'Verified owner fleet'}
              </span>
              <h1
                className="mt-3 text-2xl font-extrabold tracking-tight text-[#101D35] sm:text-3xl"
                style={{ textWrap: 'balance' }}
              >
                {city ? `Cars in ${city}` : 'Browse available cars'}
              </h1>
              <p className="mt-2 max-w-[65ch] text-[15px] leading-[1.6] text-[#64748B]">
                {showSampleFallback
                  ? 'Sample vehicle studio cards shown below. Verified owner vehicles will appear here as hosts publish their cars.'
                  : 'Compare transparent INR daily rates, active multi-day offers, and city/area pickup locations from verified Drivo partners.'}
              </p>
            </div>

            <Link
              href="/register/owner"
              className="inline-flex h-[46px] items-center justify-center rounded-full bg-[#00C2B8] px-6 text-[15px] font-bold text-[#101D35] transition-colors hover:bg-[#19D4CA] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[3px]"
            >
              Become an owner
            </Link>
          </div>

          {(city || from || to) && (
            <dl className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-3">
              <div>
                <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  <MapPin className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
                  City
                </dt>
                <dd className="mt-1 text-[15px] font-semibold text-[#101D35]">
                  {city || 'Any city'}
                </dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  <Calendar className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
                  Pick-up
                </dt>
                <dd className="drivo-tabular mt-1 text-[15px] font-semibold text-[#101D35]">
                  {formatReadableDate(from)}
                </dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  <Calendar className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
                  Return
                </dt>
                <dd className="drivo-tabular mt-1 text-[15px] font-semibold text-[#101D35]">
                  {formatReadableDate(to)}
                </dd>
              </div>
            </dl>
          )}

          {/* Filters */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <nav className="flex flex-wrap gap-2" aria-label="Filter vehicles by body category">
              {LANDING_CONTENT.popularCars.categories.map((category) => {
                const isActive = activeType === category;
                return (
                  <Link
                    key={category}
                    href={buildFilterHref({ city, from, to, type: category, fuel, transmission, sort })}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'inline-flex min-h-[44px] items-center rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]',
                      isActive
                        ? 'border-[#101D35] bg-[#101D35] text-[#F8FAFC]'
                        : 'border-[#CBD5E1] bg-white text-[#101D35] hover:border-[#101D35]',
                    )}
                  >
                    {category}
                  </Link>
                );
              })}
            </nav>

            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              {(['PETROL', 'DIESEL', 'CNG', 'ELECTRIC', 'HYBRID'] as FuelType[]).map((f) => {
                const isSelected = fuel === f;
                return (
                  <Link
                    key={f}
                    href={buildFilterHref({
                      city,
                      from,
                      to,
                      type: activeType,
                      fuel: isSelected ? undefined : f,
                      transmission,
                      sort,
                    })}
                    className={cn(
                      'inline-flex min-h-[40px] items-center rounded-lg border px-3 transition-colors',
                      isSelected
                        ? 'border-[#00C2B8] bg-[#E6FAF9] text-[#007A74]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#94A3B8]',
                    )}
                  >
                    {f}
                  </Link>
                );
              })}
            </div>
          </div>

          {!showSampleFallback ? (
            liveCars.length === 0 ? (
              <div className="mt-8 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-10 text-center">
                <h2 className="text-lg font-bold text-[#101D35]">No live cars match those filters</h2>
                <p className="mx-auto mt-1 max-w-md text-sm text-[#64748B]">
                  Try clearing your city, category, or fuel filters to browse all verified partner
                  cars.
                </p>
                <Link
                  href="/cars"
                  className="mt-4 inline-flex min-h-[44px] items-center rounded-full border border-[#CBD5E1] bg-white px-5 text-sm font-bold text-[#101D35] hover:border-[#101D35]"
                >
                  Clear filters
                </Link>
              </div>
            ) : (
              <CarsGridAnimator className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {liveCars.map((car) => {
                  const heroPhoto = car.photos.find((p) => p.slot === 'FRONT') ?? car.photos[0] ?? null;
                  const title = `${car.make ?? 'Car'} ${car.model ?? ''}`.trim();
                  const effectivePaise = car.bestDiscount?.effectiveDailyRatePaise ?? car.dailyRatePaise;

                  return (
                    <DepthCard key={car.id}>
                      <article
                        data-car-card
                        className="group flex h-full flex-col overflow-hidden rounded-[22px] border border-[#E2E8F0] bg-white transition-all duration-300 hover:border-[#94A3B8] hover:shadow-[0_18px_36px_-22px_rgba(16,29,53,0.35)]"
                      >
                        <div className="relative">
                          <div className="absolute left-3.5 top-3.5 z-10 flex items-center gap-1.5">
                            {car.bodyCategory && (
                              <span className="rounded-full bg-[#101D35] px-2.5 py-0.5 text-[11px] font-bold text-[#F8FAFC]">
                                {car.bodyCategory}
                              </span>
                            )}
                            {car.bestDiscount && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#E6FAF9] px-2.5 py-0.5 text-[11px] font-bold text-[#007A74]">
                                <Tag className="h-3 w-3" aria-hidden="true" />
                                {car.bestDiscount.label}
                              </span>
                            )}
                          </div>
                          <CarImage
                            photo={heroPhoto}
                            alt={`${title} ${car.year ?? ''} in ${car.location.city ?? 'India'}`}
                            showPlaceholderBadge
                            className="rounded-none"
                          />
                        </div>

                        <div className="flex flex-1 flex-col p-5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h2 className="text-lg font-extrabold text-[#101D35]">
                                {title}{' '}
                                {car.year && (
                                  <span className="font-semibold text-[#64748B]">{car.year}</span>
                                )}
                              </h2>
                              <p className="mt-1 flex items-center gap-1.5 text-sm text-[#64748B]">
                                <MapPin className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
                                <span>
                                  {[car.location.area, car.location.city].filter(Boolean).join(', ') ||
                                    'Verified hub'}
                                </span>
                              </p>
                            </div>
                          </div>

                          <ul className="mt-4 grid grid-cols-3 gap-2 border-y border-[#E2E8F0] py-3 text-xs font-semibold text-[#101D35]">
                            <li className="flex items-center gap-1.5">
                              <Users className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                              <span>{car.seats ?? '—'} seats</span>
                            </li>
                            <li className="flex items-center gap-1.5">
                              <Settings2 className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                              <span>{car.transmission ?? '—'}</span>
                            </li>
                            <li className="flex items-center gap-1.5">
                              <Fuel className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                              <span>{car.fuelType ?? '—'}</span>
                            </li>
                          </ul>

                          <div className="mt-auto flex items-center justify-between pt-4">
                            <div>
                              <span className="drivo-tabular text-xl font-extrabold text-[#101D35]">
                                {formatRupeesFromPaise(effectivePaise)}
                              </span>
                              <span className="text-sm text-[#64748B]"> / day</span>
                              {car.bestDiscount &&
                                car.dailyRatePaise &&
                                effectivePaise !== null &&
                                effectivePaise < car.dailyRatePaise && (
                                  <span className="ml-1.5 text-xs text-[#64748B] line-through">
                                    {formatRupeesFromPaise(car.dailyRatePaise)}
                                  </span>
                                )}
                            </div>
                            <Link
                              href={`/cars/${car.id}`}
                              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#101D35] px-4 text-xs font-bold text-[#F8FAFC] transition-colors hover:bg-[#1E2F50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                            >
                              View details
                            </Link>
                          </div>
                        </div>
                      </article>
                    </DepthCard>
                  );
                })}
              </CarsGridAnimator>
            )
          ) : (
            <CarsGridAnimator className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {displayedSamples.map((car) => {
                const isPhoto = !car.imageUrl.endsWith('.svg');
                return (
                  <article
                    key={car.id}
                    data-car-card
                    className="group flex flex-col overflow-hidden rounded-[22px] border border-[#E2E8F0] bg-[#F8FAFC] transition-all duration-300 hover:-translate-y-1 hover:border-[#94A3B8] hover:shadow-[0_18px_36px_-22px_rgba(16,29,53,0.35)]"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[radial-gradient(120%_90%_at_50%_20%,#FFFFFF_0%,#EBF4F6_65%,#DCE9EE_100%)]">
                      <div className="absolute left-3.5 top-3.5 z-10 flex items-center gap-1.5">
                        <span className="rounded-full border border-[#101D35]/15 bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-[#101D35]">
                          Sample
                        </span>
                        <span className="rounded-full bg-[#101D35] px-2.5 py-0.5 text-[11px] font-bold text-[#F8FAFC]">
                          {car.category}
                        </span>
                      </div>

                      <div className="absolute right-3.5 top-3.5 z-10 inline-flex items-center gap-1 rounded-full border border-[#101D35]/10 bg-white/95 px-2.5 py-0.5 text-[12px] font-bold text-[#101D35]">
                        <Star className="h-3.5 w-3.5 fill-[#00C2B8] text-[#00C2B8]" aria-hidden="true" />
                        <span className="drivo-tabular">{car.rating.toFixed(1)}</span>
                        <span className="text-[11px] font-normal text-[#64748B]">
                          ({car.reviewCount})
                        </span>
                      </div>

                      <Image
                        src={car.imageUrl}
                        alt={`${car.name} ${car.year} studio preview`}
                        fill
                        unoptimized={!isPhoto}
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className={cn(
                          'transition-transform duration-300 group-hover:scale-[1.04]',
                          isPhoto ? 'object-cover' : 'object-contain p-4',
                        )}
                      />
                    </div>

                    <div className="flex flex-1 flex-col bg-white p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="text-lg font-extrabold text-[#101D35]">
                            {car.name}{' '}
                            <span className="font-semibold text-[#64748B]">{car.year}</span>
                          </h2>
                          <p className="mt-1 flex items-center gap-1.5 text-sm text-[#64748B]">
                            <MapPin className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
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

                      <ul className="mt-4 grid grid-cols-3 gap-2 border-y border-[#E2E8F0] py-3 text-xs font-semibold text-[#101D35]">
                        <li className="flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                          <span>{car.seats} seats</span>
                        </li>
                        <li className="flex items-center gap-1.5">
                          <Settings2 className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                          <span>{car.transmission}</span>
                        </li>
                        <li className="flex items-center gap-1.5">
                          <Fuel className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                          <span>{car.fuel}</span>
                        </li>
                      </ul>

                      <div className="mt-auto flex items-center justify-between pt-4">
                        <div>
                          <span className="drivo-tabular text-xl font-extrabold text-[#101D35]">
                            ₹{INR_FORMAT.format(car.dailyPriceInr)}
                          </span>
                          <span className="text-sm text-[#64748B]"> / day</span>
                        </div>
                        <Link
                          href={`/signup?next=${encodeURIComponent(
                            buildFilterHref({ city, from, to, type: activeType }),
                          )}`}
                          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#101D35] px-4 text-xs font-bold text-[#F8FAFC] transition-colors hover:bg-[#1E2F50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                        >
                          Reserve dates
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </CarsGridAnimator>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4 text-sm text-[#64748B]">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 shrink-0 text-[#007A74]" aria-hidden="true" />
              <span>
                {showSampleFallback
                  ? 'Sample studio vehicles shown when no live catalog items are available yet.'
                  : 'All live vehicles are listed by approved Drivo fleet partners.'}
              </span>
            </div>
            <Link href="/login" className="font-bold text-[#007A74] hover:underline">
              Sign in to book
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
