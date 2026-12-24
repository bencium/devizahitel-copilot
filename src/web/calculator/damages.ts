import type { AmountEstimate, CalculatorResult, LoanFactSet } from '../types';
import { getHistoricalMnbRate, getLatestMnbRate, MNB_HALF_YEAR_BASE_RATES } from './mnbRates';

function parseIsoDate(iso: string): Date | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return Number.isNaN(d.getTime()) ? null : d;
}

function monthsBetween(start: Date, end: Date): number {
  const years = end.getUTCFullYear() - start.getUTCFullYear();
  const months = end.getUTCMonth() - start.getUTCMonth();
  const days = end.getUTCDate() - start.getUTCDate();
  return Math.max(0, years * 12 + months + (days >= 15 ? 1 : 0));
}

/**
 * Standard fixed-rate monthly annuity payment on principal K.
 */
export function computeMonthlyAnnuity(
  principalHuf: number,
  annualInterestRatePercent: number,
  termYears: number
): number {
  const n = Math.max(1, Math.round(termYears * 12));
  const r = annualInterestRatePercent / 100 / 12;
  if (r <= 0) return principalHuf / n;
  const factor = Math.pow(1 + r, n);
  return (principalHuf * (r * factor)) / (factor - 1);
}

/**
 * Simple statutory default interest under Ptk. 6:48 §:
 * Central bank base rate valid on the first day of each calendar half-year, from demandDate D to endDate.
 */
export function computeStatutoryDefaultInterest(
  principalAmountHuf: number,
  demandDateIso: string,
  asOfDate: Date = new Date()
): { interestHuf: number; daysTotal: number } {
  const start = parseIsoDate(demandDateIso);
  if (!start || principalAmountHuf <= 0 || start >= asOfDate) {
    return { interestHuf: 0, daysTotal: 0 };
  }

  let totalInterest = 0;
  let totalDays = 0;

  // Iterate over half-year periods overlapping [start, asOfDate]
  const startYear = start.getUTCFullYear();
  const endYear = asOfDate.getUTCFullYear();

  for (let year = startYear; year <= endYear; year++) {
    const halves = [
      { s: new Date(Date.UTC(year, 0, 1)), e: new Date(Date.UTC(year, 5, 30)), key: `${year}-01-01` },
      { s: new Date(Date.UTC(year, 6, 1)), e: new Date(Date.UTC(year, 11, 31)), key: `${year}-07-01` },
    ];
    for (const half of halves) {
      const segStart = start > half.s ? start : half.s;
      const segEnd = asOfDate < half.e ? asOfDate : half.e;
      if (segEnd <= segStart) continue;
      const days = Math.round((segEnd.getTime() - segStart.getTime()) / (1000 * 60 * 60 * 24));
      if (days <= 0) continue;

      const entry =
        MNB_HALF_YEAR_BASE_RATES.find((b) => b.start === half.key) ??
        (half.key < MNB_HALF_YEAR_BASE_RATES[0].start
          ? MNB_HALF_YEAR_BASE_RATES[0]
          : MNB_HALF_YEAR_BASE_RATES[MNB_HALF_YEAR_BASE_RATES.length - 1]);

      totalInterest += principalAmountHuf * (entry.ratePercent / 100) * (days / 365);
      totalDays += days;
    }
  }

  return { interestHuf: Math.round(totalInterest), daysTotal: totalDays };
}

/**
 * Honest 3-amount restitution calculator (spec P0.5 + P1.1).
 *
 * INVARIANTS:
 * - Never substitutes silent defaults (no 100k CHF, no 4.5%, no 20y, no 1.35x).
 * - If ANY required input is missing or unconfirmed, returns `ready: false` and `amounts: []`.
 * - Subtracts 2015 settlement refund ONLY if paid in cash; credited-to-balance refund changes nothing.
 * - Every returned amount carries `flag: 'BEST_GUESS'` and its formula in plain words.
 */
