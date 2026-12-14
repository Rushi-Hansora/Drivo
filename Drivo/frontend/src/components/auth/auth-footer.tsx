import Link from 'next/link';

export function AuthFooter() {
  return (
    <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3 text-xs text-[#64748B]">
      <span>&copy; {new Date().getFullYear()} Drivo Rentals</span>
      <div className="flex items-center gap-4">
        <Link
          href="/terms"
          className="font-medium text-[#007A74] transition-colors hover:text-[#101D35] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
        >
          Terms
        </Link>
        <Link
          href="/privacy"
          className="font-medium text-[#007A74] transition-colors hover:text-[#101D35] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
        >
          Privacy
        </Link>
      </div>
    </footer>
  );
}
