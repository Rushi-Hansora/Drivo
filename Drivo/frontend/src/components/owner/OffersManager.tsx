'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Tag, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { MoneyInput, formatRupeesFromPaise } from '@/components/ui/money-input';
import {
  createVehicleDiscountRequest,
  deleteVehicleDiscountRequest,
  fetchVehiclePricePreviewRequest,
  mapListingApiError,
  updateVehicleDiscountRequest,
} from '@/lib/api/listings';
import { cn } from '@/lib/utils';
import type { DiscountType, OwnerVehicleDto, VehicleDiscountDto } from '@/types/listings';

interface OffersManagerProps {
  vehicle: OwnerVehicleDto;
  onRefreshVehicle: () => Promise<void>;
}

export function OffersManager({ vehicle, onRefreshVehicle }: OffersManagerProps) {
  const queryClient = useQueryClient();
  const [showOffers, setShowOffers] = useState(vehicle.discounts.length > 0);
  const [editingRule, setEditingRule] = useState<VehicleDiscountDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VehicleDiscountDto | null>(null);

  const [label, setLabel] = useState('');
  const [type, setType] = useState<DiscountType>('PERCENT');
  const [percentVal, setPercentVal] = useState('10');
  const [flatPaiseVal, setFlatPaiseVal] = useState<number | null>(30_000);
  const [minRentalDays, setMinRentalDays] = useState('3');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const hasValidRate = Boolean(vehicle.dailyRatePaise && vehicle.dailyRatePaise > 0);

  const previewQuery = useQuery({
    queryKey: ['owner', 'vehicles', vehicle.id, 'price-preview', vehicle.dailyRatePaise, vehicle.discounts.length, vehicle.version],
    enabled: hasValidRate,
    queryFn: () => fetchVehiclePricePreviewRequest(vehicle.id, 3),
  });

  const syncAll = async () => {
    await onRefreshVehicle();
    await queryClient.invalidateQueries({
      queryKey: ['owner', 'vehicles', vehicle.id, 'price-preview'],
    });
  };

  const resetForm = () => {
    setEditingRule(null);
    setLabel('');
    setType('PERCENT');
    setPercentVal('10');
    setFlatPaiseVal(30_000);
    setMinRentalDays('3');
    setStartsAt('');
    setEndsAt('');
    setFormError(null);
  };

  const populateForEdit = (rule: VehicleDiscountDto) => {
    setShowOffers(true);
    setEditingRule(rule);
    setLabel(rule.label);
    setType(rule.type);
    if (rule.type === 'PERCENT') {
      setPercentVal(String(rule.value));
    } else {
      setFlatPaiseVal(rule.value);
    }
    setMinRentalDays(String(rule.minRentalDays));
    setStartsAt(rule.startsAt ? rule.startsAt.slice(0, 10) : '');
    setEndsAt(rule.endsAt ? rule.endsAt.slice(0, 10) : '');
    setFormError(null);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const parsedMinDays = Math.max(1, Number.parseInt(minRentalDays || '1', 10));
      const numericValue =
        type === 'PERCENT' ? Number.parseInt(percentVal || '0', 10) : (flatPaiseVal ?? 0);

      const payload = {
        label: label.trim(),
        type,
        value: numericValue,
        minRentalDays: parsedMinDays,
        startsAt: startsAt ? new Date(`${startsAt}T00:00:00.000Z`).toISOString() : null,
        endsAt: endsAt ? new Date(`${endsAt}T23:59:59.999Z`).toISOString() : null,
        isActive: editingRule ? editingRule.isActive : true,
      };

      if (editingRule) {
        return updateVehicleDiscountRequest(vehicle.id, editingRule.id, payload);
      }
      return createVehicleDiscountRequest(vehicle.id, payload);
    },
    onSuccess: async () => {
      toast.success(editingRule ? 'Offer updated.' : 'Offer added.');
      resetForm();
      await syncAll();
    },
    onError: (err) => {
      setFormError(mapListingApiError(err));
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: (rule: VehicleDiscountDto) =>
      updateVehicleDiscountRequest(vehicle.id, rule.id, { isActive: !rule.isActive }),
    onSuccess: async () => {
      await syncAll();
    },
    onError: (err) => toast.error(mapListingApiError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (discountId: string) => deleteVehicleDiscountRequest(vehicle.id, discountId),
    onSuccess: async () => {
      toast.success('Offer deleted.');
      setDeleteTarget(null);
      await syncAll();
    },
    onError: (err) => toast.error(mapListingApiError(err)),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (label.trim().length < 2) {
      setFormError('Give your offer a clear label (for example, "3+ days 10% off").');
      return;
    }
    saveMutation.mutate();
  }

  const preview3 = previewQuery.data?.breakdown;

  return (
    <div className="space-y-5">
      {/* Live Server Price Preview */}
      {hasValidRate ? (
        <Card className="rounded-xl border-[#00C2B8]/40 bg-[#E6FAF9]/45 shadow-none">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-bold text-[#101D35]">
              <Tag className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
              Customer price preview
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {preview3 ? (
              <>
                <p className="font-semibold text-[#101D35]">
                  {preview3.appliedDiscount
                    ? `Customers will see ${formatRupeesFromPaise(preview3.dailyRatePaise)} per day, now ${formatRupeesFromPaise(preview3.effectiveDailyRatePaise)} per day (${preview3.appliedDiscount.label}).`
                    : `Customers will see ${formatRupeesFromPaise(preview3.dailyRatePaise)} per day (no active 3-day offer applied).`}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {([1, 3, 7] as const).map((days) => {
                    const p = previewQuery.data!.presets[days];
                    return (
                      <div key={days} className="rounded-lg border border-[#E2E8F0] bg-white p-2.5">
                        <p className="text-xs text-[#64748B]">
                          {days} {days === 1 ? 'day' : 'days'}
                        </p>
                        <p className="font-heading text-base font-extrabold text-[#101D35]">
                          {formatRupeesFromPaise(p.rentalTotalPaise)}
                        </p>
                        {p.discountPaise > 0 && (
                          <p className="text-[11px] font-semibold text-[#15803D]">
                            Saves {formatRupeesFromPaise(p.discountPaise)}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="text-xs text-[#64748B]">Calculating rental breakdown...</p>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-[#92400E]">
          Set a daily rental rate in Step 3 before creating flat rupee discounts or previewing
          totals.
        </div>
      )}

      {/* Toggle */}
      <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div>
          <p className="text-sm font-bold text-[#101D35]">Offer a multi-day discount</p>
          <p className="text-xs text-[#64748B]">
            Optional. Customers receive the single best matching discount (no stacking).
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={showOffers}
          onClick={() => setShowOffers((prev) => !prev)}
          className={cn(
            'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]',
            showOffers ? 'bg-[#00C2B8]' : 'bg-[#CBD5E1]',
          )}
        >
          <span
            className={cn(
              'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
              showOffers ? 'translate-x-5' : 'translate-x-0.5',
            )}
          />
        </button>
      </div>

      {showOffers && (
        <div className="space-y-4">
          {vehicle.discounts.length > 0 && (
            <div className="space-y-2">
              {vehicle.discounts.map((rule) => (
                <div
                  key={rule.id}
                  className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#101D35]">{rule.label}</span>
                      <span
                        className={cn(
                          'rounded px-2 py-0.5 text-[11px] font-semibold',
                          rule.isActive
                            ? 'bg-[#E6FAF9] text-[#007A74]'
                            : 'bg-[#F1F5F9] text-[#64748B]',
                        )}
                      >
                        {rule.isActive ? 'Active' : 'Off'}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B]">
                      {rule.type === 'PERCENT'
                        ? `${rule.value}% off total`
                        : `${formatRupeesFromPaise(rule.value)}/day off`}{' '}
                      · Min {rule.minRentalDays} {rule.minRentalDays === 1 ? 'day' : 'days'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={toggleActiveMutation.isPending}
                      onClick={() => toggleActiveMutation.mutate(rule)}
                      className="min-h-[44px] border-[#CBD5E1] text-[#101D35]"
                    >
                      {rule.isActive ? 'Turn off' : 'Turn on'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => populateForEdit(rule)}
                      className="min-h-[44px] border-[#CBD5E1] text-[#101D35]"
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setDeleteTarget(rule)}
                      className="min-h-[44px] border-[#CBD5E1] text-[#DC2626] hover:bg-red-50"
                      aria-label={`Delete ${rule.label}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Add / Edit Offer Form */}
          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-sm font-bold text-[#101D35]">
                {editingRule ? `Edit "${editingRule.label}"` : 'Add a new offer'}
              </h3>
              {editingRule && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-[#007A74] hover:underline"
                >
                  Cancel edit
                </button>
              )}
            </div>

            {formError && (
              <p
                role="alert"
                className="rounded-lg border border-[#DC2626]/30 bg-red-50 p-3 text-xs font-medium text-[#DC2626]"
              >
                {formError}
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="offer-label" label="Offer label" required>
                <Input
                  id="offer-label"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Weekend 10% off"
                  className="min-h-[44px] border-[#CBD5E1]"
                />
              </FormField>

              <FormField id="offer-min-days" label="Minimum rental days" required>
                <Input
                  id="offer-min-days"
                  type="number"
                  min={1}
                  max={365}
                  value={minRentalDays}
                  onChange={(e) => setMinRentalDays(e.target.value)}
                  className="min-h-[44px] border-[#CBD5E1]"
                />
              </FormField>

              <FormField id="offer-type" label="Discount type" required>
                <div className="grid grid-cols-2 gap-2">
                  {(['PERCENT', 'FLAT'] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setType(option)}
                      className={cn(
                        'min-h-[44px] rounded-lg border text-sm font-semibold transition-colors',
                        type === option
                          ? 'border-[#101D35] bg-[#101D35] text-white'
                          : 'border-[#CBD5E1] bg-white text-[#101D35]',
                      )}
                    >
                      {option === 'PERCENT' ? 'Percent (%)' : 'Flat (₹/day)'}
                    </button>
                  ))}
                </div>
              </FormField>

              {type === 'PERCENT' ? (
                <FormField id="offer-percent" label="Percentage off (1 to 50)" required>
                  <Input
                    id="offer-percent"
                    type="number"
                    min={1}
                    max={50}
                    value={percentVal}
                    onChange={(e) => setPercentVal(e.target.value)}
                    className="min-h-[44px] border-[#CBD5E1]"
                  />
                </FormField>
              ) : (
                <FormField
                  id="offer-flat"
                  label="Rupees off per day (max 50% of daily rate)"
                  required
                >
                  <MoneyInput
                    id="offer-flat"
                    valuePaise={flatPaiseVal}
                    onChangePaise={setFlatPaiseVal}
                    placeholder="300"
                  />
                </FormField>
              )}

              <FormField id="offer-starts" label="Start date (optional)">
                <Input
                  id="offer-starts"
                  type="date"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  className="min-h-[44px] border-[#CBD5E1]"
                />
              </FormField>

              <FormField id="offer-ends" label="End date (optional)">
                <Input
                  id="offer-ends"
                  type="date"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                  className="min-h-[44px] border-[#CBD5E1]"
                />
              </FormField>
            </div>

            <Button
              type="submit"
              variant="brand"
              disabled={saveMutation.isPending}
              className="min-h-[44px] gap-1.5 font-bold text-[#101D35]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {saveMutation.isPending
                ? 'Saving offer...'
                : editingRule
                  ? 'Save offer'
                  : 'Add offer'}
            </Button>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete offer?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.label}"? Customers booking after removal will no longer see this discount.`
            : ''
        }
        confirmLabel="Delete offer"
        destructive
        busy={deleteMutation.isPending}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteMutation.mutateAsync(deleteTarget.id);
          }
        }}
      />
    </div>
  );
}
