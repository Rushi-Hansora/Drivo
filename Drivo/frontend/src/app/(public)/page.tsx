import { Hero } from '@/components/landing/Hero';
import { HowItWorks } from '@/components/landing/HowItWorks';
import { LandingFooter } from '@/components/landing/LandingFooter';
import { LiveStats } from '@/components/landing/LiveStats';
import { OwnerCta } from '@/components/landing/OwnerCta';
import { PopularCars } from '@/components/landing/PopularCars';
import { TaglineReveal } from '@/components/landing/TaglineReveal';
import { WhyDrivo } from '@/components/landing/WhyDrivo';
import { RevealRoot } from '@/components/motion/RevealRoot';
import { getPublicStatsServer } from '@/lib/api/public';
import { getPublicVehiclesServer } from '@/lib/api/public-vehicles';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [initialStats, liveFleet] = await Promise.all([
    getPublicStatsServer(),
    getPublicVehiclesServer({ limit: 8, sort: 'newest' }),
  ]);

  return (
    <div className="drivo-landing flex min-h-[calc(100vh-4.25rem)] flex-col bg-[#F8FAFC] text-[#101D35]">
      <RevealRoot />
      <main id="main-content" className="flex-1">
        <Hero />
        <LiveStats initialData={initialStats} />
        <TaglineReveal />
        <PopularCars liveVehicles={liveFleet?.items} />
        <WhyDrivo />
        <HowItWorks />
        <OwnerCta />
      </main>
      <LandingFooter />
    </div>
  );
}
