import type { BorrowerRole, LocalModelOption } from '../types';

export const BKFSZ_LINKS = {
  originalBank: {
    name: 'Tisztelt Hitelező (BKFSZ nyomtatvány — eredeti banknak)',
    nameEn: 'Tisztelt Hitelező (BKFSZ form — original bank)',
    url: 'https://bankikarosult.hu/wp-content/uploads/2026/02/Tisztelt-Hitelezo-nyomtatvany.pdf',
    noteHu: '1 oldalas BKFSZ-nyomtatvány (2026. jan. 30.). Hivatkozások: C-565/23, C-932/19, C-26/13, DH1 tv. 3–4. §, rPtk. 239. § (2). 15 napon belüli elszámolást kér; két tanúval aláírandó.',
    noteEn: '1-page BKFSZ form (30 Jan 2026). Cites C-565/23, C-932/19, C-26/13, DH1 Act §§ 3–4, old Ptk. § 239(2). Requests payment statement within 15 days; signed before two witnesses.',
  },
  debtCollector: {
    name: 'Tisztelt Engedményes (BKFSZ nyomtatvány — követeléskezelőnek)',
    nameEn: 'Tisztelt Engedményes (BKFSZ form — debt collector / assignee)',
    url: 'https://bankikarosult.hu/wp-content/uploads/2026/02/Tisztelt-Engedmenyes-nyomtatvany.pdf',
    noteHu: '1 oldalas BKFSZ-nyomtatvány (2026. jan. 30.). Érvénytelen szerződés nem engedményezhető, és visszaköveteli a beszedett összegeket; két tanúval aláírandó.',
    noteEn: '1-page BKFSZ form (30 Jan 2026). States a void contract could not be assigned and demands repayment of sums collected; signed before two witnesses.',
  },
} as const;

/** Official help links — strictly MNB and PBT only (NEVER BKFSZ as a help contact per spec) */
export const OFFICIAL_HELP_PORTALS = [
  {
    id: 'mnb',
    nameHu: 'Magyar Nemzeti Bank (MNB) — Pénzügyi Fogyasztóvédelmi Központ',
    nameEn: 'Central Bank of Hungary (MNB) — Financial Consumer Protection Centre',
    url: 'https://www.mnb.hu/fogyasztovedelem',
    addressHu: 'Ügyfélszolgálat: 1122 Budapest, Krisztina krt. 6. • Levélcím: 1534 Budapest BKKP Pf. 777',
    addressEn: 'Customer service: 1122 Budapest, Krisztina krt. 6. • Postal: 1534 Budapest BKKP Pf. 777',
  },
  {
    id: 'pbt',
    nameHu: 'Pénzügyi Békéltető Testület (PBT)',
    nameEn: 'Financial Arbitration Board (PBT)',
    url: 'https://www.mnb.hu/bekeltetes',
    addressHu: 'Levélcím: 1525 Budapest, Pf. 172 • Hivatalos 150-es (általános), 151/152/153-as (2015-ös elszámolás) és 180-as (méltányossági) űrlapok',
    addressEn: 'Postal: 1525 Budapest, Pf. 172 • Official forms 150 (general), 151/152/153 (2015 settlement), 180 (equity)',
  },
] as const;

export const OFFICIAL_ADDRESSES = {
  mnbCustomerService: '1122 Budapest, Krisztina krt. 6.',
  mnbPostal: '1534 Budapest BKKP Pf. 777',
  pbtPostal: '1525 Budapest, Pf. 172',
} as const;

export interface LegalPrecedent {
  id: string;
  citation: string;
  date: string;
  court: 'CJEU' | 'Kúria' | 'European Commission';
  status: 'decided' | 'pending' | 'infringement';
  shortTitleHu: string;
  shortTitleEn: string;
  holdingHu: string;
  holdingEn: string;
  topic: 'transparency' | 'invalidity' | 'restitution' | 'limitation' | 'enforcement' | 'spread';
}

