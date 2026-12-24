import Handlebars from 'handlebars';
import type {
  AnalysisRecord,
  CalculatorResult,
  CaseRecord,
  DocumentTemplateId,
  PiiVault,
  UploadedDoc,
} from '../types';
import { DATED_DISCLAIMER, FLAGS, MNB_FIVE_YEAR_NOTE } from '../i18n/strings';
import {
  BORROWER_ROLES,
  LIMITATION_REBUTTAL_AI_TEXT,
  OFFICIAL_ADDRESSES,
} from '../legal/corpus';
import { deAnonymizeText } from '../pii/detector';

export interface TemplateMetadata {
  id: DocumentTemplateId;
  titleHu: string;
  titleEn: string;
  sourceFormHu: string;
  sourceFormEn: string;
  lawyerOnly?: boolean;
  supportsAiReason?: boolean;
  importantNoteHu?: string;
  importantNoteEn?: string;
}

export const DOCUMENT_TEMPLATES: TemplateMetadata[] = [
  {
    id: 'bank_complaint',
    titleHu: 'Fogyasztói panasz a banknak / szolgáltatónak (kötelező első lépés)',
    titleEn: 'Consumer complaint to the bank / provider (required first step)',
    sourceFormHu: 'Hivatalos MNB űrlap: „Fogyasztói panasz szolgáltatónak”',
    sourceFormEn: 'Official MNB form: “Fogyasztói panasz szolgáltatónak”',
    importantNoteHu:
      'Az MNB eljárásának előfeltétele, hogy először írásban panaszt tegyen a pénzügyi szolgáltatónál, és megvárja a választ (vagy 30 nap elteltét).',
    importantNoteEn:
      'MNB requires filing a written complaint with the provider first and waiting for a reply (or 30 days with no reply).',
  },
  {
    id: 'mnb_request',
    titleHu: 'MNB Pénzügyi Fogyasztóvédelmi kérelem',
    titleEn: 'MNB Financial Consumer Protection request',
    sourceFormHu: 'Hivatalos MNB űrlap: „Fogyasztói kérelem az MNB-hez”',
    sourceFormEn: 'Official MNB form: “Fogyasztói kérelem az MNB-hez”',
    importantNoteHu: MNB_FIVE_YEAR_NOTE.hu,
    importantNoteEn: MNB_FIVE_YEAR_NOTE.en,
  },
  {
    id: 'pbt_request',
    titleHu: 'PBT kérelem (150-es általános fogyasztói kérelem)',
    titleEn: 'PBT arbitration request (Form 150 general consumer request)',
    sourceFormHu:
      'Hivatalos PBT 150-es űrlap (Általános fogyasztói kérelem; 2015-ös elszámolási vitához: 151/152/153; méltányossági kérelemhez: 180)',
    sourceFormEn:
      'Official PBT Form 150 (General consumer request; for 2015 settlement disputes: Forms 151/152/153; equity: Form 180)',
    importantNoteHu:
      'Ha vitája kifejezetten a 2015-ös elszámolásra vonatkozik, használja a PBT 151/152/153-as űrlapjait; méltányossági kérelemhez a 180-as űrlapot.',
    importantNoteEn:
      'For disputes specifically about the 2015 settlement, use PBT Forms 151/152/153; for equity requests, use Form 180.',
  },
  {
    id: 'lawyer_summary',
    titleHu: 'Ügyvédi / Jogsegély konzultációs összefoglaló (csak tények)',
    titleEn: 'Lawyer / Legal-Aid consultation summary (facts only)',
    sourceFormHu: 'Felhasználó által jóváhagyott saját ügyadatok (csak tények, jogi érvelés nélkül)',
    sourceFormEn: 'User-confirmed case facts only (no legal argument)',
  },
  {
    id: 'enforcement_stay',
    titleHu: 'Végrehajtás felfüggesztése iránti kérelem',
    titleEn: 'Application to suspend enforcement (Végrehajtás felfüggesztése)',
    sourceFormHu:
      'Hivatalos bírósági űrlap: „Végrehajtás felfüggesztése iránti kérelem” (birosag.hu, 2024-03; Vht. 48. § (3), (5), 49. § (1))',
    sourceFormEn:
      'Official court form: “Végrehajtás felfüggesztése iránti kérelem” (birosag.hu, 2024-03; Vht. §§ 48(3), 48(5), 49(1))',
    supportsAiReason: true,
    importantNoteHu:
      'A hivatalos űrlap saját figyelmeztetése szerint a bíróság a végrehajtás felfüggesztését csak kivételesen, igazolt méltányolható körülmény fennállása esetén engedélyezi. Két tanúval aláírandó, igazoló iratokkal csatolandó.',
    importantNoteEn:
      'Per the official form’s own note, courts grant suspension only in exceptional cases with a proven equitable circumstance. Must be signed before two witnesses with supporting documents attached.',
  },
  {
    id: 'court_claim',
    titleHu: 'Keresetlevél nyomtatvány (Ügyvédi mód)',
    titleEn: 'Statement of Claim form — Keresetlevél (Lawyer mode)',
    sourceFormHu:
      'Hivatalos bírósági űrlap: „Keresetlevél nyomtatvány”, a 17/2020. (XII. 23.) IM rendelet 13. melléklete (birosag.hu, 2026-05-29)',
    sourceFormEn:
      'Official court form: “Keresetlevél nyomtatvány”, Annex 13 of IM Decree 17/2020. (XII. 23.) (birosag.hu, 2026-05-29)',
    lawyerOnly: true,
    supportsAiReason: true,
    importantNoteHu:
      'Fontos eljárási megjegyzés: 3 millió Ft-ot meg nem haladó pénzkövetelés esetén az eljárás közjegyzői fizetési meghagyásos eljárással indul, nem ezzel a keresetlevél-nyomtatvánnyal.',
    importantNoteEn:
      'Procedural note: monetary claims up to HUF 3 million start with a notarial payment-order procedure (FMH), not with this court claim form.',
  },
];

