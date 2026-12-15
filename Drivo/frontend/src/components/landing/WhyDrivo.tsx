import type { CSSProperties } from 'react';
import { LANDING_CONTENT } from '@/lib/content';

export function WhyDrivo() {
  const showPrahari = process.env.NEXT_PUBLIC_FEATURE_PRAHARI === 'true';
  const rows = LANDING_CONTENT.whyDrivo.rows.filter(
    (row) => !row.requiresPrahari || showPrahari,
  );

  return (
    <section
      id="why-drivo"
      data-reveal
      aria-labelledby="why-drivo-heading"
      className="border-b border-[#E2E8F0] bg-[#F8FAFC] py-16 sm:py-24"
    >
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.85fr_1.35fr] lg:gap-16">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="overflow-hidden">
            <h2
              id="why-drivo-heading"
              className="drivo-reveal-heading font-extrabold tracking-tight text-[#101D35]"
              style={{ fontSize: 'clamp(1.9rem, 3.8vw, 3rem)' }}
            >
              {LANDING_CONTENT.whyDrivo.title}
            </h2>
          </div>
          <p className="mt-4 max-w-[42ch] text-[17px] leading-[1.6] text-[#64748B]">
            {LANDING_CONTENT.whyDrivo.subtitle}
          </p>
        </div>

        <div>
          {rows.map((row, index) => (
            <div key={row.id} className="pb-8 pt-6 first:pt-0 last:pb-0">
              <div
                className="drivo-why-rule h-px w-full bg-[#CBD5E1]"
                style={{ '--i': index } as CSSProperties}
                aria-hidden="true"
              />
              <div
                className="drivo-why-copy pt-6"
                style={{ '--i': index } as CSSProperties}
              >
                <h3 className="text-xl font-bold text-[#101D35]">{row.title}</h3>
                <p className="mt-2 max-w-[65ch] text-[17px] leading-[1.6] text-[#64748B]">
                  {row.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
