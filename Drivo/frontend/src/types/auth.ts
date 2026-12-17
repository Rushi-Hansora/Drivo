export type { AuthTokenResponse, AuthUser, SessionInfo, UserRole } from '@/lib/auth/types';

export type AuthPanelMode = 'customer' | 'owner';

export type OwnerApprovalStatus =
  | 'PENDING'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED';

export type OwnerFlaggableField = 'businessName' | 'businessAddress' | 'phone';

export interface CustomerSignupPayload {
  fullName: string;
  email: string;
  password: string;
}

export interface OwnerSignupPayload {
  fullName: string;
  businessEmail: string;
  phone: string;
  password: string;
  businessName: string;
  businessAddress: string;
}

export interface OwnerBusinessDto {
  id: string;
  businessName: string;
  businessAddress: string;
  phone: string;
  status: OwnerApprovalStatus;
  reviewMessage: string | null;
  flaggedFields: OwnerFlaggableField[];
  submittedAt: string;
  reviewedAt: string | null;
  version: number;
  updatedAt: string;
  ownerName: string;
  ownerEmail: string;
  emailVerified: boolean;
}

export interface AdminOwnerApplicationSummary {
  id: string;
  businessName: string;
  businessAddress: string;
  phone: string;
  status: OwnerApprovalStatus;
  submittedAt: string;
  reviewedAt: string | null;
  version: number;
  owner: {
    id: string;
    fullName: string;
    email: string;
    emailVerified: boolean;
  };
}

export interface AdminOwnerApplicationsResponse {
  applications: AdminOwnerApplicationSummary[];
  counts: Record<OwnerApprovalStatus, number>;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface OwnerReviewEventDto {
  id: string;
  action: 'SUBMITTED' | 'RESUBMITTED' | 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED';
  message: string | null;
  fields: string[];
  createdAt: string;
  actor: {
    id: string;
    fullName: string;
    role: string;
  } | null;
}

export interface AdminOwnerApplicationDetailResponse {
  application: AdminOwnerApplicationSummary & {
    reviewMessage: string | null;
    flaggedFields: OwnerFlaggableField[];
    owner: {
      id: string;
      fullName: string;
      email: string;
      emailVerified: boolean;
      emailVerifiedAt: string | null;
      accountStatus: string;
      createdAt: string;
    };
    reviewedBy: {
      id: string;
      fullName: string;
      email: string;
    } | null;
  };
  reviewEvents: OwnerReviewEventDto[];
}

export interface AdminNotificationDto {
  id: string;
  type: 'OWNER_PENDING_APPROVAL' | 'OWNER_RESUBMITTED';
  title: string;
  body: string;
  businessId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface AdminNotificationsResponse {
  notifications: AdminNotificationDto[];
  unreadCount: number;
}

export interface PasswordRuleCheck {
  id: 'length' | 'uppercase' | 'lowercase' | 'number' | 'special' | 'noEmail';
  label: string;
  passed: boolean;
}

export interface PasswordEvaluation {
  score: number;
  maxScore: number;
  strengthLabel: 'Too short' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  checks: PasswordRuleCheck[];
  isBackendValid: boolean;
  isStrongRecommended: boolean;
}
