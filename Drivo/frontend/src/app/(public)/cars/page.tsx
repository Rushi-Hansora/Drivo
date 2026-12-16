import {
  ArrowLeft,
  Calendar,
  Fuel,
  MapPin,
  Settings2,
  ShieldCheck,
  Star,
  Truck,
  Users,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { LANDING_CONTENT } from '@/lib/content';
import { cn } from '@/lib/utils';

const INR_FORMAT = new Intl.NumberFormat('en-IN');

interface CarsPageProps {
  searchParams: Promise<{
    city?: string;
    from?: string;
    to?: string;
    type?: string;
  }>;
}

function formatReadableDate(value?: string): string {
  if (!value) {
    return 'Flexible';
  }
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) {
    return value.slice(0, 64);
  }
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
}): string {
  const qs = new URLSearchParams();
  if (params.city) qs.set('city', params.city);
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  if (params.type !== 'All') qs.set('type', params.type);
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

  const typeFiltered =
    activeType === 'All'
      ? LANDING_CONTENT.popularCars.sampleCars
      : LANDING_CONTENT.popularCars.sampleCars.filter((car) => car.category === activeType);

  const cityMatches = city
    ? typeFiltered.filter((car) => car.city.toLowerCase().includes(city.toLowerCase()))
    : typeFiltered;

  const displayedCars = cityMatches.length > 0 ? cityMatches : typeFiltered;
  const showingFallbackNote = Boolean(city && cityMatches.length === 0);

  return (
    <main id="main-content" className="drivo-landing min-h-[calc(100vh-4.25rem)] bg-[#F8FAFC] py-10 sm:py-14">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[3px]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Back to home
        </Link>

        <div className="mt-6 rounded-[24px] border border-[#E2E8F0] bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6FAF8] px-3 py-1 text-xs font-bold text-[#007A74]">
                Preview fleet showcase
              </span>
              <h1
                className="mt-3 text-2xl font-extrabold tracking-tight text-[#101D35] sm:text-3xl"
                style={{ textWrap: 'balance' }}
              >
                {city ? `Cars in ${city}` : 'Browse available cars'}
              </h1>
              <p className="mt-2 max-w-[65ch] text-[15px] leading-[1.6] text-[#64748B]">
                Sample vehicle studio cards shown below. Verified owner vehicles uploaded through
                Cloudinary will replace these sample entries automatically once inventory opens.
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

          {/* Body type filter tabs */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <nav className="flex flex-wrap gap-2" aria-label="Filter vehicles by body category">
              {LANDING_CONTENT.popularCars.categories.map((category) => {
                const isActive = activeType === category;
                return (
                  <Link
                    key={category}
                    href={buildFilterHref({ city, from, to, type: category })}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'inline-flex h-10 items-center rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]',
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

            {showingFallbackNote && (
              <p className="text-[13px] font-medium text-[#64748B]">
                No sample matches in {city} yet; showing regional sample cars instead.
              </p>
            )}
          </div>

          {/* 3D Studio showcase grid */}
          <div className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {displayedCars.map((car) => {
              const isPhoto = !car.imageUrl.endsWith('.svg');
              return (
                <article
                  key={car.id}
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
                        className="inline-flex h-10 items-center justify-center rounded-full bg-[#101D35] px-4 text-xs font-bold text-[#F8FAFC] transition-colors hover:bg-[#1E2F50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                      >
                        Reserve dates
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4 text-sm text-[#64748B]">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 shrink-0 text-[#007A74]" aria-hidden="true" />
              <span>
                Sample studio vehicles above use local dummy assets ready to swap for owner
                Cloudinary uploads (`Vehicle.images`).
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
