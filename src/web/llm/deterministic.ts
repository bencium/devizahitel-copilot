import type {
  AnalysisRecord,
  CreditorType,
  Currency,
  FindingItem,
  FxDisclosureQuality,
  LoanFactSet,
  SettlementRefundMode,
  TrackedField,
  UploadedDoc,
} from '../types';
import { getHistoricalMnbRate } from '../calculator/mnbRates';

export function makeMissingField<T>(): TrackedField<T> {
  return { value: null, source: 'missing', confirmed: false };
}

export function makeExtractedField<T>(
  value: T,
  sourceFile: string,
  sourcePage?: number,
  rawSnippet?: string
): TrackedField<T> {
  return {
    value,
    source: 'extracted',
    confirmed: false, // P0.5: MUST be confirmed by user before counting!
    sourceFile,
    sourcePage,
    rawSnippet,
  };
}

export function createEmptyFactSet(): LoanFactSet {
  return {
    creditorName: makeMissingField<string>(),
    creditorType: makeMissingField<CreditorType>(),
    currency: makeMissingField<Currency>(),
    loanAmountFx: makeMissingField<number>(),
    principalHuf: makeMissingField<number>(),
    contractDate: makeMissingField<string>(),
    interestRatePercent: makeMissingField<number>(),
    termYears: makeMissingField<number>(),
    totalPaidHuf: makeMissingField<number>(),
    conversionDate: makeMissingField<string>(),
    closingDate: makeMissingField<string>(),
    settlementRefundMode: makeMissingField<SettlementRefundMode>(),
    settlementRefundHuf: makeMissingField<number>(),
    demandDeliveryDate: makeMissingField<string>(),
    contractNumber: makeMissingField<string>(),
    courtCaseNumber: makeMissingField<string>(),
    bailiffCaseNumber: makeMissingField<string>(),
    borrowerRole: makeMissingField(),
  };
}

export interface TextChunk {
  sourceFile: string;
  pageNumber: number | null;
  text: string;
}

/**
 * Split documents into ~12,000-character chunks preserving file & page boundaries (eliminates 15k truncation!).
 */
export function buildDocumentChunks(
  docs: Array<{ fileName: string; pages: Array<{ pageNumber: number; text: string }> }>,
  maxChunkChars = 12000
): TextChunk[] {
  const chunks: TextChunk[] = [];
  for (const doc of docs) {
    for (const page of doc.pages) {
      const text = page.text.trim();
      if (!text) continue;
      if (text.length <= maxChunkChars) {
        chunks.push({ sourceFile: doc.fileName, pageNumber: page.pageNumber, text });
      } else {
        for (let i = 0; i < text.length; i += maxChunkChars) {
          chunks.push({
            sourceFile: doc.fileName,
            pageNumber: page.pageNumber,
            text: text.slice(i, i + maxChunkChars),
          });
        }
      }
    }
  }
  return chunks;
}

const HU_MONTHS: Record<string, string> = {
  január: '01', januar: '01',
  február: '02', februar: '02',
  március: '03', marcius: '03',
  április: '04', aprilis: '04',
  május: '05', majus: '05',
  június: '06', junius: '06',
  július: '07', julius: '07',
  augusztus: '08',
  szeptember: '09',
  október: '10', oktober: '10',
  november: '11',
  december: '12',
};

