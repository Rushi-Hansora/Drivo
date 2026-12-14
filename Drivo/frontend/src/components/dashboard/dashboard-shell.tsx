'use client';

import type { LucideIcon } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import {
  FadeSlideIn,
  StaggerContainer,
  StaggerItem,
} from '@/components/motion/motion-primitives';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface DashboardMetric {
  label: string;
  value: string;
  helper: string;
  Icon: LucideIcon;
  accent?: 'teal' | 'navy' | 'amber' | 'green';
}

interface DashboardHeroProps {
  roleLabel: string;
  title: string;
  subtitle: string;
  badges?: ReactNode;
  actions?: ReactNode;
}

export function DashboardHero({
  roleLabel,
  title,
  subtitle,
  badges,
  actions,
}: DashboardHeroProps) {
  return (
    <FadeSlideIn>
      <section className="relative overflow-hidden rounded-2xl bg-[#101D35] p-5 text-[#F8FAFC] shadow-lg sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(0,194,184,0.28)_0%,rgba(0,194,184,0)_72%)] blur-xl"
        />

        <div className="relative z-10 flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00C2B8]/35 bg-white/10 px-3 py-1 text-xs font-semibold text-[#00C2B8]">
                <Image
                  src="/drivo-icon.svg"
                  alt="Drivo"
                  width={14}
                  height={13}
                  className="h-3.5 w-auto"
                />
                <span>{roleLabel}</span>
              </span>
              {badges}
            </div>

            <h1 className="font-heading text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
              {title}
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-[#F8FAFC]/80 sm:text-sm">
              {subtitle}
            </p>
          </div>

          {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
        </div>
      </section>
    </FadeSlideIn>
  );
}

const ACCENT_ICON_CLASSES: Record<NonNullable<DashboardMetric['accent']>, string> = {
  teal: 'bg-[#E6FAF9] text-[#007A74]',
  navy: 'bg-[#101D35]/10 text-[#101D35]',
  amber: 'bg-amber-100 text-amber-800',
  green: 'bg-emerald-100 text-[#15803D]',
};

export function DashboardMetricGrid({ metrics }: { metrics: DashboardMetric[] }) {
  return (
    <StaggerContainer className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map((metric) => {
        const Icon = metric.Icon;
        const accentClass = ACCENT_ICON_CLASSES[metric.accent ?? 'teal'];
        return (
          <StaggerItem key={metric.label}>
            <Card className="h-full border-[#E2E8F0] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
              <CardContent className="flex items-start justify-between gap-3 p-5">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#64748B]">{metric.label}</p>
                  <p className="font-heading text-2xl font-bold text-[#101D35]">{metric.value}</p>
                  <p className="text-xs text-[#64748B]">{metric.helper}</p>
                </div>
                <div
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                    accentClass,
                  )}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>
          </StaggerItem>
        );
      })}
    </StaggerContainer>
  );
}

export function SampleDataNotice({ moduleLabel }: { moduleLabel: string }) {
  return (
    <Badge
      variant="outline"
      className="border-[#00C2B8]/35 bg-[#E6FAF9]/70 text-[11px] font-medium text-[#007A74]"
    >
      Sample preview • Live {moduleLabel} API connects next
    </Badge>
  );
}