export function calculateRestitution(
  facts: LoanFactSet,
  asOfDate: Date = new Date()
): CalculatorResult {
  const missingOrUnconfirmed: CalculatorResult['missingOrUnconfirmed'] = [];

  const requiredKeys: Array<keyof LoanFactSet> = [
    'creditorName',
    'currency',
    'principalHuf',
    'contractDate',
    'interestRatePercent',
    'termYears',
    'totalPaidHuf',
    'settlementRefundMode',
  ];

  for (const key of requiredKeys) {
    const field = facts[key];
    const hasValue =
      field.value !== null &&
      field.value !== undefined &&
      field.value !== '' &&
      !(key === 'settlementRefundMode' && field.value === 'unknown');

    if (!hasValue) {
      missingOrUnconfirmed.push({ fieldKey: key, reason: 'missing' });
    } else if (!field.confirmed) {
      missingOrUnconfirmed.push({ fieldKey: key, reason: 'unconfirmed' });
    }
  }

  // If settlement refund was paid in cash, the exact cash amount is also required & confirmed
  if (facts.settlementRefundMode.value === 'cash' && facts.settlementRefundMode.confirmed) {
    if (facts.settlementRefundHuf.value === null || facts.settlementRefundHuf.value < 0) {
      missingOrUnconfirmed.push({ fieldKey: 'settlementRefundHuf', reason: 'missing' });
    } else if (!facts.settlementRefundHuf.confirmed) {
      missingOrUnconfirmed.push({ fieldKey: 'settlementRefundHuf', reason: 'unconfirmed' });
    }
  }

  const signingRate =
    facts.currency.value && facts.contractDate.value
      ? getHistoricalMnbRate(facts.currency.value, facts.contractDate.value)
      : null;
  const currentRate = facts.currency.value ? getLatestMnbRate(facts.currency.value) : null;

  if (missingOrUnconfirmed.length > 0) {
    return {
      ready: false,
      missingOrUnconfirmed,
      signingRate,
      currentRate,
      cashRefundAppliedHuf: 0,
      creditedRefundIgnoredHuf: 0,
      amounts: [],
      paidLessThanReceived: false,
    };
  }

  // All required inputs are present and user-confirmed
  const K = facts.principalHuf.value as number;
  const F = facts.totalPaidHuf.value as number;
  const interestRate = facts.interestRatePercent.value as number;
  const termYears = facts.termYears.value as number;
  const contractDateStr = facts.contractDate.value as string;
  const closingDateStr = facts.closingDate.confirmed ? facts.closingDate.value : null;
  const refundMode = facts.settlementRefundMode.value;
  const rawRefund = facts.settlementRefundHuf.value ?? 0;

  // 2015 settlement rule: subtract ONLY cash refund; credited-to-balance already reduced F
  const V = refundMode === 'cash' ? Math.max(0, rawRefund) : 0;
  const creditedRefundIgnoredHuf =
    refundMode === 'credited_to_balance' ? Math.max(0, rawRefund) : 0;

  const contractDate = parseIsoDate(contractDateStr) ?? asOfDate;
  const endDate = (closingDateStr ? parseIsoDate(closingDateStr) : null) ?? asOfDate;
  const totalScheduledMonths = Math.max(1, Math.round(termYears * 12));
  const elapsedMonths = Math.min(totalScheduledMonths, Math.max(1, monthsBetween(contractDate, endDate)));

  // Amount 1: Only the exchange-rate difference (Csak az árfolyamkülönbözet)
  const monthlyAnnuityAtSigningRate = computeMonthlyAnnuity(K, interestRate, termYears);
  const wouldHavePaidAtSigningRate = Math.round(monthlyAnnuityAtSigningRate * elapsedMonths);
  const amount1 = Math.max(0, Math.round(F - wouldHavePaidAtSigningRate - V));

  // Amount 2: Full restitution (Teljes visszatérítés): F - K - V
  const rawAmount2 = Math.round(F - K - V);
  const paidLessThanReceived = rawAmount2 < 0;
  const amount2 = paidLessThanReceived ? null : rawAmount2;

  const amounts: AmountEstimate[] = [
    {
      id: 'fx_difference',
      labelHu: '1. Csak az árfolyamkülönbözet',
      labelEn: '1. Only the exchange-rate difference',
      amountHuf: amount1,
      formulaWordsHu: `Összes befizetés (${F.toLocaleString('hu-HU')} Ft) − a szerződéskötéskori MNB-árfolyamon számított ${elapsedMonths} havi annuitás (${wouldHavePaidAtSigningRate.toLocaleString('hu-HU')} Ft) − készpénzben kapott 2015-ös elszámolási visszatérítés (${V.toLocaleString('hu-HU')} Ft). Soha nem kevesebb nullánál.`,
      formulaWordsEn: `Total paid in HUF (${F.toLocaleString('en-US')} HUF) minus ${elapsedMonths} months of annuity on disbursed principal at signing-day MNB rate (${wouldHavePaidAtSigningRate.toLocaleString('en-US')} HUF) minus 2015 cash settlement refund (${V.toLocaleString('en-US')} HUF). Never below zero.`,
      flag: 'BEST_GUESS',
    },
    {
      id: 'full_restitution',
      labelHu: '2. Teljes visszatérítés (eredeti állapot helyreállítása)',
      labelEn: '2. Full restitution (restoring original position)',
      amountHuf: amount2,
      formulaWordsHu: `Összes befizetés (${F.toLocaleString('hu-HU')} Ft) − ténylegesen folyósított forintösszeg (${K.toLocaleString('hu-HU')} Ft) − készpénzben kapott 2015-ös visszatérítés (${V.toLocaleString('hu-HU')} Ft).`,
      formulaWordsEn: `Total paid in HUF (${F.toLocaleString('en-US')} HUF) minus forint principal actually disbursed (${K.toLocaleString('en-US')} HUF) minus 2015 cash settlement refund (${V.toLocaleString('en-US')} HUF).`,
      noteHu: paidLessThanReceived
        ? 'Az eddigi befizetései kevesebbek, mint a folyósított összeg (a 2015-ös készpénzes visszatérítéssel együtt), ezért ennél a pontnál nem mutatunk visszakövetelhető összeget.'
        : undefined,
      noteEn: paidLessThanReceived
        ? 'You have paid less in total than the amount disbursed (accounting for any cash 2015 refund), so no claim amount is shown here.'
        : undefined,
      flag: 'BEST_GUESS',
    },
  ];

  // Amount 3: Full restitution + statutory default interest (Ptk. 6:48 §) — ONLY if demand date D is given & confirmed
  const demandDate = facts.demandDeliveryDate.confirmed ? facts.demandDeliveryDate.value : null;
  if (demandDate && amount2 !== null && amount2 > 0) {
    const { interestHuf, daysTotal } = computeStatutoryDefaultInterest(amount2, demandDate, asOfDate);
    const amount3 = amount2 + interestHuf;
    amounts.push({
      id: 'full_restitution_with_interest',
      labelHu: '3. Teljes visszatérítés késedelmi kamattal (Ptk. 6:48. §)',
      labelEn: '3. Full restitution with statutory default interest (Ptk. 6:48 §)',
      amountHuf: amount3,
      formulaWordsHu: `Teljes visszatérítés (${amount2.toLocaleString('hu-HU')} Ft) + egyszerű törvényes késedelmi kamat (${interestHuf.toLocaleString('hu-HU')} Ft, ${daysTotal} nap) a felszólítás kézbesítésétől (${demandDate}) az egyes naptári félévek első napján érvényes jegybanki alapkamattal.`,
      formulaWordsEn: `Full restitution (${amount2.toLocaleString('en-US')} HUF) + simple statutory default interest (${interestHuf.toLocaleString('en-US')} HUF over ${daysTotal} days) from written demand delivery (${demandDate}) using the MNB base rate on the first day of each calendar half-year.`,
      flag: 'BEST_GUESS',
    });
  }

  return {
    ready: true,
    missingOrUnconfirmed: [],
    signingRate,
    currentRate,
    cashRefundAppliedHuf: V,
    creditedRefundIgnoredHuf,
    amounts,
    paidLessThanReceived,
  };
}
