'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { fetchPublicStatsClient, type PublicStatsData } from '@/lib/api/public';
import { LANDING_CONTENT } from '@/lib/content';
import { Odometer } from './Odometer';

interface LiveStatsProps {
  initialData: PublicStatsData | null;
}

export function LiveStats({ initialData }: LiveStatsProps) {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [visibleEnough, setVisibleEnough] = useState(false);
  const [updatedLabel, setUpdatedLabel] = useState('');

  const { data, isError } = useQuery({
    queryKey: ['public-stats'],
    queryFn: fetchPublicStatsClient,
    initialData: initialData ?? undefined,
    initialDataUpdatedAt: 0,
    staleTime: 60_000,
    enabled: initialData !== null,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    retry: 0,
  });

  useEffect(() => {
    const el = gridRef.current;
    if (!el) {
      return undefined;
    }

    if (typeof IntersectionObserver === 'undefined') {
      setVisibleEnough(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry && entry.intersectionRatio >= 0.4) {
          setVisibleEnough(true);
          observer.disconnect();
        }
      },
      { threshold: 0.4 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!data?.generatedAt) {
      return;
    }
    const dt = new Date(data.generatedAt);
    if (!Number.isNaN(dt.getTime())) {
      setUpdatedLabel(
        dt.toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      );
    }
  }, [data?.generatedAt]);

  // Section 6.4: if the API fails, hide the numbers band completely (never invent values)
  if (isError || !data) {
    return null;
  }

  return (
    <section
      aria-labelledby="live-stats-heading"
      data-testid="live-stats-band"
      className="border-b border-[#E2E8F0] bg-[#F8FAFC] py-14 sm:py-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="live-stats-heading"
            className="font-extrabold tracking-tight text-[#101D35]"
            style={{ fontSize: 'clamp(1.9rem, 3.8vw, 3rem)' }}
          >
            {LANDING_CONTENT.numbers.title}
          </h2>

          <div className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-sm font-semibold text-[#101D35]">
            <span
              className="drivo-live-dot h-2 w-2 rounded-full bg-[#00C2B8]"
              aria-hidden="true"
            />
            <span>{LANDING_CONTENT.numbers.badge}</span>
            {updatedLabel && (
              <span className="text-[15px] font-medium text-[#64748B]">
                Updated {updatedLabel}
              </span>
            )}
          </div>
        </div>

        <div
          ref={gridRef}
          className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          {LANDING_CONTENT.numbers.items.map((item, idx) => {
            const metricValue = data[item.key];
            return (
              <div
                key={item.key}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-6"
              >
                <Odometer
                  value={metricValue}
                  label={item.label}
                  active={visibleEnough}
                  staggerIndex={idx}
                />
                <p className="mt-4 text-base font-bold text-[#101D35]">{item.label}</p>
                <p className="mt-1 text-[15px] leading-[1.6] text-[#64748B]">{item.note}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
