import {
  Archive,
  Ban,
  CheckCircle2,
  Clock,
  FileEdit,
  PauseCircle,
  XCircle,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { cn } from '@/lib/utils';

type StatusStyle = {
  label: string;
  classes: string;
  Icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
};

const STATUS_MAP: Record<string, StatusStyle> = {
  LIVE: {
    label: 'Live',
    classes: 'border-[#15803D]/30 bg-emerald-50 text-[#15803D]',
    Icon: CheckCircle2,
  },
  APPROVED: {
    label: 'Approved',
    classes: 'border-[#00C2B8]/40 bg-[#E6FAF9] text-[#007A74]',
    Icon: CheckCircle2,
  },
  DRAFT: {
    label: 'Draft',
    classes: 'border-[#CBD5E1] bg-[#F1F5F9] text-[#475569]',
    Icon: FileEdit,
  },
  PENDING_REVIEW: {
    label: 'In review',
    classes: 'border-amber-300 bg-amber-50 text-[#92400E]',
    Icon: Clock,
  },
  PENDING: {
    label: 'Pending review',
    classes: 'border-amber-300 bg-amber-50 text-[#92400E]',
    Icon: Clock,
  },
  CHANGES_REQUESTED: {
    label: 'Changes needed',
    classes: 'border-amber-300 bg-amber-50 text-[#92400E]',
    Icon: FileEdit,
  },
  PAUSED: {
    label: 'Paused',
    classes: 'border-[#CBD5E1] bg-[#F8FAFC] text-[#101D35]',
    Icon: PauseCircle,
  },
  REJECTED: {
    label: 'Rejected',
    classes: 'border-[#DC2626]/30 bg-red-50 text-[#B91C1C]',
    Icon: XCircle,
  },
  SUSPENDED: {
    label: 'Suspended',
    classes: 'border-[#DC2626]/35 bg-red-50 text-[#991B1B]',
    Icon: Ban,
  },
  ARCHIVED: {
    label: 'Archived',
    classes: 'border-[#E2E8F0] bg-[#F1F5F9] text-[#64748B]',
    Icon: Archive,
  },
  // Added 2026-12-30 (Ticket KYC-05)
  NOT_SUBMITTED: {
    label: 'Not started',
    classes: 'border-[#CBD5E1] bg-[#F1F5F9] text-[#475569]',
    Icon: FileEdit,
  },
  PENDING_CHECK: {
    label: 'Handover check due',
    classes: 'border-amber-300 bg-amber-50 text-[#92400E]',
    Icon: Clock,
  },
  VERIFIED: {
    label: 'Verified',
    classes: 'border-[#00C2B8]/40 bg-[#E6FAF9] text-[#007A74]',
    Icon: CheckCircle2,
  },
  FLAGGED: {
    label: 'Flagged',
    classes: 'border-[#DC2626]/35 bg-red-50 text-[#B91C1C]',
    Icon: XCircle,
  },
  NOT_REQUIRED: {
    label: 'Not required',
    classes: 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]',
    Icon: CheckCircle2,
  },
};

export function StatusChip({ status, className }: { status: string; className?: string }) {
  const entry = STATUS_MAP[status] ?? {
    label: status.replaceAll('_', ' '),
    classes: 'border-[#E2E8F0] bg-[#F8FAFC] text-[#101D35]',
    Icon: Clock,
  };
  const { Icon } = entry;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold leading-none whitespace-nowrap',
        entry.classes,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
      <span>{entry.label}</span>
    </span>
  );
}
