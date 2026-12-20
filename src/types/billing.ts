import type { AuditReport } from './audit';

export type PlanTier = 'FREE' | 'PRO' | 'BUSINESS';
export type AuditType = 'BASIC' | 'DEEP';

export const ADMIN_EMAIL = 'JTCeb36@gmail.com';

export const AUDIT_CREDIT_COSTS: Record<AuditType, number> = {
  BASIC: 1,
  DEEP: 2,
};

export type CatalogSku =
  | 'PRO_MONTHLY'
  | 'BUSINESS_MONTHLY'
  | 'PACK_3'
  | 'PACK_5'
  | 'PACK_20'
  | 'ENTERPRISE_WHITE_LABEL';

export interface CatalogItem {
  sku: CatalogSku;
  name: string;
  category: 'subscription' | 'credit_pack' | 'enterprise_addon';
  mode: 'subscription' | 'payment';
  priceCents: number;
  intervalLabel: string;
  creditsIncluded: number;
  targetPlan: 'NONE' | 'PRO' | 'BUSINESS';
  grantsWhiteLabel: boolean;
  summary: string;
  features: string[];
}

export const PRICING_CATALOG: CatalogItem[] = [
  {
    sku: 'PRO_MONTHLY',
    name: 'Pro Monthly',
    category: 'subscription',
    mode: 'subscription',
    priceCents: 4900,
    intervalLabel: '/ month',
    creditsIncluded: 5,
    targetPlan: 'PRO',
    grantsWhiteLabel: false,
    summary: 'Monthly recurring allowance for active deal teams and solo M&A advisors.',
    features: [
      '5 Audit Credits reset monthly',
      'Basic (1 credit) & Deep Diligence (2 credits) modes',
      'Full Markdown, CSV & Print PDF Memorandum exports',
    ],
  },
  {
    sku: 'BUSINESS_MONTHLY',
    name: 'Business Monthly',
    category: 'subscription',
    mode: 'subscription',
    priceCents: 10000,
    intervalLabel: '/ month',
    creditsIncluded: 0,
    targetPlan: 'BUSINESS',
    grantsWhiteLabel: false,
    summary: 'Unlimited deal room audits for boutique investment banks and PE firms.',
    features: [
      'Unlimited Basic & Deep M&A Audits (no credit cap)',
      'Priority multi-document diligence throughput',
      'PDF/Print exports & team seat entitlement enabled',
    ],
  },
  {
    sku: 'PACK_3',
    name: 'Starter Credit Pack',
    category: 'credit_pack',
    mode: 'payment',
    priceCents: 2000,
    intervalLabel: 'one-time',
    creditsIncluded: 3,
    targetPlan: 'NONE',
    grantsWhiteLabel: false,
    summary: 'Pay-as-you-go top-up for occasional diligence sprints ($6.67 / credit).',
    features: [
      '3 non-expiring Audit Credits',
      'Up to 3 Basic Audits or 1 Deep + 1 Basic Audit',
      'No recurring subscription required',
    ],
  },
  {
    sku: 'PACK_5',
    name: 'Audit Pack (5 Credits)',
    category: 'credit_pack',
    mode: 'payment',
    priceCents: 3200,
    intervalLabel: 'one-time',
    creditsIncluded: 5,
    targetPlan: 'NONE',
    grantsWhiteLabel: false,
    summary: 'Value pack for multi-target screening ($6.40 / credit).',
    features: [
      '5 non-expiring Audit Credits',
      'Covers 2 Deep Audits + 1 Basic Audit',
      'Instant balance top-up upon checkout',
    ],
  },
  {
    sku: 'PACK_20',
    name: 'Audit Pack (20 Credits)',
    category: 'credit_pack',
    mode: 'payment',
    priceCents: 11000,
    intervalLabel: 'one-time',
    creditsIncluded: 20,
    targetPlan: 'NONE',
    grantsWhiteLabel: false,
    summary: 'High-volume pay-per-use bundle for buy-side analysts ($5.50 / credit).',
    features: [
      '20 non-expiring Audit Credits',
      'Covers up to 10 Deep Diligence Audits',
      'Lowest pay-per-use unit rate',
    ],
  },
  {
    sku: 'ENTERPRISE_WHITE_LABEL',
    name: 'Custom Branding & White-Label',
    category: 'enterprise_addon',
    mode: 'payment',
    priceCents: 50000,
    intervalLabel: '/ year',
    creditsIncluded: 0,
    targetPlan: 'NONE',
    grantsWhiteLabel: true,
    summary: 'Brand exported audit memorandums and reports with your advisory firm name.',
    features: [
      'Custom firm letterhead on printed & Markdown reports',
      'Removes default platform attribution from exports',
      'Includes PDF/Print export entitlement',
    ],
  },
];