export const DEFAULT_AI_ENFORCEMENT_STAY_REASON_HU = `[${FLAGS.AI_WRITTEN.hu}]
Kérem a Tisztelt Bíróságot a végrehajtás felfüggesztésére a Vht. 48. § (3) bekezdése alapján méltányolható körülményre tekintettel. A végrehajtás alapjául szolgáló devizaalapú kölcsönszerződés árfolyamkockázati kikötésének tisztességtelensége és az ebből eredő teljes érvénytelenség (EUB C-186/16, C-51/17, C-630/23, C-565/23 és Kúria 10/2025. JEH) tárgyában a fogyasztó jogérvényesítést kezdeményez / tervez. Az Európai Bizottság INFR(2026)4022. számú kötelezettségszegési eljárásában is kifogásolta az előzetes bírósági kontroll nélküli végrehajtást. A végrehajtás folytatása helyrehozhatatlan kárt (lakhatás / megélhetés veszélyeztetése) okozna. (Kérjük, egészítse ki a személyes, igazolt méltányolható körülményekkel és csatolja a bizonyítékokat!)`;

export const DEFAULT_AI_COURT_CLAIM_REASON_HU = `[${FLAGS.AI_WRITTEN.hu}]
1. Tényállás és érvényesíteni kívánt jog: Felperes a devizaalapú kölcsönszerződés teljes érvénytelenségének megállapítását és az eredeti állapot helyreállítását (elszámolását) kéri.
2. Jogi indokolás (2026. decemberi jogállapot alapján, ügyvédi felülvizsgálat szükséges):
- Átláthatóság hiánya: EUB C-26/13 (Kásler), C-186/16 (Andriciuc), C-51/17 — az árfolyamkockázat gazdasági következményeiről szóló megfelelő, érthető tájékoztatás vizsgálata.
- Teljes érvénytelenség jogkövetkezményei: EUB C-630/23 (2025. április 30.) és Kúria 10/2025. JEH (2025. július 7.) — a tisztességtelen árfolyamkockázati kikötés miatt teljes egészében érvénytelen szerződés a DH2 tv. 37. § (1) bekezdése alapján nem nyilvánítható érvényessé a fogyasztó erre irányuló kifejezett kérelme nélkül.
- Visszatérítés és késedelmi kamat: EUB C-565/23 (2025. december 18.) és C-520/21 — a fogyasztó legalább a megfizetett törlesztőrészletek és költségek visszatérítését és a felszólítástól számított törvényes késedelmi kamatot követelheti.
- Uniós keret: az Európai Bizottság INFR(2026)4022 (2026. december 16.) eljárása (tájékoztató hivatkozás; nem írja felül önmagában a bírósági ítéleteket).`;

