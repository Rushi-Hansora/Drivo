import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { LANDING_CONTENT } from '@/lib/content';
import { cn } from '@/lib/utils';

export function OwnerCta() {
  return (
    <section
      data-reveal
      aria-labelledby="owner-cta-heading"
      className="bg-[#F8FAFC] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="drivo-cta-panel rounded-[32px] bg-[#101D35] p-8 text-[#F8FAFC] sm:p-12 lg:p-14">
          <div className="drivo-cta-inner grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
            <div>
              <h2
                id="owner-cta-heading"
                className="font-extrabold tracking-tight text-[#F8FAFC]"
                style={{ fontSize: 'clamp(1.9rem, 3.8vw, 3rem)', lineHeight: 1.08 }}
              >
                {LANDING_CONTENT.ownerCta.title}
              </h2>
              <p className="mt-4 max-w-[58ch] text-[17px] leading-[1.6] text-[#CBD5E1]">
                {LANDING_CONTENT.ownerCta.body}
              </p>

              <div className="mt-8 flex flex-wrap gap-3.5">
                <Link
                  href={LANDING_CONTENT.ownerCta.primaryHref}
                  className="inline-flex h-[46px] items-center justify-center gap-2 rounded-full bg-[#00C2B8] px-7 text-[15px] font-bold text-[#101D35] transition-colors hover:bg-[#19D4CA] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#00C2B8] focus-visible:ring-offset-[3px] focus-visible:ring-offset-[#101D35]"
                >
                  <span>{LANDING_CONTENT.ownerCta.primaryCta}</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                </Link>

                <Link
                  href={LANDING_CONTENT.ownerCta.secondaryHref}
                  className="inline-flex h-[46px] items-center justify-center rounded-full border border-white/25 bg-transparent px-7 text-[15px] font-bold text-[#F8FAFC] transition-colors hover:border-[#00C2B8] hover:text-[#00C2B8] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#00C2B8] focus-visible:ring-offset-[3px] focus-visible:ring-offset-[#101D35]"
                >
                  {LANDING_CONTENT.ownerCta.secondaryCta}
                </Link>
              </div>
            </div>

            <ul className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-5 sm:p-6">
              {LANDING_CONTENT.ownerCta.flow.map((item) => (
                <li
                  key={item.title}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#101D35]/70 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full bg-[#00C2B8]"
                      aria-hidden="true"
                    />
                    <span className="text-[15px] font-semibold text-[#F8FAFC]">{item.title}</span>
                  </div>
                  {item.tag && (
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold',
                        item.tag === 'Live'
                          ? 'bg-[#00C2B8] text-[#101D35]'
                          : 'bg-white/15 text-[#F8FAFC]',
                      )}
                    >
                      {item.tag}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
