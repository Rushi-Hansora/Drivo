'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MapPin,
  Plus,
  RefreshCw,
  Save,
  Send,
} from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { CarImage } from '@/components/media/CarImage';
import { OffersManager } from '@/components/owner/OffersManager';
import { PhotoUploader } from '@/components/owner/PhotoUploader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { MoneyInput, formatRupeesFromPaise } from '@/components/ui/money-input';
import { PageHeader } from '@/components/ui/page-header';
import { StatusChip } from '@/components/ui/status-chip';
import { Stepper, type StepItem } from '@/components/ui/stepper';
import { ApiClientError } from '@/lib/api/client';
import {
  createOwnerBranchRequest,
  extractMissingChecklist,
  fetchListingsMetaRequest,
  fetchOwnerBranchesRequest,
  fetchOwnerVehicleByIdRequest,
  mapListingApiError,
  submitOwnerVehicleRequest,
  updateOwnerVehicleRequest,
} from '@/lib/api/listings';
import { cn } from '@/lib/utils';
import type {
  BodyCategory,
  FuelType,
  ListingsMetaDto,
  MissingChecklistItem,
  OwnerBranchDto,
  OwnerVehicleDto,
  TransmissionType,
} from '@/types/listings';

const STANDARD_PLATE = /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$/;
const BH_PLATE = /^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$/;

function normalizePlate(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function isValidPlate(raw: string): boolean {
  const plate = normalizePlate(raw);
  return STANDARD_PLATE.test(plate) || BH_PLATE.test(plate);
}

const wizardFormSchema = z
  .object({
    make: z.string().trim().max(60),
    model: z.string().trim().max(60),
    variant: z.string().trim().max(80),
    year: z.string().trim(),
    registrationNumber: z.string().trim().max(20),
    color: z.string().trim().max(40),
    bodyCategory: z.string(),
    transmission: z.string(),
    fuelType: z.string(),
    seats: z.string().trim(),
    luggageBags: z.string().trim(),
    efficiencyValue: z.string().trim(),
    batteryKwh: z.string().trim(),
    odometerKm: z.string().trim(),
    features: z.array(z.string()),
    description: z.string().max(1000),
    dailyRatePaise: z.number().int().nullable(),
    securityDepositPaise: z.number().int().nullable(),
    kmLimitPerDay: z.string().trim(),
    extraKmRatePaise: z.number().int().nullable(),
    minRentalDays: z.string().trim(),
    maxRentalDays: z.string().trim(),
    branchId: z.string(),
    insuranceValidUntil: z.string(),
    pucValidUntil: z.string(),
  })
  .superRefine((val, ctx) => {
    if (val.registrationNumber && !isValidPlate(val.registrationNumber)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['registrationNumber'],
        message: 'Enter a valid Indian registration number (e.g. GJ05AB1234 or 22BH1234AA)',
      });
    }
    if (val.year) {
      const y = Number.parseInt(val.year, 10);
      const maxYear = new Date().getFullYear() + 1;
      if (!Number.isInteger(y) || y < 1990 || y > maxYear) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['year'],
          message: `Year must be between 1990 and ${maxYear}`,
        });
      }
    }
    if (val.seats) {
      const s = Number.parseInt(val.seats, 10);
      if (!Number.isInteger(s) || s < 2 || s > 12) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['seats'],
          message: 'Seats must be between 2 and 12',
        });
      }
    }
    if (val.dailyRatePaise !== null && (val.dailyRatePaise < 30_000 || val.dailyRatePaise > 5_000_000)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dailyRatePaise'],
        message: 'Daily rate must be between ₹300 and ₹50,000',
      });
    }
    if (
      val.securityDepositPaise !== null &&
      (val.securityDepositPaise < 0 || val.securityDepositPaise > 10_000_000)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['securityDepositPaise'],
        message: 'Deposit must be between ₹0 and ₹1,00,000',
      });
    }
    if (val.extraKmRatePaise !== null && val.extraKmRatePaise > 10_000) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['extraKmRatePaise'],
        message: 'Extra km rate cannot exceed ₹100/km',
      });
    }
    const minD = val.minRentalDays ? Number.parseInt(val.minRentalDays, 10) : 1;
    const maxD = val.maxRentalDays ? Number.parseInt(val.maxRentalDays, 10) : null;
    if (maxD !== null && maxD < minD) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxRentalDays'],
        message: 'Maximum rental days cannot be less than minimum rental days',
      });
    }
  });

type WizardFormValues = z.infer<typeof wizardFormSchema>;

function toDateInput(iso: string | null): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