const BANK_COMPLAINT_TPL = Handlebars.compile(`HIVATALOS ŰRLAP ALAPJÁN ELŐKÉSZÍTETT TERVEZET
Forrásűrlap: {{sourceFormHu}}
======================================================================
FONTOS JOGI NYILATKOZAT:
{{disclaimerHu}}
({{disclaimerEn}})
======================================================================

Címzett (Pénzügyi szolgáltató): {{creditorName}}
Ügyfél / Panaszos neve: {{applicantName}}
Lakcím / értesítési cím: {{applicantAddress}}
E-mail / telefon: {{applicantContact}}
Szerződésbeli szerep: {{borrowerRoleLabel}}
Szerződés száma: {{contractNumber}}
Szerződéskötés dátuma: {{contractDate}}
Devizanem / felvett összeg: {{currency}} {{loanAmountFx}}
Kelt: {{todayDate}}

TÁRGY: Fogyasztói panasz — devizaalapú kölcsönszerződés elszámolása és dokumentáció kiadása

Tisztelt {{creditorName}}!

A fenti azonosítójú devizaalapú kölcsönszerződéssel kapcsolatban hivatalos fogyasztói panaszt terjesztek elő.

1. KÉRT INTÉZKEDÉSEK ÉS IRATOK:
- Kérem a teljes szerződéses dokumentáció (kölcsönszerződés, minden módosítás, árfolyamkockázati tájékoztató, közjegyzői okirat) másolatának megküldését.
- Kérem a 2014. évi XL. törvény szerinti 2015-ös elszámoló levél másolatát.
- Kérem a folyósítás napjától a mai napig (vagy a lezárásig) teljesített valamennyi forint- és devizabefizetés tételes kimutatását.
- Kérem az EUB C-565/23, C-630/23 és a Kúria 10/2025. JEH fényében a szerződés elszámolására vonatkozó írásbeli álláspontjuk megküldését 30 napon belül.

2. JÓVÁHAGYOTT SZERZŐDÉSI ADATOK:
- Hitelező: {{creditorName}}
- Szerződéskötés napja: {{contractDate}}
- Folyósított forintösszeg (K): {{principalHufText}}
- Összes eddigi befizetés (F): {{totalPaidHufText}}
- 2015-ös elszámolás: {{settlementSummaryHu}}

{{#if amountsSection}}
3. TÁJÉKOZTATÓ ÖSSZEGZÉS ({{bestGuessFlagHu}}):
{{{amountsSection}}}
{{else}}
3. ÖSSZEGZÉS:
[Nem szerepel kiszámított forintösszeg, mert még nem minden szükséges adat áll rendelkezésre vagy nincs jóváhagyva.]
{{/if}}

{{#if limitationRebuttalSection}}
4. {{{limitationRebuttalSection}}}
{{/if}}

Kérem a panasz 30 napon belüli, indokolással ellátott írásbeli megválaszolását. Felhívom a figyelmet, hogy elutasítás vagy válasz hiánya esetén a Magyar Nemzeti Bankhoz (MNB) és a Pénzügyi Békéltető Testülethez (PBT) fordulhatok.

Mellékletek:
[ ] Szerződés másolata (amennyiben rendelkezésre áll)
[ ] Korábbi banki levelezés / befizetési bizonylatok

Aláírás: ____________________________
Név: {{applicantName}}
`);