export function parseHungarianNumber(raw: string): number | null {
  let cleaned = raw.trim().replace(/\u00a0/g, ' ');
  // Handle "100,000" or "25,000" (English thousands comma) vs "4,75" (Hungarian decimal comma)
  if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(cleaned)) {
    cleaned = cleaned.replace(/,/g, '');
  } else if (/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(?:\s\d{3})+(?:[,.]\d+)?$/.test(cleaned)) {
    cleaned = cleaned.replace(/\s+/g, '').replace(',', '.');
  } else {
    cleaned = cleaned.replace(/\s+/g, '').replace(',', '.');
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function parseHungarianDate(raw: string): string | null {
  // 1. YYYY-MM-DD or YYYY.MM.DD. or YYYY/MM/DD
  const numeric = raw.match(/\b((?:199|20[0-4])\d)[.\-/]\s*(\d{1,2})[.\-/]\s*(\d{1,2})\.?\b/);
  if (numeric) {
    const y = Number(numeric[1]);
    const m = Number(numeric[2]);
    const d = Number(numeric[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  // 2. Formal Hungarian legal date: "2010. év 09. hó 03. napján" / "2010 év 09 hó 03. napján"
  const legalDate = raw.match(/\b((?:199|20[0-4])\d)\.?\s*év\s*(\d{1,2})\.?\s*hó\s*(\d{1,2})\.?\b/i);
  if (legalDate) {
    const y = Number(legalDate[1]);
    const m = Number(legalDate[2]);
    const d = Number(legalDate[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  // 3. Hungarian named month: "2007. június 15."
  const named = raw.match(
    /\b((?:199|20[0-4])\d)\.?\s*(janu[aá]r|febru[aá]r|m[aá]rcius|[aá]prilis|m[aá]jus|j[uú]nius|j[uú]lius|augusztus|szeptember|okt[oó]ber|november|december)\s*(\d{1,2})\.?\b/i
  );
  if (named) {
    const y = named[1];
    const m = HU_MONTHS[named[2].toLowerCase()];
    const d = String(Number(named[3])).padStart(2, '0');
    if (m) return `${y}-${m}-${d}`;
  }
  return null;
}

const KNOWN_ORIGINAL_BANKS = [
  'OTP Bank Nyrt.',
  'OTP Jelzálogbank Zrt.',
  'Erste Bank Hungary Nyrt.',
  'Erste Bank Hungary Zrt.',
  'Erste Bank',
  'K&H Bank Zrt.',
  'CIB Bank Zrt.',
  'Raiffeisen Bank Zrt.',
  'UniCredit Bank Hungary Zrt.',
  'UniCredit Bank Zrt.',
  'MKB Bank Nyrt.',
  'MKB Bank Zrt.',
  'MBH Bank Nyrt.',
  'Budapest Bank Zrt.',
  'FHB Jelzálogbank Nyrt.',
  'Aegon Magyarország Hitel Zrt.',
  'Aegon Magyarország Hitel Zártkörűen Működő Részvénytársaság',
  'Aegon Hitel Zrt.',
  'Raiffeisen Lízing Zrt.',
  'Banif Plus Bank Zrt.',
  'AxFina Hungary Zrt.',
  'Lombard Lízing Zrt.',
  'Merkantil Bank Zrt.',
  'Oberbank AG',
  'Sberbank Magyarország Zrt.',
  'Volksbank Magyarország Zrt.',
  'Takarékbank Zrt.',
  'Sopron Bank Burgenland Zrt.',
  'UCB Ingatlanhitel Zrt.',
  'Citibank Europe plc',
  'Commerzbank Zrt.',
];

/**
 * Debt collector recognition strictly from wording (per spec P0.4: NO hardcoded company-name list!).
 * Excludes future-permission boilerplate inside original contracts ("jogosult engedményezni").
 */
const DEBT_COLLECTOR_WORDING_RE =
  /\b(engedményes\w*|követeléskezelő\w*|faktor(?:ing|cég)?\w*|engedményező\w*|engedményezte|engedményezés\s+útján|követelés\s+engedményezéséről|követelés\s+átruházás\w*)\b/i;

const ENFORCEMENT_PATTERNS: Array<{ re: RegExp; labelHu: string; labelEn: string }> = [
  { re: /végrehajtási\s+lap/i, labelHu: 'Végrehajtási lap említése', labelEn: 'Enforcement writ reference' },
  { re: /végrehajtási\s+záradék|közjegyzői\s+záradék/i, labelHu: 'Közjegyzői / végrehajtási záradék', labelEn: 'Notarial enforcement clause' },
  { re: /árverési\s+hirdetmény|ingatlan\s+árverés|kényszerértékesítés/i, labelHu: 'Árverési hirdetmény / kényszerértékesítés', labelEn: 'Auction / foreclosure notice' },
  { re: /bírósági\s+végrehajtó|önálló\s+bírósági\s+végrehajtó|MBVK/i, labelHu: 'Bírósági végrehajtói eljárás', labelEn: 'Court bailiff proceeding' },
  { re: /azonnali\s+hatályú\s+felmondás|szerződés\s+felmondása|felmondó\s+levél/i, labelHu: 'Szerződés felmondása', labelEn: 'Contract termination notice' },
  { re: /munkabér\s+letiltás|letiltás|inkasszó|hatósági\s+átutalási/i, labelHu: 'Letiltás / inkasszó', labelEn: 'Wage garnishment / levy' },
];

const POST_FORECLOSURE_RE =
  /maradványtartozás|ingatlan\s+(?:elárverez|értékesít)(?:ése|ett|ésre\s+került).*?(?:tartozás|fennmaradó|letiltás)/i;

const DONT_SIGN_PATTERNS: Array<{ re: RegExp; label: string }> = [
  { re: /tartozáselismerő\s+nyilatkozat|tartozás\s+elismerése/i, label: 'Tartozáselismerő nyilatkozat' },
  { re: /részletfizetési\s+megállapodás/i, label: 'Részletfizetési megállapodás' },
  { re: /egyezségi\s+ajánlat|peren\s+kívüli\s+egyezség|egyezségi\s+megállapodás/i, label: 'Egyezségi ajánlat / megállapodás' },
  { re: /szerződésmódosítási\s+ajánlat|(?:^|\n)\s*szerződésmódosítás\b|kölcsönszerződés\s+módosítása(?!\s*(?:díj|költség))/i, label: 'Szerződésmódosítás' },
];

function extractSentenceAround(text: string, index: number, radius = 140): string {
  const start = Math.max(0, index - Math.round(radius * 0.4));
  const end = Math.min(text.length, index + radius);
  return text.slice(start, end).replace(/\s+/g, ' ').trim();
}

function detectCreditorName(text: string): { name: string; type: CreditorType; snippet: string } | null {
  const hasCollectorWording = DEBT_COLLECTOR_WORDING_RE.test(text);

  // 1. If labeled explicitly as Engedményes / Követeléskezelő -> extract that entity name
  const assigneeMatch = text.match(
    /(?:engedményes|követeléskezelő|új\s+hitelező|jogutód\s+hitelező)\s*[:\-]\s*([^\n,;]{3,70}?(?:Zrt\.?|Nyrt\.?|Kft\.?|Bt\.?|Bank\s+[^\n,;]{0,30})?)(?=\s*(?:\(|,|\n|székhely|cégjegyzék|$))/i
  );
  if (assigneeMatch) {
    const cleaned = assigneeMatch[1].trim().replace(/[.;]+$/, '');
    if (cleaned.length >= 3) {
      return { name: cleaned, type: 'debt_collector', snippet: assigneeMatch[0].trim() };
    }
  }

  // 2. Explicit Bank Name / Hitelező label
  const lenderMatch = text.match(
    /(?:bank\s+name|hitelező(?:\s+neve)?|kölcsönadó|pénzügyi\s+intézmény|szolgáltató\s+neve)\s*[:\-]\s*\*{0,2}\s*([^\n;*]{3,70})/i
  );
  if (lenderMatch) {
    const cleaned = lenderMatch[1].replace(/\*/g, '').trim().replace(/[.,;]+$/, '');
    if (cleaned.length >= 3 && !/^ismeretlen$/i.test(cleaned)) {
      const isCollector =
        hasCollectorWording && /faktor|credit|capital|követelés|intrum|eos|work\s*out|recovery|zrt/i.test(cleaned) && !/bank/i.test(cleaned);
      return {
        name: cleaned,
        type: isCollector ? 'debt_collector' : hasCollectorWording && /engedményes/i.test(lenderMatch[0]) ? 'debt_collector' : 'original_bank',
        snippet: lenderMatch[0].trim(),
      };
    }
  }

  // 3. Scan for known Hungarian bank names
  for (const bank of KNOWN_ORIGINAL_BANKS) {
    const idx = text.toLowerCase().indexOf(bank.toLowerCase());
    if (idx !== -1) {
      return {
        name: bank,
        type: hasCollectorWording ? 'debt_collector' : 'original_bank',
        snippet: extractSentenceAround(text, idx, 90),
      };
    }
  }

  // 4. Generic Hungarian company name next to Hitelező/Bank/Faktor
  const genericCorp = text.match(
    /\b([A-ZÁÉÍÓÖŐÚÜŰ][A-Za-zÁÉÍÓÖŐÚÜŰáéíóöőúüű0-9&\- ]{2,45}?\s+(?:Bank|Hitel|Lízing|Faktoring|Credit|Capital|Követeléskezelő)\s+(?:Nyrt\.|Zrt\.|Kft\.))/
  );
  if (genericCorp) {
    const name = genericCorp[1].trim();
    const isCollector = hasCollectorWording && !/\bBank\b/i.test(name);
    return { name, type: isCollector ? 'debt_collector' : 'original_bank', snippet: genericCorp[0].trim() };
  }

  return null;
}

function detectLoanAmountAndCurrency(
  text: string
): { amountFx: number; currency: Currency; snippet: string } | null {
  const labeledPatterns = [
    /(?:kölcsön\s*összege|hitel\s*összege|tőkeösszeg|tőke\s+összege|principal\s+amount|felvett\s+összeg|kölcsön\s+tőkeösszege|finanszírozott\s+összeg|szerződéses\s+összeg)\s*[:\-]?\s*\*{0,2}\s*([\d][\d\s.,]{1,16})\s*(CHF|EUR|USD|JPY|svájci\s+frank|euró)\b/i,
    /(?:kölcsön\s*összege|hitel\s*összege|tőkeösszeg|principal\s+amount|felvett\s+összeg)\s*[:\-]?\s*\*{0,2}\s*(CHF|EUR|USD|JPY)\s*([\d][\d\s.,]{1,16})\b/i,
  ];

  for (const re of labeledPatterns) {
    const m = text.match(re);
    if (m) {
      const firstIsCur = /^(CHF|EUR|USD|JPY)$/i.test(m[1]);
      const rawNum = firstIsCur ? m[2] : m[1];
      const rawCur = (firstIsCur ? m[1] : m[2]).toUpperCase();
      const amount = parseHungarianNumber(rawNum);
      const currency: Currency = rawCur.includes('FRANK')
        ? 'CHF'
        : rawCur.includes('EUR')
          ? 'EUR'
          : (rawCur as Currency);
      if (amount && amount >= 500) {
        return { amountFx: amount, currency, snippet: m[0].trim() };
      }
    }
  }

  // Fallback: prominent FX amount near "kölcsön" / "hitel" / "mortgage"
  const fallback = text.match(/\b(\d{1,3}(?:[\s.,]\d{3})+|\d{4,7})\s*(CHF|EUR|USD|JPY)\b/);
  if (fallback) {
    const amount = parseHungarianNumber(fallback[1]);
    if (amount && amount >= 1000) {
      return { amountFx: amount, currency: fallback[2].toUpperCase() as Currency, snippet: fallback[0] };
    }
  }
  return null;
}

function detectCurrencyOnly(text: string): { currency: Currency; snippet: string } | null {
  const labeled = text.match(
    /(?:devizanem|currency|hitel\s+devizaneme)\s*[:\-]?\s*\*{0,2}\s*(?:svájci\s+frank\s*\(?(CHF)\)?|euro?\s*\(?(EUR)\)?|(CHF|EUR|USD|JPY))/i
  );
  if (labeled) {
    const cur = (labeled[1] || labeled[2] || labeled[3]).toUpperCase() as Currency;
    return { currency: cur, snippet: labeled[0].trim() };
  }
  if (/\bCHF\b|svájci\s+frank/i.test(text)) return { currency: 'CHF', snippet: 'CHF' };
  if (/\bEUR\b|euró\s+alapú/i.test(text)) return { currency: 'EUR', snippet: 'EUR' };
  if (/\bJPY\b|japán\s+jen/i.test(text)) return { currency: 'JPY', snippet: 'JPY' };
  if (/\bUSD\b|amerikai\s+dollár/i.test(text)) return { currency: 'USD', snippet: 'USD' };
  return null;
}

function detectPrincipalHuf(text: string): { amountHuf: number; snippet: string } | null {
  const m = text.match(
    /(?:folyósított\s+(?:forint)?összeg|ténylegesen\s+folyósított|folyósítás\s+összege|forint\s+egyenérték|kifizetett\s+kölcsönösszeg)\s*[:\-]?\s*([\d][\d\s.,]{4,16})\s*(?:Ft|HUF|forint)\b/i
  );
  if (m) {
    const val = parseHungarianNumber(m[1]);
    if (val && val >= 100_000) return { amountHuf: Math.round(val), snippet: m[0].trim() };
  }
  return null;
}

function detectTotalPaidHuf(text: string): { amountHuf: number; snippet: string } | null {
  const m = text.match(
    /(?:összes\s+(?:eddigi\s+)?befizetés|összesen\s+(?:megfizetett|befizetett|törlesztett)|total\s+paid|befizetett\s+összeg\s+összesen)\s*[:\-]?\s*\*{0,2}\s*([\d][\d\s.,]{4,16})\s*(?:Ft|HUF|forint)\b/i
  );
  if (m) {
    const val = parseHungarianNumber(m[1]);
    if (val && val >= 50_000) return { amountHuf: Math.round(val), snippet: m[0].trim() };
  }
  return null;
}

function detectContractDate(text: string): { isoDate: string; snippet: string } | null {
  const labeled = text.match(
    /(?:szerződéskötés\s+(?:dátuma|napja|ideje)|kötés\s+dátuma|aláírás\s+(?:dátuma|napja)|start\s+date|szerződés\s+kelte|kelt)\s*[:\-]?\s*\*{0,2}\s*(?:[A-ZÁÉÍÓÖŐÚÜŰa-záéíóöőúüű]+,\s*)?([^\n;]{8,30})/i
  );
  if (labeled) {
    const parsed = parseHungarianDate(labeled[1]);
    if (parsed) return { isoDate: parsed, snippet: labeled[0].trim() };
  }
  // Look for a formal Hungarian legal date ("2010 év 09 hó 03. napján")
  const legalMatch = text.match(/\b(200[4-9]|201[0-6])\.?\s*év\s*(\d{1,2})\.?\s*hó\s*(\d{1,2})\.?\s*napján\b/i);
  if (legalMatch) {
    const parsed = parseHungarianDate(legalMatch[0]);
    if (parsed) return { isoDate: parsed, snippet: legalMatch[0] };
  }
  // Look for a 2004-2016 date near "kölcsönszerződés" or "aláírva"
  const fallback = text.match(/\b(200[4-9]|201[0-5])[.\-/]\s*(\d{1,2})[.\-/]\s*(\d{1,2})\.?\b/);
  if (fallback) {
    const parsed = parseHungarianDate(fallback[0]);
    if (parsed) return { isoDate: parsed, snippet: fallback[0] };
  }
  return null;
}

function detectInterestRate(text: string): { ratePercent: number; snippet: string } | null {
  // Handle explicit numeric interest rate: "Ügyleti kamat: 4,75%" OR "éves 5,71% ügyleti kamat"
  const direct = text.match(
    /(?:ügyleti\s+kamat(?:\s+mértéke)?|éves\s+kamat(?:\s+mértéke)?|kamatláb|kamat\s+mértéke|induló\s+kamat|interest\s+rate)\s*[:\-]?\s*\*{0,2}\s*(?:évi\s+|éves\s+)?(\d{1,2}(?:[.,]\d{1,3})?)\s*%/i
  );
  if (direct) {
    const rate = parseHungarianNumber(direct[1]);
    if (rate !== null && rate > 0 && rate < 40) {
      return { ratePercent: rate, snippet: direct[0].trim() };
    }
  }
  const reverseDirect = text.match(
    /(?:éves|évi)\s+(\d{1,2}(?:[.,]\d{1,3})?)\s*(?:%|96)\s*ügyleti\s+kamat/i
  );
  if (reverseDirect) {
    const rate = parseHungarianNumber(reverseDirect[1]);
    if (rate !== null && rate > 0 && rate < 40) {
      return { ratePercent: rate, snippet: reverseDirect[0].trim() };
    }
  }
  // Handle LIBOR/EURIBOR + margin (e.g. "3-month CHF LIBOR + 2.5% margin" or "3 havi CHF LIBOR + 3,2% kamatfelár")
  const libor = text.match(
    /(?:interest\s+rate|kamat(?:\s+mértéke)?)\s*[:\-]?\s*\*{0,2}[^\n]{0,40}?(?:LIBOR|EURIBOR|BUBOR)\s*\+\s*(\d{1,2}(?:[.,]\d{1,3})?)\s*%/i
  );
  if (libor) {
    const margin = parseHungarianNumber(libor[1]);
    if (margin !== null && margin > 0 && margin < 30) {
      return { ratePercent: margin, snippet: libor[0].trim() };
    }
  }
  return null;
}

function detectTermYears(text: string): { years: number; snippet: string } | null {
  const yearsMatch = text.match(
    /(?:futamidő|kölcsön\s+futamideje|törlesztési\s+időszak|loan\s+term|period)\s*[:\-]?\s*\*{0,2}\s*(\d{1,2})\s*(?:év|éves|years?)\b/i
  );
  if (yearsMatch) {
    const y = Number(yearsMatch[1]);
    if (y >= 1 && y <= 40) return { years: y, snippet: yearsMatch[0].trim() };
  }
  const monthsMatch = text.match(
    /(?:futamidő|kölcsön\s+futamideje|törlesztőrészletek\s+száma)\s*[:\-]?\s*\*{0,2}\s*(\d{2,3})\s*(?:hónap|havi|hó)\b/i
  );
  if (monthsMatch) {
    const m = Number(monthsMatch[1]);
    if (m >= 12 && m <= 480) {
      return { years: Number((m / 12).toFixed(1)), snippet: monthsMatch[0].trim() };
    }
  }
  return null;
}

function detectSettlement2015(text: string): {
  mode: SettlementRefundMode;
  amountHuf: number | null;
  snippet: string;
} | null {
  if (!/2014\.\s*évi\s*XL|elszámoló\s+levél|elszámolási\s+értesítő|fogyasztói\s+követelés\s+elszámolása/i.test(text)) {
    return null;
  }
  const amtMatch = text.match(
    /(?:fogyasztói\s+követelés(?:\s+összege)?|visszatérítés(?:\s+összege)?|elszámolt\s+összeg|jóváírt\s+összeg|kifizetett\s+összeg)\s*[:\-]?\s*([\d][\d\s.,]{3,16})\s*(?:Ft|HUF|forint)\b/i
  );
  const amountHuf = amtMatch ? parseHungarianNumber(amtMatch[1]) : null;
  const isCash =
    /készpénzben|bankszámlájára\s+átutal|kifizetésre\s+került|kifizettük/i.test(text);
  const isCredited =
    /tőketartozás(?:ból)?\s+(?:levonásra|csökkentésre|jóváírásra)|jóváírtuk\s+a\s+(?:hitel|tőke)tartozás/i.test(text);

  return {
    mode: isCash ? 'cash' : isCredited ? 'credited_to_balance' : 'unknown',
    amountHuf: amountHuf !== null ? Math.round(amountHuf) : null,
    snippet: amtMatch ? amtMatch[0].trim() : '2015-ös elszámoló levél említése',
  };
}

/**
 * Determine whether the contract contains a worked numerical exchange-rate scenario example
 * (required for P0.6 answer-key fact #7 and transparency findings).
 */
export function detectFxDisclosureQuality(text: string): {
  quality: FxDisclosureQuality;
  quote: string | null;
} {
  // Negative explicit markers (e.g. from analysis summaries or explicit statements)
  const missingExplicit = text.match(
    /(?:no\s+written\s+warning\s+found|exchange\s+rate\s+risk\s+not\s+properly\s+disclosed|nem\s+tartalmaz(?:ott)?\s+számszerű\s+árfolyam|árfolyamkockázati\s+tájékoztató\s+hiányzik)/i
  );
  if (missingExplicit) {
    return {
      quality: 'missing',
      quote: extractSentenceAround(text, missingExplicit.index ?? 0, 140),
    };
  }

  // Worked numerical FX scenario example: explicit rate shock (e.g. +20%/+30%/+50% or concrete HUF/CHF rate jump + resulting instalment in Ft)
  const workedExampleRe =
    /(?:például|számszerű\s+(?:példa|bemutatás)|szimuláció|érzékenységi\s+táblázat|árfolyam(?:\s*emelkedés(?:e)?|\s*változás(?:a)?)\s+esetén)[\s\S]{0,220}?(?:\d{2,3}\s*(?:%|Ft\/(?:CHF|EUR|JPY|USD))[\s\S]{0,160}?(?:törlesztőrészlet|havi\s+fizetendő)[\s\S]{0,80}?\d{2,3}[\s.,]?\d{3}\s*(?:Ft|HUF))/i;
  const workedMatch = text.match(workedExampleRe);
  if (workedMatch) {
    return {
      quality: 'worked_example_present',
      quote: workedMatch[0].replace(/\s+/g, ' ').trim().slice(0, 220),
    };
  }

  // Alternative worked example table: two concrete FX rates + two concrete HUF monthly instalments
  const tableExampleRe =
    /(?:1\s*(?:CHF|EUR)\s*=\s*\d{3}\s*Ft[\s\S]{0,120}?1\s*(?:CHF|EUR)\s*=\s*\d{3}\s*Ft)/i;
  const tableMatch = text.match(tableExampleRe);
  if (tableMatch) {
    return {
      quality: 'worked_example_present',
      quote: tableMatch[0].replace(/\s+/g, ' ').trim().slice(0, 220),
    };
  }

  // Generic boilerplate FX risk warning without numerical scenarios
  const genericRe =
    /(?:árfolyamkockázat(?:ot)?\s+(?:teljes\s+mértékben\s+)?az\s+adós\s+viseli|az\s+adós\s+tudomásul\s+veszi\s+az\s+árfolyamkockázat|az\s+árfolyam\s+ingadozása\s+befolyásolhatja|devizaárfolyam\s+változásának\s+kockázatát\s+az\s+ügyfél\s+viseli)/i;
  const genericMatch = text.match(genericRe);
  if (genericMatch) {
    return {
      quality: 'generic_warning_only',
      quote: extractSentenceAround(text, genericMatch.index ?? 0, 150),
    };
  }

  return { quality: 'missing', quote: null };
}

/**
 * Deterministic 0-MB local Hungarian document analyzer (full-document chunked scan, no 15k truncation).
 */
export function runDeterministicAnalysis(
  caseId: string,
  docs: UploadedDoc[],
  anonymizedFullText: string
): AnalysisRecord {
  const chunks = buildDocumentChunks(
    docs.map((d) => ({ fileName: d.fileName, pages: d.pages }))
  );

  const facts = createEmptyFactSet();
  const findings: FindingItem[] = [];
  const dontSignMatches: AnalysisRecord['dontSignMatches'] = [];

  let enforcementDetected = false;
  let postForeclosureResidualDebt = false;
  let dontSignDocumentDetected = false;
  let fxDisclosureQuality: FxDisclosureQuality = 'missing';
  let fxQuote: { quote: string; file: string; page: number | null } | null = null;
  let debtCollectorWordingFound = false;

  for (const chunk of chunks) {
    const { text, sourceFile, pageNumber } = chunk;
    const page = pageNumber ?? undefined;

    // 1. Debt collector wording detection (wording-based, never hardcoded company list)
    const collectorWordMatch = text.match(DEBT_COLLECTOR_WORDING_RE);
    if (collectorWordMatch) {
      debtCollectorWordingFound = true;
      if (!findings.some((f) => f.category === 'debt_assignment')) {
        findings.push({
          id: `f-assign-${findings.length + 1}`,
          category: 'debt_assignment',
          titleHu: 'Követeléskezelő / engedményezés nyoma a papírokban',
          titleEn: 'Debt collector / assignment wording detected',
          plainSummaryHu:
            'A dokumentumban engedményezésre vagy követeléskezelőre utaló megfogalmazás szerepel. Ilyen esetben a „Tisztelt Engedményes” BKFSZ nyomtatvány az irányadó.',
          plainSummaryEn:
            'Assignment or debt-collector wording appears in your papers. Use the “Tisztelt Engedményes” BKFSZ form link for debt buyers.',
          verbatimQuote: extractSentenceAround(text, collectorWordMatch.index ?? 0, 140),
          sourceFile,
          pageNumber,
          citations: ['EUB C-565/23', 'EUB C-679/24', 'EUB C-351/25 (folyamatban)'],
        });
      }
    }

    // 2. Creditor name & type
    if (!facts.creditorName.value) {
      const cred = detectCreditorName(text);
      if (cred) {
        facts.creditorName = makeExtractedField(cred.name, sourceFile, page, cred.snippet);
        facts.creditorType = makeExtractedField(cred.type, sourceFile, page, cred.snippet);
      }
    } else if (debtCollectorWordingFound && facts.creditorType.value !== 'debt_collector') {
      // Upgrade to debt_collector if assignment wording appears on a later page/document
      const assigneeMatch = text.match(
        /(?:engedményes|követeléskezelő|új\s+hitelező)\s*[:\-]\s*([^\n,;]{3,70})/i
      );
      if (assigneeMatch) {
        facts.creditorName = makeExtractedField(
          assigneeMatch[1].trim().replace(/[.;]+$/, ''),
          sourceFile,
          page,
          assigneeMatch[0].trim()
        );
      }
      facts.creditorType = makeExtractedField('debt_collector', sourceFile, page);
    }

    // 3. Loan amount & currency
    if (!facts.loanAmountFx.value) {
      const amt = detectLoanAmountAndCurrency(text);
      if (amt) {
        facts.loanAmountFx = makeExtractedField(amt.amountFx, sourceFile, page, amt.snippet);
        facts.currency = makeExtractedField(amt.currency, sourceFile, page, amt.snippet);
      }
    }
    if (!facts.currency.value) {
      const cur = detectCurrencyOnly(text);
      if (cur) {
        facts.currency = makeExtractedField(cur.currency, sourceFile, page, cur.snippet);
      }
    }

    // 4. Disbursed HUF principal (K)
    if (!facts.principalHuf.value) {
      const pHuf = detectPrincipalHuf(text);
      if (pHuf) {
        facts.principalHuf = makeExtractedField(pHuf.amountHuf, sourceFile, page, pHuf.snippet);
      }
    }

    // 5. Total paid HUF (F)
    if (!facts.totalPaidHuf.value) {
      const paid = detectTotalPaidHuf(text);
      if (paid) {
        facts.totalPaidHuf = makeExtractedField(paid.amountHuf, sourceFile, page, paid.snippet);
      }
    }

    // 6. Contract date
    if (!facts.contractDate.value) {
      const dt = detectContractDate(text);
      if (dt) {
        facts.contractDate = makeExtractedField(dt.isoDate, sourceFile, page, dt.snippet);
      }
    }

    // 7. Interest rate
    if (!facts.interestRatePercent.value) {
      const ir = detectInterestRate(text);
      if (ir) {
        facts.interestRatePercent = makeExtractedField(ir.ratePercent, sourceFile, page, ir.snippet);
      }
    }

    // 8. Term years
    if (!facts.termYears.value) {
      const term = detectTermYears(text);
      if (term) {
        facts.termYears = makeExtractedField(term.years, sourceFile, page, term.snippet);
      }
    }

    // 9. 2015 Settlement letter
    if (facts.settlementRefundMode.source === 'missing') {
      const s2015 = detectSettlement2015(text);
      if (s2015) {
        if (s2015.mode !== 'unknown') {
          facts.settlementRefundMode = makeExtractedField(s2015.mode, sourceFile, page, s2015.snippet);
        }
        if (s2015.amountHuf !== null) {
          facts.settlementRefundHuf = makeExtractedField(s2015.amountHuf, sourceFile, page, s2015.snippet);
        }
        findings.push({
          id: `f-s2015-${findings.length + 1}`,
          category: 'settlement_2015',
          titleHu: '2015-ös elszámoló levél azonosítva (2014. évi XL. tv.)',
          titleEn: '2015 settlement statement detected (Act XL of 2014)',
          plainSummaryHu:
            'A 2015-ös elszámolásból kizárólag a készpénzben (vagy bankszámlára utalva) kifizetett összeget vonjuk le a becslésből; a tőketartozásba jóváírt összeg már csökkentette a befizetéseket.',
          plainSummaryEn:
            'Only any 2015 settlement refund received in cash is subtracted from the estimate; sums credited to loan principal are not subtracted.',
          verbatimQuote: s2015.snippet,
          sourceFile,
          pageNumber,
          citations: ['2014. évi XL. tv.', '2014. évi LXXVII. tv.'],
        });
      }
    }

    // 10. Contract / court / bailiff numbers
    if (!facts.contractNumber.value) {
      const cn = text.match(
        /(?:hitelazonosító\s*szám|szerződésszám|szerződés\s+száma|ügyletszám|kölcsönszerződés\s+száma|hivatkozási\s+szám(?:ú)?)\s*[:\-]?\s*([A-Z0-9][A-Z0-9/\-]{4,24})/i
      );
      if (cn) facts.contractNumber = makeExtractedField(cn[1].trim(), sourceFile, page, cn[0].trim());
    }
    if (!facts.courtCaseNumber.value) {
      const court = text.match(/(?:bírósági\s+ügyszám|ügyszám)\s*[:\-]?\s*(\d{1,4}\.?\s*[A-ZÁÉÍÓÖŐÚÜŰa-z]+\.?\s*[\d/\-]{4,20})/i);
      if (court) facts.courtCaseNumber = makeExtractedField(court[1].trim(), sourceFile, page, court[0].trim());
    }
    if (!facts.bailiffCaseNumber.value) {
      const bailiff = text.match(/(?:végrehajtói\s+ügyszám|vh\.?\s*ügyszám|végrehajtási\s+ügyszám)\s*[:\-]?\s*([A-Z0-9./\-]{4,24})/i);
      if (bailiff) facts.bailiffCaseNumber = makeExtractedField(bailiff[1].trim(), sourceFile, page, bailiff[0].trim());
    }

    // 11. FX disclosure quality (worked example vs generic boilerplate vs missing)
    const fxCheck = detectFxDisclosureQuality(text);
    if (fxCheck.quality === 'worked_example_present') {
      fxDisclosureQuality = 'worked_example_present';
      fxQuote = fxCheck.quote ? { quote: fxCheck.quote, file: sourceFile, page: pageNumber } : fxQuote;
    } else if (fxCheck.quality === 'generic_warning_only' && fxDisclosureQuality !== 'worked_example_present') {
      fxDisclosureQuality = 'generic_warning_only';
      fxQuote = fxCheck.quote ? { quote: fxCheck.quote, file: sourceFile, page: pageNumber } : fxQuote;
    } else if (fxCheck.quality === 'missing' && fxCheck.quote && !fxQuote) {
      fxQuote = { quote: fxCheck.quote, file: sourceFile, page: pageNumber };
    }

    // 12. Exchange rate spread clause
    const spreadMatch = text.match(
      /(?:vételi\s+és\s+eladási\s+árfolyam|deviza\s+vételi\s+árfolyam[\s\S]{0,80}?eladási\s+árfolyam|árfolyamrés|buy\/sell\s+rates|spread)/i
    );
    if (spreadMatch && !findings.some((f) => f.category === 'exchange_rate_spread')) {
      findings.push({
        id: `f-spread-${findings.length + 1}`,
        category: 'exchange_rate_spread',
        titleHu: 'Eltérő vételi és eladási árfolyam (árfolyamrés) említése',
        titleEn: 'Different buy/sell exchange rates (FX spread) referenced',
        plainSummaryHu:
          'A szöveg eltérő folyósítási (vételi) és törlesztési (eladási) árfolyamra utal.',
        plainSummaryEn: 'The text references distinct buy/sell exchange rates (spread).',
        verbatimQuote: extractSentenceAround(text, spreadMatch.index ?? 0, 140),
        sourceFile,
        pageNumber,
        citations: ['EUB C-26/13 (Kásler)', 'EUB C-1/26 (folyamatban)'],
      });
    }

    // 13. Unilateral modification clause
    const unilatMatch = text.match(
      /(?:egyoldalú\s+(?:kamat|díj|költség|szerződés)módosítás|bank\s+jogosult\s+egyoldalúan\s+módosítani|egyoldalúan\s+(?:megemelni|változtatható\w*|módosítható\w*))/i
    );
    if (unilatMatch && !findings.some((f) => f.category === 'unilateral_modification')) {
      findings.push({
        id: `f-unilat-${findings.length + 1}`,
        category: 'unilateral_modification',
        titleHu: 'Egyoldalú kamat- vagy díjmódosítási kikötés',
        titleEn: 'Unilateral interest/fee modification clause detected',
        plainSummaryHu:
          'A szerződés a bank számára egyoldalú kamat- vagy költségmódosítási jogot tart fenn.',
        plainSummaryEn: 'The contract reserves a unilateral right for the bank to alter interest or fees.',
        verbatimQuote: extractSentenceAround(text, unilatMatch.index ?? 0, 140),
        sourceFile,
        pageNumber,
        citations: ['93/13/EGK irányelv', '2014. évi XXXVIII. tv.'],
      });
    }

    // 14. Enforcement / foreclosure indicators
    for (const pat of ENFORCEMENT_PATTERNS) {
      const m = text.match(pat.re);
      if (m) {
        enforcementDetected = true;
        if (!findings.some((f) => f.category === 'enforcement_without_review' && f.titleHu === pat.labelHu)) {
          findings.push({
            id: `f-enf-${findings.length + 1}`,
            category: 'enforcement_without_review',
            titleHu: pat.labelHu,
            titleEn: pat.labelEn,
            plainSummaryHu:
              'Végrehajtásra, felmondásra vagy kényszerértékesítésre utaló szövegrész található a dokumentumban. Azonnali ügyvédi egyeztetés és a hivatalos végrehajtás-felfüggesztési kérelem vizsgálata javasolt.',
            plainSummaryEn:
              'Enforcement, termination, or foreclosure wording appears in this document. Consult a lawyer immediately and review the official enforcement-stay court form.',
            verbatimQuote: extractSentenceAround(text, m.index ?? 0, 140),
            sourceFile,
            pageNumber,
            citations: ['INFR(2026)4022', 'Vht. 48. § (3), (5), 49. § (1)'],
          });
        }
      }
    }

    // 15. Post-foreclosure residual debt
    const residualMatch = text.match(POST_FORECLOSURE_RE);
    if (residualMatch) {
      postForeclosureResidualDebt = true;
      enforcementDetected = true;
      if (!findings.some((f) => f.category === 'post_foreclosure_residual')) {
        findings.push({
          id: `f-resid-${findings.length + 1}`,
          category: 'post_foreclosure_residual',
          titleHu: 'Ingatlan elvesztése utáni maradványtartozás jele',
          titleEn: 'Post-foreclosure residual debt indicator',
          plainSummaryHu:
            'A dokumentum arra utal, hogy az ingatlan értékesítése/árverése után fennmaradó tartozás miatt továbbra is követelés vagy letiltás áll fenn.',
          plainSummaryEn:
            'The document indicates remaining residual debt or garnishment after property sale/foreclosure.',
          verbatimQuote: extractSentenceAround(text, residualMatch.index ?? 0, 140),
          sourceFile,
          pageNumber,
          citations: ['INFR(2026)4022', 'EUB C-565/23'],
        });
      }
    }

    // 16. "Don't sign this yet" trap documents (P0.4)
    for (const pat of DONT_SIGN_PATTERNS) {
      const m = text.match(pat.re);
      if (m) {
        dontSignDocumentDetected = true;
        dontSignMatches.push({
          label: pat.label,
          quote: extractSentenceAround(text, m.index ?? 0, 140),
          sourceFile,
          pageNumber,
        });
      }
    }
  }

  // Always record what we found regarding FX risk disclosure (plain fact, NO strength score!)
  if (fxDisclosureQuality === 'worked_example_present') {
    findings.unshift({
      id: 'f-fx-worked',
      category: 'fx_risk_disclosure',
      titleHu: 'A szerződésben számszerű árfolyam-példa szerepel',
      titleEn: 'A worked numerical exchange-rate example appears in the document',
      plainSummaryHu:
        'A dokumentumban számszerű árfolyamváltozási példát találtunk. Ügyvédnek kell megítélnie, hogy ez megfelelt-e a C-186/16 és C-51/17 átláthatósági mércének.',
      plainSummaryEn:
        'We found a numerical exchange-rate example in the document. A lawyer must assess whether it satisfied the C-186/16 and C-51/17 transparency standard.',
      verbatimQuote: fxQuote?.quote ?? 'Számszerű árfolyam-példa található a szövegben.',
      sourceFile: fxQuote?.file ?? docs[0]?.fileName ?? '',
      pageNumber: fxQuote?.page ?? null,
      citations: ['EUB C-186/16 (Andriciuc)', 'EUB C-51/17', 'EUB C-26/13'],
    });
  } else if (fxDisclosureQuality === 'generic_warning_only') {
    findings.unshift({
      id: 'f-fx-generic',
      category: 'fx_risk_disclosure',
      titleHu: 'Csak általános árfolyamkockázati mondat szerepel, számszerű példa nélkül',
      titleEn: 'Only a generic FX-risk statement found, with no worked numerical example',
      plainSummaryHu:
        'A szerződés általános mondattal hárítja az árfolyamkockázatot az adósra, de nem találtunk számszerű árfolyam-példát a vizsgált oldalakon.',
      plainSummaryEn:
        'The text places FX risk on the borrower in general terms, with no worked numerical example found on the reviewed pages.',
      verbatimQuote: fxQuote?.quote ?? 'Általános árfolyamkockázati tájékoztatás.',
      sourceFile: fxQuote?.file ?? docs[0]?.fileName ?? '',
      pageNumber: fxQuote?.page ?? null,
      citations: ['EUB C-186/16 (Andriciuc)', 'EUB C-51/17', 'EUB C-630/23', 'Kúria 10/2025 JEH'],
    });
  } else {
    findings.unshift({
      id: 'f-fx-missing',
      category: 'fx_risk_disclosure',
      titleHu: 'A vizsgált szövegben nem találtunk számszerű árfolyam-példát',
      titleEn: 'No worked numerical exchange-rate example found in the reviewed text',
      plainSummaryHu:
        'A feltöltött dokumentumokban nem találtunk számszerű árfolyamkockázati számítást. Ellenőrizze, hogy csatolt-e minden mellékletet és tájékoztatót.',
      plainSummaryEn:
        'No numerical exchange-rate shock example was found in the uploaded text. Check whether all annexes and disclosure sheets were included.',
      verbatimQuote: fxQuote?.quote ?? 'Nem található számszerű árfolyamkockázati példa a feltöltött oldalakon.',
      sourceFile: fxQuote?.file ?? docs[0]?.fileName ?? '',
      pageNumber: fxQuote?.page ?? null,
      citations: ['EUB C-186/16 (Andriciuc)', 'EUB C-51/17', 'EUB C-630/23', 'Kúria 10/2025 JEH'],
    });
  }

  // If explicit termYears was missing, derive from maturity date ("A kölcsön lejárata: YYYY.MM.DD.") + contractDate
  if (!facts.termYears.value && facts.contractDate.value) {
    for (const chunk of chunks) {
      const mat = chunk.text.match(/(?:kölcsön\s+lejárata|lejárat(?:i)?\s+(?:dátum(?:a)?|napja))\s*[:\-]?\s*([^\n;]{8,24})/i);
      if (mat) {
        const matDate = parseHungarianDate(mat[1]);
        if (matDate) {
          const diffYears = Number(matDate.slice(0, 4)) - Number(facts.contractDate.value.slice(0, 4));
          if (diffYears >= 1 && diffYears <= 45) {
            facts.termYears = makeExtractedField(
              diffYears,
              chunk.sourceFile,
              chunk.pageNumber ?? undefined,
              mat[0].trim()
            );
            break;
          }
        }
      }
    }
  }

  // If principalHuf wasn't explicitly written in HUF, keep it MISSING (P0.5) — do NOT silently fill it!
  // (We only note the signing-day MNB rate in the calculator helper so the user can consciously populate & confirm K.)
  if (facts.currency.value && facts.contractDate.value) {
    void getHistoricalMnbRate(facts.currency.value, facts.contractDate.value);
  }

  // Limitation rebuttal applicability (P0.4): contract > 5 years old, terminated, or assigned to debt collector
  const contractYear = facts.contractDate.value ? Number(facts.contractDate.value.slice(0, 4)) : null;
  const currentYear = new Date().getFullYear();
  const olderThan5Years = contractYear !== null && currentYear - contractYear >= 5;
  const limitationRebuttalApplicable =
    olderThan5Years || debtCollectorWordingFound || enforcementDetected;

  if (limitationRebuttalApplicable) {
    findings.push({
      id: `f-lim-${findings.length + 1}`,
      category: 'limitation_defense',
      titleHu: '5 évnél régebbi, felmondott vagy engedményezett ügy — C-679/24 elévülési érvelés releváns lehet',
      titleEn: 'Older than 5 years, terminated, or assigned — CJEU C-679/24 limitation holdings may be relevant',
      plainSummaryHu:
        'Az EUB C-679/24 (2026. március 19.) ítélete szerint az 5 éves elévülés nem indulhat a szerződéskötéstől, ha a fogyasztó akkor nem tudhatott a tisztességtelenségről, és nem indulhat Kúria- vagy EUB-döntés dátumától sem. A tényleges kezdőnapot a bíróság dönti el.',
      plainSummaryEn:
        'Under CJEU C-679/24 (19 Mar 2026), the 5-year limitation period cannot run from signing if the consumer could not know of the unfairness, nor from the date of a Kúria/CJEU ruling. The actual start date is for the national court.',
      verbatimQuote: facts.contractDate.rawSnippet ?? 'Szerződéskötés / engedményezés / felmondás időpontja alapján.',
      sourceFile: facts.contractDate.sourceFile ?? docs[0]?.fileName ?? '',
      pageNumber: facts.contractDate.sourcePage ?? null,
      citations: ['EUB C-679/24 (2026.03.19.)', 'Ptk. 6:25. § (1)'],
    });
  }

  return {
    id: `analysis-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    caseId,
    createdAt: new Date().toISOString(),
    engineUsed: 'deterministic',
    anonymizedText: anonymizedFullText,
    facts,
    fxDisclosureQuality,
    enforcementDetected,
    postForeclosureResidualDebt,
    dontSignDocumentDetected,
    dontSignMatches,
    limitationRebuttalApplicable,
    findings,
    chunkCount: chunks.length,
    totalCharsAnalyzed: chunks.reduce((sum, c) => sum + c.text.length, 0),
  };
}
