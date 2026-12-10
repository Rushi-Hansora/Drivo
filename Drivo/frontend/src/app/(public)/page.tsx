import { Car, CheckCircle2, Layers, ShieldCheck } from 'lucide-react';
import { HealthStatusCard } from '@/components/health-status-card';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const milestones = [
  {
    icon: Layers,
    title: 'Modular Backend & Prisma',
    description: 'Express + TypeScript + Zod validation + Pino structured logging.',
  },
  {
    icon: ShieldCheck,
    title: 'PostgreSQL 16 Schema',
    description: '15 relational models configured for branches, fleet, bookings, and inspections.',
  },
  {
    icon: CheckCircle2,
    title: 'Week 1 Foundation Ready',
    description: 'Environment initialized. Auth and booking modules begin in Weeks 2–6.',
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center gap-8 px-6 py-12">
      <section className="space-y-4">
        <Badge variant="secondary" className="gap-1.5">
          <Car className="h-3.5 w-3.5" />
          Drivo Platform • Week 1 Environment
        </Badge>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Drivo Car Rental Management System
        </h1>
        <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">
          Multi-branch fleet operations, concurrency-safe bookings, digital pickup &amp; return
          inspections, and real-time analytics.
        </p>
      </section>

      <HealthStatusCard />

      <section className="grid gap-4 sm:grid-cols-3">
        {milestones.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Icon className="h-4 w-4 text-primary" />
                  {item.title}
                </CardTitle>
                <CardDescription>{item.description}</CardDescription>
              </CardHeader>
              <CardContent />
            </Card>
          );
        })}
      </section>
    </main>
  );
}