const MNB_REQUEST_TPL = Handlebars.compile(`HIVATALOS ŰRLAP ALAPJÁN ELŐKÉSZÍTETT TERVEZET
Forrásűrlap: {{sourceFormHu}}
======================================================================
FONTOS JOGI NYILATKOZAT:
{{disclaimerHu}}
({{disclaimerEn}})

MNB 5 ÉVES FELTÉTEL — TÁJÉKOZTATÁS:
{{mnbFiveYearNoteHu}}
({{mnbFiveYearNoteEn}})
======================================================================

Címzett: Magyar Nemzeti Bank — Pénzügyi Fogyasztóvédelmi Központ
Ügyfélszolgálat: {{mnbCustomerService}}
Levélcím: {{mnbPostal}}

I. KÉRELMEZŐ ADATAI
Név: {{applicantName}}
Lakcím / értesítési cím: {{applicantAddress}}
E-mail / telefon: {{applicantContact}}
Szerep a szerződésben: {{borrowerRoleLabel}}

II. ÉRINTETT PÉNZÜGYI SZOLGÁLTATÓ
Név: {{creditorName}}
Szerződés száma: {{contractNumber}}
Szerződéskötés dátuma: {{contractDate}}

III. ELŐZETES PANASZ A SZOLGÁLTATÓNÁL (KÖTELEZŐ FELTÉTEL)
[ ] A szolgáltatóhoz benyújtott panasz dátuma: [KÉRJÜK KITÖLTENI]
[ ] A szolgáltató válaszának dátuma / 30 nap letelte: [KÉRJÜK KITÖLTENI]

IV. A KÉRELEM TÁRGYA ÉS A DOKUMENTUMOKBAN TALÁLT TÉNYEK
{{#each findings}}
- {{this.titleHu}} ({{this.sourceFile}}{{#if this.pageNumber}}, {{this.pageNumber}}. oldal{{/if}})
  Idézet: „{{this.verbatimQuote}}”
{{/each}}

{{#if amountsSection}}
V. TÁJÉKOZTATÓ SZÁMÍTÁS ({{bestGuessFlagHu}})
{{{amountsSection}}}
{{else}}
V. TÁJÉKOZTATÓ SZÁMÍTÁS
[Forintösszeg nem került feltüntetésre, mert még hiányzik vagy nincs jóváhagyva egy vagy több kötelező adat.]
{{/if}}

{{#if limitationRebuttalSection}}
VI. {{{limitationRebuttalSection}}}
{{/if}}

Csatolandó kötelező mellékletek:
[ ] Szolgáltatónak küldött panasz másolata és feladási igazolása
[ ] Szolgáltató válaszlevele (ha érkezett)
[ ] Kölcsönszerződés és 2015-ös elszámoló levél másolata

Kelt: {{todayDate}}
Aláírás: ____________________________
`);

const PBT_REQUEST_TPL = Handlebars.compile(`HIVATALOS ŰRLAP ALAPJÁN ELŐKÉSZÍTETT TERVEZET
Forrásűrlap: {{sourceFormHu}}
======================================================================
FONTOS JOGI NYILATKOZAT:
{{disclaimerHu}}
({{disclaimerEn}})
======================================================================

Címzett: Pénzügyi Békéltető Testület (PBT)
Levélcím: {{pbtPostal}}

ŰRLAP VÁLASZTÁSI MEGJEGYZÉS:
- Általános fogyasztói jogvita: 150-es űrlap (jelen tervezet alapja)
- 2015-ös elszámolással kapcsolatos vita: 151 / 152 / 153-as űrlap (MNB kitöltési útmutatóval)
- Méltányossági kérelem: 180-as űrlap

I. KÉRELMEZŐ ADATAI
Név: {{applicantName}}
Kérelmező minősége (150-es űrlap szerint): {{borrowerRoleLabel}}
Lakcím / értesítési cím: {{applicantAddress}}
E-mail / telefon: {{applicantContact}}

II. PÉNZÜGYI SZOLGÁLTATÓ ADATAI
Név: {{creditorName}}
Szerződés azonosító: {{contractNumber}}
Szerződéskötés dátuma: {{contractDate}}
Devizanem / tőkeösszeg: {{currency}} {{loanAmountFx}} (Folyósított HUF: {{principalHufText}})
Összes befizetés: {{totalPaidHufText}}
2015-ös elszámolás: {{settlementSummaryHu}}

III. A JOGVITA RÖVID LEÍRÁSA (DOKUMENTUMOKBÓL KIOLVASOTT TÉNYEK)
{{#each findings}}
- {{this.titleHu}} [{{this.sourceFile}}{{#if this.pageNumber}}, {{this.pageNumber}}. oldal{{/if}}]
{{/each}}

{{#if amountsSection}}
IV. KÖVETELT / VITATOTT ÖSSZEG TÁJÉKOZTATÓ ALAPJA ({{bestGuessFlagHu}})
{{{amountsSection}}}
{{else}}
IV. KÖVETELT ÖSSZEG
[Forintösszeg nincs feltüntetve, mert még nem minden kötelező adat megerősített. Kérjük, ügyvéddel egyeztetve töltse ki.]
{{/if}}

{{#if limitationRebuttalSection}}
V. {{{limitationRebuttalSection}}}
{{/if}}

Kelt: {{todayDate}}
Aláírás: ____________________________
`);

