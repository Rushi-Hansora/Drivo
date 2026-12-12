import { ArrowRight, CheckCircle2, Layers, ShieldCheck } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { HealthStatusCard } from '@/components/health-status-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const milestones = [
  {
    icon: Layers,
    title: 'Modular Backend & Prisma',
    description: 'Express + TypeScript + Zod validation + Pino structured logging.',
  },
  {
    icon: ShieldCheck,
    title: 'JWT & Session Security',
    description: 'In-memory access tokens, HttpOnly Strict refresh rotation, and RBAC.',
  },
  {
    icon: CheckCircle2,
    title: 'PostgreSQL 16 + Mailpit',
    description: 'Transactional session tracking, email verification, and observability.',
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-5xl flex-col justify-center gap-8 px-6 py-12">
      <section className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-4">
          <Badge className="gap-1.5 border-[#00C2B8]/30 bg-[#00C2B8]/15 text-[#101D35]">
            Drivo Platform • Your Journey, Your Ride.
          </Badge>
          <h1 className="text-4xl font-bold tracking-tight text-[#101D35] sm:text-5xl">
            Drivo Car Rental Management System
          </h1>
          <p className="max-w-2xl text-base text-[#64748B] sm:text-lg">
            Multi-branch fleet operations, concurrency-safe bookings, digital pickup &amp; return
            inspections, and role-based access control.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/login">
              <Button variant="brand" className="gap-1.5">
                Sign in
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/register">
              <Button variant="outline">Create customer account</Button>
            </Link>
          </div>
        </div>

        <div className="shrink-0 self-start sm:self-center">
          <Image
            src="/drivo-logo.jpg"
            alt="Drivo — Your Journey, Your Ride."
            width={160}
            height={160}
            priority
            className="h-36 w-36 rounded-2xl border border-border object-cover shadow-xs sm:h-40 sm:w-40"
          />
        </div>
      </section>

      <HealthStatusCard />

      <section className="grid gap-4 sm:grid-cols-3">
        {milestones.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base text-[#101D35]">
                  <Icon className="h-4 w-4 text-[#00C2B8]" />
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
