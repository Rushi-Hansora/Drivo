import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { DRIVO_MARK_PATH } from '@/components/brand/DrivoMark';
import { LANDING_CONTENT } from '@/lib/content';
import { cn } from '@/lib/utils';

export function OwnerCta() {
  return (
    <section
      id="owners"
      data-reveal
      aria-labelledby="owner-cta-heading"
      className="bg-white py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="drivo-cta-panel relative overflow-hidden rounded-[32px] bg-[#101D35] p-8 text-[#F8FAFC] sm:p-12 lg:p-14">
          {/* Subtle architectural D watermark SVG */}
          <svg
            viewBox="0 0 362.25 342.25"
            className="pointer-events-none absolute -right-12 -top-12 h-72 w-72 opacity-[0.07]"
            aria-hidden="true"
          >
            <path fill="#00C2B8" d={DRIVO_MARK_PATH} />
          </svg>

          <div className="drivo-cta-inner relative z-10 grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            <div>
              <h2
                id="owner-cta-heading"
                className="font-extrabold tracking-tight text-[#F8FAFC]"
                style={{
                  fontSize: 'clamp(1.9rem, 3.8vw, 2.85rem)',
                  lineHeight: 1.08,
                  textWrap: 'balance',
                }}
              >
                {LANDING_CONTENT.ownerCta.title}
              </h2>
              <p className="mt-4 max-w-[54ch] text-[17px] leading-[1.6] text-[#CBD5E1]">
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

            <ol className="relative space-y-3 rounded-[24px] border border-white/12 bg-white/[0.06] p-5 sm:p-6">
              {LANDING_CONTENT.ownerCta.flow.map((item, idx) => (
                <li
                  key={item.step}
                  className="relative flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-[#101D35]/75 px-4 py-3.5"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        'drivo-tabular mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold',
                        item.isFinal
                          ? 'bg-[#00C2B8] text-[#101D35]'
                          : 'border border-white/25 bg-white/10 text-[#F8FAFC]',
                      )}
                    >
                      {item.step}
                    </span>
                    <div>
                      <p className="text-[15px] font-bold text-[#F8FAFC]">{item.title}</p>
                      <p className="mt-0.5 text-[13px] text-[#94A3B8]">{item.detail}</p>
                    </div>
                  </div>
                  {item.tag && (
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold',
                        item.isFinal
                          ? 'bg-[#00C2B8] text-[#101D35]'
                          : 'bg-white/15 text-[#F8FAFC]',
                      )}
                      data-last-step={idx === LANDING_CONTENT.ownerCta.flow.length - 1 ? 'true' : undefined}
                    >
                      {item.tag}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