const LAWYER_SUMMARY_TPL = Handlebars.compile(`ÜGYVÉDI / JOGSEGÉLY KONZULTÁCIÓS ÖSSZEFOGLALÓ (CSAK TÉNYEK)
Forrás: {{sourceFormHu}}
(Jogi érvelést nem tartalmaz — a felhasználó által megerősített adatok és a dokumentumokból kiolvasott tények összesítése.)
======================================================================
FONTOS JOGI NYILATKOZAT:
{{disclaimerHu}}
({{disclaimerEn}})
======================================================================

Készült: {{todayDate}}
Ügy címe: {{caseTitle}}

1. JÓVÁHAGYOTT HITELADATOK
- Hitelező / Engedményes: {{creditorName}} ({{creditorTypeLabel}})
- Szerződésbeli szerep: {{borrowerRoleLabel}}
- Szerződés száma: {{contractNumber}}
- Devizanem: {{currency}}
- Szerződés szerinti devizaösszeg: {{loanAmountFx}}
- Folyósított forintösszeg (K): {{principalHufText}}
- Szerződéskötés dátuma: {{contractDate}}
- Ügyleti kamat: {{interestRateText}}
- Futamidő: {{termYearsText}}
- Összes eddigi befizetés forintban (F): {{totalPaidHufText}}
- Forintosítás dátuma: {{conversionDateText}}
- 2015-ös elszámolási visszatérítés: {{settlementSummaryHu}}
- Írásbeli felszólítás kézbesítése (D): {{demandDateText}}
- Bírósági / végrehajtói ügyszám: {{courtCaseNumber}} / {{bailiffCaseNumber}}

2. ÁTVIZSGÁLT DOKUMENTUMOK LISTÁJA
{{#each uploadedDocs}}
- {{this.fileName}} ({{this.pageCount}} oldal, feldolgozás: {{this.extractionMethod}})
{{else}}
- [Nincs feltöltött dokumentum — irányított kérdőív alapján készült]
{{/each}}

3. A DOKUMENTUMOKBAN TALÁLT TÉNYEK (OLDALSZÁMMAL)
{{#each findings}}
- {{this.titleHu}}
  Forrás: {{this.sourceFile}}{{#if this.pageNumber}}, {{this.pageNumber}}. oldal{{/if}}
  Szó szerinti részlet: „{{this.verbatimQuote}}”
{{else}}
- [Nincs dokumentumból kiolvasott tétel]
{{/each}}

{{#if amountsSection}}
4. TÁJÉKOZTATÓ SZÁMÍTÁSOK ({{bestGuessFlagHu}})
{{{amountsSection}}}
{{else}}
4. TÁJÉKOZTATÓ SZÁMÍTÁSOK
[Nem szerepel forintösszeg, mert egy vagy több kötelező adat még hiányzik vagy nincs jóváhagyva.]
{{/if}}
`);

const ENFORCEMENT_STAY_TPL = Handlebars.compile(`HIVATALOS BÍRÓSÁGI ŰRLAP ALAPJÁN ELŐKÉSZÍTETT TERVEZET
Forrásűrlap: {{sourceFormHu}}
======================================================================
FONTOS JOGI NYILATKOZAT:
{{disclaimerHu}}
({{disclaimerEn}})

FIGYELMEZTETÉS A HIVATALOS ŰRLAPRÓL:
A bíróság a végrehajtás felfüggesztését csak kivételes esetben, igazolt méltányolható körülmény fennállása esetén engedélyezi (Vht. 48. § (3), (5), 49. § (1)).
======================================================================

VÉGREHAJTÁS FELFÜGGESZTÉSE IRÁNTI KÉRELEM
(Jogszabályi alap az űrlapon: 1994. évi LIII. törvény — Vht. 48. § (3) és (5) bekezdés, 49. § (1) bekezdés)

Bíróság neve: [KÉRJÜK KITÖLTENI — a végrehajtást elrendelő bíróság]
Bírósági ügyszám: {{courtCaseNumber}}
Végrehajtói ügyszám: {{bailiffCaseNumber}}

Végrehajtást kérő (hitelező / engedményes): {{creditorName}}
Adós (kérelmező): {{applicantName}}
Adós lakcíme: {{applicantAddress}}
Szerződés azonosító: {{contractNumber}}

INDOKOLÁS (méltányolható körülmények és tények):
{{#if customAiReason}}
{{{customAiReason}}}
{{else}}
[KÉRJÜK SAJÁT SZAVAKKAL ÉS ÜGYVÉD SEGÍTSÉGÉVEL KITÖLTENI — igazolandó méltányolható körülmények, pl. lakhatás veszélyeztetése, folyamatban lévő vagy induló érvénytelenségi eljárás.]
{{/if}}

Csatolt igazoló okiratok:
[ ] Végrehajtási lap / közjegyzői záradék másolata
[ ] Jövedelmi / családi / egészségügyi körülményeket igazoló iratok
[ ] Kölcsönszerződés és elszámolási iratok

Kelt: {{todayDate}}

____________________________
Kérelmező (Adós) aláírása

Előttünk mint két tanú előtt:
1. Tanú neve és lakcíme: _______________________________  Aláírás: _______________
2. Tanú neve és lakcíme: _______________________________  Aláírás: _______________
`);

