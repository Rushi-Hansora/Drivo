'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useState } from 'react';
import { LANDING_CONTENT } from '@/lib/content';
import { startRouteTransition } from '@/lib/navigation/route-loading';

function formatLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function SearchCard() {
  const router = useRouter();
  const [city, setCity] = useState('');
  const [pickup, setPickup] = useState('');
  const [dropoff, setDropoff] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    const start = new Date();
    start.setDate(start.getDate() + 1);
    start.setHours(10, 0, 0, 0);

    const end = new Date(start);
    end.setDate(end.getDate() + 2);

    setPickup(formatLocalDateTimeInput(start));
    setDropoff(formatLocalDateTimeInput(end));
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNote('');

    if (pickup && dropoff) {
      const fromDate = new Date(pickup);
      const toDate = new Date(dropoff);
      if (
        !Number.isNaN(fromDate.getTime()) &&
        !Number.isNaN(toDate.getTime()) &&
        toDate.getTime() <= fromDate.getTime()
      ) {
        setNote('Return must be after pick-up.');
        return;
      }
    }

    const params = new URLSearchParams();
    const trimmedCity = city.trim();
    if (trimmedCity) {
      params.set('city', trimmedCity);
    }

    if (pickup) {
      const fromDate = new Date(pickup);
      params.set('from', Number.isNaN(fromDate.getTime()) ? pickup : fromDate.toISOString());
    }
    if (dropoff) {
      const toDate = new Date(dropoff);
      params.set('to', Number.isNaN(toDate.getTime()) ? dropoff : toDate.toISOString());
    }

    startRouteTransition();
    router.push(`/cars?${params.toString()}`);
  }

  return (
    <div className="drivo-hero-search mx-auto mt-9 w-full max-w-[880px]">
      <form
        action="/cars"
        method="get"
        onSubmit={handleSubmit}
        className="rounded-[24px] border border-white/15 bg-white p-3 text-left text-[#101D35] shadow-[0_24px_56px_-22px_rgba(3,9,24,0.65)] sm:rounded-[28px] sm:p-3"
        aria-label="Search rental cars"
      >
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-[1.1fr_1fr_1fr_auto] lg:items-stretch">
          <label
            htmlFor="hero-search-city"
            className="flex flex-col rounded-[14px] border border-transparent px-3.5 py-2 transition-colors focus-within:border-[#00C2B8]/50 focus-within:bg-[#F8FAFC] hover:bg-[#F8FAFC]/80"
          >
            <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B]">
              {LANDING_CONTENT.hero.cityLabel}
            </span>
            <input
              id="hero-search-city"
              name="city"
              type="text"
              list="drivo-cities"
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                if (note) setNote('');
              }}
              placeholder={LANDING_CONTENT.hero.cityPlaceholder}
              className="mt-0.5 w-full bg-transparent text-[15px] font-semibold text-[#101D35] placeholder:font-normal placeholder:text-[#64748B] focus:outline-none"
            />
          </label>

          <label
            htmlFor="hero-search-from"
            className="flex flex-col rounded-[14px] border border-transparent px-3.5 py-2 transition-colors focus-within:border-[#00C2B8]/50 focus-within:bg-[#F8FAFC] hover:bg-[#F8FAFC]/80 lg:border-l lg:border-l-[#E2E8F0] lg:rounded-l-none"
          >
            <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B]">
              {LANDING_CONTENT.hero.pickupLabel}
            </span>
            <input
              id="hero-search-from"
              name="from"
              type="datetime-local"
              value={pickup}
              onChange={(e) => {
                setPickup(e.target.value);
                if (note) setNote('');
              }}
              className="mt-0.5 w-full bg-transparent text-[14px] font-semibold text-[#101D35] focus:outline-none"
            />
          </label>

          <label
            htmlFor="hero-search-to"
            className="flex flex-col rounded-[14px] border border-transparent px-3.5 py-2 transition-colors focus-within:border-[#00C2B8]/50 focus-within:bg-[#F8FAFC] hover:bg-[#F8FAFC]/80 lg:border-l lg:border-l-[#E2E8F0] lg:rounded-l-none"
          >
            <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748B]">
              {LANDING_CONTENT.hero.returnLabel}
            </span>
            <input
              id="hero-search-to"
              name="to"
              type="datetime-local"
              value={dropoff}
              onChange={(e) => {
                setDropoff(e.target.value);
                if (note) setNote('');
              }}
              className="mt-0.5 w-full bg-transparent text-[14px] font-semibold text-[#101D35] focus:outline-none"
            />
          </label>

          <button
            type="submit"
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#00C2B8] px-6 text-[15px] font-bold text-[#101D35] transition-colors hover:bg-[#19D4CA] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[2px] md:col-span-2 lg:col-span-1 lg:w-auto lg:rounded-full"
          >
            <span>{LANDING_CONTENT.hero.searchCta}</span>
          </button>
        </div>

        <datalist id="drivo-cities">
          {LANDING_CONTENT.hero.cities.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </form>

      {note && (
        <p role="status" className="mt-2.5 text-center text-[13px] font-semibold text-[#FCA5A5]">
          {note}
        </p>
      )}
    </div>
  );
}
