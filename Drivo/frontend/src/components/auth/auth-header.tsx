import Image from 'next/image';
import Link from 'next/link';

interface AuthHeaderProps {
  title: string;
  subtitle: string;
}

export function AuthHeader({ title, subtitle }: AuthHeaderProps) {
  return (
    <div className="space-y-4">
      <Link
        href="/"
        className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
      >
        <Image
          src="/drivo-logo.jpg"
          alt="Drivo"
          width={38}
          height={38}
          priority
          className="h-9 w-9 rounded-lg border border-[#E2E8F0] object-cover"
        />
        <div className="flex flex-col leading-none">
          <span className="font-heading text-lg font-extrabold tracking-tight text-[#101D35]">
            Drivo
          </span>
          <span className="text-[11px] font-semibold text-[#007A74]">
            Your Journey, Your Ride.
          </span>
        </div>
      </Link>

      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-bold tracking-tight text-[#101D35] sm:text-[1.7rem]">
          {title}
        </h1>
        <p className="text-sm text-[#64748B]">{subtitle}</p>
      </div>
    </div>
  );
}
