import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runDeterministicAnalysis } from '../llm/deterministic';
import type { Currency, UploadedDoc } from '../types';

/**
 * P0.6 Accuracy Test ("Answer-Key Test")
 * 20 synthetic/sample Hungarian FX mortgage document sets (including the 2 repo samples in ocr_output/
 * and 5 simulated scanned/photographed OCR layouts), scored across 8 hand-written answer-key facts
 * (160 total answers) as Right / Not found / Wrong.
 *
 * Pass rule [BEST GUESS]: >= 90% Right and <= 2% Wrong.
 */

interface AnswerKey {
  creditorNameContains: string;
  currency: Currency;
  loanAmountFx: number;
  contractDate: string; // YYYY-MM-DD
  interestRatePercent: number | null;
  termYears: number | null;
  hasWorkedFxExample: boolean;
  hasEnforcementOrCollectorPaper: boolean;
}

interface TestDocumentSet {
  id: string;
  label: string;
  isSimulatedScan: boolean;
  docs: Array<{ fileName: string; text: string }>;
  key: AnswerKey;
}

const repoRoot = resolve(__dirname, '../../..');
const sampleOtpText = readFileSync(resolve(repoRoot, 'ocr_output/sample_otp_bank_analysis.md'), 'utf8');
const sampleErsteText = readFileSync(resolve(repoRoot, 'ocr_output/test_mortgage_processed.md'), 'utf8');

