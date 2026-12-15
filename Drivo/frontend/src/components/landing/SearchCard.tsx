'use client';

import { Calendar, MapPin, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useState } from 'react';
import { LANDING_CONTENT } from '@/lib/content';

function formatLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function SearchCard() {
  const router = useRouter();
  const [city, setCity] = useState('');
  const [pickup, setPickup] = useState('');
  const [dropoff, setDropoff] = useState('');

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

    router.push(`/cars?${params.toString()}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="drivo-hero-search mt-8 rounded-2xl border border-white/15 bg-white p-4 text-[#101D35] shadow-xl sm:p-5"
      aria-label="Search rental cars"
    >
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-[1.25fr_1fr_1fr_auto] lg:items-end">
        <div className="space-y-1.5">
          <label
            htmlFor="hero-search-city"
            className="flex items-center gap-1.5 text-sm font-semibold text-[#101D35]"
          >
            <MapPin className="h-4 w-4 text-[#007A74]" strokeWidth={1.75} aria-hidden="true" />
            {LANDING_CONTENT.hero.cityLabel}
          </label>
          <input
            id="hero-search-city"
            name="city"
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder={LANDING_CONTENT.hero.cityPlaceholder}
            className="h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-[15px] font-medium text-[#101D35] placeholder:text-[#64748B] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[3px]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="hero-search-from"
            className="flex items-center gap-1.5 text-sm font-semibold text-[#101D35]"
          >
            <Calendar className="h-4 w-4 text-[#007A74]" strokeWidth={1.75} aria-hidden="true" />
            {LANDING_CONTENT.hero.pickupLabel}
          </label>
          <input
            id="hero-search-from"
            name="from"
            type="datetime-local"
            value={pickup}
            onChange={(e) => setPickup(e.target.value)}
            className="h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-[15px] font-medium text-[#101D35] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[3px]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="hero-search-to"
            className="flex items-center gap-1.5 text-sm font-semibold text-[#101D35]"
          >
            <Calendar className="h-4 w-4 text-[#007A74]" strokeWidth={1.75} aria-hidden="true" />
            {LANDING_CONTENT.hero.returnLabel}
          </label>
          <input
            id="hero-search-to"
            name="to"
            type="datetime-local"
            value={dropoff}
            onChange={(e) => setDropoff(e.target.value)}
            className="h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-[15px] font-medium text-[#101D35] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[3px]"
          />
        </div>

        <button
          type="submit"
          className="inline-flex h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#00C2B8] px-7 text-[15px] font-bold text-[#101D35] transition-colors hover:bg-[#19D4CA] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#007A74] focus-visible:ring-offset-[3px] md:col-span-2 lg:col-span-1 lg:w-auto"
        >
          <Search className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          <span>{LANDING_CONTENT.hero.searchCta}</span>
        </button>
      </div>
    </form>
  );
}
