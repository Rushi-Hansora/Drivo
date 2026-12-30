// Added 2026-12-30 (Ticket KYC-05)
export type KycStatus =
    | 'NOT_SUBMITTED'
    | 'PENDING'
    | 'CHANGES_REQUESTED'
    | 'APPROVED'
    | 'REJECTED';

export type KycDocumentSlot = 'LICENSE_FRONT' | 'LICENSE_BACK' | 'SECONDARY_ID' | 'SELFIE';
export type LicenseVehicleClass = 'LMV' | 'LMV_NT' | 'MCWG_LMV' | 'HMV_LMV';
export type SecondaryIdType = 'AADHAAR_MASKED' | 'PAN' | 'PASSPORT' | 'VOTER_ID';
export type EmergencyRelation =
    | 'PARENT'
    | 'SPOUSE'
    | 'SIBLING'
    | 'FRIEND'
    | 'COLLEAGUE'
    | 'OTHER';
export type OwnerKycCheckStatus = 'NOT_REQUIRED' | 'PENDING_CHECK' | 'VERIFIED' | 'FLAGGED';
export type PrahariClaimStatus = 'verified' | 'mismatch' | 'unverifiable';
export type PrahariVerdict = 'verified' | 'partial' | 'flagged' | 'unverified';

export type KycFlaggableField =
    | 'fullNameOnLicense'
    | 'dateOfBirth'
    | 'phone'
    | 'addressLine'
    | 'city'
    | 'state'
    | 'postalCode'
    | 'licenseNumber'
    | 'licenseIssuingState'
    | 'licenseVehicleClass'
    | 'licenseIssueDate'
    | 'licenseExpiry'
    | 'secondaryIdType'
    | 'secondaryIdLast4'
    | 'emergencyContactName'
    | 'emergencyContactPhone'
    | 'emergencyContactRel'
    | 'licenseFront'
    | 'licenseBack'
    | 'secondaryId'
    | 'selfie';

export interface PrahariKycClaim {
    id: string;
    field: 'licenseNumber' | 'licenseExpiry' | 'dateOfBirth' | 'fullNameOnLicense';
    label: string;
    status: PrahariClaimStatus;
    expectedMasked: string;
    detectedValue?: string;
}

export interface PrahariKycReport {
    generatedAt: string;
    verdict: PrahariVerdict;
    ocrAvailable: boolean;
    ocrConfidence: number;
    durationMs: number;
    claims: PrahariKycClaim[];
    notes?: string;
}

export interface KycDocumentMeta {
    slot: KycDocumentSlot;
    width: number;
    height: number;
    blurVariance: number;
    glareRatio: number;
    blurDataUrl: string;
    updatedAt: string;
}

export interface SignedKycDocument extends KycDocumentMeta {
    url: string;
}

export interface CustomerKycProfileDto {
    id: string;
    fullNameOnLicense: string | null;
    dateOfBirth: string | null;
    phone: string | null;
    addressLine: string | null;
    city: string | null;
    state: string | null;
    postalCode: string | null;
    licenseNumber: string | null;
    licenseNumberMasked: string | null;
    licenseIssuingState: string | null;
    licenseVehicleClass: LicenseVehicleClass | null;
    licenseIssueDate: string | null;
    licenseExpiry: string | null;
    secondaryIdType: SecondaryIdType | null;
    secondaryIdLast4: string | null;
    emergencyContactName: string | null;
    emergencyContactPhone: string | null;
    emergencyContactRel: EmergencyRelation | null;
    consentAcceptedAt: string | null;
    kycStatus: KycStatus;
    reviewMessage: string | null;
    rejectionReason: string | null;
    flaggedFields: string[];
    submittedAt: string | null;
    verifiedAt: string | null;
    version: number;
    updatedAt: string;
}

export interface CustomerKycResponse {
    profile: CustomerKycProfileDto | null;
    phone: string | null;
    fullName: string;
    email: string;
    kycStatus: KycStatus;
    isExpired: boolean;
    documents: KycDocumentMeta[];
    missingSlots: KycDocumentSlot[];
}