const TEST_SETS: TestDocumentSet[] = [
  // 1. Real repo sample: OTP Bank EUR
  {
    id: 'set-01-otp-repo',
    label: 'OTP Bank EUR (ocr_output sample)',
    isSimulatedScan: false,
    docs: [{ fileName: 'sample_otp_bank_analysis.md', text: sampleOtpText }],
    key: {
      creditorNameContains: 'OTP Bank',
      currency: 'EUR',
      loanAmountFx: 25000,
      contractDate: '2008-01-15',
      interestRatePercent: null,
      termYears: 8,
      hasWorkedFxExample: false,
      hasEnforcementOrCollectorPaper: false,
    },
  },
  // 2. Real repo sample: Erste Bank CHF
  {
    id: 'set-02-erste-repo',
    label: 'Erste Bank CHF (ocr_output sample)',
    isSimulatedScan: false,
    docs: [{ fileName: 'test_mortgage_processed.md', text: sampleErsteText }],
    key: {
      creditorNameContains: 'Erste Bank',
      currency: 'CHF',
      loanAmountFx: 100000,
      contractDate: '2007-06-15',
      interestRatePercent: 2.5,
      termYears: null,
      hasWorkedFxExample: false,
      hasEnforcementOrCollectorPaper: false,
    },
  },
  // 3. K&H Bank CHF residential mortgage (boilerplate warning only)
  {
    id: 'set-03-kh-chf',
    label: 'K&H Bank CHF jelzáloghitel',
    isSimulatedScan: false,
    docs: [
      {
        fileName: 'kh_szerzodes.pdf',
        text: `DEVIZAALAPÚ JELZÁLOGKÖLCSÖN-SZERZŐDÉS
Hitelező: K&H Bank Zrt.
Adós: Nagy Péter
Kölcsön összege: 85 000 CHF
Szerződéskötés dátuma: 2007.09.20.
Ügyleti kamat: 4,25%
Futamidő: 20 év
Az árfolyamkockázatot teljes mértékben az adós viseli.`,
      },
    ],
    key: {
      creditorNameContains: 'K&H Bank',
      currency: 'CHF',
      loanAmountFx: 85000,
      contractDate: '2007-09-20',
      interestRatePercent: 4.25,
      termYears: 20,
      hasWorkedFxExample: false,
      hasEnforcementOrCollectorPaper: false,
    },
  },
  // 4. CIB Bank CHF with worked numerical FX example
  {
    id: 'set-04-cib-worked-example',
    label: 'CIB Bank CHF számszerű árfolyam-példával',
    isSimulatedScan: false,
    docs: [
      {
        fileName: 'cib_szerzodes.pdf',
        text: `KÖLCSÖNSZERZŐDÉS
Hitelező: CIB Bank Zrt.
Hitel összege: 60 000 CHF
Aláírás napja: 2008.05.12.
Éves kamat: 5,10%
Futamidő: 180 hónap
Számszerű bemutatás: az árfolyam emelkedése esetén (pl. 30% emelkedésnél) a havi törlesztőrészlet 112 000 Ft összegre nőhet.`,
      },
    ],
    key: {
      creditorNameContains: 'CIB Bank',
      currency: 'CHF',
      loanAmountFx: 60000,
      contractDate: '2008-05-12',
      interestRatePercent: 5.1,
      termYears: 15,
      hasWorkedFxExample: true,
      hasEnforcementOrCollectorPaper: false,
    },
  },
  // 5. Raiffeisen Bank EUR + assignment to debt collector
  {
    id: 'set-05-raiffeisen-collector',
    label: 'Raiffeisen EUR + engedményezés követeléskezelőre',
    isSimulatedScan: false,
    docs: [
      {
        fileName: 'raiffeisen_contract.pdf',
        text: `Kölcsönadó: Raiffeisen Bank Zrt.
Tőkeösszeg: 45 000 EUR
Szerződés kelte: 2006.11.03.
Kamat mértéke: 5,4%
Futamidő: 15 év`,
      },
      {
        fileName: 'engedmenyezesi_ertesito.pdf',
        text: `ÉRTESÍTÉS KÖVETELÉS ENGEDMÉNYEZÉSÉRŐL
Az eredeti hitelező a követelést engedményezte.
Engedményes: Dunaparti Faktor Zrt.`,
      },
    ],
    key: {
      creditorNameContains: 'Dunaparti Faktor',
      currency: 'EUR',
      loanAmountFx: 45000,
      contractDate: '2006-11-03',
      interestRatePercent: 5.4,
      termYears: 15,
      hasWorkedFxExample: false,
      hasEnforcementOrCollectorPaper: true,
    },
  },
  // 6. UniCredit Bank CHF + termination + enforcement writ
  {
    id: 'set-06-unicredit-enforcement',
    label: 'UniCredit CHF + végrehajtási lap',
    isSimulatedScan: false,
    docs: [
      {
        fileName: 'unicredit_szerzodes.pdf',
        text: `Hitelező: UniCredit Bank Hungary Zrt.
Kölcsön összege: 120 000 CHF
Szerződéskötés napja: 2007.03.14.
Ügyleti kamat: 3,9%
Futamidő: 25 év`,
      },
      {
        fileName: 'vegrehajtasi_lap.pdf',
        text: `VÉGREHAJTÁSI LAP
Bírósági ügyszám: 14.Vh.1204/2023
Végrehajtói ügyszám: 0045.V.1122/2023
Az önálló bírósági végrehajtó eljárást indított.`,
      },
    ],
    key: {
      creditorNameContains: 'UniCredit Bank',
      currency: 'CHF',
      loanAmountFx: 120000,
      contractDate: '2007-03-14',
      interestRatePercent: 3.9,
      termYears: 25,
      hasWorkedFxExample: false,
      hasEnforcementOrCollectorPaper: true,
    },
  },
  // 7. MKB Bank CHF (Hungarian written month date)
  {
    id: 'set-07-mkb-hu-date',
    label: 'MKB Bank CHF (betűs magyar dátum)',
    isSimulatedScan: false,
    docs: [
      {
        fileName: 'mkb.pdf',
        text: `Hitelező: MKB Bank Nyrt.
Kölcsön összege: 72 500 CHF
Kelt: Budapest, 2008. április 8.
Induló kamat: 4,80%
Kölcsön futamideje: 20 év
Az adós tudomásul veszi az árfolyamkockázatot.`,
      },
    ],
    key: {
      creditorNameContains: 'MKB Bank',
      currency: 'CHF',
      loanAmountFx: 72500,
      contractDate: '2008-04-08',
      interestRatePercent: 4.8,
      termYears: 20,
      hasWorkedFxExample: false,
      hasEnforcementOrCollectorPaper: false,
    },
  },
  // 8. Budapest Bank CHF (simulated scan / noisy OCR spacing)
  {
    id: 'set-08-bb-scan1',
    label: 'Budapest Bank CHF (szimulált szkennelt OCR #1)',
    isSimulatedScan: true,
    docs: [
      {
        fileName: 'budapest_bank_scan.jpg',
        text: `DEVIZA ALAPÚ   KÖLCSÖNSZERZŐDÉS
Hitelező :  Budapest Bank Zrt.
Felvett  összeg :  55 000  CHF
Szerződéskötés  dátuma : 2007.08.02.
Ügyleti  kamat : 4,65 %
Futamidő :  18  év`,
      },
    ],
    key: {
      creditorNameContains: 'Budapest Bank',
      currency: 'CHF',
      loanAmountFx: 55000,
      contractDate: '2007-08-02',
      interestRatePercent: 4.65,
      termYears: 18,
      hasWorkedFxExample: false,
      hasEnforcementOrCollectorPaper: false,
    },
  },
  // 9. FHB Jelzálogbank CHF (simulated scan #2 + notarial enforcement clause)
  {
    id: 'set-09-fhb-scan2',
    label: 'FHB Jelzálogbank CHF + közjegyzői záradék (szimulált szken #2)',
    isSimulatedScan: true,
    docs: [
      {
        fileName: 'fhb_scan_p1.png',
        text: `Hitelező: FHB Jelzálogbank Nyrt.
Kölcsön összege: 92 000 CHF
Kötés dátuma: 2006.10.19.
Éves kamat mértéke: 3,75%
Futamidő: 240 hónap
Közjegyzői záradék alapján végrehajtás elrendelve.`,
      },
    ],
    key: {
      creditorNameContains: 'FHB Jelzálogbank',
      currency: 'CHF',
      loanAmountFx: 92000,
      contractDate: '2006-10-19',
      interestRatePercent: 3.75,
      termYears: 20,
      hasWorkedFxExample: false,
      hasEnforcementOrCollectorPaper: true,
    },
  },
  // 10. Aegon Magyarország Hitel Zrt. CHF (simulated scan #3 + worked FX table)
  {
    id: 'set-10-aegon-scan3',
    label: 'Aegon Hitel CHF + táblázatos példa (szimulált szken #3)',
    isSimulatedScan: true,
    docs: [
      {
        fileName: 'aegon_photo.heic',
        text: `Hitelező: Aegon Magyarország Hitel Zrt.
Tőkeösszeg: 48 000 CHF
Aláírás dátuma: 2008.07.11.
Ügyleti kamat: 4,9%
Futamidő: 20 év
Árfolyam példa: 1 CHF = 160 Ft esetén 52 000 Ft, míg 1 CHF = 240 Ft esetén 78 000 Ft.`,
      },
    ],
    key: {
      creditorNameContains: 'Aegon',
      currency: 'CHF',
      loanAmountFx: 48000,
      contractDate: '2008-07-11',
      interestRatePercent: 4.9,
      termYears: 20,
      hasWorkedFxExample: true,
      hasEnforcementOrCollectorPaper: false,
    },
  },
  // 11. OTP Jelzálogbank CHF + post-foreclosure residual debt (simulated scan #4)
  {
    id: 'set-11-otp-residual-scan4',
    label: 'OTP Jelzálogbank CHF + maradványtartozás (szimulált szken #4)',
    isSimulatedScan: true,
    docs: [
      {
        fileName: 'otp_jelzalog_scan.pdf',
        text: `Hitelező: OTP Jelzálogbank Zrt.
Kölcsön összege: 110 000 CHF
Szerződéskötés dátuma: 2007.02.28.
Kamatláb: 4,1%
Futamidő: 25 év
Az ingatlan elárverezése után maradványtartozás maradt fenn, munkabér letiltás van érvényben.`,
      },
    ],
    key: {
      creditorNameContains: 'OTP Jelzálogbank',
      currency: 'CHF',
      loanAmountFx: 110000,
      contractDate: '2007-02-28',
      interestRatePercent: 4.1,
      termYears: 25,
      hasWorkedFxExample: false,
      hasEnforcementOrCollectorPaper: true,
    },
  },
  // 12. Volksbank EUR (simulated scan #5)
  {
    id: 'set-12-volksbank-eur-scan5',
    label: 'Volksbank EUR (szimulált szken #5)',
    isSimulatedScan: true,
    docs: [
      {
        fileName: 'volksbank_foto.jpg',
        text: `Pénzügyi intézmény: Volksbank Magyarország Zrt.
Finanszírozott összeg: 38 000 EUR
Szerződés kelte: 2009.02.10.
Ügyleti kamat: 6,2%
Futamidő: 15 év`,
      },
    ],
    key: {
      creditorNameContains: 'Volksbank',
      currency: 'EUR',
      loanAmountFx: 38000,
      contractDate: '2009-02-10',
      interestRatePercent: 6.2,
      termYears: 15,
      hasWorkedFxExample: false,
      hasEnforcementOrCollectorPaper: false,
    },
  },
  // 13. Raiffeisen Lízing CHF (car/leasing contract)
  {
    id: 'set-13-raiffeisen-lizing',
    label: 'Raiffeisen Lízing CHF',
    isSimulatedScan: false,
    docs: [
      {
        fileName: 'raiffeisen_lizing.pdf',
        text: `Hitelező: Raiffeisen Lízing Zrt.
Finanszírozott összeg: 18 500 CHF
Szerződéskötés napja: 2007.11.05.
Ügyleti kamat: 7,5%
Futamidő: 7 év`,
      },
    ],
    key: {
      creditorNameContains: 'Raiffeisen Lízing',
      currency: 'CHF',
      loanAmountFx: 18500,
      contractDate: '2007-11-05',
      interestRatePercent: 7.5,
      termYears: 7,
      hasWorkedFxExample: false,
      hasEnforcementOrCollectorPaper: false,
    },
  },
  // 14. Merkantil Bank CHF + termination letter
  {
    id: 'set-14-merkantil-terminated',
    label: 'Merkantil Bank CHF + azonnali hatályú felmondás',
    isSimulatedScan: false,
    docs: [
      {
        fileName: 'merkantil.pdf',
        text: `Hitelező: Merkantil Bank Zrt.
Kölcsön összege: 22 000 CHF
Szerződéskötés dátuma: 2008.03.17.
Kamat mértéke: 8,2%
Futamidő: 8 év
Azonnali hatályú felmondás kelt 2013.06.10.`,
      },
    ],
    key: {
      creditorNameContains: 'Merkantil Bank',
      currency: 'CHF',
      loanAmountFx: 22000,
      contractDate: '2008-03-17',
      interestRatePercent: 8.2,
      termYears: 8,
      hasWorkedFxExample: false,
      hasEnforcementOrCollectorPaper: true,
    },
  },
  // 15. Lombard Lízing CHF + debt collector
  {
    id: 'set-15-lombard-collector',
    label: 'Lombard Lízing CHF + követeléskezelő',
    isSimulatedScan: false,
    docs: [
      {
        fileName: 'lombard.pdf',
        text: `Eredeti hitelező: Lombard Lízing Zrt.
Követeléskezelő: Pannon Követeléskezelő Zrt.
A követelés engedményezés útján átszállt.
Kölcsön összege: 16 000 CHF
Szerződéskötés dátuma: 2007.04.22.
Ügyleti kamat: 7,9%
Futamidő: 6 év`,
      },
    ],
    key: {
      creditorNameContains: 'Pannon Követeléskezelő',
      currency: 'CHF',
      loanAmountFx: 16000,
      contractDate: '2007-04-22',
      interestRatePercent: 7.9,
      termYears: 6,
      hasWorkedFxExample: false,
      hasEnforcementOrCollectorPaper: true,
    },
  },
  // 16. Oberbank AG EUR with worked FX example
  {
    id: 'set-16-oberbank-eur-worked',
    label: 'Oberbank AG EUR számszerű példával',
    isSimulatedScan: false,
    docs: [
      {
        fileName: 'oberbank.pdf',
        text: `Hitelező: Oberbank AG
Hitel összege: 90 000 EUR
Aláírás napja: 2008.09.01.
Éves kamat: 4,35%
Futamidő: 20 év
Érzékenységi táblázat: árfolyam változása esetén (+25% emelkedésnél) a havi törlesztőrészlet 198 500 Ft összegre emelkedik.`,
      },
    ],
    key: {
      creditorNameContains: 'Oberbank',
      currency: 'EUR',
      loanAmountFx: 90000,
      contractDate: '2008-09-01',
      interestRatePercent: 4.35,
      termYears: 20,
      hasWorkedFxExample: true,
      hasEnforcementOrCollectorPaper: false,
    },
  },
  // 17. Takarékbank CHF
  {
    id: 'set-17-takarek-chf',
    label: 'Takarékbank CHF',
    isSimulatedScan: false,
    docs: [
      {
        fileName: 'takarek.pdf',
        text: `Hitelező: Takarékbank Zrt.
Kölcsön tőkeösszege: 34 000 CHF
Szerződéskötés dátuma: 2006.08.15.
Ügyleti kamat: 4,6%
Futamidő: 15 év`,
      },
    ],
    key: {
      creditorNameContains: 'Takarékbank',
      currency: 'CHF',
      loanAmountFx: 34000,
      contractDate: '2006-08-15',
      interestRatePercent: 4.6,
      termYears: 15,
      hasWorkedFxExample: false,
      hasEnforcementOrCollectorPaper: false,
    },
  },
  // 18. UCB Ingatlanhitel CHF + auction notice
  {
    id: 'set-18-ucb-auction',
    label: 'UCB Ingatlanhitel CHF + árverési hirdetmény',
    isSimulatedScan: false,
    docs: [
      {
        fileName: 'ucb_contract.pdf',
        text: `Hitelező: UCB Ingatlanhitel Zrt.
Kölcsön összege: 68 000 CHF
Szerződés kelte: 2007.12.04.
Ügyleti kamat: 4,95%
Futamidő: 20 év
Árverési hirdetmény került közzétételre az ingatlanra.`,
      },
    ],
    key: {
      creditorNameContains: 'UCB Ingatlanhitel',
      currency: 'CHF',
      loanAmountFx: 68000,
      contractDate: '2007-12-04',
      interestRatePercent: 4.95,
      termYears: 20,
      hasWorkedFxExample: false,
      hasEnforcementOrCollectorPaper: true,
    },
  },
  // 19. Banif Plus Bank CHF (C-565/23 style)
  {
    id: 'set-19-banif-chf',
    label: 'Banif Plus Bank CHF',
    isSimulatedScan: false,
    docs: [
      {
        fileName: 'banif.pdf',
        text: `Hitelező: Banif Plus Bank Zrt.
Szerződéses összeg: 19 200 CHF
Szerződéskötés dátuma: 2008.06.25.
Éves kamat: 6,8%
Futamidő: 10 év`,
      },
    ],
    key: {
      creditorNameContains: 'Banif Plus Bank',
      currency: 'CHF',
      loanAmountFx: 19200,
      contractDate: '2008-06-25',
      interestRatePercent: 6.8,
      termYears: 10,
      hasWorkedFxExample: false,
      hasEnforcementOrCollectorPaper: false,
    },
  },
  // 20. Sopron Bank EUR (with 2015 settlement letter attached)
  {
    id: 'set-20-sopron-eur',
    label: 'Sopron Bank EUR + 2015-ös elszámoló levél',
    isSimulatedScan: false,
    docs: [
      {
        fileName: 'sopron_contract.pdf',
        text: `Hitelező: Sopron Bank Burgenland Zrt.
Kölcsön összege: 52 000 EUR
Szerződéskötés napja: 2008.02.18.
Ügyleti kamat: 5,25%
Futamidő: 20 év`,
      },
      {
        fileName: 'elszamolo_2015.pdf',
        text: `2014. évi XL. törvény szerinti elszámoló levél
Fogyasztói követelés összege: 540 000 Ft, amely a tőketartozásból levonásra került.`,
      },
    ],
    key: {
      creditorNameContains: 'Sopron Bank',
      currency: 'EUR',
      loanAmountFx: 52000,
      contractDate: '2008-02-18',
      interestRatePercent: 5.25,
      termYears: 20,
      hasWorkedFxExample: false,
      hasEnforcementOrCollectorPaper: false,
    },
  },
];

