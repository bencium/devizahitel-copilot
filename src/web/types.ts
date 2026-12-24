export type AppMode = 'victim' | 'lawyer';
export type Language = 'hu' | 'en';
export type Currency = 'CHF' | 'EUR' | 'USD' | 'JPY' | 'HUF';
export type CreditorType = 'original_bank' | 'debt_collector' | 'unknown';
export type ExtractionMethod = 'native' | 'local-ocr' | 'hybrid' | 'text' | 'email';
export type FieldSource = 'extracted' | 'user' | 'missing';

export interface TrackedField<T> {
  value: T | null;
  source: FieldSource;
  confirmed: boolean;
  sourceFile?: string;
  sourcePage?: number;
  rawSnippet?: string;
}

export type SettlementRefundMode = 'cash' | 'credited_to_balance' | 'not_received' | 'unknown';

export type ViolationCategory =
  | 'fx_risk_disclosure'
  | 'exchange_rate_spread'
  | 'unilateral_modification'
  | 'debt_assignment'
  | 'enforcement_without_review'
  | 'limitation_defense'
  | 'settlement_2015'
  | 'post_foreclosure_residual'
  | 'dont_sign_trap';

export interface DocumentPage {
  pageNumber: number;
  text: string;
  method: 'native' | 'local-ocr' | 'text' | 'email';
}

export interface UploadedDoc {
  id: string;
  caseId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  isPhotoBackup: boolean;
  uploadedAt: string;
  extractionMethod: ExtractionMethod;
  pageCount: number;
  pages: DocumentPage[];
  fullText: string;
  status: 'queued' | 'extracting' | 'done' | 'error' | 'cancelled';
  errorMessage?: string;
}

export type PiiCategory =
  | 'NAME'
  | 'MOTHERS_NAME'
  | 'BIRTH_INFO'
  | 'PERSONAL_ID'
  | 'ADDRESS_CARD'
  | 'TAJ'
  | 'TAX_ID'
  | 'PHONE'
  | 'EMAIL'
  | 'BANK_ACCOUNT'
  | 'ADDRESS'
  | 'CONTRACT_NO'
  | 'CUSTOM';

export interface PiiEntity {
  id: string;
  category: PiiCategory;
  original: string;
  placeholder: string;
  start: number;
  end: number;
  redacted: boolean;
}

export interface PiiVault {
  placeholderToOriginal: Record<string, string>;
  originalToPlaceholder: Record<string, string>;
}

export interface FindingItem {
  id: string;
  category: ViolationCategory;
  titleHu: string;
  titleEn: string;
  plainSummaryHu: string;
  plainSummaryEn: string;
  verbatimQuote: string;
  sourceFile: string;
  pageNumber: number | null;
  citations: string[];
  lawyerNote?: string;
}

export type FxDisclosureQuality =
  | 'worked_example_present'
  | 'generic_warning_only'
  | 'missing'
  | 'unknown';

export interface LoanFactSet {
  creditorName: TrackedField<string>;
  creditorType: TrackedField<CreditorType>;
  currency: TrackedField<Currency>;
  loanAmountFx: TrackedField<number>;
  principalHuf: TrackedField<number>;
  contractDate: TrackedField<string>; // YYYY-MM-DD
  interestRatePercent: TrackedField<number>;
  termYears: TrackedField<number>;
  totalPaidHuf: TrackedField<number>;
  conversionDate: TrackedField<string>; // YYYY-MM-DD (optional, e.g., 2015-02-01)
  closingDate: TrackedField<string>; // YYYY-MM-DD (optional if closed/terminated)
  settlementRefundMode: TrackedField<SettlementRefundMode>;
  settlementRefundHuf: TrackedField<number>;
  demandDeliveryDate: TrackedField<string>; // D (optional YYYY-MM-DD)
  contractNumber: TrackedField<string>;
  courtCaseNumber: TrackedField<string>;
  bailiffCaseNumber: TrackedField<string>;
  borrowerRole: TrackedField<BorrowerRole>;
}

export type BorrowerRole =
  | 'ados'
  | 'adostars'
  | 'keszfizeto_kezes'
  | 'zalogkotelezett'
  | 'orokos';

export type LoanStatusAnswer =
  | 'still_paying'
  | 'converted_2015'
  | 'terminated'
  | 'assigned_to_collector'
  | 'under_enforcement'
  | 'post_foreclosure_residual'
  | 'repaid_or_refinanced';

export type PaperAvailability =
  | 'contract'
  | 'settlement_2015'
  | 'payment_history'
  | 'termination_letter'
  | 'assignment_notice'
  | 'enforcement_papers'
  | 'none';

export interface GuidedStartAnswers {
  loanStatus: LoanStatusAnswer | null;
  borrowerRole: BorrowerRole | null;
  papersHave: PaperAvailability[];
  completedAt?: string;
}

export interface AnalysisRecord {
  id: string;
  caseId: string;
  createdAt: string;
  engineUsed: 'deterministic' | 'webgpu' | 'ollama';
  modelId?: string;
  anonymizedText: string;
  facts: LoanFactSet;
  fxDisclosureQuality: FxDisclosureQuality;
  enforcementDetected: boolean;
  postForeclosureResidualDebt: boolean;
  dontSignDocumentDetected: boolean;
  dontSignMatches: Array<{ label: string; quote: string; sourceFile: string; pageNumber: number | null }>;
  limitationRebuttalApplicable: boolean;
  findings: FindingItem[];
  chunkCount: number;
  totalCharsAnalyzed: number;
}

export interface AmountEstimate {
  id: 'fx_difference' | 'full_restitution' | 'full_restitution_with_interest';
  labelHu: string;
  labelEn: string;
  amountHuf: number | null;
  formulaWordsHu: string;
  formulaWordsEn: string;
  noteHu?: string;
  noteEn?: string;
  flag: 'BEST_GUESS';
}

export interface CalculatorResult {
  ready: boolean;
  missingOrUnconfirmed: Array<{
    fieldKey: keyof LoanFactSet;
    reason: 'missing' | 'unconfirmed';
  }>;
  signingRate: number | null;
  currentRate: number | null;
  cashRefundAppliedHuf: number;
  creditedRefundIgnoredHuf: number;
  amounts: AmountEstimate[];
  paidLessThanReceived: boolean;
}

export type DocumentTemplateId =
  | 'bank_complaint'
  | 'mnb_request'
  | 'pbt_request'
  | 'lawyer_summary'
  | 'enforcement_stay'
  | 'court_claim';

export interface GeneratedDocumentRecord {
  id: string;
  caseId: string;
  templateId: DocumentTemplateId;
  title: string;
  createdAt: string;
  contentText: string;
  includesAiText: boolean;
  deAnonymized: boolean;
  sourceFormCitation: string;
}

export interface CaseRecord {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  mode: AppMode;
  status: 'draft' | 'analyzed' | 'documents_ready' | 'archived';
  tags: string[];
  guidedAnswers?: GuidedStartAnswers;
  customRedactions: string[];
  /** Optional confirmed personal contact info entered by user locally (never sent anywhere) */
  localApplicant?: {
    fullName?: string;
    address?: string;
    email?: string;
    phone?: string;
  };
}

export interface DeviceCapabilities {
  hasWebGPU: boolean;
  gpuAdapterName?: string;
  deviceMemoryGb?: number;
  isSmallOrTouchScreen: boolean;
  supportsOPFS: boolean;
}

export interface LocalModelOption {
  id: string;
  label: string;
  vendor: string;
  tier: 'deterministic' | 'standard' | 'lite' | 'ollama';
  approxVramGb: number;
  descriptionHu: string;
  descriptionEn: string;
}
