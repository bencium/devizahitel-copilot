import { describe, expect, it } from 'vitest';
import {
  calculateRestitution,
  computeStatutoryDefaultInterest,
} from '../calculator/damages';
import {
  getHistoricalMnbRate,
  STATUTORY_2015_CONVERSION_RATES,
} from '../calculator/mnbRates';
import { createEmptyFactSet } from '../llm/deterministic';
import type { LoanFactSet } from '../types';

function makeConfirmedFacts(overrides: Partial<LoanFactSet> = {}): LoanFactSet {
  const base = createEmptyFactSet();
  return {
    ...base,
    creditorName: { value: 'Erste Bank Hungary Zrt.', source: 'user', confirmed: true },
    currency: { value: 'CHF', source: 'user', confirmed: true },
    principalHuf: { value: 16_820_000, source: 'user', confirmed: true },
    contractDate: { value: '2007-06-15', source: 'user', confirmed: true },
    interestRatePercent: { value: 4.5, source: 'user', confirmed: true },
    termYears: { value: 20, source: 'user', confirmed: true },
    totalPaidHuf: { value: 28_000_000, source: 'user', confirmed: true },
    settlementRefundMode: { value: 'not_received', source: 'user', confirmed: true },
    ...overrides,
  };
}

describe('Historical MNB rates & honest 3-amount calculator (P0.5 + P1.1)', () => {
  it('looks up historical MNB rates 2004-2026 and Act LXXVII/2014 statutory conversion rates', () => {
    expect(getHistoricalMnbRate('CHF', '2007-06-15')).toBeCloseTo(168.2, 1);
    expect(getHistoricalMnbRate('EUR', '2007-06-15')).toBeCloseTo(245.9, 1);
    expect(getHistoricalMnbRate('CHF', '2026-12-01')).toBeGreaterThan(400);
    expect(STATUTORY_2015_CONVERSION_RATES.CHF).toBe(256.47);
    expect(STATUTORY_2015_CONVERSION_RATES.EUR).toBe(308.97);
  });

  it('refuses to show ANY forint amount when any required input is missing or unconfirmed', () => {
    // Missing everything
    const emptyRes = calculateRestitution(createEmptyFactSet());
    expect(emptyRes.ready).toBe(false);
    expect(emptyRes.amounts).toHaveLength(0);
    expect(emptyRes.missingOrUnconfirmed.length).toBeGreaterThanOrEqual(8);

    // Extracted but unconfirmed principalHuf
    const unconfirmed = makeConfirmedFacts({
      principalHuf: { value: 16_820_000, source: 'extracted', confirmed: false },
    });
    const res = calculateRestitution(unconfirmed);
    expect(res.ready).toBe(false);
    expect(res.amounts).toHaveLength(0);
    expect(res.missingOrUnconfirmed).toEqual([
      { fieldKey: 'principalHuf', reason: 'unconfirmed' },
    ]);
  });

  it('computes Amount 1 & Amount 2 with BEST_GUESS flags, and Amount 3 only when demand date D is given', () => {
    const asOf = new Date(Date.UTC(2026, 11, 24));
    const withoutD = calculateRestitution(makeConfirmedFacts(), asOf);

    expect(withoutD.ready).toBe(true);
    expect(withoutD.amounts).toHaveLength(2);
    expect(withoutD.amounts[0].id).toBe('fx_difference');
    expect(withoutD.amounts[0].flag).toBe('BEST_GUESS');
    expect(withoutD.amounts[1].id).toBe('full_restitution');
    expect(withoutD.amounts[1].amountHuf).toBe(28_000_000 - 16_820_000); // 11,180,000

    // With demand delivery date D -> Amount 3 appears
    const withD = calculateRestitution(
      makeConfirmedFacts({
        demandDeliveryDate: { value: '2025-07-01', source: 'user', confirmed: true },
      }),
      asOf
    );
    expect(withD.amounts).toHaveLength(3);
    expect(withD.amounts[2].id).toBe('full_restitution_with_interest');
    expect(withD.amounts[2].amountHuf!).toBeGreaterThan(withD.amounts[1].amountHuf!);
  });

  it('subtracts 2015 settlement refund ONLY if paid in cash; credited-to-balance changes nothing', () => {
    const asOf = new Date(Date.UTC(2026, 11, 24));
    const baseline = calculateRestitution(
      makeConfirmedFacts({
        demandDeliveryDate: { value: '2025-07-01', source: 'user', confirmed: true },
      }),
      asOf
    );

    const cashRefund = calculateRestitution(
      makeConfirmedFacts({
        demandDeliveryDate: { value: '2025-07-01', source: 'user', confirmed: true },
        settlementRefundMode: { value: 'cash', source: 'user', confirmed: true },
        settlementRefundHuf: { value: 1_000_000, source: 'user', confirmed: true },
      }),
      asOf
    );

    const creditedRefund = calculateRestitution(
      makeConfirmedFacts({
        demandDeliveryDate: { value: '2025-07-01', source: 'user', confirmed: true },
        settlementRefundMode: { value: 'credited_to_balance', source: 'user', confirmed: true },
        settlementRefundHuf: { value: 1_000_000, source: 'user', confirmed: true },
      }),
      asOf
    );

    // Cash refund reduces Amount 1, Amount 2, and Amount 3
    expect(cashRefund.amounts[0].amountHuf!).toBe(baseline.amounts[0].amountHuf! - 1_000_000);
    expect(cashRefund.amounts[1].amountHuf!).toBe(baseline.amounts[1].amountHuf! - 1_000_000);
    expect(cashRefund.amounts[2].amountHuf!).toBeLessThan(baseline.amounts[2].amountHuf!);

    // Credited-to-balance refund changes NOTHING
    expect(creditedRefund.amounts[0].amountHuf).toBe(baseline.amounts[0].amountHuf);
    expect(creditedRefund.amounts[1].amountHuf).toBe(baseline.amounts[1].amountHuf);
    expect(creditedRefund.amounts[2].amountHuf).toBe(baseline.amounts[2].amountHuf);
  });

  it('shows no claim amount for full restitution when borrower paid less than disbursed', () => {
    const res = calculateRestitution(
      makeConfirmedFacts({
        principalHuf: { value: 20_000_000, source: 'user', confirmed: true },
        totalPaidHuf: { value: 15_000_000, source: 'user', confirmed: true },
      })
    );
    expect(res.ready).toBe(true);
    expect(res.paidLessThanReceived).toBe(true);
    expect(res.amounts[1].amountHuf).toBeNull();
    expect(res.amounts[1].noteHu).toContain('kevesebbek');
  });

  it('computes half-yearly Ptk. 6:48 § statutory default interest accurately and fast (<50ms)', () => {
    const start = performance.now();
    const { interestHuf, daysTotal } = computeStatutoryDefaultInterest(
      10_000_000,
      '2025-01-01',
      new Date(Date.UTC(2026, 0, 1))
    );
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(50);
    expect(daysTotal).toBeGreaterThanOrEqual(360);
    // 2025 base rate was 6.5% -> ~650,000 Ft
    expect(interestHuf).toBeGreaterThan(600_000);
    expect(interestHuf).toBeLessThan(700_000);
  });
});
