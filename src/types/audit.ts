export type DocumentCategory = 'pitch_deck' | 'financials' | 'legal' | 'other';

export interface DealDocument {
  id: string;
  name: string;
  category: DocumentCategory;
  mimeType: string;
  sizeBytes: number;
  contentText?: string;
  base64Data?: string;
  addedAt: string;
  source: 'upload' | 'paste' | 'sample';
}

export type RedFlagCategory =
  | 'Legal Liability'
  | 'Missing Signature'
  | 'Inconsistent Revenue Reporting'
  | 'IP & Ownership'
  | 'Governance & Tax'
  | 'Customer Concentration';

export type RedFlagSeverity = 'Critical' | 'High' | 'Medium' | 'Low';

export interface RedFlagItem {
  id: string;
  title: string;
  category: RedFlagCategory;
  severity: RedFlagSeverity;
  sourceDocument: string;
  locationCitation: string;
  evidenceExcerpt: string;
  financialImpact: string;
  analysis: string;
  recommendedAction: string;
}

export type ComparisonStatus =
  | 'Material Misstatement'
  | 'Aggressive Presentation'
  | 'Timing Difference'
  | 'Unverified Claim'
  | 'Verified Match';

export interface DeckFinancialComparison {
  id: string;
  metric: string;
  pitchDeckClaim: string;
  pitchDeckSource: string;
  financialActual: string;
  financialSource: string;
  variance: string;
  status: ComparisonStatus;
  auditorCommentary: string;
}

export interface InformationRequestItem {
  id: string;
  item: string;
  priority: 'Closing Blocker' | 'Pre-Signing' | 'Post-Closing';
  owner: string;
  rationale: string;
}

export type ExecutiveVerdict =
  | 'Proceed with Price Adjustment & Indemnities'
  | 'Pause Pending Cure of Blockers'
  | 'Standard Conditions Apply'
  | 'High Risk — Recommend Walk-Away Review';

export interface AuditReport {
  dealName: string;
  auditedAt: string;
  documentsAnalyzed: string[];
  executiveVerdict: ExecutiveVerdict;
  executiveSummary: string;
  valuationImpactSummary: string;
  totalQuantifiedExposure: string;
  redFlags: RedFlagItem[];
  deckVsFinancials: DeckFinancialComparison[];
  informationRequestList: InformationRequestItem[];
}

export interface SavedAuditSession {
  id: string;
  dealName: string;
  savedAt: string;
  documentCount: number;
  report: AuditReport;
}

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  pitch_deck: 'Pitch Deck',
  financials: 'Financials',
  legal: 'Legal & Governance',
  other: 'Commercial / Other',
};
