import { describe, expect, it } from 'vitest';
import { renderOfficialDocument } from '../documents/templates';
import { buildDocxBlob } from '../documents/exporter';
import { calculateRestitution } from '../calculator/damages';
import { createEmptyFactSet } from '../llm/deterministic';
import { createEmptyVault } from '../pii/detector';
import { DATED_DISCLAIMER, FLAGS, MNB_FIVE_YEAR_NOTE } from '../i18n/strings';
import { BKFSZ_LINKS, OFFICIAL_ADDRESSES, OFFICIAL_HELP_PORTALS } from '../legal/corpus';
import { ChunkExtractionSchema } from '../llm/schema';
import type { AnalysisRecord, CaseRecord } from '../types';

const sampleCase: CaseRecord = {
  id: 'case-1',
  title: 'Teszt ügy',
  createdAt: '2026-12-24T00:00:00Z',
  updatedAt: '2026-12-24T00:00:00Z',
  mode: 'lawyer',
  status: 'analyzed',
  tags: [],
  customRedactions: [],
};

describe('Source-based official forms, flags, DOCX export & schema invariants (P1.3)', () => {
  it('omits all forint figures when required inputs are unconfirmed', () => {
    const emptyFacts = createEmptyFactSet();
    const calc = calculateRestitution(emptyFacts);
    expect(calc.ready).toBe(false);

    const rendered = renderOfficialDocument({
      templateId: 'lawyer_summary',
      caseRecord: sampleCase,
      analysis: null,
      calc,
      uploadedDocs: [],
      vault: createEmptyVault(),
      deAnonymizeLocally: false,
      includeLimitationRebuttal: false,
      includeAiSuggestedReason: false,
    });

    expect(rendered.contentText).toContain(DATED_DISCLAIMER.hu);
    expect(rendered.contentText).toContain(DATED_DISCLAIMER.en);
    expect(rendered.contentText).not.toMatch(/\d{1,3}(?:[\s.]\d{3})+\s*Ft/);
  });

  it('uses verified Dec 2026 MNB/PBT addresses, 5-year note, and never lists BKFSZ as help contact', () => {
    expect(OFFICIAL_ADDRESSES.mnbCustomerService).toBe('1122 Budapest, Krisztina krt. 6.');
    expect(OFFICIAL_ADDRESSES.mnbPostal).toBe('1534 Budapest BKKP Pf. 777');
    expect(OFFICIAL_ADDRESSES.pbtPostal).toBe('1525 Budapest, Pf. 172');
    expect(OFFICIAL_HELP_PORTALS.every((p) => !p.url.includes('bankikarosult'))).toBe(true);
    expect(BKFSZ_LINKS.originalBank.url).toContain('Tisztelt-Hitelezo-nyomtatvany.pdf');
    expect(BKFSZ_LINKS.debtCollector.url).toContain('Tisztelt-Engedmenyes-nyomtatvany.pdf');

    const mnbDoc = renderOfficialDocument({
      templateId: 'mnb_request',
      caseRecord: sampleCase,
      analysis: null,
      calc: calculateRestitution(createEmptyFactSet()),
      uploadedDocs: [],
      vault: createEmptyVault(),
      deAnonymizeLocally: false,
      includeLimitationRebuttal: false,
      includeAiSuggestedReason: false,
    });
    expect(mnbDoc.contentText).toContain('1122 Budapest, Krisztina krt. 6.');
    expect(mnbDoc.contentText).not.toContain('Krisztina krt. 39');
    expect(mnbDoc.contentText).toContain(MNB_FIVE_YEAR_NOTE.hu);
  });

  it('flags [AI-WRITTEN] text and [BEST GUESS] amounts and exports a valid .docx Blob with HU diacritics', async () => {
    const confirmedFacts = createEmptyFactSet();
    confirmedFacts.creditorName = { value: 'OTP Bank Nyrt.', source: 'user', confirmed: true };
    confirmedFacts.currency = { value: 'CHF', source: 'user', confirmed: true };
    confirmedFacts.principalHuf = { value: 15_000_000, source: 'user', confirmed: true };
    confirmedFacts.contractDate = { value: '2007-06-15', source: 'user', confirmed: true };
    confirmedFacts.interestRatePercent = { value: 4.5, source: 'user', confirmed: true };
    confirmedFacts.termYears = { value: 20, source: 'user', confirmed: true };
    confirmedFacts.totalPaidHuf = { value: 24_000_000, source: 'user', confirmed: true };
    confirmedFacts.settlementRefundMode = { value: 'not_received', source: 'user', confirmed: true };

    const analysis: AnalysisRecord = {
      id: 'an-1',
      caseId: 'case-1',
      createdAt: '2026-12-24T00:00:00Z',
      engineUsed: 'deterministic',
      anonymizedText: '',
      facts: confirmedFacts,
      fxDisclosureQuality: 'missing',
      enforcementDetected: true,
      postForeclosureResidualDebt: false,
      dontSignDocumentDetected: false,
      dontSignMatches: [],
      limitationRebuttalApplicable: true,
      findings: [],
      chunkCount: 1,
      totalCharsAnalyzed: 500,
    };

    const calc = calculateRestitution(confirmedFacts);
    const rendered = renderOfficialDocument({
      templateId: 'court_claim',
      caseRecord: sampleCase,
      analysis,
      calc,
      uploadedDocs: [],
      vault: createEmptyVault(),
      deAnonymizeLocally: false,
      includeLimitationRebuttal: true,
      includeAiSuggestedReason: true,
    });

    expect(rendered.includesAiText).toBe(true);
    expect(rendered.contentText).toContain(FLAGS.AI_WRITTEN.hu);
    expect(rendered.contentText).toContain(FLAGS.BEST_GUESS.hu);
    expect(rendered.contentText).toContain('17/2020. (XII. 23.) IM rendelet 13. melléklete');
    expect(rendered.contentText).toContain('3 millió Ft');

    const docxBlob = await buildDocxBlob(rendered.title, rendered.contentText);
    expect(docxBlob.size).toBeGreaterThan(2000);
    // DOCX is a ZIP archive starting with PK\x03\x04 (read via FileReader for jsdom compatibility)
    const buf = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(docxBlob);
    });
    const header = new Uint8Array(buf.slice(0, 4));
    expect(header[0]).toBe(0x50); // P
    expect(header[1]).toBe(0x4b); // K
  });

  it('extraction Zod schema contains zero caseStrengthPercent or strength labels', () => {
    const keys = Object.keys(ChunkExtractionSchema.shape);
    expect(keys).not.toContain('caseStrengthPercent');
    expect(keys).not.toContain('caseStrength');
    expect(keys).not.toContain('winProbability');
  });
});