function vehicleToFormValues(car: OwnerVehicleDto): WizardFormValues {
  return {
    make: car.make ?? '',
    model: car.model ?? '',
    variant: car.variant ?? '',
    year: car.year ? String(car.year) : '',
    registrationNumber: car.registrationNumber ?? '',
    color: car.color ?? '',
    bodyCategory: car.bodyCategory ?? '',
    transmission: car.transmission ?? '',
    fuelType: car.fuelType ?? '',
    seats: car.seats ? String(car.seats) : '',
    luggageBags: car.luggageBags !== null ? String(car.luggageBags) : '',
    efficiencyValue: car.efficiencyValue !== null ? String(car.efficiencyValue) : '',
    batteryKwh: car.batteryKwh !== null ? String(car.batteryKwh) : '',
    odometerKm: car.odometerKm !== null ? String(car.odometerKm) : '',
    features: car.features ?? [],
    description: car.description ?? '',
    dailyRatePaise: car.dailyRatePaise,
    securityDepositPaise: car.securityDepositPaise,
    kmLimitPerDay: car.kmLimitPerDay !== null ? String(car.kmLimitPerDay) : '',
    extraKmRatePaise: car.extraKmRatePaise,
    minRentalDays: String(car.minRentalDays ?? 1),
    maxRentalDays: car.maxRentalDays !== null ? String(car.maxRentalDays) : '',
    branchId: car.branchId ?? '',
    insuranceValidUntil: toDateInput(car.insuranceValidUntil),
    pucValidUntil: toDateInput(car.pucValidUntil),
  };
}

function inferInitialStep(car: OwnerVehicleDto): number {
  const detailsDone = Boolean(
    car.make &&
      car.model &&
      car.year &&
      car.registrationNumber &&
      car.color &&
      car.bodyCategory &&
      car.transmission &&
      car.fuelType &&
      car.seats !== null &&
      car.luggageBags !== null &&
      car.efficiencyValue !== null &&
      car.odometerKm !== null,
  );
  if (!detailsDone) return 1;
  if (car.photos.length < 4) return 2;
  if (!car.dailyRatePaise) return 3;
  if (!car.branchId || !car.insuranceValidUntil) return 5;
  return 6;
}

function fieldToStep(field: string): number {
  if (field.startsWith('photos.')) return 2;
  if (
    [
      'dailyRatePaise',
      'securityDepositPaise',
      'kmLimitPerDay',
      'extraKmRatePaise',
      'minRentalDays',
      'maxRentalDays',
    ].includes(field)
  ) {
    return 3;
  }
  if (['branchId', 'insuranceValidUntil', 'pucValidUntil'].includes(field)) {
    return 5;
  }
  return 1;
}

const FEATURE_LABELS: Record<string, string> = {
  AC: 'Air conditioning',
  BLUETOOTH: 'Bluetooth',
  USB_CHARGER: 'USB charger',
  SUNROOF: 'Sunroof',
  REVERSE_CAMERA: 'Reverse camera',
  CHILD_SEAT: 'Child seat',
  GPS: 'GPS navigation',
  AIRBAGS: 'Dual+ airbags',
  ABS: 'ABS brakes',
};

