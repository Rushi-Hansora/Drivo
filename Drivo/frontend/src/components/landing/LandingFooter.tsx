import Link from 'next/link';
import { DrivoMark } from '@/components/brand/DrivoMark';
import { BRAND } from '@/lib/brand';
import { LANDING_CONTENT } from '@/lib/content';

export function LandingFooter() {
  return (
    <footer className="bg-[#0A1224] text-[#CBD5E1]">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
        <div className="grid gap-10 sm:grid-cols-2 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#00C2B8] focus-visible:ring-offset-[3px] focus-visible:ring-offset-[#0A1224]"
            >
              <DrivoMark className="h-8 w-8" title="Drivo" />
              <span className="text-xl font-extrabold tracking-tight text-[#F8FAFC]">
                {BRAND.name}
              </span>
            </Link>
            <p className="mt-3 text-[15px] font-semibold text-[#00C2B8]">{BRAND.tagline}</p>
            <p className="mt-3 max-w-[38ch] text-[14px] leading-[1.6] text-[#94A3B8]">
              {LANDING_CONTENT.footer.description}
            </p>
          </div>

          {LANDING_CONTENT.footer.columns.map((column) => (
            <div key={column.heading}>
              <h2 className="text-sm font-bold text-[#F8FAFC]">{column.heading}</h2>
              <ul className="mt-4 space-y-3 text-[14px]">
                {column.links.map((link) => (
                  <li key={link.href + link.label}>
                    <Link
                      href={link.href}
                      className="text-[#CBD5E1] transition-colors hover:text-[#00C2B8] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#00C2B8] focus-visible:ring-offset-[3px] focus-visible:ring-offset-[#0A1224]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 border-t border-white/10 pt-6 text-[14px] text-[#94A3B8]">
          © 2026 {BRAND.name}. Self-drive car rentals from admin-verified owners.
        </div>
      </div>
    </footer>
  );
}