export const LEGAL_PRECEDENTS: LegalPrecedent[] = [
  {
    id: 'INFR(2026)4022',
    citation: 'INFR(2026)4022',
    date: '2026-12-16',
    court: 'European Commission',
    status: 'infringement',
    shortTitleHu: 'Európai Bizottság kötelezettségszegési eljárása Magyarország ellen',
    shortTitleEn: 'European Commission infringement proceeding against Hungary',
    holdingHu:
      'Felszólító levél a 93/13/EGK irányelv megsértése miatt 4 pontban: (1) hivatalbóli (ex officio) vizsgálat hiánya, (2) a teljes szerződés érvénytelenségének korlátozása, (3) túl rövid határidők és eljárási akadályok, (4) előzetes bírósági kontroll nélküli végrehajtás. Még nem írja felül automatikusan a bírósági ítéleteket (2 hónapos válaszadási határidő ~2027. februárig).',
    holdingEn:
      'Formal notice under Directive 93/13/EEC on four grounds: (1) lack of ex officio unfairness review, (2) restrictions on declaring entire FX contracts void, (3) overly short deadlines and procedural hurdles, (4) enforcement without prior judicial review. Does not automatically overturn rulings yet (2-month reply window until ~Feb 2027).',
    topic: 'enforcement',
  },
  {
    id: 'C-679/24',
    citation: 'EUB C-679/24 (HL v UniCredit Bank Zrt. & Momentum Credit Zrt.)',
    date: '2026-03-19',
    court: 'CJEU',
    status: 'decided',
    shortTitleHu: 'Elévülés kezdőnapja devizahitel-igényeknél',
    shortTitleEn: 'Start of 5-year limitation period for FX mortgage claims',
    holdingHu:
      'A nemzeti bíróság nem indíthatja az 5 éves elévülést a szerződéskötés napjától, ha a fogyasztó akkor nem tudta és nem is tudhatta, hogy a kikötés tisztességtelen. Nem használható kezdőpontként — és a DH1/DH2 nyugvás (2015. dec. 31.) utáni újraindulási pontként sem — egy Kúria- vagy EUB-döntés dátuma. A tényleges kezdőnapot a nemzeti bíróság állapítja meg.',
    holdingEn:
      'National courts cannot run the 5-year limitation period from contract signing if the consumer did not know and could not know the term was unfair. Nor may they use the date of a Kúria or CJEU ruling as the starting point or post-DH1/DH2 resumption point (suspension ended 31 Dec 2015). The actual starting point is left to the national court.',
    topic: 'limitation',
  },
  {
    id: 'C-565/23',
    citation: 'EUB C-565/23 (indokolt végzés, Banif Plus Bank jogutódja)',
    date: '2025-12-18',
    court: 'CJEU',
    status: 'decided',
    shortTitleHu: 'Teljes eredeti állapot helyreállítása és késedelmi kamat',
    shortTitleEn: 'Full restitution of instalments and costs plus statutory default interest',
    holdingHu:
      'Ha a tisztességtelen árfolyamkockázati kikötés miatt a szerződés érvénytelen, a nemzeti szabályok nem akadályozhatják meg a fogyasztó helyzetének helyreállítását: a fogyasztónak legalább a szerződés alapján megfizetett havi törlesztőrészleteket és költségeket, plusz a felszólítás napjától járó törvényes késedelmi kamatot vissza kell tudnia követelni.',
    holdingEn:
      'Where the unfair FX-risk term renders the contract void, national rules may not prevent restoring the consumer’s position: the consumer must be able to recover at least the monthly instalments and costs paid under the contract, plus statutory default interest from the date of demand.',
    topic: 'restitution',
  },
  {
    id: 'Kuria-10/2025',
    citation: 'Kúria 10/2025. Jogegységi Határozat (JEH)',
    date: '2025-07-07',
    court: 'Kúria',
    status: 'decided',
    shortTitleHu: 'Érvénytelenné vált devizaszerződés nem tartható hatályban a fogyasztó kérése nélkül',
    shortTitleEn: 'Wholly void FX contract cannot be declared valid under DH2 § 37(1) unless consumer asks',
    holdingHu:
      'Ha a szerződés a tisztességtelen árfolyamkockázati kikötés miatt teljes egészében érvénytelen, a DH2 tv. (2014. évi XL. tv.) 37. § (1) bekezdése alapján nem nyilvánítható érvényessé, hacsak a megfelelő tájékoztatás után a fogyasztó kifejezetten nem ezt kéri.',
    holdingEn:
      'Where the contract is wholly invalid due to the unfair FX-risk clause, it cannot be declared valid under DH2 Act (Act XL of 2014) § 37(1) unless the consumer explicitly requests it after proper information.',
    topic: 'invalidity',
  },
  {
    id: 'C-630/23',
    citation: 'EUB C-630/23 (ZH és KN v AxFina Hungary)',
    date: '2025-04-30',
    court: 'CJEU',
    status: 'decided',
    shortTitleHu: 'Teljes érvénytelenség jogkövetkezményei (deviza lízingszerződés)',
    shortTitleEn: 'Consequences of total invalidity (FX leasing contract)',
    holdingHu:
      'Az érvénytelenség jogkövetkezményeiről szól: az árfolyamkockázati kikötés tisztességtelensége miatt érvénytelen szerződés nem tartható fenn pusztán a káros hatás korlátozásával. (Nem az árfolyam-tájékoztatási mérce alapja — arra a C-26/13, C-186/16 és C-51/17 irányadó.)',
    holdingEn:
      'Concerns an FX leasing contract and the consequences of invalidity: an invalid contract cannot be kept alive by merely removing the harmful effect. (Not the transparency standard — see C-26/13, C-186/16, and C-51/17 for that.)',
    topic: 'invalidity',
  },
  {
    id: 'C-186/16',
    citation: 'EUB C-186/16 (Andriciuc)',
    date: '2017-09-20',
    court: 'CJEU',
    status: 'decided',
    shortTitleHu: 'Átláthatósági és tájékoztatási követelmény az árfolyamkockázatról',
    shortTitleEn: 'Transparency requirement for FX risk disclosure',
    holdingHu:
      'A pénzügyi intézménynek olyan tájékoztatást kell adnia, amelyből az átlagos fogyasztó fel tudja mérni a jelentős árfolyamromlás és kamatemelkedés tényleges gazdasági következményeit a törlesztőrészletére nézve.',
    holdingEn:
      'The lender must provide sufficient information for an average consumer to assess the real economic consequences of severe currency depreciation and interest increases on instalments.',
    topic: 'transparency',
  },
  {
    id: 'C-51/17',
    citation: 'EUB C-51/17 (OTP Bank és OTP Faktoring)',
    date: '2018-09-20',
    court: 'CJEU',
    status: 'decided',
    shortTitleHu: 'Árfolyamkockázati tájékoztatás világossága és érthetősége',
    shortTitleEn: 'Plain and intelligible FX risk warning standard (Hungary)',
    holdingHu:
      'Az árfolyamkockázati kikötésnek nemcsak nyelvtanilag, hanem gazdasági hatásaiban is világosnak és érthetőnek kell lennie ahhoz, hogy a fogyasztó megalapozott döntést hozhasson.',
    holdingEn:
      'An FX risk clause must be not only grammatically intelligible, but transparent in its real economic consequences so the consumer can make an informed decision.',
    topic: 'transparency',
  },
  {
    id: 'C-26/13',
    citation: 'EUB C-26/13 (Kásler és Káslerné Rábai)',
    date: '2014-04-30',
    court: 'CJEU',
    status: 'decided',
    shortTitleHu: 'Árfolyamrés és átláthatósági alapkövetelmény',
    shortTitleEn: 'Exchange-rate spread unfairness and foundational transparency rule',
    holdingHu:
      'A vételi és eladási árfolyam közötti különbözet (árfolyamrés) és a szerződési feltételek átláthatóságának alapvető uniós mércéje.',
    holdingEn:
      'Foundational CJEU authority on unfair buy/sell exchange-rate spread clauses and transparency under Directive 93/13/EEC.',
    topic: 'spread',
  },
  {
    id: 'C-520/21',
    citation: 'EUB C-520/21 (Bank M.)',
    date: '2023-06-15',
    court: 'CJEU',
    status: 'decided',
    shortTitleHu: 'Bank nem kérhet tőkehasználati díjat érvénytelen szerződésnél',
    shortTitleEn: 'Bank cannot claim capital-use compensation on an invalid contract',
    holdingHu:
      'Tisztességtelen feltételek miatti érvénytelenség esetén a bank nem követelhet a tőke visszafizetésén és a felszólítástól járó törvényes késedelmi kamaton felüli kompenzációt.',
    holdingEn:
      'When a contract is void due to unfair terms, the bank may not claim extra compensation beyond return of principal and statutory default interest from formal demand.',
    topic: 'restitution',
  },
  {
    id: 'C-705/21',
    citation: 'EUB C-705/21 (AxFina Hungary)',
    date: '2023-04-27',
    court: 'CJEU',
    status: 'decided',
    shortTitleHu: 'Bírósági felülvizsgálat és érvénytelenség jogkövetkezményei',
    shortTitleEn: 'Judicial review and consequences of FX risk invalidity',
    holdingHu:
      'Megerősíti, hogy az árfolyamkockázati kikötés tisztességtelensége esetén a fogyasztó védelme élvez elsőbbséget a szerződés fenntartásával szemben.',
    holdingEn:
      'Confirms consumer protection takes precedence when an FX-risk term is unfair and essential to the contract.',
    topic: 'invalidity',
  },
  {
    id: 'C-351/25',
    citation: 'EUB C-351/25 (Trive Bank Hungary / Erinum Capital — folyamatban)',
    date: '2025-05-26',
    court: 'CJEU',
    status: 'pending',
    shortTitleHu: 'Folyamatban lévő előzetes döntéshozatal: elévülés felmondott és engedményezett hitelnél',
    shortTitleEn: 'Pending CJEU referral: limitation on terminated & debt-buyer-assigned loans',
    holdingHu:
      'Győri Törvényszék előterjesztése (2025. május 26., 2026 decemberében még folyamatban): az elévülés számítása felmondott, majd követeléskezelőre engedményezett devizahitelek esetén.',
    holdingEn:
      'Referred by Győri Törvényszék (26 May 2025; pending as of Dec 2026): limitation periods where the FX loan was terminated and later assigned to a debt buyer.',
    topic: 'limitation',
  },
  {
    id: 'C-1/26',
    citation: 'EUB C-1/26 (ERSTE Bank Hungary / Intrum — folyamatban)',
    date: '2026-01-05',
    court: 'CJEU',
    status: 'pending',
    shortTitleHu: 'Folyamatban lévő előzetes döntéshozatal: árfolyamrés és érvénytelenség orvoslása',
    shortTitleEn: 'Pending CJEU referral: unfair FX spread term and national curing rule',
    holdingHu:
      'Esztergomi Járásbíróság előterjesztése (2026. január 5., 2026 decemberében még folyamatban): tisztességtelen árfolyamrés-kikötés és az annak érvénytelenségét megszüntető nemzeti szabály uniós összhangja.',
    holdingEn:
      'Referred by Esztergomi Járásbíróság (5 Jan 2026; pending as of Dec 2026): unfair exchange-rate-spread term and national rule removing its invalidity.',
    topic: 'spread',
  },
];