export function VehicleListingWizard({ vehicleId }: { vehicleId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const metaQuery = useQuery<ListingsMetaDto>({
    queryKey: ['listings', 'meta'],
    queryFn: fetchListingsMetaRequest,
  });

  const vehicleQuery = useQuery<OwnerVehicleDto>({
    queryKey: ['owner', 'vehicles', 'detail', vehicleId],
    queryFn: () => fetchOwnerVehicleByIdRequest(vehicleId),
  });

  const branchesQuery = useQuery<OwnerBranchDto[]>({
    queryKey: ['owner', 'branches'],
    queryFn: fetchOwnerBranchesRequest,
  });

  const [step, setStep] = useState<number>(1);
  const [stepInitialized, setStepInitialized] = useState(false);
  const [versionConflict, setVersionConflict] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [missingItems, setMissingItems] = useState<MissingChecklistItem[]>([]);

  // Inline new branch drawer state inside Step 5
  const [showAddBranch, setShowAddBranch] = useState(false);
  const [branchName, setBranchName] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchArea, setBranchArea] = useState('');
  const [branchCity, setBranchCity] = useState('');
  const [branchPostal, setBranchPostal] = useState('');
  const [branchError, setBranchError] = useState<string | null>(null);

  const form = useForm<WizardFormValues>({
    resolver: zodResolver(wizardFormSchema),
    defaultValues: {
      make: '',
      model: '',
      variant: '',
      year: '',
      registrationNumber: '',
      color: '',
      bodyCategory: '',
      transmission: '',
      fuelType: '',
      seats: '',
      luggageBags: '',
      efficiencyValue: '',
      batteryKwh: '',
      odometerKm: '',
      features: [],
      description: '',
      dailyRatePaise: null,
      securityDepositPaise: 0,
      kmLimitPerDay: '',
      extraKmRatePaise: null,
      minRentalDays: '1',
      maxRentalDays: '',
      branchId: '',
      insuranceValidUntil: '',
      pucValidUntil: '',
    },
  });

  const vehicle = vehicleQuery.data;
  const meta = metaQuery.data ?? null;

  useEffect(() => {
    if (!vehicle) return;
    if (!stepInitialized) {
      const requestedStep = Number.parseInt(searchParams.get('step') ?? '', 10);
      if (requestedStep >= 1 && requestedStep <= 6) {
        setStep(requestedStep);
      } else {
        setStep(inferInitialStep(vehicle));
      }
      setStepInitialized(true);
      form.reset(vehicleToFormValues(vehicle));
    }
  }, [form, searchParams, stepInitialized, vehicle]);

  // Warn before browser tab close / reload if unsaved form edits exist
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (form.formState.isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [form.formState.isDirty]);

  const watchedFuel = form.watch('fuelType') as FuelType | '';
  const watchedSeats = form.watch('seats');
  const watchedTransmission = form.watch('transmission');

  const isPublishedIdentityLocked = Boolean(vehicle?.publishedAt);
  const seatsOrTransChangedWhilePublished = Boolean(
    vehicle &&
      meta?.limits.listingReviewRequired &&
      (vehicle.listingStatus === 'LIVE' || vehicle.listingStatus === 'PAUSED') &&
      ((watchedSeats && Number.parseInt(watchedSeats, 10) !== vehicle.seats) ||
        (watchedTransmission && watchedTransmission !== vehicle.transmission)),
  );

  function buildPatchPayload(values: WizardFormValues, currentCar: OwnerVehicleDto) {
    const payload: Record<string, unknown> = {
      version: currentCar.version,
    };

    if (!isPublishedIdentityLocked) {
      if (values.make.trim()) payload.make = values.make.trim();
      if (values.model.trim()) payload.model = values.model.trim();
      if (values.year) payload.year = Number.parseInt(values.year, 10);
      if (values.registrationNumber.trim()) {
        payload.registrationNumber = normalizePlate(values.registrationNumber);
      }
      if (values.fuelType) payload.fuelType = values.fuelType;
    }

    payload.variant = values.variant.trim() ? values.variant.trim() : null;
    if (values.color.trim()) payload.color = values.color.trim();
    if (values.bodyCategory) payload.bodyCategory = values.bodyCategory as BodyCategory;
    if (values.transmission) payload.transmission = values.transmission as TransmissionType;
    if (values.seats) payload.seats = Number.parseInt(values.seats, 10);
    if (values.luggageBags !== '') payload.luggageBags = Number.parseInt(values.luggageBags, 10);
    if (values.efficiencyValue !== '') {
      const eff = Number.parseFloat(values.efficiencyValue);
      if (Number.isFinite(eff) && eff > 0) payload.efficiencyValue = eff;
    }
    if (values.fuelType === 'ELECTRIC' && values.batteryKwh !== '') {
      const kwh = Number.parseFloat(values.batteryKwh);
      if (Number.isFinite(kwh) && kwh > 0) payload.batteryKwh = kwh;
    } else if (values.fuelType && values.fuelType !== 'ELECTRIC') {
      payload.batteryKwh = null;
    }
    if (values.odometerKm !== '') payload.odometerKm = Number.parseInt(values.odometerKm, 10);
    payload.features = values.features;
    payload.description = values.description.trim() ? values.description.trim() : null;

    if (values.dailyRatePaise !== null) payload.dailyRatePaise = values.dailyRatePaise;
    if (values.securityDepositPaise !== null) {
      payload.securityDepositPaise = values.securityDepositPaise;
    }
    payload.kmLimitPerDay =
      values.kmLimitPerDay !== '' ? Number.parseInt(values.kmLimitPerDay, 10) : null;
    payload.extraKmRatePaise = values.extraKmRatePaise;
    if (values.minRentalDays) {
      payload.minRentalDays = Math.max(1, Number.parseInt(values.minRentalDays, 10));
    }
    payload.maxRentalDays =
      values.maxRentalDays !== '' ? Number.parseInt(values.maxRentalDays, 10) : null;

    payload.branchId = values.branchId || null;
    payload.insuranceValidUntil = values.insuranceValidUntil
      ? new Date(`${values.insuranceValidUntil}T23:59:59.000Z`).toISOString()
      : null;
    payload.pucValidUntil = values.pucValidUntil
      ? new Date(`${values.pucValidUntil}T23:59:59.000Z`).toISOString()
      : null;

    return payload;
  }

  const saveDraftMutation = useMutation({
    mutationFn: async (currentCar: OwnerVehicleDto) => {
      const valid = await form.trigger();
      if (!valid) {
        throw new Error('Fix the highlighted fields before saving.');
      }
      const payload = buildPatchPayload(form.getValues(), currentCar);
      return updateOwnerVehicleRequest(currentCar.id, payload);
    },
    onSuccess: (updated) => {
      setSaveError(null);
      setVersionConflict(false);
      queryClient.setQueryData(['owner', 'vehicles', 'detail', vehicleId], updated);
      form.reset(vehicleToFormValues(updated));
    },
    onError: (err) => {
      if (err instanceof ApiClientError && err.code === 'VERSION_CONFLICT') {
        setVersionConflict(true);
      }
      setSaveError(mapListingApiError(err));
    },
  });

  const createBranchMutation = useMutation({
    mutationFn: () =>
      createOwnerBranchRequest({
        name: branchName.trim(),
        address: branchAddress.trim(),
        area: branchArea.trim() || null,
        city: branchCity.trim(),
        postalCode: branchPostal.trim(),
      }),
    onSuccess: async (branch) => {
      setBranchError(null);
      setShowAddBranch(false);
      setBranchName('');
      setBranchAddress('');
      setBranchArea('');
      setBranchCity('');
      setBranchPostal('');
      await queryClient.invalidateQueries({ queryKey: ['owner', 'branches'] });
      form.setValue('branchId', branch.id, { shouldDirty: true });
      toast.success(`Pickup branch "${branch.name}" added.`);
    },
    onError: (err) => setBranchError(mapListingApiError(err)),
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!vehicle) throw new Error('Vehicle not loaded');
      let latest = vehicle;
      if (form.formState.isDirty) {
        latest = await saveDraftMutation.mutateAsync(vehicle);
      }
      return submitOwnerVehicleRequest(latest.id);
    },
    onSuccess: async (submitted) => {
      setMissingItems([]);
      setSaveError(null);
      queryClient.setQueryData(['owner', 'vehicles', 'detail', vehicleId], submitted);
      await queryClient.invalidateQueries({ queryKey: ['owner', 'vehicles'] });
      toast.success(
        submitted.listingStatus === 'LIVE'
          ? 'Your car is now live.'
          : 'Sent for review. Check your vehicle page for updates.',
      );
      router.push(`/owner/vehicles/${submitted.id}`);
    },
    onError: (err) => {
      const checklist = extractMissingChecklist(err);
      if (checklist.length > 0) {
        setMissingItems(checklist);
      }
      setSaveError(mapListingApiError(err));
    },
  });

  const computedLocalChecklist: MissingChecklistItem[] = (() => {
    const v = form.watch();
    const missing: MissingChecklistItem[] = [];
    if (!v.make.trim()) missing.push({ field: 'make', message: 'Add car make' });
    if (!v.model.trim()) missing.push({ field: 'model', message: 'Add car model' });
    if (!v.year) missing.push({ field: 'year', message: 'Add model year' });
    if (!v.registrationNumber.trim() || !isValidPlate(v.registrationNumber)) {
      missing.push({ field: 'registrationNumber', message: 'Add a valid registration number' });
    }
    if (!v.color.trim()) missing.push({ field: 'color', message: 'Add car colour' });
    if (!v.bodyCategory) missing.push({ field: 'bodyCategory', message: 'Select body category' });
    if (!v.transmission) missing.push({ field: 'transmission', message: 'Select transmission' });
    if (!v.fuelType) missing.push({ field: 'fuelType', message: 'Select fuel type' });
    if (!v.seats) missing.push({ field: 'seats', message: 'Enter seat count' });
    if (v.luggageBags === '') missing.push({ field: 'luggageBags', message: 'Enter luggage capacity' });
    if (!v.efficiencyValue) {
      missing.push({ field: 'efficiencyValue', message: 'Enter mileage or electric range' });
    }
    if (v.fuelType === 'ELECTRIC' && !v.batteryKwh) {
      missing.push({ field: 'batteryKwh', message: 'Enter battery kWh for electric vehicle' });
    }
    if (v.odometerKm === '') missing.push({ field: 'odometerKm', message: 'Enter odometer km' });

    const photoSlots = new Set(vehicle?.photos.map((p) => p.slot) ?? []);
    for (const slot of ['FRONT', 'REAR', 'SIDE', 'INTERIOR'] as const) {
      if (!photoSlots.has(slot)) {
        missing.push({ field: `photos.${slot}`, message: `Upload ${slot.toLowerCase()} photo` });
      }
    }

    if (!v.dailyRatePaise || v.dailyRatePaise < 30_000) {
      missing.push({ field: 'dailyRatePaise', message: 'Set a daily rental rate (₹300+)' });
    }
    if (!v.branchId) {
      missing.push({ field: 'branchId', message: 'Select or create a pickup branch' });
    }
    if (!v.insuranceValidUntil) {
      missing.push({ field: 'insuranceValidUntil', message: 'Set insurance expiry date' });
    } else if (new Date(`${v.insuranceValidUntil}T23:59:59.000Z`).getTime() <= Date.now()) {
      missing.push({ field: 'insuranceValidUntil', message: 'Insurance expiry must be a future date' });
    }

    return missing;
  })();

  if (vehicleQuery.isLoading || metaQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="h-64 animate-pulse rounded-xl bg-[#E2E8F0]" />
      </div>
    );
  }

  if (vehicleQuery.isError || !vehicle) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <p role="alert" className="rounded-xl border border-[#DC2626]/30 bg-red-50 p-4 text-sm">
          {mapListingApiError(vehicleQuery.error, 'Could not load this vehicle listing.')}
        </p>
      </div>
    );
  }

  const wizardSteps: StepItem[] = [
    {
      id: 1,
      label: 'Car details',
      complete: !computedLocalChecklist.some((m) => fieldToStep(m.field) === 1),
    },
    { id: 2, label: 'Photos', complete: vehicle.photos.length === 4 },
    {
      id: 3,
      label: 'Pricing',
      complete: !computedLocalChecklist.some((m) => fieldToStep(m.field) === 3),
    },
    { id: 4, label: 'Offers', complete: vehicle.discounts.length > 0 },
    {
      id: 5,
      label: 'Location',
      complete: !computedLocalChecklist.some((m) => fieldToStep(m.field) === 5),
    },
    { id: 6, label: 'Submit', complete: vehicle.listingStatus === 'LIVE' },
  ];

  async function saveIfDirtyAndGo(targetStep: number) {
    if (!vehicle) return;
    if (form.formState.isDirty && step !== 2 && step !== 4) {
      try {
        await saveDraftMutation.mutateAsync(vehicle);
      } catch {
        return;
      }
    }
    setSaveError(null);
    setStep(targetStep);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSaveDraftClick() {
    if (!vehicle) return;
    try {
      await saveDraftMutation.mutateAsync(vehicle);
      toast.success('Draft saved.');
    } catch {
      // Error surfaced inline
    }
  }

  async function handleReloadLatest() {
    const res = await vehicleQuery.refetch();
    if (res.data) {
      form.reset(vehicleToFormValues(res.data));
      setVersionConflict(false);
      setSaveError(null);
      toast.success('Loaded the latest version of this car.');
    }
  }

  function handleBranchCreate(e: FormEvent) {
    e.preventDefault();
    setBranchError(null);
    if (!branchName.trim() || !branchAddress.trim() || !branchCity.trim() || !branchPostal.trim()) {
      setBranchError('Fill in branch name, address, city, and PIN code.');
      return;
    }
    createBranchMutation.mutate();
  }

  const title = vehicle.make && vehicle.model ? `${vehicle.make} ${vehicle.model}` : 'New car listing';
  const efficiencyLabel =
    watchedFuel === 'ELECTRIC'
      ? 'Driving range (km per full charge)'
      : watchedFuel === 'CNG'
        ? 'Mileage (km per kg)'
        : 'Mileage (km per litre)';

  const displayedMissing = missingItems.length > 0 ? missingItems : computedLocalChecklist;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <PageHeader
        title={title}
        description="Save your progress at any time and resume later."
        backHref={`/owner/vehicles/${vehicle.id}`}
        backLabel="Vehicle overview"
        badge={<StatusChip status={vehicle.listingStatus} />}
        actions={
          <Button
            type="button"
            variant="outline"
            disabled={saveDraftMutation.isPending}
            onClick={() => void handleSaveDraftClick()}
            className="min-h-[44px] gap-1.5 border-[#CBD5E1] text-[#101D35]"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {saveDraftMutation.isPending ? 'Saving...' : 'Save draft'}
          </Button>
        }
      />

      {versionConflict && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-[#DC2626]/35 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" aria-hidden="true" />
            <p className="text-sm font-medium text-[#101D35]">
              This car was changed in another tab. Reload to continue.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleReloadLatest()}
            className="min-h-[44px] shrink-0 gap-1.5 bg-white text-[#101D35]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Reload latest
          </Button>
        </div>
      )}

      {saveError && !versionConflict && (
        <div
          role="alert"
          className="rounded-xl border border-[#DC2626]/30 bg-red-50 p-3.5 text-sm font-medium text-[#DC2626]"
        >
          {saveError}
        </div>
      )}

      <Stepper
        steps={wizardSteps}
        currentStep={step}
        onStepSelect={(next) => void saveIfDirtyAndGo(next)}
      />

      {/* Step 1: Car Details */}
      {step === 1 && (
        <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
          <CardContent className="space-y-5 p-5 sm:p-6">
            {seatsOrTransChangedWhilePublished && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-[#92400E]">
                Changing seat count or transmission requires a quick admin re-check. Your car will
                temporarily leave the public catalog until approved.
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="make"
                label="Make"
                required
                lockedBadge={isPublishedIdentityLocked ? 'Locked' : undefined}
                error={form.formState.errors.make?.message}
              >
                <Input
                  id="make"
                  disabled={isPublishedIdentityLocked}
                  placeholder="e.g. Hyundai"
                  className="min-h-[44px] border-[#CBD5E1]"
                  {...form.register('make')}
                />
              </FormField>

              <FormField
                id="model"
                label="Model"
                required
                lockedBadge={isPublishedIdentityLocked ? 'Locked' : undefined}
                error={form.formState.errors.model?.message}
              >
                <Input
                  id="model"
                  disabled={isPublishedIdentityLocked}
                  placeholder="e.g. Creta"
                  className="min-h-[44px] border-[#CBD5E1]"
                  {...form.register('model')}
                />
              </FormField>

              <FormField id="variant" label="Variant (optional)">
                <Input
                  id="variant"
                  placeholder="e.g. SX (O)"
                  className="min-h-[44px] border-[#CBD5E1]"
                  {...form.register('variant')}
                />
              </FormField>

              <FormField
                id="year"
                label="Model year"
                required
                lockedBadge={isPublishedIdentityLocked ? 'Locked' : undefined}
                error={form.formState.errors.year?.message}
              >
                <Input
                  id="year"
                  type="number"
                  disabled={isPublishedIdentityLocked}
                  placeholder="2024"
                  className="min-h-[44px] border-[#CBD5E1]"
                  {...form.register('year')}
                />
              </FormField>

              <FormField
                id="registrationNumber"
                label="Registration number"
                required
                lockedBadge={isPublishedIdentityLocked ? 'Locked' : undefined}
                hint="e.g. GJ05AB1234 or 22BH1234AA"
                error={form.formState.errors.registrationNumber?.message}
              >
                <Controller
                  control={form.control}
                  name="registrationNumber"
                  render={({ field }) => (
                    <Input
                      id="registrationNumber"
                      disabled={isPublishedIdentityLocked}
                      value={field.value}
                      onChange={(e) => field.onChange(normalizePlate(e.target.value))}
                      placeholder="GJ05AB1234"
                      className="min-h-[44px] border-[#CBD5E1] uppercase"
                    />
                  )}
                />
              </FormField>

              <FormField id="color" label="Colour" required>
                <Input
                  id="color"
                  placeholder="e.g. Pearl White"
                  className="min-h-[44px] border-[#CBD5E1]"
                  {...form.register('color')}
                />
              </FormField>

              <FormField id="bodyCategory" label="Category" required>
                <select
                  id="bodyCategory"
                  className="min-h-[44px] w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-sm text-[#101D35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                  {...form.register('bodyCategory')}
                >
                  <option value="">Select category</option>
                  {(meta?.enums.bodyCategories ?? ['HATCHBACK', 'SEDAN', 'SUV', 'MUV', 'LUXURY', 'OTHER']).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField id="transmission" label="Transmission" required>
                <select
                  id="transmission"
                  className="min-h-[44px] w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-sm text-[#101D35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                  {...form.register('transmission')}
                >
                  <option value="">Select transmission</option>
                  {(meta?.enums.transmissions ?? ['MANUAL', 'AUTOMATIC']).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField
                id="fuelType"
                label="Fuel type"
                required
                lockedBadge={isPublishedIdentityLocked ? 'Locked' : undefined}
              >
                <select
                  id="fuelType"
                  disabled={isPublishedIdentityLocked}
                  className="min-h-[44px] w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-sm text-[#101D35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] disabled:bg-[#F1F5F9]"
                  {...form.register('fuelType')}
                >
                  <option value="">Select fuel type</option>
                  {(meta?.enums.fuelTypes ?? ['PETROL', 'DIESEL', 'CNG', 'ELECTRIC', 'HYBRID']).map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField
                id="seats"
                label="Seats"
                required
                error={form.formState.errors.seats?.message}
              >
                <Input
                  id="seats"
                  type="number"
                  min={2}
                  max={12}
                  placeholder="5"
                  className="min-h-[44px] border-[#CBD5E1]"
                  {...form.register('seats')}
                />
              </FormField>

              <FormField id="luggageBags" label="Luggage bags capacity" required>
                <Input
                  id="luggageBags"
                  type="number"
                  min={0}
                  max={10}
                  placeholder="3"
                  className="min-h-[44px] border-[#CBD5E1]"
                  {...form.register('luggageBags')}
                />
              </FormField>

              <FormField id="efficiencyValue" label={efficiencyLabel} required>
                <Input
                  id="efficiencyValue"
                  type="number"
                  step="0.1"
                  min={1}
                  placeholder={watchedFuel === 'ELECTRIC' ? '390' : '18.5'}
                  className="min-h-[44px] border-[#CBD5E1]"
                  {...form.register('efficiencyValue')}
                />
              </FormField>

              {watchedFuel === 'ELECTRIC' && (
                <FormField id="batteryKwh" label="Battery capacity (kWh)" required>
                  <Input
                    id="batteryKwh"
                    type="number"
                    step="0.1"
                    min={1}
                    placeholder="45"
                    className="min-h-[44px] border-[#CBD5E1]"
                    {...form.register('batteryKwh')}
                  />
                </FormField>
              )}

              <FormField id="odometerKm" label="Odometer reading (km)" required>
                <Input
                  id="odometerKm"
                  type="number"
                  min={0}
                  placeholder="14500"
                  className="min-h-[44px] border-[#CBD5E1]"
                  {...form.register('odometerKm')}
                />
              </FormField>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold text-[#101D35]">Features included</p>
              <Controller
                control={form.control}
                name="features"
                render={({ field }) => (
                  <div className="flex flex-wrap gap-2">
                    {(meta?.features ?? Object.keys(FEATURE_LABELS)).map((key) => {
                      const active = field.value.includes(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            const next = active
                              ? field.value.filter((f) => f !== key)
                              : [...field.value, key];
                            field.onChange(next);
                          }}
                          className={cn(
                            'min-h-[44px] rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]',
                            active
                              ? 'border-[#00C2B8] bg-[#E6FAF9] text-[#007A74]'
                              : 'border-[#E2E8F0] bg-white text-[#475569]',
                          )}
                        >
                          {FEATURE_LABELS[key] ?? key}
                        </button>
                      );
                    })}
                  </div>
                )}
              />
            </div>

            <FormField
              id="description"
              label="Owner notes for customers (optional)"
              hint="Up to 1,000 characters. No phone numbers or personal addresses."
            >
              <textarea
                id="description"
                rows={3}
                maxLength={1000}
                placeholder="Clean family car with recent service..."
                className="w-full rounded-md border border-[#CBD5E1] bg-white p-3 text-sm text-[#101D35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                {...form.register('description')}
              />
            </FormField>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Photos */}
      {step === 2 && (
        <PhotoUploader
          vehicle={vehicle}
          meta={meta}
          onVehicleUpdated={(updated) => {
            queryClient.setQueryData(['owner', 'vehicles', 'detail', vehicleId], updated);
          }}
        />
      )}

      {/* Step 3: Pricing & Deposit */}
      {step === 3 && (
        <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
          <CardContent className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <FormField
              id="dailyRatePaise"
              label="Daily rental rate (INR)"
              required
              hint="Between ₹300 and ₹50,000 per day"
              error={form.formState.errors.dailyRatePaise?.message}
            >
              <Controller
                control={form.control}
                name="dailyRatePaise"
                render={({ field }) => (
                  <MoneyInput
                    id="dailyRatePaise"
                    valuePaise={field.value}
                    onChangePaise={field.onChange}
                    minRupees={300}
                    maxRupees={50_000}
                    suffix="/ day"
                    hasError={Boolean(form.formState.errors.dailyRatePaise)}
                  />
                )}
              />
            </FormField>

            <FormField
              id="securityDepositPaise"
              label="Refundable security deposit (INR)"
              required
              hint="Between ₹0 and ₹1,00,000"
              error={form.formState.errors.securityDepositPaise?.message}
            >
              <Controller
                control={form.control}
                name="securityDepositPaise"
                render={({ field }) => (
                  <MoneyInput
                    id="securityDepositPaise"
                    valuePaise={field.value}
                    onChangePaise={(val) => field.onChange(val ?? 0)}
                    minRupees={0}
                    maxRupees={100_000}
                    hasError={Boolean(form.formState.errors.securityDepositPaise)}
                  />
                )}
              />
            </FormField>

            <FormField
              id="kmLimitPerDay"
              label="Daily km limit (optional)"
              hint="Leave empty for unlimited kilometres"
            >
              <Input
                id="kmLimitPerDay"
                type="number"
                min={50}
                max={5000}
                placeholder="Unlimited"
                className="min-h-[44px] border-[#CBD5E1]"
                {...form.register('kmLimitPerDay')}
              />
            </FormField>

            <FormField
              id="extraKmRatePaise"
              label="Extra km rate (optional)"
              hint="Up to ₹100 per extra km"
              error={form.formState.errors.extraKmRatePaise?.message}
            >
              <Controller
                control={form.control}
                name="extraKmRatePaise"
                render={({ field }) => (
                  <MoneyInput
                    id="extraKmRatePaise"
                    valuePaise={field.value}
                    onChangePaise={field.onChange}
                    minRupees={0}
                    maxRupees={100}
                    placeholder="12"
                    suffix="/ km"
                    hasError={Boolean(form.formState.errors.extraKmRatePaise)}
                  />
                )}
              />
            </FormField>

            <FormField id="minRentalDays" label="Minimum rental days" required>
              <Input
                id="minRentalDays"
                type="number"
                min={1}
                max={365}
                className="min-h-[44px] border-[#CBD5E1]"
                {...form.register('minRentalDays')}
              />
            </FormField>

            <FormField
              id="maxRentalDays"
              label="Maximum rental days (optional)"
              error={form.formState.errors.maxRentalDays?.message}
            >
              <Input
                id="maxRentalDays"
                type="number"
                min={1}
                max={365}
                placeholder="No limit"
                className="min-h-[44px] border-[#CBD5E1]"
                {...form.register('maxRentalDays')}
              />
            </FormField>
          </CardContent>
        </Card>
      )}

      {/* Step 4: Offers */}
      {step === 4 && (
        <OffersManager
          vehicle={vehicle}
          onRefreshVehicle={async () => {
            await vehicleQuery.refetch();
          }}
        />
      )}

      {/* Step 5: Location & Papers */}
      {step === 5 && (
        <div className="space-y-4">
          <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
            <CardContent className="space-y-4 p-5 sm:p-6">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-heading text-base font-bold text-[#101D35]">
                    Pickup location & documents
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Customers only see city and area publicly; exact branch address stays private.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddBranch((prev) => !prev)}
                  className="min-h-[44px] gap-1.5 border-[#CBD5E1] text-[#007A74]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {showAddBranch ? 'Close branch form' : 'Add new branch'}
                </Button>
              </div>

              {showAddBranch && (
                <form
                  onSubmit={handleBranchCreate}
                  className="space-y-3 rounded-xl border border-[#00C2B8]/40 bg-[#F8FAFC] p-4"
                >
                  <p className="flex items-center gap-1.5 text-sm font-bold text-[#101D35]">
                    <MapPin className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                    New pickup branch
                  </p>
                  {branchError && (
                    <p role="alert" className="text-xs font-medium text-[#DC2626]">
                      {branchError}
                    </p>
                  )}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      placeholder="Branch name (e.g. Navrangpura Hub)"
                      value={branchName}
                      onChange={(e) => setBranchName(e.target.value)}
                      className="min-h-[44px] bg-white"
                    />
                    <Input
                      placeholder="Area (e.g. Navrangpura)"
                      value={branchArea}
                      onChange={(e) => setBranchArea(e.target.value)}
                      className="min-h-[44px] bg-white"
                    />
                    <Input
                      placeholder="City (e.g. Ahmedabad)"
                      value={branchCity}
                      onChange={(e) => setBranchCity(e.target.value)}
                      className="min-h-[44px] bg-white"
                    />
                    <Input
                      placeholder="PIN code (e.g. 380009)"
                      value={branchPostal}
                      onChange={(e) => setBranchPostal(e.target.value)}
                      className="min-h-[44px] bg-white"
                    />
                    <Input
                      placeholder="Street address"
                      value={branchAddress}
                      onChange={(e) => setBranchAddress(e.target.value)}
                      className="min-h-[44px] bg-white sm:col-span-2"
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="brand"
                    disabled={createBranchMutation.isPending}
                    className="min-h-[44px] font-bold text-[#101D35]"
                  >
                    {createBranchMutation.isPending ? 'Saving branch...' : 'Save branch'}
                  </Button>
                </form>
              )}

              <FormField id="branchId" label="Pickup branch" required>
                <select
                  id="branchId"
                  className="min-h-[44px] w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-sm text-[#101D35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                  {...form.register('branchId')}
                >
                  <option value="">Select pickup branch</option>
                  {(branchesQuery.data ?? []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} — {b.area ? `${b.area}, ` : ''}
                      {b.city}
                    </option>
                  ))}
                </select>
              </FormField>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="insuranceValidUntil"
                  label="Insurance valid until"
                  required
                  hint="Must be a future date"
                >
                  <Input
                    id="insuranceValidUntil"
                    type="date"
                    className="min-h-[44px] border-[#CBD5E1]"
                    {...form.register('insuranceValidUntil')}
                  />
                </FormField>

                <FormField
                  id="pucValidUntil"
                  label="PUC valid until (optional for EVs)"
                >
                  <Input
                    id="pucValidUntil"
                    type="date"
                    className="min-h-[44px] border-[#CBD5E1]"
                    {...form.register('pucValidUntil')}
                  />
                </FormField>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Step 6: Review & Submit */}
      {step === 6 && (
        <div className="space-y-4">
          <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
            <CardContent className="space-y-5 p-5 sm:p-6">
              <div className="grid gap-3 sm:grid-cols-4">
                {(['FRONT', 'REAR', 'SIDE', 'INTERIOR'] as const).map((slot) => {
                  const p = vehicle.photos.find((photo) => photo.slot === slot) ?? null;
                  return (
                    <div key={slot} className="space-y-1">
                      <CarImage photo={p} alt={`${title} ${slot.toLowerCase()}`} />
                      <p className="text-[11px] font-semibold text-[#64748B]">{slot}</p>
                    </div>
                  );
                })}
              </div>

              <div className="grid gap-3 border-t border-[#E2E8F0] pt-4 text-sm sm:grid-cols-3">
                <div>
                  <p className="text-xs text-[#64748B]">Vehicle</p>
                  <p className="font-bold text-[#101D35]">
                    {form.getValues('make') || '—'} {form.getValues('model') || '—'} (
                    {form.getValues('year') || '—'})
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {form.getValues('registrationNumber') || 'Plate missing'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Pricing</p>
                  <p className="font-bold text-[#101D35]">
                    {form.getValues('dailyRatePaise')
                      ? `${formatRupeesFromPaise(form.getValues('dailyRatePaise'))} / day`
                      : 'Not set'}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    Deposit {formatRupeesFromPaise(form.getValues('securityDepositPaise'))}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Submission flow</p>
                  <p className="font-semibold text-[#101D35]">
                    {meta?.limits.listingReviewRequired
                      ? 'Admin review required before going live'
                      : 'Publishes live immediately'}
                  </p>
                </div>
              </div>

              {displayedMissing.length > 0 ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
                  <p className="text-sm font-bold text-[#101D35]">
                    Complete these items before submitting:
                  </p>
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {displayedMissing.map((item) => {
                      const targetStep = fieldToStep(item.field);
                      return (
                        <li key={item.field} className="flex items-center justify-between gap-2">
                          <span className="text-[#475569]">{item.message}</span>
                          <button
                            type="button"
                            onClick={() => setStep(targetStep)}
                            className="min-h-[36px] shrink-0 text-xs font-bold text-[#007A74] hover:underline"
                          >
                            Fix in Step {targetStep}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-[#00C2B8]/40 bg-[#E6FAF9] p-4 text-sm font-semibold text-[#007A74]">
                  <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Everything looks ready. Submit your car whenever you are ready.</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Bottom Step Navigation */}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="outline"
          disabled={step === 1 || saveDraftMutation.isPending || submitMutation.isPending}
          onClick={() => void saveIfDirtyAndGo(Math.max(1, step - 1))}
          className="min-h-[44px] gap-1.5 border-[#CBD5E1] text-[#101D35]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Previous
        </Button>

        {step < 6 ? (
          <Button
            type="button"
            variant="brand"
            disabled={saveDraftMutation.isPending}
            onClick={() => void saveIfDirtyAndGo(step + 1)}
            className="min-h-[44px] gap-1.5 font-bold text-[#101D35]"
          >
            {saveDraftMutation.isPending ? 'Saving...' : 'Next step'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : (
          <Button
            type="button"
            variant="brand"
            disabled={submitMutation.isPending || saveDraftMutation.isPending}
            onClick={() => submitMutation.mutate()}
            className="min-h-[44px] gap-1.5 font-bold text-[#101D35]"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {submitMutation.isPending ? 'Submitting car...' : 'Submit car'}
          </Button>
        )}
      </div>
    </div>
  );
}