const COURT_CLAIM_TPL = Handlebars.compile(`HIVATALOS BÍRÓSÁGI ŰRLAP ALAPJÁN ELŐKÉSZÍTETT TERVEZET (ÜGYVÉDI MÓD)
Forrásűrlap: {{sourceFormHu}}
======================================================================
FONTOS JOGI NYILATKOZAT:
{{disclaimerHu}}
({{disclaimerEn}})

ELJÁRÁSI MEGJEGYZÉS:
3 millió Ft-ot meg nem haladó pénzkövetelés esetén az eljárás közjegyzői fizetési meghagyásos eljárással indul, nem ezzel a keresetlevél-nyomtatvánnyal.
======================================================================

KERESETLEVÉL NYOMTATVÁNY — ELŐKÉSZÍTŐ ADATLAP
(17/2020. (XII. 23.) IM rendelet 13. melléklete alapján)

I. ELJÁRÓ BÍRÓSÁG: [KÉRJÜK KITÖLTENI]

II. FELEK
Felperes: {{applicantName}} ({{borrowerRoleLabel}})
Felperes lakcíme: {{applicantAddress}}
Alperes: {{creditorName}} ({{creditorTypeLabel}})

III. SZERZŐDÉSI ALAPADATOK
Szerződés száma: {{contractNumber}}
Szerződéskötés napja: {{contractDate}}
Devizanem / devizaösszeg: {{currency}} {{loanAmountFx}}
Folyósított forintösszeg (K): {{principalHufText}}
Összes eddigi befizetés (F): {{totalPaidHufText}}
Kamat / futamidő: {{interestRateText}} / {{termYearsText}}
2015-ös elszámolás: {{settlementSummaryHu}}

IV. A DOKUMENTUMOKBAN AZONOSÍTOTT TÉNYEK ÉS IDÉZETEK
{{#each findings}}
- [{{this.category}}] {{this.titleHu}} ({{this.sourceFile}}{{#if this.pageNumber}}, {{this.pageNumber}}. o.{{/if}})
  Idézet: „{{this.verbatimQuote}}”
  Hivatkozások: {{this.citationsJoined}}
{{/each}}

{{#if amountsSection}}
V. PERTÁRGYÉRTÉK TÁJÉKOZTATÓ SZÁMÍTÁSA ({{bestGuessFlagHu}})
{{{amountsSection}}}
{{else}}
V. PERTÁRGYÉRTÉK
[Forintösszeg nincs feltüntetve, mert még nem minden kötelező adat megerősített.]
{{/if}}

VI. ÉRVÉNYESÍTENI KÍVÁNT JOG, TÉNYÁLLÁS ÉS JOGI INDOKOLÁS
{{#if customAiReason}}
{{{customAiReason}}}
{{else}}
[Ügyvéd által kitöltendő jogi indokolás és kereseti kérelem.]
{{/if}}

{{#if limitationRebuttalSection}}
VII. {{{limitationRebuttalSection}}}
{{/if}}

Kelt: {{todayDate}}
Aláírás: ____________________________
`);

const COMPILED_MAP: Record<DocumentTemplateId, HandlebarsTemplateDelegate> = {
  bank_complaint: BANK_COMPLAINT_TPL,
  mnb_request: MNB_REQUEST_TPL,
  pbt_request: PBT_REQUEST_TPL,
  lawyer_summary: LAWYER_SUMMARY_TPL,
  enforcement_stay: ENFORCEMENT_STAY_TPL,
  court_claim: COURT_CLAIM_TPL,
};

export interface RenderTemplateOptions {
  templateId: DocumentTemplateId;
  caseRecord: CaseRecord;
  analysis: AnalysisRecord | null;
  calc: CalculatorResult;
  uploadedDocs: UploadedDoc[];
  vault: PiiVault;
  deAnonymizeLocally: boolean;
  includeLimitationRebuttal: boolean;
  includeAiSuggestedReason: boolean;
  editedAiReasonText?: string;
}

