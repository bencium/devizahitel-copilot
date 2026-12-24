import { z } from 'zod';

/**
 * Strict Zod extraction schema for local LLM & deterministic analysis.
 * IMPORTANT (Spec P0.5): NO caseStrengthPercent, NO strength labels, NO traffic light!
 */
export const ExtractedQuoteSchema = z.object({
  category: z.enum([
    'fx_risk_disclosure',
    'exchange_rate_spread',
    'unilateral_modification',
    'debt_assignment',
    'enforcement_without_review',
    'limitation_defense',
    'settlement_2015',
    'post_foreclosure_residual',
    'dont_sign_trap',
  ]),
  quote: z.string().min(3),
  sourceFile: z.string(),
  pageNumber: z.number().int().positive().nullable(),
});

export const ChunkExtractionSchema = z.object({
  creditorName: z.string().nullable().default(null),
  creditorType: z.enum(['original_bank', 'debt_collector', 'unknown']).default('unknown'),
  currency: z.enum(['CHF', 'EUR', 'USD', 'JPY', 'HUF']).nullable().default(null),
  loanAmountFx: z.number().positive().nullable().default(null),
  principalHuf: z.number().positive().nullable().default(null),
  contractDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .default(null),
  interestRatePercent: z.number().min(0).max(50).nullable().default(null),
  termYears: z.number().min(1).max(45).nullable().default(null),
  totalPaidHuf: z.number().positive().nullable().default(null),
  conversionDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .default(null),
  settlementRefundHuf: z.number().min(0).nullable().default(null),
  settlementRefundMode: z
    .enum(['cash', 'credited_to_balance', 'not_received', 'unknown'])
    .default('unknown'),
  contractNumber: z.string().nullable().default(null),
  courtCaseNumber: z.string().nullable().default(null),
  bailiffCaseNumber: z.string().nullable().default(null),
  fxDisclosureQuality: z
    .enum(['worked_example_present', 'generic_warning_only', 'missing', 'unknown'])
    .default('unknown'),
  enforcementDetected: z.boolean().default(false),
  postForeclosureResidualDebt: z.boolean().default(false),
  dontSignDocumentDetected: z.boolean().default(false),
  verbatimQuotes: z.array(ExtractedQuoteSchema).default([]),
});

export type ChunkExtraction = z.infer<typeof ChunkExtractionSchema>;
