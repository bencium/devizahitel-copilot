import { describe, expect, it } from 'vitest';
import {
  applyRedactions,
  deAnonymizeText,
  detectHungarianPii,
} from '../pii/detector';

describe('Hungarian PII detector & local vault (P0.2)', () => {
  it('detects expanded Hungarian PII categories accurately', () => {
    const sample = `
      Adós: Kovács János
      Anyja neve: Szabó Mária
      Születési hely, idő: Budapest, 1978.04.12.
      Személyi igazolvány: 123456AB
      Lakcímkártya: 654321CD
      TAJ szám: 123-456-788
      Adóazonosító jel: 8345678901
      Lakcím: 1117 Budapest, Fehérvári út 42.
      Telefon: +36 30 555 1234
      E-mail: janos.kovacs@example.hu
      Bankszámla: 11773016-12345678-00000000
      Szerződésszám: CHF-2007/998877
    `;

    const { entities, vault } = detectHungarianPii(sample, ['Kovács-Építő']);
    const categories = new Set(entities.map((e) => e.category));

    expect(categories.has('NAME')).toBe(true);
    expect(categories.has('MOTHERS_NAME')).toBe(true);
    expect(categories.has('BIRTH_INFO')).toBe(true);
    expect(categories.has('PERSONAL_ID')).toBe(true);
    expect(categories.has('ADDRESS_CARD')).toBe(true);
    expect(categories.has('TAJ')).toBe(true);
    expect(categories.has('TAX_ID')).toBe(true);
    expect(categories.has('ADDRESS')).toBe(true);
    expect(categories.has('PHONE')).toBe(true);
    expect(categories.has('EMAIL')).toBe(true);
    expect(categories.has('BANK_ACCOUNT')).toBe(true);
    expect(categories.has('CONTRACT_NO')).toBe(true);

    const masked = applyRedactions(sample, entities);
    expect(masked).not.toContain('Kovács János');
    expect(masked).not.toContain('Szabó Mária');
    expect(masked).not.toContain('123456AB');
    expect(masked).not.toContain('8345678901');
    expect(masked).toContain('[BORROWER_1]');
    expect(masked).toContain('[MOTHERS_NAME_1]');

    // Reversible local vault restores exact originals
    const restored = deAnonymizeText(masked, vault);
    expect(restored).toContain('Kovács János');
    expect(restored).toContain('Szabó Mária');
    expect(restored).toContain('8345678901');
  });

  it('guards against false positives (corporate adószám, bank names, MNB public address)', () => {
    const sample = `
      Hitelező: OTP Bank Nyrt.
      Adószám: 10537914-4-44
      Címzett: Magyar Nemzeti Bank, 1122 Budapest, Krisztina krt. 6.
      Kölcsön összege: 100 000 000 Ft
    `;

    const { entities } = detectHungarianPii(sample);
    const originals = entities.map((e) => e.original);

    expect(originals).not.toContain('OTP Bank Nyrt.');
    expect(originals.some((o) => o.includes('10537914'))).toBe(false);
    expect(originals.some((o) => o.includes('Krisztina krt. 6'))).toBe(false);
    expect(originals.some((o) => o.includes('100 000 000'))).toBe(false);
  });

  it('masks every occurrence of custom user-added words across documents', () => {
    const text = 'Tóth Gergely aláírta a levelet. Később TÓTH GERGELY befizette a részletet.';
    const { entities } = detectHungarianPii(text, ['Tóth Gergely']);
    const masked = applyRedactions(text, entities);
    expect(masked.toLowerCase()).not.toContain('tóth gergely');
    expect(masked).toContain('[REDACTED_1]');
  });
});
