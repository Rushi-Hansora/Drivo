import { CalendarCheck2, ReceiptIndianRupee, ShieldCheck, Sparkles } from 'lucide-react';
import type { CSSProperties } from 'react';
import { LANDING_CONTENT } from '@/lib/content';

const ROW_ICONS = {
  'owners-checked': ShieldCheck,
  'dates-hold': CalendarCheck2,
  'full-price': ReceiptIndianRupee,
  prahari: Sparkles,
} as const;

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
      className="border-b border-[#E2E8F0] bg-white py-16 sm:py-24"
    >
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.85fr_1.35fr] lg:gap-16">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="overflow-hidden">
            <h2
              id="why-drivo-heading"
              className="drivo-reveal-heading font-extrabold tracking-tight text-[#101D35]"
              style={{ fontSize: 'clamp(1.6rem, 2.8vw, 2.25rem)', textWrap: 'balance' }}
            >
              {LANDING_CONTENT.whyDrivo.title}
            </h2>
          </div>
          <p className="mt-4 max-w-[42ch] text-[17px] leading-[1.6] text-[#64748B]">
            {LANDING_CONTENT.whyDrivo.subtitle}
          </p>
        </div>

        <div>
          {rows.map((row, index) => {
            const Icon = ROW_ICONS[row.id as keyof typeof ROW_ICONS] ?? ShieldCheck;
            return (
              <div key={row.id} className="pb-8 pt-6 first:pt-0 last:pb-0">
                <div
                  className="drivo-why-rule h-px w-full bg-[#CBD5E1]"
                  style={{ '--i': index } as CSSProperties}
                  aria-hidden="true"
                />
                <div
                  className="drivo-why-copy flex items-start gap-4 pt-6 sm:gap-5"
                  style={{ '--i': index } as CSSProperties}
                >
                  <div className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] text-[#007A74]">
                    <Icon className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xl font-bold text-[#101D35]">{row.title}</h3>
                      {row.id === 'prahari' && (
                        <span className="rounded-full bg-[#E6FAF8] px-2.5 py-0.5 text-xs font-bold text-[#007A74]">
                          Verified AI
                        </span>
                      )}
                    </div>
                    <p className="mt-2 max-w-[60ch] text-[16px] leading-[1.6] text-[#64748B]">
                      {row.description}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
