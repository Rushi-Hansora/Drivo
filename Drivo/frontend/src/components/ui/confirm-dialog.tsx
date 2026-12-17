'use client';

import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  busy = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} labelledBy="confirm-dialog-title">
      <div className="space-y-4">
        <div className="space-y-1.5">
          <h2 id="confirm-dialog-title" className="font-heading text-lg font-bold text-[#101D35]">
            {title}
          </h2>
          <p className="text-sm text-[#64748B]">{description}</p>
        </div>

        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => onOpenChange(false)}
            className="min-h-[44px] border-[#CBD5E1] text-[#101D35]"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={destructive ? 'default' : 'brand'}
            disabled={busy}
            onClick={() => void onConfirm()}
            className={
              destructive
                ? 'min-h-[44px] bg-[#DC2626] font-semibold text-white hover:bg-[#B91C1C]'
                : 'min-h-[44px] font-bold text-[#101D35]'
            }
          >
            {busy ? 'Working...' : confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