export function renderOfficialDocument(opts: RenderTemplateOptions): {
  title: string;
  contentText: string;
  sourceFormCitation: string;
  includesAiText: boolean;
} {
  const meta = DOCUMENT_TEMPLATES.find((d) => d.id === opts.templateId);
  if (!meta) throw new Error(`Ismeretlen sablon: ${opts.templateId}`);

  const facts = opts.analysis?.facts;
  const roleObj = BORROWER_ROLES.find(
    (r) => r.id === (facts?.borrowerRole.value ?? opts.caseRecord.guidedAnswers?.borrowerRole)
  );

  // Format amounts ONLY if calc.ready === true (strictly enforces P0.5: zero guessed amounts!)
  let amountsSection = '';
  if (opts.calc.ready && opts.calc.amounts.length > 0) {
    amountsSection = opts.calc.amounts
      .map((a) => {
        const amtText =
          a.amountHuf !== null
            ? `${a.amountHuf.toLocaleString('hu-HU')} Ft`
            : a.noteHu ?? 'Nem állapítható meg visszakövetelhető összeg.';
        return `${a.labelHu}: ${amtText}\n  [${FLAGS.BEST_GUESS.hu}]\n  Képlet: ${a.formulaWordsHu}`;
      })
      .join('\n\n');
  }

  // Optional [AI-WRITTEN] limitation rebuttal (never in facts-only lawyer summary!)
  const wantsLimitation =
    opts.templateId !== 'lawyer_summary' &&
    opts.includeLimitationRebuttal &&
    Boolean(opts.analysis?.limitationRebuttalApplicable);

  const limitationRebuttalSection = wantsLimitation ? LIMITATION_REBUTTAL_AI_TEXT.hu : '';

  // Optional [AI-WRITTEN] suggested reason (only when explicitly chosen by user on enforcement_stay / court_claim)
  let customAiReason = '';
  if (meta.supportsAiReason && opts.includeAiSuggestedReason) {
    const rawReason =
      opts.editedAiReasonText?.trim() ||
      (opts.templateId === 'enforcement_stay'
        ? DEFAULT_AI_ENFORCEMENT_STAY_REASON_HU
        : DEFAULT_AI_COURT_CLAIM_REASON_HU);
    customAiReason = rawReason.includes(FLAGS.AI_WRITTEN.hu)
      ? rawReason
      : `[${FLAGS.AI_WRITTEN.hu}]\n${rawReason}`;
  }

  const refundMode = facts?.settlementRefundMode.confirmed ? facts.settlementRefundMode.value : null;
  const refundAmt = facts?.settlementRefundHuf.confirmed ? facts.settlementRefundHuf.value : null;
  let settlementSummaryHu = '[Nincs megadva / nem jóváhagyott]';
  if (refundMode === 'not_received') {
    settlementSummaryHu = 'Nem kapott 2015-ös elszámolási visszatérítést';
  } else if (refundMode === 'cash') {
    settlementSummaryHu = `Készpénzben/átutalással kapott: ${
      refundAmt !== null ? `${refundAmt.toLocaleString('hu-HU')} Ft` : '[hiányzik]'
    } (levonva a számításból)`;
  } else if (refundMode === 'credited_to_balance') {
    settlementSummaryHu = `Tőketartozásba jóváírva (${
      refundAmt !== null ? `${refundAmt.toLocaleString('hu-HU')} Ft` : 'összeg nincs megadva'
    }) — nem kerül levonásra a befizetésekből`;
  }

  const applicantNameRaw =
    opts.deAnonymizeLocally && opts.caseRecord.localApplicant?.fullName
      ? opts.caseRecord.localApplicant.fullName
      : opts.vault.placeholderToOriginal['[BORROWER_1]'] && opts.deAnonymizeLocally
        ? opts.vault.placeholderToOriginal['[BORROWER_1]']
        : '[BORROWER_1]';

  const applicantAddressRaw =
    opts.deAnonymizeLocally && opts.caseRecord.localApplicant?.address
      ? opts.caseRecord.localApplicant.address
      : opts.vault.placeholderToOriginal['[ADDRESS_1]'] && opts.deAnonymizeLocally
        ? opts.vault.placeholderToOriginal['[ADDRESS_1]']
        : '[ADDRESS_1]';

  const applicantContactParts = [
    opts.deAnonymizeLocally
      ? opts.caseRecord.localApplicant?.email || opts.vault.placeholderToOriginal['[EMAIL_1]']
      : '[EMAIL_1]',
    opts.deAnonymizeLocally
      ? opts.caseRecord.localApplicant?.phone || opts.vault.placeholderToOriginal['[PHONE_1]']
      : '[PHONE_1]',
  ].filter(Boolean);

  const context = {
    sourceFormHu: meta.sourceFormHu,
    disclaimerHu: DATED_DISCLAIMER.hu,
    disclaimerEn: DATED_DISCLAIMER.en,
    mnbFiveYearNoteHu: MNB_FIVE_YEAR_NOTE.hu,
    mnbFiveYearNoteEn: MNB_FIVE_YEAR_NOTE.en,
    bestGuessFlagHu: FLAGS.BEST_GUESS.hu,
    mnbCustomerService: OFFICIAL_ADDRESSES.mnbCustomerService,
    mnbPostal: OFFICIAL_ADDRESSES.mnbPostal,
    pbtPostal: OFFICIAL_ADDRESSES.pbtPostal,
    todayDate: new Date().toISOString().slice(0, 10),
    caseTitle: opts.caseRecord.title,
    applicantName: applicantNameRaw,
    applicantAddress: applicantAddressRaw,
    applicantContact: applicantContactParts.join(' / ') || '[ELÉRHETŐSÉG]',
    borrowerRoleLabel: roleObj ? roleObj.hu : 'Adós',
    creditorName: facts?.creditorName.confirmed && facts.creditorName.value ? facts.creditorName.value : '[HITELEZŐ NEVE]',
    creditorTypeLabel:
      facts?.creditorType.value === 'debt_collector'
        ? 'Követeléskezelő / Engedményes'
        : 'Eredeti pénzügyi intézmény',
    contractNumber:
      facts?.contractNumber.confirmed && facts.contractNumber.value
        ? facts.contractNumber.value
        : '[CONTRACT_1]',
    contractDate:
      facts?.contractDate.confirmed && facts.contractDate.value
        ? facts.contractDate.value
        : '[SZERZŐDÉSKÖTÉS DÁTUMA]',
    currency: facts?.currency.confirmed && facts.currency.value ? facts.currency.value : '[DEVIZANEM]',
    loanAmountFx:
      facts?.loanAmountFx.confirmed && facts.loanAmountFx.value !== null
        ? facts.loanAmountFx.value.toLocaleString('hu-HU')
        : '[DEVIZAÖSSZEG]',
    principalHufText:
      facts?.principalHuf.confirmed && facts.principalHuf.value !== null
        ? `${facts.principalHuf.value.toLocaleString('hu-HU')} Ft`
        : '[Nincs megerősítve]',
    totalPaidHufText:
      facts?.totalPaidHuf.confirmed && facts.totalPaidHuf.value !== null
        ? `${facts.totalPaidHuf.value.toLocaleString('hu-HU')} Ft`
        : '[Nincs megerősítve]',
    interestRateText:
      facts?.interestRatePercent.confirmed && facts.interestRatePercent.value !== null
        ? `${facts.interestRatePercent.value}%`
        : '[Nincs megerősítve]',
    termYearsText:
      facts?.termYears.confirmed && facts.termYears.value !== null
        ? `${facts.termYears.value} év`
        : '[Nincs megerősítve]',
    conversionDateText:
      facts?.conversionDate.confirmed && facts.conversionDate.value
        ? facts.conversionDate.value
        : 'Nem megadva',
    demandDateText:
      facts?.demandDeliveryDate.confirmed && facts.demandDeliveryDate.value
        ? facts.demandDeliveryDate.value
        : 'Nem megadva',
    courtCaseNumber:
      facts?.courtCaseNumber.confirmed && facts.courtCaseNumber.value
        ? facts.courtCaseNumber.value
        : '[BÍRÓSÁGI ÜGYSZÁM]',
    bailiffCaseNumber:
      facts?.bailiffCaseNumber.confirmed && facts.bailiffCaseNumber.value
        ? facts.bailiffCaseNumber.value
        : '[VÉGREHAJTÓI ÜGYSZÁM]',
    settlementSummaryHu,
    amountsSection,
    limitationRebuttalSection,
    customAiReason,
    uploadedDocs: opts.uploadedDocs,
    findings: (opts.analysis?.findings ?? []).map((f) => ({
      ...f,
      citationsJoined: f.citations.join(', '),
    })),
  };

  let rendered = COMPILED_MAP[opts.templateId](context);
  if (opts.deAnonymizeLocally) {
    rendered = deAnonymizeText(rendered, opts.vault);
  }

  return {
    title: meta.titleHu,
    contentText: rendered.trim(),
    sourceFormCitation: meta.sourceFormHu,
    includesAiText: Boolean(limitationRebuttalSection || customAiReason),
  };
}
