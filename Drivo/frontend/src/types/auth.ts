export type { AuthTokenResponse, AuthUser, SessionInfo, UserRole } from '@/lib/auth/types';

export type AuthPanelMode = 'customer' | 'owner';

export type OwnerApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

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

export interface OwnerApplicationResponse {
  status: OwnerApprovalStatus;
  businessName: string;
  businessEmail: string;
  rejectionReason?: string;
  submittedAt: string;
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