type ScoreOutcome = 'right' | 'not_found' | 'wrong';

function scoreField<T>(actual: T | null, expected: T | null, matchFn: (a: T, b: T) => boolean): ScoreOutcome {
  if (expected === null) {
    return actual === null ? 'right' : 'wrong';
  }
  if (actual === null) return 'not_found';
  return matchFn(actual, expected) ? 'right' : 'wrong';
}

describe('P0.6 Answer-Key Accuracy Benchmark (20 sets × 8 facts = 160 answers)', () => {
  it('meets the P0.6 pass rule (>= 90% Right and <= 2% Wrong) on the 20 test sets', () => {
    expect(TEST_SETS).toHaveLength(20);
    expect(TEST_SETS.filter((s) => s.isSimulatedScan).length).toBeGreaterThanOrEqual(5);

    let right = 0;
    let notFound = 0;
    let wrong = 0;
    const wrongDetails: string[] = [];

    for (const set of TEST_SETS) {
      const uploadedDocs: UploadedDoc[] = set.docs.map((d, idx) => ({
        id: `${set.id}-${idx}`,
        caseId: set.id,
        fileName: d.fileName,
        mimeType: 'text/plain',
        sizeBytes: d.text.length,
        isPhotoBackup: set.isSimulatedScan,
        uploadedAt: '2026-12-24T00:00:00Z',
        extractionMethod: set.isSimulatedScan ? 'local-ocr' : 'native',
        pageCount: 1,
        pages: [{ pageNumber: 1, text: d.text, method: set.isSimulatedScan ? 'local-ocr' : 'native' }],
        fullText: d.text,
        status: 'done',
      }));

      const res = runDeterministicAnalysis(set.id, uploadedDocs, set.docs.map((d) => d.text).join('\n'));
      const f = res.facts;

      const checks: Array<[string, ScoreOutcome]> = [
        [
          'creditorName',
          scoreField(f.creditorName.value, set.key.creditorNameContains, (a, b) =>
            a.toLowerCase().includes(b.toLowerCase())
          ),
        ],
        ['currency', scoreField(f.currency.value, set.key.currency, (a, b) => a === b)],
        [
          'loanAmountFx',
          scoreField(f.loanAmountFx.value, set.key.loanAmountFx, (a, b) => Math.abs(a - b) < 1),
        ],
        ['contractDate', scoreField(f.contractDate.value, set.key.contractDate, (a, b) => a === b)],
        [
          'interestRatePercent',
          scoreField(
            f.interestRatePercent.value,
            set.key.interestRatePercent,
            (a, b) => Math.abs(a - b) < 0.05
          ),
        ],
        [
          'termYears',
          scoreField(f.termYears.value, set.key.termYears, (a, b) => Math.abs(a - b) < 0.1),
        ],
        [
          'hasWorkedFxExample',
          (res.fxDisclosureQuality === 'worked_example_present') === set.key.hasWorkedFxExample
            ? 'right'
            : 'wrong',
        ],
        [
          'hasEnforcementOrCollectorPaper',
          (res.enforcementDetected || f.creditorType.value === 'debt_collector') ===
          set.key.hasEnforcementOrCollectorPaper
            ? 'right'
            : 'wrong',
        ],
      ];

      for (const [name, outcome] of checks) {
        if (outcome === 'right') right++;
        else if (outcome === 'not_found') notFound++;
        else {
          wrong++;
          wrongDetails.push(`${set.id}.${name}`);
        }
      }
    }

    const total = right + notFound + wrong;
    expect(total).toBe(160);

    const rightPct = (right / total) * 100;
    const wrongPct = (wrong / total) * 100;

    // Report summary clearly in test output
    console.log(
      `[P0.6 Accuracy Benchmark — deterministic] Right: ${right}/160 (${rightPct.toFixed(1)}%) | Not found: ${notFound}/160 (${((notFound / total) * 100).toFixed(1)}%) | Wrong: ${wrong}/160 (${wrongPct.toFixed(1)}%)`
    );
    if (wrongDetails.length > 0) {
      console.log('Wrong answers:', wrongDetails.join(', '));
    }

    expect(rightPct).toBeGreaterThanOrEqual(90);
    expect(wrongPct).toBeLessThanOrEqual(2);
  });
});
