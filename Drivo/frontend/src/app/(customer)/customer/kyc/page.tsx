// Added 2026-12-30 (Ticket KYC-05)
'use client';

import { m } from 'motion/react';
import {
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Clock,
    Lock,
    ShieldAlert,
    ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import { KycDocumentUploader } from '@/components/kyc/KycDocumentUploader';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { StatusChip } from '@/components/ui/status-chip';
import { Stepper, type StepItem } from '@/components/ui/stepper';
import {
    fetchCustomerKycRequest,
    mapKycApiError,
    submitCustomerKycRequest,
} from '@/lib/api/kyc';
import type {
    CustomerKycResponse,
    EmergencyRelation,
    KycDocumentMeta,
    KycDocumentSlot,
    LicenseVehicleClass,
    SecondaryIdType,
} from '@/types/kyc';

const WIZARD_STEPS: ReadonlyArray<StepItem> = [
    { id: 1, label: 'Personal & Contact' },
    { id: 2, label: 'Driving License' },
    { id: 3, label: 'ID & Live Selfie' },
    { id: 4, label: 'Consent & Review' },
];

const SELECT_CLASSES =
    'flex h-10 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-sm text-[#101D35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] disabled:cursor-not-allowed disabled:bg-[#F1F5F9]';

function toDateInput(iso: string | null | undefined): string {
    return iso ? iso.slice(0, 10) : '';
}

function CustomerKycWizardContent() {
    const [kycData, setKycData] = useState<CustomerKycResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [step, setStep] = useState(1);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    // Step 1
    const [fullNameOnLicense, setFullNameOnLicense] = useState('');
    const [dateOfBirth, setDateOfBirth] = useState('');
    const [phone, setPhone] = useState('');
    const [addressLine, setAddressLine] = useState('');
    const [city, setCity] = useState('');
    const [stateName, setStateName] = useState('');
    const [postalCode, setPostalCode] = useState('');
    const [emergencyContactName, setEmergencyContactName] = useState('');
    const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
    const [emergencyContactRel, setEmergencyContactRel] = useState<EmergencyRelation>('PARENT');

    // Step 2
    const [licenseNumber, setLicenseNumber] = useState('');
    const [licenseIssuingState, setLicenseIssuingState] = useState('');
    const [licenseVehicleClass, setLicenseVehicleClass] = useState<LicenseVehicleClass>('LMV');
    const [licenseIssueDate, setLicenseIssueDate] = useState('');
    const [licenseExpiry, setLicenseExpiry] = useState('');

    // Step 3
    const [secondaryIdType, setSecondaryIdType] = useState<SecondaryIdType>('AADHAAR_MASKED');
    const [secondaryIdLast4, setSecondaryIdLast4] = useState('');

    // Step 4
    const [consentAccepted, setConsentAccepted] = useState(false);

    const hydrateFromResponse = useCallback((res: CustomerKycResponse) => {
        setKycData(res);
        const p = res.profile;
        setFullNameOnLicense(p?.fullNameOnLicense ?? res.fullName ?? '');
        setDateOfBirth(toDateInput(p?.dateOfBirth));
        setPhone(p?.phone ?? res.phone ?? '');
        setAddressLine(p?.addressLine ?? '');
        setCity(p?.city ?? '');
        setStateName(p?.state ?? '');
        setPostalCode(p?.postalCode ?? '');
        setEmergencyContactName(p?.emergencyContactName ?? '');
        setEmergencyContactPhone(p?.emergencyContactPhone ?? '');
        setEmergencyContactRel(p?.emergencyContactRel ?? 'PARENT');
        setLicenseNumber(p?.licenseNumber ?? '');
        setLicenseIssuingState(p?.licenseIssuingState ?? '');
        setLicenseVehicleClass(p?.licenseVehicleClass ?? 'LMV');
        setLicenseIssueDate(toDateInput(p?.licenseIssueDate));
        setLicenseExpiry(toDateInput(p?.licenseExpiry));
        setSecondaryIdType(p?.secondaryIdType ?? 'AADHAAR_MASKED');
        setSecondaryIdLast4(p?.secondaryIdLast4 ?? '');
        setConsentAccepted(Boolean(p?.consentAcceptedAt));
    }, []);

    const loadKyc = useCallback(async () => {
        setLoading(true);
        setLoadError(null);
        try {
            const res = await fetchCustomerKycRequest({ skipGlobalLoader: true });
            hydrateFromResponse(res);
        } catch (err) {
            setLoadError(mapKycApiError(err, 'Unable to load your KYC profile.'));
        } finally {
            setLoading(false);
        }
    }, [hydrateFromResponse]);

    useEffect(() => {
        void loadKyc();
    }, [loadKyc]);

    const docsBySlot = useMemo(() => {
        const map = new Map<KycDocumentSlot, KycDocumentMeta>();
        for (const d of kycData?.documents ?? []) {
            map.set(d.slot, d);
        }
        return map;
    }, [kycData?.documents]);

    const flaggedSet = useMemo(
        () => new Set(kycData?.profile?.flaggedFields ?? []),
        [kycData?.profile?.flaggedFields],
    );

    const isPending = kycData?.kycStatus === 'PENDING';
    const isApproved = kycData?.kycStatus === 'APPROVED';

    const stepComplete = useMemo(
        () => ({
            1:
                fullNameOnLicense.trim().length >= 2 &&
                Boolean(dateOfBirth) &&
                phone.trim().length >= 7 &&
                addressLine.trim().length >= 5 &&
                city.trim().length >= 2 &&
                stateName.trim().length >= 2 &&
                postalCode.trim().length >= 4 &&
                emergencyContactName.trim().length >= 2 &&
                emergencyContactPhone.trim().length >= 7,
            2:
                licenseNumber.trim().length >= 6 &&
                licenseIssuingState.trim().length >= 2 &&
                Boolean(licenseExpiry) &&
                docsBySlot.has('LICENSE_FRONT') &&
                docsBySlot.has('LICENSE_BACK'),
            3:
                /^[A-Za-z0-9]{4}$/.test(secondaryIdLast4.trim()) &&
                docsBySlot.has('SECONDARY_ID') &&
                docsBySlot.has('SELFIE'),
            4: consentAccepted,
        }),
        [
            fullNameOnLicense,
            dateOfBirth,
            phone,
            addressLine,
            city,
            stateName,
            postalCode,
            emergencyContactName,
            emergencyContactPhone,
            licenseNumber,
            licenseIssuingState,
            licenseExpiry,
            secondaryIdLast4,
            consentAccepted,
            docsBySlot,
        ],
    );

    const computedSteps: StepItem[] = WIZARD_STEPS.map((s) => ({
        ...s,
        complete: stepComplete[s.id as 1 | 2 | 3 | 4],
    }));

    function handleDocUploaded(doc: KycDocumentMeta, demotedFromApproved: boolean) {
        setKycData((prev) => {
            if (!prev) return prev;
            const nextDocs = [...prev.documents.filter((d) => d.slot !== doc.slot), doc];
            return {
                ...prev,
                kycStatus: demotedFromApproved ? 'PENDING' : prev.kycStatus,
                documents: nextDocs,
                missingSlots: (
                    ['LICENSE_FRONT', 'LICENSE_BACK', 'SECONDARY_ID', 'SELFIE'] as KycDocumentSlot[]
                ).filter((s) => !nextDocs.some((d) => d.slot === s)),
            };
        });
        if (demotedFromApproved) {
            setNotice('Document replaced. Your KYC status moved back to Pending for re-verification.');
        }
    }

    function handleDocDeleted(slot: KycDocumentSlot) {
        setKycData((prev) => {
            if (!prev) return prev;
            const nextDocs = prev.documents.filter((d) => d.slot !== slot);
            return {
                ...prev,
                documents: nextDocs,
                missingSlots: (
                    ['LICENSE_FRONT', 'LICENSE_BACK', 'SECONDARY_ID', 'SELFIE'] as KycDocumentSlot[]
                ).filter((s) => !nextDocs.some((d) => d.slot === s)),
            };
        });
    }

    async function handleSubmit() {
        if (!consentAccepted) {
            setSubmitError('Accept the identity verification consent checkbox before submitting.');
            return;
        }
        setSubmitting(true);
        setSubmitError(null);
        setNotice(null);

        try {
            const updated = await submitCustomerKycRequest({
                fullNameOnLicense: fullNameOnLicense.trim(),
                dateOfBirth: new Date(`${dateOfBirth}T00:00:00.000Z`).toISOString(),
                phone: phone.trim(),
                addressLine: addressLine.trim(),
                city: city.trim(),
                state: stateName.trim(),
                postalCode: postalCode.trim(),
                licenseNumber: licenseNumber.trim(),
                licenseIssuingState: licenseIssuingState.trim(),
                licenseVehicleClass,
                ...(licenseIssueDate
                    ? { licenseIssueDate: new Date(`${licenseIssueDate}T00:00:00.000Z`).toISOString() }
                    : {}),
                licenseExpiry: new Date(`${licenseExpiry}T00:00:00.000Z`).toISOString(),
                secondaryIdType,
                secondaryIdLast4: secondaryIdLast4.trim().toUpperCase(),
                emergencyContactName: emergencyContactName.trim(),
                emergencyContactPhone: emergencyContactPhone.trim(),
                emergencyContactRel,
                consentAccepted: true,
                ...(kycData?.profile?.version ? { expectedVersion: kycData.profile.version } : {}),
            });
            hydrateFromResponse(updated);
            setNotice('KYC submitted successfully. Our verification team has been notified.');
        } catch (err) {
            setSubmitError(mapKycApiError(err, 'Could not submit KYC details.'));
        } finally {
            setSubmitting(false);
        }
    }

    if (loading) {
        return (
            <div className="flex min-h-[50vh] items-center justify-center">
                <DrivoLoader />
            </div>
        );
    }

    if (loadError) {
        return (
            <main className="mx-auto max-w-4xl space-y-4 px-4 py-8">
                <Alert variant="error">{loadError}</Alert>
                <Button variant="outline" onClick={() => void loadKyc()}>
                    Retry
                </Button>
            </main>
        );
    }

    return (
        <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
            <PageHeader
                backHref="/customer"
                backLabel="Back to dashboard"
                title="Driver KYC Verification"
                description="Complete one-time identity verification so pickups are fast. Documents stay encrypted in a private vault and are never publicly accessible."
                badge={<StatusChip status={kycData?.kycStatus ?? 'NOT_SUBMITTED'} />}
            />

            {isPending && (
                <Alert variant="warning" className="flex items-start gap-2.5">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                        Your submission is currently under Admin review. Editing and document replacement are
                        locked until a decision is sent to your email.
                    </span>
                </Alert>
            )}

            {kycData?.kycStatus === 'CHANGES_REQUESTED' && kycData.profile?.reviewMessage && (
                <Alert variant="warning" className="flex items-start gap-2.5">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div className="space-y-1">
                        <p className="font-semibold">Changes requested by reviewer</p>
                        <p>{kycData.profile.reviewMessage}</p>
                        {kycData.profile.flaggedFields.length > 0 && (
                            <p className="text-xs">
                                Flagged fields: {kycData.profile.flaggedFields.join(', ')}
                            </p>
                        )}
                    </div>
                </Alert>
            )}

            {kycData?.kycStatus === 'REJECTED' && kycData.profile?.rejectionReason && (
                <Alert variant="error" className="flex items-start gap-2.5">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div className="space-y-1">
                        <p className="font-semibold">Previous submission was not approved</p>
                        <p>{kycData.profile.rejectionReason}</p>
                        <p className="text-xs">You can correct your details and resubmit below.</p>
                    </div>
                </Alert>
            )}

            {isApproved && (
                <Alert variant="success" className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                        Verified through{' '}
                        <strong>{toDateInput(kycData.profile?.licenseExpiry) || 'your expiry date'}</strong>.
                        Replacing a document or resubmitting details automatically resets status to Pending for
                        re-verification.
                    </span>
                </Alert>
            )}

            {notice && <Alert variant="success">{notice}</Alert>}
            {submitError && <Alert variant="error">{submitError}</Alert>}

            <Stepper steps={computedSteps} currentStep={step} onStepSelect={setStep} />

            <m.div
                key={step}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
            >
                <Card>
                    {step === 1 && (
                        <>
                            <CardHeader>
                                <CardTitle className="text-lg text-[#101D35]">
                                    Personal Identity &amp; Emergency Contact
                                </CardTitle>
                                <CardDescription>
                                    Must match your Driving License exactly. Drivers must be at least 18 years old.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="grid gap-4 sm:grid-cols-2">
                                <FormField
                                    id="fullNameOnLicense"
                                    label="Full legal name (as on DL)"
                                    required
                                    error={flaggedSet.has('fullNameOnLicense') ? 'Flagged for update' : undefined}
                                >
                                    <Input
                                        id="fullNameOnLicense"
                                        disabled={isPending}
                                        value={fullNameOnLicense}
                                        onChange={(e) => setFullNameOnLicense(e.target.value)}
                                        placeholder="Rushi Hansora"
                                    />
                                </FormField>

                                <FormField
                                    id="dateOfBirth"
                                    label="Date of birth"
                                    required
                                    hint="Must be 18+ years old"
                                    error={flaggedSet.has('dateOfBirth') ? 'Flagged for update' : undefined}
                                >
                                    <Input
                                        id="dateOfBirth"
                                        type="date"
                                        disabled={isPending}
                                        value={dateOfBirth}
                                        onChange={(e) => setDateOfBirth(e.target.value)}
                                    />
                                </FormField>

                                <FormField
                                    id="phone"
                                    label="Primary mobile number"
                                    required
                                    error={flaggedSet.has('phone') ? 'Flagged for update' : undefined}
                                >
                                    <Input
                                        id="phone"
                                        type="tel"
                                        disabled={isPending}
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        placeholder="+91 9876543210"
                                    />
                                </FormField>

                                <FormField
                                    id="postalCode"
                                    label="Postal / PIN code"
                                    required
                                    error={flaggedSet.has('postalCode') ? 'Flagged for update' : undefined}
                                >
                                    <Input
                                        id="postalCode"
                                        disabled={isPending}
                                        value={postalCode}
                                        onChange={(e) => setPostalCode(e.target.value)}
                                        placeholder="395007"
                                    />
                                </FormField>

                                <FormField
                                    id="addressLine"
                                    label="Residential address"
                                    required
                                    className="sm:col-span-2"
                                    error={flaggedSet.has('addressLine') ? 'Flagged for update' : undefined}
                                >
                                    <Input
                                        id="addressLine"
                                        disabled={isPending}
                                        value={addressLine}
                                        onChange={(e) => setAddressLine(e.target.value)}
                                        placeholder="Street, apartment, landmark"
                                    />
                                </FormField>

                                <FormField
                                    id="city"
                                    label="City"
                                    required
                                    error={flaggedSet.has('city') ? 'Flagged for update' : undefined}
                                >
                                    <Input
                                        id="city"
                                        disabled={isPending}
                                        value={city}
                                        onChange={(e) => setCity(e.target.value)}
                                    />
                                </FormField>

                                <FormField
                                    id="stateName"
                                    label="State"
                                    required
                                    error={flaggedSet.has('state') ? 'Flagged for update' : undefined}
                                >
                                    <Input
                                        id="stateName"
                                        disabled={isPending}
                                        value={stateName}
                                        onChange={(e) => setStateName(e.target.value)}
                                    />
                                </FormField>

                                <FormField
                                    id="emergencyContactName"
                                    label="Emergency contact name"
                                    required
                                    error={flaggedSet.has('emergencyContactName') ? 'Flagged for update' : undefined}
                                >
                                    <Input
                                        id="emergencyContactName"
                                        disabled={isPending}
                                        value={emergencyContactName}
                                        onChange={(e) => setEmergencyContactName(e.target.value)}
                                    />
                                </FormField>

                                <FormField
                                    id="emergencyContactPhone"
                                    label="Emergency contact phone"
                                    required
                                    hint="Must differ from your primary mobile number"
                                    error={flaggedSet.has('emergencyContactPhone') ? 'Flagged for update' : undefined}
                                >
                                    <Input
                                        id="emergencyContactPhone"
                                        type="tel"
                                        disabled={isPending}
                                        value={emergencyContactPhone}
                                        onChange={(e) => setEmergencyContactPhone(e.target.value)}
                                    />
                                </FormField>

                                <FormField
                                    id="emergencyContactRel"
                                    label="Relationship"
                                    required
                                    error={flaggedSet.has('emergencyContactRel') ? 'Flagged for update' : undefined}
                                >
                                    <select
                                        id="emergencyContactRel"
                                        disabled={isPending}
                                        className={SELECT_CLASSES}
                                        value={emergencyContactRel}
                                        onChange={(e) => setEmergencyContactRel(e.target.value as EmergencyRelation)}
                                    >
                                        <option value="PARENT">Parent</option>
                                        <option value="SPOUSE">Spouse</option>
                                        <option value="SIBLING">Sibling</option>
                                        <option value="FRIEND">Friend</option>
                                        <option value="COLLEAGUE">Colleague</option>
                                        <option value="OTHER">Other</option>
                                    </select>
                                </FormField>
                            </CardContent>
                        </>
                    )}

                    {step === 2 && (
                        <>
                            <CardHeader>
                                <CardTitle className="text-lg text-[#101D35]">
                                    Driving License Details &amp; Photos
                                </CardTitle>
                                <CardDescription>
                                    Upload crisp front and back photos without flash glare. Sharp quality checks run
                                    automatically on upload.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-5">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <FormField
                                        id="licenseNumber"
                                        label="Driving license number"
                                        required
                                        error={flaggedSet.has('licenseNumber') ? 'Flagged for update' : undefined}
                                    >
                                        <Input
                                            id="licenseNumber"
                                            disabled={isPending}
                                            value={licenseNumber}
                                            onChange={(e) => setLicenseNumber(e.target.value.toUpperCase())}
                                            placeholder="GJ05 20200012345"
                                        />
                                    </FormField>

                                    <FormField
                                        id="licenseIssuingState"
                                        label="Issuing state"
                                        required
                                        error={flaggedSet.has('licenseIssuingState') ? 'Flagged for update' : undefined}
                                    >
                                        <Input
                                            id="licenseIssuingState"
                                            disabled={isPending}
                                            value={licenseIssuingState}
                                            onChange={(e) => setLicenseIssuingState(e.target.value)}
                                            placeholder="Gujarat"
                                        />
                                    </FormField>

                                    <FormField
                                        id="licenseVehicleClass"
                                        label="Authorized vehicle class"
                                        required
                                        error={flaggedSet.has('licenseVehicleClass') ? 'Flagged for update' : undefined}
                                    >
                                        <select
                                            id="licenseVehicleClass"
                                            disabled={isPending}
                                            className={SELECT_CLASSES}
                                            value={licenseVehicleClass}
                                            onChange={(e) => setLicenseVehicleClass(e.target.value as LicenseVehicleClass)}
                                        >
                                            <option value="LMV">LMV (Light Motor Vehicle)</option>
                                            <option value="LMV_NT">LMV-NT (Non-Transport)</option>
                                            <option value="MCWG_LMV">MCWG + LMV</option>
                                            <option value="HMV_LMV">HMV + LMV</option>
                                        </select>
                                    </FormField>

                                    <FormField
                                        id="licenseIssueDate"
                                        label="Issue date (optional)"
                                        error={flaggedSet.has('licenseIssueDate') ? 'Flagged for update' : undefined}
                                    >
                                        <Input
                                            id="licenseIssueDate"
                                            type="date"
                                            disabled={isPending}
                                            value={licenseIssueDate}
                                            onChange={(e) => setLicenseIssueDate(e.target.value)}
                                        />
                                    </FormField>

                                    <FormField
                                        id="licenseExpiry"
                                        label="Expiry / Valid till date"
                                        required
                                        hint="Must remain valid after today"
                                        error={flaggedSet.has('licenseExpiry') ? 'Flagged for update' : undefined}
                                    >
                                        <Input
                                            id="licenseExpiry"
                                            type="date"
                                            disabled={isPending}
                                            value={licenseExpiry}
                                            onChange={(e) => setLicenseExpiry(e.target.value)}
                                        />
                                    </FormField>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <KycDocumentUploader
                                        slot="LICENSE_FRONT"
                                        title="Driving License — Front"
                                        hint="Minimum 600×400 px • text clearly readable"
                                        doc={docsBySlot.get('LICENSE_FRONT') ?? null}
                                        flagged={flaggedSet.has('licenseFront')}
                                        disabled={isPending}
                                        onUploaded={handleDocUploaded}
                                        onDeleted={handleDocDeleted}
                                    />
                                    <KycDocumentUploader
                                        slot="LICENSE_BACK"
                                        title="Driving License — Back"
                                        hint="Minimum 600×400 px • distinct from front"
                                        doc={docsBySlot.get('LICENSE_BACK') ?? null}
                                        flagged={flaggedSet.has('licenseBack')}
                                        disabled={isPending}
                                        onUploaded={handleDocUploaded}
                                        onDeleted={handleDocDeleted}
                                    />
                                </div>
                            </CardContent>
                        </>
                    )}

                    {step === 3 && (
                        <>
                            <CardHeader>
                                <CardTitle className="text-lg text-[#101D35]">
                                    Secondary ID (Masked) &amp; Live Selfie
                                </CardTitle>
                                <CardDescription>
                                    Privacy safeguard: enter only the last 4 characters — never enter a full 12-digit
                                    Aadhaar number.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-5">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <FormField
                                        id="secondaryIdType"
                                        label="Secondary ID type"
                                        required
                                        error={flaggedSet.has('secondaryIdType') ? 'Flagged for update' : undefined}
                                    >
                                        <select
                                            id="secondaryIdType"
                                            disabled={isPending}
                                            className={SELECT_CLASSES}
                                            value={secondaryIdType}
                                            onChange={(e) => setSecondaryIdType(e.target.value as SecondaryIdType)}
                                        >
                                            <option value="AADHAAR_MASKED">Masked Aadhaar (Last 4 only)</option>
                                            <option value="PAN">PAN Card</option>
                                            <option value="PASSPORT">Passport</option>
                                            <option value="VOTER_ID">Voter ID</option>
                                        </select>
                                    </FormField>

                                    <FormField
                                        id="secondaryIdLast4"
                                        label="Last 4 characters only"
                                        required
                                        hint="Exact 4 letters/digits (e.g. 4921)"
                                        error={flaggedSet.has('secondaryIdLast4') ? 'Flagged for update' : undefined}
                                    >
                                        <Input
                                            id="secondaryIdLast4"
                                            disabled={isPending}
                                            maxLength={4}
                                            value={secondaryIdLast4}
                                            onChange={(e) =>
                                                setSecondaryIdLast4(
                                                    e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4),
                                                )
                                            }
                                            placeholder="4921"
                                        />
                                    </FormField>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <KycDocumentUploader
                                        slot="SECONDARY_ID"
                                        title="Secondary Government ID"
                                        hint="Mask/blur first 8 Aadhaar digits before uploading (min 600×400)"
                                        doc={docsBySlot.get('SECONDARY_ID') ?? null}
                                        flagged={flaggedSet.has('secondaryId')}
                                        disabled={isPending}
                                        onUploaded={handleDocUploaded}
                                        onDeleted={handleDocDeleted}
                                    />
                                    <KycDocumentUploader
                                        slot="SELFIE"
                                        title="Live Selfie Photo"
                                        hint="Good lighting • face centered • min 480×480"
                                        doc={docsBySlot.get('SELFIE') ?? null}
                                        flagged={flaggedSet.has('selfie')}
                                        disabled={isPending}
                                        allowCamera
                                        onUploaded={handleDocUploaded}
                                        onDeleted={handleDocDeleted}
                                    />
                                </div>
                            </CardContent>
                        </>
                    )}

                    {step === 4 && (
                        <>
                            <CardHeader>
                                <CardTitle className="text-lg text-[#101D35]">Consent &amp; Final Review</CardTitle>
                                <CardDescription>
                                    Confirm your information before submitting for Admin pre-verification and free
                                    Prahari document checks.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm sm:grid-cols-2">
                                    <div>
                                        <p className="text-xs text-[#64748B]">Name on license</p>
                                        <p className="font-semibold text-[#101D35]">{fullNameOnLicense || '—'}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-[#64748B]">Driving license</p>
                                        <p className="font-semibold text-[#101D35]">
                                            {licenseNumber || '—'} ({licenseVehicleClass})
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-[#64748B]">License expiry</p>
                                        <p className="font-semibold text-[#101D35]">{licenseExpiry || '—'}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-[#64748B]">Secondary ID</p>
                                        <p className="font-semibold text-[#101D35]">
                                            {secondaryIdType} ••••{secondaryIdLast4 || '----'}
                                        </p>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <p className="text-xs text-[#64748B]">Uploaded documents</p>
                                        <p className="font-semibold text-[#101D35]">
                                            {kycData?.documents.length ?? 0} of 4 required slots uploaded
                                        </p>
                                    </div>
                                </div>

                                {(kycData?.missingSlots.length ?? 0) > 0 && (
                                    <Alert variant="warning">
                                        Missing document slots: {kycData?.missingSlots.join(', ')}. Go back to Step 2
                                        or 3 to upload them before submitting.
                                    </Alert>
                                )}

                                <div className="flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-sm">
                                    <input
                                        id="consentAccepted"
                                        type="checkbox"
                                        disabled={isPending}
                                        checked={consentAccepted}
                                        onChange={(e) => setConsentAccepted(e.target.checked)}
                                        className="mt-1 h-4 w-4 accent-[#007A74]"
                                    />
                                    <label htmlFor="consentAccepted" className="cursor-pointer text-[#101D35]">
                                        I confirm these documents belong to me, are unaltered, and I consent to Drivo
                                        storing them privately for identity verification and rental handover checks.
                                    </label>
                                </div>

                                <p className="flex items-center gap-1.5 text-xs text-[#64748B]">
                                    <Lock className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
                                    Documents are encrypted with private authenticated access and short-lived 120s
                                    signed viewing links.
                                </p>
                            </CardContent>
                        </>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] px-6 py-4">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={step === 1}
                            onClick={() => setStep((s) => Math.max(1, s - 1))}
                        >
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                            Previous
                        </Button>

                        {step < 4 ? (
                            <Button
                                type="button"
                                variant="brand"
                                onClick={() => setStep((s) => Math.min(4, s + 1))}
                            >
                                Next step
                                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                variant="brand"
                                disabled={isPending || submitting || !consentAccepted}
                                onClick={() => void handleSubmit()}
                            >
                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                {submitting
                                    ? 'Submitting & verifying...'
                                    : kycData?.kycStatus === 'CHANGES_REQUESTED'
                                        ? 'Resubmit KYC'
                                        : 'Submit KYC for Verification'}
                            </Button>
                        )}
                    </div>
                </Card>
            </m.div>
        </main>
    );
}

export default function CustomerKycPage() {
    return (
        <RoleGuard allowedRoles={['CUSTOMER']}>
            <CustomerKycWizardContent />
        </RoleGuard>
    );
}