/**
 * [AI-WRITTEN] Limitation Defense Rebuttal section (P0.4).
 * Quotes the two C-679/24 holdings and NEVER promises that the user's claim is in time.
 */
export const LIMITATION_REBUTTAL_AI_TEXT = {
  hu: `ELÉVÜLÉSI KIFOGÁS ELLENI ÉRVELÉS
[Megjegyzés: Ezt a szöveget mesterséges intelligencia írta — jogász nem ellenőrizte.]

Az Európai Unió Bírósága a C-679/24. sz. (HL v UniCredit Bank Zrt. és Momentum Credit Zrt., 2026. március 19.) ítéletében kimondta:
1. A nemzeti bíróság nem számíthatja az ötéves elévülési időt a szerződéskötés napjától, ha a fogyasztó azon a napon nem tudta és nem is volt abban a helyzetben, hogy tudja, hogy a szerződési feltétel tisztességtelen.
2. Az elévülési idő kezdőpontjaként — illetve a 2014. évi XXXVIII. és XL. törvények (DH1/DH2) szerinti, 2015. december 31-ig tartó nyugvás utáni újrakezdődési pontként sem — nem alkalmazható önmagában egy Kúria- vagy EUB-határozat kihirdetésének dátuma.

Az elévülési idő tényleges kezdőnapjának megállapítása minden egyedi ügyben a nemzeti bíróság feladata; jelen beadvány nem foglal állást abban a kérdésben, hogy az adott igény elévült-e. Emellett a Ptk. 6:25. § (1) bekezdése alapján az elévülést megszakító okok (tartozás elismerése, megegyezéssel történő módosítás/egyezség, érdemi határozattal befejeződő bírósági eljárás, csődeljárásban bejelentett követelés) vizsgálata szükséges.`,
  en: `REBUTTAL TO LIMITATION (ELÉVÜLÉS) OBJECTION
[Note: This text was written by AI — not checked by a lawyer.]

In Case C-679/24 (HL v UniCredit Bank Zrt. & Momentum Credit Zrt., 19 March 2026), the Court of Justice of the European Union held:
1. National courts cannot run the 5-year limitation period from the date of contract signing if, on that date, the consumer did not know and was not in a position to know that the term was unfair.
2. National courts also cannot use the date of a Kúria or CJEU ruling as the starting point of the limitation period, nor as the point where it resumes after the DH1/DH2 statutory suspension (which ended on 31 December 2015).

Determining the actual starting point in an individual case remains a matter for the national court; this text makes no representation as to whether any specific claim is within time. Under Hungarian Civil Code (Ptk.) 6:25 § (1), limitation is interrupted only by debt acknowledgement, agreed amendment/settlement, a court claim ending in a final decision on the merits, or a claim lodged in bankruptcy (a written demand does not interrupt).`,
} as const;