export function formatUsdCents(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  plan: PlanTier;
  creditBalance: number;
  stripeCustomerId?: string;
  subscriptionId?: string;
  lastStripeSessionId?: string;
  canExportPdf: boolean;
  canInviteTeam: boolean;
  hasWhiteLabel: boolean;
  whiteLabelBrandName?: string;
  totalAuditsRun: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CreditLedgerType =
  | 'SIGNUP_BONUS'
  | 'AUDIT_DEBIT'
  | 'CREDIT_PURCHASE'
  | 'SUBSCRIPTION_GRANT'
  | 'WALLET_DEPOSIT_APPROVED'
  | 'ADMIN_ADJUSTMENT';

export interface CreditLedgerEntry {
  id: string;
  userId: string;
  type: CreditLedgerType;
  creditsDelta: number;
  amountCents: number;
  description: string;
  auditType: 'BASIC' | 'DEEP' | 'NONE';
  referenceId: string;
  createdAtIso: string;
}

export interface SavedAuditRecord {
  id: string;
  userId: string;
  dealName: string;
  auditType: AuditType;
  creditsCharged: number;
  documentCount: number;
  redFlagCount: number;
  executiveVerdict: string;
  totalQuantifiedExposure: string;
  report: AuditReport;
  createdAtIso: string;
}

export interface MerchantWalletConfig {
  ownerEmail: string;
  businessName: string;
  payoutMethodLabel: string;
  cryptoWalletAddress: string;
  cryptoNetwork: string;
  paymentLinkUrl: string;
  payoutInstructions: string;
  updatedAtIso?: string;
}

export type DepositStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface DepositRequest {
  id: string;
  userId: string;
  userEmail: string;
  sku: CatalogSku;
  itemLabel: string;
  amountCents: number;
  creditsRequested: number;
  targetPlan: 'NONE' | 'PRO' | 'BUSINESS';
  grantsWhiteLabel: boolean;
  paymentReference: string;
  senderNote: string;
  status: DepositStatus;
  reviewedBy?: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface MerchantLedgerEntry {
  id: string;
  direction: 'INCOMING' | 'PAYOUT';
  source: 'STRIPE_CHECKOUT' | 'DIRECT_WALLET' | 'BANK_PAYOUT' | 'CRYPTO_WITHDRAWAL';
  amountCents: number;
  currency: 'USD';
  sku: string;
  description: string;
  payerUid: string;
  payerEmail: string;
  referenceId: string;
  destination: string;
  createdAtIso: string;
}

export interface BillingServerStatus {
  stripeConfigured: boolean;
  webhookConfigured: boolean;
  webhookUrl: string;
}

export interface VerifiedStripeSession {
  sessionId: string;
  sku: CatalogSku;
  itemLabel: string;
  amountCents: number;
  creditsGranted: number;
  targetPlan: 'NONE' | 'PRO' | 'BUSINESS';
  grantsWhiteLabel: boolean;
  stripeCustomerId: string;
  subscriptionId: string;
}