export interface SubmitKycPayload {
    fullNameOnLicense: string;
    dateOfBirth: string;
    phone: string;
    addressLine: string;
    city: string;
    state: string;
    postalCode: string;
    licenseNumber: string;
    licenseIssuingState: string;
    licenseVehicleClass: LicenseVehicleClass;
    licenseIssueDate?: string;
    licenseExpiry: string;
    secondaryIdType: SecondaryIdType;
    secondaryIdLast4: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
    emergencyContactRel: EmergencyRelation;
    consentAccepted: true;
    expectedVersion?: number;
}

export interface AdminKycListItem {
    id: string;
    kycStatus: KycStatus;
    licenseNumberMasked: string | null;
    licenseExpiry: string | null;
    licenseVehicleClass: LicenseVehicleClass | null;
    prahariVerdict: PrahariVerdict | string;
    documentCount: number;
    submittedAt: string | null;
    verifiedAt: string | null;
    version: number;
    customer: {
        id: string;
        fullName: string;
        email: string;
        emailVerified: boolean;
    };
}

export interface AdminKycListResponse {
    profiles: AdminKycListItem[];
    counts: Record<KycStatus, number>;
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}

export interface KycReviewEventDto {
    id: string;
    action: string;
    message: string | null;
    fields: string[];
    bookingId: string | null;
    createdAt: string;
    actor: { id: string; fullName: string; role: string } | null;
}

export interface AdminKycDetailResponse {
    profile: {
        id: string;
        kycStatus: KycStatus;
        fullNameOnLicense: string | null;
        dateOfBirth: string | null;
        addressLine: string | null;
        city: string | null;
        state: string | null;
        postalCode: string | null;
        licenseNumber: string | null;
        licenseNumberMasked: string | null;
        licenseIssuingState: string | null;
        licenseVehicleClass: LicenseVehicleClass | null;
        licenseIssueDate: string | null;
        licenseExpiry: string | null;
        secondaryIdType: SecondaryIdType | null;
        secondaryIdLast4: string | null;
        emergencyContactName: string | null;
        emergencyContactPhone: string | null;
        emergencyContactRel: EmergencyRelation | null;
        consentAcceptedAt: string | null;
        reviewMessage: string | null;
        rejectionReason: string | null;
        flaggedFields: string[];
        prahariReport: PrahariKycReport | null;
        submittedAt: string | null;
        verifiedAt: string | null;
        verifiedBy: { id: string; fullName: string; email: string } | null;
        version: number;
        customer: {
            id: string;
            fullName: string;
            email: string;
            phone: string | null;
            emailVerified: boolean;
            status: string;
            createdAt: string;
        };
        documents: KycDocumentMeta[];
        reviewEvents: KycReviewEventDto[];
    };
}

export interface SignedKycDocumentsResponse {
    expiresInSeconds: number;
    documents: SignedKycDocument[];
}

export interface OwnerBookingKycResponse {
    booking: {
        id: string;
        bookingCode: string;
        status: string;
        pickupAt: string;
        returnAt: string;
        ownerKycStatus: OwnerKycCheckStatus;
        ownerKycVerifiedAt: string | null;
        ownerKycNotes: string | null;
        vehicle: {
            id: string;
            make: string | null;
            model: string | null;
            licensePlate: string | null;
        };
    };
    customer: { id: string; fullName: string };
    kyc: {
        id: string;
        kycStatus: KycStatus;
        fullNameOnLicense: string | null;
        licenseNumberMasked: string | null;
        licenseVehicleClass: LicenseVehicleClass | null;
        licenseExpiry: string | null;
        expiryCoversBooking: boolean;
        secondaryIdType: SecondaryIdType | null;
        secondaryIdLast4: string | null;
        verifiedAt: string | null;
    } | null;
    expiresInSeconds: number;
    documents: SignedKycDocument[];
}