export const BORROWER_ROLES: Array<{ id: BorrowerRole; hu: string; en: string }> = [
  { id: 'ados', hu: 'Adós', en: 'Borrower (adós)' },
  { id: 'adostars', hu: 'Adóstárs', en: 'Co-borrower (adóstárs)' },
  { id: 'keszfizeto_kezes', hu: 'Készfizető kezes', en: 'Guarantor (készfizető kezes)' },
  { id: 'zalogkotelezett', hu: 'Zálogkötelezett (ingatlan tulajdonosa)', en: 'Mortgagor / property owner (zálogkötelezett)' },
  { id: 'orokos', hu: 'Örökös', en: 'Heir (örökös)' },
];

/** Non-Chinese WebGPU/local model options per spec P0.3 (Dec 2026) */
export const LOCAL_MODEL_OPTIONS: LocalModelOption[] = [
  {
    id: 'deterministic',
    label: 'Szabályalapú helyi elemző (0 MB, azonnali)',
    vendor: 'Devizahitel Copilot (Built-in)',
    tier: 'deterministic',
    approxVramGb: 0,
    descriptionHu: 'Nem tölt le MI-modellt, minden laptopon és böngészőben azonnal működik. Magyar záradék- és adatfelismerő + pontos MNB számítás.',
    descriptionEn: 'Zero download, works instantly on every laptop/browser. Deterministic Hungarian clause & field extraction + exact MNB math.',
  },
  {
    id: 'gemma-4-E2B-it-q4f16_1-MLC',
    label: 'Gemma 4 E2B (Google, WebGPU ~3.4 GB)',
    vendor: 'Google',
    tier: 'standard',
    approxVramGb: 3.4,
    descriptionHu: 'Standard WebGPU jelölt (nem kínai forrás). Egyszer töltődik le a böngésző gyorsítótárába, utána offline fut.',
    descriptionEn: 'Standard WebGPU candidate (non-Chinese vendor). Downloads once into browser cache and runs offline.',
  },
  {
    id: 'Ministral-3-3B-Instruct-2512-BF16-q4f16_1-MLC',
    label: 'Ministral 3 3B (Mistral AI, Apache 2.0, WebGPU ~2.9 GB)',
    vendor: 'Mistral AI (France)',
    tier: 'standard',
    approxVramGb: 2.9,
    descriptionHu: 'Standard WebGPU jelölt (Mistral AI, Franciaország). Strukturált adatkinyerésre optimalizálva.',
    descriptionEn: 'Standard WebGPU candidate (Mistral AI, France). Optimized for structured extraction.',
  },
  {
    id: 'gemma3-1b-it-q4f16_1-MLC',
    label: 'Gemma 3 1B Lite (Google, WebGPU ~0.7 GB)',
    vendor: 'Google',
    tier: 'lite',
    approxVramGb: 0.7,
    descriptionHu: 'Könnyű WebGPU opció gyengébb laptopokhoz (csak ha a pontossági teszten megfelel; különben a 0 MB szabályalapú mód ajánlott).',
    descriptionEn: 'Lite WebGPU option for weaker laptops (use only if validated on accuracy test; otherwise prefer 0 MB deterministic mode).',
  },
  {
    id: 'ollama-localhost',
    label: 'Saját helyi Ollama / LM Studio (http://localhost:11434)',
    vendor: 'Localhost',
    tier: 'ollama',
    approxVramGb: 0,
    descriptionHu: 'Ügyvédeknek és haladóknak: nagyobb helyi modellek (pl. Gemma 4, Mistral, Racka-4B) saját gépen, 0 Ft felhőköltséggel.',
    descriptionEn: 'Power-user / lawyer option: connect to larger local models (Gemma 4, Mistral, Racka-4B) on localhost at $0 token cost.',
  },
];
