import { Calendar, Car, MapPin, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

interface CarsPageProps {
  searchParams: Promise<{
    city?: string;
    from?: string;
    to?: string;
  }>;
}

export default async function CarsPlaceholderPage({ searchParams }: CarsPageProps) {
  const params = await searchParams;
  const city = params.city?.trim();
  const from = params.from?.trim();
  const to = params.to?.trim();

  return (
    <main id="main-content" className="drivo-landing min-h-[calc(100vh-3.5rem)] bg-[#F8FAFC] py-12">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[3px]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Back to home
        </Link>

        <div className="mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-6">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#101D35] sm:text-3xl">
                {city ? `Cars in ${city}` : 'Browse available cars'}
              </h1>
              <p className="mt-2 max-w-[65ch] text-[15px] leading-[1.6] text-[#64748B]">
                Verified owner listings and instant date-lock booking search are rolling out here.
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
            <dl className="mt-6 grid grid-cols-1 gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-3">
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
                  {from || 'Flexible'}
                </dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  <Calendar className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
                  Return
                </dt>
                <dd className="drivo-tabular mt-1 text-[15px] font-semibold text-[#101D35]">
                  {to || 'Flexible'}
                </dd>
              </div>
            </dl>
          )}

          <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E6FAF9] text-[#007A74]">
              <Car className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-[#101D35]">No cars listed yet</h2>
            <p className="mt-2 max-w-md text-[15px] leading-[1.6] text-[#64748B]">
              As soon as admin-approved owners publish their vehicles, live search results for your
              selected city and dates will appear on this page.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
