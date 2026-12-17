import {
  ArrowLeft,
  Building2,
  Fuel,
  Gauge,
  Luggage,
  MapPin,
  Settings2,
  ShieldCheck,
  Tag,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { VehicleGallery3D } from '@/components/media/VehicleGallery3D';
import { formatRupeesFromPaise } from '@/lib/format';
import { getPublicVehicleByIdServer } from '@/lib/api/public-vehicles';

export const dynamic = 'force-dynamic';

function formatEfficiencyUnit(unit: string | null): string {
  if (unit === 'RANGE_KM') return 'km range';
  if (unit === 'KM_PER_KG') return 'km/kg';
  return 'km/l';
}

export default async function PublicVehicleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const car = await getPublicVehicleByIdServer(id);

  if (!car) {
    notFound();
  }

  const title = `${car.make ?? 'Car'} ${car.model ?? ''}`.trim();
  const displayHeadlinePaise = car.bestDiscount?.effectiveDailyRatePaise ?? car.dailyRatePaise;

  return (
    <main id="main-content" className="min-h-[calc(100vh-4.25rem)] bg-[#F8FAFC] py-8 sm:py-12">
      <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
        <Link
          href="/cars"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to browse cars
        </Link>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left: Layer C Interactive 4-Photo Gallery */}
          <div className="lg:col-span-7">
            <VehicleGallery3D photos={car.photos} vehicleTitle={title} />
          </div>

          {/* Right: Specs, Location Privacy Badge, Price & Offers */}
          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
              <div className="flex flex-wrap items-center gap-2">
                {car.bodyCategory && (
                  <span className="rounded-full bg-[#101D35] px-3 py-1 text-xs font-bold text-white">
                    {car.bodyCategory}
                  </span>
                )}
                {car.maskedRegistration && (
                  <span className="rounded-full border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#475569]">
                    {car.maskedRegistration}
                  </span>
                )}
              </div>

              <h1 className="mt-3 font-heading text-2xl font-extrabold text-[#101D35] sm:text-3xl">
                {title} {car.variant ? <span className="text-[#64748B]">{car.variant}</span> : null}
              </h1>

              <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-[#64748B]">
                <span>{car.year}</span>
                {car.color && <span>· {car.color}</span>}
                {(car.location.area || car.location.city) && (
                  <span className="inline-flex items-center gap-1 text-[#101D35]">
                    <MapPin className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                    {[car.location.area, car.location.city].filter(Boolean).join(', ')}
                  </span>
                )}
              </div>

              {car.host.businessName && (
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
                  <Building2 className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
                  Hosted by {car.host.businessName}
                </p>
              )}

              {/* Pricing Card */}
              <div className="mt-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-heading text-3xl font-extrabold text-[#101D35]">
                    {formatRupeesFromPaise(displayHeadlinePaise)}
                  </span>
                  <span className="text-sm text-[#64748B]">/ day</span>
                  {car.bestDiscount &&
                    car.dailyRatePaise &&
                    car.bestDiscount.effectiveDailyRatePaise < car.dailyRatePaise && (
                      <span className="ml-1 text-sm text-[#64748B] line-through">
                        {formatRupeesFromPaise(car.dailyRatePaise)}
                      </span>
                    )}
                </div>

                {car.bestDiscount && (
                  <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-md bg-[#E6FAF9] px-2.5 py-1 text-xs font-bold text-[#007A74]">
                    <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                    {car.bestDiscount.label} ({car.bestDiscount.minRentalDays}+ days)
                  </p>
                )}

                <p className="mt-2 text-xs text-[#64748B]">
                  Refundable security deposit:{' '}
                  <strong className="text-[#101D35]">
                    {formatRupeesFromPaise(car.securityDepositPaise)}
                  </strong>
                  {' · '}
                  {car.kmLimitPerDay
                    ? `${car.kmLimitPerDay} km/day included`
                    : 'Unlimited kilometres'}
                  {car.extraKmRatePaise ? ` (${formatRupeesFromPaise(car.extraKmRatePaise)}/extra km)` : ''}
                </p>
              </div>

              <div className="mt-5">
                <Link
                  href={`/signup?next=${encodeURIComponent(`/cars/${car.id}`)}`}
                  className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-[#00C2B8] px-6 text-[15px] font-bold text-[#101D35] transition-colors hover:bg-[#19D4CA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  Create account to book
                </Link>
              </div>
            </div>

            {/* Key Specs */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
              <h2 className="font-heading text-base font-bold text-[#101D35]">Specifications</h2>
              <ul className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <li className="flex items-center gap-2 text-[#101D35]">
                  <Users className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                  <span>{car.seats ?? '—'} seats</span>
                </li>
                <li className="flex items-center gap-2 text-[#101D35]">
                  <Luggage className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                  <span>{car.luggageBags ?? 0} luggage bags</span>
                </li>
                <li className="flex items-center gap-2 text-[#101D35]">
                  <Settings2 className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                  <span>{car.transmission ?? '—'}</span>
                </li>
                <li className="flex items-center gap-2 text-[#101D35]">
                  <Fuel className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                  <span>
                    {car.fuelType ?? '—'}
                    {car.efficiencyValue
                      ? ` · ${car.efficiencyValue} ${formatEfficiencyUnit(car.efficiencyUnit)}`
                      : ''}
                  </span>
                </li>
                {car.odometerKm !== null && (
                  <li className="flex items-center gap-2 text-[#101D35]">
                    <Gauge className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                    <span>{car.odometerKm.toLocaleString('en-IN')} km driven</span>
                  </li>
                )}
                {car.batteryKwh !== null && (
                  <li className="flex items-center gap-2 text-[#101D35]">
                    <ShieldCheck className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                    <span>{car.batteryKwh} kWh battery</span>
                  </li>
                )}
              </ul>

              {car.features.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#E2E8F0] pt-4">
                  {car.features.map((feat) => (
                    <span
                      key={feat}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#101D35]"
                    >
                      {feat.replaceAll('_', ' ')}
                    </span>
                  ))}
                </div>
              )}

              {car.description && (
                <p className="mt-4 border-t border-[#E2E8F0] pt-4 text-sm leading-relaxed text-[#475569]">
                  {car.description}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
